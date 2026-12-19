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

export interface ParticipantValuePayload {
  audienceTone: ParticipantAudienceTone;
  weeklyMission: WeeklyMissionBrief | null;
  practicalTakeaways: PracticalTakeawayItem[];
  immediateContribution: ImmediateContributionSummary | null;
  collectiveImpact: CollectiveImpactBridge | null;
  companionJourney: CompanionJourneySummary;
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
      ? "Hoàn tất xong bạn nhận ngay 2–3 gợi ý thực hành ngắn gọn dễ áp dụng trong đời sống & nghề nghiệp, cùng bản đồ góc nhìn cá nhân mới nhất."
      : audienceTone === "san_phu"
        ? "Hoàn tất xong bạn nhận ngay 2–3 mẹo xử lý thực hành Sản - Phụ khoa áp dụng ngay tuần tới và bản đồ 6 góc nhìn đối chiếu theo thời gian."
        : "Hoàn tất xong bạn nhận ngay 2–3 mẹo xử lý đời thực áp dụng vào ca trực tuần sau, bản đồ Radar mới nhất và góp tiếng nói ẩn danh giúp phòng khám cải thiện hỗ trợ.";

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
      `Góp ${answeredCount} góc nhìn thực tế vào bức tranh chung của tập thể phòng khám tuần này (ẩn danh 100%).`,
    );
  } else if (audienceTone === "san_phu") {
    items.push(
      `Góp ${answeredCount} góc nhìn thực hành Sản - Phụ khoa giúp dự án mở rộng bức tranh đa chuyên khoa cho cộng đồng điều dưỡng.`,
    );
  } else {
    items.push(
      `Góp ${answeredCount} góc nhìn thực tế giúp dự án lắng nghe và thiết kế nội dung đồng hành sát hơn với điều dưỡng ngoài phòng khám.`,
    );
  }

  if (skipReasonsCount > 0) {
    items.push(
      `Đã ghi nhận ${skipReasonsCount} phản hồi nhanh về ngữ cảnh câu hỏi — giúp dự án rà soát và điều chỉnh bộ tình huống các tuần tới sát thực tế hơn.`,
    );
  }

  if (hasAnonymousFeedback) {
    items.push(
      "Góp ý ẩn danh của bạn đã được chuyển thẳng vào Hộp thư lắng nghe tuần này (không lưu tên) để tổng hợp vào kế hoạch hỗ trợ sáng Thứ Hai.",
    );
  } else {
    items.push(
      audienceTone === "internal"
        ? "Dữ liệu ẩn danh của bạn sẽ được tổng hợp vào Báo cáo Thành quả Tập thể lúc 00:15 Thứ Hai để xác định chủ đề hỗ trợ thiết thực cho tuần tới."
        : "Chia sẻ ẩn danh của bạn sẽ được tổng hợp vào Báo cáo Cộng đồng sáng Thứ Hai để định hướng các chủ đề đồng hành hữu ích tiếp theo.",
    );
  }

  return {
    headline: "Đóng góp của bạn vừa được ghi nhận",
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
