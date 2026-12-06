import type {
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

export type ParticipationStatus =
  | "completed"
  | "in_progress"
  | "not_started"
  | "no_survey";

export interface StaffParticipationProgress {
  status: ParticipationStatus;
  weekKey: string;
  answeredCount: number;
  totalQuestions: number;
  completionPercent: number;
  lastActivityAt: string | null;
  completedAt: string | null;
  hasAnyParticipation: boolean;
  incompleteWeeksCount: number;
  latestIncompleteWeekKey: string | null;
}

export interface TeamParticipationSummary {
  weekKey: string;
  totalEligible: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  noSurveyCount: number;
  everParticipatedCount: number;
}

/**
 * [QWEN3] Định dạng ngày giờ chuẩn Việt Nam (GMT+7): dd/mm/yyyy, hh:mm:ss (24h 00..23).
 */
export function formatVnDateTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour || "00";
  return `${map.day || "01"}/${map.month || "01"}/${map.year || "2026"}, ${hour}:${map.minute || "00"}:${map.second || "00"}`;
}

/**
 * [QWEN3] Tính trạng thái tham gia khảo sát năng lực cho 1 thành viên ở tuần hiện tại
 * và theo dõi các kỳ làm dở trong lịch sử (hàm thuần không phụ thuộc Next.js / Google Sheets).
 */
export function computeStaffParticipation(params: {
  weekKey: string;
  currentSurvey?: Pick<CompetencySurvey, "id" | "weekKey" | "status" | "questions" | "updatedAt"> | null;
  staffSummaries: Array<Pick<CompetencySummary, "weekKey" | "completedAt">>;
  staffResponses: Array<Pick<CompetencyResponse, "surveyId" | "weekKey" | "questionIndex" | "answeredAt">>;
}): StaffParticipationProgress {
  const { weekKey, currentSurvey, staffSummaries, staffResponses } = params;

  const currentWeekSummary =
    staffSummaries.find((sm) => sm.weekKey === weekKey) || null;

  const currentWeekResponses = staffResponses.filter(
    (r) => (currentSurvey && r.surveyId === currentSurvey.id) || r.weekKey === weekKey,
  );

  const uniqueAnsweredIndices = new Set<number>();
  let latestResponseAt: string | null = null;
  for (const resp of currentWeekResponses) {
    uniqueAnsweredIndices.add(resp.questionIndex);
    if (resp.answeredAt && (!latestResponseAt || resp.answeredAt > latestResponseAt)) {
      latestResponseAt = resp.answeredAt;
    }
  }

  const isCompleted =
    Boolean(currentWeekSummary) || currentSurvey?.status === "completed";
  const surveyQuestionCount = currentSurvey?.questions?.length || 0;

  let answeredCount = uniqueAnsweredIndices.size;
  const totalQuestions =
    surveyQuestionCount > 0
      ? surveyQuestionCount
      : isCompleted
        ? Math.max(answeredCount, 24)
        : 0;

  if (isCompleted && answeredCount === 0 && totalQuestions > 0) {
    answeredCount = totalQuestions;
  }

  let status: ParticipationStatus;
  if (isCompleted) {
    status = "completed";
  } else if (answeredCount > 0 || currentSurvey?.status === "in_progress") {
    status = "in_progress";
  } else if (currentSurvey) {
    status = "not_started";
  } else {
    status = "no_survey";
  }

  const completionPercent =
    totalQuestions > 0
      ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100))
      : isCompleted
        ? 100
        : 0;

  const completedAt =
    currentWeekSummary?.completedAt ||
    (currentSurvey?.status === "completed" ? currentSurvey.updatedAt : null);

  const lastActivityAt =
    status === "completed"
      ? completedAt || latestResponseAt || currentSurvey?.updatedAt || null
      : status === "in_progress"
        ? latestResponseAt || currentSurvey?.updatedAt || null
        : null;

  const completedWeekKeys = new Set(staffSummaries.map((sm) => sm.weekKey));
  if (isCompleted) {
    completedWeekKeys.add(weekKey);
  }

  const incompleteWeekKeys = [
    ...new Set(
      staffResponses
        .map((r) => r.weekKey)
        .filter((wk) => Boolean(wk) && !completedWeekKeys.has(wk)),
    ),
  ].sort((a, b) => b.localeCompare(a));

  if (
    status === "in_progress" &&
    !incompleteWeekKeys.includes(weekKey)
  ) {
    incompleteWeekKeys.unshift(weekKey);
  }

  const hasAnyParticipation =
    staffSummaries.length > 0 ||
    staffResponses.length > 0 ||
    status === "completed" ||
    status === "in_progress";

  return {
    status,
    weekKey,
    answeredCount,
    totalQuestions,
    completionPercent,
    lastActivityAt,
    completedAt,
    hasAnyParticipation,
    incompleteWeeksCount: incompleteWeekKeys.length,
    latestIncompleteWeekKey: incompleteWeekKeys[0] || null,
  };
}

/**
 * [QWEN3] Tổng hợp thống kê tiến độ tham gia toàn bộ đội ngũ đủ điều kiện khảo sát.
 */
export function summarizeTeamParticipation(
  weekKey: string,
  items: StaffParticipationProgress[],
): TeamParticipationSummary {
  let completedCount = 0;
  let inProgressCount = 0;
  let notStartedCount = 0;
  let noSurveyCount = 0;
  let everParticipatedCount = 0;

  for (const item of items) {
    if (item.status === "completed") completedCount++;
    else if (item.status === "in_progress") inProgressCount++;
    else if (item.status === "not_started") notStartedCount++;
    else noSurveyCount++;

    if (item.hasAnyParticipation) {
      everParticipatedCount++;
    }
  }

  return {
    weekKey,
    totalEligible: items.length,
    completedCount,
    inProgressCount,
    notStartedCount,
    noSurveyCount,
    everParticipatedCount,
  };
}
