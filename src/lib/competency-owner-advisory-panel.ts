/**
 * [QWEN3] Tổ Thẩm định Chuyên môn Hỗ trợ Chủ dự án (3 Chuyên gia Chiến lược Nhân sự Y tế)
 *
 * TÁCH BIỆT HOÀN TOÀN với Hội đồng 6 Chuyên gia Đánh giá Độc lập Bản Khảo Sát / CVI
 * (`src/lib/independent-expert-panel.ts`).
 *
 * Thành phần Tổ Thẩm định Hỗ trợ Chủ dự án (100% AI Tầng 1 Local 0đ):
 * 1. Quản trị Nhân lực & Quy hoạch Điều dưỡng Ngoại trú (`hr_planner`)
 * 2. Cố vấn Tố chất & Thích ứng Nghề nghiệp (`career_aptitude_advisor`)
 * 3. Giám đốc Điều hành & Chiến lược Phòng khám (`clinic_strategy_director`)
 *
 * Nhiệm vụ:
 * - Phân loại khách quan các vị trí đã chọn theo mã màu Xanh / Cam / Đỏ / Tím / Trung tính.
 * - Phát hiện tố chất từ 6 miền Radar + phản xạ tình huống để gợi ý tự động thêm 1-2 vị trí mới (màu Tím).
 * - Đề xuất Vị trí Mục tiêu lâu dài (bền vững) để Chủ dự án cân nhắc chọn.
 * - Cảnh báo khi vị trí mong muốn chủ quan chuyển Cam -> Đỏ (không cải thiện sau >= 3 đợt) để Chủ dự án bỏ chọn hoặc tiếp tục theo dõi.
 */

import {
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
} from "@/lib/types";
import {
  evaluatePositionFitStatuses,
  type AutoSuggestedPositionItem,
  type CrossTrainingTargetItem,
  type ExpertOrientationConsultation,
  type OwnerAdvisoryExpertOpinion,
  type PositionFitStatus,
  type StaffOrientationConfig,
} from "@/lib/competency-orientation";
import {
  assertBlindingClean,
  callLocalTier1IndependentModel,
  createBlindSubjectCode,
  sanitizeBlindedText,
} from "@/lib/independent-expert-panel";
import { callShopAIKeyExpertModels } from "@/lib/shopaikey-expert-gateway";

interface OwnerAdvisoryExpertProfile {
  id: OwnerAdvisoryExpertOpinion["expertId"];
  role: string;
  preferredModel: "qwen3" | "gemma4";
  shopaikeyFallbackModel: string;
  lens: string;
}

export const OWNER_STRATEGIC_ADVISORY_PANEL: readonly OwnerAdvisoryExpertProfile[] = [
  {
    id: "hr_planner",
    role: "Chuyên gia Quản trị Nhân lực & Quy hoạch Điều dưỡng Ngoại trú",
    preferredModel: "qwen3",
    shopaikeyFallbackModel: "claude-haiku-5-5",
    lens: "Tập trung vào lộ trình quy hoạch nhân lực dài hạn, khả năng giữ nhịp bền vững tại từng vị trí phòng khám, và quyết định giữ hay cắt giảm vị trí không hiệu quả sau nhiều đợt khảo sát.",
  },
  {
    id: "career_aptitude_advisor",
    role: "Cố vấn Tố chất & Thích ứng Nghề nghiệp Điều dưỡng",
    preferredModel: "gemma4",
    shopaikeyFallbackModel: "gemini-3.1-flash-lite",
    lens: "Tập trung đọc vị tố chất tiềm ẩn từ 6 miền năng lực (C1-C3, P1-P3) để phát hiện 1-2 vị trí mới chưa từng thử nhưng có độ khớp tố chất cao, đồng thời phân tích nguyên nhân vị trí đang ở mức Cam/Đỏ.",
  },
  {
    id: "clinic_strategy_director",
    role: "Giám đốc Điều hành & Chiến lược Vận hành Phòng khám",
    preferredModel: "qwen3",
    shopaikeyFallbackModel: "gpt-4.1-mini",
    lens: "Cân đối giữa thế mạnh cá nhân của điều dưỡng và nhu cầu vận hành thực tế của phòng khám ngoại trú, đề xuất 1-2 vị trí mục tiêu lâu dài tối ưu nhất để Chủ dự án tập trung đầu tư.",
  },
] as const;

function extractJsonObjectSafe(rawText: string): Record<string, unknown> | null {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function normalizePosText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Suy luận 1-2 vị trí mới gợi ý (màu Tím) dựa trên tố chất 6 miền Radar (fallback xác định & xác thực vị trí AI đề xuất).
 */
export function inferHeuristicPositionSuggestions(params: {
  allPositions: Array<{ id: string; name: string }>;
  excludedPositionIds: Set<string>;
  domainAverages: Record<CompetencyDomainCode, number>;
  maxSuggestions?: number;
}): AutoSuggestedPositionItem[] {
  const { allPositions, excludedPositionIds, domainAverages, maxSuggestions = 2 } = params;
  const hasAnyScore = COMPETENCY_DOMAIN_CODES.some((c) => domainAverages[c] > 0);
  if (!hasAnyScore) return [];

  const candidates = allPositions.filter((p) => !excludedPositionIds.has(p.id));
  if (candidates.length === 0) return [];

  const scored = candidates.map((pos) => {
    const norm = normalizePosText(pos.name);
    let score = 0;
    let reason = "";

    if (norm.includes("khnv") || norm.includes("ke hoach")) {
      score = domainAverages.P2 * 0.5 + domainAverages.C3 * 0.3 + domainAverages.C2 * 0.2;
      reason = "Nổi trội tư duy quản trị chất lượng (P2) và quy chuẩn chuyên môn (C3), phù hợp thử nghiệm quy hoạch Phòng KHNV.";
    } else if (norm.includes("tiep nhan")) {
      score = domainAverages.C1 * 0.55 + domainAverages.C2 * 0.3 + domainAverages.P2 * 0.15;
      reason = "Điểm giao tiếp thấu cảm (C1) và điều phối (C2) nổi bật, có tố chất phù hợp khu vực Tiếp nhận.";
    } else if (norm.includes("cap cuu")) {
      score = domainAverages.P3 * 0.55 + domainAverages.P1 * 0.3 + domainAverages.C2 * 0.15;
      reason = "Phản xạ xử trí tình huống & an toàn người bệnh (P3) cao, có tố chất đáp ứng Phòng cấp cứu.";
    } else if (norm.includes("sinh hieu") || norm.includes("ecg")) {
      score = domainAverages.P1 * 0.45 + domainAverages.P3 * 0.35 + domainAverages.C1 * 0.2;
      reason = "Nền tảng quy trình chuẩn xác (P1) và nhận diện dấu hiệu bất thường (P3) vững.";
    } else if (norm.includes("sieu am")) {
      score = domainAverages.P1 * 0.4 + domainAverages.C1 * 0.35 + domainAverages.C2 * 0.25;
      reason = "Tác phong chuẩn mực (P1) kết hợp giao tiếp trấn an người bệnh tốt (C1), phù hợp hỗ trợ Phòng Siêu âm.";
    } else {
      // Phòng khám chuyên khoa / thủ thuật
      score = domainAverages.P1 * 0.4 + domainAverages.C1 * 0.3 + domainAverages.C2 * 0.3;
      reason = "Cân bằng tốt giữa thực hành chuyên môn (P1), giao tiếp (C1) và phối hợp phòng khám (C2).";
    }

    return {
      positionId: pos.id,
      positionName: pos.name,
      score: Math.round(score * 100) / 100,
      reason,
    };
  });

  return scored
    .filter((s) => s.score >= 3.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSuggestions)
    .map((s) => ({
      positionId: s.positionId,
      positionName: s.positionName,
      reason: s.reason,
      confidence: Math.min(95, Math.round((s.score / 5) * 100)),
      suggestedAt: new Date().toISOString(),
    }));
}

export async function runOwnerStrategicAdvisoryPanel(params: {
  staffId: string;
  staffName: string;
  primaryPositionName: string;
  weekKey?: string;
  allPositions: Array<{ id: string; name: string }>;
  orientation?: StaffOrientationConfig | null;
  cskhFocus: boolean;
  bhytFocus?: boolean;
  summaries: Array<{
    weekKey: string;
    radar: CompetencyRadarScores;
    weakDomains: CompetencyDomainCode[];
    completedAt?: string;
  }>;
  surveys: Array<{
    id: string;
    weekKey: string;
    questions: CompetencyQuestion[];
  }>;
  responses: Array<{
    surveyId: string;
    questionIndex: number;
    bennerLevel: number;
  }>;
  projectDirection?: { endGoal: string; phaseFocus: string };
}): Promise<ExpertOrientationConsultation> {
  const {
    staffId,
    staffName,
    primaryPositionName,
    allPositions,
    orientation,
    cskhFocus,
    bhytFocus = true,
    summaries,
    surveys,
    responses,
    projectDirection,
  } = params;

  const generatedAt = new Date().toISOString();
  const subjectCode = createBlindSubjectCode(staffId, "TV");

  // 1. Đánh giá khách quan màu trạng thái từng vị trí (Xanh / Cam / Đỏ / Tím / Trung tính)
  const positionFitStatuses: PositionFitStatus[] = evaluatePositionFitStatuses({
    allPositions,
    orientation,
    primaryPositionName,
    surveys,
    responses,
  });

  // 2. Trung bình 6 miền năng lực qua toàn bộ lịch sử
  const domainAverages: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  if (summaries.length > 0) {
    for (const code of COMPETENCY_DOMAIN_CODES) {
      const vals = summaries.map((s) => Number(s.radar?.[code] ?? 0)).filter((v) => v > 0);
      domainAverages[code] =
        vals.length > 0
          ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100
          : 0;
    }
  }

  const positionComparisons = positionFitStatuses
    .filter((st) => st.sampleCount > 0)
    .sort((a, b) => b.avgScore - a.avgScore)
    .map((st) => ({
      positionName: st.positionName,
      avgScore: st.avgScore,
      sampleCount: st.sampleCount,
      assessment: st.reason,
    }));

  const selectedAndDismissedIds = new Set<string>([
    ...(orientation?.adaptabilityTargets || []).map((t) => t.positionId),
    ...(orientation?.sustainabilityTargets || []).map((t) => t.positionId),
    ...(orientation?.autoSuggestedTargets || []).map((t) => t.positionId),
    ...(orientation?.dismissedSuggestedIds || []),
  ]);

  const heuristicSuggestions = inferHeuristicPositionSuggestions({
    allPositions,
    excludedPositionIds: selectedAndDismissedIds,
    domainAverages,
    maxSuggestions: 2,
  });

  const greenPositions = positionFitStatuses.filter((p) => p.color === "green");
  const redPositions = positionFitStatuses.filter((p) => p.color === "red");
  const orangePositions = positionFitStatuses.filter((p) => p.color === "orange");

  const unselectRecommendations = redPositions.map((p) => ({
    positionId: p.positionId,
    positionName: p.positionName,
    reason: p.reason,
    roundsWithoutImprovement: p.surveyRounds,
  }));

  const recommendedLongTermTargets = greenPositions
    .slice(0, 2)
    .map((p) => ({
      positionId: p.positionId,
      positionName: p.positionName,
      reason: `Đạt màu Xanh qua ${p.surveyRounds} đợt (TB ${p.avgScore}/5) — phù hợp quy hoạch mục tiêu lâu dài.`,
    }));

  // 3. Xây dựng kết quả nền (deterministic) khi chưa có dữ liệu khảo sát hoặc AI Local tạm offline
  const sortedDomains = [...COMPETENCY_DOMAIN_CODES].sort(
    (a, b) => domainAverages[b] - domainAverages[a],
  );
  const topDomains = sortedDomains.filter((d) => domainAverages[d] > 0).slice(0, 2);
  const fallbackAptitudes: string[] = [];
  if (domainAverages.C1 >= 3.4) fallbackAptitudes.push("Giao tiếp thấu cảm & chăm sóc trải nghiệm người bệnh");
  if (domainAverages.C2 >= 3.4) fallbackAptitudes.push("Phối hợp liên phòng & thích ứng linh hoạt");
  if (domainAverages.P1 >= 3.4) fallbackAptitudes.push("Vững quy trình chuyên môn cốt lõi & thực hành an toàn");
  if (domainAverages.P2 >= 3.4) fallbackAptitudes.push("Tư duy quản lý chất lượng & điều phối vận hành");
  if (domainAverages.P3 >= 3.4) fallbackAptitudes.push("Phản ứng nhanh & xử trí tình huống phát sinh");
  if (fallbackAptitudes.length === 0) {
    fallbackAptitudes.push(
      summaries.length === 0
        ? "Chưa đủ dữ liệu khảo sát — cần tối thiểu 1–2 đợt để Tổ Thẩm định nhận diện tố chất"
        : `Đang tích lũy nền tảng tại nhóm vị trí đã chọn`,
    );
  }

  const adaptNames = (orientation?.adaptabilityTargets || []).map((t) => t.positionName);
  const sustNames = (orientation?.sustainabilityTargets || []).map((t) => t.positionName);
  const focusTags = [cskhFocus ? "CSKH" : "", bhytFocus ? "BHYT" : ""].filter(Boolean).join(" & ");

  const fallbackSummary =
    summaries.length === 0
      ? `Chưa có dữ liệu khảo sát hoàn tất cho ${staffName}. Tổ Thẩm định 3 chuyên gia sẽ tự động phân loại màu vị trí (Xanh/Cam/Đỏ/Tím) sau khi có kết quả từ các đợt khảo sát.`
      : `Qua ${summaries.length} đợt khảo sát (${responses.length} lượt trả lời), ${staffName} nổi bật ở ${topDomains.map((d) => COMPETENCY_DOMAINS[d].shortLabel).join(" & ") || "nền tảng chuyên môn"}. Hiện có ${greenPositions.length} vị trí Xanh (phù hợp), ${orangePositions.length} vị trí Cam (cần theo dõi), ${redPositions.length} vị trí Đỏ (gợi ý bỏ chọn).`;

  const fallbackRecommendedTrack =
    greenPositions.length > 0
      ? `Ưu tiên focus mục tiêu lâu dài tại ${greenPositions.slice(0, 2).map((p) => p.positionName).join(", ")}${focusTags ? ` (kèm ${focusTags})` : ""}.`
      : sustNames.length > 0
        ? `Tiếp tục theo dõi chiều sâu bền vững tại ${sustNames.join(", ")}${focusTags ? ` (kèm ${focusTags})` : ""}.`
        : `Tiếp tục khảo sát các vị trí đã chọn (${adaptNames.join(", ") || primaryPositionName}) để nhận diện vị trí thích nghi lâu dài.`;

  const fallbackConsultation: ExpertOrientationConsultation = {
    staffId,
    staffName,
    generatedAt,
    generatedBy: "rule-based-fallback",
    advisoryPanelType: "owner_strategic_advisory_3_experts",
    panelMembers: [],
    positionFitStatuses,
    autoSuggestedPositions: heuristicSuggestions,
    recommendedLongTermTargets,
    unselectRecommendations,
    summary: fallbackSummary,
    aptitudes: fallbackAptitudes.slice(0, 4),
    positionComparisons: positionComparisons.slice(0, 8),
    recommendedLongTermTrack: fallbackRecommendedTrack,
    adaptabilityAssessment:
      adaptNames.length > 0
        ? `Đang đánh giá thích ứng tại ${adaptNames.join(", ")}. ${greenPositions.length > 0 ? `Phù hợp rõ nhất: ${greenPositions[0].positionName} (${greenPositions[0].avgScore}/5).` : "Cần thêm đợt khảo sát để phân tách rõ độ phù hợp."}`
        : "Chưa chọn vị trí trong mảng Đánh giá đa vị trí.",
    sustainabilityAssessment:
      sustNames.length > 0
        ? `Mục tiêu lâu dài hiện chọn: ${sustNames.join(", ")}. ${redPositions.some((r) => r.isLongTermTarget) ? "Cảnh báo: có vị trí mục tiêu chuyển sang Đỏ sau nhiều đợt không cải thiện — Chủ dự án cân nhắc bỏ chọn hoặc tiếp tục theo dõi." : "Đang được ưu tiên dồn trọng tâm câu hỏi theo thời gian."}`
        : "Chưa chọn vị trí Mục tiêu lâu dài — Chủ dự án có thể chọn trước hoặc chọn từ các vị trí màu Xanh.",
    readinessToSpecialize:
      greenPositions.length > 0
        ? `Sẵn sàng dồn trọng tâm chuyên sâu vào ${greenPositions[0].positionName}.`
        : "Đang trong giai đoạn đánh giá thích ứng đa vị trí.",
    actionableAdvice: [
      ...(redPositions.length > 0
        ? [
            `Cân nhắc bỏ chọn vị trí không cải thiện (Đỏ): ${redPositions.map((r) => r.positionName).join(", ")}. Nếu vẫn giữ chọn, hệ thống sẽ duy trì 2–3 câu/kỳ để tiếp tục theo dõi.`,
          ]
        : []),
      ...(heuristicSuggestions.length > 0
        ? [
            `Tổ Thẩm định gợi ý tự động thêm (Tím): ${heuristicSuggestions.map((s) => s.positionName).join(", ")} để kiểm chứng tố chất thực tế từ kỳ tới.`,
          ]
        : []),
      ...(greenPositions.length > 0
        ? [
            `Tập trung phát triển bền vững tại các vị trí Xanh: ${greenPositions.map((g) => g.positionName).join(", ")}.`,
          ]
        : []),
    ],
  };

  if (summaries.length === 0) {
    return fallbackConsultation;
  }

  // 4. Chạy song song 3 Chuyên gia Chiến lược (AI Tầng 1 Local 0đ, ẩn danh nhân sự)
  const availableNewPosNames = allPositions
    .filter((p) => !selectedAndDismissedIds.has(p.id))
    .map((p) => p.name);

  const rawPrompt = [
    `Hồ sơ tham vấn định hướng nhân sự ẩn danh: ${subjectCode}`,
    `- Vị trí công tác hiện tại: ${primaryPositionName}`,
    `- Vị trí khảo sát thích ứng đã chọn (Khối 1): ${adaptNames.join(", ") || "Chưa chọn"}`,
    `- Vị trí Mục tiêu lâu dài đã chọn (Khối 2): ${sustNames.join(", ") || "Chưa chọn"}`,
    `- Số đợt khảo sát đã hoàn thành: ${summaries.length} đợt (${responses.length} câu trả lời)`,
    `- Trung bình 6 miền năng lực (thang 1-5): ${JSON.stringify(domainAverages)}`,
    `- Bảng trạng thái màu hiện tại theo dữ liệu thực tế: ${JSON.stringify(
      positionFitStatuses.map((p) => ({
        positionName: p.positionName,
        color: p.color,
        avgScore: p.avgScore,
        rounds: p.surveyRounds,
        trendDelta: p.trendDelta,
        isLongTermTarget: p.isLongTermTarget,
      })),
    )}`,
    `- Danh sách vị trí phòng khám CHƯA CHỌN (chỉ được gợi ý vị trí mới nằm trong danh sách này): ${availableNewPosNames.join(", ") || "Không còn"}`,
    projectDirection?.endGoal ? `- Mục tiêu chung dự án: ${projectDirection.endGoal}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const blindPrompt = sanitizeBlindedText(rawPrompt, [staffName]);
  const blindingClean = assertBlindingClean(blindPrompt, [staffName]).clean;

  const expertResults = await Promise.all(
    OWNER_STRATEGIC_ADVISORY_PANEL.map(async (expert): Promise<OwnerAdvisoryExpertOpinion | null> => {
      const systemPrompt = `Bạn là ${expert.role}, thành viên của Tổ Thẩm định Chuyên môn Hỗ trợ Chủ dự án (độc lập hoàn toàn với Hội đồng 6 chuyên gia chấm đề khảo sát).
Góc nhìn chuyên môn của bạn: ${expert.lens}
Nguyên tắc bắt buộc:
- Chỉ nhận định dựa trên dữ liệu thực tế đã cung cấp, 100% tiếng Việt rõ ràng, súc tích, không bịa đặt.
- Khi gợi ý vị trí mới (suggestedPositionNames), CHỈ chọn tối đa 2 tên khớp chính xác trong danh sách vị trí CHƯA CHỌN; nếu không có vị trí nào thật sự phù hợp tố chất thì trả mảng rỗng [].
- Nếu có vị trí màu Đỏ (không cải thiện sau >= 3 đợt), nêu cảnh báo khách quan ở unselectWarnings.
Trả về DUY NHẤT 1 JSON Object hợp lệ:
{
  "summary": "2 câu nhận định cốt lõi theo góc nhìn chuyên môn của bạn",
  "recommendedLongTermTrack": "1 câu khuyến nghị vị trí mục tiêu lâu dài tối ưu",
  "suggestedPositionNames": ["Tên vị trí chưa chọn 1"],
  "unselectWarnings": ["Cảnh báo vị trí Đỏ nếu có"],
  "advice": ["1-2 khuyến nghị hành động cụ thể cho Chủ dự án"]
}`;

      try {
        const res = await callLocalTier1IndependentModel(
          systemPrompt,
          blindPrompt,
          expert.preferredModel,
          0.25,
          18000,
        );
        let parsed = res?.text ? extractJsonObjectSafe(res.text) : null;
        let summary =
          parsed && typeof parsed.summary === "string" ? parsed.summary.trim() : "";

        // Failover tự động sang ShopAIKey (Gói Pareto) khi AI nội viện lỗi/timeout hoặc JSON không hợp lệ và prompt đã sạch Zero-PII
        if ((!parsed || summary.length < 15) && blindingClean) {
          const cloudRes = await callShopAIKeyExpertModels({
            systemPrompt,
            userPrompt: blindPrompt,
            models: [expert.shopaikeyFallbackModel, "gpt-4.1-mini"],
            temperature: 0.25,
            maxTokens: 1200,
            timeoutMs: 20000,
            validateResponse: (txt) => Boolean(extractJsonObjectSafe(txt)),
          });
          if (cloudRes?.text) {
            const cloudParsed = extractJsonObjectSafe(cloudRes.text);
            const cloudSummary =
              cloudParsed && typeof cloudParsed.summary === "string"
                ? cloudParsed.summary.trim()
                : "";
            if (cloudParsed && cloudSummary.length >= 15) {
              parsed = cloudParsed;
              summary = cloudSummary;
            }
          }
        }

        if (!parsed || summary.length < 15) return null;
        return {
          expertId: expert.id,
          expertRole: expert.role,
          summary: summary.slice(0, 380),
          recommendedLongTermTrack: String(parsed.recommendedLongTermTrack || "")
            .trim()
            .slice(0, 240),
          suggestedPositionNames: Array.isArray(parsed.suggestedPositionNames)
            ? parsed.suggestedPositionNames.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 2)
            : [],
          unselectWarnings: Array.isArray(parsed.unselectWarnings)
            ? parsed.unselectWarnings.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 3)
            : [],
          advice: Array.isArray(parsed.advice)
            ? parsed.advice.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 2)
            : [],
        };
      } catch {
        return null;
      }
    }),
  );

  const validOpinions = expertResults.filter(
    (x): x is OwnerAdvisoryExpertOpinion => x !== null,
  );

  if (validOpinions.length === 0) {
    return fallbackConsultation;
  }

  // 5. Đối chiếu gợi ý vị trí mới (màu Tím) từ 3 chuyên gia với danh mục vị trí thực tế chưa chọn
  const posByNorm = new Map<string, { id: string; name: string }>();
  for (const pos of allPositions) {
    if (!selectedAndDismissedIds.has(pos.id)) {
      posByNorm.set(normalizePosText(pos.name), pos);
    }
  }
  const aiSuggestionVotes = new Map<string, { pos: { id: string; name: string }; votes: number; reason: string }>();
  for (const op of validOpinions) {
    for (const rawName of op.suggestedPositionNames) {
      const norm = normalizePosText(rawName);
      if (!norm) continue;
      let matched = posByNorm.get(norm);
      if (!matched) {
        for (const [k, v] of posByNorm.entries()) {
          if (k.includes(norm) || norm.includes(k)) {
            matched = v;
            break;
          }
        }
      }
      if (!matched) continue;
      const prev = aiSuggestionVotes.get(matched.id);
      if (prev) {
        prev.votes += 1;
      } else {
        aiSuggestionVotes.set(matched.id, {
          pos: matched,
          votes: 1,
          reason: `${op.expertRole} đề xuất thử nghiệm từ hồ sơ tố chất 6 miền.`,
        });
      }
    }
  }

  const aiSuggestedItems: AutoSuggestedPositionItem[] = Array.from(aiSuggestionVotes.values())
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 2)
    .map((item) => ({
      positionId: item.pos.id,
      positionName: item.pos.name,
      reason: item.reason,
      confidence: Math.min(95, 65 + item.votes * 10),
      suggestedAt: generatedAt,
    }));

  const finalAutoSuggestions =
    aiSuggestedItems.length > 0 ? aiSuggestedItems : heuristicSuggestions;

  const combinedAdvice = Array.from(
    new Set([
      ...validOpinions.flatMap((o) => o.advice),
      ...fallbackConsultation.actionableAdvice,
    ]),
  ).slice(0, 5);

  const primaryOpinion =
    validOpinions.find((o) => o.expertId === "clinic_strategy_director") || validOpinions[0];
  const hrOpinion = validOpinions.find((o) => o.expertId === "hr_planner");
  const aptitudeOpinion = validOpinions.find((o) => o.expertId === "career_aptitude_advisor");

  return {
    ...fallbackConsultation,
    generatedBy: "qwen3-local",
    advisoryPanelType: "owner_strategic_advisory_3_experts",
    panelMembers: validOpinions,
    autoSuggestedPositions: finalAutoSuggestions,
    summary: primaryOpinion.summary || fallbackConsultation.summary,
    recommendedLongTermTrack:
      primaryOpinion.recommendedLongTermTrack || fallbackConsultation.recommendedLongTermTrack,
    adaptabilityAssessment:
      aptitudeOpinion?.summary || fallbackConsultation.adaptabilityAssessment,
    sustainabilityAssessment:
      hrOpinion?.summary || fallbackConsultation.sustainabilityAssessment,
    actionableAdvice: combinedAdvice,
  };
}

/**
 * Chuyển danh sách gợi ý từ Tổ Thẩm định thành `CrossTrainingTargetItem[]` để tự động gắn màu Tím.
 */
export function extractAutoSuggestedTargetItems(
  consultation: ExpertOrientationConsultation,
): CrossTrainingTargetItem[] {
  return (consultation.autoSuggestedPositions || [])
    .filter((s) => s.positionId && s.positionName)
    .slice(0, 2)
    .map((s) => ({
      positionId: s.positionId,
      positionName: s.positionName,
    }));
}
