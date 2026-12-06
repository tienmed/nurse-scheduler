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
  /** Mảng 2 — Chuyên sâu: đánh giá khả năng bền vững với những vị trí này trong tương lai */
  sustainabilityTargets: CrossTrainingTargetItem[];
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

  const combinedTargets = dedupeOrientationTargets([
    ...adaptabilityTargets,
    ...sustainabilityTargets,
  ]);

  const cskhFocus = Boolean(obj.cskhFocus);
  // Mặc định bật mảng BHYT (true) nếu chưa từng tắt thủ công
  const bhytFocus = typeof obj.bhytFocus === "boolean" ? obj.bhytFocus : true;
  if (
    adaptabilityTargets.length === 0 &&
    sustainabilityTargets.length === 0 &&
    !cskhFocus &&
    bhytFocus
  ) {
    return null;
  }

  const mode: "explore" | "specialize" =
    sustainabilityTargets.length > 0 && adaptabilityTargets.length === 0
      ? "specialize"
      : "explore";

  return {
    positionId: combinedTargets[0]?.positionId || "",
    positionName: combinedTargets[0]?.positionName || "",
    targets: combinedTargets,
    mode,
    adaptabilityTargets,
    sustainabilityTargets,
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
    Array.isArray(input.sustainabilityTargets);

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

  const combinedTargets = dedupeOrientationTargets([
    ...adaptabilityTargets,
    ...sustainabilityTargets,
  ]);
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
    !cskhFocus &&
    bhytFocus
  ) {
    return null;
  }

  const mode: "explore" | "specialize" =
    sustainabilityTargets.length > 0 && adaptabilityTargets.length === 0
      ? "specialize"
      : "explore";

  return {
    positionId: combinedTargets[0]?.positionId || "",
    positionName: combinedTargets[0]?.positionName || "",
    targets: combinedTargets,
    mode,
    adaptabilityTargets,
    sustainabilityTargets,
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
