import { createHash } from "node:crypto";
import { classifyPositionGroup } from "@/lib/competency-framework";
import type { CompetencyQuestion, QuestionCviAudit } from "@/lib/types";

const MAX_CVI_CACHE_SIZE = 2000;

const cviAuditCache = new Map<string, QuestionCviAudit>();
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
 * [QWEN3] Chỉ cho phép lưu cache những câu hỏi đạt chuẩn I-CVI >= 0.83, không bị Red-Team chặn/lưu ý,
 * và có đầy đủ bằng chứng thẩm định (>= 5 chuyên gia có evidence >= 30 ký tự) theo chuẩn lưu trữ minh chứng.
 */
export function isCacheablePassedCviAudit(
  audit: QuestionCviAudit | undefined,
): boolean {
  if (!audit) return false;
  if (audit.status !== "passed") return false;
  if (audit.passed !== true) return false;
  if (typeof audit.iCvi !== "number" || audit.iCvi < 0.83) return false;
  if ((audit.totalResponded ?? 0) < 5) return false;
  if (audit.coreAllApproved !== true) return false;
  if (audit.redTeamBlocked) return false;
  if ((audit.redTeamSeverity ?? "none") !== "none") return false;
  if (!Array.isArray(audit.expertScores) || audit.expertScores.length < 5) {
    return false;
  }

  const evidencedExperts = audit.expertScores.filter(
    (item) =>
      typeof item?.evidence === "string" && item.evidence.trim().length >= 30,
  ).length;

  return evidencedExperts >= 5;
}

function cloneCviAudit(audit: QuestionCviAudit): QuestionCviAudit {
  return {
    ...audit,
    expertScores: (audit.expertScores || []).map((score) => ({ ...score })),
  };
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
 * [QWEN3] Nạp sẵn các câu hỏi đạt chuẩn CVI từ các bộ khảo sát đã lưu trên Google Sheets vào cache bộ nhớ.
 */
export function warmCviCacheFromSurveys(
  surveys: Array<{
    primaryGroup?: string;
    primaryPositionId?: string;
    primaryPositionName?: string;
    questions?: CompetencyQuestion[];
  }>,
): number {
  let warmedCount = 0;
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
    }
  }
  return warmedCount;
}

export function clearCviAuditCache(): void {
  cviAuditCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

export function getCviCacheStats(): {
  size: number;
  hits: number;
  misses: number;
} {
  return {
    size: cviAuditCache.size,
    hits: cacheHits,
    misses: cacheMisses,
  };
}
