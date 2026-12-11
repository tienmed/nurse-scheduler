/**
 * [QWEN3] Script chạy ngầm cục bộ chấm I-CVI 6 chuyên gia độc lập TỪNG CÂU MỘT (1 câu × 6 chuyên gia)
 * cho toàn bộ bộ câu hỏi tuần (mặc định tuần hiện tại hoặc truyền `--week=YYYY-MM-DD`).
 *
 * Ưu điểm kiến trúc:
 * - Chạy trực tiếp trên máy local (Windows Task Scheduler hoặc CLI), gọi thẳng cụm AI Tầng 1 Nội viện
 *   (`pnt.badt.vn`) và đọc/ghi Google Sheets — hoàn toàn không bị giới hạn 60 giây của Vercel.
 * - Giữ nguyên các câu hỏi hiện có, chỉ chấm những câu chưa đạt `cviAudit.passed === true`, sau đó
 *   vay mượn sinh bù từ vị trí liên quan nếu cần để đạt chuẩn >80% I-CVI.
 * - Bảo toàn tuyệt đối các bộ đề đang làm dở (`in_progress`) hoặc đã hoàn tất (`completed`).
 * - Lưu checkpoint ngay vào Google Sheets sau mỗi nhân sự (có thể chạy lại tiếp tục bất cứ lúc nào).
 *
 * Cách chạy:
 *   node --import ./scripts/register-alias.mjs scripts/audit-surveys-cvi-local.mjs --week=2026-12-07
 *   (hoặc lọc 1 nhân sự: --only=<staffId>, hoặc xem nhanh: --dry-run)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, "..");

function loadEnvFiles() {
  for (const filename of [".env.local", "email.env"]) {
    const envPath = path.join(WORKSPACE, filename);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function formatVnNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}:${map.second}`;
}

async function main() {
  loadEnvFiles();
  const args = process.argv.slice(2);
  const weekArg = args.find((a) => a.startsWith("--week="))?.slice("--week=".length).trim();
  const onlyStaffId = args.find((a) => a.startsWith("--only="))?.slice("--only=".length).trim() || null;
  const isDryRun = args.includes("--dry-run");

  const { getAppData } = await import("../src/lib/repository.ts");
  const {
    computeAdaptivePlan,
    computeCurrentBennerLevel,
    computeSurveyCviSummary,
    isWeekendSurveyWindowOpen,
  } = await import("../src/lib/competency-framework.ts");
  const {
    getStaffPreviousScenarios,
    loadCompetencySnapshot,
    saveCompetencySurvey,
  } = await import("../src/lib/competency-store.ts");
  const { auditAndReplenishExistingSurvey } = await import("../src/lib/competency-ai.ts");
  const { listWeeklySurveyParticipants } = await import("../src/lib/competency-survey-assembler.ts");

  const windowInfo = isWeekendSurveyWindowOpen();
  const weekKey = weekArg || windowInfo.weekKey;

  console.log(`[${formatVnNow()}] Bắt đầu kiểm toán I-CVI 6 chuyên gia TỪNG CÂU MỘT — Tuần ${weekKey}`);

  const [appData, snapshot] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
  ]);
  const participants = listWeeklySurveyParticipants(appData, snapshot.crossTrainingTargets);
  const filteredParticipants = onlyStaffId
    ? participants.filter((p) => p.id === onlyStaffId)
    : participants;

  const queue = [];
  for (const participant of filteredParticipants) {
    const existing = snapshot.surveys.find(
      (s) => s.staffId === participant.id && s.weekKey === weekKey,
    );
    if (!existing) continue;
    if (existing.status === "in_progress" || existing.status === "completed") {
      console.log(`  [SKIP] ${participant.name}: đang ở trạng thái ${existing.status} (bảo toàn bài làm)`);
      continue;
    }
    const summary = computeSurveyCviSummary(existing.questions);
    if (existing.status === "ready" && summary.meetsOfficialThreshold) {
      console.log(
        `  [OK]   ${participant.name}: đã đạt chuẩn (${summary.passedCount}/${summary.totalQuestions}, ${Math.round(summary.passRate * 100)}%)`,
      );
      continue;
    }
    queue.push({ participant, existing, summary });
  }

  console.log(
    `[${formatVnNow()}] Cần chấm CVI từng câu cho ${queue.length}/${filteredParticipants.length} nhân sự.`,
  );
  if (isDryRun || queue.length === 0) {
    return;
  }

  let readyCount = 0;
  let pendingCviCount = 0;
  let failedCount = 0;

  for (let i = 0; i < queue.length; i++) {
    const { participant, existing } = queue[i];
    const t0 = Date.now();
    console.log(
      `\n[${formatVnNow()}] (${i + 1}/${queue.length}) Đang chấm từng câu cho ${participant.name} (${participant.profile.primaryPositionName})...`,
    );

    try {
      const historySummaries = snapshot.summaries.filter((sm) => sm.staffId === participant.id);
      participant.profile.currentBennerLevel = computeCurrentBennerLevel(
        historySummaries,
        participant.profile.anchorBennerLevel,
      );
      const plan = computeAdaptivePlan(historySummaries, 24);
      const previousScenarios = getStaffPreviousScenarios(
        snapshot.surveys,
        participant.id,
        weekKey,
      );

      const reaudited = await auditAndReplenishExistingSurvey(
        existing.questions,
        participant.profile,
        plan,
        weekKey,
        {
          previousScenarios,
          onQuestionAudited: (q, idx, total) => {
            const cvi = q.cviAudit;
            const flag = cvi?.passed ? "PASS" : "FAIL";
            const scoreStr = cvi
              ? `I-CVI=${cvi.iCvi.toFixed(2)} (${cvi.approvedExperts}/${cvi.totalResponded} CG)`
              : "NO_CVI";
            console.log(`    · Câu ${idx}/${total}: ${flag} | ${scoreStr}`);
          },
          onQuestionRewritten: (q, attempt, maxAttempts) => {
            const cvi = q.cviAudit;
            const flag = cvi?.passed ? "PASS" : "FAIL";
            const scoreStr = cvi
              ? `I-CVI=${cvi.iCvi.toFixed(2)} (${cvi.approvedExperts}/${cvi.totalResponded} CG)`
              : "NO_CVI";
            console.log(
              `      ↻ Tự viết lại câu #${q.index + 1} (giữ tình huống, lần ${attempt}/${maxAttempts}): ${flag} | ${scoreStr}`,
            );
          },
        },
      );

      const updatedSurvey = {
        ...existing,
        questions: reaudited.questions,
        generatedBy: reaudited.generatedBy,
        status: reaudited.recommendedStatus,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);

      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      const pct = Math.round(reaudited.cviSummary.passRate * 100);
      if (updatedSurvey.status === "ready") readyCount++;
      else pendingCviCount++;
      console.log(
        `  ✅ [${i + 1}/${queue.length}] ${participant.name} (${sec}s): status=${updatedSurvey.status} | đạt ${reaudited.cviSummary.passedCount}/${reaudited.cviSummary.totalQuestions} (${pct}%) | viết lại=${reaudited.cviSummary.rewrittenCount ?? 0} | vay mượn=${reaudited.cviSummary.borrowedCount}`,
      );
    } catch (err) {
      failedCount++;
      console.error(
        `  ❌ [${i + 1}/${queue.length}] Lỗi khi chấm ${participant.name}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  console.log(
    `\n[${formatVnNow()}] HOÀN TẤT TUẦN ${weekKey}: ready=${readyCount}, pending_cvi=${pendingCviCount}, failed=${failedCount}`,
  );
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
