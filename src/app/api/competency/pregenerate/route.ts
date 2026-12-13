import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { checkCompetencyManagerAccess } from "@/lib/session";
import {
  computeAdaptivePlan,
  computeCurrentBennerLevel,
  computeSurveyCviSummary,
  EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
  isWeekendSurveyWindowOpen,
} from "@/lib/competency-framework";
import {
  getStaffPreviousScenarios,
  loadCompetencySnapshot,
  markPracticalLessonsAppliedForWeek,
  saveCompetencySurvey,
} from "@/lib/competency-store";
import { auditAndReplenishExistingSurvey, warmCviCacheFromSurveys } from "@/lib/competency-ai";
import {
  assembleWeeklySurveyForParticipant,
  listWeeklySurveyParticipants,
} from "@/lib/competency-survey-assembler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function isAuthorizedRequest(request: Request): Promise<boolean> {
  const cronSecret = (
    process.env.CRON_SECRET ||
    process.env.AI_API_TOKEN ||
    process.env.AUTH_SECRET ||
    ""
  ).trim();
  const authHeader = request.headers.get("authorization")?.trim() || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() || "";
  const providedSecret = bearerToken || headerSecret;
  if (cronSecret && providedSecret && providedSecret === cronSecret) {
    return true;
  }

  const { allowed } = await checkCompetencyManagerAccess();
  return allowed;
}

/**
 * [QWEN3] Endpoint sinh sẵn bộ 24 câu khảo sát cuối tuần vào tối Thứ 6 (21:00 giờ VN)
 * cho toàn bộ điều dưỡng đang hoạt động, hoặc cho 1 nhân sự cụ thể (staffId).
 */
export async function POST(request: Request) {
  try {
    const allowed = await isAuthorizedRequest(request);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Không có quyền kích hoạt sinh bộ câu hỏi." },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => ({} as Record<string, unknown>));
    const targetStaffId = typeof body.staffId === "string" ? body.staffId : null;
    const force = Boolean(body.force);
    const auditOnly = Boolean(body.auditOnly);
    const maxQuestionsPerCall =
      typeof body.maxQuestionsPerCall === "number" && Number.isFinite(body.maxQuestionsPerCall)
        ? Math.max(1, Math.min(25, Math.floor(body.maxQuestionsPerCall)))
        : undefined;

    const windowInfo = isWeekendSurveyWindowOpen();
    const weekKey = typeof body.weekKey === "string" && body.weekKey ? body.weekKey : windowInfo.weekKey;

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;
    warmCviCacheFromSurveys(store.surveys);
    const weeklyHotspots = snapshot.getWeeklyHotspots(weekKey);
    const crossTrainingTargets = snapshot.crossTrainingTargets;
    const projectDirection = snapshot.projectDirection;
    const practicalLessons = snapshot.practicalLessons;
    const appliedPracticalLessonIds = new Set<string>();

    let targetParticipants = listWeeklySurveyParticipants(
      appData,
      crossTrainingTargets,
      snapshot.expertConsultations,
      weekKey,
    );
    if (targetStaffId) {
      targetParticipants = targetParticipants.filter((p) => p.id === targetStaffId);
    }

    const results: Array<{
      staffId: string;
      staffName: string;
      status: "created" | "audited" | "skipped_exists" | "kept_existing_cvi_failed";
      surveyStatus?: string;
      generatedBy?: string;
      cviPassedCount?: number;
      cviFailedCount?: number;
      manualAcceptedCount?: number;
      totalQuestions?: number;
      cviPassRate?: number;
      borrowedCount?: number;
      replenishedCount?: number;
      discardedCount?: number;
      replenishRoundsUsed?: number;
      remainingUnauditedCount?: number;
      remainingWorkCount?: number;
    }> = [];

    for (const participant of targetParticipants) {
      const existing = store.surveys.find(
        (s) => s.staffId === participant.id && s.weekKey === weekKey,
      );
      const existingCviSummary = existing
        ? computeSurveyCviSummary(existing.questions)
        : null;
      const isInProgressOrCompleted =
        existing?.status === "in_progress" || existing?.status === "completed";
      const existingNeedsCviAudit = Boolean(
        existing &&
          !isInProgressOrCompleted &&
          (existing.status === "pending_cvi" ||
            !existingCviSummary?.meetsOfficialThreshold ||
            (existingCviSummary?.failedCount ?? 0) > 0 ||
            (existingCviSummary?.manualReviewCount ?? 0) > 0 ||
            (existingCviSummary?.passedCount ?? 0) < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT ||
            existing.questions.length < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT),
      );

      // Bảo toàn tuyệt đối bài khảo sát đang làm dở / đã hoàn tất khi chỉ chạy auditOnly hoặc !force
      if (existing && isInProgressOrCompleted && (auditOnly || !force)) {
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          status: "skipped_exists",
          surveyStatus: existing.status,
          generatedBy: existing.generatedBy,
          cviPassedCount: existingCviSummary?.passedCount ?? 0,
          totalQuestions: existingCviSummary?.totalQuestions ?? existing.questions.length,
          cviPassRate: existingCviSummary?.passRate ?? 0,
          borrowedCount: existingCviSummary?.borrowedCount ?? 0,
        });
        continue;
      }

      // Nhánh 1: Chấm lại CVI / sinh bù cho bộ đề đã có (auditOnly, pending_cvi, hoặc bộ đề cũ trạng thái ready nhưng chưa đạt >80% I-CVI)
      if (existing && (auditOnly || (!force && existingNeedsCviAudit))) {
        const historySummaries = store.summaries.filter((sm) => sm.staffId === participant.id);
        participant.profile.currentBennerLevel = computeCurrentBennerLevel(
          historySummaries,
          participant.profile.anchorBennerLevel,
        );
        const plan = computeAdaptivePlan(historySummaries, 24);
        const previousScenarios = getStaffPreviousScenarios(
          store.surveys,
          participant.id,
          weekKey,
          {
            responses: store.responses,
            skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
            excludedBankScenarios: snapshot.excludedBankScenarios,
          },
        );
        const reaudited = await auditAndReplenishExistingSurvey(
          existing.questions,
          participant.profile,
          plan,
          weekKey,
          {
            previousScenarios,
            maxQuestionsPerCall,
            targetTotalQuestions: EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
            allowBorrowReplenish: true,
            allowAiReplenish: true,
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
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          status: "audited",
          surveyStatus: updatedSurvey.status,
          generatedBy: updatedSurvey.generatedBy,
          cviPassedCount: reaudited.cviSummary.passedCount,
          cviFailedCount: reaudited.cviSummary.failedCount,
          manualAcceptedCount: reaudited.cviSummary.manualAcceptedCount ?? 0,
          totalQuestions: reaudited.cviSummary.totalQuestions,
          cviPassRate: reaudited.cviSummary.passRate,
          borrowedCount: reaudited.cviSummary.borrowedCount,
          replenishedCount: reaudited.replenishedCount,
          discardedCount: reaudited.discardedCount,
          replenishRoundsUsed: reaudited.replenishRoundsUsed,
          remainingUnauditedCount: reaudited.remainingUnauditedCount,
          remainingWorkCount: reaudited.remainingWorkCount,
        });
        continue;
      }

      if (existing && !force) {
        const summary = existingCviSummary ?? computeSurveyCviSummary(existing.questions);
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          status: "skipped_exists",
          surveyStatus: existing.status,
          generatedBy: existing.generatedBy,
          cviPassedCount: summary.passedCount,
          totalQuestions: summary.totalQuestions,
          cviPassRate: summary.passRate,
          borrowedCount: summary.borrowedCount,
        });
        continue;
      }

      const survey = await assembleWeeklySurveyForParticipant({
        participant,
        weekKey,
        existingSurvey: existing,
        allSurveys: store.surveys,
        allSummaries: store.summaries,
        allResponses: store.responses,
        skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
        excludedBankScenarios: snapshot.excludedBankScenarios,
        weeklyHotspots,
        projectDirection,
        practicalLessons,
      });

      const summary = computeSurveyCviSummary(survey.questions);

      // Bảo toàn đề cũ nếu nhân sự đang làm dở/hoàn tất mà bộ mới bị pending_cvi (tránh hỏng dữ liệu)
      if (
        existing &&
        (existing.status === "in_progress" || existing.status === "completed") &&
        survey.status === "pending_cvi"
      ) {
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          status: "kept_existing_cvi_failed",
          surveyStatus: existing.status,
          generatedBy: survey.generatedBy,
          cviPassedCount: summary.passedCount,
          totalQuestions: summary.totalQuestions,
          cviPassRate: summary.passRate,
          borrowedCount: summary.borrowedCount,
        });
        continue;
      }

      await saveCompetencySurvey(survey);
      for (const q of survey.questions) {
        if (Array.isArray(q.practicalLessonIds)) {
          for (const lid of q.practicalLessonIds) appliedPracticalLessonIds.add(lid);
        }
      }
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        status: "created",
        surveyStatus: survey.status,
        generatedBy: survey.generatedBy,
        cviPassedCount: summary.passedCount,
        totalQuestions: summary.totalQuestions,
        cviPassRate: summary.passRate,
        borrowedCount: summary.borrowedCount,
      });
    }

    if (appliedPracticalLessonIds.size > 0) {
      await markPracticalLessonsAppliedForWeek(
        Array.from(appliedPracticalLessonIds),
        weekKey,
      ).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      weekKey,
      totalProcessed: results.length,
      createdCount: results.filter((r) => r.status === "created" || r.status === "audited").length,
      readyCount: results.filter((r) => r.surveyStatus === "ready").length,
      pendingCviCount: results.filter((r) => r.surveyStatus === "pending_cvi").length,
      keptExistingCount: results.filter((r) => r.status === "kept_existing_cvi_failed").length,
      results,
    });
  } catch (error) {
    console.error("❌ [API competency/pregenerate] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể sinh bộ câu hỏi khảo sát lúc này." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  // Hỗ trợ Vercel Cron (GET + Authorization: Bearer CRON_SECRET)
  return POST(request);
}
