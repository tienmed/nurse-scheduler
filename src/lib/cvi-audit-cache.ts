import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  classifyPositionGroup,
  isStrategicQuestion,
  shuffleOptionsDeterministic,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyTier,
  QuestionCviAudit,
} from "@/lib/types";

const MAX_CVI_CACHE_SIZE = 2000;
const MAX_VERIFIED_POOL_SIZE = 3000;

export const DEFAULT_VERIFIED_BANK_PATH = path.join(
  process.cwd(),
  "data",
  "cvi-verified-question-bank.json",
);

interface VerifiedPoolEntry {
  primaryGroup: string;
  normalizedScenario: string;
  isStrategic: boolean;
  targetTier: CompetencyTier;
  question: CompetencyQuestion;
  iCvi: number;
  auditedAt: string;
}

const cviAuditCache = new Map<string, QuestionCviAudit>();
const verifiedQuestionPool = new Map<string, VerifiedPoolEntry>();
let cacheHits = 0;
let cacheMisses = 0;

/**
 * [QWEN3] Chuẩn hóa văn bản tiếng Việt phục vụ băm cache CVI bất biến dấu câu & khoảng trắng thừa.
 */
export function normalizeCviText(text: string): string {
  return String(text || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * [QWEN3] Tạo khóa SHA-256 theo nội dung câu hỏi bất biến thứ tự 5 phương án trả lời.
 * Giúp hit cache 100% giữa nhiều nhân sự dù `shuffleOptionsDeterministic` đảo vị trí phương án.
 */
export function buildQuestionCviCacheKey(
  primaryGroup: string,
  question: Pick<CompetencyQuestion, "scenario" | "prompt" | "options">,
): string {
  const groupKey = String(primaryGroup || "").trim().toLowerCase();
  const scenarioKey = normalizeCviText(question.scenario);
  const promptKey = normalizeCviText(question.prompt);
  const sortedNormalizedOptions = (question.options || [])
    .map((option) => normalizeCviText(option.text))
    .sort();
  const payload = `${groupKey}|${scenarioKey}|${promptKey}|${sortedNormalizedOptions.join("||")}`;
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

/**
 * [QWEN3] Chỉ cho phép lưu cache những câu hỏi đạt chuẩn I-CVI >= 0.83, đủ 6/6 chuyên gia phản hồi,
 * không bị Red-Team chặn/lưu ý, và có bằng chứng thẩm định (>= 5 chuyên gia có evidence >= 30 ký tự).
 */
export function isCacheablePassedCviAudit(
  audit: QuestionCviAudit | undefined,
): boolean {
  if (!audit) return false;
  if (audit.status !== "passed") return false;
  if (audit.passed !== true) return false;
  if (typeof audit.iCvi !== "number" || audit.iCvi < 0.83) return false;
  if ((audit.totalResponded ?? 0) < 6) return false;
  if (audit.coreAllApproved !== true) return false;
  if (audit.redTeamBlocked) return false;
  if ((audit.redTeamSeverity ?? "none") !== "none") return false;
  if (!Array.isArray(audit.expertScores) || audit.expertScores.length < 6) {
    return false;
  }

  const evidencedExperts = audit.expertScores.filter(
    (item) =>
      typeof item?.evidence === "string" && item.evidence.trim().length >= 30,
  ).length;

  return evidencedExperts >= 5;
}

/**
 * [QWEN3] Chuẩn hóa hoặc suy luận tầng năng lực (1..4) cho câu hỏi khảo sát:
 * - Tier 1 (Nền tảng, Benner 1-2): Quy trình cơ bản, nhận diện dấu hiệu an toàn thiết yếu, EBP cơ bản hằng ngày.
 * - Tier 2 (Vững tay nghề, Benner 2.5-3.5): Tình huống phát sinh thường gặp, phối hợp liên phòng, chỉ dẫn người mới vào làm.
 * - Tier 3 (Thành thạo, Benner 3.5-4.5): Đa biến cố giờ cao điểm, ưu tiên an toàn/cấp cứu, kèm cặp luân chuyển/đào tạo chéo.
 * - Tier 4 (Chuyên gia & Cố vấn, Benner >= 4.5): Quản trị chất lượng PDCA, sự cố hệ thống, vai trò EBP Mentor hỗ trợ đa vị trí.
 */
export function inferQuestionCompetencyTier(
  question: Pick<
    CompetencyQuestion,
    "targetTier" | "scenario" | "prompt" | "sourceRef" | "domainCode"
  >,
): CompetencyTier {
  const explicit = Number(question?.targetTier);
  if (explicit === 1 || explicit === 2 || explicit === 3 || explicit === 4) {
    return explicit;
  }
  const text = `${question?.scenario || ""} ${question?.prompt || ""} ${question?.sourceRef || ""}`
    .toLowerCase();

  if (
    /ebp mentor|cố vấn|pdca|chuẩn hóa quy trình|cải tiến hệ thống|toàn phòng khám|xuất toán|giám sát chuyên môn|tự đánh giá|báo cáo ban giám đốc|23 tiêu chí|25 tiêu chuẩn|tham mưu|đa vị trí/.test(
      text,
    )
  ) {
    return 4;
  }
  if (
    /luân chuyển|đào tạo chéo|kiêm nhiệm|đa biến cố|phản vệ|cấp cứu|sự cố y khoa|quá tải|ưu tiên an toàn|khẩn cấp|chuyển nhịp|hỗ trợ liên phòng|báo động/.test(
      text,
    )
  ) {
    return 3;
  }
  if (
    /cơ bản|quy trình chuẩn|bước chuẩn bị|nhận diện dấu hiệu|thói quen|vệ sinh tay|đo huyết áp|sàng lọc đầu vào|tập sự|nền tảng|mới vào nghề/.test(
      text,
    )
  ) {
    return 1;
  }
  return 2;
}

function computeTierPriorityRank(
  entryTier: CompetencyTier,
  targetTier?: CompetencyTier,
): number {
  if (!targetTier) return 0;
  if (entryTier === targetTier) return 0;
  if (targetTier < 4 && entryTier === targetTier + 1) return 1;
  if (entryTier === targetTier - 1) return 2;
  return 2 + Math.abs(entryTier - targetTier);
}

const POTENTIAL_CROSS_POSITION_GROUPS: Record<string, string[]> = {
  phong_kham: ["thu_thuat", "sieu_am", "ksk"],
  thu_thuat: ["phong_kham", "cap_cuu", "sieu_am"],
  sinh_hieu: ["ecg", "cap_cuu", "ksk"],
  ecg: ["sinh_hieu", "cap_cuu", "sieu_am"],
  cap_cuu: ["sinh_hieu", "ecg", "thu_thuat"],
  sieu_am: ["phong_kham", "ecg", "ksk"],
  ksk: ["sinh_hieu", "phong_kham", "tiep_nhan"],
  tiep_nhan: ["ksk", "khnv"],
  khnv: ["ksk", "tiep_nhan"],
  noi_soi_tmh: ["thu_thuat", "phong_kham"],
  san_phu: [],
  dieu_duong_tong_quat: [],
  thanh_trung: ["thu_thuat", "noi_soi_tmh", "khnv"],
};

/**
 * [QWEN3] Trả về danh sách 1-3 nhóm vị trí tiềm năng mở rộng phạm vi chuyên môn phù hợp nhất,
 * tuân thủ tuyệt đối ranh giới nghiệp vụ ngoại trú (tiep_nhan/khnv không sang lâm sàng/thủ thuật;
 * san_phu/dieu_duong_tong_quat ngoài PK giữ riêng).
 */
export function getPotentialCrossPositionGroups(primaryGroup: string): string[] {
  const key = String(primaryGroup || "").trim().toLowerCase();
  return [...(POTENTIAL_CROSS_POSITION_GROUPS[key] || [])];
}

function cloneCviAudit(audit: QuestionCviAudit): QuestionCviAudit {
  return {
    ...audit,
    expertScores: (audit.expertScores || []).map((score) => ({ ...score })),
  };
}

function cloneCompetencyQuestion(
  question: CompetencyQuestion,
): CompetencyQuestion {
  return {
    ...question,
    options: (question.options || []).map((option) => ({ ...option })),
    practicalLessonIds: Array.isArray(question.practicalLessonIds)
      ? [...question.practicalLessonIds]
      : undefined,
    cviAudit: question.cviAudit ? cloneCviAudit(question.cviAudit) : undefined,
  };
}

/**
 * [QWEN3] Đăng ký câu hỏi đã đạt chuẩn CVI 6/6 chuyên gia vào Kho tái sử dụng (Cross-Week & Cross-Staff).
 * Khử trùng theo (primaryGroup, normalizeCviText(scenario)), ưu tiên bản có I-CVI cao hơn hoặc mới hơn.
 */
export function registerVerifiedQuestionToPool(
  primaryGroup: string,
  question: CompetencyQuestion,
): boolean {
  const groupKey = String(primaryGroup || "").trim().toLowerCase();
  if (!groupKey || !question?.scenario) return false;
  if (!Array.isArray(question.options) || question.options.length === 0) {
    return false;
  }
  if (!isCacheablePassedCviAudit(question.cviAudit)) return false;

  const normalizedScenario = normalizeCviText(question.scenario);
  if (!normalizedScenario) return false;

  const poolKey = `${groupKey}::${normalizedScenario}`;
  const iCvi = question.cviAudit!.iCvi;
  const auditedAt = question.cviAudit!.auditedAt || "";
  const existing = verifiedQuestionPool.get(poolKey);

  if (existing) {
    const isBetter =
      iCvi > existing.iCvi ||
      (iCvi === existing.iCvi && auditedAt > existing.auditedAt);
    if (!isBetter) return false;
    verifiedQuestionPool.delete(poolKey);
  } else if (verifiedQuestionPool.size >= MAX_VERIFIED_POOL_SIZE) {
    const oldestKey = verifiedQuestionPool.keys().next().value;
    if (oldestKey !== undefined) {
      verifiedQuestionPool.delete(oldestKey);
    }
  }

  const tier = inferQuestionCompetencyTier(question);
  const cloned = cloneCompetencyQuestion(question);
  cloned.targetTier = tier;

  verifiedQuestionPool.set(poolKey, {
    primaryGroup: groupKey,
    normalizedScenario,
    isStrategic: isStrategicQuestion(question),
    targetTier: tier,
    question: cloned,
    iCvi,
    auditedAt,
  });
  return true;
}

/**
 * [QWEN3] Rút câu hỏi đạt chuẩn CVI 6/6 chuyên gia từ Kho tái sử dụng:
 * - Khớp đúng `primaryGroup` (hoặc `allowedGroups`), tách bạch câu năng lực và câu chiến lược.
 * - Loại trừ tuyệt đối 100% kịch bản trong `excludeScenarios` (chống lặp trên cùng 1 nhân sự).
 * - Ưu tiên điền đều các miền trong `neededDomains` trước, xáo trộn độc lập 5 phương án theo (staffId, weekKey, scenario).
 */
export function pickVerifiedReusableQuestions(params: {
  primaryGroup: string;
  allowedGroups?: string[];
  neededDomains?: CompetencyDomainCode[];
  excludeScenarios?: string[];
  limit: number;
  staffId: string;
  weekKey: string;
  isStrategic?: boolean;
  primaryPositionName?: string;
  targetTier?: CompetencyTier;
  sourceRefPattern?: RegExp;
}): CompetencyQuestion[] {
  const limit = Math.max(0, Math.floor(params.limit || 0));
  if (limit === 0 || verifiedQuestionPool.size === 0) return [];

  const primaryGroupKey = String(params.primaryGroup || "").trim().toLowerCase();
  const groupSet = new Set<string>();
  if (Array.isArray(params.allowedGroups) && params.allowedGroups.length > 0) {
    for (const g of params.allowedGroups) {
      const norm = String(g || "").trim().toLowerCase();
      if (norm) groupSet.add(norm);
    }
  }
  if (primaryGroupKey) {
    groupSet.add(primaryGroupKey);
  }
  if (groupSet.size === 0) return [];

  const wantStrategic = Boolean(params.isStrategic);
  const excludedSet = new Set<string>(
    (params.excludeScenarios || []).map(normalizeCviText).filter(Boolean),
  );

  const candidates: VerifiedPoolEntry[] = [];
  for (const entry of verifiedQuestionPool.values()) {
    if (!groupSet.has(entry.primaryGroup)) continue;
    if (entry.isStrategic !== wantStrategic) continue;
    if (excludedSet.has(entry.normalizedScenario)) continue;
    if (
      params.sourceRefPattern &&
      !params.sourceRefPattern.test(String(entry.question.sourceRef || ""))
    ) {
      continue;
    }
    if (!isCacheablePassedCviAudit(entry.question.cviAudit)) continue;
    candidates.push(entry);
  }

  if (candidates.length === 0) return [];

  candidates.sort((a, b) => {
    const aPrimary = a.primaryGroup === primaryGroupKey ? 1 : 0;
    const bPrimary = b.primaryGroup === primaryGroupKey ? 1 : 0;
    if (aPrimary !== bPrimary) return bPrimary - aPrimary;
    const aTierRank = computeTierPriorityRank(a.targetTier, params.targetTier);
    const bTierRank = computeTierPriorityRank(b.targetTier, params.targetTier);
    if (aTierRank !== bTierRank) return aTierRank - bTierRank;
    if (a.iCvi !== b.iCvi) return b.iCvi - a.iCvi;
    if (a.auditedAt !== b.auditedAt) {
      return b.auditedAt.localeCompare(a.auditedAt);
    }
    return a.normalizedScenario.localeCompare(b.normalizedScenario);
  });

  const picked: VerifiedPoolEntry[] = [];
  const pickedScenarios = new Set<string>();

  const neededDomains =
    !wantStrategic && Array.isArray(params.neededDomains) && params.neededDomains.length > 0
      ? params.neededDomains
      : [];

  if (neededDomains.length > 0) {
    const byDomain = new Map<CompetencyDomainCode, VerifiedPoolEntry[]>();
    for (const d of neededDomains) {
      if (!byDomain.has(d)) byDomain.set(d, []);
    }
    for (const entry of candidates) {
      const bucket = byDomain.get(entry.question.domainCode);
      if (bucket) bucket.push(entry);
    }

    let madeProgress = true;
    while (picked.length < limit && madeProgress) {
      madeProgress = false;
      for (const domain of neededDomains) {
        if (picked.length >= limit) break;
        const bucket = byDomain.get(domain);
        if (!bucket) continue;
        while (bucket.length > 0) {
          const next = bucket.shift()!;
          if (pickedScenarios.has(next.normalizedScenario)) continue;
          pickedScenarios.add(next.normalizedScenario);
          picked.push(next);
          madeProgress = true;
          break;
        }
      }
    }
  }

  for (const entry of candidates) {
    if (picked.length >= limit) break;
    if (pickedScenarios.has(entry.normalizedScenario)) continue;
    pickedScenarios.add(entry.normalizedScenario);
    picked.push(entry);
  }

  return picked.map((entry, idx) => {
    const cloned = cloneCompetencyQuestion(entry.question);
    const seed = `${params.staffId}:${params.weekKey}:${cloned.scenario}`;
    return {
      ...cloned,
      id: `reused-${params.weekKey}-${params.staffId}-${idx}`,
      index: idx,
      positionName: cloned.positionName || params.primaryPositionName || "",
      targetTier: entry.targetTier,
      options: shuffleOptionsDeterministic(cloned.options, seed),
      redTeamFlag: undefined,
      cviAudit: cloned.cviAudit ? cloneCviAudit(cloned.cviAudit) : undefined,
    };
  });
}

/**
 * [QWEN3] Rút câu hỏi đạt chuẩn CVI 6/6 từ Kho tái sử dụng để khảo sát chéo các vị trí có tiềm năng
 * mở rộng phạm vi hoạt động chuyên môn sau này:
 * - Ưu tiên `configuredTargetGroups` (từ adaptabilityTargets / crossTrainingTargetGroup); nếu trống
 *   tự động lấy theo `getPotentialCrossPositionGroups(primaryGroup)`.
 * - Tự động hạ tầng khởi điểm sang vị trí mới về `crossTier = Math.min(2, staffTargetTier)` (Tầng 1-2)
 *   để thăm dò tiềm năng an toàn, không gây choáng ngợp.
 */
export function pickCrossPotentialVerifiedQuestions(params: {
  primaryGroup: string;
  configuredTargetGroups?: string[];
  staffTargetTier: CompetencyTier;
  neededDomains?: CompetencyDomainCode[];
  excludeScenarios?: string[];
  limit: number;
  staffId: string;
  weekKey: string;
}): CompetencyQuestion[] {
  const primaryKey = String(params.primaryGroup || "").trim().toLowerCase();
  const configured = (params.configuredTargetGroups || [])
    .map((g) => String(g || "").trim().toLowerCase())
    .filter((g) => Boolean(g) && g !== primaryKey);

  const targetGroups =
    configured.length > 0
      ? Array.from(new Set(configured))
      : getPotentialCrossPositionGroups(primaryKey);

  if (targetGroups.length === 0 || params.limit <= 0) return [];

  const crossTier = Math.max(
    1,
    Math.min(2, Math.floor(params.staffTargetTier || 2)),
  ) as 1 | 2;

  return pickVerifiedReusableQuestions({
    primaryGroup: targetGroups[0],
    allowedGroups: targetGroups,
    neededDomains: params.neededDomains,
    excludeScenarios: params.excludeScenarios,
    limit: params.limit,
    staffId: params.staffId,
    weekKey: params.weekKey,
    isStrategic: false,
    targetTier: crossTier,
  }).map((q, idx) => ({
    ...q,
    id: `reused-cross-${params.weekKey}-${params.staffId}-${idx}`,
    positionScope: "adjacent",
  }));
}

export function getCachedQuestionCviAudit(
  key: string,
): QuestionCviAudit | null {
  if (!key) {
    cacheMisses += 1;
    return null;
  }
  const existing = cviAuditCache.get(key);
  if (!existing) {
    cacheMisses += 1;
    return null;
  }
  cacheHits += 1;
  // Cập nhật thứ tự LRU trong Map
  cviAuditCache.delete(key);
  cviAuditCache.set(key, existing);
  return cloneCviAudit(existing);
}

export function setCachedQuestionCviAudit(
  key: string,
  audit: QuestionCviAudit,
): void {
  if (!key || !isCacheablePassedCviAudit(audit)) return;

  if (cviAuditCache.has(key)) {
    cviAuditCache.delete(key);
  } else if (cviAuditCache.size >= MAX_CVI_CACHE_SIZE) {
    const oldestKey = cviAuditCache.keys().next().value;
    if (oldestKey !== undefined) {
      cviAuditCache.delete(oldestKey);
    }
  }

  cviAuditCache.set(key, cloneCviAudit(audit));
}

function resolveSurveyPrimaryGroup(survey: {
  primaryGroup?: string;
  primaryPositionId?: string;
  primaryPositionName?: string;
}): string {
  if (survey.primaryGroup && survey.primaryGroup.trim()) {
    return survey.primaryGroup.trim();
  }
  const posId = (survey.primaryPositionId || "").trim().toLowerCase();
  const posName = (survey.primaryPositionName || "").trim().toLowerCase();
  if (!posId && !posName) return "";
  if (
    posId === "ext-san-phu" ||
    posName.includes("nữ hộ sinh") ||
    (posId.startsWith("ext-") && posName.includes("sản"))
  ) {
    return "san_phu";
  }
  if (
    posId === "ext-dieu-duong" ||
    posName.includes("tổng quát") ||
    posName.includes("ngoài pk")
  ) {
    return "dieu_duong_tong_quat";
  }
  if (
    posId === "ext-rhm" ||
    posName.includes("răng hàm mặt") ||
    /\brhm\b/.test(posName)
  ) {
    return "thu_thuat";
  }
  return classifyPositionGroup({
    id: survey.primaryPositionId || "",
    name: survey.primaryPositionName || "",
    area: "",
  });
}

/**
 * [QWEN3] Nạp toàn bộ câu hỏi đã đạt chuẩn CVI 6/6 chuyên gia từ file ngân hàng bền vững
 * (`data/cvi-verified-question-bank.json`) vào `verifiedQuestionPool` và `cviAuditCache`.
 */
export function hydrateVerifiedBankFileIntoCache(
  bankFilePath: string = DEFAULT_VERIFIED_BANK_PATH,
): number {
  try {
    if (!fs.existsSync(bankFilePath)) return 0;
    const raw = fs.readFileSync(bankFilePath, "utf8");
    const parsed = JSON.parse(raw) as {
      entries?: Array<{
        primaryGroup?: string;
        targetTier?: CompetencyTier;
        question?: CompetencyQuestion;
      }>;
    };
    const entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
    let hydrated = 0;
    for (const entry of entries) {
      const group = String(entry?.primaryGroup || "").trim().toLowerCase();
      const question = entry?.question;
      if (!group || !question || !isCacheablePassedCviAudit(question.cviAudit)) {
        continue;
      }
      const enriched: CompetencyQuestion = {
        ...question,
        targetTier:
          entry.targetTier ?? inferQuestionCompetencyTier(question),
      };
      const key = buildQuestionCviCacheKey(group, enriched);
      setCachedQuestionCviAudit(key, enriched.cviAudit!);
      if (registerVerifiedQuestionToPool(group, enriched)) {
        hydrated += 1;
      }
    }
    return hydrated;
  } catch {
    return 0;
  }
}

/**
 * [QWEN3] Nạp sẵn các câu hỏi đạt chuẩn CVI từ Ngân hàng bền vững và các bộ khảo sát đã lưu trên Google Sheets vào cache bộ nhớ.
 */
export function warmCviCacheFromSurveys(
  surveys: Array<{
    primaryGroup?: string;
    primaryPositionId?: string;
    primaryPositionName?: string;
    questions?: CompetencyQuestion[];
  }>,
): number {
  let warmedCount = hydrateVerifiedBankFileIntoCache();
  for (const survey of surveys || []) {
    const primaryGroup = resolveSurveyPrimaryGroup(survey);
    for (const question of survey.questions || []) {
      if (!question?.cviAudit || !isCacheablePassedCviAudit(question.cviAudit)) {
        continue;
      }
      const key = buildQuestionCviCacheKey(primaryGroup, question);
      if (!cviAuditCache.has(key)) {
        warmedCount += 1;
      }
      setCachedQuestionCviAudit(key, question.cviAudit);
      registerVerifiedQuestionToPool(primaryGroup, question);
    }
  }
  return warmedCount;
}

export function clearCviAuditCache(): void {
  cviAuditCache.clear();
  verifiedQuestionPool.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

export function getCviCacheStats(): {
  size: number;
  poolSize: number;
  hits: number;
  misses: number;
} {
  return {
    size: cviAuditCache.size,
    poolSize: verifiedQuestionPool.size,
    hits: cacheHits,
    misses: cacheMisses,
  };
}
