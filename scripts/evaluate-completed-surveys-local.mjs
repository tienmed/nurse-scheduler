/**
 * [QWEN3] Chạy đánh giá độc lập 6/6 chuyên gia cục bộ cho các bài khảo sát đã hoàn tất 100%
 * nhưng còn thiếu chuyên gia (ví dụ bị timeout trên Vercel Serverless).
 *
 * Cách dùng:
 *   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/evaluate-completed-surveys-local.mjs --week=2026-12-07 [--staff="Thịnh"]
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

const weekKey = parseArg("--week=");
const staffFilter = parseArg("--staff=").toLowerCase();
const forceFresh = process.argv.includes("--fresh");

if (!weekKey) {
  console.error("Thiếu tham số --week=YYYY-MM-DD");
  process.exit(1);
}

console.log(`=== ĐÁNH GIÁ ĐỘC LẬP 6/6 CHUYÊN GIA (TUẦN ${weekKey}) ===`);

const [appData, snapshot] = await Promise.all([
  getAppData({ ignoreHorizon: true }),
  loadCompetencySnapshot(),
]);

const candidates = snapshot.surveys.filter((sv) => {
  if (sv.weekKey !== weekKey) return false;
  if (!sv.questions || sv.questions.length === 0) return false;
  if (staffFilter && !(sv.staffName || "").toLowerCase().includes(staffFilter) && !(sv.staffId || "").toLowerCase().includes(staffFilter)) {
    return false;
  }
  const resps = snapshot.responses.filter((r) => r.surveyId === sv.id);
  return resps.length >= sv.questions.length;
});

console.log(`Tìm thấy ${candidates.length} bài khảo sát đã hoàn tất 100% khớp điều kiện.`);

for (const sv of candidates) {
  const existingEval = forceFresh
    ? null
    : snapshot.getIndividualExpertEvaluation(weekKey, sv.staffId);
  if (existingEval && existingEval.status === "completed" && existingEval.respondedCount >= 6) {
    console.log(`✔ [SKIP] ${sv.staffName} (${sv.staffId}): đã đủ 6/6 chuyên gia độc lập (${existingEval.consensusStatus}, ${existingEval.consensusPercent}%).`);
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
  const currentSummary = staffSummaries.find((sm) => sm.weekKey === weekKey) || null;
  const prevSummary = staffSummaries.find((sm) => sm.weekKey !== weekKey) || null;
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

  console.log(`→ Đang chạy 6/6 chuyên gia độc lập cho ${staffName} (${rawEvidence.length}/${sv.questions.length} câu)...`);

  const panelRes = await evaluateCompetencyWith6ExpertPanel({
    staffName,
    staffId: sv.staffId,
    surveyId: sv.id,
    weekKey,
    primaryPositionName,
    adjacentPositionNames,
    currentRadar,
    prevRadar: prevSummary?.radar || null,
    weakDomains,
    completedWeeksCount: Math.max(1, staffSummaries.length),
    answeredCount: rawEvidence.length,
    totalQuestions: sv.questions.length,
    rawEvidence,
    existingOpinions: existingEval?.opinions || [],
  });

  if (!panelRes?.fullReport) {
    console.error(`✖ [FAIL] ${staffName}: AI nội viện không phản hồi.`);
    continue;
  }

  const report = panelRes.fullReport;
  await saveIndividualExpertEvaluation(report);

  if (currentSummary) {
    const baseInsight = currentSummary.aiInsightManager
      .replace(/^\[[\s\S]*?\]\s*[\s\S]*?(?=\n\n|$)/, "")
      .trim();
    await saveCompetencySummary({
      ...currentSummary,
      aiInsightManager: baseInsight
        ? `${panelRes.formattedManagerSummary}\n\n${baseInsight}`
        : panelRes.formattedManagerSummary,
    });
  }

  console.log(
    `✔ [DONE] ${staffName}: ${report.respondedCount}/6 CG | status=${report.consensusStatus} | đồng thuận=${report.consensusPercent ?? "N/A"}% (${report.agreedCount ?? 0}/6) | trung vị=${report.medianBenner ?? "N/A"} | biên độ=${report.minBenner ?? "?"}–${report.maxBenner ?? "?"} (spread=${report.spread ?? "?"})`,
  );
  for (const op of report.opinions) {
    console.log(`   - ${op.expertName} [${op.modelUsed}]: Bậc ${op.assessedBennerLevel.toFixed(1)} | Rủi ro: ${(op.identifiedRisk || "").slice(0, 120)}`);
  }
  if (report.disagreementSynthesis) {
    console.log(`   ⚠ LÝ DO CHƯA ĐẠT ĐỒNG THUẬN (${report.disagreementSynthesis.generatedBy}):`);
    console.log(`     ${report.disagreementSynthesis.summary}`);
    for (const pt of report.disagreementSynthesis.divergencePoints) {
      console.log(`     • ${pt}`);
    }
  }
}
