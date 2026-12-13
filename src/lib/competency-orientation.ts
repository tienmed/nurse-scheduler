/**
 * [QWEN3] Mô-đun thuần quản lý cấu hình 2 mảng định hướng độc lập của từng nhân sự:
 * 1. Đánh giá đa vị trí (`adaptabilityTargets`): đánh giá tính thích ứng với các vị trí được chọn (nhiều vị trí).
 * 2. Chuyên sâu (`sustainabilityTargets`): đánh giá khả năng bền vững với các vị trí được chọn trong tương lai (nhiều vị trí, kể cả vị trí chính hiện tại).
 * Tương thích ngược 100% với bản ghi `crosstrain-targets` cũ trên Google Sheets (không thay đổi SHEET_HEADERS).
 */

export interface CrossTrainingTargetItem {
  positionId: string;
  positionName: string;
}

export type PositionFitColor = "green" | "orange" | "red" | "purple" | "neutral";

export interface PositionFitStatus {
  positionId: string;
  positionName: string;
  color: PositionFitColor;
  avgScore: number;
  sampleCount: number;
  surveyRounds: number;
  trendDelta: number;
  isLongTermTarget: boolean;
  isAdaptabilityTarget: boolean;
  isAutoSuggested: boolean;
  retainedDespiteRed: boolean;
  suggestUnselect: boolean;
  reason: string;
}

export interface AutoSuggestedPositionItem {
  positionId: string;
  positionName: string;
  reason: string;
  confidence: number;
  suggestedAt?: string;
}

export interface OwnerAdvisoryExpertOpinion {
  expertId: "hr_planner" | "career_aptitude_advisor" | "clinic_strategy_director";
  expertRole: string;
  summary: string;
  recommendedLongTermTrack: string;
  suggestedPositionNames: string[];
  unselectWarnings: string[];
  advice: string[];
}

export interface StaffOrientationConfig {
  /** Tương thích ngược: vị trí mục tiêu đầu tiên */
  positionId: string;
  positionName: string;
  /** Tương thích ngược: gộp danh sách vị trí của cả 2 mảng */
  targets: CrossTrainingTargetItem[];
  /** Tương thích ngược: chế độ cũ (explore | specialize) */
  mode: "explore" | "specialize";
  /** Mảng 1 — Đánh giá đa vị trí: đánh giá tính thích ứng với những vị trí được chọn */
  adaptabilityTargets: CrossTrainingTargetItem[];
  /** Mảng 2 — Vị trí Mục tiêu lâu dài (Chuyên sâu / Khả năng bền vững tương lai) */
  sustainabilityTargets: CrossTrainingTargetItem[];
  /** Vị trí mới màu Tím do Tổ Thẩm định gợi ý tự động thêm (tối đa 2 vị trí/người) */
  autoSuggestedTargets?: CrossTrainingTargetItem[];
  /** Các positionId gợi ý màu Tím mà Chủ dự án đã chủ động bấm × bỏ chọn (không tự thêm lại) */
  dismissedSuggestedIds?: string[];
  /** Các positionId màu Đỏ mà Chủ dự án chủ động giữ chọn để tiếp tục phân tích */
  retainedRedPositionIds?: string[];
  /** Bật định hướng mảng Chăm sóc khách hàng (CSKH trước & trong khám) */
  cskhFocus: boolean;
  /** Bật định hướng mảng BHYT (chuyên môn & liên kết phối hợp phòng ngừa/xử lý xuất toán) - mặc định true */
  bhytFocus: boolean;
  updatedAt?: string;
}

export interface ExpertOrientationConsultation {
  staffId: string;
  staffName: string;
  generatedAt: string;
  generatedBy: "qwen3-local" | "rule-based-fallback";
  /** Phân biệt rõ Tổ Thẩm định 3 chuyên gia hỗ trợ Chủ dự án với 6 chuyên gia CVI bản khảo sát */
  advisoryPanelType?: "owner_strategic_advisory_3_experts" | "legacy_6_expert_panel";
  panelMembers?: OwnerAdvisoryExpertOpinion[];
  positionFitStatuses?: PositionFitStatus[];
  autoSuggestedPositions?: AutoSuggestedPositionItem[];
  recommendedLongTermTargets?: Array<{
    positionId: string;
    positionName: string;
    reason: string;
  }>;
  unselectRecommendations?: Array<{
    positionId: string;
    positionName: string;
    reason: string;
    roundsWithoutImprovement: number;
  }>;
  summary: string;
  aptitudes: string[];
  positionComparisons: Array<{
    positionName: string;
    avgScore: number;
    sampleCount: number;
    assessment: string;
  }>;
  recommendedLongTermTrack: string;
  /** Nhận định độc lập Mảng 1: Tính thích ứng với các vị trí đã chọn ở Đánh giá đa vị trí */
  adaptabilityAssessment?: string;
  /** Nhận định độc lập Mảng 2: Khả năng bền vững lâu dài với các vị trí đã chọn ở Chuyên sâu */
  sustainabilityAssessment?: string;
  /** Tương thích ngược với các bản ghi tham vấn cũ đã lưu trên Sheets */
  readinessToSpecialize: string;
  actionableAdvice: string[];
}

export function dedupeOrientationTargets(
  rawList: unknown,
): CrossTrainingTargetItem[] {
  if (!Array.isArray(rawList)) return [];
  const map = new Map<string, CrossTrainingTargetItem>();
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const positionId = String(obj.positionId || "").trim();
    const positionName = String(obj.positionName || "").trim();
    if (positionId && positionName && !map.has(positionId)) {
      map.set(positionId, { positionId, positionName });
    }
  }
  return Array.from(map.values());
}

/**
 * Chuẩn hóa bản ghi cấu hình định hướng đọc từ Google Sheets (`crosstrain-targets`).
 * Tự động di chuyển dữ liệu cũ (`targets` + `mode`) sang 2 mảng độc lập `adaptabilityTargets` và `sustainabilityTargets`.
 */
export function normalizeOrientationEntry(
  raw: unknown,
): StaffOrientationConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const hasExplicitAdaptability = Array.isArray(obj.adaptabilityTargets);
  const hasExplicitSustainability = Array.isArray(obj.sustainabilityTargets);

  let adaptabilityTargets: CrossTrainingTargetItem[] = [];
  let sustainabilityTargets: CrossTrainingTargetItem[] = [];

  if (hasExplicitAdaptability || hasExplicitSustainability) {
    adaptabilityTargets = dedupeOrientationTargets(obj.adaptabilityTargets);
    sustainabilityTargets = dedupeOrientationTargets(obj.sustainabilityTargets);
  } else {
    const legacyTargets = dedupeOrientationTargets(obj.targets);
    const legacyId = String(obj.positionId || "").trim();
    const legacyName = String(obj.positionName || "").trim();
    const fallbackTargets: CrossTrainingTargetItem[] =
      legacyTargets.length > 0
        ? legacyTargets
        : legacyId && legacyName
          ? [{ positionId: legacyId, positionName: legacyName }]
          : [];

    const legacyMode: "explore" | "specialize" =
      obj.mode === "explore" || obj.mode === "specialize"
        ? obj.mode
        : fallbackTargets.length > 1
          ? "explore"
          : "specialize";

    if (legacyMode === "specialize") {
      sustainabilityTargets = fallbackTargets;
    } else {
      adaptabilityTargets = fallbackTargets;
    }
  }

  const autoSuggestedTargets = dedupeOrientationTargets(obj.autoSuggestedTargets).slice(0, 2);
  const dismissedSuggestedIds = Array.isArray(obj.dismissedSuggestedIds)
    ? Array.from(
        new Set(
          obj.dismissedSuggestedIds
            .map((x) => String(x || "").trim())
            .filter(Boolean),
        ),
      )
    : [];
  const retainedRedPositionIds = Array.isArray(obj.retainedRedPositionIds)
    ? Array.from(
        new Set(
          obj.retainedRedPositionIds
            .map((x) => String(x || "").trim())
            .filter(Boolean),
        ),
      )
    : [];

  const combinedTargets = dedupeOrientationTargets([
    ...adaptabilityTargets,
    ...sustainabilityTargets,
    ...autoSuggestedTargets,
  ]);

  const cskhFocus = Boolean(obj.cskhFocus);
  // Mặc định bật mảng BHYT (true) nếu chưa từng tắt thủ công
  const bhytFocus = typeof obj.bhytFocus === "boolean" ? obj.bhytFocus : true;
  if (
    adaptabilityTargets.length === 0 &&
    sustainabilityTargets.length === 0 &&
    autoSuggestedTargets.length === 0 &&
    dismissedSuggestedIds.length === 0 &&
    retainedRedPositionIds.length === 0 &&
    !cskhFocus &&
    bhytFocus
  ) {
    return null;
  }

  const mode: "explore" | "specialize" =
    sustainabilityTargets.length > 0 &&
    adaptabilityTargets.length === 0 &&
    autoSuggestedTargets.length === 0
      ? "specialize"
      : "explore";

  return {
    positionId: combinedTargets[0]?.positionId || "",
    positionName: combinedTargets[0]?.positionName || "",
    targets: combinedTargets,
    mode,
    adaptabilityTargets,
    sustainabilityTargets,
    autoSuggestedTargets,
    dismissedSuggestedIds,
    retainedRedPositionIds,
    cskhFocus,
    bhytFocus,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : undefined,
  };
}

/**
 * Xây dựng bản ghi `StaffOrientationConfig` chuẩn hóa khi lưu từ Dashboard Quản lý hoặc API.
 */
export function buildOrientationConfigFromInput(
  input: {
    adaptabilityTargets?: CrossTrainingTargetItem[];
    sustainabilityTargets?: CrossTrainingTargetItem[];
    autoSuggestedTargets?: CrossTrainingTargetItem[];
    dismissedSuggestedIds?: string[];
    retainedRedPositionIds?: string[];
    targets?: CrossTrainingTargetItem[];
    mode?: "explore" | "specialize";
    cskhFocus?: boolean;
    bhytFocus?: boolean;
    positionId?: string;
    positionName?: string;
  },
  existing?: StaffOrientationConfig | null,
): StaffOrientationConfig | null {
  const hasExplicitNewFields =
    Array.isArray(input.adaptabilityTargets) ||
    Array.isArray(input.sustainabilityTargets) ||
    Array.isArray(input.autoSuggestedTargets) ||
    Array.isArray(input.dismissedSuggestedIds) ||
    Array.isArray(input.retainedRedPositionIds);

  let adaptabilityTargets: CrossTrainingTargetItem[] = [];
  let sustainabilityTargets: CrossTrainingTargetItem[] = [];

  if (hasExplicitNewFields) {
    adaptabilityTargets = Array.isArray(input.adaptabilityTargets)
      ? dedupeOrientationTargets(input.adaptabilityTargets)
      : existing?.adaptabilityTargets || [];
    sustainabilityTargets = Array.isArray(input.sustainabilityTargets)
      ? dedupeOrientationTargets(input.sustainabilityTargets)
      : existing?.sustainabilityTargets || [];
  } else {
    const legacyList = Array.isArray(input.targets)
      ? dedupeOrientationTargets(input.targets)
      : input.positionId && input.positionName
        ? dedupeOrientationTargets([
            { positionId: input.positionId, positionName: input.positionName },
          ])
        : [];
    const legacyMode: "explore" | "specialize" =
      input.mode === "explore" || input.mode === "specialize"
        ? input.mode
        : legacyList.length > 1
          ? "explore"
          : "specialize";
    if (legacyMode === "specialize") {
      sustainabilityTargets = legacyList;
    } else {
      adaptabilityTargets = legacyList;
    }
  }

  const manualIds = new Set([
    ...adaptabilityTargets.map((t) => t.positionId),
    ...sustainabilityTargets.map((t) => t.positionId),
  ]);
  const rawDismissed = Array.isArray(input.dismissedSuggestedIds)
    ? input.dismissedSuggestedIds
    : existing?.dismissedSuggestedIds || [];
  const dismissedSuggestedIds = Array.from(
    new Set(
      rawDismissed
        .map((x) => String(x || "").trim())
        .filter((id) => Boolean(id) && !manualIds.has(id)),
    ),
  );
  const dismissedSet = new Set(dismissedSuggestedIds);

  const rawAutoSuggested = Array.isArray(input.autoSuggestedTargets)
    ? dedupeOrientationTargets(input.autoSuggestedTargets)
    : existing?.autoSuggestedTargets || [];
  const autoSuggestedTargets = rawAutoSuggested
    .filter((t) => !manualIds.has(t.positionId) && !dismissedSet.has(t.positionId))
    .slice(0, 2);

  const combinedTargets = dedupeOrientationTargets([
    ...adaptabilityTargets,
    ...sustainabilityTargets,
    ...autoSuggestedTargets,
  ]);
  const combinedIdSet = new Set(combinedTargets.map((t) => t.positionId));

  const rawRetained = Array.isArray(input.retainedRedPositionIds)
    ? input.retainedRedPositionIds
    : existing?.retainedRedPositionIds || [];
  const retainedRedPositionIds = Array.from(
    new Set(
      rawRetained
        .map((x) => String(x || "").trim())
        .filter((id) => Boolean(id) && combinedIdSet.has(id)),
    ),
  );

  const cskhFocus =
    typeof input.cskhFocus === "boolean"
      ? input.cskhFocus
      : Boolean(existing?.cskhFocus);
  const bhytFocus =
    typeof input.bhytFocus === "boolean"
      ? input.bhytFocus
      : existing?.bhytFocus ?? true;

  if (
    adaptabilityTargets.length === 0 &&
    sustainabilityTargets.length === 0 &&
    autoSuggestedTargets.length === 0 &&
    dismissedSuggestedIds.length === 0 &&
    retainedRedPositionIds.length === 0 &&
    !cskhFocus &&
    bhytFocus
  ) {
    return null;
  }

  const mode: "explore" | "specialize" =
    sustainabilityTargets.length > 0 &&
    adaptabilityTargets.length === 0 &&
    autoSuggestedTargets.length === 0
      ? "specialize"
      : "explore";

  return {
    positionId: combinedTargets[0]?.positionId || "",
    positionName: combinedTargets[0]?.positionName || "",
    targets: combinedTargets,
    mode,
    adaptabilityTargets,
    sustainabilityTargets,
    autoSuggestedTargets,
    dismissedSuggestedIds,
    retainedRedPositionIds,
    cskhFocus,
    bhytFocus,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Cân đối số lượng tình huống cần phân bổ cho 2 mảng trong bộ câu hỏi tuần (mỗi batch AI 8 câu, tổng bộ chuẩn 24 câu):
 * - Chỉ bật Đánh giá đa vị trí (Tính thích ứng): tối đa 4–5 câu (tùy số vị trí)
 * - Chỉ bật Chuyên sâu (Khả năng bền vững): tối đa 3–4 câu
 * - Bật đồng thời cả 2 mảng: tự cân đối 2–3 câu Thích ứng + 2–3 câu Bền vững (tổng <= 6 câu để vẫn giữ chỗ cho nền tảng, BHYT & CSKH).
 */
export function computeOrientationQuestionBudgets(
  adaptabilityCount: number,
  sustainabilityCount: number,
): { maxAdaptability: number; maxSustainability: number } {
  const hasAdapt = adaptabilityCount > 0;
  const hasSust = sustainabilityCount > 0;

  if (!hasAdapt && !hasSust) {
    return { maxAdaptability: 0, maxSustainability: 0 };
  }
  if (hasAdapt && hasSust) {
    return {
      maxAdaptability: Math.min(3, Math.max(2, adaptabilityCount)),
      maxSustainability: Math.min(3, Math.max(2, sustainabilityCount)),
    };
  }
  if (hasAdapt) {
    return {
      maxAdaptability: Math.min(5, Math.max(2, adaptabilityCount * 2)),
      maxSustainability: 0,
    };
  }
  return {
    maxAdaptability: 0,
    maxSustainability: Math.min(4, Math.max(2, sustainabilityCount * 2)),
  };
}

/**
 * Chuẩn hóa tên vị trí để đối chiếu giữa câu hỏi đã lưu và danh mục vị trí phòng khám.
 */
function normalizePositionKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/^phong\s+kham\s+/i, "")
    .replace(/^khu\s+vuc\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getAllSelectedOrientationTargets(
  config?: StaffOrientationConfig | null,
): CrossTrainingTargetItem[] {
  if (!config) return [];
  return dedupeOrientationTargets([
    ...(config.sustainabilityTargets || []),
    ...(config.adaptabilityTargets || []),
    ...(config.autoSuggestedTargets || []),
  ]);
}

/**
 * [QWEN3] Đánh giá khách quan màu trạng thái từng vị trí (Xanh / Cam / Đỏ / Tím / Trung tính)
 * từ chuỗi lịch sử khảo sát nhiều đợt:
 * - Tím (purple): Vị trí mới Tổ Thẩm định gợi ý tự động thêm khi chưa đủ >= 2 đợt khảo sát.
 * - Trung tính (neutral): Vị trí Chủ dự án chọn nhưng chưa đủ >= 2 đợt khảo sát.
 * - Xanh (green): >= 2 đợt VÀ (điểm TB >= 3.5 HOẶC tăng trưởng rõ >= +0.35 với TB >= 3.2).
 * - Đỏ (red): >= 3 đợt liên tiếp VÀ (điểm TB < 3.0 HOẶC không cải thiện: TB < 3.2 và trendDelta <= +0.05) -> gợi ý bỏ chọn.
 * - Cam (orange): >= 2 đợt VÀ (điểm TB < 3.2 HOẶC đi ngang/giảm trendDelta <= 0).
 */
export function evaluatePositionFitStatuses(params: {
  allPositions: Array<{ id: string; name: string }>;
  orientation?: StaffOrientationConfig | null;
  primaryPositionName: string;
  surveys: Array<{
    id: string;
    weekKey: string;
    questions: Array<{ index?: number; positionName?: string }>;
  }>;
  responses: Array<{
    surveyId: string;
    questionIndex: number;
    bennerLevel: number;
  }>;
}): PositionFitStatus[] {
  const { allPositions, orientation, primaryPositionName, surveys, responses } = params;
  const adaptIds = new Set((orientation?.adaptabilityTargets || []).map((t) => t.positionId));
  const sustIds = new Set((orientation?.sustainabilityTargets || []).map((t) => t.positionId));
  const autoIds = new Set((orientation?.autoSuggestedTargets || []).map((t) => t.positionId));
  const retainedRedIds = new Set(orientation?.retainedRedPositionIds || []);

  // Ánh xạ tên vị trí -> positionId chuẩn
  const posByNormName = new Map<string, { id: string; name: string }>();
  for (const pos of allPositions) {
    posByNormName.set(normalizePositionKey(pos.name), pos);
  }
  const resolvePosition = (rawName: string): { id: string; name: string } | null => {
    const norm = normalizePositionKey(rawName);
    if (!norm) return null;
    const exact = posByNormName.get(norm);
    if (exact) return exact;
    for (const [key, val] of posByNormName.entries()) {
      if (key.includes(norm) || norm.includes(key)) {
        return val;
      }
    }
    return null;
  };

  // Ghép câu hỏi theo surveyId::questionIndex kèm weekKey
  const surveyMeta = new Map<string, string>();
  const questionPosMap = new Map<string, { positionId: string; positionName: string; weekKey: string }>();
  for (const sv of surveys) {
    surveyMeta.set(sv.id, sv.weekKey);
    (sv.questions || []).forEach((q, idx) => {
      const qIdx = typeof q.index === "number" ? q.index : idx;
      const rawPosName = (q.positionName || primaryPositionName || "").trim();
      const matched = resolvePosition(rawPosName);
      const positionId = matched?.id || `name:${normalizePositionKey(rawPosName)}`;
      const positionName = matched?.name || rawPosName;
      if (positionName) {
        questionPosMap.set(`${sv.id}::${qIdx}`, {
          positionId,
          positionName,
          weekKey: sv.weekKey,
        });
      }
    });
  }

  // Gom thống kê theo từng vị trí & từng tuần (đợt khảo sát)
  const statsByPos = new Map<
    string,
    {
      positionId: string;
      positionName: string;
      totalSum: number;
      totalCount: number;
      byWeek: Map<string, { sum: number; count: number }>;
    }
  >();

  for (const r of responses) {
    if (!r.bennerLevel || r.bennerLevel <= 0) continue;
    const meta = questionPosMap.get(`${r.surveyId}::${r.questionIndex}`);
    if (!meta) continue;
    let entry = statsByPos.get(meta.positionId);
    if (!entry) {
      entry = {
        positionId: meta.positionId,
        positionName: meta.positionName,
        totalSum: 0,
        totalCount: 0,
        byWeek: new Map(),
      };
      statsByPos.set(meta.positionId, entry);
    }
    entry.totalSum += r.bennerLevel;
    entry.totalCount += 1;
    const wk = entry.byWeek.get(meta.weekKey) || { sum: 0, count: 0 };
    wk.sum += r.bennerLevel;
    wk.count += 1;
    entry.byWeek.set(meta.weekKey, wk);
  }

  // Danh sách vị trí cần đánh giá: toàn bộ vị trí đã chọn (Khối 1 + Khối 2 + Tím) + mọi vị trí từng có mẫu khảo sát
  const candidateMap = new Map<string, { positionId: string; positionName: string }>();
  for (const t of getAllSelectedOrientationTargets(orientation)) {
    candidateMap.set(t.positionId, t);
  }
  for (const [posId, st] of statsByPos.entries()) {
    if (!candidateMap.has(posId)) {
      candidateMap.set(posId, { positionId: posId, positionName: st.positionName });
    }
  }

  const results: PositionFitStatus[] = [];

  for (const cand of candidateMap.values()) {
    const st = statsByPos.get(cand.positionId);
    const isLongTermTarget = sustIds.has(cand.positionId);
    const isAdaptabilityTarget = adaptIds.has(cand.positionId);
    const isAutoSuggested = autoIds.has(cand.positionId);
    const retainedDespiteRed = retainedRedIds.has(cand.positionId);

    if (!st || st.totalCount === 0) {
      results.push({
        positionId: cand.positionId,
        positionName: cand.positionName,
        color: isAutoSuggested ? "purple" : "neutral",
        avgScore: 0,
        sampleCount: 0,
        surveyRounds: 0,
        trendDelta: 0,
        isLongTermTarget,
        isAdaptabilityTarget,
        isAutoSuggested,
        retainedDespiteRed,
        suggestUnselect: false,
        reason: isAutoSuggested
          ? "Vị trí mới do Tổ Thẩm định gợi ý tự động thêm — chờ kiểm chứng từ kỳ khảo sát kế tiếp."
          : "Chưa có mẫu khảo sát ở vị trí này — hệ thống sẽ bắt đầu đo từ kỳ kế tiếp.",
      });
      continue;
    }

    const weekEntries = Array.from(st.byWeek.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val.sum / val.count);
    const surveyRounds = weekEntries.length;
    const avgScore = Math.round((st.totalSum / st.totalCount) * 100) / 100;
    let trendDelta = 0;
    if (surveyRounds >= 2) {
      const latestAvg = weekEntries[surveyRounds - 1];
      const earlierAvg =
        weekEntries.slice(0, surveyRounds - 1).reduce((a, b) => a + b, 0) /
        (surveyRounds - 1);
      trendDelta = Math.round((latestAvg - earlierAvg) * 100) / 100;
    }

    let color: PositionFitColor = "neutral";
    let suggestUnselect = false;
    let reason = "";

    if (surveyRounds < 2) {
      color = isAutoSuggested ? "purple" : "neutral";
      reason = isAutoSuggested
        ? `Vị trí gợi ý mới (${avgScore}/5 trên 1 đợt) — cần thêm 1 đợt nữa để chốt độ phù hợp.`
        : `Đang thu thập dữ liệu (${avgScore}/5 trên 1 đợt, ${st.totalCount} câu) — cần tối thiểu 2 đợt để kết luận.`;
    } else if (
      surveyRounds >= 3 &&
      (avgScore < 3.0 || (avgScore < 3.2 && trendDelta <= 0.05))
    ) {
      color = "red";
      suggestUnselect = true;
      reason = `Không cải thiện sau ${surveyRounds} đợt liên tiếp (TB ${avgScore}/5, xu hướng ${trendDelta >= 0 ? "+" : ""}${trendDelta}) — gợi ý Chủ dự án bỏ chọn vị trí này.`;
    } else if (avgScore >= 3.5 || (avgScore >= 3.2 && trendDelta >= 0.35)) {
      color = "green";
      reason = `Phù hợp rõ qua ${surveyRounds} đợt (TB ${avgScore}/5, xu hướng ${trendDelta >= 0 ? "+" : ""}${trendDelta}) — nên tiếp tục focus phát triển.`;
    } else if (avgScore < 3.2 || trendDelta <= 0) {
      color = "orange";
      reason = `Chưa cải thiện qua ${surveyRounds} đợt (TB ${avgScore}/5, xu hướng ${trendDelta >= 0 ? "+" : ""}${trendDelta}) — cần theo dõi thêm 1 đợt trước khi quyết định.`;
    } else if (avgScore >= 3.35) {
      color = "green";
      reason = `Đáp ứng tốt & có tiến triển qua ${surveyRounds} đợt (TB ${avgScore}/5, +${trendDelta}).`;
    } else {
      color = "neutral";
      reason = `Đang tiến triển bước đầu qua ${surveyRounds} đợt (TB ${avgScore}/5, +${trendDelta}).`;
    }

    results.push({
      positionId: cand.positionId,
      positionName: cand.positionName,
      color,
      avgScore,
      sampleCount: st.totalCount,
      surveyRounds,
      trendDelta,
      isLongTermTarget,
      isAdaptabilityTarget,
      isAutoSuggested,
      retainedDespiteRed,
      suggestUnselect,
      reason,
    });
  }

  const colorOrder: Record<PositionFitColor, number> = {
    green: 0,
    purple: 1,
    orange: 2,
    neutral: 3,
    red: 4,
  };
  return results.sort((a, b) => {
    if (a.isLongTermTarget !== b.isLongTermTarget) return a.isLongTermTarget ? -1 : 1;
    if (colorOrder[a.color] !== colorOrder[b.color]) {
      return colorOrder[a.color] - colorOrder[b.color];
    }
    return b.avgScore - a.avgScore;
  });
}

export type PositionFocusStage = "exploration" | "emerging_focus" | "deep_focus";

export interface FocusStageSummary {
  stage: PositionFocusStage;
  label: string;
  targetFocusSharePercent: number;
  completedWeeks: number;
  focusPositionNames: string[];
}

export interface DynamicPositionQuestionAllocation {
  positionId: string;
  positionName: string;
  questionCount: number;
  color: PositionFitColor;
  isLongTermTarget: boolean;
  isAutoSuggested: boolean;
  isFocusSuitable?: boolean;
  focusDepth: "deep_sustainability" | "exploratory_verify" | "red_recheck" | "balanced";
}

/**
 * [QWEN3] Xác định giai đoạn focus lũy tiến theo số tuần khảo sát đã tích lũy:
 * - Tuần 1–2 (`completedWeeks < 2`) hoặc chưa lộ vị trí phù hợp: Thăm dò đa vị trí cân bằng.
 * - Tuần 3–4 (`completedWeeks 2..3`) khi đã có vị trí phù hợp (Xanh / Mục tiêu lâu dài / Tổ Thẩm định gợi ý): Focus ~65–70%.
 * - Tuần 5+ (`completedWeeks >= 4`) khi đã có vị trí phù hợp: Focus sâu ~75–85% (ưu tiên deep_sustainability).
 */
export function resolveProgressiveFocusStage(params: {
  completedSurveyWeeks?: number;
  fitStatuses?: PositionFitStatus[];
  focusPositionNames: string[];
}): FocusStageSummary {
  const maxFitRounds = (params.fitStatuses || []).reduce(
    (max, st) => Math.max(max, st.surveyRounds || 0),
    0,
  );
  const completedWeeks = Math.max(params.completedSurveyWeeks ?? 0, maxFitRounds);
  const hasFocusTargets = params.focusPositionNames.length > 0;

  if (completedWeeks >= 4 && hasFocusTargets) {
    return {
      stage: "deep_focus",
      label: `Focus sâu nhóm phù hợp (~75–85% • sau ${completedWeeks} kỳ)`,
      targetFocusSharePercent: 80,
      completedWeeks,
      focusPositionNames: params.focusPositionNames,
    };
  }
  if (completedWeeks >= 2 && hasFocusTargets) {
    return {
      stage: "emerging_focus",
      label: `Đang focus nhóm phù hợp (~65–70% • sau ${completedWeeks} kỳ)`,
      targetFocusSharePercent: 68,
      completedWeeks,
      focusPositionNames: params.focusPositionNames,
    };
  }
  return {
    stage: "exploration",
    label:
      completedWeeks > 0
        ? `Thăm dò đa vị trí (${completedWeeks} kỳ • chờ lộ vị trí phù hợp)`
        : "Thăm dò đa vị trí (Tuần 1–2)",
    targetFocusSharePercent: 0,
    completedWeeks,
    focusPositionNames: params.focusPositionNames,
  };
}

/**
 * [QWEN3] Phân bổ 100% câu hỏi tuần xoay quanh tập đa vị trí khảo sát của từng cá nhân,
 * tự động focus lũy tiến theo số tuần đã khảo sát (không chốt cứng vị trí chính):
 * - Tuần 1–2 (hoặc chưa lộ vị trí phù hợp): phân bổ cân bằng để thăm dò đa vị trí.
 * - Tuần 3–4 (khi đã lộ vị trí Xanh / Mục tiêu lâu dài / Tổ Thẩm định gợi ý phù hợp): dồn ~65–70% vào nhóm phù hợp.
 * - Tuần 5+: dồn sâu ~75–85% câu hỏi (`deep_sustainability`) vào nhóm phù hợp; vị trí Cam/Đỏ còn giữ chỉ còn 1–2 câu theo dõi gọn.
 */
export function computeDynamicPositionQuestionPlan(params: {
  selectedTargets: CrossTrainingTargetItem[];
  sustainabilityIds: Set<string>;
  autoSuggestedIds: Set<string>;
  fitStatuses?: PositionFitStatus[];
  recommendedPositionIds?: Set<string>;
  completedSurveyWeeks?: number;
  totalQuestions: number;
}): DynamicPositionQuestionAllocation[] {
  const {
    selectedTargets,
    sustainabilityIds,
    autoSuggestedIds,
    fitStatuses = [],
    recommendedPositionIds,
    completedSurveyWeeks,
    totalQuestions,
  } = params;
  if (selectedTargets.length === 0 || totalQuestions <= 0) return [];

  const statusMap = new Map<string, PositionFitStatus>();
  for (const st of fitStatuses) {
    statusMap.set(st.positionId, st);
  }

  const items = selectedTargets.map((t) => {
    const st = statusMap.get(t.positionId);
    const isLongTermTarget = sustainabilityIds.has(t.positionId);
    const isAutoSuggested = autoSuggestedIds.has(t.positionId);
    const isRecommended = Boolean(recommendedPositionIds?.has(t.positionId));
    const color: PositionFitColor = st?.color || (isAutoSuggested ? "purple" : "neutral");
    const isFocusSuitable =
      color !== "red" && (color === "green" || isLongTermTarget || isRecommended);

    let weight = 1.6;
    let focusDepth: DynamicPositionQuestionAllocation["focusDepth"] = "balanced";

    if (color === "red") {
      weight = 0.6;
      focusDepth = "red_recheck";
    } else if (isLongTermTarget && color === "green") {
      weight = 3.2;
      focusDepth = "deep_sustainability";
    } else if (color === "green" || (isRecommended && color !== "orange")) {
      weight = 2.6;
      focusDepth = "deep_sustainability";
    } else if (isLongTermTarget) {
      weight = 2.3;
      focusDepth = "deep_sustainability";
    } else if (color === "purple" || isAutoSuggested) {
      weight = 1.9;
      focusDepth = "exploratory_verify";
    } else if (color === "orange") {
      weight = 1.5;
      focusDepth = "balanced";
    }

    return {
      positionId: t.positionId,
      positionName: t.positionName,
      color,
      isLongTermTarget,
      isAutoSuggested,
      isFocusSuitable,
      focusDepth,
      weight,
      questionCount: 0,
    };
  });

  // 1. Nếu chỉ có 1 vị trí duy nhất -> dồn 100% vào vị trí đó
  if (items.length === 1) {
    return [
      {
        positionId: items[0].positionId,
        positionName: items[0].positionName,
        questionCount: totalQuestions,
        color: items[0].color,
        isLongTermTarget: items[0].isLongTermTarget,
        isAutoSuggested: items[0].isAutoSuggested,
        isFocusSuitable: items[0].isFocusSuitable,
        focusDepth: items[0].focusDepth,
      },
    ];
  }

  const focusItems = items.filter((i) => i.isFocusSuitable);
  const nonFocusItems = items.filter((i) => !i.isFocusSuitable);
  const focusStage = resolveProgressiveFocusStage({
    completedSurveyWeeks,
    fitStatuses,
    focusPositionNames: focusItems.map((i) => i.positionName),
  });

  // 2. Chế độ Focus lũy tiến (Tuần 3–4: ~68%, Tuần 5+: ~80%) khi có đồng thời nhóm phù hợp & nhóm theo dõi/thăm dò
  if (
    (focusStage.stage === "emerging_focus" || focusStage.stage === "deep_focus") &&
    focusItems.length > 0 &&
    nonFocusItems.length > 0
  ) {
    const nonFocusCapPerItem = focusStage.stage === "deep_focus" ? 2 : 3;
    const minNonFocusTotal = nonFocusItems.length;
    const desiredFocusBudget = Math.round(
      (totalQuestions * focusStage.targetFocusSharePercent) / 100,
    );
    const maxNonFocusBudget = Math.min(
      nonFocusItems.length * nonFocusCapPerItem,
      Math.max(minNonFocusTotal, totalQuestions - desiredFocusBudget),
    );
    const nonFocusBudget = Math.min(
      maxNonFocusBudget,
      Math.max(minNonFocusTotal, totalQuestions - desiredFocusBudget),
    );
    const focusBudget = Math.max(focusItems.length, totalQuestions - nonFocusBudget);

    const allocateGroup = (group: typeof items, budget: number, maxCapPerItem?: number) => {
      if (group.length === 0 || budget <= 0) return;
      const sumW = group.reduce((acc, i) => acc + i.weight, 0) || 1;
      for (const item of group) {
        const raw = Math.floor((budget * item.weight) / sumW);
        const capped = maxCapPerItem ? Math.min(maxCapPerItem, raw) : raw;
        item.questionCount = Math.max(1, capped);
      }
      let sum = group.reduce((acc, i) => acc + i.questionCount, 0);
      const addOrder = [...group].sort((a, b) => b.weight - a.weight);
      let idx = 0;
      while (sum < budget && idx < budget * 4) {
        const cand = addOrder[idx % addOrder.length];
        if (!maxCapPerItem || cand.questionCount < maxCapPerItem) {
          cand.questionCount += 1;
          sum += 1;
        }
        idx += 1;
      }
      const trimOrder = [...group].sort((a, b) => a.weight - b.weight);
      idx = 0;
      while (sum > budget && idx < budget * 4) {
        const cand = trimOrder[idx % trimOrder.length];
        if (cand.questionCount > 1) {
          cand.questionCount -= 1;
          sum -= 1;
        }
        idx += 1;
      }
    };

    allocateGroup(focusItems, focusBudget);
    allocateGroup(nonFocusItems, totalQuestions - focusItems.reduce((a, b) => a + b.questionCount, 0), nonFocusCapPerItem);

    // Đảm bảo tổng cuối cùng khớp chính xác totalQuestions
    let grandSum = items.reduce((acc, i) => acc + i.questionCount, 0);
    const focusAddOrder = [...focusItems].sort((a, b) => b.weight - a.weight);
    let guard = 0;
    while (grandSum < totalQuestions && focusAddOrder.length > 0 && guard < totalQuestions * 2) {
      focusAddOrder[guard % focusAddOrder.length].questionCount += 1;
      grandSum += 1;
      guard += 1;
    }
    const allTrimOrder = [...nonFocusItems, ...focusItems].sort((a, b) => a.weight - b.weight);
    guard = 0;
    while (grandSum > totalQuestions && allTrimOrder.length > 0 && guard < totalQuestions * 2) {
      const cand = allTrimOrder[guard % allTrimOrder.length];
      if (cand.questionCount > 1) {
        cand.questionCount -= 1;
        grandSum -= 1;
      }
      guard += 1;
    }

    return items.map((i) => ({
      positionId: i.positionId,
      positionName: i.positionName,
      questionCount: i.questionCount,
      color: i.color,
      isLongTermTarget: i.isLongTermTarget,
      isAutoSuggested: i.isAutoSuggested,
      isFocusSuitable: i.isFocusSuitable,
      focusDepth: i.focusDepth,
    }));
  }

  // 3. Giai đoạn thăm dò (Tuần 1–2) hoặc toàn bộ cùng 1 nhóm: phân bổ cân bằng theo trọng số
  let remaining = totalQuestions;
  const nonRedItems = items.filter((i) => i.color !== "red");
  const redItems = items.filter((i) => i.color === "red");

  if (nonRedItems.length > 0 && redItems.length > 0) {
    const redCapPerPos = totalQuestions >= 16 ? 3 : 2;
    for (const r of redItems) {
      const alloc = Math.min(redCapPerPos, Math.max(1, Math.floor(remaining / (items.length + 1))));
      r.questionCount = alloc;
      remaining -= alloc;
    }
  }

  const activePool = nonRedItems.length > 0 ? nonRedItems : items;
  const totalWeight = activePool.reduce((acc, item) => acc + item.weight, 0) || 1;

  for (const item of activePool) {
    const raw = Math.floor((remaining * item.weight) / totalWeight);
    const minFloor =
      item.color === "purple" && totalQuestions >= activePool.length * 3 ? 3 : 1;
    item.questionCount = Math.max(minFloor, raw);
  }

  let currentSum = items.reduce((acc, i) => acc + i.questionCount, 0);
  const priorityOrder = [...activePool].sort((a, b) => b.weight - a.weight);
  let cursor = 0;
  while (currentSum < totalQuestions && priorityOrder.length > 0) {
    priorityOrder[cursor % priorityOrder.length].questionCount += 1;
    currentSum += 1;
    cursor += 1;
  }
  const trimOrder = [...activePool].sort((a, b) => a.weight - b.weight);
  cursor = 0;
  while (currentSum > totalQuestions && trimOrder.length > 0) {
    const candidate = trimOrder[cursor % trimOrder.length];
    if (candidate.questionCount > 1) {
      candidate.questionCount -= 1;
      currentSum -= 1;
    }
    cursor += 1;
    if (cursor > totalQuestions * 4) break;
  }

  return items.map((i) => ({
    positionId: i.positionId,
    positionName: i.positionName,
    questionCount: i.questionCount,
    color: i.color,
    isLongTermTarget: i.isLongTermTarget,
    isAutoSuggested: i.isAutoSuggested,
    isFocusSuitable: i.isFocusSuitable,
    focusDepth: i.focusDepth,
  }));
}

/**
 * Gộp tối đa 2 vị trí gợi ý mới (màu Tím) từ Tổ Thẩm định vào cấu hình định hướng của nhân sự,
 * tôn trọng tuyệt đối các vị trí Chủ dự án đã chọn sẵn hoặc đã chủ động bấm × bỏ chọn.
 */
export function mergeAutoSuggestedTargets(
  existing: StaffOrientationConfig | null | undefined,
  suggestions: CrossTrainingTargetItem[],
  maxAutoSuggestions = 2,
): StaffOrientationConfig | null {
  const adapt = existing?.adaptabilityTargets || [];
  const sust = existing?.sustainabilityTargets || [];
  const manualIds = new Set([...adapt.map((t) => t.positionId), ...sust.map((t) => t.positionId)]);
  const dismissedSet = new Set(existing?.dismissedSuggestedIds || []);

  const mergedAuto = dedupeOrientationTargets([
    ...(existing?.autoSuggestedTargets || []),
    ...suggestions,
  ])
    .filter((t) => !manualIds.has(t.positionId) && !dismissedSet.has(t.positionId))
    .slice(0, maxAutoSuggestions);

  return buildOrientationConfigFromInput(
    {
      adaptabilityTargets: adapt,
      sustainabilityTargets: sust,
      autoSuggestedTargets: mergedAuto,
      dismissedSuggestedIds: existing?.dismissedSuggestedIds || [],
      retainedRedPositionIds: existing?.retainedRedPositionIds || [],
      cskhFocus: existing?.cskhFocus,
      bhytFocus: existing?.bhytFocus,
    },
    existing || null,
  );
}
