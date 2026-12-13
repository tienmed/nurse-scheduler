/**
 * [QWEN3] WeeklySurveyAssembler — Deep module hợp nhất pipeline dựng hồ sơ điều dưỡng,
 * gắn cấu hình định hướng (adaptability/sustainability/BHYT/CSKH) và sinh bộ câu hỏi tuần.
 *
 * Bảo đảm 100% đồng nhất hành vi giữa luồng pregenerate (Thứ 6) và luồng on-demand (T7-CN),
 * triệt tiêu hoàn toàn sự trôi lệch (drift) từng xảy ra ở survey/route.ts.
 */

import { generatePersonalizedSurveyQuestions } from "@/lib/competency-ai";
import {
  classifyPositionGroup,
  computeAdaptivePlan,
  computeCurrentBennerLevel,
  isExternalWithoutInternalBhyt,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
  type AdaptiveSurveyPlan,
} from "@/lib/competency-framework";

export type StaffCompetencyProfile = ReturnType<typeof resolveStaffPositionMatrix>;
import {
  getStaffPreviousScenarios,
  type ExpertOrientationConsultation,
  type ProjectOwnerDirection,
  type StaffOrientationConfig,
} from "@/lib/competency-store";
import {
  computeDynamicPositionQuestionPlan,
  getAllSelectedOrientationTargets,
  type PositionFitStatus,
} from "@/lib/competency-orientation";
import { isAssignableNursingStaff } from "@/lib/schedule";
import { classifySurveySkips } from "@/lib/competency-skip-analytics";
import type {
  AppData,
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  ExcludedBankScenarioItem,
  ExternalSubscriber,
  Position,
  PracticalLessonItem,
  QuestionSkipMeta,
  StaffMember,
} from "@/lib/types";

export interface AssembledParticipant {
  id: string;
  name: string;
  email: string;
  profile: StaffCompetencyProfile;
  isExternal: boolean;
}

export type WeeklySurveyQuestionGenerator = (
  profile: StaffCompetencyProfile,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
  hotspots: string[],
  options: {
    previousScenarios: string[];
    projectDirection: ProjectOwnerDirection;
    practicalLessons?: PracticalLessonItem[];
    seenPracticalLessonIds?: string[];
  },
) => Promise<{
  questions: CompetencyQuestion[];
  generatedBy: string;
  recommendedStatus?: "ready" | "pending_cvi";
}>;

function mapOrientationTargetItems(
  items: Array<{ positionId: string; positionName: string }> | undefined,
  positions: readonly Position[],
  accumulatedHours: Record<string, number>,
) {
  return (items || [])
    .map((t) => {
      const targetPos = positions.find((p) => p.id === t.positionId);
      if (!targetPos) return null;
      const targetHours = accumulatedHours[targetPos.id] ?? 0;
      return {
        positionId: targetPos.id,
        positionName: targetPos.name,
        group: classifyPositionGroup(targetPos),
        bennerLevel:
          targetHours >= 120 ? 3.5 : targetHours >= 40 ? 2.5 : targetHours > 0 ? 2 : 1.5,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}

/**
 * Gắn cấu hình định hướng (2 trục đa vị trí / chuyên sâu + CSKH + BHYT) vào hồ sơ điều dưỡng nội bộ.
 * Không chốt cứng 1 vị trí chính: nếu Chủ dự án chưa chọn vị trí nào, tự động lấy tập đa vị trí
 * thực tế điều dưỡng đã trực trong 4 tuần gần đây (`recentPositionIds`) để phân bổ khảo sát.
 */
export function applyOrientationToStaffProfile(
  profile: StaffCompetencyProfile,
  orientation: StaffOrientationConfig | undefined,
  positions: readonly Position[],
  positionFitStatuses?: PositionFitStatus[],
  totalQuestions = 24,
  options?: {
    consultation?: ExpertOrientationConsultation;
    completedSurveyWeeks?: number;
  },
): StaffCompetencyProfile {
  // Mặc định bật mảng BHYT cho toàn bộ điều dưỡng nội bộ trừ khi Chủ dự án chủ động tắt
  profile.bhytFocus = orientation ? orientation.bhytFocus : true;

  const effectiveFitStatuses =
    positionFitStatuses && positionFitStatuses.length > 0
      ? positionFitStatuses
      : options?.consultation?.positionFitStatuses || [];
  const recommendedIds = new Set<string>([
    ...(options?.consultation?.recommendedLongTermTargets || []).map((t) => t.positionId),
    ...(options?.consultation?.autoSuggestedPositions || []).map((t) => t.positionId),
  ]);

  if (orientation) {
    profile.crossTrainingTargetPositionId = orientation.positionId;
    profile.crossTrainingTargetPositionName = orientation.positionName;
    profile.orientationMode = orientation.mode;
    profile.cskhFocus = orientation.cskhFocus;
    profile.adaptabilityTargets = mapOrientationTargetItems(
      orientation.adaptabilityTargets,
      positions,
      profile.accumulatedHours,
    );
    profile.sustainabilityTargets = mapOrientationTargetItems(
      orientation.sustainabilityTargets,
      positions,
      profile.accumulatedHours,
    );
    profile.autoSuggestedTargets = mapOrientationTargetItems(
      orientation.autoSuggestedTargets,
      positions,
      profile.accumulatedHours,
    );
    profile.orientationTargets = mapOrientationTargetItems(
      orientation.targets,
      positions,
      profile.accumulatedHours,
    );
  }

  const manualSelectedTargets = getAllSelectedOrientationTargets(orientation);
  // Nếu chưa chọn vị trí nào: dùng toàn bộ các vị trí thực tế đã trực trong 4 tuần gần đây làm tập đa vị trí
  const recentFallbackTargets =
    manualSelectedTargets.length === 0 && Array.isArray(profile.recentPositionIds)
      ? profile.recentPositionIds
          .map((pid) => positions.find((p) => p.id === pid))
          .filter((p): p is Position => Boolean(p))
          .map((p) => ({ positionId: p.id, positionName: p.name }))
      : [];
  const effectiveTargets =
    manualSelectedTargets.length > 0 ? manualSelectedTargets : recentFallbackTargets;

  if (effectiveTargets.length > 0) {
    const sustIds = new Set((orientation?.sustainabilityTargets || []).map((t) => t.positionId));
    const autoIds = new Set((orientation?.autoSuggestedTargets || []).map((t) => t.positionId));
    const rawPlan = computeDynamicPositionQuestionPlan({
      selectedTargets: effectiveTargets,
      sustainabilityIds: sustIds,
      autoSuggestedIds: autoIds,
      fitStatuses: effectiveFitStatuses,
      recommendedPositionIds: recommendedIds,
      completedSurveyWeeks: options?.completedSurveyWeeks,
      totalQuestions,
    });
    const mappedPlan = rawPlan
      .map((item) => {
        const targetPos = positions.find((p) => p.id === item.positionId);
        if (!targetPos) return null;
        const targetHours = profile.accumulatedHours[targetPos.id] ?? 0;
        return {
          ...item,
          group: classifyPositionGroup(targetPos),
          bennerLevel:
            targetHours >= 120 ? 3.5 : targetHours >= 40 ? 2.5 : targetHours > 0 ? 2 : 1.5,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (mappedPlan.length > 0) {
      profile.selectedPositionsStrict = true;
      profile.dynamicPositionPlan = mappedPlan;
    }
  }

  const firstTarget =
    profile.sustainabilityTargets?.[0] ||
    profile.adaptabilityTargets?.[0] ||
    profile.autoSuggestedTargets?.[0] ||
    profile.orientationTargets?.[0];
  if (firstTarget) {
    profile.crossTrainingTargetGroup = firstTarget.group;
    profile.crossTrainingBennerLevel = firstTarget.bennerLevel;
  }

  return profile;
}

/**
 * Dựng hồ sơ chuẩn cho điều dưỡng nội bộ (đã áp định hướng & BHYT).
 */
export function buildInternalParticipant(
  member: StaffMember,
  appData: Pick<AppData, "positions" | "weeklySchedule">,
  crossTrainingTargets: Record<string, StaffOrientationConfig>,
  expertConsultations?: Record<string, ExpertOrientationConsultation>,
  referenceDate?: string | Date,
): AssembledParticipant {
  const profile = resolveStaffPositionMatrix(
    member,
    appData.positions,
    appData.weeklySchedule,
    referenceDate,
  );
  const consultation = expertConsultations?.[member.id];
  applyOrientationToStaffProfile(
    profile,
    crossTrainingTargets[member.id],
    appData.positions,
    consultation?.positionFitStatuses,
    24,
    { consultation },
  );
  return {
    id: member.id,
    name: member.name,
    email: member.email?.trim().toLowerCase() || "",
    profile,
    isExternal: false,
  };
}

/**
 * Dựng hồ sơ chuẩn cho điều dưỡng ngoài PK / RHM / Nữ hộ sinh Sản - Phụ ngoại trú.
 * RHM dùng chung hệ thống BHYT/BHXH nên bật bhytFocus; Tổng quát ngoài PK & Sản - Phụ ngoại trú không hỏi BHYT nội bộ.
 */
export function buildExternalParticipant(ext: ExternalSubscriber): AssembledParticipant {
  const profile = resolveExternalNurseProfile(ext);
  profile.bhytFocus = !isExternalWithoutInternalBhyt(profile.primaryGroup);
  return {
    id: ext.id,
    name: ext.name,
    email: ext.email.trim().toLowerCase(),
    profile,
    isExternal: true,
  };
}

/**
 * Liệt kê toàn bộ danh sách điều dưỡng đủ điều kiện sinh bộ câu hỏi tuần (Nội bộ + RHM/Ngoài PK).
 */
export function listWeeklySurveyParticipants(
  appData: Pick<AppData, "staff" | "positions" | "weeklySchedule" | "externalSubscribers">,
  crossTrainingTargets: Record<string, StaffOrientationConfig>,
  expertConsultations?: Record<string, ExpertOrientationConsultation>,
  referenceDate?: string | Date,
): AssembledParticipant[] {
  const internalTargets = appData.staff
    .filter(isAssignableNursingStaff)
    .map((member) =>
      buildInternalParticipant(
        member,
        appData,
        crossTrainingTargets,
        expertConsultations,
        referenceDate,
      ),
    );

  const externalTargets = (appData.externalSubscribers || [])
    .filter(
      (ext) =>
        ext.active !== false &&
        Array.isArray(ext.channels) &&
        ext.channels.map((c) => c.toLowerCase()).includes("competency"),
    )
    .map((ext) => buildExternalParticipant(ext));

  return [...internalTargets, ...externalTargets];
}

export interface AssembleWeeklySurveyInput {
  participant: AssembledParticipant;
  weekKey: string;
  existingSurvey?: CompetencySurvey | null;
  allSurveys: CompetencySurvey[];
  allSummaries: CompetencySummary[];
  allResponses?: CompetencyResponse[];
  skipMetaBySurveyKey?: Record<string, Record<number, QuestionSkipMeta>>;
  excludedBankScenarios?: ExcludedBankScenarioItem[];
  weeklyHotspots: string[];
  projectDirection: ProjectOwnerDirection;
  practicalLessons?: PracticalLessonItem[];
  questionCount?: number;
  nowIso?: string;
  /** Seam inject để kiểm thử in-process không cần gọi AI thật. */
  generator?: WeeklySurveyQuestionGenerator;
}

/**
 * Lắp ghép hoàn chỉnh 1 bộ khảo sát tuần (tính bậc Benner hiện tại, chống lặp xuyên tuần,
 * nạp định hướng Chủ dự án và gọi generator đồng nhất cho cả pregenerate lẫn on-demand).
 */
export async function assembleWeeklySurveyForParticipant(
  input: AssembleWeeklySurveyInput,
): Promise<CompetencySurvey> {
  const {
    participant,
    weekKey,
    existingSurvey,
    allSurveys,
    allSummaries,
    weeklyHotspots,
    projectDirection,
  } = input;

  const historySummaries = allSummaries.filter((sm) => sm.staffId === participant.id);
  const profile = participant.profile;
  profile.currentBennerLevel = computeCurrentBennerLevel(
    historySummaries,
    profile.anchorBennerLevel,
  );

  const previousScenarios = getStaffPreviousScenarios(
    allSurveys,
    participant.id,
    weekKey,
    {
      responses: input.allResponses,
      skipMetaBySurveyKey: input.skipMetaBySurveyKey,
      excludedBankScenarios: input.excludedBankScenarios,
    },
  );
  // [QWEN3] Tìm các miền bị thiếu phủ ở tuần khảo sát gần nhất để ưu tiên tình huống mới bù phủ
  let priorityMissingDomains: CompetencyDomainCode[] = [];
  if (Array.isArray(input.allResponses) && input.allResponses.length > 0) {
    const prevStaffSurveys = allSurveys
      .filter((s) => s.staffId === participant.id && s.weekKey !== weekKey)
      .sort((a, b) => b.weekKey.localeCompare(a.weekKey));
    const latestPrevSurvey = prevStaffSurveys[0];
    if (latestPrevSurvey) {
      const prevResps = input.allResponses.filter((r) => r.surveyId === latestPrevSurvey.id);
      if (prevResps.length > 0) {
        const prevSkipProfile = classifySurveySkips(
          latestPrevSurvey,
          prevResps,
          input.skipMetaBySurveyKey?.[`${latestPrevSurvey.weekKey}::${participant.id}`],
        );
        priorityMissingDomains = prevSkipProfile.missingDomains;
      }
    }
  }
  // [QWEN3] Thu thập các practicalLessonIds mà điều dưỡng này đã từng gặp ở các tuần trước để xoay vòng công bằng
  const seenPracticalLessonIds = Array.from(
    new Set(
      allSurveys
        .filter((s) => s.staffId === participant.id && s.weekKey !== weekKey)
        .flatMap((s) => (s.questions || []).flatMap((q) => q.practicalLessonIds || [])),
    ),
  );
  const plan = computeAdaptivePlan(historySummaries, input.questionCount ?? 24, {
    priorityMissingDomains,
  });
  const generator = input.generator ?? generatePersonalizedSurveyQuestions;

  const { questions, generatedBy, recommendedStatus } = await generator(
    profile,
    plan,
    weekKey,
    // Toàn bộ tình huống thực tế đã hợp nhất vào Kho PDCA (`practicalLessons`), tránh nạp trùng với `weeklyHotspots`
    input.practicalLessons && input.practicalLessons.length > 0
      ? []
      : participant.isExternal
        ? []
        : weeklyHotspots,
    {
      previousScenarios,
      projectDirection,
      practicalLessons: input.practicalLessons,
      seenPracticalLessonIds,
    },
  );

  const nowIso = input.nowIso || new Date().toISOString();
  return {
    id: existingSurvey?.id || `cs-${weekKey}-${participant.id}`,
    weekKey,
    staffId: participant.id,
    staffName: participant.name,
    primaryPositionId: profile.primaryPositionId,
    primaryPositionName: profile.primaryPositionName,
    adjacentPositionIds: profile.adjacentPositionIds,
    accumulatedHours: profile.accumulatedHours,
    focusDomains: plan.weakDomains,
    questions,
    status: recommendedStatus ?? "ready",
    generatedBy,
    createdAt: existingSurvey?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}
