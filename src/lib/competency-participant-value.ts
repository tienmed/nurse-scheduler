import { COMPETENCY_DOMAIN_CODES, COMPETENCY_DOMAINS } from "@/lib/competency-framework";
import { redactPositionNamesForNurse } from "@/lib/competency-mentor-guidance";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  WeeklyTeamEvaluationReport,
} from "@/lib/types";

/**
 * [QWEN3] Module Giá trị 2 Chiều & Động lực Đồng hành Cá nhân cho Người làm Khảo sát (/phat-trien).
 * - Trả lời trực diện 4 câu hỏi của cá nhân điều dưỡng:
 *   1. Tuần này làm để làm gì? (WeeklyMissionBrief)
 *   2. Dự án giúp tôi được gì ngay tuần tới? (PracticalTakeawayItem[])
 *   3. Tôi vừa giúp gì cho dự án & tập thể? (ImmediateContributionSummary + CollectiveImpactBridge)
 *   4. Vì sao nên quay lại vào cuối tuần tới? (CompanionJourneySummary + nextWeekInvitation)
 * - Phân hóa ngữ điệu tự động cho 3 nhóm: Nội bộ PK/RHM, Nữ hộ sinh/Sản-Phụ, Điều dưỡng Tổng quát ngoài PK.
 * - Tuyệt đối không lộ điểm số, bậc Benner 1-5, Hội đồng 6 chuyên gia hay 2 mảng định hướng quản lý.
 */

export type ParticipantAudienceTone = "internal" | "san_phu" | "external_general";

export interface WeeklyMissionBrief {
  themeLine: string;
  continuityLine: string;
  takeawayLine: string;
  focusTags: string[];
  totalQuestions: number;
}

export interface PracticalTakeawayItem {
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  tip: string;
  source: "ai" | "instant";
}

export interface ImmediateContributionSummary {
  headline: string;
  items: string[];
}

export interface CollectiveImpactBridge {
  weekKey: string;
  weekLabel: string;
  projectWeekNumber: number;
  participationRate: number;
  participatedCount: number;
  youSaidWeDidItems: string[];
  listeningNote: string;
}

export interface CompanionMilestone {
  targetWeeks: number;
  label: string;
  reached: boolean;
}

export interface CompanionJourneySummary {
  completedWeeksCount: number;
  totalScenariosReflected: number;
  milestones: CompanionMilestone[];
  nextMilestoneLabel: string | null;
  nextWeekInvitation: string;
}

export interface PersonalGapItem {
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  gapSignal: string;
  personalBenefit: string;
  nextWeekAction: string;
}

export interface PersonalStrengthItem {
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  strengthSignal: string;
}

export interface PersonalGapMirrorSummary {
  strengths: PersonalStrengthItem[];
  priorityGaps: PersonalGapItem[];
  priorityGapDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  summaryLine: string;
}

export interface ScenarioReflectionItem {
  questionIndex: number;
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  scenarioSnippet: string;
  yourApproach: string;
  broaderAngle: string;
  whyItHelpsYou: string;
}

export type QualitativeDomainStatus = "steady" | "growing" | "needs_focus" | "missing";
export type QualitativeTrendDirection = "up" | "stable" | "watch" | "baseline";

export interface PersonalProgressWeekDot {
  weekKey: string;
  shortDate: string;
  level: QualitativeDomainStatus;
}

export interface PersonalProgressDomainRow {
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  currentStatus: QualitativeDomainStatus;
  trend: QualitativeTrendDirection;
  trendLabel: string;
  weekDots: PersonalProgressWeekDot[];
}

export interface PersonalProgressTimeline {
  weeksTrackedCount: number;
  firstWeekLabel: string;
  latestWeekLabel: string;
  headlineChange: string;
  mostExpandedDomainLabel: string | null;
  watchDomainLabel: string | null;
  domains: PersonalProgressDomainRow[];
}

export interface ParticipantValuePayload {
  audienceTone: ParticipantAudienceTone;
  weeklyMission: WeeklyMissionBrief | null;
  practicalTakeaways: PracticalTakeawayItem[];
  immediateContribution: ImmediateContributionSummary | null;
  collectiveImpact: CollectiveImpactBridge | null;
  companionJourney: CompanionJourneySummary;
  personalGapMirror?: PersonalGapMirrorSummary | null;
  scenarioReflections?: ScenarioReflectionItem[];
  progressJourney?: PersonalProgressTimeline | null;
}

const FORBIDDEN_NURSE_COPY_REGEX =
  /\b(benner|bậc\s*[1-5]|điểm\s*\d|i-?cvi|chuyên\s*gia\s*#?[1-6]|hội\s*đồng\s*6|đánh\s*giá\s*đa\s*vị\s*trí|chuyên\s*sâu\s*bền\s*vững)\b/i;

export function resolveParticipantAudienceTone(params: {
  isExternal?: boolean;
  primaryPositionName?: string;
  primaryPositionGroup?: string;
}): ParticipantAudienceTone {
  const { isExternal = false, primaryPositionName = "", primaryPositionGroup = "" } = params;
  if (!isExternal) return "internal";
  const normalized = `${primaryPositionGroup} ${primaryPositionName}`.toLowerCase();
  if (
    primaryPositionGroup === "san_phu" ||
    normalized.includes("sản") ||
    normalized.includes("hộ sinh") ||
    normalized.includes("phụ khoa")
  ) {
    return "san_phu";
  }
  return "external_general";
}

export function sanitizeNurseFacingCopy(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (FORBIDDEN_NURSE_COPY_REGEX.test(cleaned)) {
    return "";
  }
  return cleaned;
}

/**
 * Điểm chạm 1 — Trước khi bấm Bắt đầu:
 * Trả lời gọn 3 dòng: Tuần này xoáy vào đâu • Tiếp nối kỳ trước thế nào • Làm xong nhận lại gì ngay.
 */
export function buildWeeklyMissionBrief(params: {
  audienceTone: ParticipantAudienceTone;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  questions: Array<Pick<CompetencyQuestion, "domainCode" | "positionScope" | "positionName">>;
  completedWeeksCount: number;
  prevMissingDomains?: CompetencyDomainCode[];
  cskhFocus?: boolean;
  bhytFocus?: boolean;
}): WeeklyMissionBrief | null {
  const {
    audienceTone,
    primaryPositionName,
    adjacentPositionNames,
    questions,
    completedWeeksCount,
    prevMissingDomains = [],
    cskhFocus = false,
    bhytFocus = false,
  } = params;

  if (!questions || questions.length === 0) return null;

  const primaryCount = questions.filter((q) => q.positionScope === "primary").length;
  const adjacentCount = questions.filter((q) => q.positionScope === "adjacent").length;
  const uniqueAdjPositions = Array.from(
    new Set(
      questions
        .filter((q) => q.positionScope === "adjacent" && q.positionName)
        .map((q) => q.positionName),
    ),
  ).slice(0, 2);

  const adjSummary =
    uniqueAdjPositions.length > 0
      ? uniqueAdjPositions.join(", ")
      : adjacentPositionNames.slice(0, 2).join(", ");

  let themeLine: string;
  if (audienceTone === "san_phu") {
    themeLine = `Bộ ${questions.length} tình huống mới 100% xoay quanh thực hành Sản - Phụ khoa ngoại trú (theo dõi thai kỳ, giao tiếp kín đáo và xử trí an toàn ban đầu), không lặp lại các tuần trước.`;
  } else if (audienceTone === "external_general") {
    themeLine = `Bộ ${questions.length} tình huống đời thực nhẹ nhàng, gần gũi với góc nhìn điều dưỡng tổng quát để bạn khơi lại cảm hứng nghề và phản xạ thực hành — 100% tình huống mới, không lặp lại.`;
  } else {
    const focusExtras: string[] = [];
    if (cskhFocus) focusExtras.push("chăm sóc khách hàng trước & trong khám");
    if (bhytFocus) focusExtras.push("phối hợp xử lý tình huống BHYT");
    const extraSuffix = focusExtras.length > 0 ? `, lồng ghép ${focusExtras.join(" và ")}` : "";
    const scopeDetail =
      adjacentCount > 0
        ? `${primaryCount} tình huống chuyên môn trọng tâm và ${adjacentCount} tình huống phối hợp liên khâu`
        : "các tình huống thực tế sát với nhịp làm việc hằng ngày";
    themeLine = `Tuần này gồm ${questions.length} tình huống hoàn toàn mới (không lặp kỳ trước), xoáy vào ${scopeDetail}${extraSuffix}.`;
  }

  let continuityLine: string;
  if (completedWeeksCount === 0) {
    continuityLine =
      audienceTone === "external_general"
        ? "Đây là kỳ khởi điểm giúp bạn dựng bức tranh góc nhìn nghề nghiệp đầu tiên của riêng mình, hoàn toàn tự do và không áp lực."
        : "Đây là kỳ khởi điểm để dựng bản đồ 6 góc nhìn thực hành đầu tiên của riêng bạn, làm mốc đối chiếu nhẹ nhàng cho các tuần kế tiếp.";
  } else if (prevMissingDomains.length > 0) {
    const missingText = prevMissingDomains
      .slice(0, 2)
      .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
      .join(" và ");
    continuityLine = `Tiếp nối từ kỳ trước: tuần này ưu tiên bổ sung thêm các tình huống ở góc nhìn ${missingText} để bức tranh của bạn tròn đầy hơn.`;
  } else {
    continuityLine =
      audienceTone === "external_general"
        ? `Tiếp nối hành trình ${completedWeeksCount} kỳ đã qua: các tình huống tuần này mở rộng sang những góc nhìn xử lý tinh tế hơn trong giao tiếp và chăm sóc người bệnh.`
        : `Tiếp nối sau ${completedWeeksCount} kỳ đồng hành: tuần này chuyển sang các tình huống thực chiến có chiều sâu hơn để bạn so sánh sự mở rộng góc nhìn qua từng tuần.`;
  }

  const takeawayLine =
    audienceTone === "external_general"
      ? "Hoàn tất xong bạn nhận ngay bản soi gương điểm vững – điểm nên bồi đắp, 2–3 mẹo thực hành ngắn gọn dễ áp dụng trong đời sống & nghề nghiệp."
      : audienceTone === "san_phu"
        ? "Hoàn tất xong bạn nhận ngay bản soi gương điểm vững – điểm nên bồi đắp, 2–3 mẹo xử lý Sản - Phụ khoa áp dụng tuần tới và đường tiến bộ qua các tuần."
        : "Hoàn tất xong bạn nhận ngay bản soi gương điểm vững – điểm cần bồi đắp, 2–3 mẹo xử lý đời thực cho ca trực tuần sau và nhìn rõ tiến bộ qua từng tuần.";

  const focusTags: string[] = [];
  if (audienceTone === "internal") {
    focusTags.push("Năng lực thực hành");
    if (cskhFocus) focusTags.push("CSKH trước & trong khám");
    if (bhytFocus) focusTags.push("Thực hành BHYT");
    else if (adjacentCount > 0) focusTags.push("Phối hợp liên khâu");
  } else if (audienceTone === "san_phu") {
    focusTags.push("Thực hành Sản - Phụ khoa");
  } else {
    focusTags.push("Nuôi dưỡng nghề Điều dưỡng");
  }

  return {
    themeLine,
    continuityLine,
    takeawayLine,
    focusTags: focusTags.slice(0, 3),
    totalQuestions: questions.length,
  };
}

/**
 * Kho mẹo thực hành đời thực (Tầng 1 tức thời — 0đ, < 5ms) phân hóa theo 3 nhóm đối tượng & 6 miền năng lực.
 * Không nêu tên lý thuyết khô khan, không chấm điểm hay nhắc bậc Benner.
 */
function buildInstantTipForDomain(params: {
  domain: CompetencyDomainCode;
  audienceTone: ParticipantAudienceTone;
  primaryPositionName: string;
  adjacentPositionName?: string;
}): string {
  const { domain, audienceTone, primaryPositionName, adjacentPositionName } = params;
  const adj = adjacentPositionName || "khu vực lân cận";

  if (audienceTone === "san_phu") {
    switch (domain) {
      case "C1":
        return "Khi tiếp xúc thai phụ hoặc người bệnh phụ khoa đang lo lắng, hãy dành 10 giây lắng nghe trọn câu hỏi và chọn không gian kín đáo trước khi giải thích các bước chuẩn bị.";
      case "C2":
        return "Khi bàn giao ca theo dõi thai phụ giữa các khung giờ, nhắc nhanh 2 điểm chính: dấu hiệu cần để ý tiếp và điều người bệnh đang băn khoăn nhất để đồng nghiệp nối nhịp mượt mà.";
      case "C3":
        return "Khi phát hiện dấu hiệu bất thường trong theo dõi thai kỳ hoặc kết quả cận lâm sàng, báo bác sĩ ngay theo trình tự ngắn gọn: triệu chứng hiện tại → mốc tuổi thai/tiền sử → đề xuất hỗ trợ.";
      case "P1":
        return "Trước mỗi thủ thuật hoặc bước thăm khám sản phụ khoa, rà lại nhanh 3 mốc: tuổi thai/chu kỳ kinh, tiền sử dị ứng và các bước người bệnh cần chuẩn bị để tránh phải chờ làm lại.";
      case "P2":
        return "Khi hướng dẫn người bệnh di chuyển sang siêu âm hoặc xét nghiệm thai kỳ, nói rõ trước họ cần làm gì (nhịn ăn, nhịn tiểu hay mang phiếu nào) để giảm tối đa sự bối rối.";
      case "P3":
        return "Giữ thói quen kiểm tra sẵn vật tư xử trí phản vệ và nguyên tắc vô khuẩn dụng cụ khám phụ khoa ngay đầu buổi để luôn chủ động khi có tình huống bất ngờ.";
    }
  }

  if (audienceTone === "external_general") {
    switch (domain) {
      case "C1":
        return "Trong các tình huống người nghe đang căng thẳng, một câu ghi nhận cảm xúc ngắn trước khi giải thích phương án thường giúp cuộc trò chuyện dịu xuống rất nhanh.";
      case "C2":
        return "Khi phối hợp nhiều người cùng lúc, chốt rõ một câu ngắn ai phụ trách bước nào và khi nào phản hồi lại giúp cả nhóm đỡ chồng chéo và nhẹ áp lực hơn.";
      case "C3":
        return "Khi cần xin ý kiến người phụ trách về một tình huống khó, hãy mang theo 1 phương án gợi ý kèm bối cảnh tóm tắt để quyết định được đưa ra nhanh và sát thực tế hơn.";
      case "P1":
        return "Duy trì thói quen rà lại 2–3 dấu hiệu cảnh báo sớm quen thuộc trong chăm sóc sức khỏe giúp phản xạ nghề điều dưỡng của bạn luôn tươi mới và tự tin.";
      case "P2":
        return "Quan sát cách kết nối giữa các khâu tiếp đón, theo dõi và hướng dẫn sau khám giúp bạn nhìn rộng hơn toàn bộ hành trình trải nghiệm của người bệnh.";
      case "P3":
        return "Giữ nguyên tắc an toàn và kiểm tra chéo thông tin người bệnh trước mọi thao tác chăm sóc luôn là điểm tựa vững chắc nhất của người làm nghề y.";
    }
  }

  // Nhóm Nội bộ phòng khám & RHM (không nêu tên vị trí việc làm cụ thể)
  switch (domain) {
    case "C1":
      return "Khi người bệnh chờ lâu hoặc bức xúc, chủ động cập nhật ngắn tiến độ thực tế và bước tiếp theo (thay vì chờ họ hỏi lại) giúp hạ nhiệt rất nhanh.";
    case "C2":
      return "Khi khung giờ cao điểm bắt đầu dồn khách giữa các khu vực, chủ động nhắn/gọi nội bộ sớm 5–10 phút để chia tải giúp đồng nghiệp hai bên đỡ bị động.";
    case "C3":
      return "Khi gặp ca phát sinh cần trao đổi với bác sĩ hoặc bộ phận điều phối, gom gọn trong 2 câu: tình huống đang vướng + hướng xử lý bạn đề xuất để chốt nhanh mà không làm gián đoạn luồng khám.";
    case "P1":
      return "Trong ca làm việc hằng ngày, rà nhanh 3 điểm dễ sót trước khi chuyển bước (đúng người bệnh, đúng chỉ định/giấy tờ và dặn dò rõ sau bước này) giúp giảm hẳn việc phải quay lại xử lý.";
    case "P2":
      return "Khi điều phối người bệnh sang khu vực lân cận hoặc cận lâm sàng, dặn thêm 1 câu rõ họ cần mang gì và chờ ở đâu để người bệnh yên tâm và đồng nghiệp bên kia tiếp nhận trơn tru.";
    case "P3":
      return "Khi thấy một điểm nhỏ dễ gây nhầm lẫn lặp lại trong ca trực, ghi chú lại ngay cuối buổi hoặc gửi góp ý ẩn danh để tập thể cùng tháo gỡ tận gốc.";
  }
}

/**
 * Điểm chạm 2A — Lai 2 tầng (Tầng 1 tức thời + Tầng 2 AI nội viện nếu có):
 * Luôn trả về 2–3 gợi ý thực hành đời thực mang về áp dụng ngay tuần tới.
 */
export function buildPracticalTakeaways(params: {
  audienceTone: ParticipantAudienceTone;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  coveredDomains: CompetencyDomainCode[];
  responses?: Array<Pick<CompetencyResponse, "domainCode">>;
  aiTakeaways?: string[] | null;
}): PracticalTakeawayItem[] {
  const {
    audienceTone,
    primaryPositionName,
    adjacentPositionNames,
    currentRadar,
    prevRadar,
    coveredDomains,
    responses = [],
    aiTakeaways = null,
  } = params;

  const activePool =
    coveredDomains.length > 0 ? coveredDomains : [...COMPETENCY_DOMAIN_CODES];

  // Chọn 3 miền ưu tiên mang lại giá trị thực hành cao nhất:
  // (1) Miền có số câu vừa làm nhiều nhất / nổi bật, (2) Miền cần mở rộng thêm trong tuần tới, (3) Miền tiến bộ hoặc phối hợp
  const countByDomain = new Map<CompetencyDomainCode, number>();
  for (const r of responses) {
    countByDomain.set(r.domainCode, (countByDomain.get(r.domainCode) || 0) + 1);
  }

  const orderedFocus = [...activePool].sort((a, b) => currentRadar[a] - currentRadar[b]);
  const orderedStrong = [...activePool].sort((a, b) => currentRadar[b] - currentRadar[a]);
  const orderedMostAnswered = [...activePool].sort(
    (a, b) => (countByDomain.get(b) || 0) - (countByDomain.get(a) || 0),
  );

  let mostImproved: CompetencyDomainCode | null = null;
  if (prevRadar) {
    const diffs = activePool
      .map((d) => ({ code: d, diff: currentRadar[d] - prevRadar[d] }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
    }
  }

  const pickedDomains: CompetencyDomainCode[] = [];
  const pushUnique = (d: CompetencyDomainCode | null | undefined) => {
    if (!d || pickedDomains.includes(d)) return;
    pickedDomains.push(d);
  };

  pushUnique(orderedFocus[0]);
  pushUnique(orderedMostAnswered[0]);
  pushUnique(mostImproved || orderedStrong[0]);
  for (const d of orderedFocus) {
    if (pickedDomains.length >= 3) break;
    pushUnique(d);
  }

  const targetDomains = pickedDomains.slice(0, activePool.length === 1 ? 2 : 3);

  // Tầng 2: Nếu AI nội viện đã trả về danh sách takeaways sạch (không lộ điểm/Benner/tên vị trí), ưu tiên ghép vào
  const positionsToRedact = [primaryPositionName, ...adjacentPositionNames];
  const sanitizedAi = Array.isArray(aiTakeaways)
    ? aiTakeaways
        .map((t) =>
          typeof t === "string"
            ? redactPositionNamesForNurse(sanitizeNurseFacingCopy(t), positionsToRedact)
            : "",
        )
        .filter((t) => t.length >= 24 && t.length <= 260)
        .slice(0, 3)
    : [];

  if (sanitizedAi.length >= 2) {
    return sanitizedAi.map((tip, idx) => {
      const domainCode = targetDomains[idx] || targetDomains[0] || "P1";
      return {
        domainCode,
        domainLabel: COMPETENCY_DOMAINS[domainCode].shortLabel,
        tip,
        source: "ai" as const,
      };
    });
  }

  // Tầng 1: Tức thời (< 5ms), luôn có ít nhất 2 mẹo thực chiến
  return targetDomains.slice(0, 3).map((domainCode) => ({
    domainCode,
    domainLabel: COMPETENCY_DOMAINS[domainCode].shortLabel,
    tip: buildInstantTipForDomain({
      domain: domainCode,
      audienceTone,
      primaryPositionName,
      adjacentPositionName: adjacentPositionNames[0],
    }),
    source: "instant" as const,
  }));
}

/**
 * Điểm chạm 2B — Đóng góp tức thì ngay sau khi nộp bài:
 * Giúp người làm thấy rõ mình vừa đóng góp cụ thể điều gì cho dự án & tập thể.
 */
export function buildImmediateContributionSummary(params: {
  audienceTone: ParticipantAudienceTone;
  answeredCount: number;
  totalQuestions: number;
  primaryPositionName: string;
  skipReasonsCount?: number;
  hasAnonymousFeedback?: boolean;
  isTrialMode?: boolean;
}): ImmediateContributionSummary | null {
  const {
    audienceTone,
    answeredCount,
    totalQuestions,
    primaryPositionName,
    skipReasonsCount = 0,
    hasAnonymousFeedback = false,
    isTrialMode = false,
  } = params;

  if (answeredCount <= 0) return null;

  if (isTrialMode) {
    return {
      headline: "Bạn vừa hoàn tất phiên trải nghiệm an toàn",
      items: [
        `Bạn đã thử đi qua ${answeredCount}/${totalQuestions} tình huống thực tế mà chưa ghi dữ liệu vào hệ thống.`,
        "Khi bạn chọn đồng ý đồng hành, các góc nhìn của bạn sẽ góp phần định hình chủ đề hỗ trợ chung (luôn ẩn danh 100%).",
      ],
    };
  }

  const items: string[] = [];

  if (audienceTone === "internal") {
    items.push(
      `Bạn đã hoàn tất ${answeredCount} góc nhìn thực tế — bản soi gương điểm vững, điểm nên bồi đắp và mẹo áp dụng tuần tới của riêng bạn đã được cập nhật ngay bên dưới.`,
    );
  } else if (audienceTone === "san_phu") {
    items.push(
      `Bạn đã ghi lại ${answeredCount} góc nhìn thực hành Sản - Phụ khoa — bản soi gương cá nhân và gợi ý xử lý tuần tới đã sẵn sàng bên dưới.`,
    );
  } else {
    items.push(
      `Bạn đã hoàn tất ${answeredCount} góc nhìn thực tế — bản soi gương nghề nghiệp và mẹo thực hành gần gũi của riêng bạn đã được cập nhật bên dưới.`,
    );
  }

  if (skipReasonsCount > 0) {
    items.push(
      `Đã ghi nhận ${skipReasonsCount} phản hồi nhanh về ngữ cảnh câu hỏi để các tình huống tuần tới sát hơn với thực tế công việc của bạn.`,
    );
  }

  if (hasAnonymousFeedback) {
    items.push(
      "Góp ý ẩn danh của bạn đã được chuyển vào Hộp thư lắng nghe (không lưu tên) để tổng hợp vào kế hoạch hỗ trợ chung sáng Thứ Hai.",
    );
  } else {
    items.push(
      audienceTone === "internal"
        ? "Các trải nghiệm ẩn danh của tập thể cũng được tổng hợp vào sáng Thứ Hai để ưu tiên tháo gỡ những vướng mắc hay gặp tại nơi làm việc."
        : "Bạn có thể xem lại bản đồ tiến bộ và góc nhìn mở rộng của chính mình bất cứ lúc nào trong tuần.",
    );
  }

  return {
    headline: "Góc nhìn tuần này của bạn đã được lưu riêng",
    items: items.slice(0, 3),
  };
}

/**
 * Điểm chạm 3A — Cầu nối Tác động Thực tế từ kỳ trước (lấy tự động từ Báo cáo Tập thể Thứ Hai):
 * Hiển thị ngay trên tab "Khảo sát của tôi" để người làm thấy tiếng nói kỳ trước đã tạo ra điều gì.
 */
export function buildCollectiveImpactBridge(
  latestTeamReport: WeeklyTeamEvaluationReport | null | undefined,
): CollectiveImpactBridge | null {
  if (!latestTeamReport) return null;

  const rawItems = [
    ...(latestTeamReport.upcomingSupportFocus || []).slice(0, 2),
    ...(latestTeamReport.projectValueHighlights || []).slice(0, 1),
  ]
    .map((s) => sanitizeNurseFacingCopy(s))
    .filter(Boolean);

  const uniqueItems = Array.from(new Set(rawItems)).slice(0, 2);
  const listeningNote = sanitizeNurseFacingCopy(latestTeamReport.anonymousListeningNote || "");

  if (uniqueItems.length === 0 && !listeningNote) return null;

  return {
    weekKey: latestTeamReport.weekKey,
    weekLabel: latestTeamReport.weekLabel,
    projectWeekNumber: latestTeamReport.projectWeekNumber,
    participationRate: latestTeamReport.participationHeadline?.participationRate ?? 0,
    participatedCount: latestTeamReport.participationHeadline?.participatedCount ?? 0,
    youSaidWeDidItems: uniqueItems,
    listeningNote,
  };
}

/**
 * Điểm chạm 3B — Hành trình đồng hành nhẹ nhàng (mốc tự nhiên 1 / 4 / 8 / 12 kỳ, không phạt khi lỡ tuần)
 * + 1 dòng "Hẹn gặp bạn cuối tuần tới" cá nhân hóa rõ ràng.
 */
export function buildCompanionJourneySummary(params: {
  audienceTone: ParticipantAudienceTone;
  completedWeeksCount: number;
  totalScenariosReflected: number;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  missingDomains?: CompetencyDomainCode[];
  weakDomains?: CompetencyDomainCode[];
}): CompanionJourneySummary {
  const {
    audienceTone,
    completedWeeksCount,
    totalScenariosReflected,
    primaryPositionName,
    adjacentPositionNames,
    missingDomains = [],
    weakDomains = [],
  } = params;

  const milestoneSpecs = [
    { targetWeeks: 1, label: "Khởi động (1 kỳ)" },
    { targetWeeks: 4, label: "Bền nhịp 1 tháng (4 kỳ)" },
    { targetWeeks: 8, label: "Vững vàng 2 tháng (8 kỳ)" },
    { targetWeeks: 12, label: "Đồng hành 1 quý (12 kỳ)" },
  ];

  const milestones: CompanionMilestone[] = milestoneSpecs.map((m) => ({
    ...m,
    reached: completedWeeksCount >= m.targetWeeks,
  }));

  const nextMilestone = milestones.find((m) => !m.reached) || null;
  const nextMilestoneLabel = nextMilestone
    ? `Còn ${nextMilestone.targetWeeks - completedWeeksCount} kỳ nữa tới dấu mốc ${nextMilestone.label} — đi theo nhịp riêng của bạn, không áp lực nếu có tuần bận.`
    : "Bạn đã chạm trọn bộ dấu mốc đồng hành 1 quý — cảm ơn sự bền bỉ truyền cảm hứng của bạn!";

  let nextWeekInvitation: string;
  if (missingDomains.length > 0) {
    const missingLabel = COMPETENCY_DOMAINS[missingDomains[0]].shortLabel.toLowerCase();
    nextWeekInvitation = `Hẹn gặp bạn cuối tuần tới: hệ thống sẽ ưu tiên tình huống mới ở mảng ${missingLabel} để bức tranh 6 góc nhìn của bạn tròn đầy hơn.`;
  } else if (audienceTone === "san_phu") {
    nextWeekInvitation =
      "Hẹn gặp bạn cuối tuần tới: bộ tình huống Sản - Phụ khoa mới sẽ nối tiếp với các ca thực hành tinh tế hơn trong quản lý thai kỳ và giao tiếp người bệnh.";
  } else if (audienceTone === "external_general") {
    nextWeekInvitation =
      "Hẹn gặp bạn cuối tuần tới: sẽ có thêm bộ tình huống đời thực mới nhẹ nhàng để bạn tiếp tục nuôi dưỡng phản xạ nghề và nhận thêm mẹo thực hành mới.";
  } else {
    const nextDomain = weakDomains[0]
      ? COMPETENCY_DOMAINS[weakDomains[0]].shortLabel.toLowerCase()
      : "phối hợp liên phòng";
    nextWeekInvitation = `Hẹn gặp bạn cuối tuần tới: bộ tình huống mới sẽ mở rộng thêm góc nhìn ${nextDomain} cùng 2–3 mẹo thực chiến mới cho tuần làm việc kế tiếp.`;
  }

  return {
    completedWeeksCount,
    totalScenariosReflected,
    milestones,
    nextMilestoneLabel,
    nextWeekInvitation,
  };
}

interface DomainGapCopy {
  strengthSignal: string;
  gapSignal: string;
  personalBenefit: string;
  nextWeekAction: string;
  reflectionBenefit: string;
}

function getDomainGapCopy(
  domain: CompetencyDomainCode,
  audienceTone: ParticipantAudienceTone,
): DomainGapCopy {
  if (audienceTone === "san_phu") {
    switch (domain) {
      case "C1":
        return {
          strengthSignal: "Giữ được sự tế nhị, lắng nghe và tạo cảm giác an tâm cho thai phụ/người bệnh phụ khoa.",
          gapSignal: "Các tình huống thai phụ lo âu, chờ lâu hoặc ngại chia sẻ thông tin nhạy cảm còn xử lý theo hướng trấn an nhanh.",
          personalBenefit: "Giúp thai phụ hợp tác hơn, giảm hẳn căng thẳng và tránh phải giải thích lặp lại nhiều lần.",
          nextWeekAction: "Chủ động dành 10 giây lắng nghe trọn băn khoăn trong không gian kín đáo trước khi hướng dẫn bước tiếp theo.",
          reflectionBenefit: "Cách tiếp cận chủ động này giúp người bệnh yên tâm ngay từ đầu và bạn đỡ áp lực khi họ hợp tác tốt hơn.",
        };
      case "C2":
        return {
          strengthSignal: "Phối hợp nhịp nhàng với đồng nghiệp trong theo dõi và bàn giao chăm sóc.",
          gapSignal: "Ở các ca chuyển giao giữa các khung giờ hoặc lúc đông thai phụ, thông tin dặn dò đồng nghiệp còn có thể gọn và chủ động hơn.",
          personalBenefit: "Giảm sót việc khi đổi ca và đỡ bị gọi hỏi lại giữa lúc đang bận tay.",
          nextWeekAction: "Khi bàn giao ca theo dõi, chốt nhanh 2 ý: dấu hiệu cần để ý tiếp và điều người bệnh đang lo nhất.",
          reflectionBenefit: "Chốt thông tin sớm với đồng nghiệp giúp hai bên nối nhịp mượt, không ai bị động khi ca trở nặng.",
        };
      case "C3":
        return {
          strengthSignal: "Trao đổi rõ ràng, kịp thời với bác sĩ khi có dấu hiệu bất thường.",
          gapSignal: "Khi báo cáo dấu hiệu bất thường thai kỳ hoặc xin ý kiến bác sĩ, cách gom thông tin theo trình tự ưu tiên vẫn còn khoảng trống để sắc nét hơn.",
          personalBenefit: "Bác sĩ nắm bắt ngay vấn đề trong 15 giây, quyết định nhanh hơn và bảo vệ an toàn cho cả thai phụ lẫn bản thân bạn.",
          nextWeekAction: "Báo bác sĩ theo 3 ý gọn: dấu hiệu hiện tại → tuổi thai/tiền sử chính → hỗ trợ bạn đang chuẩn bị sẵn.",
          reflectionBenefit: "Báo cáo gọn đúng trọng tâm giúp bác sĩ xử trí ngay mà không phải hỏi vặn lại nhiều lần.",
        };
      case "P1":
        return {
          strengthSignal: "Nắm chắc quy trình chăm sóc, theo dõi thai kỳ và chuẩn bị thăm khám sản phụ khoa.",
          gapSignal: "Một số tình huống biến thể ngoài thường quy (chuẩn bị xét nghiệm đặc thù, dấu hiệu cảnh báo sớm) còn có thể kiểm tra chéo kỹ hơn.",
          personalBenefit: "Giảm rủi ro sai sót chuyên môn và tự tin xử lý ngay cả khi gặp ca khó hoặc lịch khám dày.",
          nextWeekAction: "Rà nhanh 3 mốc quen thuộc (tuổi thai/chu kỳ, dị ứng, bước chuẩn bị) trước mỗi lượt thăm khám hoặc thủ thuật.",
          reflectionBenefit: "Chủ động rà soát sớm giúp tránh phải gọi người bệnh quay lại làm lại bước chuẩn bị.",
        };
      case "P2":
        return {
          strengthSignal: "Kết nối tốt giữa khâu theo dõi ban đầu với cận lâm sàng (siêu âm, xét nghiệm).",
          gapSignal: "Khâu hướng dẫn người bệnh chuyển sang siêu âm hoặc xét nghiệm thai kỳ đôi lúc còn thiếu dặn dò cụ thể bước chuẩn bị.",
          personalBenefit: "Người bệnh đi đúng luồng ngay lần đầu, giảm cảnh quay lại hỏi và giảm ách tắc khu chờ.",
          nextWeekAction: "Nói rõ trước 1 câu người bệnh cần nhịn ăn, nhịn tiểu hay mang theo phiếu nào trước khi di chuyển.",
          reflectionBenefit: "Dặn trước 1 câu ngắn giúp người bệnh đỡ bối rối và tiết kiệm thời gian xử lý cho chính bạn.",
        };
      case "P3":
        return {
          strengthSignal: "Giữ tốt nguyên tắc vô khuẩn, an toàn người bệnh và chủ động phòng ngừa rủi ro.",
          gapSignal: "Tư duy dự phòng sự cố (dụng cụ, phản vệ, bảo mật thông tin) ở các ca phát sinh đột xuất còn có thể chủ động thêm một bước.",
          personalBenefit: "Luôn vững tâm trong ca làm việc và tự bảo vệ an toàn nghề nghiệp trước các tình huống bất ngờ.",
          nextWeekAction: "Đầu buổi dành 1 phút rà sẵn vật tư cấp cứu cơ bản và quy trình vô khuẩn dụng cụ khám.",
          reflectionBenefit: "Chủ động phòng ngừa từ sớm giúp bạn luôn bình tĩnh, không bị lúng túng nếu phát sinh sự cố.",
        };
    }
  }

  if (audienceTone === "external_general") {
    switch (domain) {
      case "C1":
        return {
          strengthSignal: "Giao tiếp ấm áp, biết lắng nghe và tạo thiện cảm với người bệnh/người nhà.",
          gapSignal: "Trong các tình huống người nghe đang căng thẳng hoặc hiểu nhầm, bước ghi nhận cảm xúc trước khi giải thích còn có thể rõ nét hơn.",
          personalBenefit: "Giúp cuộc trò chuyện dịu xuống nhanh, tiết kiệm sức lực và giữ được năng lượng tích cực cho bản thân.",
          nextWeekAction: "Thử mở đầu bằng 1 câu ghi nhận ngắn nỗi lo của người nghe trước khi đưa ra hướng dẫn.",
          reflectionBenefit: "Lắng nghe và ghi nhận trước giúp người đối diện mở lòng, lời giải thích sau đó dễ được tiếp nhận hơn nhiều.",
        };
      case "C2":
        return {
          strengthSignal: "Biết sẻ chia và phối hợp ăn ý cùng đồng nghiệp xung quanh.",
          gapSignal: "Khi nhiều việc dồn cùng lúc, việc chủ động phân rõ đầu việc và thời điểm phản hồi với người phối hợp còn hơi bị động.",
          personalBenefit: "Đỡ chồng chéo việc, nhẹ áp lực và giữ mối quan hệ đồng nghiệp thoải mái hơn.",
          nextWeekAction: "Chốt ngắn gọn 1 câu ai làm bước nào và lúc nào báo lại khi cùng xử lý một việc gấp.",
          reflectionBenefit: "Chủ động phân vai rõ ngay từ đầu giúp cả hai đỡ mệt và tránh sót việc về sau.",
        };
      case "C3":
        return {
          strengthSignal: "Trao đổi thẳng thắn và có trách nhiệm với người phụ trách chuyên môn.",
          gapSignal: "Khi cần xin ý kiến xử lý tình huống khó, việc chuẩn bị sẵn 1 phương án đề xuất kèm bối cảnh ngắn còn có thể nâng thêm.",
          personalBenefit: "Giúp bạn thể hiện sự chủ động nghề nghiệp và nhận được quyết định hỗ trợ nhanh hơn.",
          nextWeekAction: "Trước khi báo một vấn đề khó, tóm gọn bối cảnh trong 2 câu kèm 1 phương án bạn thấy hợp lý nhất.",
          reflectionBenefit: "Đưa kèm đề xuất ngắn gọn giúp cấp trên/bác sĩ chốt hướng xử lý nhanh và tin tưởng bạn hơn.",
        };
      case "P1":
        return {
          strengthSignal: "Giữ được phản xạ nghề nghiệp và tư duy chăm sóc bài bản của người điều dưỡng.",
          gapSignal: "Một số phản xạ nhận diện dấu hiệu cảnh báo sớm hoặc sắp xếp thứ tự ưu tiên chăm sóc còn cần hâm nóng thêm.",
          personalBenefit: "Giữ tay nghề tươi mới, tự tin hơn với năng lực chuyên môn dù hiện tại không trực tiếp đứng buồng bệnh.",
          nextWeekAction: "Mỗi tuần ôn lại nhanh 2–3 dấu hiệu cảnh báo quan trọng gần gũi với đời sống chăm sóc sức khỏe.",
          reflectionBenefit: "Nhìn rộng thêm một bước giúp phản xạ nghề điều dưỡng của bạn ngày càng sắc bén và tự tin.",
        };
      case "P2":
        return {
          strengthSignal: "Có cái nhìn bao quát về sự kết nối giữa các khâu chăm sóc người bệnh.",
          gapSignal: "Góc nhìn điều phối liền mạch giữa khâu tiếp đón, theo dõi và dặn dò sau chăm sóc còn có thể mở rộng thêm.",
          personalBenefit: "Hiểu trọn hành trình người bệnh giúp bạn linh hoạt hơn nếu có cơ hội quay lại hoặc mở rộng công việc lâm sàng.",
          nextWeekAction: "Khi gặp tình huống chăm sóc, thử đặt mình vào góc nhìn người bệnh ở bước trước và bước sau đó.",
          reflectionBenefit: "Nhìn thấy điểm nối giữa các khâu giúp cách xử lý của bạn trọn vẹn và thuyết phục hơn.",
        };
      case "P3":
        return {
          strengthSignal: "Đề cao an toàn và sự cẩn trọng trong mọi bước liên quan đến sức khỏe.",
          gapSignal: "Thói quen rà soát chéo thông tin và rút kinh nghiệm hệ thống từ các tình huống nhỏ còn có thể làm rõ hơn.",
          personalBenefit: "Xây dựng thói quen làm việc an toàn, vững chắc — giá trị cốt lõi dùng được ở bất kỳ môi trường nào.",
          nextWeekAction: "Giữ thói quen kiểm tra chéo lại thông tin quan trọng 1 lần nữa trước khi chốt bất kỳ hướng dẫn nào.",
          reflectionBenefit: "Một bước kiểm tra dự phòng nhỏ giúp ngăn rủi ro lớn và mang lại sự yên tâm cho chính bạn.",
        };
    }
  }

  // Nhóm Nội bộ phòng khám & RHM
  switch (domain) {
    case "C1":
      return {
        strengthSignal: "Khéo léo, bình tĩnh khi đón tiếp và giải thích để người bệnh yên tâm.",
        gapSignal: "Ở các tình huống người bệnh chờ lâu, bức xúc hoặc hiểu nhầm quy trình, phản ứng còn thiên về giải thích sau khi họ đã hỏi gắt.",
        personalBenefit: "Giúp hạ nhiệt người bệnh sớm, giảm hẳn căng thẳng cảm xúc cho chính bạn trong giờ cao điểm.",
        nextWeekAction: "Khi thấy khu chờ bắt đầu dồn khách, chủ động cập nhật ngắn tiến độ trước khi người bệnh phải lên hỏi.",
        reflectionBenefit: "Chủ động mở lời sớm giúp người bệnh thấy được tôn trọng, nhờ đó giảm hẳn tranh cãi mệt mỏi cho bạn.",
      };
    case "C2":
      return {
        strengthSignal: "Chủ động hỗ trợ và giữ nhịp phối hợp tốt với đồng nghiệp trong ca.",
        gapSignal: "Khi dồn ca hoặc chuyển giao giữa ca sáng – ca chiều, việc báo sớm và thống nhất ngắn gọn với đồng nghiệp còn đôi chỗ bị động.",
        personalBenefit: "Chia tải kịp thời giúp cả bạn và đồng nghiệp đỡ đuối sức cuối buổi và không bị sót việc khi đổi ca.",
        nextWeekAction: "Gọi hoặc nhắn nội bộ sớm 5–10 phút ngay khi thấy lượng khách bắt đầu dồn để cùng điều tiết.",
        reflectionBenefit: "Chủ động báo sớm giúp đồng nghiệp kịp xoay xở hỗ trợ, tránh cảnh đến lúc quá tải mới chạy xử lý.",
      };
    case "C3":
      return {
        strengthSignal: "Trao đổi mạch lạc, đúng trọng tâm với bác sĩ và bộ phận điều phối.",
        gapSignal: "Khi gặp ca phát sinh cần báo bác sĩ hoặc xin hỗ trợ từ bộ phận quản lý, cách tóm gọn vấn đề kèm đề xuất phương án còn có thể sắc nét hơn.",
        personalBenefit: "Chốt hướng xử lý nhanh trong vài giây, không làm gián đoạn luồng khám và giảm áp lực đứng giữa.",
        nextWeekAction: "Khi cần gọi bác sĩ/điều phối, gom gọn trong 2 câu: việc đang vướng + hướng xử lý bạn đề xuất.",
        reflectionBenefit: "Trình bày gọn kèm đề xuất giúp bác sĩ chốt ngay phương án, bạn không phải chờ đợi hay hỏi đi hỏi lại.",
      };
    case "P1":
      return {
        strengthSignal: "Vững tay nghề, xử lý chủ động các đầu việc chuyên môn trọng tâm hằng ngày.",
        gapSignal: "Một số tình huống phát sinh ngoài thường quy (lệch chỉ định, rà soát hồ sơ/giấy tờ, dặn dò sau khám) còn có thể kiểm tra chéo kỹ hơn.",
        personalBenefit: "Giảm hẳn cảnh phải làm lại, tránh sai sót hồ sơ và giúp bạn hoàn thành ca trực nhẹ nhàng, chắc tay hơn.",
        nextWeekAction: "Giữ nhịp rà nhanh 3 điểm trước khi chuyển bước: đúng người bệnh, đúng chỉ định/giấy tờ và dặn dò rõ bước kế tiếp.",
        reflectionBenefit: "Kiểm tra chắc ngay từ đầu giúp bạn tránh phát sinh rắc rối quay ngược lại cuối buổi.",
      };
    case "P2":
      return {
        strengthSignal: "Nắm rõ cách kết nối liên khâu giúp người bệnh di chuyển thuận lợi giữa các khu vực.",
        gapSignal: "Khâu dặn dò người bệnh khi chuyển sang khu cận lâm sàng hoặc khu vực lân cận đôi lúc còn ngắn, dễ khiến khách lúng túng quay lại hỏi.",
        personalBenefit: "Người bệnh đi đúng hướng ngay lần đầu, bạn đỡ bị ngắt quãng giữa chừng để chỉ dẫn lại.",
        nextWeekAction: "Trước khi mời người bệnh sang khu tiếp theo, dặn thêm 1 câu rõ họ cần mang gì và chờ ở đâu.",
        reflectionBenefit: "Dặn rõ 1 câu trước khi chuyển bước giúp cả người bệnh lẫn đồng nghiệp khu bên kia đều nhẹ việc.",
      };
    case "P3":
      return {
        strengthSignal: "Nhạy bén với an toàn người bệnh, kiểm soát nhiễm khuẩn và phòng ngừa sự cố.",
        gapSignal: "Ở các tình huống tiềm ẩn rủi ro lặp lại (trục trặc thiết bị, nguy cơ nhầm lẫn, an toàn thủ thuật), bước báo sớm để xử lý tận gốc còn có thể chủ động hơn.",
        personalBenefit: "Bảo vệ an toàn cho người bệnh và bảo vệ chính bạn trước những rủi ro nghề nghiệp không đáng có.",
        nextWeekAction: "Khi thấy 1 điểm dễ gây nhầm lẫn lặp lại trong ca, ghi nhận ngay hoặc phản hồi sớm để tháo gỡ dứt điểm.",
        reflectionBenefit: "Chủ động chặn rủi ro từ sớm giúp bạn luôn an tâm trong ca làm việc và không phải lo xử lý hậu quả.",
      };
  }
}

/**
 * [QWEN3] Bản đồ "Soi gương nghề nghiệp" cho cá nhân:
 * Chỉ rõ 1–2 điểm vững vàng và 1–2 khoảng trống (gap) nên bồi đắp ưu tiên kèm lợi ích trực tiếp cho bản thân.
 * Tuyệt đối không hiển thị điểm số hay bậc Benner.
 */
export function buildPersonalGapMirror(params: {
  audienceTone: ParticipantAudienceTone;
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  positionsToRedact?: Array<string | null | undefined>;
}): PersonalGapMirrorSummary | null {
  const {
    audienceTone,
    currentRadar,
    prevRadar,
    coveredDomains,
    missingDomains,
    positionsToRedact = [],
  } = params;

  const activePool = coveredDomains.length > 0 ? coveredDomains : [];
  if (activePool.length === 0) return null;

  const clean = (text: string) =>
    redactPositionNamesForNurse(sanitizeNurseFacingCopy(text), positionsToRedact);

  const sortedDesc = [...activePool].sort((a, b) => currentRadar[b] - currentRadar[a]);
  const sortedAsc = [...activePool].sort((a, b) => currentRadar[a] - currentRadar[b]);

  const strengthCount = activePool.length >= 4 ? 2 : 1;
  const strengthCodes = sortedDesc.slice(0, strengthCount);
  const strengthSet = new Set(strengthCodes);

  // Chỉ chọn tối đa 2 khoảng trống nằm ngoài nhóm điểm tựa vững vàng
  const gapCandidates = sortedAsc.filter((c) => !strengthSet.has(c));
  const gapCount = gapCandidates.length >= 2 && activePool.length >= 3 ? 2 : gapCandidates.length > 0 ? 1 : 0;
  const priorityGapDomains = gapCandidates.slice(0, gapCount);

  const strengths: PersonalStrengthItem[] = strengthCodes.map((code) => {
    const copy = getDomainGapCopy(code, audienceTone);
    return {
      domainCode: code,
      domainLabel: COMPETENCY_DOMAINS[code].shortLabel,
      strengthSignal: clean(copy.strengthSignal),
    };
  });

  const priorityGaps: PersonalGapItem[] = priorityGapDomains.map((code) => {
    const copy = getDomainGapCopy(code, audienceTone);
    return {
      domainCode: code,
      domainLabel: COMPETENCY_DOMAINS[code].shortLabel,
      gapSignal: clean(copy.gapSignal),
      personalBenefit: clean(copy.personalBenefit),
      nextWeekAction: clean(copy.nextWeekAction),
    };
  });

  let mostExpanded: CompetencyDomainCode | null = null;
  if (prevRadar) {
    const diffs = activePool
      .map((c) => ({ code: c, diff: currentRadar[c] - prevRadar[c] }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostExpanded = diffs[0].code;
    }
  }

  const primaryGapLabel = priorityGaps[0]?.domainLabel.toLowerCase();
  const primaryStrengthLabel = strengths[0]?.domainLabel.toLowerCase();
  const summaryLine = clean(
    priorityGaps.length > 0
      ? mostExpanded
        ? `Điểm tựa rõ nhất của bạn là ${primaryStrengthLabel} (đang mở rộng tốt ở ${COMPETENCY_DOMAINS[mostExpanded].shortLabel.toLowerCase()}); ưu tiên bồi đắp thêm ${primaryGapLabel} sẽ giúp ca làm việc nhẹ và chủ động hơn.`
        : `Bạn đang xử lý vững ở ${primaryStrengthLabel}; nếu bồi đắp thêm khoảng trống ở ${primaryGapLabel}, bạn sẽ thấy tự tin và đỡ tốn sức hơn trong các ca phát sinh.`
      : `Các tình huống bạn vừa chia sẻ cho thấy sự chủ động rõ nét ở ${primaryStrengthLabel}.`,
  );

  return {
    strengths,
    priorityGaps,
    priorityGapDomains,
    missingDomains,
    summaryLine,
  };
}

function shortenText(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * [QWEN3] Rút ra 2–3 tình huống đắt giá nhất trong kỳ vừa làm nơi lựa chọn hiện tại còn có thể mở rộng thêm.
 * Chạy 100% trên server từ dữ liệu bài làm thật (0đ AI), tuyệt đối không gửi bennerLevel xuống client và không phán xét đúng/sai.
 */
export function buildScenarioReflections(params: {
  audienceTone: ParticipantAudienceTone;
  questions: CompetencyQuestion[];
  responses: Array<Pick<CompetencyResponse, "questionIndex" | "selectedOptionId" | "bennerLevel">>;
  priorityGapDomains?: CompetencyDomainCode[];
  positionsToRedact?: Array<string | null | undefined>;
  maxItems?: number;
}): ScenarioReflectionItem[] {
  const {
    audienceTone,
    questions,
    responses,
    priorityGapDomains = [],
    positionsToRedact = [],
    maxItems = 3,
  } = params;

  if (!questions?.length || !responses?.length) return [];

  const clean = (text: string) =>
    redactPositionNamesForNurse(sanitizeNurseFacingCopy(text), positionsToRedact);

  const prioritySet = new Set(priorityGapDomains);
  const responseByIndex = new Map<
    number,
    Pick<CompetencyResponse, "questionIndex" | "selectedOptionId" | "bennerLevel">
  >();
  for (const resp of responses) {
    responseByIndex.set(resp.questionIndex, resp);
  }

  interface Candidate {
    questionIndex: number;
    domainCode: CompetencyDomainCode;
    gapDepth: number;
    inPriorityGap: boolean;
    scenarioSnippet: string;
    yourApproach: string;
    broaderAngle: string;
    whyItHelpsYou: string;
  }

  const candidates: Candidate[] = [];

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const resp = responseByIndex.get(idx);
    if (!q || !resp || !q.options || q.options.length < 2) continue;

    const selectedOpt = q.options.find((o) => o.id === resp.selectedOptionId);
    if (!selectedOpt) continue;

    const selectedLevel = Number(selectedOpt.bennerLevel || resp.bennerLevel || 3);
    const sortedBest = [...q.options].sort((a, b) => b.bennerLevel - a.bennerLevel);
    const bestOpt = sortedBest[0];
    if (!bestOpt || bestOpt.id === selectedOpt.id) continue;

    const gapDepth = Number(bestOpt.bennerLevel) - selectedLevel;
    if (gapDepth < 1) continue;

    const scenarioSnippet = clean(shortenText(q.scenario || q.prompt || "", 190));
    const yourApproach = clean(shortenText(selectedOpt.text || "", 170));
    const broaderAngle = clean(shortenText(bestOpt.text || "", 220));
    if (!scenarioSnippet || !yourApproach || !broaderAngle) continue;

    const copy = getDomainGapCopy(q.domainCode, audienceTone);

    candidates.push({
      questionIndex: idx,
      domainCode: q.domainCode,
      gapDepth,
      inPriorityGap: prioritySet.has(q.domainCode),
      scenarioSnippet,
      yourApproach,
      broaderAngle,
      whyItHelpsYou: clean(copy.reflectionBenefit),
    });
  }

  // Ưu tiên tình huống thuộc miền gap ưu tiên + khoảng cách mở rộng lớn hơn, trải đều các miền
  candidates.sort((a, b) => {
    if (a.inPriorityGap !== b.inPriorityGap) return a.inPriorityGap ? -1 : 1;
    if (b.gapDepth !== a.gapDepth) return b.gapDepth - a.gapDepth;
    return a.questionIndex - b.questionIndex;
  });

  const picked: Candidate[] = [];
  const usedDomains = new Set<CompetencyDomainCode>();
  for (const item of candidates) {
    if (picked.length >= maxItems) break;
    if (!usedDomains.has(item.domainCode)) {
      picked.push(item);
      usedDomains.add(item.domainCode);
    }
  }
  for (const item of candidates) {
    if (picked.length >= maxItems) break;
    if (!picked.some((p) => p.questionIndex === item.questionIndex)) {
      picked.push(item);
    }
  }

  return picked.map((item) => ({
    questionIndex: item.questionIndex,
    domainCode: item.domainCode,
    domainLabel: COMPETENCY_DOMAINS[item.domainCode].shortLabel,
    scenarioSnippet: item.scenarioSnippet,
    yourApproach: item.yourApproach,
    broaderAngle: item.broaderAngle,
    whyItHelpsYou: item.whyItHelpsYou,
  }));
}

function formatShortVnWeek(weekKey: string): string {
  const parts = weekKey.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return weekKey;
}

function toQualitativeStatus(score: number, isMissing = false): QualitativeDomainStatus {
  if (isMissing || !Number.isFinite(score) || score <= 0) return "missing";
  if (score >= 3.55) return "steady";
  if (score >= 2.85) return "growing";
  return "needs_focus";
}

/**
 * [QWEN3] Dựng "Đường tiến bộ của riêng bạn qua các tuần" hoàn toàn định tính (không điểm số, không bậc Benner).
 * Tận dụng chuỗi historySummaries đã lưu để trả lời trực diện: từ kỳ đầu tới nay mình đã thay đổi ra sao ở từng khía cạnh.
 */
export function buildPersonalProgressTimeline(params: {
  summariesChronological: Array<{
    weekKey: string;
    radar: CompetencyRadarScores;
    missingDomains?: CompetencyDomainCode[];
  }>;
  maxWeeks?: number;
}): PersonalProgressTimeline | null {
  const { summariesChronological, maxWeeks = 8 } = params;
  if (!summariesChronological || summariesChronological.length === 0) return null;

  const sorted = [...summariesChronological]
    .sort((a, b) => a.weekKey.localeCompare(b.weekKey))
    .slice(-maxWeeks);

  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
  const hasMultipleWeeks = sorted.length >= 2;

  let bestExpansion: { code: CompetencyDomainCode; diff: number } | null = null;
  let watchCandidate: { code: CompetencyDomainCode; score: number } | null = null;

  const domains: PersonalProgressDomainRow[] = COMPETENCY_DOMAIN_CODES.map((code) => {
    const latestMissing = Boolean(latest.missingDomains?.includes(code));
    const latestVal = Number(latest.radar[code] ?? 0);
    const firstVal = Number(first.radar[code] ?? 0);
    const prevVal = prev ? Number(prev.radar[code] ?? 0) : latestVal;

    const currentStatus = toQualitativeStatus(latestVal, latestMissing);
    const diffFromFirst = latestVal - firstVal;
    const diffFromPrev = latestVal - prevVal;

    let trend: QualitativeTrendDirection;
    let trendLabel: string;

    if (!hasMultipleWeeks) {
      trend = "baseline";
      trendLabel =
        currentStatus === "steady"
          ? "Vững vàng"
          : currentStatus === "needs_focus"
            ? "Nên bồi đắp"
            : "Mốc khởi điểm";
    } else if (latestMissing) {
      trend = "stable";
      trendLabel = "Chưa có kỳ này";
    } else if (diffFromFirst >= 0.25 || diffFromPrev >= 0.25) {
      trend = "up";
      trendLabel = "Mở rộng rõ";
    } else if (currentStatus === "needs_focus" || diffFromFirst <= -0.25) {
      trend = "watch";
      trendLabel = "Nên bồi đắp";
    } else {
      trend = "stable";
      trendLabel = currentStatus === "steady" ? "Duy trì vững" : "Ổn định";
    }

    if (hasMultipleWeeks && !latestMissing && diffFromFirst >= 0.2) {
      if (!bestExpansion || diffFromFirst > bestExpansion.diff) {
        bestExpansion = { code, diff: diffFromFirst };
      }
    }

    if (!latestMissing) {
      if (!watchCandidate || latestVal < watchCandidate.score) {
        watchCandidate = { code, score: latestVal };
      }
    }

    const weekDots: PersonalProgressWeekDot[] = sorted.map((entry) => {
      const isMissing = Boolean(entry.missingDomains?.includes(code));
      return {
        weekKey: entry.weekKey,
        shortDate: formatShortVnWeek(entry.weekKey),
        level: toQualitativeStatus(Number(entry.radar[code] ?? 0), isMissing),
      };
    });

    return {
      domainCode: code,
      domainLabel: COMPETENCY_DOMAINS[code].shortLabel,
      currentStatus,
      trend,
      trendLabel,
      weekDots,
    };
  });

  const mostExpandedCode = (bestExpansion as { code: CompetencyDomainCode; diff: number } | null)?.code || null;
  const watchCode = (watchCandidate as { code: CompetencyDomainCode; score: number } | null)?.code || null;
  const mostExpandedDomainLabel = mostExpandedCode
    ? COMPETENCY_DOMAINS[mostExpandedCode].shortLabel
    : null;
  const watchDomainLabel =
    watchCode && watchCode !== mostExpandedCode
      ? COMPETENCY_DOMAINS[watchCode].shortLabel
      : null;

  const firstWeekLabel = formatShortVnWeek(first.weekKey);
  const latestWeekLabel = formatShortVnWeek(latest.weekKey);

  let headlineChange: string;
  if (!hasMultipleWeeks) {
    headlineChange = `Kỳ tuần ${firstWeekLabel} là mốc khởi điểm đầu tiên của riêng bạn. Từ kỳ thứ 2 trở đi, từng khía cạnh sẽ hiện rõ xu hướng mở rộng theo thời gian.`;
  } else if (mostExpandedDomainLabel && watchDomainLabel) {
    headlineChange = `Qua ${sorted.length} kỳ (${firstWeekLabel} → ${latestWeekLabel}), bạn mở rộng rõ nhất ở ${mostExpandedDomainLabel.toLowerCase()}; giai đoạn tới nên ưu tiên bồi đắp thêm ${watchDomainLabel.toLowerCase()}.`;
  } else if (mostExpandedDomainLabel) {
    headlineChange = `Qua ${sorted.length} kỳ (${firstWeekLabel} → ${latestWeekLabel}), góc nhìn của bạn mở rộng rõ rệt nhất ở ${mostExpandedDomainLabel.toLowerCase()} và giữ nhịp ổn định ở các khía cạnh còn lại.`;
  } else if (watchDomainLabel) {
    headlineChange = `Qua ${sorted.length} kỳ (${firstWeekLabel} → ${latestWeekLabel}), phong độ của bạn khá đều tay; điểm có thể tạo khác biệt rõ nhất trong tuần tới là bồi đắp thêm ${watchDomainLabel.toLowerCase()}.`;
  } else {
    headlineChange = `Qua ${sorted.length} kỳ (${firstWeekLabel} → ${latestWeekLabel}), bạn duy trì nhịp thực hành ổn định và chủ động trên cả 6 khía cạnh.`;
  }

  return {
    weeksTrackedCount: sorted.length,
    firstWeekLabel,
    latestWeekLabel,
    headlineChange,
    mostExpandedDomainLabel,
    watchDomainLabel,
    domains,
  };
}
