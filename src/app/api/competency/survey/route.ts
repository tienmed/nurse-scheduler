import { after, NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext, resolveRequestActor } from "@/lib/session";
import {
  applySimulatedOpenWindow,
  resolveParticipantByStaffId,
} from "@/lib/competency-owner-preview";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import { confirmProjectConsentByEmail } from "@/lib/project-consent-store";
import {
  classifyPositionGroup,
  COMPETENCY_DOMAIN_CODES,
  computeAdaptivePlan,
  computeRadarCoverageFromResponses,
  encodeStrategicSourceRef,
  isWeekendSurveyWindowOpen,
  isExternalWithoutInternalBhyt,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
  stripBennerLevels,
} from "@/lib/competency-framework";
import {
  addAnonymousFeedback,
  clearSurveySkipMetaForQuestion,
  loadCompetencySnapshot,
  loadCompetencyStore,
  saveCompetencyResponse,
  saveCompetencySummary,
  saveCompetencySurvey,
  saveIndividualExpertEvaluation,
  saveSurveySkipMeta,
} from "@/lib/competency-store";
import {
  classifySurveySkips,
  isValidSkipReasonCode,
} from "@/lib/competency-skip-analytics";
import {
  buildCollectiveImpactBridge,
  buildCompanionJourneySummary,
  buildImmediateContributionSummary,
  buildPersonalGapMirror,
  buildPersonalProgressTimeline,
  buildPracticalTakeaways,
  buildScenarioReflections,
  buildWeeklyMissionBrief,
  resolveParticipantAudienceTone,
  type ParticipantValuePayload,
} from "@/lib/competency-participant-value";
import { computeStaffMedianReferenceRadar } from "@/lib/competency-radar-reference";
import {
  applyOrientationToStaffProfile,
  assembleWeeklySurveyForParticipant,
} from "@/lib/competency-survey-assembler";
import {
  buildPersonalReportInsights,
  evaluateCompetencyWith6ExpertPanel,
  generateLongitudinalNarrativeWithAI,
  warmCviCacheFromSurveys,
  type PersonalReportSummary,
} from "@/lib/competency-ai";
import { redactPositionNamesForNurse } from "@/lib/competency-mentor-guidance";
import type {
  CompetencyDomainCode,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * [QWEN3] Chạy nền Hội đồng 6 Chuyên gia Độc lập qua Next.js 16 `after()` sau khi trả response cho điều dưỡng:
 * - Không làm treo màn hình kết quả / lưu câu trả lời trên mobile.
 * - Chỉ kích hoạt khi bài đạt 100% câu hỏi (không phải trial) và chưa đủ 6/6 chuyên gia.
 * - Bảo lưu tuyệt đối 100% nhận định gốc của các chuyên gia đã hoàn tất trước đó.
 */
function scheduleBackground6ExpertEvaluation(params: {
  staffName: string;
  staffId: string;
  surveyId: string;
  weekKey: string;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: ReturnType<typeof computeRadarCoverageFromResponses>["radar"];
  prevRadar: ReturnType<typeof computeRadarCoverageFromResponses>["radar"] | null;
  weakDomains: CompetencyDomainCode[];
  completedWeeksCount: number;
  answeredCount: number;
  totalQuestions: number;
  rawEvidence: Array<{
    positionName: string;
    domain: string;
    scenario: string;
    chosenOptionText: string;
  }>;
  skipProfile?: ReturnType<typeof classifySurveySkips>;
  existingOpinions: NonNullable<
    ReturnType<Awaited<ReturnType<typeof loadCompetencySnapshot>>["getIndividualExpertEvaluation"]>
  >["opinions"];
}): void {
  if (
    params.totalQuestions <= 0 ||
    params.answeredCount < params.totalQuestions ||
    params.existingOpinions.length >= 6
  ) {
    return;
  }

  const run = async () => {
    try {
      const panelRes = await evaluateCompetencyWith6ExpertPanel({
        staffName: params.staffName,
        staffId: params.staffId,
        surveyId: params.surveyId,
        weekKey: params.weekKey,
        primaryPositionName: params.primaryPositionName,
        adjacentPositionNames: params.adjacentPositionNames,
        currentRadar: params.currentRadar,
        prevRadar: params.prevRadar,
        weakDomains: params.weakDomains,
        completedWeeksCount: params.completedWeeksCount,
        answeredCount: params.answeredCount,
        totalQuestions: params.totalQuestions,
        rawEvidence: params.rawEvidence,
        skipProfile: params.skipProfile,
        existingOpinions: params.existingOpinions,
        skipAuditLog: false,
      });

      if (
        panelRes?.fullReport &&
        panelRes.fullReport.opinions.length > params.existingOpinions.length
      ) {
        await saveIndividualExpertEvaluation(panelRes.fullReport);
      }
    } catch (err) {
      console.error(
        `⚠️ [Background 6-Expert Eval] Không thể hoàn tất chấm nền cho ${params.staffName} (${params.weekKey}):`,
        err,
      );
    }
  };

  try {
    after(run);
  } catch {
    // Fallback an toàn ngoài request scope (ví dụ unit test)
  }
}

function resolveCurrentParticipant(
  appData: Awaited<ReturnType<typeof getAppData>>,
  email: string,
) {
  const lower = email.trim().toLowerCase();
  const matchedStaff = appData.staff.find((s) => s.email?.trim().toLowerCase() === lower);
  if (matchedStaff) {
    return {
      id: matchedStaff.id,
      name: matchedStaff.name,
      email: matchedStaff.email?.trim().toLowerCase() || lower,
      isExternal: false,
      profile: resolveStaffPositionMatrix(
        matchedStaff,
        appData.positions,
        appData.weeklySchedule,
      ),
    };
  }

  const matchedExternal = (appData.externalSubscribers || []).find(
    (e) =>
      e.active !== false &&
      e.email.trim().toLowerCase() === lower &&
      Array.isArray(e.channels) &&
      e.channels.map((c) => c.toLowerCase()).includes("competency"),
  );
  if (matchedExternal) {
    return {
      id: matchedExternal.id,
      name: matchedExternal.name,
      email: matchedExternal.email.trim().toLowerCase(),
      isExternal: true,
      profile: resolveExternalNurseProfile(matchedExternal),
    };
  }

  if (!lower || lower === "admin@nurseflow.local") {
    const fallbackStaff =
      appData.staff.find((s) => s.active && s.positionIds.length > 0) ||
      appData.staff[0] ||
      null;
    if (fallbackStaff) {
      return {
        id: fallbackStaff.id,
        name: fallbackStaff.name,
        email: fallbackStaff.email?.trim().toLowerCase() || "",
        isExternal: false,
        profile: resolveStaffPositionMatrix(
          fallbackStaff,
          appData.positions,
          appData.weeklySchedule,
        ),
      };
    }
  }

  return null;
}

/**
 * [QWEN3] GET /api/competency/survey
 * Lấy phiên khảo sát cuối tuần cá nhân (đã loại bỏ hoàn toàn `bennerLevel` khỏi payload)
 * kèm lịch sử Biểu đồ Radar diễn tiến và nhận xét AI nội viện.
 */
export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const tokenPayload = verifyCompetencyAccessToken(reqUrl.searchParams.get("t"));
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });
    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    const asStaffId = reqUrl.searchParams.get("asStaffId")?.trim() || "";
    const simulateOpenParam = reqUrl.searchParams.get("simulateOpen");
    const wantsSimulateOpen = simulateOpenParam === "1" || simulateOpenParam === "true";

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;
    warmCviCacheFromSurveys(store.surveys);
    const weeklyHotspots = snapshot.getWeeklyHotspots(windowStatus.weekKey);
    const crossTrainingTargets = snapshot.crossTrainingTargets;
    const projectDirection = snapshot.projectDirection;

    let ownerPreviewMeta: {
      active: boolean;
      targetStaffId: string;
      targetStaffName: string;
      targetIsExternal: boolean;
      simulatedOpen: boolean;
      realWindowIsOpen: boolean;
    } | null = null;
    let effectiveWindowStatus = windowStatus;
    let currentParticipant: ReturnType<typeof resolveCurrentParticipant> = null;

    if (asStaffId) {
      const { actor } = await resolveRequestActor({ request, appData });
      if (!actor?.capabilities.isProjectOwner) {
        return NextResponse.json(
          { ok: false, error: "Chỉ Chủ dự án mới có quyền xem dưới góc nhìn người tham gia khác." },
          { status: 403 },
        );
      }

      const previewTarget = resolveParticipantByStaffId(appData, asStaffId);
      if (!previewTarget) {
        return NextResponse.json(
          { ok: false, error: "Không tìm thấy người tham gia được chọn." },
          { status: 404 },
        );
      }

      const simResult = applySimulatedOpenWindow(windowStatus, wantsSimulateOpen);
      effectiveWindowStatus = simResult.effectiveWindowStatus;
      currentParticipant = previewTarget;
      ownerPreviewMeta = {
        active: true,
        targetStaffId: previewTarget.id,
        targetStaffName: previewTarget.name,
        targetIsExternal: previewTarget.isExternal,
        simulatedOpen: simResult.simulatedOpen,
        realWindowIsOpen: simResult.realWindowIsOpen,
      };
    } else {
      currentParticipant = resolveCurrentParticipant(
        appData,
        tokenPayload?.email || otpSession?.email || user?.email || "",
      );
    }
    if (!currentParticipant) {
      return NextResponse.json(
        { ok: false, error: "Tài khoản chưa được kích hoạt tham gia Chương trình Phát triển bản thân." },
        { status: 404 },
      );
    }

    const historySummaries = store.summaries
      .filter((sm) => sm.staffId === currentParticipant.id)
      .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));

    const profile = currentParticipant.profile;
    if (!currentParticipant.isExternal) {
      const consultation = snapshot.expertConsultations[currentParticipant.id];
      applyOrientationToStaffProfile(
        profile,
        crossTrainingTargets[currentParticipant.id],
        appData.positions,
        consultation?.positionFitStatuses,
        24,
        {
          consultation,
          completedSurveyWeeks: historySummaries.length,
        },
      );
    } else {
      // RHM dùng chung hệ thống BHYT/BHXH nên bật mặc định; Tổng quát ngoài PK & Sản - Phụ ngoại trú không hỏi BHYT nội bộ
      profile.bhytFocus = !isExternalWithoutInternalBhyt(profile.primaryGroup);
    }

    let survey = store.surveys.find(
      (s) => s.staffId === currentParticipant.id && s.weekKey === windowStatus.weekKey,
    );

    // Nếu cổng đang mở (T7-CN) mà chưa kịp pre-generate tối T6, sinh ngay tự động qua cùng pipeline chuẩn
    // Tuyệt đối KHÔNG tự sinh/ghi đè survey vào Google Sheets khi đang ở chế độ Chủ dự án xem thử (read-only)
    if (!survey && windowStatus.isOpen && !ownerPreviewMeta) {
      survey = await assembleWeeklySurveyForParticipant({
        participant: {
          id: currentParticipant.id,
          name: currentParticipant.name,
          email: currentParticipant.email || "",
          profile,
          isExternal: currentParticipant.isExternal,
        },
        weekKey: windowStatus.weekKey,
        allSurveys: store.surveys,
        allSummaries: store.summaries,
        weeklyHotspots,
        projectDirection,
        practicalLessons: store.practicalLessons,
      });
      await saveCompetencySurvey(survey);
    }

    const draftResponses = survey
      ? store.responses.filter((r) => r.surveyId === survey!.id)
      : [];

    const savedAnswers: Record<number, string> = {};
    for (const r of draftResponses) {
      savedAnswers[r.questionIndex] = r.selectedOptionId;
    }

    const latestSummary = historySummaries[0] || null;

    // [QWEN3] Dựng Báo cáo cá nhân & Radar từ dữ liệu hiện có (kể cả làm dở chưa bấm Hoàn tất hoặc hoàn tất bán phần)
    let personalReport: PersonalReportSummary | null = null;
    if (tokenPayload?.mode !== "trial") {
      if (survey && draftResponses.length > 0) {
        const prevBeforeCurrent =
          historySummaries.find((sm) => sm.weekKey !== survey!.weekKey) || null;
        const thisWeekSummary =
          historySummaries.find((sm) => sm.weekKey === survey!.weekKey) || null;
        const coverage = computeRadarCoverageFromResponses(
          draftResponses,
          prevBeforeCurrent?.radar || null,
        );
        const totalQuestions = survey.questions.length || 24;
        const isPartial =
          coverage.answeredTotalCount < totalQuestions || coverage.missingDomains.length > 0;
        const isDraft = !thisWeekSummary;
        const medianRef = computeStaffMedianReferenceRadar({
          staffId: currentParticipant.id,
          surveys: store.surveys,
          summaries: store.summaries,
          responses: store.responses,
          upToWeekKey: survey.weekKey,
          currentWeekOverride: {
            weekKey: survey.weekKey,
            radar: coverage.radar,
            coveredDomains: coverage.coveredDomains,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions,
            isCompleted: !isDraft,
          },
        });
        const evalPanelForWeek = snapshot.getIndividualExpertEvaluation(
          survey.weekKey,
          currentParticipant.id,
        );
        const insights = buildPersonalReportInsights({
          staffName: currentParticipant.name,
          primaryPositionName: profile.primaryPositionName,
          primaryGroup: profile.primaryGroup,
          isExternal: currentParticipant.isExternal,
          currentRadar: coverage.radar,
          prevRadar: medianRef.medianRadar,
          referenceWeeksCount: medianRef.referenceWeeksCount,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions,
          isDraft,
          projectDirection,
          panelEvaluation: evalPanelForWeek,
          questions: survey.questions,
          responses: draftResponses,
        });
        personalReport = {
          weekKey: survey.weekKey,
          radar: coverage.radar,
          prevRadar: medianRef.medianRadar,
          referenceWeeksCount: medianRef.referenceWeeksCount,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions,
          isPartial,
          isDraft,
          aiNarrativeNurse: thisWeekSummary
            ? thisWeekSummary.aiNarrativeNurse
            : insights.instantNarrativeNurse,
          highlights: insights.highlights,
          completionBenefitNote: insights.completionBenefitNote,
          sixExpertMentors: insights.sixExpertMentors,
          completedAt:
            thisWeekSummary?.completedAt ||
            draftResponses[draftResponses.length - 1]?.answeredAt ||
            survey.updatedAt,
        };
      } else if (latestSummary) {
        const latestWeekResponses = store.responses.filter(
          (r) => r.staffId === currentParticipant.id && r.weekKey === latestSummary.weekKey,
        );
        const latestWeekSurvey = store.surveys.find(
          (s) => s.staffId === currentParticipant.id && s.weekKey === latestSummary.weekKey,
        );
        const totalQuestions = latestWeekSurvey?.questions.length || 24;
        const coverage =
          latestWeekResponses.length > 0
            ? computeRadarCoverageFromResponses(latestWeekResponses, latestSummary.prevRadar)
            : null;
        const coveredDomains = coverage
          ? coverage.coveredDomains
          : [...COMPETENCY_DOMAIN_CODES];
        const missingDomains = coverage ? coverage.missingDomains : [];
        const answeredCount = coverage ? coverage.answeredTotalCount : totalQuestions;
        const isPartial = answeredCount < totalQuestions || missingDomains.length > 0;
        const medianRef = computeStaffMedianReferenceRadar({
          staffId: currentParticipant.id,
          surveys: store.surveys,
          summaries: store.summaries,
          responses: store.responses,
          upToWeekKey: latestSummary.weekKey,
        });
        const evalPanelForLatest = snapshot.getIndividualExpertEvaluation(
          latestSummary.weekKey,
          currentParticipant.id,
        );
        const insights = buildPersonalReportInsights({
          staffName: currentParticipant.name,
          primaryPositionName: profile.primaryPositionName,
          primaryGroup: profile.primaryGroup,
          isExternal: currentParticipant.isExternal,
          currentRadar: latestSummary.radar,
          prevRadar: medianRef.medianRadar,
          referenceWeeksCount: medianRef.referenceWeeksCount,
          coveredDomains,
          missingDomains,
          answeredCount,
          totalQuestions,
          isDraft: false,
          projectDirection,
          panelEvaluation: evalPanelForLatest,
          questions: latestWeekSurvey?.questions,
          responses: latestWeekResponses,
        });
        personalReport = {
          weekKey: latestSummary.weekKey,
          radar: latestSummary.radar,
          prevRadar: medianRef.medianRadar,
          referenceWeeksCount: medianRef.referenceWeeksCount,
          coveredDomains,
          missingDomains,
          answeredCount,
          totalQuestions,
          isPartial,
          isDraft: false,
          aiNarrativeNurse: latestSummary.aiNarrativeNurse,
          highlights: insights.highlights,
          completionBenefitNote: insights.completionBenefitNote,
          sixExpertMentors: insights.sixExpertMentors,
          completedAt: latestSummary.completedAt,
        };
      } else {
        // Trường hợp chưa có summary nào nhưng từng trả lời dở ở một kỳ trước đó
        const allStaffResponses = store.responses.filter(
          (r) => r.staffId === currentParticipant.id,
        );
        if (allStaffResponses.length > 0) {
          const latestDraftWeekKey = [...new Set(allStaffResponses.map((r) => r.weekKey))]
            .sort((a, b) => b.localeCompare(a))[0];
          const weekResponses = allStaffResponses.filter(
            (r) => r.weekKey === latestDraftWeekKey,
          );
          const weekSurvey = store.surveys.find(
            (s) => s.staffId === currentParticipant.id && s.weekKey === latestDraftWeekKey,
          );
          const totalQuestions = weekSurvey?.questions.length || 24;
          const coverage = computeRadarCoverageFromResponses(weekResponses, null);
          const isPartial =
            coverage.answeredTotalCount < totalQuestions || coverage.missingDomains.length > 0;
          const evalPanelForDraft = snapshot.getIndividualExpertEvaluation(
            latestDraftWeekKey,
            currentParticipant.id,
          );
          const insights = buildPersonalReportInsights({
            staffName: currentParticipant.name,
            primaryPositionName: profile.primaryPositionName,
            primaryGroup: profile.primaryGroup,
            isExternal: currentParticipant.isExternal,
            currentRadar: coverage.radar,
            prevRadar: null,
            coveredDomains: coverage.coveredDomains,
            missingDomains: coverage.missingDomains,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions,
            isDraft: true,
            projectDirection,
            panelEvaluation: evalPanelForDraft,
            questions: weekSurvey?.questions,
            responses: weekResponses,
          });
          personalReport = {
            weekKey: latestDraftWeekKey,
            radar: coverage.radar,
            prevRadar: null,
            coveredDomains: coverage.coveredDomains,
            missingDomains: coverage.missingDomains,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions,
            isPartial,
            isDraft: true,
            aiNarrativeNurse: insights.instantNarrativeNurse,
            highlights: insights.highlights,
            completionBenefitNote: insights.completionBenefitNote,
            sixExpertMentors: insights.sixExpertMentors,
            completedAt:
              weekResponses[weekResponses.length - 1]?.answeredAt ||
              weekSurvey?.updatedAt ||
              new Date().toISOString(),
          };
        }
      }
    }

    const positionsToRedact = [
      profile.primaryPositionName,
      ...profile.adjacentPositionNames,
      ...(survey?.questions.map((q) => q.positionName) || []),
    ];
    if (personalReport) {
      personalReport = {
        ...personalReport,
        aiNarrativeNurse: redactPositionNamesForNurse(
          personalReport.aiNarrativeNurse,
          positionsToRedact,
        ),
        highlights: personalReport.highlights.map((h) =>
          redactPositionNamesForNurse(h, positionsToRedact),
        ),
      };
    }

    return NextResponse.json({
      ok: true,
      windowStatus: effectiveWindowStatus,
      ownerPreview: ownerPreviewMeta,
      staff: {
        id: currentParticipant.id,
        name: currentParticipant.name,
        primaryPositionName: "",
        adjacentPositionNames: [],
        totalHours: profile.totalHours,
        isExternal: currentParticipant.isExternal,
      },
      survey:
        survey && survey.status !== "pending_cvi"
          ? {
              id: survey.id,
              weekKey: survey.weekKey,
              status: survey.status,
              totalQuestions: survey.questions.length,
              questions: stripBennerLevels(survey.questions).map((q) => ({
                ...q,
                positionName: "",
              })),
            }
          : null,
      surveyPendingReview: survey?.status === "pending_cvi",
      savedAnswers: tokenPayload?.mode === "trial" ? {} : savedAnswers,
      savedSkipReasons:
        tokenPayload?.mode === "trial" || !survey
          ? {}
          : Object.fromEntries(
              Object.entries(snapshot.getSurveySkipMeta(survey.weekKey, currentParticipant.id)).map(
                ([idx, meta]) => [idx, meta.reason],
              ),
            ),
      accessMode: tokenPayload?.mode || "official",
      consentGroup: tokenPayload?.consentGroup || "accepted",
      latestSummary: personalReport
        ? {
            weekKey: personalReport.weekKey,
            radar: personalReport.radar,
            prevRadar: personalReport.prevRadar,
            referenceWeeksCount: personalReport.referenceWeeksCount,
            aiNarrativeNurse: personalReport.aiNarrativeNurse,
            completedAt: personalReport.completedAt,
          }
        : latestSummary
          ? {
              weekKey: latestSummary.weekKey,
              radar: latestSummary.radar,
              prevRadar: latestSummary.prevRadar,
              referenceWeeksCount: 0,
              aiNarrativeNurse: redactPositionNamesForNurse(
                latestSummary.aiNarrativeNurse,
                positionsToRedact,
              ),
              completedAt: latestSummary.completedAt,
            }
          : null,
      personalReport,
      completedWeeksCount: historySummaries.length,
      authSource: tokenPayload
        ? "token"
        : otpSession
          ? "otp"
          : user?.demo
            ? "demo"
            : "google",
      personalRoadmap: (() => {
        const allProjectWeeks = Array.from(
          new Set([
            ...store.surveys
              .map((s) => s.weekKey)
              .filter((wk) => /^\d{4}-\d{2}-\d{2}$/.test(wk)),
            ...store.summaries
              .map((sm) => sm.weekKey)
              .filter((wk) => /^\d{4}-\d{2}-\d{2}$/.test(wk)),
            windowStatus.weekKey,
          ]),
        ).sort();
        const projectWeekNumber = Math.max(1, allProjectWeeks.indexOf(windowStatus.weekKey) + 1);

        const staffSurveys = store.surveys
          .filter(
            (s) =>
              s.staffId === currentParticipant.id &&
              /^\d{4}-\d{2}-\d{2}$/.test(s.weekKey),
          )
          .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

        const summaryByWeek = new Map(historySummaries.map((sm) => [sm.weekKey, sm]));
        const responseCountByWeek = new Map<string, Set<number>>();
        for (const resp of store.responses) {
          if (resp.staffId !== currentParticipant.id) continue;
          const set = responseCountByWeek.get(resp.weekKey) || new Set<number>();
          set.add(resp.questionIndex);
          responseCountByWeek.set(resp.weekKey, set);
        }

        const weekKeysMerged = Array.from(
          new Set([
            ...staffSurveys.map((s) => s.weekKey),
            ...historySummaries.map((sm) => sm.weekKey),
          ]),
        )
          .sort((a, b) => b.localeCompare(a))
          .slice(0, 8);

        const weeklyTimeline = weekKeysMerged.map((wk) => {
          const sv = staffSurveys.find((s) => s.weekKey === wk);
          const sm = summaryByWeek.get(wk);
          const answeredCount = responseCountByWeek.get(wk)?.size ?? (sm ? sv?.questions.length || 24 : 0);
          const totalQuestions = sv?.questions.length || 24;
          const status: "completed" | "in_progress" | "ready" =
            sm || sv?.status === "completed"
              ? "completed"
              : answeredCount > 0 || sv?.status === "in_progress"
                ? "in_progress"
                : "ready";
          return {
            weekKey: wk,
            status,
            answeredCount,
            totalQuestions,
            completedAt: sm?.completedAt || null,
          };
        });

        const completedCount = historySummaries.length;
        const inProgressCount = weeklyTimeline.filter((w) => w.status === "in_progress").length;

        const activeStageIndex =
          completedCount === 0
            ? 0
            : completedCount <= 2
              ? 1
              : completedCount <= 5
                ? 2
                : 3;

        const stages = [
          {
            key: "kickoff",
            title: "Giai đoạn 1: Khởi động & Bản đồ năng lực ban đầu",
            description: "Làm quen nhịp khảo sát nhẹ nhàng và thiết lập biểu đồ Radar 6 trục đầu tiên.",
          },
          {
            key: "foundation",
            title: "Giai đoạn 2: Củng cố nền tảng & Tự phản chiếu",
            description: "Theo dõi diễn tiến qua từng tuần với các tình huống sát thực tế vị trí.",
          },
          {
            key: "expand",
            title: "Giai đoạn 3: Mở rộng định hướng & Nâng tầm nghề nghiệp",
            description: "Tập trung trọng tâm phát triển riêng theo định hướng của Chủ dự án.",
          },
          {
            key: "mastery",
            title: "Giai đoạn 4: Phát triển bền vững dài hạn",
            description: "Duy trì phong độ chuyên môn và sẵn sàng cho các mục tiêu nghề nghiệp mới.",
          },
        ].map((st, idx) => ({
          ...st,
          status:
            idx < activeStageIndex
              ? ("completed" as const)
              : idx === activeStageIndex
                ? ("active" as const)
                : ("upcoming" as const),
        }));

        const orientation = crossTrainingTargets[currentParticipant.id] || null;

        return {
          projectWeekNumber,
          completedWeeksCount: completedCount,
          inProgressWeeksCount: inProgressCount,
          currentStageTitle: stages[activeStageIndex].title,
          stages,
          projectDirection: {
            endGoal: projectDirection.endGoal,
            phaseFocus: projectDirection.phaseFocus,
            updatedAt: projectDirection.updatedAt || null,
          },
          personalFocus: {
            // Ẩn hoàn toàn 2 mảng Đánh giá đa vị trí & Chuyên sâu ở payload gửi xuống Điều dưỡng
            cskhFocus: Boolean(orientation?.cskhFocus),
            bhytFocus: currentParticipant.isExternal
              ? Boolean(orientation?.bhytFocus)
              : orientation?.bhytFocus !== false,
          },
          weeklyTimeline,
        };
      })(),
      participantValue: ((): ParticipantValuePayload => {
        const orientation = crossTrainingTargets[currentParticipant.id] || null;
        const audienceTone = resolveParticipantAudienceTone({
          isExternal: currentParticipant.isExternal,
          primaryPositionName: profile.primaryPositionName,
        });
        const cskhFocus = Boolean(orientation?.cskhFocus);
        const bhytFocus = currentParticipant.isExternal
          ? Boolean(orientation?.bhytFocus)
          : orientation?.bhytFocus !== false;

        const allStaffResponses = store.responses.filter(
          (r) => r.staffId === currentParticipant.id,
        );
        const totalScenariosReflected = new Set(
          allStaffResponses.map((r) => `${r.weekKey}#${r.questionIndex}`),
        ).size;

        const prevSummaryBeforeThisWeek =
          historySummaries.find((sm) => sm.weekKey !== windowStatus.weekKey) || null;
        const prevWeekMissingDomains: CompetencyDomainCode[] = (() => {
          if (!prevSummaryBeforeThisWeek) return [];
          const prevResps = allStaffResponses.filter(
            (r) => r.weekKey === prevSummaryBeforeThisWeek.weekKey,
          );
          if (prevResps.length === 0) return [];
          return computeRadarCoverageFromResponses(prevResps, prevSummaryBeforeThisWeek.prevRadar)
            .missingDomains;
        })();

        const weeklyMission =
          survey && survey.status !== "pending_cvi"
            ? buildWeeklyMissionBrief({
                audienceTone,
                primaryPositionName: profile.primaryPositionName,
                adjacentPositionNames: profile.adjacentPositionNames,
                questions: survey.questions,
                completedWeeksCount: historySummaries.length,
                prevMissingDomains: prevWeekMissingDomains,
                cskhFocus,
                bhytFocus,
              })
            : null;

        const activeReportForTakeaways = personalReport || (latestSummary
          ? {
              weekKey: latestSummary.weekKey,
              radar: latestSummary.radar,
              prevRadar: latestSummary.prevRadar,
              coveredDomains: [...COMPETENCY_DOMAIN_CODES],
              missingDomains: [] as CompetencyDomainCode[],
              answeredCount: survey?.questions.length || 24,
              totalQuestions: survey?.questions.length || 24,
            }
          : null);

        const activeResponsesForTakeaways = activeReportForTakeaways
          ? allStaffResponses.filter((r) => r.weekKey === activeReportForTakeaways.weekKey)
          : [];

        const practicalTakeaways = activeReportForTakeaways
          ? buildPracticalTakeaways({
              audienceTone,
              primaryPositionName: profile.primaryPositionName,
              adjacentPositionNames: profile.adjacentPositionNames,
              currentRadar: activeReportForTakeaways.radar,
              prevRadar: activeReportForTakeaways.prevRadar,
              coveredDomains: activeReportForTakeaways.coveredDomains,
              responses: activeResponsesForTakeaways,
            })
          : [];

        const currentSkipMeta = survey
          ? snapshot.getSurveySkipMeta(survey.weekKey, currentParticipant.id)
          : {};
        const currentAnsweredCount = draftResponses.length;
        const immediateContribution =
          survey && (survey.status === "completed" || currentAnsweredCount > 0)
            ? buildImmediateContributionSummary({
                audienceTone,
                answeredCount: currentAnsweredCount,
                totalQuestions: survey.questions.length,
                primaryPositionName: profile.primaryPositionName,
                skipReasonsCount: Object.keys(currentSkipMeta).length,
                hasAnonymousFeedback: false,
                isTrialMode: tokenPayload?.mode === "trial",
              })
            : null;

        const teamReportPool = currentParticipant.isExternal
          ? snapshot.weeklyExternalTeamReports
          : snapshot.weeklyTeamReports;
        const latestTeamReport =
          [...(teamReportPool || [])].sort((a, b) => b.weekKey.localeCompare(a.weekKey))[0] || null;
        const collectiveImpact = buildCollectiveImpactBridge(latestTeamReport);

        const currentWeakDomains: CompetencyDomainCode[] = activeReportForTakeaways
          ? [...COMPETENCY_DOMAIN_CODES]
              .sort((a, b) => activeReportForTakeaways.radar[a] - activeReportForTakeaways.radar[b])
              .slice(0, 2)
          : [];

        const companionJourney = buildCompanionJourneySummary({
          audienceTone,
          completedWeeksCount: historySummaries.length,
          totalScenariosReflected,
          primaryPositionName: profile.primaryPositionName,
          adjacentPositionNames: profile.adjacentPositionNames,
          missingDomains: personalReport?.missingDomains || [],
          weakDomains: currentWeakDomains,
        });

        const personalGapMirror = activeReportForTakeaways
          ? buildPersonalGapMirror({
              audienceTone,
              currentRadar: activeReportForTakeaways.radar,
              prevRadar: activeReportForTakeaways.prevRadar,
              coveredDomains: activeReportForTakeaways.coveredDomains,
              missingDomains: activeReportForTakeaways.missingDomains,
              positionsToRedact,
            })
          : null;

        const activeWeekSurvey = activeReportForTakeaways
          ? store.surveys.find(
              (s) =>
                s.staffId === currentParticipant.id &&
                s.weekKey === activeReportForTakeaways.weekKey,
            ) || (survey?.weekKey === activeReportForTakeaways.weekKey ? survey : null)
          : null;

        const scenarioReflections =
          activeWeekSurvey && activeResponsesForTakeaways.length > 0
            ? buildScenarioReflections({
                audienceTone,
                questions: activeWeekSurvey.questions,
                responses: activeResponsesForTakeaways,
                priorityGapDomains: personalGapMirror?.priorityGapDomains || currentWeakDomains,
                positionsToRedact,
              })
            : [];

        const progressTimelineEntries = historySummaries.map((sm) => {
          const wkResps = allStaffResponses.filter((r) => r.weekKey === sm.weekKey);
          const wkMissing =
            wkResps.length > 0
              ? computeRadarCoverageFromResponses(wkResps, sm.prevRadar).missingDomains
              : [];
          return {
            weekKey: sm.weekKey,
            radar: sm.radar,
            missingDomains: wkMissing,
          };
        });
        if (
          personalReport &&
          !progressTimelineEntries.some((entry) => entry.weekKey === personalReport.weekKey)
        ) {
          progressTimelineEntries.push({
            weekKey: personalReport.weekKey,
            radar: personalReport.radar,
            missingDomains: personalReport.missingDomains,
          });
        }
        const progressJourney = buildPersonalProgressTimeline({
          summariesChronological: progressTimelineEntries,
        });

        return {
          audienceTone,
          weeklyMission,
          practicalTakeaways,
          immediateContribution,
          collectiveImpact,
          companionJourney,
          personalGapMirror,
          scenarioReflections,
          progressJourney,
        };
      })(),
    });
  } catch (error) {
    console.error("❌ [API competency/survey GET] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể tải dữ liệu khảo sát lúc này." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/survey
 * - action: "save_answer" -> Lưu nháp tức thì khi điều dưỡng chạm nút khối
 * - action: "submit" -> Hoàn tất khảo sát, tính Radar 6 trục & sinh nhận xét diễn tiến AI nội viện
 */
export async function POST(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const body = await request.json();

    // Phòng thủ chiều sâu: chặn tuyệt đối mọi thao tác ghi khi đang ở chế độ Chủ dự án xem thử
    if (
      reqUrl.searchParams.get("asStaffId") ||
      body?.ownerPreview ||
      body?.asStaffId
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Đang ở chế độ Chủ dự án xem thử (chỉ đọc) — không ghi dữ liệu vào Google Sheets.",
        },
        { status: 403 },
      );
    }
    const tokenPayload = verifyCompetencyAccessToken(
      typeof body?.accessToken === "string" ? body.accessToken : reqUrl.searchParams.get("t"),
    );
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });
    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    if (!windowStatus.isOpen) {
      return NextResponse.json(
        {
          ok: false,
          error: `Cổng khảo sát chỉ mở trong khung ${windowStatus.windowLabel}.`,
        },
        { status: 403 },
      );
    }

    const action = body?.action as "save_answer" | "submit" | "save_skip_reason";
    const surveyId = String(body?.surveyId || "");
    const isTrialMode = tokenPayload?.mode === "trial" && !Boolean(body?.optInOfficial);

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;

    const currentParticipant = resolveCurrentParticipant(
      appData,
      tokenPayload?.email || otpSession?.email || user?.email || "",
    );
    if (!currentParticipant) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy hồ sơ điều dưỡng." }, { status: 404 });
    }

    const survey = store.surveys.find(
      (s) => s.id === surveyId && s.staffId === currentParticipant.id,
    );
    if (!survey) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy phiên khảo sát." }, { status: 404 });
    }
    if (survey.status === "pending_cvi") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Bộ câu hỏi tuần này đang được Hội đồng 6 Chuyên gia kiểm định I-CVI, chưa mở áp dụng chính thức.",
        },
        { status: 409 },
      );
    }

    if (action === "save_skip_reason") {
      const questionIndex = Number(body?.questionIndex);
      const reason = body?.reason;
      const question = survey.questions.find((q) => q.index === questionIndex);
      if (!question || !isValidSkipReasonCode(reason)) {
        return NextResponse.json(
          { ok: false, error: "Thông tin lý do bỏ qua không hợp lệ." },
          { status: 400 },
        );
      }

      if (isTrialMode) {
        return NextResponse.json({ ok: true, saved: false, trialMode: true });
      }

      await saveSurveySkipMeta(survey.weekKey, currentParticipant.id, questionIndex, reason);
      return NextResponse.json({ ok: true, saved: true, questionIndex, reason });
    }

    if (action === "save_answer") {
      const questionIndex = Number(body?.questionIndex);
      const selectedOptionId = String(body?.selectedOptionId || "");
      const question = survey.questions.find((q) => q.index === questionIndex);
      if (!question) {
        return NextResponse.json({ ok: false, error: "Câu hỏi không hợp lệ." }, { status: 400 });
      }
      const chosenOpt = question.options.find((o) => o.id === selectedOptionId);
      if (!chosenOpt) {
        return NextResponse.json({ ok: false, error: "Lựa chọn không hợp lệ." }, { status: 400 });
      }

      if (isTrialMode) {
        return NextResponse.json({ ok: true, saved: false, trialMode: true });
      }

      const responseRecord: CompetencyResponse = {
        id: `cr-${survey.id}-q${questionIndex}`,
        surveyId: survey.id,
        weekKey: survey.weekKey,
        staffId: currentParticipant.id,
        questionIndex,
        domainCode: question.domainCode,
        positionScope: question.positionScope,
        selectedOptionId: chosenOpt.id,
        bennerLevel: chosenOpt.readinessLevel || chosenOpt.bennerLevel,
        sourceRef: encodeStrategicSourceRef(question, chosenOpt),
        answeredAt: new Date().toISOString(),
      };

      await saveCompetencyResponse(responseRecord);
      // Nếu câu này trước đó có gắn lý do bỏ qua -> tự động xóa vì điều dưỡng đã trả lời
      await clearSurveySkipMetaForQuestion(survey.weekKey, currentParticipant.id, questionIndex).catch(
        () => {},
      );

      if (survey.status === "ready") {
        await saveCompetencySurvey({
          ...survey,
          status: "in_progress",
          updatedAt: new Date().toISOString(),
        });
      }

      // Nếu câu vừa lưu giúp bài chạm 100% câu hỏi -> tự động kích hoạt Hội đồng 6 Chuyên gia chạy nền qua `after()`
      if (survey.questions.length > 0) {
        const mergedByQuestion = new Map<number, CompetencyResponse>();
        for (const r of store.responses) {
          if (r.surveyId === survey.id) {
            mergedByQuestion.set(r.questionIndex, r);
          }
        }
        mergedByQuestion.set(responseRecord.questionIndex, responseRecord);

        if (mergedByQuestion.size >= survey.questions.length) {
          const existingEvalReport = snapshot.getIndividualExpertEvaluation(
            survey.weekKey,
            currentParticipant.id,
          );
          if (!existingEvalReport || existingEvalReport.respondedCount < 6) {
            const mergedResponses = Array.from(mergedByQuestion.values());
            const rawEvidence: Array<{
              positionName: string;
              domain: string;
              scenario: string;
              chosenOptionText: string;
            }> = [];
            for (const q of survey.questions) {
              const r = mergedByQuestion.get(q.index);
              if (!r) continue;
              const opt = q.options.find((o) => o.id === r.selectedOptionId);
              if (!opt) continue;
              rawEvidence.push({
                positionName: q.positionName || currentParticipant.profile.primaryPositionName,
                domain: q.domainCode,
                scenario: q.scenario,
                chosenOptionText: opt.text,
              });
            }
            const prevSummaries = store.summaries
              .filter((sm) => sm.staffId === currentParticipant.id && sm.weekKey !== survey.weekKey)
              .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
            const prevRadar = prevSummaries[0]?.radar || null;
            const coverage = computeRadarCoverageFromResponses(mergedResponses, prevRadar);
            const weakDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES]
              .sort((a, b) => coverage.radar[a] - coverage.radar[b])
              .slice(0, 2);
            const skipMetaMap = snapshot.getSurveySkipMeta(survey.weekKey, currentParticipant.id);
            const skipProfile = classifySurveySkips(survey, mergedResponses, skipMetaMap);

            scheduleBackground6ExpertEvaluation({
              staffName: currentParticipant.name,
              staffId: currentParticipant.id,
              surveyId: survey.id,
              weekKey: survey.weekKey,
              primaryPositionName: currentParticipant.profile.primaryPositionName,
              adjacentPositionNames: currentParticipant.profile.adjacentPositionNames,
              currentRadar: coverage.radar,
              prevRadar,
              weakDomains,
              completedWeeksCount: prevSummaries.length + 1,
              answeredCount: rawEvidence.length,
              totalQuestions: survey.questions.length,
              rawEvidence,
              skipProfile,
              existingOpinions: existingEvalReport?.opinions || [],
            });
          }
        }
      }

      return NextResponse.json({ ok: true, saved: true });
    }

    if (action === "submit") {
      const answersMap = (body?.answers || {}) as Record<string, string>;
      const nowIso = new Date().toISOString();

      // Đảm bảo lưu toàn bộ các câu đã chọn & thu thập bằng chứng hành vi thô (ẩn bậc Benner) cho Hội đồng 6 Chuyên gia
      const finalResponses: CompetencyResponse[] = [];
      const rawEvidence: Array<{
        positionName: string;
        domain: string;
        scenario: string;
        chosenOptionText: string;
      }> = [];
      for (const q of survey.questions) {
        const optId = answersMap[String(q.index)];
        const existingResp = store.responses.find(
          (r) => r.surveyId === survey.id && r.questionIndex === q.index,
        );
        const chosenId = optId || existingResp?.selectedOptionId;
        if (!chosenId) continue;

        const chosenOpt = q.options.find((o) => o.id === chosenId);
        if (!chosenOpt) continue;

        rawEvidence.push({
          positionName: q.positionName || currentParticipant.profile.primaryPositionName,
          domain: q.domainCode,
          scenario: q.scenario,
          chosenOptionText: chosenOpt.text,
        });

        const encodedSourceRef = encodeStrategicSourceRef(q, chosenOpt);
        const rec: CompetencyResponse = {
          id: `cr-${survey.id}-q${q.index}`,
          surveyId: survey.id,
          weekKey: survey.weekKey,
          staffId: currentParticipant.id,
          questionIndex: q.index,
          domainCode: q.domainCode,
          positionScope: q.positionScope,
          selectedOptionId: chosenOpt.id,
          bennerLevel: chosenOpt.readinessLevel || chosenOpt.bennerLevel,
          sourceRef: encodedSourceRef,
          answeredAt: nowIso,
        };
        finalResponses.push(rec);
        if (
          !isTrialMode &&
          (!existingResp ||
            existingResp.selectedOptionId !== chosenOpt.id ||
            existingResp.sourceRef !== encodedSourceRef)
        ) {
          await saveCompetencyResponse(rec);
        }
      }

      if (finalResponses.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "Bạn chưa chọn câu trả lời nào. Hãy chọn ít nhất 1 câu trước khi hoàn tất nhé!",
          },
          { status: 400 },
        );
      }

      const prevSummaries = store.summaries
        .filter((sm) => sm.staffId === currentParticipant.id && sm.weekKey !== survey.weekKey)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const prevRadar = prevSummaries[0]?.radar || null;
      // Tính năng lực dựa trên đúng những câu có trả lời; miền chưa trả lời giữ mốc kỳ trước (nếu có)
      const coverage = computeRadarCoverageFromResponses(finalResponses, prevRadar);
      const currentRadar = coverage.radar;

      // Xác định 2 miền thấp nhất để thúc đẩy tuần kế tiếp
      const weakDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES]
        .sort((a, b) => currentRadar[a] - currentRadar[b])
        .slice(0, 2);

      const profile = currentParticipant.profile;
      const existingEvalReport = snapshot.getIndividualExpertEvaluation(
        survey.weekKey,
        currentParticipant.id,
      );
      const skipMetaMap = snapshot.getSurveySkipMeta(survey.weekKey, currentParticipant.id);
      const skipProfile = classifySurveySkips(survey, finalResponses, skipMetaMap);

      const isCompleted100Percent =
        survey.questions.length > 0 &&
        coverage.answeredTotalCount >= survey.questions.length;

      const { aiNarrativeNurse, aiInsightManager, panelReport, aiTakeaways } =
        await generateLongitudinalNarrativeWithAI({
          staffName: currentParticipant.name,
          staffId: currentParticipant.id,
          surveyId: survey.id,
          weekKey: survey.weekKey,
          primaryPositionName: profile.primaryPositionName,
          adjacentPositionNames: profile.adjacentPositionNames,
          currentRadar,
          prevRadar,
          weakDomains,
          completedWeeksCount: prevSummaries.length + 1,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions: survey.questions.length,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          rawEvidence,
          skipProfile,
          existingOpinions: existingEvalReport?.opinions || [],
          skipAuditLog: isTrialMode,
          deferExpertPanel: !isTrialMode && isCompleted100Percent,
        });

      const isPartial =
        coverage.answeredTotalCount < survey.questions.length ||
        coverage.missingDomains.length > 0;
      const medianRef = computeStaffMedianReferenceRadar({
        staffId: currentParticipant.id,
        surveys: store.surveys,
        summaries: store.summaries,
        responses: store.responses,
        upToWeekKey: survey.weekKey,
        currentWeekOverride: {
          weekKey: survey.weekKey,
          radar: currentRadar,
          coveredDomains: coverage.coveredDomains,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions: survey.questions.length,
          isCompleted: true,
        },
      });
      const personalInsights = buildPersonalReportInsights({
        staffName: currentParticipant.name,
        primaryPositionName: profile.primaryPositionName,
        primaryGroup: profile.primaryGroup,
        isExternal: currentParticipant.isExternal,
        currentRadar,
        prevRadar: medianRef.medianRadar,
        referenceWeeksCount: medianRef.referenceWeeksCount,
        coveredDomains: coverage.coveredDomains,
        missingDomains: coverage.missingDomains,
        answeredCount: coverage.answeredTotalCount,
        totalQuestions: survey.questions.length,
        isDraft: false,
        projectDirection: snapshot.projectDirection,
        panelEvaluation: panelReport || existingEvalReport || null,
        questions: survey.questions,
        responses: finalResponses,
      });

      const summary: CompetencySummary = {
        id: `sum-${survey.weekKey}-${currentParticipant.id}`,
        weekKey: survey.weekKey,
        staffId: currentParticipant.id,
        staffName: currentParticipant.name,
        radar: currentRadar,
        prevRadar,
        weakDomains,
        aiNarrativeNurse,
        aiInsightManager,
        completedAt: nowIso,
      };

      const personalReport: PersonalReportSummary = {
        weekKey: summary.weekKey,
        radar: summary.radar,
        prevRadar: medianRef.medianRadar,
        referenceWeeksCount: medianRef.referenceWeeksCount,
        coveredDomains: coverage.coveredDomains,
        missingDomains: coverage.missingDomains,
        answeredCount: coverage.answeredTotalCount,
        totalQuestions: survey.questions.length,
        isPartial,
        isDraft: false,
        aiNarrativeNurse: summary.aiNarrativeNurse,
        highlights: personalInsights.highlights,
        completionBenefitNote: personalInsights.completionBenefitNote,
        sixExpertMentors: personalInsights.sixExpertMentors,
        completedAt: summary.completedAt,
      };

      const anonymousFeedback =
        typeof body?.anonymousFeedback === "string" ? body.anonymousFeedback.trim() : "";

      if (!isTrialMode) {
        const shouldConfirmConsent =
          Boolean(body?.optInOfficial) ||
          (tokenPayload?.consentGroup && tokenPayload.consentGroup !== "accepted");
        await Promise.all([
          saveCompetencySummary(summary),
          ...(panelReport ? [saveIndividualExpertEvaluation(panelReport)] : []),
          saveCompetencySurvey({
            ...survey,
            status: "completed",
            updatedAt: nowIso,
          }),
          ...(anonymousFeedback ? [addAnonymousFeedback(survey.weekKey, anonymousFeedback)] : []),
          ...(shouldConfirmConsent && currentParticipant.email
            ? [
                confirmProjectConsentByEmail({
                  email: currentParticipant.email,
                  positionLabel: profile.primaryPositionName,
                }).catch(() => null),
              ]
            : []),
        ]);

        // Tự động chạy nền Hội đồng 6 Chuyên gia qua Next.js 16 `after()` sau khi đã lưu kết quả và trả response
        if (
          isCompleted100Percent &&
          (!existingEvalReport || existingEvalReport.respondedCount < 6)
        ) {
          scheduleBackground6ExpertEvaluation({
            staffName: currentParticipant.name,
            staffId: currentParticipant.id,
            surveyId: survey.id,
            weekKey: survey.weekKey,
            primaryPositionName: profile.primaryPositionName,
            adjacentPositionNames: profile.adjacentPositionNames,
            currentRadar,
            prevRadar,
            weakDomains,
            completedWeeksCount: prevSummaries.length + 1,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions: survey.questions.length,
            rawEvidence,
            skipProfile,
            existingOpinions: existingEvalReport?.opinions || [],
          });
        }
      }

      const submitAudienceTone = resolveParticipantAudienceTone({
        isExternal: currentParticipant.isExternal,
        primaryPositionName: profile.primaryPositionName,
      });
      const submitPracticalTakeaways = buildPracticalTakeaways({
        audienceTone: submitAudienceTone,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        currentRadar,
        prevRadar,
        coveredDomains: coverage.coveredDomains,
        responses: finalResponses,
        aiTakeaways,
      });
      const submitImmediateContribution = buildImmediateContributionSummary({
        audienceTone: submitAudienceTone,
        answeredCount: coverage.answeredTotalCount,
        totalQuestions: survey.questions.length,
        primaryPositionName: profile.primaryPositionName,
        skipReasonsCount: Object.keys(skipMetaMap).length,
        hasAnonymousFeedback: Boolean(anonymousFeedback),
        isTrialMode,
      });
      const allStaffResponsesAfterSubmit = new Set([
        ...store.responses
          .filter((r) => r.staffId === currentParticipant.id && r.weekKey !== survey.weekKey)
          .map((r) => `${r.weekKey}#${r.questionIndex}`),
        ...(isTrialMode
          ? []
          : finalResponses.map((r) => `${r.weekKey}#${r.questionIndex}`)),
      ]).size;
      const submitCompanionJourney = buildCompanionJourneySummary({
        audienceTone: submitAudienceTone,
        completedWeeksCount: prevSummaries.length + (isTrialMode ? 0 : 1),
        totalScenariosReflected: allStaffResponsesAfterSubmit,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        missingDomains: coverage.missingDomains,
        weakDomains,
      });

      const submitPositionsToRedact = [
        profile.primaryPositionName,
        ...profile.adjacentPositionNames,
        ...survey.questions.map((q) => q.positionName),
      ];
      const submitPersonalGapMirror = buildPersonalGapMirror({
        audienceTone: submitAudienceTone,
        currentRadar,
        prevRadar: medianRef.medianRadar,
        coveredDomains: coverage.coveredDomains,
        missingDomains: coverage.missingDomains,
        positionsToRedact: submitPositionsToRedact,
      });
      const submitScenarioReflections = buildScenarioReflections({
        audienceTone: submitAudienceTone,
        questions: survey.questions,
        responses: finalResponses,
        priorityGapDomains: submitPersonalGapMirror?.priorityGapDomains || weakDomains,
        positionsToRedact: submitPositionsToRedact,
      });
      const submitProgressTimeline = buildPersonalProgressTimeline({
        summariesChronological: [
          ...prevSummaries.map((sm) => ({
            weekKey: sm.weekKey,
            radar: sm.radar,
          })),
          {
            weekKey: summary.weekKey,
            radar: summary.radar,
            missingDomains: coverage.missingDomains,
          },
        ],
      });

      return NextResponse.json({
        ok: true,
        trialNotRecorded: isTrialMode,
        summary: {
          weekKey: summary.weekKey,
          radar: summary.radar,
          prevRadar: medianRef.medianRadar,
          referenceWeeksCount: medianRef.referenceWeeksCount,
          aiNarrativeNurse: summary.aiNarrativeNurse,
          completedAt: summary.completedAt,
        },
        personalReport,
        completedWeeksCount: prevSummaries.length + (isTrialMode ? 0 : 1),
        participantValuePatch: {
          audienceTone: submitAudienceTone,
          practicalTakeaways: submitPracticalTakeaways,
          immediateContribution: submitImmediateContribution,
          companionJourney: submitCompanionJourney,
          personalGapMirror: submitPersonalGapMirror,
          scenarioReflections: submitScenarioReflections,
          progressJourney: submitProgressTimeline,
        },
      });
    }

    return NextResponse.json({ ok: false, error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error) {
    console.error("❌ [API competency/survey POST] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể lưu kết quả khảo sát lúc này." },
      { status: 500 },
    );
  }
}
