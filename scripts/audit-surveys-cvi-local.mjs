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
  // Script chạy cục bộ luôn gọi ShopAIKey Smart Router (http://127.0.0.1:8787), tránh cờ VERCEL="1" từ `vercel env pull`
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  const args = process.argv.slice(2);
  const weekArg = args.find((a) => a.startsWith("--week="))?.slice("--week=".length).trim();
  const onlyStaffId = args.find((a) => a.startsWith("--only="))?.slice("--only=".length).trim() || null;
  const isDryRun = args.includes("--dry-run");
  const isFailedOnly = args.includes("--failed-only");
  const isForceFullEvidence = args.includes("--force-full-evidence");
  const isEvidenceOnly = args.includes("--evidence-only");
  const isReverse = args.includes("--reverse");
  const isSkipReady = args.includes("--skip-ready");
  const shardArg = args.find((a) => a.startsWith("--shard="))?.slice("--shard=".length).trim() || null;
  let shardIndex = 0;
  let shardTotal = 1;
  if (shardArg && /^\d+\/\d+$/.test(shardArg)) {
    const [si, st] = shardArg.split("/").map(Number);
    if (st >= 1 && si >= 0 && si < st) {
      shardIndex = si;
      shardTotal = st;
    }
  }
  const maxRewritesArg = args.find((a) => a.startsWith("--max-rewrites="))?.slice("--max-rewrites=".length).trim();
  const maxRewriteAttempts = Math.max(1, Math.min(3, Number(maxRewritesArg) || 3));
  const maxReplenishArg = args.find((a) => a.startsWith("--max-replenish-rounds="))?.slice("--max-replenish-rounds=".length).trim();
  const maxReplenishRounds = Math.max(1, Math.min(10, Number(maxReplenishArg) || 5));
  const concurrencyArg = args.find((a) => a.startsWith("--concurrency="))?.slice("--concurrency=".length).trim();
  const parsedConcurrency = Number(concurrencyArg);
  const concurrency = Number.isFinite(parsedConcurrency)
    ? Math.max(1, Math.min(5, Math.floor(parsedConcurrency)))
    : 3;

  const { getAppData } = await import("../src/lib/repository.ts");
  const {
    computeAdaptivePlan,
    computeCurrentBennerLevel,
    computeSurveyCviSummary,
    EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
    isQuestionCviPassed,
    isQuestionRedTeamAdvisoryOpen,
    isQuestionRedTeamBlocked,
    isWeekendSurveyWindowOpen,
  } = await import("../src/lib/competency-framework.ts");
  const {
    getStaffPreviousScenarios,
    loadCompetencySnapshot,
    saveCompetencySurvey,
  } = await import("../src/lib/competency-store.ts");
  const {
    auditAndReplenishExistingSurvey,
    evaluateQuestionsWith6ExpertCvi,
  } = await import("../src/lib/competency-ai.ts");
  const { listWeeklySurveyParticipants } = await import("../src/lib/competency-survey-assembler.ts");

  const windowInfo = isWeekendSurveyWindowOpen();
  const weekKey = weekArg || windowInfo.weekKey;

  console.log(
    `[${formatVnNow()}] Bắt đầu kiểm toán I-CVI 6 chuyên gia ${isForceFullEvidence ? "CHẾ ĐỘ GHI ĐÈ PHẢN HỒI ĐẦY ĐỦ LÀM TÀI LIỆU MINH CHỨNG (--force-full-evidence)" : isFailedOnly ? "CHẾ ĐỘ SỬA 3 VÒNG -> LOẠI BỎ -> CẤP BÙ ĐỦ SỐ CÂU (--failed-only)" : "TỪNG CÂU MỘT + TỰ ĐỘNG LOẠI BỎ & CẤP BÙ"} (tối đa ${maxRewriteAttempts} vòng sửa, ${maxReplenishRounds} đợt cấp bù) — Tuần ${weekKey}`,
  );

  const [appData, snapshot] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
  ]);
  const participants = listWeeklySurveyParticipants(
    appData,
    snapshot.crossTrainingTargets,
    snapshot.expertConsultations,
    weekKey,
  );
  const filteredParticipants = onlyStaffId
    ? participants.filter((p) => p.id === onlyStaffId)
    : participants;

  const queue = [];
  for (const participant of filteredParticipants) {
    const existing = snapshot.surveys.find(
      (s) => s.staffId === participant.id && s.weekKey === weekKey,
    );
    if (!existing) continue;
    const isLockedByRespondent =
      existing.status === "in_progress" || existing.status === "completed";
    if (isLockedByRespondent && !isForceFullEvidence && !isEvidenceOnly) {
      console.log(`  [SKIP] ${participant.name}: đang ở trạng thái ${existing.status} (bảo toàn bài làm)`);
      continue;
    }
    const summary = computeSurveyCviSummary(existing.questions);
    const openAdvisoryCount = existing.questions.filter((q) =>
      isQuestionRedTeamAdvisoryOpen(q, 2),
    ).length;
    const truncatedEvidenceCount = existing.questions.filter((q) => {
      const scores = q.cviAudit?.expertScores || [];
      if (scores.length < 6) return true;
      return scores.some(
        (es) => !es.expertName?.trim() || (es.evidence || "").trim().length < 55,
      );
    }).length;
    if (isForceFullEvidence || isEvidenceOnly) {
      const needsEvidenceBackfill =
        truncatedEvidenceCount > 0 ||
        (!isLockedByRespondent && !isEvidenceOnly && (summary.failedCount > 0 || summary.pendingCount > 0));
      if (!needsEvidenceBackfill) {
        console.log(
          `  [OK]   ${participant.name}: đã có đủ phản hồi đầy đủ của 6 chuyên gia (${summary.passedCount}/${summary.totalQuestions})`,
        );
        continue;
      }
      queue.push({
        participant,
        existing,
        summary,
        readOnlyQuestions: isLockedByRespondent || isEvidenceOnly,
        pendingFailedCount: truncatedEvidenceCount + (isLockedByRespondent || isEvidenceOnly ? 0 : summary.failedCount + summary.pendingCount),
      });
      continue;
    }
    if (isFailedOnly) {
      const needsFixOrReplenish =
        existing.questions.some(
          (q) =>
            ((q.cviAudit?.status === "failed" && !isQuestionCviPassed(q)) ||
              isQuestionRedTeamBlocked(q) ||
              isQuestionRedTeamAdvisoryOpen(q, 2) ||
              (q.cviAudit?.manualReviewRequired && q.cviAudit.manualDecision !== "accepted")),
        ) ||
        summary.passedCount < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT ||
        summary.totalQuestions < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT;
      if (!needsFixOrReplenish) {
        console.log(
          `  [OK]   ${participant.name}: đã đủ chuẩn 100% (đạt=${summary.passedCount}/${summary.totalQuestions})`,
        );
        continue;
      }
      queue.push({
        participant,
        existing,
        summary,
        pendingFailedCount:
          summary.failedCount +
          openAdvisoryCount +
          Math.max(0, EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT - summary.totalQuestions),
      });
      continue;
    }
    if (
      existing.status === "ready" &&
      summary.meetsOfficialThreshold &&
      summary.failedCount === 0 &&
      summary.pendingCount === 0 &&
      (isSkipReady || openAdvisoryCount === 0) &&
      (summary.manualReviewCount ?? 0) === 0 &&
      summary.passedCount >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT &&
      summary.totalQuestions >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT
    ) {
      console.log(
        `  [OK]   ${participant.name}: đã đạt chuẩn (${summary.passedCount}/${summary.totalQuestions}, ${Math.round(summary.passRate * 100)}%${isSkipReady && openAdvisoryCount > 0 ? `, bỏ qua ${openAdvisoryCount} lưu ý nhẹ` : ""})`,
      );
      continue;
    }
    queue.push({ participant, existing, summary, pendingFailedCount: summary.failedCount });
  }

  if (isReverse) {
    queue.reverse();
  }
  const activeQueue =
    shardTotal > 1 ? queue.filter((_, idx) => idx % shardTotal === shardIndex) : queue;

  console.log(
    `[${formatVnNow()}] Cần chấm CVI từng câu cho ${activeQueue.length}/${filteredParticipants.length} nhân sự (concurrency=${concurrency})${shardTotal > 1 ? ` (shard ${shardIndex}/${shardTotal})` : ""}${isReverse ? " (chạy ngược từ cuối lên)" : ""}.`,
  );
  if (isDryRun || activeQueue.length === 0) {
    return;
  }

  let cviCacheMod = null;
  try {
    cviCacheMod = await import("@/lib/cvi-audit-cache");
    if (typeof cviCacheMod.warmCviCacheFromSurveys === "function") {
      const warmRes = await cviCacheMod.warmCviCacheFromSurveys(snapshot.surveys);
      const warmedCount =
        typeof warmRes === "number"
          ? warmRes
          : typeof warmRes?.warmed === "number"
            ? warmRes.warmed
            : typeof warmRes?.count === "number"
              ? warmRes.count
              : JSON.stringify(warmRes ?? 0);
      console.log(`[${formatVnNow()}] [CVI-Cache] Đã pre-warm ${warmedCount} câu hỏi từ lịch sử khảo sát.`);
    }
  } catch (cacheErr) {
    console.warn(
      `[${formatVnNow()}] [CVI-Cache] Bỏ qua pre-warm cache (${cacheErr instanceof Error ? cacheErr.message : String(cacheErr)}).`,
    );
  }

  let readyCount = 0;
  let pendingCviCount = 0;
  let failedCount = 0;
  let totalDiscarded = 0;
  let totalReplenished = 0;
  const staffReports = [];

  let sheetWriteChain = Promise.resolve();
  const withSheetWriteLock = (fn) => {
    const next = sheetWriteChain.then(fn, fn);
    sheetWriteChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  let cursor = 0;
  const workerCount = Math.max(1, Math.min(concurrency, activeQueue.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < activeQueue.length) {
        const i = cursor++;
        const { participant, existing, pendingFailedCount, readOnlyQuestions } = activeQueue[i];
        const t0 = Date.now();
        console.log(
          `\n[${formatVnNow()}] (${i + 1}/${activeQueue.length}) ${readOnlyQuestions ? `Đang chấm bổ sung bảng 6 chuyên gia (giữ nguyên 100% câu hỏi/đáp án)` : isFailedOnly ? `Đang viết lại ${pendingFailedCount} câu chưa đạt CVI` : "Đang chấm từng câu"} cho ${participant.name} (${participant.profile.primaryPositionName})...`,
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
            {
              responses: snapshot.responses,
              skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
              excludedBankScenarios: snapshot.excludedBankScenarios,
            },
          );

          if (readOnlyQuestions) {
            const needsBackfill = existing.questions.filter((q) => {
              const scores = q.cviAudit?.expertScores || [];
              if (scores.length < 6) return true;
              return scores.some(
                (es) => !es.expertName?.trim() || (es.evidence || "").trim().length < 55,
              );
            });
            const evalRes = await evaluateQuestionsWith6ExpertCvi(needsBackfill, participant.profile, {
              previousScenarios,
              weekKey,
              applyHardRules: false,
              onQuestionAudited: (q, idx, total) => {
                const cvi = q.cviAudit;
                const flag = cvi?.passed ? "PASS" : "FAIL";
                const scoreStr = cvi
                  ? `I-CVI=${cvi.iCvi.toFixed(2)} (${cvi.approvedExperts}/${cvi.totalResponded} CG)`
                  : "NO_CVI";
                console.log(`    · [Evidence-Only] Câu ${idx}/${total}: ${flag} | ${scoreStr}`);
              },
            });
            const auditedById = new Map(evalRes.auditedQuestions.map((q) => [q.id, q]));
            // Nếu có câu nào thiếu đủ 6/6 chuyên gia (do timeout thoáng qua), tự động chấm lại tối đa 2 lần để đạt 6/6 tuyệt đối
            for (let retryRound = 1; retryRound <= 2; retryRound++) {
              const incomplete = needsBackfill.filter((orig) => {
                const cur = auditedById.get(orig.id);
                return (cur?.cviAudit?.expertScores?.length || 0) < 6;
              });
              if (incomplete.length === 0) break;
              console.log(
                `    ↻ [Retry ${retryRound}/2] Bổ sung đủ 6/6 chuyên gia cho ${incomplete.length} câu còn thiếu...`,
              );
              const retryRes = await evaluateQuestionsWith6ExpertCvi(incomplete, participant.profile, {
                previousScenarios,
                weekKey,
                applyHardRules: false,
              });
              for (const rq of retryRes.auditedQuestions) {
                const prev = auditedById.get(rq.id);
                const prevLen = prev?.cviAudit?.expertScores?.length || 0;
                const newLen = rq.cviAudit?.expertScores?.length || 0;
                if (newLen >= prevLen && newLen > 0) {
                  auditedById.set(rq.id, rq);
                }
              }
            }
            const mergedQuestions = existing.questions.map((orig) => {
              const audited = auditedById.get(orig.id);
              if (!audited || !audited.cviAudit || (audited.cviAudit.expertScores || []).length === 0) {
                return orig;
              }
              // Bảo toàn nguyên văn 100% nội dung câu hỏi, phương án và trạng thái, chỉ gắn bảng 6 chuyên gia
              return {
                ...orig,
                cviAudit: {
                  ...audited.cviAudit,
                  rewriteCount: orig.cviAudit?.rewriteCount ?? audited.cviAudit.rewriteCount,
                  rewrittenFromNotes:
                    orig.cviAudit?.rewrittenFromNotes ?? audited.cviAudit.rewrittenFromNotes,
                  manualReviewRequired: orig.cviAudit?.manualReviewRequired,
                  manualDecision: orig.cviAudit?.manualDecision,
                },
              };
            });
            const mergedSummary = computeSurveyCviSummary(mergedQuestions);
            const updatedSurvey = {
              ...existing,
              questions: mergedQuestions,
              updatedAt: new Date().toISOString(),
            };
            await withSheetWriteLock(() => saveCompetencySurvey(updatedSurvey));
            if (updatedSurvey.status === "ready" || updatedSurvey.status === "in_progress" || updatedSurvey.status === "completed") {
              readyCount++;
            } else {
              pendingCviCount++;
            }
            const sec = ((Date.now() - t0) / 1000).toFixed(1);
            console.log(
              `  ✅ [${i + 1}/${activeQueue.length}] ${participant.name} (${sec}s, giữ nguyên đề/trạng thái=${updatedSurvey.status}): đã bổ sung bảng 6 chuyên gia cho ${evalRes.auditedQuestions.length} câu | đạt ${mergedSummary.passedCount}/${mergedSummary.totalQuestions}`,
            );
            continue;
          }

          const reaudited = await auditAndReplenishExistingSurvey(
            existing.questions,
            participant.profile,
            plan,
            weekKey,
            {
              previousScenarios,
              maxRewriteAttempts,
              maxReplenishRounds,
              targetTotalQuestions: EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
              rewriteFailedOnly: isFailedOnly && !isForceFullEvidence,
              forceReauditTruncated: isForceFullEvidence,
              allowBorrowReplenish: true,
              allowAiReplenish: true,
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
              onQuestionDiscarded: (q, reason) => {
                console.log(
                  `      ✕ Loại bỏ câu [${q.domainCode}] (${reason}) -> sẽ cấp bù câu mới & chấm CVI`,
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
          await withSheetWriteLock(() => saveCompetencySurvey(updatedSurvey));

          totalDiscarded += reaudited.discardedCount ?? 0;
          totalReplenished += reaudited.replenishedCount ?? 0;
          staffReports.push({
            staffId: participant.id,
            staffName: participant.name,
            positionName: participant.profile.primaryPositionName,
            status: updatedSurvey.status,
            passedCount: reaudited.cviSummary.passedCount,
            totalQuestions: reaudited.cviSummary.totalQuestions,
            failedCount: reaudited.cviSummary.failedCount,
            discardedCount: reaudited.discardedCount ?? 0,
            replenishedCount: reaudited.replenishedCount ?? 0,
            replenishRoundsUsed: reaudited.replenishRoundsUsed ?? 0,
            borrowedCount: reaudited.cviSummary.borrowedCount,
          });

          const sec = ((Date.now() - t0) / 1000).toFixed(1);
          const pct = Math.round(reaudited.cviSummary.passRate * 100);
          if (updatedSurvey.status === "ready") readyCount++;
          else pendingCviCount++;
          console.log(
            `  ✅ [${i + 1}/${activeQueue.length}] ${participant.name} (${sec}s): status=${updatedSurvey.status} | đạt ${reaudited.cviSummary.passedCount}/${reaudited.cviSummary.totalQuestions} (${pct}%) | viết lại=${reaudited.cviSummary.rewrittenCount ?? 0} | loại=${reaudited.discardedCount ?? 0} | cấp bù=${reaudited.replenishedCount ?? 0} (${reaudited.replenishRoundsUsed ?? 0} đợt) | vay mượn=${reaudited.cviSummary.borrowedCount}`,
          );
        } catch (err) {
          failedCount++;
          console.error(
            `  ❌ [${i + 1}/${activeQueue.length}] Lỗi khi chấm ${participant.name}:`,
            err instanceof Error ? err.message : String(err),
          );
        }
      }
    }),
  );

  try {
    if (cviCacheMod && typeof cviCacheMod.getCviCacheStats === "function") {
      const cacheStats = cviCacheMod.getCviCacheStats();
      console.log(`[${formatVnNow()}] [CVI-Cache] Thống kê cuối phiên: ${JSON.stringify(cacheStats)}`);
    }
  } catch {
    // ignore cache stats error
  }

  const logDir = path.join(process.env.LOCALAPPDATA || WORKSPACE, "NurseScheduler", "logs");
  try {
    fs.mkdirSync(logDir, { recursive: true });
    const reportPath = path.join(logDir, `cvi-replenish-report-${weekKey}.json`);
    fs.writeFileSync(
      reportPath,
      JSON.stringify(
        {
          weekKey,
          generatedAt: new Date().toISOString(),
          mode: isFailedOnly ? "failed-only-replenish" : "full-replenish",
          maxRewriteAttempts,
          maxReplenishRounds,
          readyCount,
          pendingCviCount,
          failedCount,
          totalDiscarded,
          totalReplenished,
          items: staffReports,
        },
        null,
        2,
      ),
      "utf8",
    );
    console.log(
      `[${formatVnNow()}] Đã lưu báo cáo loại bỏ & cấp bù CVI (${staffReports.length} nhân sự): ${reportPath}`,
    );
  } catch (reportErr) {
    console.warn("Không thể ghi báo cáo CVI replenish JSON:", reportErr);
  }

  console.log(
    `\n[${formatVnNow()}] HOÀN TẤT TUẦN ${weekKey}: ready=${readyCount}, pending_cvi=${pendingCviCount}, failed=${failedCount}, discarded=${totalDiscarded}, replenished=${totalReplenished}`,
  );
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
