import { NextResponse } from "next/server";
import { getAppData, upsertExternalSubscriber } from "@/lib/repository";
import { checkCompetencyManagerAccess } from "@/lib/session";
import { isAssignableNursingStaff } from "@/lib/schedule";
import {
  aggregateStaffStrategicProfile,
  aggregateTeamStrategicOverview,
  COMPETENCY_DOMAIN_CODES,
  computeRadarCoverageFromResponses,
  computeSurveyCviSummary,
  EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
  isWeekendSurveyWindowOpen,
  isExternalWithoutInternalBhyt,
  resolveExternalNurseProfile,
  resolveQuestionRedTeamSeverity,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  getCrossTrainingTargets,
  getPracticalLessonsRegistry,
  getProjectDirection,
  hasAlreadySentWeeklyInvite,
  isRealCompetencySummaryRow,
  loadCompetencySnapshot,
  loadCompetencyStore,
  saveCompetencySummary,
  saveCompetencySurvey,
  saveExpertOrientationConsultation,
  saveIndividualExpertEvaluation,
  savePracticalLessonsRegistry,
  saveProjectDirection,
  saveStaffOrientation,
  saveWeeklyHotspots,
  setExcludedBankScenario,
} from "@/lib/competency-store";
import { aggregateFlaggedSkippedQuestions } from "@/lib/competency-skip-analytics";
import { computeStaffMedianReferenceRadar } from "@/lib/competency-radar-reference";
import {
  buildPracticalLessonsPdcaExportMarkdown,
  createManualPracticalLessonItem,
  synthesizePracticalLessonsFromExpertEvaluations,
} from "@/lib/competency-practical-lessons";
import {
  getVerifiedBankStats,
  isValidPositionGroupKey,
  verifyAndIngestQuestion,
} from "@/lib/cvi-verified-bank";
import {
  evaluateCompetencyWith6ExpertPanel,
  regenerateSingleQuestionWithAI,
  rewriteQuestionForRedTeamBias,
} from "@/lib/competency-ai";
import {
  evaluatePositionFitStatuses,
  mergeAutoSuggestedTargets,
} from "@/lib/competency-orientation";
import {
  extractAutoSuggestedTargetItems,
  runOwnerStrategicAdvisoryPanel,
} from "@/lib/competency-owner-advisory-panel";
import {
  computeStaffParticipation,
  summarizeTeamParticipation,
} from "@/lib/competency-participation";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  PracticalLessonItem,
  PracticalLessonStatus,
  PracticalLessonTier,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const checkManagerAccess = checkCompetencyManagerAccess;

function formatAdminWeekRangeLabel(weekKey: string): string {
  const parts = weekKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return weekKey;
  const start = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  return `${fmt(start)} – ${fmt(end)}`;
}

/**
 * [QWEN3] GET /api/competency/admin
 * Dữ liệu Dashboard Quản lý:
 * - Bản đồ từng điều dưỡng (kèm cặp 1-1) + Tổng hợp toàn đội ngũ (chế độ ẩn tên họp giao ban)
 * - Danh sách bộ câu hỏi tối Thứ 6 / sáng Thứ 7 để xem trước & gắn cờ sửa
 * - Hỗ trợ tham số `?weekKey=YYYY-MM-DD` để xem lại toàn bộ dữ liệu các tuần cũ
 */
export async function GET(request: Request) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Chỉ dành cho quản lý/điều phối." }, { status: 403 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    const reqUrl = new URL(request.url);
    const requestedWeekKey = (reqUrl.searchParams.get("weekKey") || "").trim();
    const activeWeekKey = /^\d{4}-\d{2}-\d{2}$/.test(requestedWeekKey)
      ? requestedWeekKey
      : windowStatus.weekKey;
    const isHistoricalWeek = activeWeekKey !== windowStatus.weekKey;

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;
    const weeklyHotspots = snapshot.getWeeklyHotspots(activeWeekKey);
    const crossTrainingTargets = snapshot.crossTrainingTargets;
    const anonymousFeedbacks = snapshot.getAnonymousFeedbacks(activeWeekKey);
    const projectDirection = snapshot.projectDirection;
    const expertConsultations = snapshot.expertConsultations;
    const weeklyInviteLogs = snapshot.getWeeklyInviteLogs(activeWeekKey);

    // Xây dựng danh sách tất cả các tuần đã có dữ liệu khảo sát/kết quả + tuần hiện tại
    const weekSet = new Set<string>([windowStatus.weekKey, activeWeekKey]);
    for (const s of store.surveys) {
      if (s.id.startsWith("cs-") && /^\d{4}-\d{2}-\d{2}$/.test(s.weekKey)) {
        weekSet.add(s.weekKey);
      }
    }
    for (const sm of store.summaries) {
      if (isRealCompetencySummaryRow(sm) && /^\d{4}-\d{2}-\d{2}$/.test(sm.weekKey)) {
        weekSet.add(sm.weekKey);
      }
    }
    const availableWeeks = Array.from(weekSet)
      .sort((a, b) => b.localeCompare(a))
      .map((wk) => {
        const weekSurveys = store.surveys.filter(
          (s) => s.id.startsWith("cs-") && s.weekKey === wk,
        );
        const completedIds = new Set<string>();
        for (const s of weekSurveys) {
          if (s.status === "completed") completedIds.add(s.staffId);
        }
        for (const sm of store.summaries) {
          if (isRealCompetencySummaryRow(sm) && sm.weekKey === wk) completedIds.add(sm.staffId);
        }
        return {
          weekKey: wk,
          label: formatAdminWeekRangeLabel(wk),
          surveyCount: weekSurveys.length,
          completedCount: completedIds.size,
          isCurrent: wk === windowStatus.weekKey,
        };
      });

    const nursingStaff = appData.staff.filter(isAssignableNursingStaff);
    const externalCompetencyMembers = (appData.externalSubscribers || []).filter(
      (ext) =>
        ext.active !== false &&
        Array.isArray(ext.channels) &&
        ext.channels.map((c) => c.toLowerCase()).includes("competency"),
    );

    const internalReports = nursingStaff.map((member) => {
      const profile = resolveStaffPositionMatrix(
        member,
        appData.positions,
        appData.weeklySchedule,
      );
      const summaries = store.summaries
        .filter((sm) => sm.staffId === member.id)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const latest = summaries[0] || null;
      const selectedWeekSummary = summaries.find((sm) => sm.weekKey === activeWeekKey) || null;
      const currentSurvey = store.surveys.find(
        (s) => s.staffId === member.id && s.weekKey === activeWeekKey,
      );
      const ct = crossTrainingTargets[member.id];
      const staffResponses = store.responses.filter((r) => r.staffId === member.id);
      const strategicProfile = aggregateStaffStrategicProfile(staffResponses);
      const participation = computeStaffParticipation({
        weekKey: activeWeekKey,
        currentSurvey,
        staffSummaries: summaries,
        staffResponses,
      });
      const currentWeekResponses = currentSurvey
        ? staffResponses.filter((r) => r.surveyId === currentSurvey.id)
        : [];
      const primarySummaryForView = isHistoricalWeek
        ? selectedWeekSummary
        : selectedWeekSummary || latest;
      const fallbackDraftSummary =
        !primarySummaryForView && currentWeekResponses.length > 0 && currentSurvey
          ? (() => {
              const cov = computeRadarCoverageFromResponses(currentWeekResponses, null);
              const weakDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES]
                .sort((a, b) => cov.radar[a] - cov.radar[b])
                .slice(0, 2);
              return {
                id: `draft-${currentSurvey.weekKey}-${member.id}`,
                weekKey: currentSurvey.weekKey,
                staffId: member.id,
                staffName: member.name,
                radar: cov.radar,
                prevRadar: null,
                weakDomains,
                aiNarrativeNurse: "",
                aiInsightManager: `[Bản nháp sơ bộ — ${cov.answeredTotalCount}/${currentSurvey.questions.length} câu, phủ ${cov.coveredDomains.length}/6 miền]: Điều dưỡng đang làm dở khảo sát tuần này; Radar thể hiện kết quả bước đầu theo các câu đã chọn.`,
                completedAt:
                  currentWeekResponses[currentWeekResponses.length - 1]?.answeredAt ||
                  currentSurvey.updatedAt,
              };
            })()
          : null;

      const effectiveSummary = primarySummaryForView || fallbackDraftSummary;
      const medianRef = computeStaffMedianReferenceRadar({
        staffId: member.id,
        surveys: store.surveys,
        summaries: store.summaries,
        responses: store.responses,
        upToWeekKey: effectiveSummary?.weekKey || activeWeekKey,
      });

      return {
        staffId: member.id,
        staffName: member.name,
        email: member.email?.trim() || "",
        inviteEmailSent: hasAlreadySentWeeklyInvite(weeklyInviteLogs, {
          staffId: member.id,
          email: member.email,
        }),
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        totalHours: profile.totalHours,
        anchorBennerLevel: profile.anchorBennerLevel,
        completedWeeksCount: summaries.length,
        participation,
        latestSummary: effectiveSummary,
        medianReferenceRadar: medianRef.medianRadar,
        referenceWeeksCount: medianRef.referenceWeeksCount,
        latestExpertEvaluation:
          snapshot.getIndividualExpertEvaluation(
            (primarySummaryForView || fallbackDraftSummary)?.weekKey || activeWeekKey,
            member.id,
          ) ||
          snapshot.getIndividualExpertEvaluation(activeWeekKey, member.id) ||
          null,
        strategicProfile,
        isExternal: false,
        externalUnit: "",
        crossTrainingTargetPositionId: ct?.positionId || "",
        crossTrainingTargetPositionName: ct?.positionName || "",
        orientationTargets: ct?.targets || [],
        orientationMode: ct?.mode || "explore",
        adaptabilityTargets: ct?.adaptabilityTargets || [],
        sustainabilityTargets: ct?.sustainabilityTargets || [],
        autoSuggestedTargets: ct?.autoSuggestedTargets || [],
        dismissedSuggestedIds: ct?.dismissedSuggestedIds || [],
        retainedRedPositionIds: ct?.retainedRedPositionIds || [],
        positionFitStatuses: evaluatePositionFitStatuses({
          allPositions: appData.positions,
          orientation: ct || null,
          primaryPositionName: profile.primaryPositionName,
          surveys: store.surveys.filter((sv) => sv.staffId === member.id),
          responses: store.responses.filter((r) => r.staffId === member.id),
        }),
        cskhFocus: Boolean(ct?.cskhFocus),
        bhytFocus: ct ? ct.bhytFocus : true,
        expertConsultation: expertConsultations[member.id] || null,
        currentSurvey: currentSurvey
          ? {
              id: currentSurvey.id,
              weekKey: currentSurvey.weekKey,
              status: currentSurvey.status,
              generatedBy: currentSurvey.generatedBy,
              focusDomains: currentSurvey.focusDomains,
              questions: currentSurvey.questions,
              updatedAt: currentSurvey.updatedAt,
            }
          : null,
      };
    });

    const externalReports = externalCompetencyMembers.map((ext) => {
      const profile = resolveExternalNurseProfile(ext);
      const summaries = store.summaries
        .filter((sm) => sm.staffId === ext.id)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const latest = summaries[0] || null;
      const selectedWeekSummary = summaries.find((sm) => sm.weekKey === activeWeekKey) || null;
      const currentSurvey = store.surveys.find(
        (s) => s.staffId === ext.id && s.weekKey === activeWeekKey,
      );
      const staffResponses = store.responses.filter((r) => r.staffId === ext.id);
      const strategicProfile = aggregateStaffStrategicProfile(staffResponses);
      const participation = computeStaffParticipation({
        weekKey: activeWeekKey,
        currentSurvey,
        staffSummaries: summaries,
        staffResponses,
      });
      const currentWeekResponses = currentSurvey
        ? staffResponses.filter((r) => r.surveyId === currentSurvey.id)
        : [];
      const primarySummaryForView = isHistoricalWeek
        ? selectedWeekSummary
        : selectedWeekSummary || latest;
      const fallbackDraftSummary =
        !primarySummaryForView && currentWeekResponses.length > 0 && currentSurvey
          ? (() => {
              const cov = computeRadarCoverageFromResponses(currentWeekResponses, null);
              const weakDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES]
                .sort((a, b) => cov.radar[a] - cov.radar[b])
                .slice(0, 2);
              return {
                id: `draft-${currentSurvey.weekKey}-${ext.id}`,
                weekKey: currentSurvey.weekKey,
                staffId: ext.id,
                staffName: ext.name,
                radar: cov.radar,
                prevRadar: null,
                weakDomains,
                aiNarrativeNurse: "",
                aiInsightManager: `[Bản nháp sơ bộ — ${cov.answeredTotalCount}/${currentSurvey.questions.length} câu, phủ ${cov.coveredDomains.length}/6 miền]: Điều dưỡng đang làm dở khảo sát tuần này; Radar thể hiện kết quả bước đầu theo các câu đã chọn.`,
                completedAt:
                  currentWeekResponses[currentWeekResponses.length - 1]?.answeredAt ||
                  currentSurvey.updatedAt,
              };
            })()
          : null;

      const effectiveSummary = primarySummaryForView || fallbackDraftSummary;
      const medianRef = computeStaffMedianReferenceRadar({
        staffId: ext.id,
        surveys: store.surveys,
        summaries: store.summaries,
        responses: store.responses,
        upToWeekKey: effectiveSummary?.weekKey || activeWeekKey,
      });

      return {
        staffId: ext.id,
        staffName: ext.name,
        email: ext.email?.trim() || "",
        inviteEmailSent: hasAlreadySentWeeklyInvite(weeklyInviteLogs, {
          staffId: ext.id,
          email: ext.email,
        }),
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        totalHours: 0,
        anchorBennerLevel: profile.anchorBennerLevel,
        completedWeeksCount: summaries.length,
        participation,
        latestSummary: effectiveSummary,
        medianReferenceRadar: medianRef.medianRadar,
        referenceWeeksCount: medianRef.referenceWeeksCount,
        latestExpertEvaluation:
          snapshot.getIndividualExpertEvaluation(
            (primarySummaryForView || fallbackDraftSummary)?.weekKey || activeWeekKey,
            ext.id,
          ) ||
          snapshot.getIndividualExpertEvaluation(activeWeekKey, ext.id) ||
          null,
        strategicProfile,
        isExternal: true,
        externalUnit: ext.unit || "Ngoài PK",
        crossTrainingTargetPositionId: "",
        crossTrainingTargetPositionName: "",
        orientationTargets: [],
        orientationMode: "explore" as const,
        adaptabilityTargets: [],
        sustainabilityTargets: [],
        cskhFocus: false,
        bhytFocus: !isExternalWithoutInternalBhyt(profile.primaryGroup),
        expertConsultation: expertConsultations[ext.id] || null,
        currentSurvey: currentSurvey
          ? {
              id: currentSurvey.id,
              weekKey: currentSurvey.weekKey,
              status: currentSurvey.status,
              generatedBy: currentSurvey.generatedBy,
              focusDomains: currentSurvey.focusDomains,
              questions: currentSurvey.questions,
              updatedAt: currentSurvey.updatedAt,
            }
          : null,
      };
    });

    const staffReports = [...internalReports, ...externalReports];

    // Tính trung bình Radar toàn đội ngũ nội bộ phòng khám (chỉ tính các bản đã hoàn tất chính thức)
    const completedReports = internalReports.filter((r) =>
      isHistoricalWeek
        ? r.participation.status === "completed" &&
          r.latestSummary &&
          !r.latestSummary.id.startsWith("draft-")
        : r.completedWeeksCount > 0 && r.latestSummary,
    );
    const teamRadar: CompetencyRadarScores = {
      C1: 0,
      C2: 0,
      C3: 0,
      P1: 0,
      P2: 0,
      P3: 0,
    };
    const teamPrevRadar: CompetencyRadarScores = {
      C1: 0,
      C2: 0,
      C3: 0,
      P1: 0,
      P2: 0,
      P3: 0,
    };
    let prevCount = 0;

    for (const rep of completedReports) {
      const sm = rep.latestSummary!;
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamRadar[code] += Number(sm.radar?.[code] ?? 0);
      }
      if (sm.prevRadar) {
        prevCount++;
        for (const code of COMPETENCY_DOMAIN_CODES) {
          teamPrevRadar[code] += Number(sm.prevRadar?.[code] ?? 0);
        }
      }
    }

    if (completedReports.length > 0) {
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamRadar[code] = Math.round((teamRadar[code] / completedReports.length) * 10) / 10;
      }
    }
    if (prevCount > 0) {
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamPrevRadar[code] = Math.round((teamPrevRadar[code] / prevCount) * 10) / 10;
      }
    }

    const teamWeakDomains: CompetencyDomainCode[] =
      completedReports.length > 0
        ? [...COMPETENCY_DOMAIN_CODES].sort((a, b) => teamRadar[a] - teamRadar[b]).slice(0, 2)
        : [];

    const strategicOverview = aggregateTeamStrategicOverview(
      staffReports.map((r) => r.strategicProfile),
      activeWeekKey,
    );
    const participationSummary = summarizeTeamParticipation(
      activeWeekKey,
      staffReports.map((r) => r.participation),
    );

    return NextResponse.json({
      ok: true,
      selectedWeekKey: activeWeekKey,
      currentWeekKey: windowStatus.weekKey,
      isHistoricalWeek,
      availableWeeks,
      windowStatus: {
        ...windowStatus,
        weekKey: activeWeekKey,
      },
      weeklyHotspots,
      projectDirection,
      practicalLessonsRegistry: snapshot.practicalLessonsRegistry,
      positions: appData.positions.map((p) => ({ id: p.id, name: p.name })),
      crossTrainingTargets,
      anonymousFeedbacks,
      externalSubscribers: appData.externalSubscribers || [],
      excludedBankScenarios: snapshot.excludedBankScenarios,
      flaggedSkippedQuestions: aggregateFlaggedSkippedQuestions({
        surveys: store.surveys,
        responses: store.responses,
        skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
        excludedScenarioKeys: snapshot.excludedBankScenarios.map((e) => e.scenarioKey),
        weekKeys: availableWeeks.slice(0, 4).map((w) => w.weekKey),
      }),
      teamOverview: {
        totalNurses: nursingStaff.length,
        participatedCount: completedReports.length,
        pregeneratedCount: staffReports.filter((r) => r.currentSurvey).length,
        inviteSentCount: staffReports.filter((r) => Boolean(r.inviteEmailSent)).length,
        pendingCviCount: staffReports.filter(
          (r) => r.currentSurvey?.status === "pending_cvi",
        ).length,
        participationSummary,
        teamRadar: completedReports.length > 0 ? teamRadar : null,
        teamPrevRadar: prevCount > 0 ? teamPrevRadar : null,
        teamWeakDomains,
        strategicOverview,
      },
      staffReports,
    });
  } catch (error) {
    console.error("❌ [API competency/admin GET] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể tải báo cáo quản lý." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/admin
 * - action: "flag_question" -> Gắn cờ 1 câu hỏi chưa sát thực tế
 * - action: "regenerate_question" -> Gọi AI nội viện sinh lại ngay 1 câu hỏi cụ thể
 */
export async function POST(request: Request) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Chỉ dành cho quản lý/điều phối." }, { status: 403 });
    }

    const body = await request.json();
    const action = body?.action as
      | "flag_question"
      | "regenerate_question"
      | "complete_individual_expert_panel"
      | "save_hotspots"
      | "save_project_direction"
      | "save_cross_training"
      | "consult_staff_orientation"
      | "adopt_long_term_target"
      | "dismiss_suggested_target"
      | "resolve_red_position"
      | "upsert_external_subscriber"
      | "synthesize_practical_lessons"
      | "update_practical_lesson"
      | "create_practical_lesson"
      | "export_practical_lessons_pdca"
      | "accept_failed_cvi_question"
      | "reject_failed_cvi_question"
      | "acknowledge_red_team_flag"
      | "rewrite_red_team_question"
      | "exclude_bank_scenario"
      | "rewrite_flagged_skipped_question"
      | "ingest_verified_bank_question";

    if (action === "synthesize_practical_lessons") {
      const windowStatus = isWeekendSurveyWindowOpen();
      const targetWeekKey =
        typeof body?.weekKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.weekKey.trim())
          ? body.weekKey.trim()
          : windowStatus.weekKey;
      const snapshot = await loadCompetencySnapshot();
      const ownerReport =
        snapshot.weeklyOwnerReports.find((r) => r.weekKey === targetWeekKey) || null;
      const synth = await synthesizePracticalLessonsFromExpertEvaluations({
        weekKey: targetWeekKey,
        individualEvaluations: Object.values(snapshot.individualExpertEvaluations),
        ownerReport,
        existingRegistry: snapshot.practicalLessonsRegistry,
      });
      const savedRegistry = await savePracticalLessonsRegistry(synth.registry);
      return NextResponse.json({
        ok: true,
        practicalLessonsRegistry: savedRegistry,
        summary: synth.summary,
      });
    }

    if (action === "update_practical_lesson") {
      const lessonId = String(body?.lessonId || "").trim();
      if (!lessonId) {
        return NextResponse.json({ ok: false, error: "Thiếu lessonId." }, { status: 400 });
      }
      const registry = await getPracticalLessonsRegistry();
      const idx = registry.items.findIndex((i) => i.id === lessonId);
      if (idx === -1) {
        return NextResponse.json({ ok: false, error: "Không tìm thấy bài học." }, { status: 404 });
      }
      const nowIso = new Date().toISOString();
      const prev = registry.items[idx];
      const nextStatus = (
        ["active", "pinned", "resolved", "dismissed"].includes(String(body?.status || ""))
          ? body.status
          : prev.status
      ) as PracticalLessonStatus;
      const editedText =
        typeof body?.title === "string" ||
        typeof body?.finding === "string" ||
        typeof body?.questionAdjustmentDirective === "string";

      const updatedItem: PracticalLessonItem = {
        ...prev,
        status: nextStatus,
        title: typeof body?.title === "string" && body.title.trim() ? body.title.trim().slice(0, 140) : prev.title,
        finding:
          typeof body?.finding === "string" && body.finding.trim()
            ? body.finding.trim().slice(0, 400)
            : prev.finding,
        questionAdjustmentDirective:
          typeof body?.questionAdjustmentDirective === "string" &&
          body.questionAdjustmentDirective.trim()
            ? body.questionAdjustmentDirective.trim().slice(0, 320)
            : prev.questionAdjustmentDirective,
        ownerEdited: editedText ? true : prev.ownerEdited,
        resolvedAt: nextStatus === "resolved" ? prev.resolvedAt || nowIso : null,
        resolvedReason:
          nextStatus === "resolved"
            ? String(body?.resolvedReason || prev.resolvedReason || "Chủ dự án xác nhận đã cải thiện.").slice(0, 260)
            : null,
        resolutionSuggestion: nextStatus === "resolved" ? null : prev.resolutionSuggestion,
        updatedAt: nowIso,
      };
      const nextItems = [...registry.items];
      nextItems[idx] = updatedItem;
      const savedRegistry = await savePracticalLessonsRegistry({
        ...registry,
        items: nextItems,
      });
      return NextResponse.json({ ok: true, practicalLessonsRegistry: savedRegistry });
    }

    if (action === "create_practical_lesson") {
      const windowStatus = isWeekendSurveyWindowOpen();
      const weekKey =
        typeof body?.weekKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.weekKey.trim())
          ? body.weekKey.trim()
          : windowStatus.weekKey;
      const tier = (
        ["project", "position_group", "staff"].includes(String(body?.tier || ""))
          ? body.tier
          : "project"
      ) as PracticalLessonTier;
      const rawTitle = String(body?.title || body?.finding || "").trim();
      const rawFinding = String(body?.finding || rawTitle).trim();
      const rawDirective = String(body?.questionAdjustmentDirective || "").trim();
      if (!rawTitle) {
        return NextResponse.json(
          { ok: false, error: "Cần nhập nội dung tình huống hoặc tiêu đề kinh nghiệm thực tế." },
          { status: 400 },
        );
      }
      const domainCodes = Array.isArray(body?.domainCodes)
        ? (body.domainCodes.filter((d: unknown) =>
            COMPETENCY_DOMAIN_CODES.includes(d as CompetencyDomainCode),
          ) as CompetencyDomainCode[])
        : undefined;
      const nowIso = new Date().toISOString();
      const newItem = createManualPracticalLessonItem({
        weekKey,
        tier,
        title: rawTitle,
        finding: rawFinding,
        questionAdjustmentDirective: rawDirective || undefined,
        positionName: typeof body?.positionName === "string" ? body.positionName.trim() || undefined : undefined,
        staffId: typeof body?.staffId === "string" ? body.staffId.trim() || undefined : undefined,
        staffName: typeof body?.staffName === "string" ? body.staffName.trim() || undefined : undefined,
        domainCodes: domainCodes && domainCodes.length > 0 ? domainCodes : undefined,
        expertSourceLabel:
          typeof body?.expertSourceLabel === "string" && body.expertSourceLabel.trim()
            ? body.expertSourceLabel.trim().slice(0, 80)
            : "Admin/KHNV (Tình huống thực tế phòng khám)",
        nowIso,
      });
      const registry = await getPracticalLessonsRegistry();
      const existingIdx = registry.items.findIndex((i) => i.id === newItem.id);
      const nextItems =
        existingIdx >= 0
          ? [
              {
                ...registry.items[existingIdx],
                ...newItem,
                appliedWeekKeys: registry.items[existingIdx].appliedWeekKeys || [],
                status: "pinned" as const,
                updatedAt: nowIso,
              },
              ...registry.items.filter((_, idx) => idx !== existingIdx),
            ]
          : [newItem, ...registry.items];
      const savedRegistry = await savePracticalLessonsRegistry({
        ...registry,
        items: nextItems,
      });
      return NextResponse.json({ ok: true, practicalLessonsRegistry: savedRegistry, item: newItem });
    }

    if (action === "export_practical_lessons_pdca") {
      const registry = await getPracticalLessonsRegistry();
      const markdown = buildPracticalLessonsPdcaExportMarkdown(registry);
      const wk = registry.lastSynthesis?.weekKey || isWeekendSurveyWindowOpen().weekKey;
      return NextResponse.json({
        ok: true,
        markdown,
        fileName: `Nhat_ky_Kinh_nghiem_Thuc_tien_PDCA_${wk}.md`,
      });
    }

    if (action === "save_project_direction") {
      const endGoal = String(body?.endGoal || "");
      const phaseFocus = String(body?.phaseFocus || "");
      const saved = await saveProjectDirection({ endGoal, phaseFocus });
      return NextResponse.json({ ok: true, projectDirection: saved });
    }

    if (action === "save_hotspots") {
      const windowStatus = isWeekendSurveyWindowOpen();
      const weekKey = typeof body?.weekKey === "string" && body.weekKey ? body.weekKey : windowStatus.weekKey;
      const hotspots = Array.isArray(body?.hotspots)
        ? body.hotspots.map((x: unknown) => String(x || ""))
        : [];
      await saveWeeklyHotspots(weekKey, hotspots);
      return NextResponse.json({ ok: true, weekKey, hotspots: hotspots.filter((h: string) => h.trim()) });
    }

    if (action === "save_cross_training") {
      const staffId = String(body?.staffId || "").trim();
      const positionId = String(body?.positionId || "").trim();
      const positionName = String(body?.positionName || "").trim();
      const parseTargetList = (raw: unknown) =>
        Array.isArray(raw)
          ? raw
              .filter((t: unknown): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
              .map((t: Record<string, unknown>) => ({
                positionId: String(t.positionId || "").trim(),
                positionName: String(t.positionName || "").trim(),
              }))
              .filter((t: { positionId: string; positionName: string }) => t.positionId && t.positionName)
          : undefined;
      const adaptabilityTargets = parseTargetList(body?.adaptabilityTargets);
      const sustainabilityTargets = parseTargetList(body?.sustainabilityTargets);
      const autoSuggestedTargets = parseTargetList(body?.autoSuggestedTargets);
      const dismissedSuggestedIds = Array.isArray(body?.dismissedSuggestedIds)
        ? body.dismissedSuggestedIds.map((x: unknown) => String(x || "").trim()).filter(Boolean)
        : undefined;
      const retainedRedPositionIds = Array.isArray(body?.retainedRedPositionIds)
        ? body.retainedRedPositionIds.map((x: unknown) => String(x || "").trim()).filter(Boolean)
        : undefined;
      const targets = parseTargetList(body?.targets);
      const mode =
        body?.mode === "explore" || body?.mode === "specialize"
          ? (body.mode as "explore" | "specialize")
          : undefined;
      const cskhFocus = typeof body?.cskhFocus === "boolean" ? body.cskhFocus : undefined;
      const bhytFocus = typeof body?.bhytFocus === "boolean" ? body.bhytFocus : undefined;

      if (!staffId) {
        return NextResponse.json({ ok: false, error: "Thiếu staffId." }, { status: 400 });
      }
      const updated = await saveStaffOrientation(staffId, {
        adaptabilityTargets,
        sustainabilityTargets,
        autoSuggestedTargets,
        dismissedSuggestedIds,
        retainedRedPositionIds,
        targets,
        mode,
        cskhFocus,
        bhytFocus,
        positionId,
        positionName,
      });
      return NextResponse.json({
        ok: true,
        staffId,
        orientation: updated[staffId] || null,
      });
    }

    if (action === "adopt_long_term_target") {
      const staffId = String(body?.staffId || "").trim();
      const positionId = String(body?.positionId || "").trim();
      const positionName = String(body?.positionName || "").trim();
      if (!staffId || !positionId || !positionName) {
        return NextResponse.json(
          { ok: false, error: "Thiếu staffId, positionId hoặc positionName." },
          { status: 400 },
        );
      }
      const currentMap = await getCrossTrainingTargets();
      const existing = currentMap[staffId] || null;
      const nextSust = [
        ...(existing?.sustainabilityTargets || []).filter((t) => t.positionId !== positionId),
        { positionId, positionName },
      ];
      const nextAuto = (existing?.autoSuggestedTargets || []).filter(
        (t) => t.positionId !== positionId,
      );
      const nextDismissed = (existing?.dismissedSuggestedIds || []).filter(
        (id) => id !== positionId,
      );
      const updated = await saveStaffOrientation(staffId, {
        adaptabilityTargets: existing?.adaptabilityTargets || [],
        sustainabilityTargets: nextSust,
        autoSuggestedTargets: nextAuto,
        dismissedSuggestedIds: nextDismissed,
        retainedRedPositionIds: existing?.retainedRedPositionIds || [],
        cskhFocus: existing?.cskhFocus,
        bhytFocus: existing?.bhytFocus,
      });
      return NextResponse.json({
        ok: true,
        staffId,
        orientation: updated[staffId] || null,
      });
    }

    if (action === "dismiss_suggested_target") {
      const staffId = String(body?.staffId || "").trim();
      const positionId = String(body?.positionId || "").trim();
      if (!staffId || !positionId) {
        return NextResponse.json(
          { ok: false, error: "Thiếu staffId hoặc positionId." },
          { status: 400 },
        );
      }
      const currentMap = await getCrossTrainingTargets();
      const existing = currentMap[staffId] || null;
      const nextAuto = (existing?.autoSuggestedTargets || []).filter(
        (t) => t.positionId !== positionId,
      );
      const nextDismissed = Array.from(
        new Set([...(existing?.dismissedSuggestedIds || []), positionId]),
      );
      const updated = await saveStaffOrientation(staffId, {
        adaptabilityTargets: existing?.adaptabilityTargets || [],
        sustainabilityTargets: existing?.sustainabilityTargets || [],
        autoSuggestedTargets: nextAuto,
        dismissedSuggestedIds: nextDismissed,
        retainedRedPositionIds: existing?.retainedRedPositionIds || [],
        cskhFocus: existing?.cskhFocus,
        bhytFocus: existing?.bhytFocus,
      });
      return NextResponse.json({
        ok: true,
        staffId,
        orientation: updated[staffId] || null,
      });
    }

    if (action === "resolve_red_position") {
      const staffId = String(body?.staffId || "").trim();
      const positionId = String(body?.positionId || "").trim();
      const decision = body?.decision === "unselect" ? "unselect" : "retain";
      if (!staffId || !positionId) {
        return NextResponse.json(
          { ok: false, error: "Thiếu staffId hoặc positionId." },
          { status: 400 },
        );
      }
      const currentMap = await getCrossTrainingTargets();
      const existing = currentMap[staffId] || null;
      if (decision === "unselect") {
        const nextAdapt = (existing?.adaptabilityTargets || []).filter(
          (t) => t.positionId !== positionId,
        );
        const nextSust = (existing?.sustainabilityTargets || []).filter(
          (t) => t.positionId !== positionId,
        );
        const nextAuto = (existing?.autoSuggestedTargets || []).filter(
          (t) => t.positionId !== positionId,
        );
        const nextRetained = (existing?.retainedRedPositionIds || []).filter(
          (id) => id !== positionId,
        );
        const updated = await saveStaffOrientation(staffId, {
          adaptabilityTargets: nextAdapt,
          sustainabilityTargets: nextSust,
          autoSuggestedTargets: nextAuto,
          dismissedSuggestedIds: existing?.dismissedSuggestedIds || [],
          retainedRedPositionIds: nextRetained,
          cskhFocus: existing?.cskhFocus,
          bhytFocus: existing?.bhytFocus,
        });
        return NextResponse.json({
          ok: true,
          staffId,
          decision,
          orientation: updated[staffId] || null,
        });
      }
      const nextRetained = Array.from(
        new Set([...(existing?.retainedRedPositionIds || []), positionId]),
      );
      const updated = await saveStaffOrientation(staffId, {
        adaptabilityTargets: existing?.adaptabilityTargets || [],
        sustainabilityTargets: existing?.sustainabilityTargets || [],
        autoSuggestedTargets: existing?.autoSuggestedTargets || [],
        dismissedSuggestedIds: existing?.dismissedSuggestedIds || [],
        retainedRedPositionIds: nextRetained,
        cskhFocus: existing?.cskhFocus,
        bhytFocus: existing?.bhytFocus,
      });
      return NextResponse.json({
        ok: true,
        staffId,
        decision,
        orientation: updated[staffId] || null,
      });
    }

    if (action === "consult_staff_orientation") {
      const staffId = String(body?.staffId || "").trim();
      if (!staffId) {
        return NextResponse.json({ ok: false, error: "Thiếu staffId." }, { status: 400 });
      }
      const [appData, store, crossTrainingTargets, projectDirection] = await Promise.all([
        getAppData({ ignoreHorizon: true }),
        loadCompetencyStore(),
        getCrossTrainingTargets(),
        getProjectDirection(),
      ]);

      const member = appData.staff.find((s) => s.id === staffId);
      const extMember = (appData.externalSubscribers || []).find((e) => e.id === staffId);
      if (!member && !extMember) {
        return NextResponse.json({ ok: false, error: "Không tìm thấy nhân sự." }, { status: 404 });
      }

      const primaryProfile = member
        ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
        : resolveExternalNurseProfile(extMember!);
      const primaryPositionName = primaryProfile.primaryPositionName;
      const isExternalNoInternalBhyt = isExternalWithoutInternalBhyt(primaryProfile.primaryGroup);
      const staffName = member ? member.name : extMember!.name;
      const ct = crossTrainingTargets[staffId] || null;

      const summaries = store.summaries
        .filter((sm) => isRealCompetencySummaryRow(sm) && sm.staffId === staffId)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const surveys = store.surveys.filter((sv) => sv.staffId === staffId);
      const responses = store.responses.filter((r) => r.staffId === staffId);

      // Chạy Tổ Thẩm định Chuyên môn 3 chuyên gia chiến lược (tách biệt hoàn toàn 6 chuyên gia CVI)
      const consultation = await runOwnerStrategicAdvisoryPanel({
        staffId,
        staffName,
        primaryPositionName,
        weekKey: summaries[0]?.weekKey || surveys[0]?.weekKey,
        allPositions: member ? appData.positions : [],
        orientation: ct,
        cskhFocus: Boolean(ct?.cskhFocus),
        bhytFocus: isExternalNoInternalBhyt ? false : (ct ? ct.bhytFocus : true),
        summaries,
        surveys,
        responses,
        projectDirection,
      });

      await saveExpertOrientationConsultation(staffId, consultation);

      // Tự động gắn tối đa 1-2 vị trí gợi ý mới (màu Tím) vào cấu hình định hướng nhân sự nội bộ
      let updatedOrientation = ct;
      if (member) {
        const autoSuggestedItems = extractAutoSuggestedTargetItems(consultation);
        if (autoSuggestedItems.length > 0) {
          const merged = mergeAutoSuggestedTargets(ct, autoSuggestedItems, 2);
          if (merged) {
            const updatedMap = await saveStaffOrientation(staffId, {
              adaptabilityTargets: merged.adaptabilityTargets,
              sustainabilityTargets: merged.sustainabilityTargets,
              autoSuggestedTargets: merged.autoSuggestedTargets,
              dismissedSuggestedIds: merged.dismissedSuggestedIds,
              retainedRedPositionIds: merged.retainedRedPositionIds,
              cskhFocus: merged.cskhFocus,
              bhytFocus: merged.bhytFocus,
            });
            updatedOrientation = updatedMap[staffId] || merged;
            // Cập nhật lại positionFitStatuses sau khi đã gắn Tím để UI hiển thị đồng bộ ngay
            consultation.positionFitStatuses = evaluatePositionFitStatuses({
              allPositions: appData.positions,
              orientation: updatedOrientation,
              primaryPositionName,
              surveys,
              responses,
            });
            await saveExpertOrientationConsultation(staffId, consultation);
          }
        }
      }

      return NextResponse.json({
        ok: true,
        consultation,
        orientation: updatedOrientation,
        positionFitStatuses: consultation.positionFitStatuses || [],
      });
    }

    if (action === "upsert_external_subscriber") {
      const name = String(body?.name || "").trim();
      const email = String(body?.email || "").trim().toLowerCase();
      if (!name || !email || !email.includes("@")) {
        return NextResponse.json(
          { ok: false, error: "Vui lòng nhập đầy đủ họ tên và email hợp lệ." },
          { status: 400 },
        );
      }
      const channels = Array.isArray(body?.channels)
        ? body.channels.map((c: unknown) => String(c || "").trim().toLowerCase()).filter(Boolean)
        : ["magazine", "cme", "competency"];
      const saved = await upsertExternalSubscriber({
        id: typeof body?.id === "string" ? body.id : undefined,
        name,
        email,
        unit: typeof body?.unit === "string" ? body.unit : "Ngoài PK",
        title: typeof body?.title === "string" ? body.title : "ĐD.",
        channels,
        active: body?.active !== false,
        notes: typeof body?.notes === "string" ? body.notes : undefined,
      });
      return NextResponse.json({ ok: true, subscriber: saved });
    }

    if (action === "complete_individual_expert_panel") {
      const staffId = String(body?.staffId || "").trim();
      const targetWeekKey = String(body?.weekKey || "").trim();
      if (!staffId || !targetWeekKey) {
        return NextResponse.json(
          { ok: false, error: "Thiếu mã nhân sự hoặc tuần cần đánh giá 6 chuyên gia." },
          { status: 400 },
        );
      }

      const [appData, snapshot] = await Promise.all([
        getAppData({ ignoreHorizon: true }),
        loadCompetencySnapshot(),
      ]);

      const survey = snapshot.surveys.find(
        (s) => s.staffId === staffId && s.weekKey === targetWeekKey,
      );
      if (!survey) {
        return NextResponse.json(
          { ok: false, error: "Không tìm thấy bài khảo sát của nhân sự trong tuần này." },
          { status: 404 },
        );
      }

      const surveyResponses = snapshot.responses.filter((r) => r.surveyId === survey.id);
      const totalQuestions = survey.questions.length;
      if (totalQuestions === 0 || surveyResponses.length < totalQuestions) {
        return NextResponse.json(
          {
            ok: false,
            error: `Bài khảo sát mới hoàn thành ${surveyResponses.length}/${totalQuestions} câu — Hội đồng 6 chuyên gia chỉ tự động đánh giá khi hoàn tất 100% câu hỏi.`,
          },
          { status: 400 },
        );
      }

      const existingEval = snapshot.getIndividualExpertEvaluation(targetWeekKey, staffId);
      if (existingEval && existingEval.status === "completed" && existingEval.respondedCount >= 6) {
        return NextResponse.json({
          ok: true,
          alreadyCompleted: true,
          evaluation: existingEval,
        });
      }

      const member = appData.staff.find((s) => s.id === staffId);
      const extMember = !member
        ? (appData.externalSubscribers || []).find((e) => e.id === staffId)
        : null;
      const profile = member
        ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
        : extMember
          ? resolveExternalNurseProfile(extMember)
          : null;
      const staffName = member?.name || extMember?.name || survey.staffName;
      const primaryPositionName = profile?.primaryPositionName || survey.primaryPositionName;
      const adjacentPositionNames = profile?.adjacentPositionNames || [];

      const staffSummaries = snapshot.summaries
        .filter((sm) => sm.staffId === staffId)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const currentSummary = staffSummaries.find((sm) => sm.weekKey === targetWeekKey) || null;
      const prevSummary = staffSummaries.find((sm) => sm.weekKey !== targetWeekKey) || null;

      const coverage = computeRadarCoverageFromResponses(
        surveyResponses,
        prevSummary?.radar || null,
      );
      const currentRadar = currentSummary?.radar || coverage.radar;
      const weakDomains: CompetencyDomainCode[] =
        currentSummary?.weakDomains ||
        [...COMPETENCY_DOMAIN_CODES]
          .sort((a, b) => currentRadar[a] - currentRadar[b])
          .slice(0, 2);

      const rawEvidence = survey.questions
        .map((q) => {
          const resp = surveyResponses.find((r) => r.questionIndex === q.index);
          if (!resp) return null;
          const opt = q.options.find((o) => o.id === resp.selectedOptionId);
          if (!opt) return null;
          return {
            positionName: q.positionName || primaryPositionName,
            domain: q.domainCode,
            scenario: q.scenario,
            chosenOptionText: opt.text,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const panelRes = await evaluateCompetencyWith6ExpertPanel({
        staffName,
        staffId,
        surveyId: survey.id,
        weekKey: targetWeekKey,
        primaryPositionName,
        adjacentPositionNames,
        currentRadar,
        prevRadar: prevSummary?.radar || null,
        weakDomains,
        completedWeeksCount: Math.max(1, staffSummaries.length),
        answeredCount: rawEvidence.length,
        totalQuestions,
        rawEvidence,
        existingOpinions: existingEval?.opinions || [],
      });

      if (!panelRes?.fullReport) {
        return NextResponse.json(
          { ok: false, error: "Cụm AI nội viện tạm thời không phản hồi. Vui lòng thử lại sau." },
          { status: 503 },
        );
      }

      await saveIndividualExpertEvaluation(panelRes.fullReport);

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

      return NextResponse.json({
        ok: true,
        alreadyCompleted: false,
        evaluation: panelRes.fullReport,
      });
    }

    const surveyId = String(body?.surveyId || "");
    const questionIndex = Number(body?.questionIndex);
    const note = typeof body?.note === "string" ? body.note.trim() : "";

    const [appData, store] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
    ]);

    const survey = store.surveys.find((s) => s.id === surveyId);
    if (!survey) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy bộ câu hỏi." }, { status: 404 });
    }

    const qIdx = survey.questions.findIndex((q) => q.index === questionIndex);
    if (qIdx < 0) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy câu hỏi." }, { status: 404 });
    }

    if (action === "flag_question") {
      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = {
        ...updatedQuestions[qIdx],
        flagged: true,
        flagReason: note || "Cần điều chỉnh sát thực tế phòng khám hơn",
      };
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({ ok: true, question: updatedQuestions[qIdx] });
    }

    if (action === "regenerate_question") {
      const member = appData.staff.find((s) => s.id === survey.staffId);
      const extMember = !member
        ? (appData.externalSubscribers || []).find((e) => e.id === survey.staffId)
        : null;
      if (!member && !extMember) {
        return NextResponse.json({ ok: false, error: "Không tìm thấy hồ sơ nhân sự." }, { status: 404 });
      }
      const profile = member
        ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
        : resolveExternalNurseProfile(extMember!);
      const projectDirection = await getProjectDirection();
      const newQuestion = await regenerateSingleQuestionWithAI(
        survey.questions[qIdx],
        profile,
        survey.weekKey,
        note,
        projectDirection,
      );

      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = newQuestion;
      const cviSummary = computeSurveyCviSummary(updatedQuestions);
      const nextStatus =
        survey.status === "pending_cvi" &&
        cviSummary.pendingCount === 0 &&
        updatedQuestions.length >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT &&
        cviSummary.meetsOfficialThreshold
          ? "ready"
          : survey.status;
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({
        ok: true,
        question: newQuestion,
        surveyStatus: nextStatus,
        cviSummary,
      });
    }

    if (action === "accept_failed_cvi_question") {
      if (survey.status === "in_progress" || survey.status === "completed") {
        return NextResponse.json(
          { ok: false, error: "Bộ khảo sát đang làm hoặc đã hoàn tất, không thể chỉnh sửa." },
          { status: 409 },
        );
      }
      const updatedQuestions = [...survey.questions];
      const targetQ = updatedQuestions[qIdx];
      const nowIso = new Date().toISOString();
      const prevAudit = targetQ.cviAudit;
      updatedQuestions[qIdx] = {
        ...targetQ,
        cviAudit: {
          iCvi: prevAudit?.iCvi ?? 0,
          passed: true,
          approvedExperts: prevAudit?.approvedExperts ?? 0,
          totalResponded: prevAudit?.totalResponded ?? 0,
          coreAllApproved: prevAudit?.coreAllApproved ?? false,
          status: "passed",
          redTeamSeverity: prevAudit?.redTeamSeverity,
          redTeamBlocked: false,
          redTeamResolution:
            prevAudit?.redTeamSeverity && prevAudit.redTeamSeverity !== "none"
              ? "acknowledged"
              : prevAudit?.redTeamResolution,
          redTeamResolvedAt:
            prevAudit?.redTeamSeverity && prevAudit.redTeamSeverity !== "none"
              ? nowIso
              : prevAudit?.redTeamResolvedAt,
          redTeamResolutionNote:
            prevAudit?.redTeamSeverity && prevAudit.redTeamSeverity !== "none"
              ? note || "Quản lý chấp nhận thủ công sau cảnh báo thiên kiến #6."
              : prevAudit?.redTeamResolutionNote,
          borrowedFromGroup: prevAudit?.borrowedFromGroup,
          borrowedFromPositionName: prevAudit?.borrowedFromPositionName,
          rewriteCount: prevAudit?.rewriteCount,
          rewrittenFromNotes: prevAudit?.rewrittenFromNotes,
          manualReviewRequired: false,
          manualDecision: "accepted",
          manualDecidedAt: nowIso,
          manualDecisionNote: note || "Quản lý chấp nhận thủ công sau thẩm định CVI.",
          expertScores: prevAudit?.expertScores ?? [],
          auditedAt: prevAudit?.auditedAt ?? nowIso,
        },
      };
      const cviSummary = computeSurveyCviSummary(updatedQuestions);
      const nextStatus =
        survey.status === "pending_cvi" &&
        cviSummary.pendingCount === 0 &&
        updatedQuestions.length >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT &&
        cviSummary.meetsOfficialThreshold
          ? "ready"
          : survey.status;
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        status: nextStatus,
        updatedAt: nowIso,
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({
        ok: true,
        question: updatedQuestions[qIdx],
        surveyStatus: nextStatus,
        cviSummary,
      });
    }

    if (action === "reject_failed_cvi_question") {
      if (survey.status === "in_progress" || survey.status === "completed") {
        return NextResponse.json(
          { ok: false, error: "Bộ khảo sát đang làm hoặc đã hoàn tất, không thể loại bỏ câu hỏi." },
          { status: 409 },
        );
      }
      const remainingQuestions = survey.questions
        .filter((_, idx) => idx !== qIdx)
        .map((q, idx) => ({
          ...q,
          id: `q-${survey.weekKey}-${idx + 1}`,
          index: idx,
        }));
      const cviSummary = computeSurveyCviSummary(remainingQuestions);
      const nextStatus =
        remainingQuestions.length < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT
          ? "pending_cvi"
          : survey.status === "pending_cvi" &&
              cviSummary.pendingCount === 0 &&
              cviSummary.meetsOfficialThreshold
            ? "ready"
            : survey.status;
      const updatedSurvey = {
        ...survey,
        questions: remainingQuestions,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({
        ok: true,
        removedIndex: questionIndex,
        totalQuestions: remainingQuestions.length,
        surveyStatus: nextStatus,
        cviSummary,
      });
    }

    if (action === "acknowledge_red_team_flag") {
      if (survey.status === "in_progress" || survey.status === "completed") {
        return NextResponse.json(
          { ok: false, error: "Bộ khảo sát đang làm hoặc đã hoàn tất, không thể chỉnh sửa." },
          { status: 409 },
        );
      }
      const targetQ = survey.questions[qIdx];
      const rtSeverity = resolveQuestionRedTeamSeverity(targetQ);
      if (rtSeverity === "blocking" && targetQ.cviAudit?.manualDecision !== "accepted") {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Cảnh báo thiên kiến #6 ở mức Nghiêm trọng (chặn CVI). Vui lòng bấm 'Tinh chỉnh gỡ thiên kiến (#6)', hoặc dùng nút 'Duyệt (tính CVI đạt)' / 'Loại bỏ' bên dưới.",
          },
          { status: 400 },
        );
      }
      const nowIso = new Date().toISOString();
      const prevAudit = targetQ.cviAudit;
      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = {
        ...targetQ,
        cviAudit: prevAudit
          ? {
              ...prevAudit,
              redTeamSeverity: prevAudit.redTeamSeverity ?? rtSeverity,
              redTeamResolution: "acknowledged",
              redTeamResolvedAt: nowIso,
              redTeamResolutionNote:
                note || "Quản lý đã xem xét phản biện nhẹ từ Chuyên gia #6 và chấp nhận giữ nguyên.",
            }
          : undefined,
      };
      const cviSummary = computeSurveyCviSummary(updatedQuestions);
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        updatedAt: nowIso,
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({
        ok: true,
        question: updatedQuestions[qIdx],
        surveyStatus: survey.status,
        cviSummary,
      });
    }

    if (action === "rewrite_red_team_question") {
      if (survey.status === "in_progress" || survey.status === "completed") {
        return NextResponse.json(
          { ok: false, error: "Bộ khảo sát đang làm hoặc đã hoàn tất, không thể chỉnh sửa." },
          { status: 409 },
        );
      }
      const member = appData.staff.find((s) => s.id === survey.staffId);
      const extMember = !member
        ? (appData.externalSubscribers || []).find((e) => e.id === survey.staffId)
        : null;
      if (!member && !extMember) {
        return NextResponse.json({ ok: false, error: "Không tìm thấy hồ sơ nhân sự." }, { status: 404 });
      }
      const profile = member
        ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
        : resolveExternalNurseProfile(extMember!);

      const rewriteRes = await rewriteQuestionForRedTeamBias(
        survey.questions[qIdx],
        profile,
        survey.weekKey,
        {
          managerNote: note || undefined,
          maxRewriteAttempts: 1,
          skipActivityLog: true,
        },
      );

      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = rewriteRes.question;
      const cviSummary = computeSurveyCviSummary(updatedQuestions);
      const nextStatus =
        survey.status === "pending_cvi" &&
        cviSummary.pendingCount === 0 &&
        updatedQuestions.length >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT &&
        cviSummary.meetsOfficialThreshold
          ? "ready"
          : survey.status;
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({
        ok: true,
        question: rewriteRes.question,
        cleared: rewriteRes.cleared,
        improved: rewriteRes.improved,
        surveyStatus: nextStatus,
        cviSummary,
      });
    }

    if (action === "exclude_bank_scenario") {
      const scenario = typeof body?.scenario === "string" ? body.scenario.trim() : "";
      const exclude = body?.exclude !== false;
      const reason = typeof body?.reason === "string" ? body.reason.trim() : undefined;
      if (!scenario) {
        return NextResponse.json(
          { ok: false, error: "Thiếu nội dung tình huống cần cập nhật." },
          { status: 400 },
        );
      }
      const excludedBankScenarios = await setExcludedBankScenario({
        scenario,
        exclude,
        excludedBy: "Chủ dự án",
        reason,
      });
      return NextResponse.json({
        ok: true,
        excluded: exclude,
        excludedBankScenarios,
      });
    }

    if (action === "rewrite_flagged_skipped_question") {
      const surveyId = String(body?.surveyId || "").trim();
      const questionIndex = Number(body?.questionIndex);
      const note =
        typeof body?.note === "string" && body.note.trim()
          ? body.note.trim()
          : "Câu hỏi bị nhiều điều dưỡng bỏ qua chọn lọc hoặc báo chưa rõ/lệch vị trí — hãy viết lại ngắn gọn, thực tế và sát đúng chức năng nhiệm vụ hơn.";
      if (!surveyId || !Number.isFinite(questionIndex)) {
        return NextResponse.json(
          { ok: false, error: "Thiếu thông tin câu hỏi cần viết lại." },
          { status: 400 },
        );
      }
      const [appData, snapshot] = await Promise.all([
        getAppData({ ignoreHorizon: true }),
        loadCompetencySnapshot(),
      ]);
      const survey = snapshot.surveys.find((s) => s.id === surveyId);
      if (!survey) {
        return NextResponse.json(
          { ok: false, error: "Không tìm thấy bộ khảo sát mẫu để viết lại." },
          { status: 404 },
        );
      }
      const qIdx = survey.questions.findIndex((q) => q.index === questionIndex);
      if (qIdx === -1) {
        return NextResponse.json(
          { ok: false, error: "Không tìm thấy câu hỏi cần viết lại." },
          { status: 404 },
        );
      }
      const targetQuestion = survey.questions[qIdx];
      const staffMember = appData.staff.find((s) => s.id === survey.staffId);
      const extMember = (appData.externalSubscribers || []).find(
        (e) => `ext-${e.id}` === survey.staffId || e.id === survey.staffId,
      );
      const profile = staffMember
        ? resolveStaffPositionMatrix(staffMember, appData.positions, appData.weeklySchedule)
        : extMember
          ? resolveExternalNurseProfile(extMember)
          : null;
      if (!profile) {
        return NextResponse.json(
          { ok: false, error: "Không xác định được hồ sơ vị trí cho câu hỏi này." },
          { status: 400 },
        );
      }
      const projectDirection = snapshot.projectDirection;
      const rewritten = await regenerateSingleQuestionWithAI(
        targetQuestion,
        profile,
        survey.weekKey,
        note,
        projectDirection,
      );
      // Nếu bộ đề chưa hoàn tất thì cập nhật trực tiếp; nếu đã xong thì trả bản viết lại + đánh dấu loại câu cũ khỏi ngân hàng
      let updatedSurveyStatus = survey.status;
      if (survey.status !== "completed" && survey.status !== "in_progress") {
        const updatedQuestions = [...survey.questions];
        updatedQuestions[qIdx] = rewritten;
        const cviSummary = computeSurveyCviSummary(updatedQuestions);
        updatedSurveyStatus =
          survey.status === "pending_cvi" &&
          cviSummary.pendingCount === 0 &&
          updatedQuestions.length >= EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT &&
          cviSummary.meetsOfficialThreshold
            ? "ready"
            : survey.status;
        await saveCompetencySurvey({
          ...survey,
          questions: updatedQuestions,
          status: updatedSurveyStatus,
          updatedAt: new Date().toISOString(),
        });
      }
      return NextResponse.json({
        ok: true,
        question: rewritten,
        surveyStatus: updatedSurveyStatus,
      });
    }

    if (action === "ingest_verified_bank_question") {
      const primaryGroupRaw = String(body?.primaryGroup || "").trim();
      if (!isValidPositionGroupKey(primaryGroupRaw)) {
        return NextResponse.json(
          { ok: false, error: "Nhóm vị trí (primaryGroup) không hợp lệ." },
          { status: 400 },
        );
      }
      const idea = typeof body?.idea === "string" ? body.idea.trim() : "";
      const draftQuestion = body?.draftQuestion && typeof body.draftQuestion === "object"
        ? body.draftQuestion
        : undefined;
      if (!idea && !draftQuestion) {
        return NextResponse.json(
          { ok: false, error: "Cần cung cấp nội dung `idea` hoặc `draftQuestion`." },
          { status: 400 },
        );
      }
      const domainCode = COMPETENCY_DOMAIN_CODES.includes(body?.domainCode)
        ? body.domainCode
        : undefined;
      const tierNum = Number(body?.targetTier);
      const targetTier =
        tierNum === 1 || tierNum === 2 || tierNum === 3 || tierNum === 4
          ? tierNum
          : undefined;
      const sourceRef =
        typeof body?.sourceRef === "string" ? body.sourceRef.trim() : undefined;
      const primaryPositionName =
        typeof body?.primaryPositionName === "string"
          ? body.primaryPositionName.trim()
          : undefined;

      const result = await verifyAndIngestQuestion({
        primaryGroup: primaryGroupRaw,
        primaryPositionName,
        idea: idea || undefined,
        draftQuestion,
        domainCode,
        sourceRef,
        targetTier,
        origin: draftQuestion ? "manual_draft" : "idea",
      });

      return NextResponse.json({
        ok: true,
        ingested: result.ingested,
        saved: result.saved,
        reason: result.reason,
        attempts: result.attempts,
        entry: result.entry,
        question: result.question,
        audit: result.audit,
        stats: getVerifiedBankStats(),
      });
    }

    return NextResponse.json({ ok: false, error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error) {
    console.error("❌ [API competency/admin POST] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật câu hỏi lúc này." },
      { status: 500 },
    );
  }
}
