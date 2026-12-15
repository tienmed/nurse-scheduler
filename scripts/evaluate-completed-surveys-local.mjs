/**
 * [QWEN3] Chạy đánh giá độc lập 6/6 chuyên gia cục bộ qua ShopAIKey cho các bài khảo sát đã hoàn tất
 * (bao gồm cả bài hoàn tất sớm `status === "completed"` lẫn bài đủ 100% câu trả lời) nhưng còn thiếu chuyên gia.
 * Bảo lưu tuyệt đối 100% quan điểm của chuyên gia đã đánh giá, chỉ chạy bù đúng chuyên gia còn thiếu.
 *
 * Cách dùng:
 *   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/evaluate-completed-surveys-local.mjs [--week=2026-11-30|all] [--staff="Thịnh"] [--concurrency=2]
 */
// Đảm bảo script local không bị .env.local (từ vercel env pull) đánh lừa là đang chạy Vercel Serverless
delete process.env.VERCEL;

import { getAppData } from "../src/lib/repository.ts";
import {
  COMPETENCY_DOMAIN_CODES,
  computeRadarCoverageFromResponses,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
} from "../src/lib/competency-framework.ts";
import {
  loadCompetencySnapshot,
  saveCompetencySummary,
  saveIndividualExpertEvaluation,
} from "../src/lib/competency-store.ts";
import { evaluateCompetencyWith6ExpertPanel } from "../src/lib/competency-ai.ts";

function parseArg(prefix) {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : "";
}

const weekArg = parseArg("--week=");
const weekFilter = !weekArg || weekArg.toLowerCase() === "all" ? "" : weekArg;
const staffFilter = parseArg("--staff=").toLowerCase();
const forceFresh = process.argv.includes("--fresh");
const onlyFull = process.argv.includes("--only-full");
const maxExtraPasses = Math.max(0, Number(parseArg("--max-retries=") || "2") || 2);

console.log(
  `=== ĐÁNH GIÁ ĐỘC LẬP 6/6 CHUYÊN GIA QUA SHOPAIKEY (${weekFilter ? `TUẦN ${weekFilter}` : "TẤT CẢ CÁC TUẦN"}) ===`,
);

const [appData, snapshot] = await Promise.all([
  getAppData({ ignoreHorizon: true }),
  loadCompetencySnapshot(),
]);

const candidates = snapshot.surveys
  .filter((sv) => {
    if (weekFilter && sv.weekKey !== weekFilter) return false;
    if (!sv.questions || sv.questions.length === 0) return false;
    if (
      staffFilter &&
      !(sv.staffName || "").toLowerCase().includes(staffFilter) &&
      !(sv.staffId || "").toLowerCase().includes(staffFilter)
    ) {
      return false;
    }
    const resps = snapshot.responses.filter((r) => r.surveyId === sv.id);
    if (resps.length === 0) return false;
    if (onlyFull) {
      return resps.length >= sv.questions.length;
    }
    return sv.status === "completed" || resps.length >= sv.questions.length;
  })
  .sort((a, b) => a.weekKey.localeCompare(b.weekKey) || (a.staffName || "").localeCompare(b.staffName || ""));

console.log(`Tìm thấy ${candidates.length} bài khảo sát đã hoàn tất khớp điều kiện.`);

let skippedCount = 0;
let completedFullCount = 0;
let partialOrFailedCount = 0;

for (const sv of candidates) {
  const svWeekKey = sv.weekKey;
  const existingEval = forceFresh
    ? null
    : snapshot.getIndividualExpertEvaluation(svWeekKey, sv.staffId);
  if (existingEval && existingEval.respondedCount >= 6) {
    skippedCount += 1;
    console.log(
      `✔ [SKIP/BẢO LƯU] [${svWeekKey}] ${sv.staffName} (${sv.staffId}): đã đủ ${existingEval.respondedCount}/6 chuyên gia độc lập (${existingEval.consensusStatus}, ${existingEval.consensusPercent ?? "N/A"}%).`,
    );
    continue;
  }

  const svResps = snapshot.responses.filter((r) => r.surveyId === sv.id);
  const member = appData.staff.find((s) => s.id === sv.staffId);
  const extMember = !member
    ? (appData.externalSubscribers || []).find((e) => e.id === sv.staffId)
    : null;
  const profile = member
    ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
    : extMember
      ? resolveExternalNurseProfile(extMember)
      : null;
  const staffName = member?.name || extMember?.name || sv.staffName;
  const primaryPositionName = profile?.primaryPositionName || sv.primaryPositionName;
  const adjacentPositionNames = profile?.adjacentPositionNames || [];

  const staffSummaries = snapshot.summaries
    .filter((sm) => sm.staffId === sv.staffId)
    .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
  const currentSummary = staffSummaries.find((sm) => sm.weekKey === svWeekKey) || null;
  const prevSummary = staffSummaries.find((sm) => sm.weekKey !== svWeekKey) || null;
  const cov = computeRadarCoverageFromResponses(svResps, prevSummary?.radar || null);
  const currentRadar = currentSummary?.radar || cov.radar;
  const weakDomains =
    currentSummary?.weakDomains ||
    [...COMPETENCY_DOMAIN_CODES]
      .sort((a, b) => currentRadar[a] - currentRadar[b])
      .slice(0, 2);

  const rawEvidence = sv.questions
    .map((q) => {
      const r = svResps.find((item) => item.questionIndex === q.index);
      if (!r) return null;
      const opt = q.options.find((o) => o.id === r.selectedOptionId);
      if (!opt) return null;
      return {
        positionName: q.positionName || primaryPositionName,
        domain: q.domainCode,
        scenario: q.scenario,
        chosenOptionText: opt.text,
      };
    })
    .filter(Boolean);

  let carriedOpinions = [...(existingEval?.opinions || [])];
  const preservedCount = carriedOpinions.length;
  console.log(
    `→ [${svWeekKey}] Đang chạy bù ${6 - preservedCount}/6 chuyên gia (bảo lưu ${preservedCount}/6) cho ${staffName} (${rawEvidence.length}/${sv.questions.length} câu)...`,
  );

  let latestPanelRes = null;
  for (let pass = 0; pass <= maxExtraPasses; pass++) {
    if (pass > 0) {
      console.log(
        `  ↻ [${svWeekKey}] ${staffName}: retry chọn lọc lần ${pass}/${maxExtraPasses} cho ${6 - carriedOpinions.length} chuyên gia còn thiếu (bảo lưu ${carriedOpinions.length}/6)...`,
      );
    }
    const panelRes = await evaluateCompetencyWith6ExpertPanel({
      staffName,
      staffId: sv.staffId,
      surveyId: sv.id,
      weekKey: svWeekKey,
      primaryPositionName,
      adjacentPositionNames,
      currentRadar,
      prevRadar: prevSummary?.radar || null,
      weakDomains,
      completedWeeksCount: Math.max(1, staffSummaries.length),
      answeredCount: rawEvidence.length,
      totalQuestions: sv.questions.length,
      rawEvidence,
      existingOpinions: carriedOpinions,
    });

    if (panelRes?.fullReport) {
      latestPanelRes = panelRes;
      carriedOpinions = [...panelRes.fullReport.opinions];
      await saveIndividualExpertEvaluation(panelRes.fullReport);
      if (panelRes.fullReport.respondedCount >= 6) {
        break;
      }
    }
  }

  if (!latestPanelRes?.fullReport) {
    partialOrFailedCount += 1;
    console.error(`✖ [FAIL] [${svWeekKey}] ${staffName}: Không nhận được phản hồi chuyên gia.`);
    continue;
  }

  const report = latestPanelRes.fullReport;
  if (report.respondedCount >= 6) {
    completedFullCount += 1;
  } else {
    partialOrFailedCount += 1;
  }

  if (currentSummary) {
    const baseInsight = (currentSummary.aiInsightManager || "")
      .replace(/^\[[\s\S]*?\]\s*[\s\S]*?(?=\n\n|$)/, "")
      .trim();
    await saveCompetencySummary({
      ...currentSummary,
      aiInsightManager: baseInsight
        ? `${latestPanelRes.formattedManagerSummary}\n\n${baseInsight}`
        : latestPanelRes.formattedManagerSummary,
    });
  }

  console.log(
    `✔ [DONE] [${svWeekKey}] ${staffName}: ${report.respondedCount}/6 CG | status=${report.consensusStatus} | đồng thuận=${report.consensusPercent ?? "N/A"}% (${report.agreedCount ?? 0}/6) | trung vị=${report.medianBenner ?? "N/A"} | biên độ=${report.minBenner ?? "?"}–${report.maxBenner ?? "?"} (spread=${report.spread ?? "?"})`,
  );
  for (const op of report.opinions) {
    console.log(
      `   - ${op.expertName} [${op.modelUsed}]: Bậc ${op.assessedBennerLevel.toFixed(1)} | Rủi ro: ${(op.identifiedRisk || "").slice(0, 120)}`,
    );
  }
  if (report.disagreementSynthesis) {
    console.log(`   ⚠ LÝ DO CHƯA ĐẠT ĐỒNG THUẬN (${report.disagreementSynthesis.generatedBy}):`);
    console.log(`     ${report.disagreementSynthesis.summary}`);
    for (const pt of report.disagreementSynthesis.divergencePoints) {
      console.log(`     • ${pt}`);
    }
  }
}

console.log(
  `\n=== TỔNG KẾT === Bảo lưu (đã đủ 6/6): ${skippedCount} | Chạy bù đạt 6/6: ${completedFullCount} | Còn thiếu/lỗi: ${partialOrFailedCount}`,
);
if (partialOrFailedCount > 0) {
  process.exitCode = 1;
}
