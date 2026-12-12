/**
 * [QWEN3] Module thuần phân tích & phân loại câu hỏi khảo sát bị bỏ qua:
 * 1. Tự động phân loại `drop_off` (bỏ qua đoạn cuối do bận) vs `selective` (bỏ qua chọn lọc xen kẽ).
 * 2. Tính mức độ tin cậy (`high` / `medium` / `low`) & điều kiện đưa vào trung bình tập thể (>= 50%).
 * 3. Tổng hợp cảnh báo chất lượng câu hỏi khi tỷ lệ bỏ qua chọn lọc >= 30% (>= 3 người gặp)
 *    hoặc >= 2 phản hồi "Không đúng vị trí" / "Câu hỏi chưa rõ".
 * 4. Sinh tóm tắt ẩn danh có rào chắn chống quy chụp cho Hội đồng 6 Chuyên gia.
 */

import { COMPETENCY_DOMAIN_CODES, COMPETENCY_DOMAINS, isStrategicResponse } from "@/lib/competency-framework";
import type {
  ClassifiedSkippedQuestion,
  CompetencyDomainCode,
  CompetencyResponse,
  CompetencySurvey,
  FlaggedSkippedQuestionAlert,
  QuestionSkipMeta,
  SkipPatternKind,
  SkipReasonCode,
  SurveyConfidenceLevel,
  SurveySkipProfile,
} from "@/lib/types";

export const SKIP_REASON_CODES: readonly SkipReasonCode[] = [
  "never_encountered",
  "wrong_position",
  "unclear_question",
  "later",
] as const;

export const SKIP_REASON_LABELS: Record<SkipReasonCode, string> = {
  never_encountered: "Chưa từng gặp",
  wrong_position: "Không đúng vị trí",
  unclear_question: "Câu hỏi chưa rõ",
  later: "Để sau",
};

export const CONFIDENCE_LEVEL_LABELS: Record<SurveyConfidenceLevel, string> = {
  high: "Độ tin cậy cao",
  medium: "Độ tin cậy trung bình",
  low: "Độ tin cậy thấp",
};

/** Ngưỡng tối thiểu tỷ lệ câu trả lời để đưa vào trung bình/trung vị tập thể */
export const MIN_COMPLETION_RATIO_FOR_TEAM_AVG = 0.5;
/** Ngưỡng tỷ lệ trả lời để đạt độ tin cậy cao (khi đủ 6 miền) */
export const HIGH_CONFIDENCE_COMPLETION_RATIO = 0.8;
/** Ngưỡng số người gặp tối thiểu để xét tỷ lệ bỏ qua chọn lọc bất thường */
export const MIN_ENCOUNTERED_FOR_SKIP_ALERT = 3;
/** Ngưỡng tỷ lệ bỏ qua chọn lọc bất thường (>= 30%) */
export const SELECTIVE_SKIP_RATE_ALERT_THRESHOLD = 0.3;
/** Ngưỡng số phản hồi "Không đúng vị trí" / "Câu hỏi chưa rõ" để gắn cờ ngay */
export const MISMATCH_FEEDBACK_ALERT_THRESHOLD = 2;

export function isValidSkipReasonCode(value: unknown): value is SkipReasonCode {
  return (
    value === "never_encountered" ||
    value === "wrong_position" ||
    value === "unclear_question" ||
    value === "later"
  );
}

export function createEmptyReasonCounts(): Record<SkipReasonCode, number> {
  return {
    never_encountered: 0,
    wrong_position: 0,
    unclear_question: 0,
    later: 0,
  };
}

export function createEmptyDomainCounts(): Record<CompetencyDomainCode, number> {
  return {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
}

/**
 * Chuẩn hóa nội dung tình huống để gộp cùng một câu hỏi xuyên suốt nhiều nhân sự/tuần.
 */
export function normalizeScenarioKey(scenario: string): string {
  return String(scenario || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

/**
 * Xác định độ tin cậy của bài khảo sát (KHÔNG trừ điểm Benner trực tiếp).
 */
export function computeSurveyConfidenceLevel(
  completionRatio: number,
  missingDomainsCount: number,
): SurveyConfidenceLevel {
  if (completionRatio < MIN_COMPLETION_RATIO_FOR_TEAM_AVG) {
    return "low";
  }
  if (completionRatio >= HIGH_CONFIDENCE_COMPLETION_RATIO && missingDomainsCount === 0) {
    return "high";
  }
  return "medium";
}

/**
 * [QWEN3] Phân loại đầy đủ toàn bộ câu hỏi bị bỏ qua trong 1 bài khảo sát.
 * - Câu chưa trả lời nằm sau câu trả lời cuối cùng -> `drop_off`
 *   (ngoại trừ nếu người dùng chủ động chọn chip lý do `never_encountered`/`wrong_position`/`unclear_question`).
 * - Câu chưa trả lời nằm xen kẽ trước câu trả lời cuối cùng -> `selective`.
 */
export function classifySurveySkips(
  survey: Pick<CompetencySurvey, "questions" | "primaryPositionName"> | null | undefined,
  responses: CompetencyResponse[],
  skipMetaMap?: Record<number, QuestionSkipMeta> | null,
): SurveySkipProfile {
  const questions = Array.isArray(survey?.questions) ? survey!.questions : [];
  const totalQuestions = questions.length;
  const answeredIndexSet = new Set<number>();
  const answeredDomains = new Set<CompetencyDomainCode>();

  for (const r of responses || []) {
    answeredIndexSet.add(r.questionIndex);
    if (!isStrategicResponse(r) && COMPETENCY_DOMAIN_CODES.includes(r.domainCode)) {
      answeredDomains.add(r.domainCode);
    }
  }

  const orderedQuestions = [...questions].sort((a, b) => a.index - b.index);
  let lastAnsweredPos = -1;
  orderedQuestions.forEach((q, pos) => {
    if (answeredIndexSet.has(q.index)) {
      lastAnsweredPos = pos;
    }
  });

  const reasonCounts = createEmptyReasonCounts();
  const skippedDomainsCount = createEmptyDomainCounts();
  const skippedQuestions: ClassifiedSkippedQuestion[] = [];
  let dropOffCount = 0;
  let selectiveSkipCount = 0;

  orderedQuestions.forEach((q, pos) => {
    if (answeredIndexSet.has(q.index)) return;
    const meta = skipMetaMap?.[q.index];
    const reason: SkipReasonCode | null = meta && isValidSkipReasonCode(meta.reason) ? meta.reason : null;
    if (reason) {
      reasonCounts[reason]++;
    }

    const hasExplicitContentReason =
      reason === "never_encountered" ||
      reason === "wrong_position" ||
      reason === "unclear_question";

    let pattern: SkipPatternKind;
    if (lastAnsweredPos < 0) {
      pattern = hasExplicitContentReason ? "selective" : "drop_off";
    } else if (pos < lastAnsweredPos || hasExplicitContentReason) {
      pattern = "selective";
    } else {
      pattern = "drop_off";
    }

    if (pattern === "selective") {
      selectiveSkipCount++;
    } else {
      dropOffCount++;
    }

    if (COMPETENCY_DOMAIN_CODES.includes(q.domainCode)) {
      skippedDomainsCount[q.domainCode]++;
    }

    skippedQuestions.push({
      questionIndex: q.index,
      domainCode: q.domainCode,
      positionName: q.positionName || survey?.primaryPositionName || "Phòng khám",
      positionScope: q.positionScope,
      scenario: q.scenario,
      pattern,
      reason,
    });
  });

  const answeredCount = orderedQuestions.filter((q) => answeredIndexSet.has(q.index)).length;
  const skippedCount = Math.max(0, totalQuestions - answeredCount);
  const completionRatio = totalQuestions > 0 ? answeredCount / totalQuestions : 0;
  const missingDomains = COMPETENCY_DOMAIN_CODES.filter((code) => !answeredDomains.has(code));
  const confidenceLevel = computeSurveyConfidenceLevel(completionRatio, missingDomains.length);
  const eligibleForTeamAverage =
    totalQuestions > 0 && completionRatio >= MIN_COMPLETION_RATIO_FOR_TEAM_AVG;

  return {
    totalQuestions,
    answeredCount,
    skippedCount,
    completionRatio: Math.round(completionRatio * 1000) / 1000,
    confidenceLevel,
    eligibleForTeamAverage,
    dropOffCount,
    selectiveSkipCount,
    missingDomains,
    skippedQuestions,
    reasonCounts,
    skippedDomainsCount,
  };
}

/**
 * [QWEN3] Kiểm định chất lượng câu hỏi từ tín hiệu bỏ qua xuyên suốt nhiều nhân sự/tuần.
 * - Chỉ tính `encounteredCount` cho những nhân sự đã đọc tới/vượt qua vị trí câu hỏi đó
 *   (hoặc đã chủ động chọn chip lý do trên câu đó), không tính oan người dừng `drop_off` trước đó.
 * - Gắn cờ cảnh báo khi:
 *   (1) encounteredCount >= 3 VÀ selectiveSkipRate >= 30%, HOẶC
 *   (2) (wrong_position + unclear_question) >= 2.
 */
export function aggregateFlaggedSkippedQuestions(params: {
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  skipMetaBySurveyKey?: Record<string, Record<number, QuestionSkipMeta>>;
  excludedScenarioKeys?: Iterable<string>;
  weekKeys?: string[];
}): FlaggedSkippedQuestionAlert[] {
  const { surveys, responses, skipMetaBySurveyKey = {}, excludedScenarioKeys, weekKeys } = params;
  const weekFilter = weekKeys && weekKeys.length > 0 ? new Set(weekKeys) : null;
  const excludedSet = new Set<string>(
    excludedScenarioKeys ? Array.from(excludedScenarioKeys).map((k) => normalizeScenarioKey(k)) : [],
  );

  const responsesBySurveyId = new Map<string, CompetencyResponse[]>();
  for (const r of responses || []) {
    const list = responsesBySurveyId.get(r.surveyId) || [];
    list.push(r);
    responsesBySurveyId.set(r.surveyId, list);
  }

  interface Bucket {
    scenarioKey: string;
    scenario: string;
    domainCode: CompetencyDomainCode;
    positionName: string;
    encounteredStaffKeys: Set<string>;
    selectiveSkipStaffKeys: Set<string>;
    reasonBreakdown: Record<SkipReasonCode, number>;
    sampleSurveyRefs: Array<{
      surveyId: string;
      staffId: string;
      weekKey: string;
      questionIndex: number;
    }>;
  }

  const buckets = new Map<string, Bucket>();

  for (const sv of surveys || []) {
    if (weekFilter && !weekFilter.has(sv.weekKey)) continue;
    const svResps = responsesBySurveyId.get(sv.id) || [];
    const metaKey = `${sv.weekKey}::${sv.staffId}`;
    const metaMap = skipMetaBySurveyKey[metaKey] || {};

    // Bỏ qua các bài chưa mở làm (0 câu trả lời và 0 chip lý do)
    const hasAnyInteraction = svResps.length > 0 || Object.keys(metaMap).length > 0;
    if (!hasAnyInteraction) continue;

    const skipProfile = classifySurveySkips(sv, svResps, metaMap);
    const skippedByIndex = new Map<number, ClassifiedSkippedQuestion>();
    for (const sk of skipProfile.skippedQuestions) {
      skippedByIndex.set(sk.questionIndex, sk);
    }

    for (const q of sv.questions || []) {
      const scenarioKey = normalizeScenarioKey(q.scenario);
      if (!scenarioKey) continue;
      const sk = skippedByIndex.get(q.index);

      // Nếu người dùng dừng sớm (drop_off) trước khi đọc tới câu này -> không tính là đã gặp
      if (sk && sk.pattern === "drop_off") continue;

      let bucket = buckets.get(scenarioKey);
      if (!bucket) {
        bucket = {
          scenarioKey,
          scenario: q.scenario,
          domainCode: q.domainCode,
          positionName: q.positionName || sv.primaryPositionName || "Phòng khám",
          encounteredStaffKeys: new Set<string>(),
          selectiveSkipStaffKeys: new Set<string>(),
          reasonBreakdown: createEmptyReasonCounts(),
          sampleSurveyRefs: [],
        };
        buckets.set(scenarioKey, bucket);
      }

      const instanceKey = `${sv.weekKey}::${sv.staffId}`;
      bucket.encounteredStaffKeys.add(instanceKey);

      if (sk && sk.pattern === "selective") {
        bucket.selectiveSkipStaffKeys.add(instanceKey);
        if (sk.reason) {
          bucket.reasonBreakdown[sk.reason]++;
        }
        if (bucket.sampleSurveyRefs.length < 5) {
          bucket.sampleSurveyRefs.push({
            surveyId: sv.id,
            staffId: sv.staffId,
            weekKey: sv.weekKey,
            questionIndex: q.index,
          });
        }
      }
    }
  }

  const alerts: FlaggedSkippedQuestionAlert[] = [];

  for (const bucket of buckets.values()) {
    const encounteredCount = bucket.encounteredStaffKeys.size;
    const selectiveSkipCount = bucket.selectiveSkipStaffKeys.size;
    const selectiveSkipRate =
      encounteredCount > 0 ? Math.round((selectiveSkipCount / encounteredCount) * 1000) / 1000 : 0;
    const mismatchFeedbackCount =
      bucket.reasonBreakdown.wrong_position + bucket.reasonBreakdown.unclear_question;

    const triggerReasons: string[] = [];
    if (
      encounteredCount >= MIN_ENCOUNTERED_FOR_SKIP_ALERT &&
      selectiveSkipRate >= SELECTIVE_SKIP_RATE_ALERT_THRESHOLD
    ) {
      triggerReasons.push(
        `Tỷ lệ bỏ qua chọn lọc ${Math.round(selectiveSkipRate * 100)}% (${selectiveSkipCount}/${encounteredCount} lượt gặp)`,
      );
    }
    if (mismatchFeedbackCount >= MISMATCH_FEEDBACK_ALERT_THRESHOLD) {
      triggerReasons.push(
        `${mismatchFeedbackCount} phản hồi không đúng vị trí / câu hỏi chưa rõ`,
      );
    }

    if (triggerReasons.length === 0) continue;

    alerts.push({
      scenarioKey: bucket.scenarioKey,
      scenario: bucket.scenario,
      domainCode: bucket.domainCode,
      positionName: bucket.positionName,
      encounteredCount,
      selectiveSkipCount,
      selectiveSkipRate,
      mismatchFeedbackCount,
      reasonBreakdown: bucket.reasonBreakdown,
      triggerReasons,
      sampleSurveyRefs: bucket.sampleSurveyRefs,
      excludedFromBank: excludedSet.has(bucket.scenarioKey),
    });
  }

  return alerts.sort((a, b) => {
    if (b.mismatchFeedbackCount !== a.mismatchFeedbackCount) {
      return b.mismatchFeedbackCount - a.mismatchFeedbackCount;
    }
    if (b.selectiveSkipRate !== a.selectiveSkipRate) {
      return b.selectiveSkipRate - a.selectiveSkipRate;
    }
    return b.selectiveSkipCount - a.selectiveSkipCount;
  });
}

/**
 * [QWEN3] Sinh đoạn thông tin câu hỏi bị bỏ qua cho prompt Hội đồng 6 Chuyên gia
 * kèm rào chắn tuyệt đối chống quy chụp hoặc trừ điểm Benner.
 */
export function buildSkipSummaryForExpertPrompt(skipProfile?: SurveySkipProfile | null): string {
  if (!skipProfile || skipProfile.skippedCount <= 0) return "";

  const lines: string[] = [
    `- Hồ sơ câu hỏi chưa trả lời (độ tin cậy dữ liệu: ${CONFIDENCE_LEVEL_LABELS[skipProfile.confidenceLevel]}, trả lời ${skipProfile.answeredCount}/${skipProfile.totalQuestions} câu):`,
    `  + Bỏ qua đoạn cuối do dừng sớm/bận (drop_off): ${skipProfile.dropOffCount} câu.`,
    `  + Bỏ qua chọn lọc xen kẽ (selective): ${skipProfile.selectiveSkipCount} câu.`,
  ];

  const reasonParts = SKIP_REASON_CODES.filter((code) => skipProfile.reasonCounts[code] > 0).map(
    (code) => `${SKIP_REASON_LABELS[code]}: ${skipProfile.reasonCounts[code]}`,
  );
  if (reasonParts.length > 0) {
    lines.push(`  + Lý do điều dưỡng chia sẻ (tùy chọn): ${reasonParts.join(" | ")}.`);
  }

  const selectiveItems = skipProfile.skippedQuestions
    .filter((q) => q.pattern === "selective")
    .slice(0, 8);
  if (selectiveItems.length > 0) {
    lines.push("  + Chi tiết các tình huống bỏ qua chọn lọc:");
    for (const item of selectiveItems) {
      const domainLabel = COMPETENCY_DOMAINS[item.domainCode]?.shortLabel || item.domainCode;
      const reasonTag = item.reason ? ` [Lý do: ${SKIP_REASON_LABELS[item.reason]}]` : "";
      lines.push(
        `    * (${item.positionName} | ${item.domainCode} - ${domainLabel})${reasonTag}: ${item.scenario.slice(0, 180)}`,
      );
    }
  }

  lines.push(
    "  + RÀO CHẮN CHỐNG QUY CHỤP (BẮT BUỘC): TUYỆT ĐỐI KHÔNG trừ điểm assessedBennerLevel chỉ vì điều dưỡng bỏ qua câu hỏi. Các câu drop_off chỉ ghi nhận là giới hạn độ phủ dữ liệu; các câu selective hoặc có lý do 'Chưa từng gặp' / 'Không đúng vị trí' chỉ dùng để đề xuất cơ hội trải nghiệm thực tế, kiểm chứng thêm hoặc rà soát khớp vị trí ở mục identifiedRisk / nextWeekAction.",
  );

  return lines.join("\n");
}
