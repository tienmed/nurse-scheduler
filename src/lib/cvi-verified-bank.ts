import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  callShopAIKeyOrLocalQuestionAuthor,
  evaluateQuestionsWith6ExpertCvi,
  rewriteFailedQuestionFromExpertNotes,
  rewriteQuestionForRedTeamBias,
} from "@/lib/competency-ai";
import {
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  isExternalWithoutInternalBhyt,
  isStrategicQuestion,
  POSITION_GROUP_CORE_FOCUS,
  resolveQuestionRedTeamSeverity,
  shuffleOptionsDeterministic,
  type PositionGroupKey,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  buildQuestionCviCacheKey,
  DEFAULT_VERIFIED_BANK_PATH,
  getPotentialCrossPositionGroups,
  hydrateVerifiedBankFileIntoCache,
  inferQuestionCompetencyTier,
  isCacheablePassedCviAudit,
  normalizeCviText,
  pickCrossPotentialVerifiedQuestions,
  registerVerifiedQuestionToPool,
  setCachedQuestionCviAudit,
} from "@/lib/cvi-audit-cache";
import { extractJsonObjectSafe } from "@/lib/independent-expert-panel";
import type { LocalTier1AiTransport } from "@/lib/local-tier1-ai-gateway";
import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyTier,
  QuestionCviAudit,
} from "@/lib/types";

export {
  DEFAULT_VERIFIED_BANK_PATH,
  getPotentialCrossPositionGroups,
  inferQuestionCompetencyTier,
  pickCrossPotentialVerifiedQuestions,
};

export type VerifiedBankOrigin =
  | "idea"
  | "ebp_bank"
  | "luat_kbcb_bank"
  | "luat_bhxh_bank"
  | "qd4036_bank"
  | "magazine"
  | "manual_draft";

export interface VerifiedBankEntry {
  id: string;
  primaryGroup: PositionGroupKey;
  normalizedScenario: string;
  isStrategic: boolean;
  targetTier: CompetencyTier;
  question: CompetencyQuestion;
  iCvi: number;
  auditedAt: string;
  ingestedAt: string;
  origin: VerifiedBankOrigin;
}

export interface VerifiedBankFile {
  updatedAt: string;
  entries: VerifiedBankEntry[];
}

export const ALL_POSITION_GROUP_KEYS: PositionGroupKey[] = [
  "tiep_nhan",
  "sinh_hieu",
  "phong_kham",
  "thu_thuat",
  "sieu_am",
  "ecg",
  "noi_soi_tmh",
  "cap_cuu",
  "ksk",
  "khnv",
  "dieu_duong_tong_quat",
  "san_phu",
  "thanh_trung",
];

const DEFAULT_POSITION_NAME_BY_GROUP: Record<PositionGroupKey, string> = {
  tiep_nhan: "Khu Tiếp nhận",
  sinh_hieu: "Khu vực Đo sinh hiệu",
  phong_kham: "Phòng khám Nội",
  thu_thuat: "Phòng Thủ thuật",
  sieu_am: "Phòng Siêu âm",
  ecg: "Phòng Đo ECG",
  noi_soi_tmh: "Phòng Nội soi TMH",
  cap_cuu: "Phòng Cấp cứu",
  ksk: "Khu Khám sức khỏe định kỳ",
  khnv: "Phòng Kế hoạch Nghiệp vụ (KHNV)",
  dieu_duong_tong_quat: "Điều dưỡng Tổng quát (Ngoài PK)",
  san_phu: "Nữ hộ sinh / Điều dưỡng Sản - Phụ khoa",
  thanh_trung: "Khu Thanh trùng / Tiệt khuẩn tập trung (TKTT)",
};

const TIER_DESCRIPTIONS: Record<CompetencyTier, string> = {
  1: "Tầng 1 (Nền tảng — Benner 1–2 / Tập sự – Mới tiến bộ): Quy trình cơ bản, nhận diện dấu hiệu an toàn thiết yếu, tuân thủ chuẩn vị trí, ứng dụng EBP cơ bản hằng ngày.",
  2: "Tầng 2 (Vững tay nghề — Benner 2.5–3.5 / Có năng lực): Xử lý tình huống phát sinh thường gặp, phối hợp liên phòng, giao tiếp giải quyết vướng mắc, chỉ dẫn người mới vào làm.",
  3: "Tầng 3 (Thành thạo — Benner 3.5–4.5 / Thành thạo): Tình huống phức tạp/đa biến cố giờ cao điểm, ra quyết định ưu tiên an toàn, kèm cặp người mới luân chuyển vị trí / đào tạo chéo.",
  4: "Tầng 4 (Chuyên gia & Cố vấn — Benner >= 4.5 / Chuyên gia): Quản trị chất lượng PDCA, giải quyết xung đột/sự cố hệ thống, vai trò EBP Mentor hỗ trợ chuyên môn đa vị trí.",
};

export function isValidPositionGroupKey(value: string): value is PositionGroupKey {
  return ALL_POSITION_GROUP_KEYS.includes(value as PositionGroupKey);
}

/**
 * [QWEN3] Cổng cứng thẩm định CVI 6 chuyên gia độc lập trước khi cho phép lưu vào Ngân hàng bền vững.
 */
export function assertCvi6ExpertPassed(
  audit: QuestionCviAudit | undefined,
): { ok: true } | { ok: false; reason: string } {
  if (!audit) {
    return { ok: false, reason: "Thiếu kết quả thẩm định CVI 6 chuyên gia." };
  }
  if (audit.status !== "passed" || audit.passed !== true) {
    return {
      ok: false,
      reason: `Câu hỏi chưa đạt trạng thái passed (status=${audit.status}, passed=${String(audit.passed)}).`,
    };
  }
  if ((audit.totalResponded ?? 0) < 6) {
    return {
      ok: false,
      reason: `Chưa đủ 6/6 chuyên gia phản hồi (${audit.totalResponded ?? 0}/6).`,
    };
  }
  if (typeof audit.iCvi !== "number" || audit.iCvi < 0.83) {
    return {
      ok: false,
      reason: `Chỉ số I-CVI chưa đạt ngưỡng >= 0.83 (I-CVI=${audit.iCvi}).`,
    };
  }
  if (audit.coreAllApproved !== true) {
    return {
      ok: false,
      reason: "Chưa đủ 3/3 chuyên gia lõi (#1 Điều dưỡng trưởng, #2 Bác sĩ KHNV, #3 MCQ/SJT) chấm >= 3.",
    };
  }
  if (audit.redTeamBlocked || (audit.redTeamSeverity ?? "none") !== "none") {
    return {
      ok: false,
      reason: `Còn cảnh báo thiên kiến từ Chuyên gia #6 (severity=${audit.redTeamSeverity ?? "blocking"}).`,
    };
  }
  if (!Array.isArray(audit.expertScores) || audit.expertScores.length < 6) {
    return {
      ok: false,
      reason: `Thiếu bảng điểm đủ 6 chuyên gia (${audit.expertScores?.length ?? 0}/6).`,
    };
  }
  const evidenced = audit.expertScores.filter(
    (s) => typeof s?.evidence === "string" && s.evidence.trim().length >= 30,
  ).length;
  if (evidenced < 5) {
    return {
      ok: false,
      reason: `Thiếu bằng chứng thẩm định chi tiết (>= 5 chuyên gia có nhận xét >= 30 ký tự, hiện có ${evidenced}).`,
    };
  }
  if (!isCacheablePassedCviAudit(audit)) {
    return {
      ok: false,
      reason: "Không vượt qua cổng kiểm định CVI 6 chuyên gia độc lập.",
    };
  }
  return { ok: true };
}

export function readVerifiedQuestionBank(
  bankFilePath: string = DEFAULT_VERIFIED_BANK_PATH,
): VerifiedBankFile {
  try {
    if (!fs.existsSync(bankFilePath)) {
      return { updatedAt: "", entries: [] };
    }
    const raw = fs.readFileSync(bankFilePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<VerifiedBankFile>;
    const entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
    return {
      updatedAt: typeof parsed?.updatedAt === "string" ? parsed.updatedAt : "",
      entries,
    };
  } catch {
    return { updatedAt: "", entries: [] };
  }
}

export function writeVerifiedQuestionBank(
  bank: VerifiedBankFile,
  bankFilePath: string = DEFAULT_VERIFIED_BANK_PATH,
): { ok: boolean; error?: string } {
  try {
    const dir = path.dirname(bankFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload = `${JSON.stringify(bank, null, 2)}\n`;
    const tmpPath = `${bankFilePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, payload, { encoding: "utf8" });
    fs.renameSync(tmpPath, bankFilePath);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}

function buildEntryId(primaryGroup: string, normalizedScenario: string): string {
  const hash = createHash("sha256")
    .update(`${primaryGroup}::${normalizedScenario}`, "utf8")
    .digest("hex")
    .slice(0, 12);
  return `vb-${primaryGroup}-${hash}`;
}

/**
 * [QWEN3] Lưu 1 câu hỏi vào Ngân hàng bền vững sau khi vượt qua cổng cứng CVI 6/6 chuyên gia.
 * - TUYỆT ĐỐI TỪ CHỐI nếu chưa đạt `isCacheablePassedCviAudit`.
 * - Khử trùng theo `(primaryGroup, normalizeCviText(question.scenario))`, ưu tiên I-CVI cao hơn hoặc mới hơn.
 * - Đăng ký tức thì vào `verifiedQuestionPool` và `cviAuditCache`.
 */
export function saveVerifiedQuestionToBank(
  primaryGroup: PositionGroupKey,
  question: CompetencyQuestion,
  origin: VerifiedBankOrigin = "manual_draft",
  options?: {
    bankFilePath?: string;
    targetTier?: CompetencyTier;
  },
): {
  saved: boolean;
  replaced?: boolean;
  reason?: string;
  entry?: VerifiedBankEntry;
  persistedToDisk?: boolean;
} {
  const gate = assertCvi6ExpertPassed(question?.cviAudit);
  if (!gate.ok) {
    return { saved: false, reason: gate.reason };
  }
  if (!question?.scenario || !Array.isArray(question.options) || question.options.length !== 5) {
    return { saved: false, reason: "Câu hỏi thiếu tình huống hoặc không đủ 5 phương án trả lời." };
  }

  const normalizedScenario = normalizeCviText(question.scenario);
  if (!normalizedScenario) {
    return { saved: false, reason: "Nội dung tình huống không hợp lệ sau khi chuẩn hóa." };
  }

  const tier: CompetencyTier =
    options?.targetTier ?? inferQuestionCompetencyTier(question);
  const nowIso = new Date().toISOString();
  const audit = question.cviAudit!;
  const enrichedQuestion: CompetencyQuestion = {
    ...question,
    scenario: question.scenario.trim(),
    prompt: typeof question.prompt === "string" ? question.prompt.trim() : question.prompt,
    targetTier: tier,
    redTeamFlag: undefined,
  };

  const bankPath = options?.bankFilePath || DEFAULT_VERIFIED_BANK_PATH;
  const bank = readVerifiedQuestionBank(bankPath);
  const existingIdx = bank.entries.findIndex(
    (e) =>
      e.primaryGroup === primaryGroup &&
      e.normalizedScenario === normalizedScenario,
  );

  const newEntry: VerifiedBankEntry = {
    id: buildEntryId(primaryGroup, normalizedScenario),
    primaryGroup,
    normalizedScenario,
    isStrategic: isStrategicQuestion(enrichedQuestion),
    targetTier: tier,
    question: enrichedQuestion,
    iCvi: audit.iCvi,
    auditedAt: audit.auditedAt || nowIso,
    ingestedAt: nowIso,
    origin,
  };

  let replaced = false;
  if (existingIdx >= 0) {
    const existing = bank.entries[existingIdx];
    const isBetterOrNewer =
      newEntry.iCvi > existing.iCvi ||
      (newEntry.iCvi === existing.iCvi && newEntry.auditedAt >= existing.auditedAt);
    if (!isBetterOrNewer) {
      // Vẫn đảm bảo pool trong bộ nhớ có bản tốt hơn đã lưu
      registerVerifiedQuestionToPool(primaryGroup, existing.question);
      return {
        saved: false,
        reason: `Đã tồn tại bản đạt chuẩn CVI tốt hơn hoặc mới hơn trong ngân hàng (existing I-CVI=${existing.iCvi}).`,
        entry: existing,
      };
    }
    bank.entries[existingIdx] = newEntry;
    replaced = true;
  } else {
    bank.entries.push(newEntry);
  }

  bank.updatedAt = nowIso;
  const writeRes = writeVerifiedQuestionBank(bank, bankPath);

  // Đăng ký ngay vào cache + pool bộ nhớ để dùng tức thì
  const cacheKey = buildQuestionCviCacheKey(primaryGroup, enrichedQuestion);
  setCachedQuestionCviAudit(cacheKey, audit);
  registerVerifiedQuestionToPool(primaryGroup, enrichedQuestion);

  return {
    saved: true,
    replaced,
    entry: newEntry,
    persistedToDisk: writeRes.ok,
    reason: writeRes.ok ? undefined : `Đã nạp vào bộ nhớ nhưng không ghi được đĩa: ${writeRes.error}`,
  };
}

export function hydrateVerifiedBankIntoCviCache(
  bankFilePath: string = DEFAULT_VERIFIED_BANK_PATH,
): number {
  return hydrateVerifiedBankFileIntoCache(bankFilePath);
}

export function getVerifiedBankStats(
  bankFilePath: string = DEFAULT_VERIFIED_BANK_PATH,
): {
  total: number;
  updatedAt: string;
  byGroup: Record<string, number>;
  byDomain: Record<string, number>;
  byTier: Record<CompetencyTier, number>;
  byOrigin: Record<string, number>;
} {
  const bank = readVerifiedQuestionBank(bankFilePath);
  const byGroup: Record<string, number> = {};
  const byDomain: Record<string, number> = {};
  const byTier: Record<CompetencyTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const byOrigin: Record<string, number> = {};

  for (const entry of bank.entries) {
    byGroup[entry.primaryGroup] = (byGroup[entry.primaryGroup] || 0) + 1;
    const dom = entry.question?.domainCode || "UNKNOWN";
    byDomain[dom] = (byDomain[dom] || 0) + 1;
    const tier = entry.targetTier ?? inferQuestionCompetencyTier(entry.question);
    byTier[tier] = (byTier[tier] || 0) + 1;
    byOrigin[entry.origin] = (byOrigin[entry.origin] || 0) + 1;
  }

  return {
    total: bank.entries.length,
    updatedAt: bank.updatedAt,
    byGroup,
    byDomain,
    byTier,
    byOrigin,
  };
}

export function buildSyntheticProfileForGroup(
  primaryGroup: PositionGroupKey,
  primaryPositionName?: string,
  targetTier?: CompetencyTier,
): StaffPositionMatrix {
  const isExternal = isExternalWithoutInternalBhyt(primaryGroup);
  const posName =
    (primaryPositionName && primaryPositionName.trim()) ||
    DEFAULT_POSITION_NAME_BY_GROUP[primaryGroup] ||
    "Phòng khám ngoại trú";
  const anchorBenner: BennerLevel =
    targetTier === 1 ? 1 : targetTier === 2 ? 3 : targetTier === 3 ? 4 : targetTier === 4 ? 5 : 3;

  return {
    staffId: `bank-ingest-${primaryGroup}`,
    staffName: `Đại diện vị trí ${posName}`,
    primaryPositionId: `pos-${primaryGroup}`,
    primaryPositionName: posName,
    primaryGroup,
    primaryHours: 200,
    anchorBennerLevel: anchorBenner,
    currentBennerLevel: anchorBenner,
    adjacentPositionIds: [],
    adjacentPositionNames: [],
    supportPositionNames: [],
    accumulatedHours: {},
    totalHours: 200,
    isExternal,
    bhytFocus: !isExternal,
  };
}

export async function generateSingleQuestionFromIdea(params: {
  primaryGroup: PositionGroupKey;
  primaryPositionName?: string;
  idea: string;
  domainCode?: CompetencyDomainCode;
  sourceRef?: string;
  targetTier?: CompetencyTier;
  transport?: LocalTier1AiTransport;
}): Promise<CompetencyQuestion | null> {
  const profile = buildSyntheticProfileForGroup(
    params.primaryGroup,
    params.primaryPositionName,
    params.targetTier,
  );
  const tier: CompetencyTier = params.targetTier ?? 2;
  const domainHint = params.domainCode
    ? `${params.domainCode} (${COMPETENCY_DOMAINS[params.domainCode]?.shortLabel || ""})`
    : "Tự chọn 1 mã phù hợp nhất trong [C1, C2, C3, P1, P2, P3]";
  const coreFocus = (POSITION_GROUP_CORE_FOCUS[params.primaryGroup] || []).join("; ");
  const isExternal = isExternalWithoutInternalBhyt(params.primaryGroup);

  const systemPrompt =
    "Bạn là chuyên gia thiết kế câu hỏi tình huống SJT đánh giá năng lực điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner. " +
    "Chỉ trả về 1 JSON Object hợp lệ, KHÔNG kèm giải thích hay markdown thừa. " +
    "BẮT BUỘC cân bằng độ dài cả 5 phương án (~20-32 từ/phương án), giọng điệu trung lập chuyên nghiệp, KHÔNG lộ đáp án đúng nhất hay tiêu cực thô thiển, KHÔNG nêu tên mô hình lý thuyết hay số hiệu văn bản trong scenario/prompt/options (chỉ ghi ở sourceRef). " +
    "TUYỆT ĐỐI tuân thủ ranh giới vị trí phòng khám ngoại trú: KHNV không làm lâm sàng trực tiếp; Tiếp nhận chỉ đón tiếp hành chính và cách xa Đo sinh hiệu; Đo sinh hiệu không làm thủ thuật/lấy máu; mọi phòng khám chuyên khoa gọi là 'Phòng khám ...'; KSK theo TT 25/2026/TT-BYT.";

  const userPrompt = `Hãy chuyển hóa ý tưởng/tình huống sau thành ĐÚNG 1 câu hỏi SJT chuẩn 5 bậc Benner (1->5) cho nhóm vị trí "${profile.primaryPositionName}" (nhóm: ${params.primaryGroup}):
- Ý tưởng/tình huống nguồn: ${params.idea.trim()}
- Miền năng lực mục tiêu: ${domainHint}
- Mức độ sâu năng lực mục tiêu: ${TIER_DESCRIPTIONS[tier]}
${coreFocus ? `- Trọng tâm nghiệp vụ vị trí: ${coreFocus}` : ""}
${params.sourceRef ? `- Căn cứ chuyên môn (ghi vào sourceRef): ${params.sourceRef.trim()}` : ""}
${isExternal ? "- LƯU Ý: Đối tượng ngoài phòng khám, TUYỆT ĐỐI KHÔNG hỏi quy trình nội bộ HIS/BHYT phòng khám." : ""}

Trả về JSON Object theo đúng schema:
{
  "domainCode": "C1"|"C2"|"C3"|"P1"|"P2"|"P3",
  "positionName": "${profile.primaryPositionName}",
  "scenario": "Tình huống thực tế đời thực, rõ bối cảnh (2-3 câu)",
  "prompt": "Câu hỏi mở định hướng xử lý",
  "sourceRef": "Căn cứ chuyên môn / tài liệu tham khảo",
  "options": [
    { "bennerLevel": 1, "text": "..." },
    { "bennerLevel": 2, "text": "..." },
    { "bennerLevel": 3, "text": "..." },
    { "bennerLevel": 4, "text": "..." },
    { "bennerLevel": 5, "text": "..." }
  ]
}`;

  const rawText = await callShopAIKeyOrLocalQuestionAuthor(
    systemPrompt,
    userPrompt,
    28000,
    params.transport,
    1800,
  );
  if (!rawText) return null;

  const parsed = extractJsonObjectSafe(rawText) as {
    domainCode?: string;
    positionName?: string;
    scenario?: string;
    prompt?: string;
    sourceRef?: string;
    options?: Array<{ bennerLevel?: number; text?: string }>;
  } | null;
  if (!parsed || typeof parsed.scenario !== "string" || parsed.scenario.trim().length < 25) {
    return null;
  }
  if (!Array.isArray(parsed.options) || parsed.options.length !== 5) {
    return null;
  }

  const byLevel = new Map<BennerLevel, string>();
  for (const opt of parsed.options) {
    const lvl = Number(opt?.bennerLevel) as BennerLevel;
    if (lvl >= 1 && lvl <= 5 && typeof opt?.text === "string" && opt.text.trim().length >= 12) {
      byLevel.set(lvl, opt.text.trim());
    }
  }
  if (byLevel.size !== 5) return null;

  const validDomains = new Set<string>(COMPETENCY_DOMAIN_CODES);
  const resolvedDomain: CompetencyDomainCode =
    params.domainCode ||
    (parsed.domainCode && validDomains.has(parsed.domainCode)
      ? (parsed.domainCode as CompetencyDomainCode)
      : "C1");

  const weekKey = new Date().toISOString().slice(0, 10);
  const rawOptions: CompetencyOption[] = ([1, 2, 3, 4, 5] as BennerLevel[]).map((lvl) => ({
    id: `idea-opt-${lvl}`,
    text: byLevel.get(lvl)!,
    bennerLevel: lvl,
  }));

  return {
    id: `idea-${params.primaryGroup}-${Date.now()}`,
    index: 0,
    domainCode: resolvedDomain,
    positionScope: "primary",
    positionName:
      (typeof parsed.positionName === "string" && parsed.positionName.trim()) ||
      profile.primaryPositionName,
    scenario: parsed.scenario.trim(),
    prompt:
      (typeof parsed.prompt === "string" && parsed.prompt.trim()) ||
      "Bạn sẽ ưu tiên xử lý tình huống này theo hướng nào?",
    sourceRef:
      (params.sourceRef && params.sourceRef.trim()) ||
      (typeof parsed.sourceRef === "string" && parsed.sourceRef.trim()) ||
      "Tập san Điều dưỡng NurseFlow & Quy chuẩn Bộ Y tế",
    targetTier: tier,
    options: shuffleOptionsDeterministic(
      rawOptions,
      `${weekKey}-${params.primaryGroup}-${parsed.scenario.trim()}`,
    ),
  };
}

export interface VerifyAndIngestResult {
  ingested: boolean;
  saved: boolean;
  reason?: string;
  attempts: number;
  audit?: QuestionCviAudit;
  entry?: VerifiedBankEntry;
  question?: CompetencyQuestion;
}

/**
 * [QWEN3] Quy trình nạp tức thì 1 câu hỏi vào Ngân hàng Đạt CVI 6 Chuyên gia Độc lập:
 * 1. Nếu chỉ có `idea`: dùng AI sinh câu dự thảo theo ranh giới vị trí & `targetTier`.
 * 2. Chấm mù CVI 6 chuyên gia độc lập (`evaluateQuestionsWith6ExpertCvi`).
 * 3. Nếu rớt CVI hoặc bị #6 mức `blocking`: tự viết lại tối đa `maxRewriteAttempts` (mặc định 3) vòng.
 * 4. Nếu đạt CVI nhưng còn #6 mức `advisory`: tự tinh chỉnh tối đa `maxAdvisoryRefineAttempts` (mặc định 2) vòng.
 * 5. Chỉ lưu vào `data/cvi-verified-question-bank.json` khi đạt chuẩn cứng `isCacheablePassedCviAudit`;
 *    ngược lại loại bỏ hoàn toàn và trả rõ lý do.
 */
export async function verifyAndIngestQuestion(params: {
  primaryGroup: PositionGroupKey;
  primaryPositionName?: string;
  idea?: string;
  sourceRef?: string;
  domainCode?: CompetencyDomainCode;
  targetTier?: CompetencyTier;
  draftQuestion?: CompetencyQuestion;
  origin?: VerifiedBankOrigin;
  maxRewriteAttempts?: number;
  maxAdvisoryRefineAttempts?: number;
  bankFilePath?: string;
  transport?: LocalTier1AiTransport;
  skipActivityLog?: boolean;
}): Promise<VerifyAndIngestResult> {
  const maxRewriteAttempts = Math.max(
    1,
    Math.min(3, Math.floor(params.maxRewriteAttempts ?? 3)),
  );
  const maxAdvisoryRefineAttempts = Math.max(
    1,
    Math.min(3, Math.floor(params.maxAdvisoryRefineAttempts ?? 2)),
  );
  const origin: VerifiedBankOrigin =
    params.origin || (params.draftQuestion ? "manual_draft" : "idea");

  let candidate: CompetencyQuestion | null = params.draftQuestion
    ? {
        ...params.draftQuestion,
        targetTier:
          params.targetTier ?? inferQuestionCompetencyTier(params.draftQuestion),
      }
    : null;

  if (!candidate) {
    if (!params.idea || !params.idea.trim()) {
      return {
        ingested: false,
        saved: false,
        attempts: 0,
        reason: "Cần cung cấp `idea` hoặc `draftQuestion` để tạo và kiểm định câu hỏi.",
      };
    }
    candidate = await generateSingleQuestionFromIdea({
      primaryGroup: params.primaryGroup,
      primaryPositionName: params.primaryPositionName,
      idea: params.idea,
      domainCode: params.domainCode,
      sourceRef: params.sourceRef,
      targetTier: params.targetTier,
      transport: params.transport,
    });
    if (!candidate) {
      return {
        ingested: false,
        saved: false,
        attempts: 0,
        reason: "AI không sinh được câu hỏi dự thảo hợp lệ từ ý tưởng đầu vào.",
      };
    }
  }

  const resolvedTier: CompetencyTier =
    params.targetTier ?? inferQuestionCompetencyTier(candidate);
  candidate = { ...candidate, targetTier: resolvedTier };

  const profile = buildSyntheticProfileForGroup(
    params.primaryGroup,
    params.primaryPositionName || candidate.positionName,
    resolvedTier,
  );
  const weekKey = new Date().toISOString().slice(0, 10);

  // Bước 1: Chấm mù CVI 6 chuyên gia độc lập lần đầu
  const initialEval = await evaluateQuestionsWith6ExpertCvi([candidate], profile, {
    weekKey,
    applyHardRules: true,
    bypassCviCache: true,
    transport: params.transport,
    skipActivityLog: params.skipActivityLog ?? true,
  });

  if (initialEval.auditedQuestions.length === 0) {
    return {
      ingested: false,
      saved: false,
      attempts: 1,
      question: candidate,
      reason: "Câu hỏi dự thảo vi phạm quy tắc ranh giới nghiệp vụ ngoại trú ở vòng lọc cứng.",
    };
  }

  let current: CompetencyQuestion = {
    ...initialEval.auditedQuestions[0],
    targetTier: resolvedTier,
  };
  let attempts = 1;

  // Bước 2: Nếu rớt CVI hoặc bị Chuyên gia #6 chặn mức blocking -> viết lại tối đa 3 vòng
  const rtSeverity = resolveQuestionRedTeamSeverity(current);
  if (
    current.cviAudit?.status === "failed" ||
    current.cviAudit?.passed !== true ||
    rtSeverity === "blocking"
  ) {
    const rewriteRes = await rewriteFailedQuestionFromExpertNotes(
      current,
      profile,
      weekKey,
      {
        maxRewriteAttempts,
        transport: params.transport,
        skipActivityLog: params.skipActivityLog ?? true,
      },
    );
    current = { ...rewriteRes.question, targetTier: resolvedTier };
    attempts += rewriteRes.attemptsUsed;
  }

  // Bước 3: Nếu đã đạt CVI nhưng còn lưu ý nhẹ (`advisory`) từ Chuyên gia #6 -> tinh chỉnh gỡ thiên kiến
  if (
    current.cviAudit?.passed === true &&
    resolveQuestionRedTeamSeverity(current) === "advisory"
  ) {
    const refineRes = await rewriteQuestionForRedTeamBias(
      current,
      profile,
      weekKey,
      {
        maxRewriteAttempts: maxAdvisoryRefineAttempts,
        transport: params.transport,
        skipActivityLog: params.skipActivityLog ?? true,
      },
    );
    current = { ...refineRes.question, targetTier: resolvedTier };
    attempts += refineRes.attemptsUsed;
  }

  // Bước 4: Cổng cứng kiểm tra lần cuối trước khi lưu vào Ngân hàng bền vững
  const gate = assertCvi6ExpertPassed(current.cviAudit);
  if (!gate.ok) {
    return {
      ingested: false,
      saved: false,
      attempts,
      audit: current.cviAudit,
      question: current,
      reason: `Loại bỏ câu hỏi sau ${attempts} lượt kiểm định/viết lại vì không đạt CVI 6/6: ${gate.reason}`,
    };
  }

  const saveRes = saveVerifiedQuestionToBank(params.primaryGroup, current, origin, {
    bankFilePath: params.bankFilePath,
    targetTier: resolvedTier,
  });

  return {
    ingested: saveRes.saved,
    saved: saveRes.saved,
    reason: saveRes.reason,
    attempts,
    audit: current.cviAudit,
    entry: saveRes.entry,
    question: saveRes.entry?.question || current,
  };
}
