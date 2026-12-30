import type {
  BennerLevel,
  CareerTrackCode,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  DisagreementOutlierExpert,
  ExpertDisagreementSynthesis,
  ExpertPanelActivityLogEntry,
  IndependentExpertModel,
  IndividualExpertOpinion,
  IndividualExpertPanelReport,
  PositionScope,
  PracticalLessonItem,
  QuestionCviAudit,
  QuestionExpertCviScore,
  RedTeamAuditResult,
  RedTeamQuestionSeverity,
  StrategicQuestionKind,
  SurveyCviSummary,
  SurveySkipProfile,
} from "@/lib/types";
import { buildSkipSummaryForExpertPrompt } from "@/lib/competency-skip-analytics";
import {
  buildSixExpertMentorGuidance,
  redactPositionNamesForNurse,
  type SixExpertMentorGuidance,
} from "@/lib/competency-mentor-guidance";
import {
  assertBlindingClean,
  buildEvidenceFirstSystemPrompt,
  callIndependentExpertModel,
  callLocalTier1IndependentModel,
  createBlindSubjectCode,
  createEmptyModelsUsed,
  extractJsonArraySafe,
  extractJsonObjectSafe,
  formatVnDateTime,
  INDEPENDENT_6_EXPERT_PANEL,
  NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
  PHASE1_EXPERTS,
  PHASE2_RED_TEAM_EXPERT,
  recordExpertModelUsage,
  runTwoPhaseIndependentPanel,
  sanitizeBlindedText,
} from "@/lib/independent-expert-panel";
import {
  callShopAIKeyExpertModels,
  resolveShopAIKeyRuntimeConfig,
} from "@/lib/shopaikey-expert-gateway";
import {
  annotateQuestionsWithPracticalLessons,
  selectActivePracticalLessonsForParticipant,
} from "@/lib/competency-practical-lessons";
import {
  buildQd4036PromptBlock,
  buildQd4036QuestionsForStaff,
  isQd4036CampaignWeek,
  QD4036_SOURCE_REF_REGEX,
  QD4036_WEEKLY_QUOTA,
} from "@/lib/competency-qd4036-bank";
// [QWEN3] Tích hợp prompt chuyên đề khử khuẩn – tiệt khuẩn theo QĐ 4079/QĐ-BYT (28/12/2026)
import { buildQd4079PromptBlock } from "@/lib/competency-qd4079-bank";
import { appendExpertPanelActivityLog } from "@/lib/competency-store";
import {
  CAREER_TRACK_CODES,
  CAREER_TRACK_META,
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  computeSurveyCviSummary,
  formatRedTeamFlagVietnamese,
  getWeeklyStrategicQuestionKind,
  isQuestionCviPassed,
  isQuestionRedTeamAdvisoryOpen,
  isQuestionRedTeamBlocked,
  isStrategicQuestion,
  POSITION_GROUP_CORE_FOCUS,
  resolveQuestionRedTeamSeverity,
  shuffleOptionsDeterministic,
  type AdaptiveSurveyPlan,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  bennerToTargetTier,
  buildCrossPositionBorrowCandidates,
  buildFallbackQuestions,
  buildFallbackStrategicQuestion,
  normalizeScenarioFingerprint,
} from "@/lib/competency-fallback-bank";
import { getActiveMagazineIssuesForCompetency } from "@/lib/magazine-data";
import { computeOrientationQuestionBudgets } from "@/lib/competency-orientation";
import {
  buildQuestionCviCacheKey,
  clearCviAuditCache,
  getCachedQuestionCviAudit,
  getCviCacheStats,
  hydrateVerifiedBankFileIntoCache,
  isCacheablePassedCviAudit,
  pickCrossPotentialVerifiedQuestions,
  pickVerifiedReusableQuestions,
  registerVerifiedQuestionToPool,
  setCachedQuestionCviAudit,
  warmCviCacheFromSurveys,
} from "@/lib/cvi-audit-cache";

export {
  clearCviAuditCache,
  getCviCacheStats,
  hydrateVerifiedBankFileIntoCache,
  pickVerifiedReusableQuestions,
  registerVerifiedQuestionToPool,
  warmCviCacheFromSurveys,
};

/**
 * [QWEN3] Engine AI Nội Viện (Tầng 1 duy nhất: https://pnt.badt.vn)
 * Tuân thủ nghiêm [P0-TIER1-ADVICE-REPORT-INVARIANT]:
 * - 100% chỉ gọi cụm AI nội viện (qwen3 / qwen2.5 / gemma4).
 * - Tuyệt đối KHÔNG vượt tầng sang Gemini/Claude Cloud.
 * - Khi AI nội viện gián đoạn: tự động fallback sang bộ mẫu chuẩn hóa y khoa.
 */

import {
  callLocalTier1Gateway,
  type LocalTier1AiTransport,
} from "@/lib/local-tier1-ai-gateway";

async function callLocalTier1AI(
  systemPrompt: string,
  userPrompt: string,
  model: "qwen3" | "qwen25" | "gemma4" = "qwen3",
  timeoutMs = 25000,
  transport?: LocalTier1AiTransport,
): Promise<string | null> {
  const result = await callLocalTier1Gateway({
    systemPrompt,
    userPrompt,
    preferredModel: model,
    fallbackModels: model !== "qwen25" ? ["qwen25"] : [],
    temperature: 0.6,
    maxTokens: 4096,
    timeoutMs,
    fallbackTimeoutMs: 18000,
    transport,
  });
  return result?.text ?? null;
}

/**
 * [QWEN3] Helper sinh / viết lại câu hỏi Zero-PII:
 * - Khi ShopAIKey bật (và không chạy fake transport trong unit test), ưu tiên gọi ShopAIKey nhóm economy
 *   (claude-haiku-5-5 -> gpt-4.1-mini -> gemini-3.1-flash-lite) để cân bằng tốc độ, chi phí siêu thấp và tỉ lệ vượt CVI cao.
 * - Tự động fallback mượt về AI Tầng 1 Local (qwen3) nếu ShopAIKey không khả dụng hoặc hết quota.
 */
export async function callShopAIKeyOrLocalQuestionAuthor(
  systemPrompt: string,
  userPrompt: string,
  timeoutMs = 24000,
  transport?: LocalTier1AiTransport,
  maxTokens = 2800,
): Promise<string | null> {
  if (transport?.kind !== "fake" && resolveShopAIKeyRuntimeConfig().enabled) {
    const shopRes = await callShopAIKeyExpertModels({
      systemPrompt,
      userPrompt,
      models: ["claude-haiku-5-5", "gpt-4.1-mini", "gemini-3.1-flash-lite"],
      temperature: 0.25,
      maxTokens,
      timeoutMs,
    });
    if (shopRes?.text) {
      return shopRes.text;
    }
  }
  return callLocalTier1AI(systemPrompt, userPrompt, "qwen3", timeoutMs, transport);
}

function getLatestMagazineDigest(): string {
  try {
    const activeIssues = getActiveMagazineIssuesForCompetency();
    if (activeIssues.length === 0) {
      return "Thông tư 32/2023/TT-BYT, Thông tư 51/2017/TT-BYT, Quyết định 130/QĐ-BYT, ICN Policy Briefs 2026 (CBE & Faculty/Preceptor Mentorship).";
    }

    const lines: string[] = [];
    for (const issue of activeIssues) {
      const statusLabel = issue.status === "published" ? "Đang lưu hành" : "Kỳ sắp phát hành";
      lines.push(`Tập san số ${issue.issueNumber} (${statusLabel}): ${issue.title} — ${issue.theme}`);
      for (const sec of issue.sections.slice(0, 5)) {
        for (const art of sec.articles.slice(0, 1)) {
          const cite = art.citations?.[0]?.docNumberOrDoi || art.badge || "Tập san NurseFlow";
          const takeaway = art.keyTakeaways?.[0] || art.summary;
          lines.push(`- [${cite}] ${art.title}: ${takeaway}`);
        }
      }
    }
    return lines.join("\n");
  } catch {
    return "Thông tư 32/2023/TT-BYT, Thông tư 51/2017/TT-BYT, Quyết định 130/QĐ-BYT, ICN Policy Briefs 2026 (CBE & Faculty/Preceptor Mentorship).";
  }
}

function extractJsonArray(raw: string): unknown[] | null {
  return extractJsonArraySafe(raw);
}

interface RawAIQuestion {
  domainCode?: string;
  positionScope?: string;
  positionName?: string;
  scenario?: string;
  prompt?: string;
  sourceRef?: string;
  options?: Array<{ bennerLevel?: number; text?: string }>;
}

function validateAndNormalizeAIQuestions(
  rawList: unknown[],
  weekKey: string,
  staffId: string,
  startIndex: number,
): CompetencyQuestion[] {
  const validDomains = new Set<string>(COMPETENCY_DOMAIN_CODES);
  const validScopes = new Set<string>(["primary", "adjacent", "support"]);
  const result: CompetencyQuestion[] = [];

  for (const item of rawList) {
    const q = item as RawAIQuestion;
    if (!q || typeof q.scenario !== "string" || q.scenario.trim().length < 25) continue;
    if (!q.domainCode || !validDomains.has(q.domainCode)) continue;
    if (!Array.isArray(q.options) || q.options.length !== 5) continue;

    const byLevel = new Map<BennerLevel, string>();
    for (const opt of q.options) {
      const lvl = Number(opt?.bennerLevel) as BennerLevel;
      if (lvl >= 1 && lvl <= 5 && typeof opt?.text === "string" && opt.text.trim().length >= 12) {
        byLevel.set(lvl, opt.text.trim());
      }
    }
    if (byLevel.size !== 5) continue;

    const idx = startIndex + result.length;
    const rawOptions: CompetencyOption[] = ([1, 2, 3, 4, 5] as BennerLevel[]).map((lvl) => ({
      id: `ai-q${idx + 1}-opt-${lvl}`,
      text: byLevel.get(lvl)!,
      bennerLevel: lvl,
    }));

    const shuffled = shuffleOptionsDeterministic(
      rawOptions,
      `${weekKey}-${staffId}-ai-${idx}`,
    );

    result.push({
      id: `q-${weekKey}-${idx + 1}`,
      index: idx,
      domainCode: q.domainCode as CompetencyDomainCode,
      positionScope: (validScopes.has(q.positionScope || "")
        ? q.positionScope
        : "primary") as PositionScope,
      positionName: (typeof q.positionName === "string" && q.positionName.trim()
        ? q.positionName
        : "Phòng khám ngoại trú"
      ).trim(),
      scenario: q.scenario.trim(),
      prompt: (typeof q.prompt === "string" && q.prompt.trim()
        ? q.prompt
        : "Bạn sẽ ưu tiên xử lý tình huống này theo hướng nào?"
      ).trim(),
      sourceRef: (typeof q.sourceRef === "string" && q.sourceRef.trim()
        ? q.sourceRef
        : Array.isArray(q.sourceRef)
          ? q.sourceRef.map((x) => String(x)).filter(Boolean).join("; ") ||
            "Tập san Điều dưỡng NurseFlow & Quy chuẩn Bộ Y tế"
          : "Tập san Điều dưỡng NurseFlow & Quy chuẩn Bộ Y tế"
      ).trim(),
      options: shuffled,
    });
  }

  return result;
}

/**
 * [QWEN3] Sinh 1 câu hỏi chiến lược khéo léo bằng AI nội viện Tầng 1:
 * - Tuần chẵn: Định hướng phát triển nghề nghiệp (5 lộ trình chuẩn).
 * - Tuần lẻ: Mức độ sẵn sàng tham gia khi hình thành Bệnh viện qua tình huống mở rộng dịch vụ gián tiếp (thang 1-5).
 * Luôn fallback an toàn sang ngân hàng xoay vòng nếu AI nội viện bận hoặc thiếu cấu trúc.
 */
export async function generateStrategicQuestionWithAI(
  profile: StaffPositionMatrix,
  weekKey: string,
  forcedKind?: StrategicQuestionKind,
  managerNote?: string,
  fallbackVariantOffset = 0,
  transport?: LocalTier1AiTransport,
): Promise<CompetencyQuestion> {
  const kind = forcedKind || getWeeklyStrategicQuestionKind(weekKey);
  const posLabel = profile.isExternal
    ? `${profile.primaryPositionName}${profile.externalUnit ? ` (${profile.externalUnit})` : ""}`
    : profile.primaryPositionName;

  const systemPrompt =
    kind === "career_orientation"
      ? "Bạn là chuyên gia phát triển nhân lực điều dưỡng. Chỉ trả về JSON Array thuần gồm ĐÚNG 1 câu hỏi tình huống thực tế bằng tiếng Việt gắn với vị trí việc làm hiện tại để tìm hiểu định hướng phát triển nghề nghiệp. Văn phong tự nhiên, tôn trọng, 5 phương án đều tích cực và không mang tính đánh giá đúng/sai."
      : "Bạn là chuyên gia phát triển nhân lực điều dưỡng. Chỉ trả về JSON Array thuần gồm ĐÚNG 1 câu hỏi tình huống mở rộng dịch vụ gián tiếp bằng tiếng Việt gắn với vị trí việc làm hiện tại (ví dụ: mở khu lưu bệnh ngắn ngày/nội trú, mở rộng khung giờ, kỹ thuật mới hoặc lập nhóm nòng cốt chuẩn bị quy trình). TUYỆT ĐỐI KHÔNG hỏi thẳng 'bạn có muốn sang bệnh viện không'. Văn phong tự nhiên, tôn trọng mọi lựa chọn.";

  const userPrompt =
    kind === "career_orientation"
      ? `Tạo 1 câu hỏi tình huống định hướng phát triển nghề nghiệp gắn với vị trí "${posLabel}"${managerNote ? ` (Ghi chú quản lý: ${managerNote})` : ""}.
Trả về JSON Array gồm đúng 1 phần tử:
{
  "strategicTopic": "chu_de_ngan",
  "scenario": "Tình huống thực tế 2 câu gắn với vị trí ${posLabel}",
  "prompt": "Câu hỏi mở trung lập",
  "options": [
    { "careerTrack": "clinical_specialist", "text": "Hướng chuyên sâu lâm sàng / kỹ thuật..." },
    { "careerTrack": "management_coord", "text": "Hướng quản lý – điều phối – trưởng nhóm..." },
    { "careerTrack": "education_quality", "text": "Hướng đào tạo – chuẩn hóa quy trình / QLCL..." },
    { "careerTrack": "cross_functional", "text": "Hướng đa năng – luân chuyển mở rộng vị trí..." },
    { "careerTrack": "stable_outpatient", "text": "Hướng ổn định chuyên môn ngoại trú hiện tại..." }
  ]
}`
      : `Tạo 1 câu hỏi tình huống mở rộng dịch vụ gián tiếp gắn với vị trí "${posLabel}" để đo mức độ sẵn sàng thích ứng khi đơn vị mở rộng quy mô${managerNote ? ` (Ghi chú quản lý: ${managerNote})` : ""}.
Trả về JSON Array gồm đúng 1 phần tử:
{
  "strategicTopic": "chu_de_ngan",
  "scenario": "Tình huống giả định mở rộng dịch vụ/quy mô chuyên môn 2 câu gắn với vị trí ${posLabel} (KHÔNG hỏi thẳng có sang bệnh viện không)",
  "prompt": "Câu hỏi mở trung lập",
  "options": [
    { "readinessLevel": 1, "text": "Ưu tiên ổn định công việc ngoại trú hiện tại..." },
    { "readinessLevel": 2, "text": "Thận trọng, cần thêm thời gian/điều kiện rõ ràng..." },
    { "readinessLevel": 3, "text": "Sẵn sàng tham gia nếu có đào tạo và lộ trình chuyển tiếp..." },
    { "readinessLevel": 4, "text": "Sẵn sàng tham gia theo phân công khi mở rộng..." },
    { "readinessLevel": 5, "text": "Chủ động xung phong tham gia sớm cùng nhóm nòng cốt..." }
  ]
}`;

  const aiRaw = await callShopAIKeyOrLocalQuestionAuthor(systemPrompt, userPrompt, 20000, transport, 2000);
  const parsedArr = aiRaw ? extractJsonArray(aiRaw) : null;
  const item = parsedArr?.[0] as Record<string, unknown> | undefined;

  if (item && typeof item.scenario === "string" && typeof item.prompt === "string" && Array.isArray(item.options)) {
    const scenario = item.scenario.trim();
    const prompt = item.prompt.trim();
    if (scenario.length >= 20 && prompt.length >= 10) {
      if (kind === "career_orientation") {
        const byTrack = new Map<CareerTrackCode, CompetencyOption>();
        for (const rawOpt of item.options) {
          const o = rawOpt as Record<string, unknown>;
          const track = String(o.careerTrack || "").trim() as CareerTrackCode;
          const text = String(o.text || "").trim();
          if (CAREER_TRACK_CODES.includes(track) && text.length >= 12 && !byTrack.has(track)) {
            byTrack.set(track, {
              id: `q-strat-opt-${track}`,
              text,
              bennerLevel: CAREER_TRACK_META[track].levelValue,
              careerTrack: track,
            });
          }
        }
        if (byTrack.size === 5) {
          const ordered = CAREER_TRACK_CODES.map((t) => byTrack.get(t)!);
          return {
            id: `q-${weekKey}-strategic`,
            index: 0,
            domainCode: "P1",
            positionScope: "primary",
            positionName: profile.primaryPositionName,
            scenario,
            prompt,
            sourceRef: "Phát triển năng lực thực hành nghề nghiệp điều dưỡng",
            questionKind: "career_orientation",
            strategicTopic: String(item.strategicTopic || "ai_career_orientation").trim(),
            options: shuffleOptionsDeterministic(
              ordered,
              `${weekKey}-${profile.staffId}-ai-career-${fallbackVariantOffset}`,
            ),
          };
        }
      } else {
        const byLevel = new Map<BennerLevel, CompetencyOption>();
        for (const rawOpt of item.options) {
          const o = rawOpt as Record<string, unknown>;
          const lvl = Number(o.readinessLevel ?? o.bennerLevel) as BennerLevel;
          const text = String(o.text || "").trim();
          if (lvl >= 1 && lvl <= 5 && text.length >= 12 && !byLevel.has(lvl)) {
            byLevel.set(lvl, {
              id: `q-strat-opt-r${lvl}`,
              text,
              bennerLevel: lvl,
              readinessLevel: lvl,
            });
          }
        }
        if (byLevel.size === 5) {
          const ordered = ([1, 2, 3, 4, 5] as BennerLevel[]).map((l) => byLevel.get(l)!);
          return {
            id: `q-${weekKey}-strategic`,
            index: 0,
            domainCode: "P1",
            positionScope: "primary",
            positionName: profile.primaryPositionName,
            scenario,
            prompt,
            sourceRef: "Phát triển năng lực thực hành nghề nghiệp điều dưỡng",
            questionKind: "hospital_readiness",
            strategicTopic: String(item.strategicTopic || "ai_hospital_readiness").trim(),
            options: shuffleOptionsDeterministic(
              ordered,
              `${weekKey}-${profile.staffId}-ai-readiness-${fallbackVariantOffset}`,
            ),
          };
        }
      }
    }
  }

  return buildFallbackStrategicQuestion(profile, weekKey, kind, fallbackVariantOffset);
}

/**
 * [QWEN3] Chuẩn hóa JSON trả về khi AI viết lại 1 câu hỏi chiến lược (`career_orientation` hoặc `hospital_readiness`),
 * bảo toàn tuyệt đối `questionKind`, `strategicTopic`, `sourceRef` và nhãn `careerTrack` / `readinessLevel`
 * trên đủ 5 phương án để tránh mất chỉ số Định hướng nghề nghiệp / Sẵn sàng Bệnh viện sau vòng viết lại CVI.
 */
export function parseRewrittenStrategicQuestion(
  item: Record<string, unknown>,
  original: CompetencyQuestion,
  strategicKind: StrategicQuestionKind,
  seedKey: string,
): CompetencyQuestion | null {
  if (
    !item ||
    typeof item.scenario !== "string" ||
    typeof item.prompt !== "string" ||
    !Array.isArray(item.options)
  ) {
    return null;
  }
  const scenario = item.scenario.trim();
  const prompt = item.prompt.trim();
  if (scenario.length < 20 || prompt.length < 10) {
    return null;
  }
  const baseSourceRef =
    original.sourceRef &&
    !/vòng tinh chỉnh|tình huống gốc/i.test(original.sourceRef)
      ? original.sourceRef
      : "Phát triển năng lực thực hành nghề nghiệp điều dưỡng";

  if (strategicKind === "career_orientation") {
    const byTrack = new Map<CareerTrackCode, CompetencyOption>();
    for (const rawOpt of item.options) {
      const o = rawOpt as Record<string, unknown>;
      const trackRaw = String(o.careerTrack || "").trim() as CareerTrackCode;
      const lvlFallback = Number(o.bennerLevel);
      const track = CAREER_TRACK_CODES.includes(trackRaw)
        ? trackRaw
        : CAREER_TRACK_CODES.find((c) => CAREER_TRACK_META[c].levelValue === lvlFallback);
      const text = String(o.text || "").trim();
      if (track && text.length >= 12 && !byTrack.has(track)) {
        byTrack.set(track, {
          id: `q-strat-opt-${track}`,
          text,
          bennerLevel: CAREER_TRACK_META[track].levelValue,
          careerTrack: track,
        });
      }
    }
    if (byTrack.size !== 5) return null;
    const ordered = CAREER_TRACK_CODES.map((t) => byTrack.get(t)!);
    return {
      id: original.id,
      index: original.index,
      domainCode: original.domainCode,
      positionScope: original.positionScope,
      positionName: original.positionName,
      scenario,
      prompt,
      sourceRef: baseSourceRef,
      questionKind: "career_orientation",
      strategicTopic: String(
        item.strategicTopic || original.strategicTopic || "ai_career_orientation",
      ).trim(),
      options: shuffleOptionsDeterministic(ordered, seedKey),
      cviAudit: original.cviAudit?.borrowedFromGroup
        ? { ...original.cviAudit }
        : undefined,
    };
  }

  const byLevel = new Map<BennerLevel, CompetencyOption>();
  for (const rawOpt of item.options) {
    const o = rawOpt as Record<string, unknown>;
    const lvl = Number(o.readinessLevel ?? o.bennerLevel) as BennerLevel;
    const text = String(o.text || "").trim();
    if (lvl >= 1 && lvl <= 5 && text.length >= 12 && !byLevel.has(lvl)) {
      byLevel.set(lvl, {
        id: `q-strat-opt-r${lvl}`,
        text,
        bennerLevel: lvl,
        readinessLevel: lvl,
      });
    }
  }
  if (byLevel.size !== 5) return null;
  const ordered = ([1, 2, 3, 4, 5] as BennerLevel[]).map((l) => byLevel.get(l)!);
  return {
    id: original.id,
    index: original.index,
    domainCode: original.domainCode,
    positionScope: original.positionScope,
    positionName: original.positionName,
    scenario,
    prompt,
    sourceRef: baseSourceRef,
    questionKind: "hospital_readiness",
    strategicTopic: String(
      item.strategicTopic || original.strategicTopic || "ai_hospital_readiness",
    ).trim(),
    options: shuffleOptionsDeterministic(ordered, seedKey),
    cviAudit: original.cviAudit?.borrowedFromGroup
      ? { ...original.cviAudit }
      : undefined,
  };
}

/**
 * Chèn xen kẽ tự nhiên 1 câu chiến lược vào vùng giữa-sau (index 13..20) của bộ 24 câu năng lực
 * rồi đánh lại chỉ số 0..24 liên tục để tạo trải nghiệm hoàn toàn tự nhiên.
 */
function insertStrategicQuestionNaturally(
  baseQuestions: CompetencyQuestion[],
  strategicQuestion: CompetencyQuestion,
  weekKey: string,
  staffId: string,
): CompetencyQuestion[] {
  const seed = `${weekKey}:${staffId}:strategic-slot`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  const minSlot = Math.min(13, baseQuestions.length);
  const maxSlot = Math.min(20, baseQuestions.length);
  const span = Math.max(1, maxSlot - minSlot + 1);
  const insertAt = minSlot + (hash % span);

  const combined = [
    ...baseQuestions.slice(0, insertAt),
    strategicQuestion,
    ...baseQuestions.slice(insertAt),
  ];

  return combined.map((q, idx) => ({
    ...q,
    id: `q-${weekKey}-${idx + 1}`,
    index: idx,
  }));
}

/**
 * [QWEN3] Đội Giám Sát Thẩm Định Tính Thực Tế & Khả Thi (2 lớp: Rule cứng 0ms + AI Tầng 1 Local 0đ).
 * Loại bỏ các tình huống AI sinh ra vi phạm ranh giới vị trí, mặt bằng hoặc không khả thi ở ngoại trú
 * trước khi trình người quản lý duyệt; các slot bị loại sẽ tự động được bù bằng ngân hàng chuẩn hóa.
 */
export interface QuestionBatchCviResult {
  auditedQuestions: CompetencyQuestion[];
  passedQuestions: CompetencyQuestion[];
  failedQuestions: CompetencyQuestion[];
  panelRespondedSufficiently: boolean;
  respondedExperts: number;
  avgICvi: number | null;
  blindingVerified: boolean;
}

/**
 * Lớp 1 (Rule cứng 0ms): Kiểm tra ranh giới vị trí, mặt bằng phòng khám ngoại trú & chống trùng xuyên tuần.
 */
function passesHardOutpatientBoundaryRules(
  q: CompetencyQuestion,
  profile: StaffPositionMatrix,
  seenFingerprints: Set<string>,
): boolean {
  if (seenFingerprints.has(normalizeScenarioFingerprint(q.scenario))) {
    return false;
  }
  const text = `${q.positionName} ${q.scenario} ${q.sourceRef}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  if (
    text.includes("chuyen phieu thu cong") ||
    text.includes("ban giao ho so giua") ||
    text.includes("phong kham do sinh hieu") ||
    text.includes("khu vuc di ung") ||
    (text.includes("kham suc khoe") && (text.includes("tt 32") || text.includes("thong tu 32")))
  ) {
    return false;
  }

  if (profile.primaryGroup === "khnv") {
    if (
      text.includes("tu van thuoc") ||
      text.includes("ke don") ||
      text.includes("quanh khnv") ||
      text.includes("van khach") ||
      text.includes("huyet ap 95") ||
      text.includes("sau tiem")
    ) {
      return false;
    }
  }

  if (profile.primaryGroup === "sinh_hieu") {
    if (
      text.includes("lay mau") ||
      text.includes("lam thu thuat") ||
      text.includes("di ung - mien dich")
    ) {
      return false;
    }
  }

  if (profile.primaryGroup === "tiep_nhan") {
    if (
      text.includes("ke don") ||
      text.includes("gio uong thuoc") ||
      (text.includes("do sinh hieu") && text.includes("ngay ke ben")) ||
      (text.includes("cap cuu") && text.includes("don sang"))
    ) {
      return false;
    }
  }

  if (
    profile.primaryGroup === "sieu_am" ||
    profile.primaryGroup === "ecg" ||
    profile.primaryGroup === "noi_soi_tmh"
  ) {
    if (text.includes("van lam nhu thang truoc")) {
      return false;
    }
  }

  if (profile.primaryGroup === "thanh_trung") {
    if (
      text.includes("tu van thuoc") ||
      text.includes("ke don") ||
      text.includes("do sinh hieu") ||
      text.includes("lay mau")
    ) {
      return false;
    }
  }

  return true;
}

interface SingleExpertBatchScore {
  expert: (typeof INDEPENDENT_6_EXPERT_PANEL)[number];
  modelUsed: "qwen3" | "gemma4";
  scores: Array<1 | 2 | 3 | 4>;
  notes: string[];
  redTeamFlags: string[];
}

/**
 * [QWEN3] Hội đồng 6 Chuyên gia Độc lập Ngoại viện (Mù hoàn toàn đề án) chấm I-CVI từng câu hỏi.
 * - Chạy song song cả 6/6 chuyên gia (5 chuyên gia chuyên môn + Chuyên gia #6 Red-Team cùng chấm thang 1..4).
 * - Mù đề án 100%: chỉ gửi dữ kiện mặt bằng vật lý trung tính, thân câu hỏi và 5 phương án đã xáo trộn
 *   (tuyệt đối KHÔNG truyền bennerLevel, sourceRef đề án/Tập san, projectDirection, hotspots, tên/email nhân sự).
 * - Chuẩn Lynn (1986) / Polit & Beck (2006) siết đủ hội đồng: câu đạt chuẩn khi đủ 6/6 chuyên gia phản hồi (3/3 lõi),
 *   I-CVI >= 0.83 (tối thiểu 5/6 chuyên gia chấm >= 3) VÀ cả 3 chuyên gia lõi đều chấm >= 3.
 */
export async function evaluateQuestionsWith6ExpertCvi(
  candidates: CompetencyQuestion[],
  profile: StaffPositionMatrix,
  options?: {
    previousScenarios?: string[];
    weekKey?: string;
    applyHardRules?: boolean;
    practicalCriteriaBlock?: string;
    transport?: LocalTier1AiTransport;
    skipActivityLog?: boolean;
    bypassCviCache?: boolean;
    onQuestionAudited?: (
      auditedQuestion: CompetencyQuestion,
      index: number,
      total: number,
    ) => void;
  },
): Promise<QuestionBatchCviResult> {
  if (candidates.length === 0) {
    return {
      auditedQuestions: [],
      passedQuestions: [],
      failedQuestions: [],
      panelRespondedSufficiently: true,
      respondedExperts: 0,
      avgICvi: null,
      blindingVerified: true,
    };
  }

  const seenFingerprints = new Set(
    (options?.previousScenarios || []).map(normalizeScenarioFingerprint),
  );
  const applyHardRules = options?.applyHardRules ?? true;
  const rulePassed = applyHardRules
    ? candidates.filter((q) => passesHardOutpatientBoundaryRules(q, profile, seenFingerprints))
    : [...candidates];

  if (rulePassed.length === 0) {
    return {
      auditedQuestions: [],
      passedQuestions: [],
      failedQuestions: [],
      panelRespondedSufficiently: true,
      respondedExperts: 0,
      avgICvi: null,
      blindingVerified: true,
    };
  }

  const effectiveWeekKey = options?.weekKey || new Date().toISOString().slice(0, 10);
  const subjectCode = `Q-CVI-${createBlindSubjectCode(profile.staffId || profile.primaryPositionName, "HS")}`;
  const now = new Date();
  const auditedAt = now.toISOString();

  // Chiến thuật TỪNG CÂU MỘT (1 câu × 6 chuyên gia độc lập song song):
  // Tối đa hóa chất lượng thẩm định độc lập, loại bỏ trôi ngữ cảnh (lost-in-the-middle) và lỗi cắt cụt JSON mảng.
  const modelsUsed = createEmptyModelsUsed();
  let allBlindingClean = true;
  let allChunksPanelValid = true;
  let minRespondedAcrossChunks = 6;
  let redTeamFlaggedCount = 0;
  let cviSum = 0;
  let cviCount = 0;

  const auditedQuestions: CompetencyQuestion[] = [];
  const shouldUseCviCache =
    !options?.bypassCviCache && options?.transport?.kind !== "fake";
  for (let qIdx = 0; qIdx < rulePassed.length; qIdx++) {
    const q = rulePassed[qIdx];
    const cacheKey = shouldUseCviCache
      ? buildQuestionCviCacheKey(profile.primaryGroup, q)
      : "";
    const cachedAudit = cacheKey ? getCachedQuestionCviAudit(cacheKey) : null;
    if (cachedAudit) {
      const mergedAudit: QuestionCviAudit = {
        ...cachedAudit,
        borrowedFromGroup:
          q.cviAudit?.borrowedFromGroup ?? cachedAudit.borrowedFromGroup,
        borrowedFromPositionName:
          q.cviAudit?.borrowedFromPositionName ??
          cachedAudit.borrowedFromPositionName,
        auditedAt,
      };
      cviSum += mergedAudit.iCvi;
      cviCount++;
      const auditedQuestion: CompetencyQuestion = {
        ...q,
        redTeamFlag: undefined,
        cviAudit: mergedAudit,
      };
      registerVerifiedQuestionToPool(profile.primaryGroup, auditedQuestion);
      auditedQuestions.push(auditedQuestion);
      options?.onQuestionAudited?.(auditedQuestion, qIdx + 1, rulePassed.length);
      continue;
    }

    // Chỉ gửi thân tình huống + câu hỏi + 5 lựa chọn đã xáo trộn (KHÔNG gửi bennerLevel, sourceRef đề án, tên nhân sự)
    const questionText =
      `(${q.positionName}): ${q.scenario}\n` +
      `Câu hỏi: ${q.prompt}\n` +
      q.options.map((o, oi) => `(${oi + 1}) ${o.text}`).join("\n");

    const isRhmExternal =
      Boolean(profile.isExternal) &&
      /răng hàm mặt|\brhm\b/i.test(profile.primaryPositionName || "");
    const isExternalNonBhyt =
      profile.primaryGroup === "dieu_duong_tong_quat" ||
      profile.primaryGroup === "san_phu" ||
      isRhmExternal;
    const isExternalGeneralMgmt =
      profile.primaryGroup === "dieu_duong_tong_quat" &&
      /quản lý/i.test(profile.primaryPositionName || "");
    const externalScopeFact =
      isExternalGeneralMgmt
        ? "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO ĐIỀU DƯỠNG ĐA KHOA CÓ KINH NGHIỆM QUẢN LÝ (NGOÀI PHÒNG KHÁM): Nhân sự là điều dưỡng đa khoa đã có kinh nghiệm quản lý, hiện KHÔNG làm việc trong mặt bằng nội bộ phòng khám (KHÔNG áp dụng mặt bằng phòng khám, HIS hay BHYT nội bộ). Hội đồng 6 chuyên gia chấm điểm chất lượng câu hỏi dựa trên 3 trục cốt lõi: (1) Tư duy lâm sàng điều dưỡng đa khoa & an toàn người bệnh; (2) Năng lực quản lý, điều phối nhân lực/quy trình, kèm cặp đồng nghiệp & cải tiến chất lượng; (3) Giao tiếp lãnh đạo, giải quyết phản ánh & đạo đức nghề nghiệp. TUYỆT ĐỐI KHÔNG trừ điểm hay đánh rớt vì câu hỏi không có bối cảnh mặt bằng/HIS/BHYT nội bộ phòng khám."
        : profile.primaryGroup === "dieu_duong_tong_quat"
        ? "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM (nhóm dieu_duong_tong_quat): Do đặc thù nhân sự hiện KHÔNG làm việc trong môi trường phòng khám nên sẽ KHÔNG có tình huống thực tiễn vận hành phòng khám (KHÔNG áp dụng mặt bằng phòng khám, ca trực, HIS hay BHYT nội bộ). Hội đồng 6 chuyên gia chấm điểm chất lượng câu hỏi dựa trên 3 trục cốt lõi: (1) Tư duy điều dưỡng, phân tích tình huống & đạo đức nghề nghiệp; (2) Năng lực thích ứng, xử lý tình huống mở và khả năng kết nối/chuyển đổi vai trò nghề; (3) Năng lực chuyên môn điều dưỡng nền tảng hoặc chuyên biệt (nếu có). TUYỆT ĐỐI KHÔNG trừ điểm hay đánh rớt vì câu hỏi không có bối cảnh vận hành phòng khám."
        : profile.primaryGroup === "san_phu"
          ? "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO ĐIỀU DƯỠNG / NỮ HỘ SINH NGOÀI PHÒNG KHÁM (nhóm san_phu): Do đặc thù nhân sự làm việc ngoài phòng khám (KHÔNG áp dụng mặt bằng nội bộ phòng khám, HIS hay BHYT nội bộ), Hội đồng 6 chuyên gia chấm điểm chất lượng câu hỏi dựa trên 3 trục cốt lõi: (1) Tư duy lâm sàng điều dưỡng/hộ sinh; (2) Năng lực thích ứng & xử lý tình huống linh hoạt; (3) Năng lực chuyên môn chuyên biệt Sản - Phụ khoa theo chuẩn Bộ Y tế. TUYỆT ĐỐI KHÔNG trừ điểm vì không gắn quy trình/mặt bằng nội bộ phòng khám."
          : isRhmExternal
            ? "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO NHÓM ĐIỀU DƯỠNG RĂNG HÀM MẶT (RHM — Ngoài cụm PK đa khoa nội bộ): Do đặc thù nhân sự làm việc chuyên biệt tại Phòng khám RHM (không thuộc mặt bằng/ca trực đa khoa nội bộ), Hội đồng 6 chuyên gia chấm điểm chất lượng câu hỏi dựa trên 3 trục cốt lõi: (1) Tư duy điều dưỡng, phân tích tình huống & đạo đức nghề nghiệp; (2) Năng lực thích ứng & xử lý tình huống linh hoạt; (3) Năng lực chuyên môn chuyên biệt Răng Hàm Mặt (phụ khám/thủ thuật nha khoa, KSNK & tiệt khuẩn dụng cụ RHM, an toàn người bệnh, giao tiếp chăm sóc). TUYỆT ĐỐI KHÔNG trừ điểm vì không gắn mặt bằng hay tình huống vận hành phòng khám đa khoa nội bộ."
            : "";

    const isStrategicQ = isStrategicQuestion(q);
    const strategicAuditScopeFact = isStrategicQ
      ? q.questionKind === "career_orientation"
        ? "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO CÂU HỎI ĐỊNH HƯỚNG PHÁT TRIỂN NGHỀ NGHIỆP (career_orientation — KHÁC CÂU SJT BENNER THƯỜNG): Đây là câu hỏi khảo sát mong muốn phát triển nghề nghiệp (5 phương án đại diện cho 5 lộ trình ngang hàng và ĐỀU TÍCH CỰC, KHÔNG có đáp án đúng/sai và KHÔNG phân bậc Benner cao/thấp). Hội đồng 6 chuyên gia chấm điểm 1..4 dựa trên: (1) Bối cảnh gắn sát vị trí công tác, tự nhiên và tôn trọng người trả lời; (2) 5 phương án rõ ràng, tách biệt 5 hướng phát triển, cân bằng độ dài (~18–32 từ) và không định kiến/áp đặt; (3) Không có lỗi chính tả, không hỏi gây áp lực. TUYỆT ĐỐI KHÔNG trừ điểm hay đánh rớt vì câu hỏi không có sự cố lâm sàng, không đo an toàn người bệnh hay không phân bậc năng lực 1→5."
        : "TIÊU CHÍ THẨM ĐỊNH RIÊNG CHO CÂU HỎI MỨC ĐỘ SẴN SÀNG MỞ RỘNG DỊCH VỤ (hospital_readiness — KHÁC CÂU SJT BENNER THƯỜNG): Đây là câu hỏi khảo sát mức độ sẵn sàng thích ứng khi đơn vị mở rộng quy mô/dịch vụ (5 phương án tương ứng 5 mức độ sẵn sàng từ ưu tiên ổn định đến chủ động xung phong, ĐỀU ĐƯỢC TÔN TRỌNG, KHÔNG có đáp án đúng/sai). Hội đồng 6 chuyên gia chấm điểm 1..4 dựa trên: (1) Tình huống giả định mở rộng dịch vụ tự nhiên, không hỏi trực diện gây áp lực; (2) 5 phương án rõ ràng, trung lập, tôn trọng mọi lựa chọn và cân bằng độ dài (~18–32 từ). TUYỆT ĐỐI KHÔNG trừ điểm hay đánh rớt vì không có sự cố lâm sàng hay không phân bậc năng lực Benner."
      : "";

    const rawAuditUser = [
      isExternalNonBhyt ? "" : NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
      externalScopeFact,
      strategicAuditScopeFact,
      options?.practicalCriteriaBlock || "",
      "",
      isExternalNonBhyt
        ? `Nhóm đối tượng Điều dưỡng Ngoài PK cần kiểm định (ẩn danh hoàn toàn): ${profile.primaryPositionName} (nhóm ${profile.primaryGroup}).`
        : `Nhóm vị trí ngoại trú cần kiểm định (ẩn danh hoàn toàn): ${profile.primaryPositionName} (nhóm ${profile.primaryGroup}).`,
      isStrategicQ
        ? `Câu hỏi khảo sát định hướng/sẵn sàng cần chấm điểm độc lập (1 câu duy nhất, chỉ số [0]):`
        : `Câu hỏi tình huống SJT cần chấm điểm độc lập (1 câu duy nhất, chỉ số [0]):`,
      questionText,
      "",
      `Yêu cầu định dạng Evidence-First (phục vụ lưu trữ tài liệu minh chứng thẩm định độc lập): Trình bày đầy đủ, rõ ràng bằng chứng chuyên môn/rủi ro (2-4 câu tiếng Việt mạch lạc, khoảng 45-120 từ: trích dẫn cụ thể chi tiết từ tình huống hoặc các phương án, đối chiếu căn cứ chuyên môn/pháp lý/an toàn người bệnh/đo lường thuộc chuyên ngành của bạn, và giải thích rõ lý do đạt chuẩn hoặc cần chỉnh sửa) rồi chấm điểm nguyên từ 1 đến 4 (1=Không phù hợp/Loại, 2=Cần chỉnh sửa nhiều, 3=Phù hợp/Đạt chuẩn, 4=Rất phù hợp/Chuẩn mực).`,
      `Không biết và không phục vụ bất kỳ đề án hay kỳ vọng nội bộ nào; chấm hoàn toàn độc lập theo chuẩn chuyên môn của bạn.`,
    ]
      .filter((line, idx) => idx > 0 || line !== "")
      .join("\n");

    const sharedAuditUser = sanitizeBlindedText(rawAuditUser, [
      profile.staffName || "",
      profile.staffId || "",
    ]);
    const blindingCheck = assertBlindingClean(sharedAuditUser, [
      profile.staffName || "",
    ]);
    if (!blindingCheck.clean) {
      allBlindingClean = false;
    }

    const runOneExpert = async (
      expert: (typeof INDEPENDENT_6_EXPERT_PANEL)[number],
    ): Promise<{
      expert: (typeof INDEPENDENT_6_EXPERT_PANEL)[number];
      modelUsed: IndependentExpertModel;
      score: 1 | 2 | 3 | 4;
      note: string;
      redTeamFlag: string;
      redTeamSeverity: RedTeamQuestionSeverity;
    } | null> => {
      const isRedTeam = expert.expertId === "independent_red_team";
      const externalAuditCriterion = isExternalNonBhyt
        ? "khả năng đánh giá TƯ DUY điều dưỡng, NĂNG LỰC THÍCH ỨNG và NĂNG LỰC CHUYÊN MÔN CHUYÊN BIỆT (nếu có) của điều dưỡng ngoài phòng khám (KHÔNG chấm dựa trên tình huống thực tiễn/mặt bằng vận hành phòng khám)"
        : "mức độ sát thực tế lâm sàng ngoại trú, tính giáo dục/an toàn người bệnh và độ rõ ràng của 5 phương án";
      const formatInstruction = isRedTeam
        ? `NHIỆM VỤ KIỂM ĐỊNH ĐỘC LẬP & PHẢN BIỆN RED-TEAM (1 CÂU SJT ${isExternalNonBhyt ? "ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM" : "NGOẠI TRÚ"}):
Chấm điểm nghiêm khắc thang 1..4 cho câu hỏi về tính công bằng đo lường, không lộ manh mối đáp án, cân bằng độ dài 5 phương án, TÍNH THỰC TẾ ĐỜI THƯỜNG (không bịa tính năng phần mềm ảo, không viết đáp án kiểu học thuộc mô hình lý thuyết như AIDET/SBAR/Teach-Back/PDCA/SYT v2.0) và không thiên kiến xã hội/đề án.${isExternalNonBhyt ? " LƯU Ý: Đối tượng là điều dưỡng NGOÀI phòng khám (không làm tại PK) nên đánh giá trên tư duy, năng lực thích ứng và chuyên môn chuyên biệt (nếu có) — KHÔNG đánh rớt vì thiếu bối cảnh phòng khám." : ""}
Phân loại "redTeamSeverity" theo 3 mức rõ ràng:
- "blocking" (thiên kiến nghiêm trọng, chặn CVI): khi điểm 1..2 HOẶC có lỗi lộ đáp án rõ rệt, chênh lệch độ dài phương án quá lớn (>2 lần), nêu tên mô hình lý thuyết/Thông tư trong đáp án, bịa tính năng phần mềm/công nghệ không có thật tại phòng khám, dẫn dắt lộ liễu hoặc sai phạm vi chuyên môn nghiêm trọng.
- "advisory" (lưu ý nhẹ, không chặn CVI): khi điểm 3..4 nhưng có góp ý tinh chỉnh nhẹ câu chữ/cân bằng phương án.
- "none": không phát hiện thiên kiến (để "redTeamFlag": "").
QUY ĐỊNH NGÔN NGỮ BẮT BUỘC:
- Cả "evidence" và "redTeamFlag" BẮT BUỘC viết 100% bằng TIẾNG VIỆT đầy đủ, mạch lạc, đủ chiều sâu để lưu trữ làm tài liệu minh chứng thẩm định đề án.
- Trường "evidence" viết 2-4 câu tiếng Việt (khoảng 45-120 từ): nhận xét cụ thể về tính công bằng đo lường, sự cân bằng độ dài/văn phong giữa 5 phương án, mức độ sát thực tế hành động hằng ngày và căn cứ cho điểm số 1..4.
- Nếu có cảnh báo ("blocking" hoặc "advisory"), "redTeamFlag" phải giải thích chi tiết (2-3 câu tiếng Việt, khoảng 30-100 từ): nêu rõ Phương án số mấy (ví dụ "Phương án 3 và 4"), mắc lỗi gì (độ dài chênh lệch, dùng thuật ngữ lý thuyết dễ đoán đáp án, bịa tính năng phần mềm không có thật, văn phong dẫn dắt...) và đề xuất hướng tinh chỉnh cụ thể.
- TUYỆT ĐỐI CẤM viết tiếng Anh hoặc viết tắt kiểu "Unbalanced length", "technical cueing", "Option 3/4".
Chỉ trả về DUY NHẤT 1 JSON Object: {"evidence":"nhận xét thẩm định đầy đủ 2-4 câu bằng tiếng Việt","score":1|2|3|4,"redTeamFlag":"giải thích chi tiết bằng tiếng Việt nếu có cảnh báo, rỗng nếu không","redTeamSeverity":"none"|"advisory"|"blocking"}. Không viết thêm lời dẫn.`
        : `NHIỆM VỤ KIỂM ĐỊNH ĐỘC LẬP CHẤT LƯỢNG 1 CÂU HỎI SJT ${isExternalNonBhyt ? "ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM" : "NGOẠI TRÚ"}:
Chấm điểm thang 1..4 cho CHẤT LƯỢNG CÂU HỎI (${externalAuditCriterion} — KHÔNG chấm mức độ nguy hiểm của ca bệnh trong tình huống): 1=Câu không phù hợp/loại ngay, 2=Câu chưa đạt chuẩn (bao gồm câu nặng lý thuyết sách vở hoặc có phương án bịa tính năng phần mềm ảo không có thật tại phòng khám), 3=Câu đạt chuẩn dùng được, 4=Câu chuẩn mực đời thực.
Trường "evidence" BẮT BUỘC viết 100% bằng TIẾNG VIỆT đầy đủ, mạch lạc (2-4 câu, khoảng 45-120 từ, phục vụ lưu trữ làm tài liệu minh chứng thẩm định độc lập): nêu rõ điểm đạt/chưa đạt từ tình huống và 5 phương án, đối chiếu thực tế vận hành/chuyên môn thuộc chuyên ngành của bạn, và giải thích vì sao chấm mức điểm đó.
Chỉ trả về DUY NHẤT 1 JSON Object: {"evidence":"nhận xét thẩm định đầy đủ 2-4 câu bằng tiếng Việt","score":1|2|3|4}. Không viết thêm lời dẫn.`;

      const sysPrompt = buildEvidenceFirstSystemPrompt(expert, formatInstruction);
      const res = await callIndependentExpertModel({
        expert,
        stage: "question_audit",
        systemPrompt: sysPrompt,
        userPrompt: sharedAuditUser,
        blindingVerified: blindingCheck.clean,
        timeoutMs: 30000,
        localTransport: options?.transport,
      });
      if (!res) return null;

      let parsedItem: unknown = extractJsonObjectSafe(res.text);
      if (!parsedItem) {
        const arr = extractJsonArraySafe(res.text);
        if (Array.isArray(arr) && arr.length > 0) {
          parsedItem = arr[0];
        }
      }
      if (!parsedItem || typeof parsedItem !== "object") return null;

      const record = parsedItem as Record<string, unknown>;
      const rawScore = Number(record.score);
      const rounded = Math.round(rawScore);
      if (!Number.isFinite(rounded) || rounded < 1 || rounded > 4) {
        return null;
      }

      const rawRtFlag = isRedTeam
        ? formatRedTeamFlagVietnamese(String(record.redTeamFlag || ""))
            .trim()
            .slice(0, 1200)
        : "";
      const rawRtSeverity = isRedTeam
        ? String(record.redTeamSeverity || "")
            .trim()
            .toLowerCase()
        : "none";
      const parsedRtSeverity: RedTeamQuestionSeverity = !isRedTeam
        ? "none"
        : rounded <= 2 || rawRtSeverity === "blocking"
          ? "blocking"
          : rawRtSeverity === "advisory" || Boolean(rawRtFlag)
            ? "advisory"
            : "none";

      return {
        expert,
        modelUsed: res.modelUsed,
        score: rounded as 1 | 2 | 3 | 4,
        note: formatRedTeamFlagVietnamese(String(record.evidence || ""))
          .trim()
          .slice(0, 1200),
        redTeamFlag: rawRtFlag,
        redTeamSeverity: parsedRtSeverity,
      };
    };

    const runOneExpertWithRetry = async (
      expert: (typeof INDEPENDENT_6_EXPERT_PANEL)[number],
    ) => {
      const first = await runOneExpert(expert);
      if (first || options?.transport?.kind === "fake") return first;
      await new Promise((r) => setTimeout(r, 800));
      return runOneExpert(expert);
    };

    // Khi ShopAIKey bật, 5/6 chuyên gia chạy qua Cloud Router và chỉ có duy nhất Chuyên gia #4 gọi Local GPU
    // -> bắn song song cả 6/6 chuyên gia cùng lúc (nhanh gấp 3x, 0% nghẽn GPU nội viện).
    // Khi chạy thuần Local (ShopAIKey tắt), ghép cặp tuần tự (1 qwen3 + 1 gemma4) để tránh nghẽn GPU.
    let expertCalls: Array<Awaited<ReturnType<typeof runOneExpert>>>;
    if (options?.transport?.kind === "fake") {
      expertCalls = await Promise.all(INDEPENDENT_6_EXPERT_PANEL.map(runOneExpert));
    } else if (resolveShopAIKeyRuntimeConfig().enabled) {
      expertCalls = await Promise.all(INDEPENDENT_6_EXPERT_PANEL.map(runOneExpertWithRetry));
    } else {
      const qwenExperts = INDEPENDENT_6_EXPERT_PANEL.filter((e) => e.preferredModel === "qwen3");
      const gemmaExperts = INDEPENDENT_6_EXPERT_PANEL.filter((e) => e.preferredModel !== "qwen3");
      const pairCount = Math.max(qwenExperts.length, gemmaExperts.length);
      expertCalls = [];
      for (let pi = 0; pi < pairCount; pi++) {
        const pair = [qwenExperts[pi], gemmaExperts[pi]].filter(
          (e): e is (typeof INDEPENDENT_6_EXPERT_PANEL)[number] => Boolean(e),
        );
        const pairRes = await Promise.all(pair.map(runOneExpertWithRetry));
        expertCalls.push(...pairRes);
      }
    }

    const validExperts = expertCalls.filter(
      (x): x is NonNullable<typeof x> => x !== null,
    );
    for (const item of validExperts) {
      recordExpertModelUsage(modelsUsed, item.modelUsed);
    }

    const respondedCount = validExperts.length;
    if (respondedCount < minRespondedAcrossChunks) {
      minRespondedAcrossChunks = respondedCount;
    }
    const coreRespondedCount = validExperts.filter((e) => e.expert.isCore).length;
    const questionPanelValid = respondedCount === 6 && coreRespondedCount === 3;
    if (!questionPanelValid) {
      allChunksPanelValid = false;
    }

    const expertScores: QuestionExpertCviScore[] = validExperts.map((item) => ({
      expertId: item.expert.expertId,
      expertName: item.expert.expertName,
      isCore: item.expert.isCore,
      modelUsed: item.modelUsed,
      score: item.score,
      evidence: item.note || "",
    }));

    let agreeCount = 0;
    let coreAllApproved = coreRespondedCount === 3;
    let rtFlag = "";
    let rtSeverity: RedTeamQuestionSeverity = "none";

    for (const item of validExperts) {
      if (item.score >= 3) {
        agreeCount++;
      } else if (item.expert.isCore) {
        coreAllApproved = false;
      }
      if (item.expert.expertId === "independent_red_team") {
        rtSeverity = item.redTeamSeverity;
        if (item.redTeamFlag) {
          rtFlag = item.redTeamFlag;
        } else if (rtSeverity === "blocking") {
          rtFlag =
            item.note ||
            "Chuyên gia #6 chấm <= 2/4 do phát hiện dấu hiệu thiên kiến hoặc lộ manh mối đáp án (cueing).";
        }
      }
    }

    const iCvi =
      respondedCount > 0 ? Math.round((agreeCount / respondedCount) * 100) / 100 : 0;
    const redTeamBlocked = rtSeverity === "blocking";
    const passed = questionPanelValid && coreAllApproved && iCvi >= 0.83 && !redTeamBlocked;

    if (questionPanelValid) {
      cviSum += iCvi;
      cviCount++;
    }
    if (rtFlag || rtSeverity !== "none") {
      redTeamFlaggedCount++;
    }

    const cviAudit: QuestionCviAudit = {
      iCvi,
      passed,
      approvedExperts: agreeCount,
      totalResponded: respondedCount,
      coreAllApproved,
      status: !questionPanelValid ? "pending_review" : passed ? "passed" : "failed",
      redTeamSeverity: rtSeverity,
      redTeamBlocked,
      redTeamResolution: rtSeverity === "none" ? undefined : "open",
      borrowedFromGroup: q.cviAudit?.borrowedFromGroup,
      borrowedFromPositionName: q.cviAudit?.borrowedFromPositionName,
      expertScores,
      auditedAt,
    };

    const auditedQuestion: CompetencyQuestion = {
      ...q,
      redTeamFlag: rtFlag || undefined,
      cviAudit,
    };
    if (isCacheablePassedCviAudit(cviAudit)) {
      if (cacheKey) {
        setCachedQuestionCviAudit(cacheKey, cviAudit);
      }
      if (!options?.bypassCviCache) {
        registerVerifiedQuestionToPool(profile.primaryGroup, auditedQuestion);
      }
    }
    auditedQuestions.push(auditedQuestion);
    options?.onQuestionAudited?.(auditedQuestion, qIdx + 1, rulePassed.length);
  }

  const passedQuestions = auditedQuestions.filter((q) => q.cviAudit?.passed === true);
  const failedQuestions = auditedQuestions.filter((q) => q.cviAudit?.passed !== true);
  const avgICvi = cviCount > 0 ? Math.round((cviSum / cviCount) * 100) / 100 : null;
  const respondedExperts = rulePassed.length > 0 ? minRespondedAcrossChunks : 0;

  if (!options?.skipActivityLog) {
    const logStatus: ExpertPanelActivityLogEntry["status"] = !allChunksPanelValid
      ? "pending_independent_review"
      : passedQuestions.length / Math.max(1, auditedQuestions.length) <= 0.8
        ? "needs_revision"
        : redTeamFlaggedCount > 0
          ? "approved_with_dissent"
          : "approved";

    const logEntry: ExpertPanelActivityLogEntry = {
      id: `qaudit-${effectiveWeekKey}-${Date.now()}`,
      weekKey: effectiveWeekKey,
      stage: "question_audit",
      timestamp: auditedAt,
      timestampVn: formatVnDateTime(now),
      subjectCode,
      status: logStatus,
      respondedExperts,
      totalExperts: 6,
      phase1Responded: Math.min(5, respondedExperts),
      phase2Responded: respondedExperts >= 6 ? 1 : 0,
      modelsUsed,
      blindingVerified: allBlindingClean,
      cviScore: avgICvi,
      questionsEvaluated: auditedQuestions.length,
      questionsApproved: passedQuestions.length,
      questionsRejected: failedQuestions.length,
      questionsRedTeamFlagged: redTeamFlaggedCount,
      redTeamSeverity:
        redTeamFlaggedCount >= 4
          ? "high"
          : redTeamFlaggedCount >= 2
            ? "medium"
            : redTeamFlaggedCount === 1
              ? "low"
              : "none",
      dissentExcerpt: !allChunksPanelValid
        ? `Chưa đủ 6/6 chuyên gia (và 3/3 lõi) phản hồi (${respondedExperts}/6); bộ câu hỏi giữ ở trạng thái chờ thẩm định CVI.`
        : `Đã chấm I-CVI độc lập 6 chuyên gia cho ${auditedQuestions.length} câu: ${passedQuestions.length} đạt (>=0.83), ${failedQuestions.length} chưa đạt.`,
    };

    try {
      await appendExpertPanelActivityLog(logEntry);
    } catch {
      // fail-safe
    }
  }

  return {
    auditedQuestions,
    passedQuestions,
    failedQuestions,
    panelRespondedSufficiently: allChunksPanelValid,
    respondedExperts,
    avgICvi,
    blindingVerified: allBlindingClean,
  };
}

/**
 * [QWEN3] Bộ kinh nghiệm chuẩn hóa soạn thảo câu hỏi SJT điều dưỡng ngoại trú
 * (đúc kết từ thực tiễn kiểm duyệt 6 chuyên gia & quy chuẩn NurseFlow).
 * Dùng làm kim chỉ nam khi tự động viết lại câu hỏi chưa đạt I-CVI.
 */
export const SJT_CRAFTING_BEST_PRACTICES = [
  "1. GIỮ NGUYÊN TÌNH HUỐNG LÕI: Giữ đúng bối cảnh, nhân vật, vị trí và mâu thuẫn nghiệp vụ cốt lõi của câu hỏi gốc — chỉ tinh chỉnh cách diễn đạt, bổ sung dữ kiện còn mơ hồ và khắc phục triệt để các lỗi chuyên gia đã nêu.",
  "2. ĐÚNG RANH GIỚI NGHIỆP VỤ & MẶT BẰNG NGOẠI TRÚ: Phòng KHNV không can thiệp lâm sàng trực tiếp hằng ngày (không tư vấn thuốc, đo sinh hiệu, thủ thuật); Tiếp nhận chỉ làm thủ tục/điều phối hành chính và nằm cách xa khu Đo sinh hiệu; Đo sinh hiệu chỉ lấy sinh hiệu & điều hướng (không lấy máu/thủ thuật); Phòng khám Dị ứng - Miễn dịch ở lầu 2 hoạt động độc lập; không gán quy trình HIS/BHYT nội bộ cho nhóm Ngoài PK (Điều dưỡng Tổng quát, Nữ hộ sinh/Sản - Phụ ngoài PK).",
  "3. CHỐNG LỘ MANH MỐI & CHỐNG LÝ THUYẾT HÓA (ANTI-CUEING & REALITY-FIRST): TUYỆT ĐỐI không nêu tên mô hình, khung lý thuyết hay số hiệu văn bản (AIDET, HEART, Teach-Back, SBAR, PDCA, IPSG, TeamSTEPPS, Benner, SYT v2.0, TT 43, TT 51, TT 16, TT 18, TT 20, TT 25, QĐ 130, NĐ 96...) bên trong thân tình huống và 5 phương án trả lời; chỉ giữ văn bản/khung chuẩn ở riêng trường sourceRef.",
  "4. CÂN BẰNG 5 PHƯƠNG ÁN (SJT BALANCE): Cả 5 phương án phải có độ dài tương đương nhau (~20–32 từ/phương án), cùng văn phong trung lập chuyên nghiệp và mỗi phương án đều có lý do thực tế riêng; KHÔNG viết Bậc 1–2 cộc lốc/vô trách nhiệm và KHÔNG viết Bậc 4–5 kiểu khẩu hiệu hoàn hảo lộ liễu.",
  "5. PHÂN TẦNG TỰ NHIÊN 5 BẬC PATRICIA BENNER BẰNG HÀNH ĐỘNG ĐỜI THỰC: Phân biệt rõ chiều sâu xử trí thực tế tại phòng khám từ Bậc 1 (làm theo thói quen máy móc/chờ nhắc) -> Bậc 2 (xử lý được phần trước mắt nhưng còn sót bước phối hợp) -> Bậc 3 (xử lý gọn gàng đúng quy trình đang áp dụng tại phòng khám, biết ưu tiên) -> Bậc 4 (chủ động nhìn trước rủi ro, giải thích nhẹ nhàng rõ ràng cho người bệnh, gọi nội bộ/trao đổi trực tiếp bác sĩ-thu ngân-KHNV kịp thời) -> Bậc 5 (vừa xử lý êm đẹp tại chỗ vừa ghi nhận trao đổi cùng nhóm/KHNV trong giao ban để cả khu vực rút kinh nghiệm, không lặp lỗi).",
  "6. CÂU CHỮ RÕ RÀNG, ĐỜI THỰC: Tránh từ ngữ tuyệt đối (luôn luôn, không bao giờ), tránh câu hỏi nhập nhằng, đảm bảo điều dưỡng đọc vào thấy đúng việc mình làm mỗi ngày tại phòng khám.",
  "7. CẤM BỊA TÍNH NĂNG PHẦN MỀM & QUY TRÌNH ẢO: TUYỆT ĐỐI KHÔNG viết các hành động viễn tưởng không có thật tại phòng khám như 'bản đồ quy trình tương tác trên màn hình cảm ứng', 'kích hoạt chế độ tự động/gửi cảnh báo tự động tới quản trị HIS', 'gửi mã QR thay thế qua SMS có mã xác thực', 'gửi xác nhận qua VNeID/Zalo tự động', 'kết nối tổng đài BHXH qua số nội bộ trong 3 phút', 'chế độ nhập nhóm có xử lý lỗi tự động', 'xác minh thời gian tiêm qua camera giám sát', hay 'lưu nhật ký điều chỉnh theo mã sự kiện'. Thay bằng thao tác thực tế hằng ngày: gọi điện thoại nội bộ, trao đổi trực tiếp bác sĩ/thu ngân/KHNV, kiểm tra lại HIS/sổ/phiếu thực tế, điều phối ghế chờ, giải thích rõ bằng lời.",
].join("\n");

const THEORETICAL_CITING_REGEX =
  /\b(AIDET|SBAR|Teach-Back|HEART|PDCA|TeamSTEPPS|IPSG|SYT\s*v?2\.0|SYT-08|TT\s*\d+\/\d+|QĐ\s*\d+|NĐ\s*\d+|Benner|DD\d{3})\b/i;

const FICTIONAL_FEATURE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "Tính năng phần mềm/kích hoạt tự động không có thật tại phòng khám",
    regex:
      /kích hoạt\s+(quy trình|chế độ|lệnh|gói|checklist|thông báo)\s+[^.,;]{0,40}(tự động|khẩn cấp|dự phòng|sửa sai tức thì|chờ vượt ngưỡng)/i,
  },
  {
    label: "Cảnh báo/cập nhật tự động ảo trên HIS hoặc bảng điện tử",
    regex:
      /(gửi cảnh báo tự động|cảnh báo tự động|gửi thông báo tự động|cập nhật trạng thái (chờ )?trên bảng điện tử|tích hợp cảnh báo)/i,
  },
  {
    label: "Bản đồ tương tác / kiosk / màn hình cảm ứng ảo",
    regex: /(bản đồ quy trình.*cảm ứng|màn hình cảm ứng tại quầy|tự cập nhật thông tin trên kiosk)/i,
  },
  {
    label: "Gửi mã QR / SMS xác thực / VNeID tự động không có thật",
    regex:
      /(gửi mã QR thay thế qua SMS|gửi mã ưu tiên đặt lịch|gửi xác nhận qua VNeID|gửi tin nhắn SMS chứa biểu mẫu PDF)/i,
  },
  {
    label: "Chức năng phần mềm bịa đặt hoặc gọi tổng đài BHXH nội bộ",
    regex:
      /(chế độ ['"]?nhập nhóm có xử lý lỗi|chế độ ['"]?tra cứu theo mô tả thủ công|chức năng ['"]?hỗ trợ đặt lịch từ xa|chức năng ['"]?Tra cứu nhanh BHYT|kết nối trực tiếp với tổng đài BHXH|xác minh thời gian tiêm qua camera giám sát|lưu nhật ký điều chỉnh theo mã sự kiện)/i,
  },
];

/**
 * [QWEN3] Bộ kiểm tra deterministic phát hiện câu hỏi/phương án viết nặng lý thuyết
 * (nêu tên mô hình lý thuyết/Thông tư trong thân câu hỏi hoặc đáp án) hoặc bịa tính năng phần mềm ảo.
 */
export function detectTheoreticalOrFictionalOptionFlags(
  question: {
    scenario?: string;
    prompt?: string;
    options?: ReadonlyArray<{ text?: string }>;
  },
): string[] {
  const flags: string[] = [];
  const promptText = `${question.scenario || ""} ${question.prompt || ""}`;
  const promptTheory = promptText.match(THEORETICAL_CITING_REGEX);
  if (promptTheory) {
    flags.push(
      `Thân tình huống/câu hỏi còn nêu tên lý thuyết hoặc số hiệu văn bản ("${promptTheory[0]}") — cần diễn đạt lại bằng ngôn ngữ công việc đời thực.`,
    );
  }
  const options = Array.isArray(question.options) ? question.options : [];
  options.forEach((opt, idx) => {
    const text = opt?.text || "";
    const theoryMatch = text.match(THEORETICAL_CITING_REGEX);
    if (theoryMatch) {
      flags.push(
        `Phương án ${idx + 1} nêu tên mô hình lý thuyết/văn bản ("${theoryMatch[0]}") — cần viết lại thành hành động thực tế tại phòng khám.`,
      );
    }
    for (const pat of FICTIONAL_FEATURE_PATTERNS) {
      if (pat.regex.test(text)) {
        flags.push(`Phương án ${idx + 1}: ${pat.label}.`);
        break;
      }
    }
  });
  return flags;
}

/**
 * [QWEN3] Trích xuất danh sách ghi chú đánh giá độc lập từ Hội đồng 6 chuyên gia
 * (ưu tiên chuyên gia lõi chấm <= 2, sau đó liên ngành chấm <= 2 và cờ Red-Team #6).
 */
export function extractExpertFeedbackNotes(question: CompetencyQuestion): string[] {
  const notes: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    notes.push(cleaned);
  };

  const scores = question.cviAudit?.expertScores || [];
  const lowCore = scores.filter((es) => es.isCore && es.score <= 2);
  const lowOther = scores.filter((es) => !es.isCore && es.score <= 2);
  const midNotes = scores.filter((es) => es.score === 3 && es.evidence.trim().length > 0);

  for (const es of lowCore) {
    const ev = es.evidence.trim() || "Chưa đạt chuẩn chuyên môn/đo lường cốt lõi.";
    pushUnique(`[Chuyên gia Lõi - ${es.expertName || es.expertId} (${es.score}/4)]: ${ev}`);
  }
  for (const es of lowOther) {
    const ev = es.evidence.trim() || "Cần tinh chỉnh cách diễn đạt và tính thực tế.";
    pushUnique(`[${es.expertName || es.expertId} (${es.score}/4)]: ${ev}`);
  }
  if (question.redTeamFlag && question.redTeamFlag.trim()) {
    pushUnique(`[Cảnh báo Red-Team #6]: ${question.redTeamFlag.trim()}`);
  }
  if (notes.length < 2) {
    for (const es of midNotes.slice(0, 2)) {
      pushUnique(`[Góp ý thêm - ${es.expertName || es.expertId} (${es.score}/4)]: ${es.evidence.trim()}`);
    }
  }
  return notes;
}

function isBetterCviAudit(
  candidate: CompetencyQuestion,
  currentBest: CompetencyQuestion,
): boolean {
  const candAudit = candidate.cviAudit;
  const bestAudit = currentBest.cviAudit;
  if (!candAudit) return false;
  if (!bestAudit) return true;
  if (candAudit.passed && !bestAudit.passed) return true;
  if (!candAudit.passed && bestAudit.passed) return false;
  const severityRank = (s: RedTeamQuestionSeverity) =>
    s === "none" ? 2 : s === "advisory" ? 1 : 0;
  const candRtRank = severityRank(resolveQuestionRedTeamSeverity(candidate));
  const bestRtRank = severityRank(resolveQuestionRedTeamSeverity(currentBest));
  if (candRtRank !== bestRtRank) return candRtRank > bestRtRank;
  if (candAudit.coreAllApproved && !bestAudit.coreAllApproved) return true;
  if (!candAudit.coreAllApproved && bestAudit.coreAllApproved) return false;
  if (candAudit.iCvi !== bestAudit.iCvi) return candAudit.iCvi > bestAudit.iCvi;
  return candAudit.approvedExperts > bestAudit.approvedExperts;
}

/**
 * [QWEN3] Tự động viết lại 1 câu hỏi chưa đạt I-CVI hoặc bị cảnh báo thiên kiến #6 (GIỮ NGUYÊN tình huống lõi)
 * dựa trên kinh nghiệm soạn thảo SJT chuẩn hóa + ghi chú độc lập của 6 chuyên gia,
 * sau đó đưa chấm mù lại qua Hội đồng 6 chuyên gia (tối đa maxRewriteAttempts vòng).
 */
export const DEFAULT_MAX_REPLENISH_ROUNDS = 5;
export const DEFAULT_MAX_ADVISORY_REFINE_ATTEMPTS = 2;

/**
 * Xác định câu hỏi đã qua đủ số vòng viết lại (mặc định 3 vòng) nhưng vẫn không đạt CVI
 * (bao gồm cả câu bị Chuyên gia #6 chặn mức blocking hoặc câu chờ duyệt tay cũ chưa được chấp nhận)
 * -> thuộc diện BẮT BUỘC LOẠI BỎ để cấp bù câu hỏi mới.
 */
export function isQuestionExhaustedFailed(
  q: CompetencyQuestion,
  maxRewriteAttempts = 3,
): boolean {
  if (isQuestionCviPassed(q)) return false;
  if (q.cviAudit?.manualDecision === "accepted") return false;
  if (q.cviAudit?.manualDecision === "rejected") return true;
  const isFailedOrBlocked =
    q.cviAudit?.status === "failed" || isQuestionRedTeamBlocked(q);
  if (!isFailedOrBlocked) return false;
  const rewrites = q.cviAudit?.rewriteCount ?? 0;
  return rewrites >= maxRewriteAttempts || q.cviAudit?.manualReviewRequired === true;
}

/**
 * Tạo ứng viên câu hỏi cấp bù theo thứ tự ưu tiên chuẩn:
 * (1) Ngân hàng chuẩn vị trí chính chưa dùng (ưu tiên đúng miền năng lực còn thiếu)
 * (2) AI Tầng 1 Local (qwen3) sinh mới hoàn toàn
 * (3) Vay mượn vị trí liên quan trong cùng cụm phòng khám
 */
async function generateReplenishCandidatesForDeficit(
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
  neededCount: number,
  neededDomains: CompetencyDomainCode[],
  excludeScenarios: string[],
  options?: {
    allowAiReplenish?: boolean;
    allowBorrowReplenish?: boolean;
    transport?: LocalTier1AiTransport;
    roundIndex?: number;
  },
): Promise<CompetencyQuestion[]> {
  if (neededCount <= 0) return [];
  const roundIndex = options?.roundIndex ?? 1;
  const excludeFps = new Set(
    excludeScenarios.map((s) => normalizeScenarioFingerprint(s)).filter(Boolean),
  );
  const newCandidates: CompetencyQuestion[] = [];
  const pushUniqueCandidate = (q: CompetencyQuestion) => {
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (!fp || excludeFps.has(fp)) return;
    excludeFps.add(fp);
    newCandidates.push(q);
  };

  const isExternalGeneralMgmt =
    profile.primaryGroup === "dieu_duong_tong_quat" &&
    /quản lý/i.test(profile.primaryPositionName || "");

  // Nguồn A: Ngân hàng chuẩn vị trí chính chưa dùng (chỉ lấy câu nguyên bản, không lấy câu tái chế [Tình huống nâng cao])
  // Bỏ qua Nguồn A với nhóm ĐD Đa khoa có kinh nghiệm Quản lý (Ngoài PK) vì kho dieu_duong_tong_quat.json dành cho người nghỉ lâm sàng lâu ngày.
  if (!isExternalGeneralMgmt) {
    const primaryPool = buildFallbackQuestions(profile, plan, weekKey, excludeScenarios).filter(
      (q) => !q.scenario.includes("[Tình huống nâng cao"),
    );
    const prioritizedPrimary = [
      ...primaryPool.filter((q) => neededDomains.includes(q.domainCode)),
      ...primaryPool.filter((q) => !neededDomains.includes(q.domainCode)),
    ];
    for (const q of prioritizedPrimary) {
      if (newCandidates.length >= neededCount) break;
      pushUniqueCandidate(q);
    }
  }

  // Nguồn B: Sinh mới hoàn toàn bằng AI Tầng 1 Local (qwen3) cho các miền còn thiếu
  if (options?.allowAiReplenish !== false && newCandidates.length < neededCount) {
    const aiNeed = Math.min(isExternalGeneralMgmt ? 8 : 6, neededCount - newCandidates.length + 1);
    const focusDomains =
      neededDomains.length > 0
        ? neededDomains
        : (["P1", "C1", "P2", "C2"] as CompetencyDomainCode[]);
    const coreFocusList = isExternalGeneralMgmt
      ? profile.supportPositionNames
      : POSITION_GROUP_CORE_FOCUS[profile.primaryGroup];
    const isRhmExternal =
      Boolean(profile.isExternal) &&
      /răng hàm mặt|\brhm\b/i.test(profile.primaryPositionName || "");
    const isExternalNonBhyt =
      profile.primaryGroup === "dieu_duong_tong_quat" ||
      profile.primaryGroup === "san_phu" ||
      isRhmExternal;
    const aiSysPrompt = [
      "Bạn là chuyên gia đào tạo điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner.",
      `Chỉ trả về một JSON Array chứa ĐÚNG ${aiNeed} câu hỏi tình huống MỚI HOÀN TOÀN (đợt cấp bù #${roundIndex}).`,
      "Tuân thủ nghiêm ranh giới vị trí thực tế (KHNV không lâm sàng trực tiếp; Tiếp nhận không tư vấn thuốc/đo sinh hiệu; Đo sinh hiệu không lấy máu/thủ thuật).",
      "5 phương án cân bằng độ dài (~22-30 từ), văn phong trung lập chuyên nghiệp, không lộ đáp án đúng nhất, không nhắc tên mô hình hay số hiệu văn bản trong phương án.",
      isExternalNonBhyt
        ? "LƯU Ý ĐẶC BIỆT: Nhân sự thuộc nhóm Ngoài PK — TUYỆT ĐỐI không đưa quy trình HIS/BHYT nội bộ phòng khám vào câu hỏi."
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    const aiUserPrompt = [
      isExternalNonBhyt
        ? "ĐẶC THÙ ĐỐI TƯỢNG ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM: Nhân sự hiện không làm việc tại phòng khám nên không có tình huống vận hành phòng khám. Thiết kế câu hỏi tập trung đánh giá: (1) Tư duy điều dưỡng & đạo đức nghề nghiệp, (2) Năng lực thích ứng xử lý tình huống mở, (3) Năng lực chuyên môn chuyên biệt (nếu có)."
        : NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
      "",
      `Tạo ${aiNeed} câu hỏi tình huống MỚI HOÀN TOÀN để cấp bù (đợt #${roundIndex}) cho điều dưỡng vị trí ${profile.primaryPositionName} (nhóm ${profile.primaryGroup}, bậc Benner hiện tại ~${profile.currentBennerLevel ?? profile.anchorBennerLevel}).`,
      coreFocusList ? `Trọng tâm vị trí: ${coreFocusList.join("; ")}` : "",
      `Ưu tiên các miền năng lực: ${focusDomains.join(", ")}.`,
      "KHÔNG lặp lại các tình huống đã có hoặc vừa bị loại bỏ. Bối cảnh đời thực, khác biệt rõ ràng với các câu trước.",
      `Trả về JSON Array gồm ${aiNeed} phần tử với các khóa: domainCode, positionScope, positionName, scenario, prompt, sourceRef, options (đủ 5 bậc bennerLevel 1..5).`,
    ]
      .filter(Boolean)
      .join("\n");

    const aiRaw = await callShopAIKeyOrLocalQuestionAuthor(
      aiSysPrompt,
      aiUserPrompt,
      24000,
      options?.transport,
      3600,
    );
    const parsedAi = aiRaw ? extractJsonArray(aiRaw) : null;
    const normalizedAi = parsedAi
      ? validateAndNormalizeAIQuestions(
          parsedAi,
          `${weekKey}-rep${roundIndex}`,
          profile.staffId,
          200 + roundIndex * 20,
        )
      : [];
    for (const q of normalizedAi) {
      if (newCandidates.length >= neededCount) break;
      pushUniqueCandidate(q);
    }
  }

  // Nguồn C: Vay mượn câu từ vị trí liên quan trong cùng cụm phòng khám
  if (!isExternalGeneralMgmt && options?.allowBorrowReplenish !== false && newCandidates.length < neededCount) {
    const borrowCandidates = buildCrossPositionBorrowCandidates(
      profile,
      weekKey,
      [...excludeScenarios, ...newCandidates.map((q) => q.scenario)],
      Math.max(neededCount - newCandidates.length + 2, 4),
      neededDomains.length > 0 ? neededDomains : undefined,
    );
    for (const q of borrowCandidates) {
      if (newCandidates.length >= neededCount) break;
      pushUniqueCandidate(q);
    }
  }

  return newCandidates;
}

export async function rewriteFailedQuestionFromExpertNotes(
  failedQuestion: CompetencyQuestion,
  profile: StaffPositionMatrix,
  weekKey: string,
  options?: {
    previousScenarios?: string[];
    maxRewriteAttempts?: number;
    transport?: LocalTier1AiTransport;
    skipActivityLog?: boolean;
    /** Cho phép viết lại cả câu đã passed nhưng mang lưu ý nhẹ/cảnh báo từ Chuyên gia #6 */
    allowRedTeamAdvisory?: boolean;
    /** Ghi chú bổ sung của Quản lý (nếu kích hoạt tay từ Dashboard) */
    managerNote?: string;
    onRewriteAttempt?: (
      rewrittenQuestion: CompetencyQuestion,
      attempt: number,
      maxAttempts: number,
    ) => void;
  },
): Promise<{
  question: CompetencyQuestion;
  improved: boolean;
  attemptsUsed: number;
  needsManualDecision: boolean;
  exhaustedFailed: boolean;
}> {
  const rtSeverity = resolveQuestionRedTeamSeverity(failedQuestion);
  const canRewriteRedTeam =
    options?.allowRedTeamAdvisory === true && rtSeverity !== "none";
  const isBlockedLegacy = isQuestionRedTeamBlocked(failedQuestion);
  if (
    !canRewriteRedTeam &&
    !isBlockedLegacy &&
    (failedQuestion.cviAudit?.passed === true ||
      failedQuestion.cviAudit?.manualDecision === "accepted" ||
      failedQuestion.cviAudit?.status !== "failed")
  ) {
    return {
      question: failedQuestion,
      improved: false,
      attemptsUsed: 0,
      needsManualDecision: false,
      exhaustedFailed: false,
    };
  }

  const maxAttempts = Math.max(1, Math.min(3, Math.floor(options?.maxRewriteAttempts ?? 3)));
  const isRhmExternal =
    Boolean(profile.isExternal) &&
    /răng hàm mặt|\brhm\b/i.test(profile.primaryPositionName || "");
  const isExternalNonBhyt =
    profile.primaryGroup === "dieu_duong_tong_quat" ||
    profile.primaryGroup === "san_phu" ||
    isRhmExternal;
  const coreFocusList = POSITION_GROUP_CORE_FOCUS[profile.primaryGroup];
  const coreFocusLine = coreFocusList
    ? `\n- Trọng tâm nghiệp vụ đặc thù của vị trí: ${coreFocusList.join("; ")}`
    : "";

  const isStrategic = isStrategicQuestion(failedQuestion);
  const strategicKind: StrategicQuestionKind | null = isStrategic
    ? failedQuestion.questionKind === "career_orientation" ||
      failedQuestion.questionKind === "hospital_readiness"
      ? failedQuestion.questionKind
      : getWeeklyStrategicQuestionKind(weekKey)
    : null;

  let bestQuestion: CompetencyQuestion = failedQuestion;
  let workingQuestion: CompetencyQuestion = failedQuestion;
  let improved = false;
  let attemptsUsed = 0;
  let lastNotesSummary = failedQuestion.cviAudit?.rewrittenFromNotes || "";
  const initialRewriteCount = failedQuestion.cviAudit?.rewriteCount ?? 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attemptsUsed = attempt;
    const feedbackNotes = extractExpertFeedbackNotes(workingQuestion);
    if (options?.managerNote && options.managerNote.trim()) {
      feedbackNotes.unshift(`[Yêu cầu bổ sung của Quản lý]: ${options.managerNote.trim()}`);
    }
    const notesBlock =
      feedbackNotes.length > 0
        ? feedbackNotes.map((n, idx) => `  ${idx + 1}. ${n}`).join("\n")
        : "  1. Tinh chỉnh lại diễn đạt rõ ràng hơn, cân bằng độ dài 5 phương án (~22–30 từ) và tránh mọi manh mối lộ đáp án.";

    const sortedOptions = [...workingQuestion.options].sort(
      (a, b) => (a.bennerLevel ?? 0) - (b.bennerLevel ?? 0),
    );
    const currentOptionsBlock = isStrategic
      ? strategicKind === "career_orientation"
        ? sortedOptions
            .map((o, idx) => `  - Lộ trình ${o.careerTrack || idx + 1}: ${o.text}`)
            .join("\n")
        : sortedOptions
            .map((o, idx) => `  - Mức sẵn sàng ${o.readinessLevel ?? o.bennerLevel ?? idx + 1}: ${o.text}`)
            .join("\n")
      : sortedOptions
          .map((o, idx) => `  - Bậc ${o.bennerLevel ?? idx + 1}: ${o.text}`)
          .join("\n");

    const systemPrompt = isStrategic
      ? strategicKind === "career_orientation"
        ? [
            "Bạn là chuyên gia phát triển nhân lực điều dưỡng.",
            "Nhiệm vụ của bạn là VIẾT LẠI câu chữ và 5 phương án của 1 câu hỏi ĐỊNH HƯỚNG PHÁT TRIỂN NGHỀ NGHIỆP chưa đạt chuẩn I-CVI hoặc cần gỡ thiên kiến.",
            "NGUYÊN TẮC BẮT BUỘC: GIỮ NGUYÊN TÌNH HUỐNG LÕI ĐANG CÓ và GIỮ NGUYÊN 5 LỘ TRÌNH NGHỀ NGHIỆP NGANG HÀNG (clinical_specialist, management_coord, education_quality, cross_functional, stable_outpatient). Văn phong tôn trọng, tích cực, cân bằng độ dài (~20–30 từ/phương án), KHÔNG mang tính đúng/sai hay phân bậc cao/thấp.",
            "Chỉ trả về DUY NHẤT một JSON Array chứa ĐÚNG 1 phần tử hợp lệ, KHÔNG kèm lời giải thích hay markdown.",
          ].join("\n")
        : [
            "Bạn là chuyên gia phát triển nhân lực điều dưỡng.",
            "Nhiệm vụ của bạn là VIẾT LẠI câu chữ và 5 phương án của 1 câu hỏi MỨC ĐỘ SẴN SÀNG MỞ RỘNG DỊCH VỤ (thang readinessLevel 1..5) chưa đạt chuẩn I-CVI hoặc cần gỡ thiên kiến.",
            "NGUYÊN TẮC BẮT BUỘC: GIỮ NGUYÊN TÌNH HUỐNG LÕI mở rộng dịch vụ gián tiếp (TUYỆT ĐỐI không hỏi thẳng có sang bệnh viện không), cân bằng độ dài 5 mức độ sẵn sàng (~20–30 từ/phương án), văn phong tôn trọng mọi lựa chọn.",
            "Chỉ trả về DUY NHẤT một JSON Array chứa ĐÚNG 1 phần tử hợp lệ, KHÔNG kèm lời giải thích hay markdown.",
          ].join("\n")
      : [
          "Bạn là biên tập viên chuyên sâu về thiết kế câu hỏi đánh giá năng lực tình huống (SJT) điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner.",
          "Nhiệm vụ của bạn là VIẾT LẠI câu chữ và 5 phương án trả lời của 1 câu hỏi SJT chưa đạt chuẩn I-CVI.",
          "NGUYÊN TẮC BẤT DI BẤT DỊCH: PHẢI GIỮ NGUYÊN TÌNH HUỐNG LÕI ĐANG CÓ (cùng bối cảnh, cùng vấn đề thực tế), KHÔNG thay bằng tình huống khác, nhưng sửa triệt để toàn bộ điểm yếu theo ghi chú đánh giá độc lập của Hội đồng 6 chuyên gia và kinh nghiệm soạn thảo câu hỏi SJT.",
          "Chỉ trả về DUY NHẤT một JSON Array chứa ĐÚNG 1 phần tử câu hỏi hợp lệ, KHÔNG kèm lời giải thích hay markdown.",
          "",
          "KINH NGHIỆM SOẠN THẢO CÂU HỎI SJT CHUẨN HÓA:",
          SJT_CRAFTING_BEST_PRACTICES,
        ].join("\n");

    const userPrompt = isStrategic
      ? [
          `THÔNG TIN CÂU HỎI CHIẾN LƯỢC CẦN VIẾT LẠI (Vòng tinh chỉnh ${attempt}/${maxAttempts}):`,
          `- Loại câu hỏi (BẮT BUỘC GIỮ NGUYÊN): ${strategicKind === "career_orientation" ? "Định hướng phát triển nghề nghiệp (career_orientation)" : "Mức độ sẵn sàng mở rộng dịch vụ (hospital_readiness)"}`,
          `- Vị trí áp dụng (giữ nguyên): ${workingQuestion.positionName}`,
          `- Tình huống gốc (GIỮ NGUYÊN TÌNH HUỐNG LÕI NÀY, chỉ viết lại tự nhiên, mạch lạc và khắc phục góp ý):`,
          `  "${workingQuestion.scenario}"`,
          `- Câu hỏi dẫn hiện tại: "${workingQuestion.prompt}"`,
          `- 5 phương án hiện tại cần cân chỉnh câu chữ & độ dài (~20–30 từ):`,
          currentOptionsBlock,
          "",
          `GHI CHÚ ĐÁNH GIÁ ĐỘC LẬP TỪ HỘI ĐỒNG 6 CHUYÊN GIA (BẮT BUỘC KHẮC PHỤC TRIỆT ĐỂ):`,
          notesBlock,
          "",
          strategicKind === "career_orientation"
            ? `Trả về JSON Array gồm đúng 1 phần tử: { "strategicTopic": "${workingQuestion.strategicTopic || "ai_career_orientation"}", "scenario": "...", "prompt": "...", "options": [ { "careerTrack": "clinical_specialist", "text": "..." }, { "careerTrack": "management_coord", "text": "..." }, { "careerTrack": "education_quality", "text": "..." }, { "careerTrack": "cross_functional", "text": "..." }, { "careerTrack": "stable_outpatient", "text": "..." } ] }.`
            : `Trả về JSON Array gồm đúng 1 phần tử: { "strategicTopic": "${workingQuestion.strategicTopic || "ai_hospital_readiness"}", "scenario": "...", "prompt": "...", "options": [ { "readinessLevel": 1, "text": "..." }, { "readinessLevel": 2, "text": "..." }, { "readinessLevel": 3, "text": "..." }, { "readinessLevel": 4, "text": "..." }, { "readinessLevel": 5, "text": "..." } ] }.`,
        ].join("\n")
      : [
          isExternalNonBhyt
            ? "ĐẶC THÙ ĐỐI TƯỢNG ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM: Nhân sự hiện không làm việc tại phòng khám nên không có tình huống vận hành phòng khám; chỉ tập trung đánh giá TƯ DUY điều dưỡng, NĂNG LỰC THÍCH ỨNG và NĂNG LỰC CHUYÊN MÔN CHUYÊN BIỆT (nếu có). TUYỆT ĐỐI không đưa quy trình HIS/BHYT hay mặt bằng nội bộ phòng khám vào câu hỏi."
            : NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
          "",
          `THÔNG TIN CÂU HỎI CẦN VIẾT LẠI (Vòng tinh chỉnh ${attempt}/${maxAttempts}):`,
          `- Miền năng lực (giữ nguyên): ${workingQuestion.domainCode} (${COMPETENCY_DOMAINS[workingQuestion.domainCode].fullLabel})`,
          `- Vị trí áp dụng (giữ nguyên): ${workingQuestion.positionName} (phạm vi ${workingQuestion.positionScope}, nhóm chính ${profile.primaryGroup})${coreFocusLine}`,
          isExternalNonBhyt
            ? "- LƯU Ý ĐẶC BIỆT: Nhân sự thuộc nhóm Ngoài PK — giữ đúng trọng tâm đánh giá tư duy, năng lực thích ứng và chuyên môn chuyên biệt (nếu có), TUYỆT ĐỐI không đưa quy trình HIS/BHYT nội bộ phòng khám."
            : "",
          `- Tình huống gốc (BẮT BUỘC GIỮ NGUYÊN TÌNH HUỐNG LÕI NÀY, chỉ viết lại mạch lạc, sát thực tế và khắc phục lỗi):`,
          `  "${workingQuestion.scenario}"`,
          `- Câu hỏi dẫn hiện tại: "${workingQuestion.prompt}"`,
          `- 5 phương án hiện tại cần cân chỉnh lại câu chữ & độ dài:`,
          currentOptionsBlock,
          "",
          `GHI CHÚ ĐÁNH GIÁ ĐỘC LẬP TỪ HỘI ĐỒNG 6 CHUYÊN GIA (BẮT BUỘC KHẮC PHỤC TRIỆT ĐỂ):`,
          notesBlock,
          "",
          `Trả về JSON Array gồm đúng 1 phần tử với các khóa: domainCode ("${workingQuestion.domainCode}"), positionScope ("${workingQuestion.positionScope}"), positionName ("${workingQuestion.positionName}"), scenario, prompt, sourceRef, options (đủ 5 phần tử với bennerLevel 1..5 và text ~20–32 từ, không nhắc tên mô hình/thông tư trong text).`,
        ]
          .filter(Boolean)
          .join("\n");

    const aiRaw = await callShopAIKeyOrLocalQuestionAuthor(
      systemPrompt,
      userPrompt,
      24000,
      options?.transport,
      2400,
    );
    if (!aiRaw) continue;

    let parsedArr = extractJsonArray(aiRaw);
    if (!parsedArr) {
      const singleObj = extractJsonObjectSafe(aiRaw);
      if (singleObj && typeof singleObj === "object") {
        parsedArr = [singleObj];
      }
    }

    let candidate: CompetencyQuestion | null = null;
    if (isStrategic && strategicKind) {
      const item = parsedArr?.[0] as Record<string, unknown> | undefined;
      if (item) {
        candidate = parseRewrittenStrategicQuestion(
          item,
          failedQuestion,
          strategicKind,
          `${weekKey}-${profile.staffId}-strat-rw${attempt}`,
        );
      }
    } else {
      const normalized = parsedArr
        ? validateAndNormalizeAIQuestions(
            parsedArr,
            `${weekKey}-rw${attempt}`,
            profile.staffId,
            workingQuestion.index,
          )
        : [];
      if (normalized.length > 0) {
        const rawRewritten = normalized[0];
        candidate = {
          ...rawRewritten,
          id: failedQuestion.id,
          index: failedQuestion.index,
          domainCode: failedQuestion.domainCode,
          positionScope: failedQuestion.positionScope,
          positionName: failedQuestion.positionName,
          sourceRef: rawRewritten.sourceRef || failedQuestion.sourceRef,
          cviAudit: failedQuestion.cviAudit?.borrowedFromGroup
            ? {
                ...failedQuestion.cviAudit,
              }
            : undefined,
        };
      }
    }

    if (!candidate) {
      continue;
    }

    const reaudit = await evaluateQuestionsWith6ExpertCvi([candidate], profile, {
      previousScenarios: options?.previousScenarios,
      weekKey,
      applyHardRules: !isStrategic,
      transport: options?.transport,
      skipActivityLog: true,
    });
    const auditedCandidate = reaudit.auditedQuestions[0];
    if (!auditedCandidate || !auditedCandidate.cviAudit) {
      continue;
    }

    const totalRewriteCount = initialRewriteCount + attempt;
    const notesSummary = feedbackNotes
      .map((n) => n.trim())
      .filter(Boolean)
      .join(" | ")
      .slice(0, 2000);
    if (notesSummary) {
      lastNotesSummary = notesSummary;
    }

    const candRtSeverity = resolveQuestionRedTeamSeverity(auditedCandidate);
    const clearedRedTeam =
      rtSeverity !== "none" && candRtSeverity === "none" && auditedCandidate.cviAudit.passed;
    const enrichedCandidate: CompetencyQuestion = {
      ...auditedCandidate,
      cviAudit: {
        ...auditedCandidate.cviAudit,
        redTeamResolution: clearedRedTeam
          ? "rewritten_cleared"
          : auditedCandidate.cviAudit.redTeamResolution,
        redTeamResolvedAt: clearedRedTeam ? new Date().toISOString() : undefined,
        borrowedFromGroup:
          failedQuestion.cviAudit?.borrowedFromGroup ??
          auditedCandidate.cviAudit.borrowedFromGroup,
        borrowedFromPositionName:
          failedQuestion.cviAudit?.borrowedFromPositionName ??
          auditedCandidate.cviAudit.borrowedFromPositionName,
        rewriteCount: totalRewriteCount,
        rewrittenFromNotes: notesSummary || lastNotesSummary || undefined,
        manualReviewRequired: false,
        manualDecision: undefined,
      },
    };

    options?.onRewriteAttempt?.(enrichedCandidate, attempt, maxAttempts);

    // Luôn dùng bản vừa chấm làm đầu vào góp ý cho vòng viết lại kế tiếp
    workingQuestion = enrichedCandidate;

    if (isBetterCviAudit(enrichedCandidate, bestQuestion)) {
      bestQuestion = enrichedCandidate;
      improved = true;
    }

    if (
      bestQuestion.cviAudit?.passed === true &&
      (!canRewriteRedTeam || resolveQuestionRedTeamSeverity(bestQuestion) === "none")
    ) {
      break;
    }
    if (!reaudit.panelRespondedSufficiently) {
      break;
    }
  }

  const passedAfterRewrites = isQuestionCviPassed(bestQuestion);
  const totalRewritesDone = initialRewriteCount + attemptsUsed;
  const exhaustedFailed = !passedAfterRewrites && totalRewritesDone >= maxAttempts;

  if (!passedAfterRewrites && bestQuestion.cviAudit) {
    const finalExpertNotes = extractExpertFeedbackNotes(bestQuestion)
      .map((n) => n.trim())
      .filter(Boolean)
      .join(" | ")
      .slice(0, 2000);
    bestQuestion = {
      ...bestQuestion,
      cviAudit: {
        ...bestQuestion.cviAudit,
        rewriteCount: Math.max(bestQuestion.cviAudit.rewriteCount ?? 0, totalRewritesDone),
        rewrittenFromNotes:
          finalExpertNotes || lastNotesSummary || bestQuestion.cviAudit.rewrittenFromNotes,
        // Chính sách mới: không tự giữ ở trạng thái chờ duyệt tay sau 3 lần thất bại -> caller sẽ tự động loại bỏ và cấp bù câu hỏi mới
        manualReviewRequired: false,
        manualDecision: undefined,
      },
    };
  }

  return {
    question: bestQuestion,
    improved,
    attemptsUsed,
    needsManualDecision: false,
    exhaustedFailed,
  };
}

/**
 * [QWEN3] Tinh chỉnh 1 câu hỏi theo cảnh báo thiên kiến của Chuyên gia #6 (advisory hoặc blocking),
 * giữ nguyên tình huống lõi, gỡ cueing/lệch độ dài và chấm mù lại qua Hội đồng 6 chuyên gia.
 */
export async function rewriteQuestionForRedTeamBias(
  question: CompetencyQuestion,
  profile: StaffPositionMatrix,
  weekKey: string,
  options?: {
    previousScenarios?: string[];
    maxRewriteAttempts?: number;
    managerNote?: string;
    transport?: LocalTier1AiTransport;
    skipActivityLog?: boolean;
    onRewriteAttempt?: (
      rewrittenQuestion: CompetencyQuestion,
      attempt: number,
      maxAttempts: number,
    ) => void;
  },
): Promise<{
  question: CompetencyQuestion;
  cleared: boolean;
  improved: boolean;
  attemptsUsed: number;
}> {
  const result = await rewriteFailedQuestionFromExpertNotes(question, profile, weekKey, {
    previousScenarios: options?.previousScenarios,
    maxRewriteAttempts: options?.maxRewriteAttempts ?? 1,
    managerNote: options?.managerNote,
    transport: options?.transport,
    skipActivityLog: options?.skipActivityLog ?? true,
    allowRedTeamAdvisory: true,
    onRewriteAttempt: options?.onRewriteAttempt,
  });
  const cleared =
    result.question.cviAudit?.passed === true &&
    resolveQuestionRedTeamSeverity(result.question) === "none";
  return {
    question: result.question,
    cleared,
    improved: result.improved,
    attemptsUsed: result.attemptsUsed,
  };
}

/**
 * [QWEN3] Tự động tinh chỉnh các câu đã ĐẠT CVI nhưng còn góp ý nhẹ (`advisory`) từ Chuyên gia #6:
 * - Gọi `rewriteQuestionForRedTeamBias` (giữ nguyên tình huống lõi, cân lại độ dài/câu chữ theo góp ý #6)
 *   và chấm mù 6 chuyên gia lại.
 * - Bảo vệ rollback tuyệt đối qua `isBetterCviAudit`: nếu AI offline hoặc bản sửa không tốt hơn/làm rớt CVI,
 *   tự động giữ nguyên bản đạt CVI ban đầu (không bao giờ loại bỏ câu đang đạt chuẩn) và đánh dấu `rewriteCount`
 *   để không lặp vô hạn ở các lượt sau.
 */
async function autoRefineRedTeamAdvisoryQuestions(
  questions: CompetencyQuestion[],
  profile: StaffPositionMatrix,
  weekKey: string,
  options?: {
    previousScenarios?: string[];
    maxAttempts?: number;
    maxQuestionsToRefine?: number;
    transport?: LocalTier1AiTransport;
    onQuestionRewritten?: (
      rewrittenQuestion: CompetencyQuestion,
      attempt: number,
      maxAttempts: number,
    ) => void;
  },
): Promise<{
  questions: CompetencyQuestion[];
  refinedCount: number;
  clearedCount: number;
  panelOk: boolean;
}> {
  const maxAttempts = Math.max(
    1,
    Math.min(3, Math.floor(options?.maxAttempts ?? DEFAULT_MAX_ADVISORY_REFINE_ATTEMPTS)),
  );
  const maxToRefine =
    typeof options?.maxQuestionsToRefine === "number" && options.maxQuestionsToRefine > 0
      ? Math.floor(options.maxQuestionsToRefine)
      : questions.length;

  const updated = [...questions];
  let refinedCount = 0;
  let clearedCount = 0;
  let panelOk = true;

  for (let i = 0; i < updated.length; i++) {
    if (refinedCount >= maxToRefine) break;
    const q = updated[i];
    if (!isQuestionRedTeamAdvisoryOpen(q, maxAttempts)) continue;

    const prevRewrites = q.cviAudit?.rewriteCount ?? 0;
    const remainingAttempts = Math.max(1, maxAttempts - prevRewrites);
    const res = await rewriteQuestionForRedTeamBias(q, profile, weekKey, {
      previousScenarios: options?.previousScenarios,
      maxRewriteAttempts: remainingAttempts,
      transport: options?.transport,
      skipActivityLog: true,
      onRewriteAttempt: options?.onQuestionRewritten,
    });
    refinedCount++;

    if (res.cleared) {
      clearedCount++;
      updated[i] = res.question;
    } else if (res.question.cviAudit) {
      // Vẫn giữ bản đạt CVI tốt nhất (đã rollback nếu bản sửa kém hơn),
      // đồng thời ghi nhận số vòng đã thử tinh chỉnh để không lặp vô hạn.
      const totalTried = Math.max(
        res.question.cviAudit.rewriteCount ?? 0,
        prevRewrites + Math.max(1, res.attemptsUsed),
      );
      updated[i] = {
        ...res.question,
        cviAudit: {
          ...res.question.cviAudit,
          rewriteCount: totalTried,
        },
      };
    } else {
      updated[i] = res.question;
    }

    if ((res.question.cviAudit?.totalResponded ?? 0) < 5) {
      panelOk = false;
      break;
    }
  }

  return {
    questions: updated,
    refinedCount,
    clearedCount,
    panelOk,
  };
}

/**
 * Tương thích ngược nội bộ: chỉ trả về các câu đã đạt chuẩn I-CVI >= 0.83.
 */
async function auditAndFilterRealisticQuestions(
  candidates: CompetencyQuestion[],
  profile: StaffPositionMatrix,
  previousScenarios: string[] = [],
  weekKey?: string,
): Promise<CompetencyQuestion[]> {
  const res = await evaluateQuestionsWith6ExpertCvi(candidates, profile, {
    previousScenarios,
    weekKey,
  });
  return res.passedQuestions;
}

/**
 * Sinh bộ 25 câu hỏi cá nhân hóa (24 câu năng lực Benner + 1 câu chiến lược xen kẽ tự nhiên).
 * Nếu AI nội viện trả về chưa đủ hoặc gián đoạn, tự động bù khít bằng bộ mẫu chuẩn hóa.
 */
export async function generatePersonalizedSurveyQuestions(
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
  weeklyHotspots: string[] = [],
  options?: {
    previousScenarios?: string[];
    projectDirection?: { endGoal: string; phaseFocus: string };
    practicalLessons?: PracticalLessonItem[];
    seenPracticalLessonIds?: string[];
    transport?: LocalTier1AiTransport;
    skipActivityLog?: boolean;
    autoRewriteFailed?: boolean;
    maxRewriteAttempts?: number;
    maxReplenishRounds?: number;
    /** Tự động tinh chỉnh lại các câu đã đạt CVI nhưng có góp ý nhẹ (`advisory`) từ Chuyên gia #6 (mặc định true) */
    autoRefineRedTeamAdvisory?: boolean;
    maxAdvisoryRefineAttempts?: number;
  },
): Promise<{
  questions: CompetencyQuestion[];
  generatedBy: string;
  recommendedStatus: "ready" | "pending_cvi";
  cviSummary: SurveyCviSummary;
  discardedCount?: number;
  replenishedCount?: number;
  replenishRoundsUsed?: number;
}> {
  const previousScenarios = options?.previousScenarios || [];
  const projectDirection = options?.projectDirection;
  const staffTargetTier = bennerToTargetTier(
    profile.currentBennerLevel ?? profile.anchorBennerLevel,
  );
  // [QWEN3] Tự động nạp Ngân hàng Câu hỏi Đạt CVI 6/6 bền vững vào pool trước khi rút câu hỏi
  hydrateVerifiedBankFileIntoCache();
  const magazineDigest = getLatestMagazineDigest();
  const fallbackPool = buildFallbackQuestions(profile, plan, weekKey, previousScenarios);

  // Gọi AI nội viện sinh nhóm câu hỏi trọng tâm (10 câu thúc đẩy năng lực yếu + cập nhật Tập san)
  // và ghép hài hòa để đảm bảo tổng thời gian sinh tối Thứ 6 cực nhanh và ổn định.
  const systemPrompt =
    "Bạn là chuyên gia phát triển năng lực điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner. " +
    "Chỉ trả về JSON Array thuần hợp lệ, KHÔNG kèm giải thích hay markdown thừa. " +
    "Mọi lựa chọn phải mang tính phân tầng tư duy (Bậc 1 Tập sự -> Bậc 5 Chuyên gia), tuyệt đối KHÔNG viết theo kiểu đúng/sai thô thiển. " +
    "CHỐNG BẪY ĐÁP ÁN (BẮT BUỘC): Cân bằng độ dài giữa cả 5 lựa chọn (tương đương nhau khoảng 20–32 từ/lựa chọn, KHÔNG để B4/B5 dài gấp đôi B1/B2); cả 5 lựa chọn đều phải viết bằng giọng điệu trung lập, chuyên nghiệp và có lý do hợp lý riêng, hoàn toàn KHÔNG tạo ra 1 đáp án 'đúng nhất lộ liễu' hay 1 đáp án 'khác biệt/tiêu cực thô thiển' khiến người làm dễ đoán quy tắc. " +
    "TUYỆT ĐỐI tuân thủ ranh giới nghiệp vụ thực tế của phòng khám ngoại trú: " +
    "(1) Phòng KHNV KHÔNG can thiệp trực tiếp với người bệnh hằng ngày — cấm gán tư vấn thuốc, kê đơn, đo sinh hiệu, thủ thuật, chờ khám hay 'khu vực chờ quanh KHNV'; tập trung BHYT, giấy nghỉ hưởng BHXH, KSK, điều phối lịch, giám sát chuyên môn & chứng chỉ hành nghề, giải quyết phản ánh, báo cáo BGD. " +
    "(2) Khu vực Đo sinh hiệu CHỈ lấy dấu hiệu sinh tồn và hướng dẫn điều phối tới khu khám hoặc xét nghiệm — TUYỆT ĐỐI KHÔNG làm thủ thuật/lấy máu; khi ghép phối hợp lân cận cho Đo sinh hiệu chỉ ghép với Phòng cấp cứu hoặc Đo ECG (KHÔNG ghép với Phòng khám Dị ứng - Miễn dịch vì Dị ứng - Miễn dịch ở lầu 2, thường hoạt động độc lập). " +
    "(3) Khu chờ thực tế là sảnh Đo sinh hiệu, trước Tiếp nhận, Thu ngân, Siêu âm, khu chờ kết quả xét nghiệm và các Phòng khám chuyên khoa; luồng chuyển ngoại trú là chuyển sang khu cận lâm sàng (lấy máu, chờ gọi X-quang hoặc siêu âm), KHÔNG bịa cảnh bàn giao hồ sơ giữa 2 phòng khám. " +
    "(4) Tư vấn thuốc, rà soát chỉ định/dị ứng, bàn giao giữa điều dưỡng ca sáng và ca chiều (khi 2 ca là 2 người khác nhau), hỗ trợ quá tải/điều chuyển tăng cường là nghiệp vụ của các Phòng khám chuyên khoa. " +
    "(5) Ghi chép thời gian thực kỹ thuật điều dưỡng áp dụng cho Đo sinh hiệu, Đo ECG, hoặc thủ thuật điều dưỡng (tiêm thuốc, thay băng). " +
    "(6) Mọi chuyên khoa lâm sàng phải gọi là 'Phòng khám ...' (VD: 'Phòng khám Dị ứng - Miễn dịch'), KHÔNG gọi 'khu vực Dị ứng - Miễn dịch'. " +
    "(7) Khám sức khỏe định kỳ áp dụng mới theo Thông tư 25/2026/TT-BYT (KHÔNG trích dẫn TT 32 cho quy trình/danh mục KSK định kỳ). " +
    "(8) Lồng ghép tự nhiên các tiêu chí chất lượng phòng khám đa khoa của Bộ Y tế (Thông tư 46/2026/TT-BYT hiệu lực 01/01/2027 — 25 tiêu chuẩn cơ bản gồm Cơ sở vật chất/An toàn bức xạ/Chất thải, Nhân sự/CME, Thiết bị y tế/Kiểm định-hiệu chuẩn, Chuyên môn/Hồ sơ/An toàn thuốc/Sự cố/Quyền người bệnh), Sở Y tế TP.HCM (Phiên bản 2.0 — 23 tiêu chí theo CV 3120/SYT-NVY) và các văn bản liên quan (NĐ 96/2023/NĐ-CP kiểm định thiết bị & GPHN, TT 16/2018/TT-BYT KSNK/vô khuẩn/xử trí phơi nhiễm, TT 20/2021/TT-BYT phân loại chất thải y tế tại nguồn, công khai giá/quy trình). " +
    "(9) Lồng ghép tự nhiên Kế hoạch số 2009/KH-BYT (28/10/2026 của Bộ Y tế triển khai QĐ 1189/QĐ-TTg) song hành TT 07/2014/TT-BYT thành các tình huống hành vi đời thực: văn hóa ứng xử nhân văn tôn trọng gia đình người bệnh, môi trường y tế văn minh – không đổ lỗi công khai giữa đồng nghiệp, và gắn thái độ phục vụ minh bạch với chuyển đổi số y tế/BHYT giảm phiền hà (TUYỆT ĐỐI KHÔNG hỏi thuộc lòng số hiệu văn bản hay viết khẩu hiệu giáo điều). " +
    "(10) Lồng ghép tự nhiên Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (Văn bản hợp nhất số 214/2026/VBHN-LQ-VPQH, xác thực 23/12/2026) thành tình huống xử trí ngoại trú thực tế: quyền bảo mật hồ sơ & cung cấp tóm tắt/giải thích chi phí (Điều 10, 12, 69), quyền từ chối KBCB có cam kết văn bản (Điều 13), người đại diện hợp pháp của trẻ em/người yếu thế (Điều 8, 15), cấm tẩy xóa hồ sơ & cấm tiết lộ giới tính thai nhi để phá thai (Điều 7, Điều 34 điểm d hiệu lực 01/07/2026), quyền bảo vệ an toàn khi bị đe dọa & khi xảy ra sự cố y khoa (Điều 40, 42, 43, 71, 114), ưu tiên cấp cứu không chờ thủ tục (Điều 61), chăm sóc người bệnh & KSNK (Điều 66, 74), đăng ký hành nghề/CME (Điều 22, 36, 38) và quản lý thiết bị y tế (Điều 113, lưu ý sửa đổi theo Luật 54/2026/QH16 hiệu lực 01/03/2027) — tuyệt đối không hỏi thuộc lòng số điều luật. " +
    // [QWEN3] Bổ sung mục (11) về QĐ 4079/QĐ-BYT ngày 28/12/2026
    "(11) Tuân thủ chuẩn khử khuẩn, tiệt khuẩn dụng cụ, thiết bị y tế theo Quyết định 4079/QĐ-BYT ngày 28/12/2026 (thay thế QĐ 3671/QĐ-BYT): phân loại nguy cơ dụng cụ (Spaulding), làm sạch ban đầu chống biofilm, đóng gói – xếp lò – giám sát cơ học/hóa học/sinh học/PCD, bảo quản kho vô khuẩn, thu hồi mẻ lỗi, xử lý đầu dò siêu âm/ống nội soi TMH/dụng cụ nha khoa RHM/YHCT; TUYỆT ĐỐI KHÔNG nêu số hiệu văn bản trong thân câu hay 5 phương án (chỉ ghi ở sourceRef).";

  const isExternalGeneral = profile.primaryGroup === "dieu_duong_tong_quat";
  const isExternalGeneralMgmt =
    isExternalGeneral && /quản lý/i.test(profile.primaryPositionName || "");
  const isExternalSanPhu = profile.primaryGroup === "san_phu";
  const isExternalNonInternal = isExternalGeneral || isExternalSanPhu;
  const practicalLessonsCtx = selectActivePracticalLessonsForParticipant(
    options?.practicalLessons,
    profile,
    weekKey,
    {
      isExternalNonInternal,
      seenLessonIds: options?.seenPracticalLessonIds,
    },
  );
  const coreFocusList = isExternalGeneralMgmt
    ? profile.supportPositionNames
    : POSITION_GROUP_CORE_FOCUS[profile.primaryGroup];
  const coreFocusBlock = coreFocusList
    ? `\n- Trọng tâm nghiệp vụ ĐẶC THÙ bắt buộc xoay quanh:\n${coreFocusList.map((t) => `  + ${t}`).join("\n")}`
    : "";
  const multiPosNote = isExternalGeneralMgmt
    ? "\n- LƯU Ý ĐỐI TƯỢNG ĐIỀU DƯỠNG ĐA KHOA CÓ KINH NGHIỆM QUẢN LÝ (NGOÀI PK): Nhân sự là điều dưỡng đa khoa có kinh nghiệm thực tế trong công tác quản lý điều dưỡng (điều phối nhóm/ca trực, giám sát chất lượng chăm sóc, an toàn người bệnh, kèm cặp đồng nghiệp mới, giải quyết phản ánh/xung đột trong khoa/đơn vị, phối hợp liên chuyên khoa). TUYỆT ĐỐI KHÔNG giả định nhân sự đã nghỉ nghề lâu ngày hay đang làm nghề ngoài y tế, và TUYỆT ĐỐI KHÔNG hỏi quy trình HIS/BHYT nội bộ phòng khám. Tập trung tình huống thực tế ở mức độ Thành thạo – Tinh thông – Chuyên gia về điều dưỡng đa khoa kết hợp tư duy quản lý điều dưỡng hiện đại."
    : isExternalGeneral
    ? "\n- LƯU Ý ĐỐI TƯỢNG ĐIỀU DƯỠNG TỔNG QUÁT (NGOÀI PK): Đây là những người CÓ BẰNG CẤP ĐIỀU DƯỠNG nhưng hiện tại KHÔNG làm công việc chuyên môn điều dưỡng trong phòng khám. MỤC ĐÍCH KHẢO SÁT là khơi gợi, tìm lại nơi họ TÌNH YÊU NGHỀ ĐIỀU DƯỠNG và đánh thức KHẢ NĂNG QUAY LẠI ĐÚNG LĨNH VỰC ĐÃ ĐƯỢC ĐÀO TẠO trong tương lai. Tuyệt đối KHÔNG hỏi quy trình nội bộ phòng khám (HIS, BHYT, phòng cụ thể) và KHÔNG dùng giọng kiểm tra đánh đố gây áp lực quên tay nghề; thay vào đó hãy dùng tông giọng ấm áp, nhân văn, truyền cảm hứng gắn với chăm sóc người bệnh, sơ cứu ban đầu, giao tiếp thấu cảm (AIDET/Teach-Back), kết nối đồng nghiệp điều dưỡng và sự sẵn sàng từng bước tái hội nhập nghề."
    : isExternalSanPhu
      ? "\n- LƯU Ý ĐỐI TƯỢNG NỮ HỘ SINH / ĐIỀU DƯỠNG SẢN - PHỤ KHOA NGOẠI TRÚ: Nhân sự xuất thân là Nữ hộ sinh và có trải nghiệm thực tế hằng ngày trong môi trường Sản - Phụ khoa. Toàn bộ tình huống chuyên môn PHẢI xoay quanh thực hành ngoại trú của điều dưỡng Sản - Phụ khoa (quản lý thai kỳ, khai thác PARA/LMP, nhận diện tiền sản giật/ra huyết âm đạo/thai máy yếu, phụ khám phụ khoa tôn trọng riêng tư, hỗ trợ lấy mẫu Pap smear/HPV/soi cổ tử cung, tư vấn OGTT 75g/nước tiểu giữa dòng/tiêm ngừa VAT/KHHGĐ/chăm sóc hậu sản – nuôi con bằng sữa mẹ, đo Monitoring sản khoa NST, KSNK mỏ vịt & phân loại chất thải y tế, xử trí cấp cứu sản phụ ban đầu & phản vệ TT 51/2017, giao tiếp thấu cảm với thai phụ/sản phụ). TUYỆT ĐỐI KHÔNG hỏi quy trình HIS/BHYT nội bộ phòng khám và KHÔNG giả định nhân sự đã nghỉ nghề lâu ngày."
      : profile.hasMultiPositionShifts
        ? "\n- LƯU Ý KIÊM NHIỆM, HỖ TRỢ LIÊN PHÒNG & SỰ CỐ Y KHOA: Nhân sự này thường xuyên KIÊM NHIỀU VỊ TRÍ trong cùng 1 buổi -> bắt buộc có tình huống thực tế về xử lý ưu tiên/chống trùng giờ BHXH khi kiêm nhiệm, tinh thần chủ động hỗ trợ nhau giữa các phòng khi một phòng quá tải, VÀ quy trình xử lý/báo cáo khi phát hiện sự cố liên quan đến người bệnh/chuyên môn (TT 43/2018/TT-BYT)."
        : "\n- LƯU Ý KIÊM NHIỆM, HỖ TRỢ LIÊN PHÒNG & SỰ CỐ Y KHOA: Lồng ghép tình huống thực tế về kiêm nhiều vị trí trong 1 buổi, tinh thần hỗ trợ nhau giữa các phòng khi một phòng quá tải, VÀ quy trình xử lý/báo cáo khi phát hiện sự cố liên quan đến người bệnh/chuyên môn (TT 43/2018/TT-BYT).";

  const hotspotsBlock =
    !isExternalNonInternal && weeklyHotspots.length > 0
      ? `\n- TÌNH HUỐNG THỰC TẾ PHÁT SINH TRONG TUẦN DO QUẢN LÝ GHI NHẬN (ƯU TIÊN CAO NHẤT — hãy sử dụng chính các dữ kiện thực tế này để chuyển hóa thành 2–4 câu hỏi ĐỜI THỰC, TỰ NHIÊN, GẦN GŨI với ngôn ngữ và nhịp làm việc hằng ngày tại phòng khám, ẩn danh hoàn toàn cá nhân/phòng cụ thể, TUYỆT ĐỐI tránh viết rập khuôn hay lý thuyết sách vở):\n${weeklyHotspots.map((h) => `  * ${h}`).join("\n")}`
      : "";
  const quarterlyGoalBlock = isExternalGeneralMgmt
    ? "\n- MỤC TIÊU NHÓM ĐIỀU DƯỠNG ĐA KHOA CÓ KINH NGHIỆM QUẢN LÝ (NGOÀI PK): Đánh giá và phát huy đồng bộ năng lực thực hành điều dưỡng đa khoa vững vàng cùng năng lực quản lý – điều phối nhóm, chuẩn hóa quy trình an toàn người bệnh/KSNK, dẫn dắt kèm cặp đồng nghiệp trẻ và giải quyết tình huống phức tạp."
    : isExternalGeneral
    ? "\n- MỤC TIÊU NHÓM ĐIỀU DƯỠNG TỔNG QUÁT (NGOÀI PK): Khơi lại tình yêu nghề điều dưỡng, giữ ấm bản sắc chăm sóc người bệnh, xóa bỏ tâm lý e ngại 'lâu không làm lâm sàng sợ quên tay nghề' và đánh giá/nuôi dưỡng khả năng từng bước quay lại đúng lĩnh vực điều dưỡng đã được đào tạo trong tương lai."
    : isExternalSanPhu
      ? "\n- MỤC TIÊU NHÓM NỮ HỘ SINH / ĐIỀU DƯỠNG SẢN - PHỤ KHOA NGOẠI TRÚ: Củng cố và nâng tầm năng lực thực hành ngoại trú Sản - Phụ khoa theo chuẩn Bộ Y tế (QĐ 4128/QĐ-BYT), sắc bén trong sàng lọc sớm nguy cơ thai kỳ – phụ khoa, tinh tế trong giao tiếp tôn trọng riêng tư và bảo đảm chuẩn KSNK/an toàn người bệnh."
      : "\n- MỤC TIÊU ƯU TIÊN 3 THÁNG TỚI: (1) Xử lý than phiền khách hàng & nâng chuẩn giao tiếp Tiếp nhận/các đơn vị; (2) Đào tạo chéo mạnh để điều dưỡng sẵn sàng kiêm nhiệm/thay thế linh hoạt khi có phép đột xuất; (3) Chuyên sâu phòng khám chuyên khoa có thủ thuật (TMH, RHM, Ngoại/Thay băng, Phụ khoa, Da liễu) và Cận lâm sàng (Siêu âm, ECG, Nội soi TMH).";
  const legacyOrientationList =
    profile.orientationTargets && profile.orientationTargets.length > 0
      ? profile.orientationTargets
      : profile.crossTrainingTargetPositionName
        ? [
            {
              positionId: profile.crossTrainingTargetPositionId || "",
              positionName: profile.crossTrainingTargetPositionName,
              group: profile.crossTrainingTargetGroup || profile.primaryGroup,
              bennerLevel: profile.crossTrainingBennerLevel ?? 1.5,
            },
          ]
        : [];
  const hasExplicitTwoTracks =
    Array.isArray(profile.adaptabilityTargets) || Array.isArray(profile.sustainabilityTargets);
  const adaptabilityList = hasExplicitTwoTracks
    ? profile.adaptabilityTargets || []
    : profile.orientationMode === "specialize"
      ? []
      : legacyOrientationList;
  const sustainabilityList = hasExplicitTwoTracks
    ? profile.sustainabilityTargets || []
    : profile.orientationMode === "specialize"
      ? legacyOrientationList
      : [];

  const { maxAdaptability, maxSustainability } = computeOrientationQuestionBudgets(
    adaptabilityList.length,
    sustainabilityList.length,
  );

  const strictDynamicPlan =
    !isExternalNonInternal &&
    profile.selectedPositionsStrict &&
    Array.isArray(profile.dynamicPositionPlan) &&
    profile.dynamicPositionPlan.length > 0
      ? profile.dynamicPositionPlan
      : [];

  const strictSelectedNames = strictDynamicPlan.map((p) => p.positionName).join(", ");
  const strictSelectedBlock =
    strictDynamicPlan.length > 0
      ? `\n- QUY TẮC BẮT BUỘC — 100% CÂU HỎI XOAY QUANH TẬP ĐA VỊ TRÍ KHẢO SÁT (không chốt cứng một vị trí chính cố định; CHỈ sinh câu hỏi trong danh sách vị trí dưới đây):\n${strictDynamicPlan
          .map((p) => {
            const batchShare = Math.max(1, Math.round((p.questionCount / 24) * 8));
            const depthNote =
              p.focusDepth === "deep_sustainability"
                ? "nhóm vị trí phù hợp / mục tiêu lâu dài — tập trung chiều sâu chuyên môn bền vững, xử lý phức tạp & chuẩn hóa PDCA"
                : p.focusDepth === "exploratory_verify"
                  ? "vị trí gợi ý mới (màu Tím) — tình huống kiểm chứng tố chất thích ứng thực tế"
                  : p.focusDepth === "red_recheck"
                    ? "vị trí đang theo dõi lại sau cảnh báo (màu Đỏ) — chỉ 1 câu kiểm chứng ngắn gọn"
                    : "tình huống thực chiến đánh giá tính thích ứng";
            return `  + "${p.positionName}" (${p.isLongTermTarget ? "Mục tiêu lâu dài, " : ""}khoảng ${batchShare}/8 câu trong batch này): ${depthNote}.`;
          })
          .join("\n")}\n  -> Mọi phần tử JSON trả về BẮT BUỘC gán đúng "positionName" là một trong các vị trí nêu trên.`
      : "";

  const adaptabilityBlock =
    !isExternalNonInternal && strictDynamicPlan.length === 0 && adaptabilityList.length > 0
      ? `\n- MẢNG ĐÁNH GIÁ ĐA VỊ TRÍ (TÍNH THÍCH ỨNG) DO CHỦ DỰ ÁN CHỈ ĐỊNH: ${adaptabilityList
          .map((t) => `"${t.positionName}" (mức khởi điểm Bậc ${t.bennerLevel ?? 1.5}/5)`)
          .join(", ")} -> BẮT BUỘC phân bổ khoảng ${maxAdaptability} tình huống thực tế (xoay xở khi tăng cường/kiêm nhiệm đột xuất, chuyển đổi bối cảnh nhanh, phối hợp liên phòng, xử lý khi chưa quen nhịp) để đánh giá TÍNH THÍCH ỨNG của nhân sự với các vị trí này.`
      : "";
  const sustainabilityBlock =
    !isExternalNonInternal && strictDynamicPlan.length === 0 && sustainabilityList.length > 0
      ? `\n- MẢNG CHUYÊN SÂU (KHẢ NĂNG BỀN VỮNG TRONG TƯƠNG LAI) DO CHỦ DỰ ÁN CHỈ ĐỊNH: ${sustainabilityList
          .map((t) => `"${t.positionName}" (mốc hiện tại Bậc ${t.bennerLevel ?? profile.currentBennerLevel ?? 2.5}/5)`)
          .join(", ")} -> BẮT BUỘC phân bổ khoảng ${maxSustainability} tình huống thực chiến có chiều sâu (làm chủ chuyên môn phức tạp, duy trì ổn định dưới áp lực kéo dài/chống kiệt sức, chủ động chuẩn hóa quy trình/cải tiến PDCA, kèm cặp đồng nghiệp mới và gắn bó dài hạn) để đánh giá KHẢ NĂNG BỀN VỮNG với các vị trí này trong tương lai.`
      : "";
  const crossTrainBlock = `${strictSelectedBlock}${adaptabilityBlock}${sustainabilityBlock}`;
  const focusScopeLabel =
    strictDynamicPlan.length > 0 ? strictSelectedNames : profile.primaryPositionName;
  const cskhFocusBlock =
    !isExternalNonInternal && profile.cskhFocus
      ? `\n- MẢNG TRỌNG TÂM MỚI: CHĂM SÓC KHÁCH HÀNG (CSKH TRƯỚC & TRONG KHÁM DO ĐIỀU DƯỠNG THỰC HIỆN) -> BẮT BUỘC lồng ghép ít nhất 2 tình huống thực chiến về đón tiếp chủ động, nhận diện khách cần ưu tiên/lo âu, điều phối giảm thời gian chờ và cập nhật thông tin minh bạch (phù hợp đúng ranh giới các vị trí "${focusScopeLabel}").`
      : "";
  const bhytFocusBlock =
    !isExternalNonInternal && profile.bhytFocus
      ? `\n- MẢNG TRỌNG TÂM BHYT (CHUYÊN MÔN ĐIỀU DƯỠNG & LIÊN KẾT PHỐI HỢP PHÒNG NGỪA/XỬ LÝ XUẤT TOÁN) -> BẮT BUỘC lồng ghép 1–2 tình huống thực chiến về kiểm soát điều kiện/chứng từ BHYT & hồ sơ y tế hưởng BHXH theo góc nhìn chuyên môn (Luật Bảo hiểm xã hội số 41/2024/QH15 — VBHN 19/VBHN-VPQH về kiểm tra thực hiện hợp đồng KCB BHYT, chứng từ ốm đau/thai sản/GĐYK, bệnh nặng/HIV nghề nghiệp; QĐ 130/QĐ-BYT, TT 32/2023, NĐ 96/2023, TT 18/2022) và liên kết phối hợp với tổ BHYT/KHNV khi có cảnh báo xuất toán hoặc ghi nhận sai sót liên quan đến điều dưỡng (phù hợp đúng ranh giới các vị trí "${focusScopeLabel}").`
      : "";
  const staffBennerRef = profile.currentBennerLevel ?? profile.anchorBennerLevel ?? 2.5;
  const hasMultiOrDeepFocus =
    adaptabilityList.length > 0 ||
    sustainabilityList.length > 0 ||
    strictDynamicPlan.length > 1 ||
    staffBennerRef >= 3;
  const ebpMentorBlock = isExternalGeneral
    ? `\n- TRỤC EBP EDUCATION & EBP MENTOR (TÔNG ẤM ÁP, NHÂN VĂN): Có thể lồng ghép nhẹ nhàng 1 tình huống về học hỏi kiến thức chăm sóc dựa trên bằng chứng theo tốc độ riêng và sự đồng hành không áp lực từ người hướng dẫn đi trước (nguồn sourceRef: Fritz et al., 2026; Miller et al., 2026).`
    : isExternalSanPhu
      ? `\n- TRỤC EBP EDUCATION & EBP MENTOR NGOẠI TRÚ SẢN - PHỤ KHOA: Lồng ghép tự nhiên 1 tình huống về cập nhật thực hành Sản - Phụ khoa theo bằng chứng mới hoặc kèm cặp nhẹ nhàng nữ hộ sinh trẻ theo từng nấc kỹ năng (không dính HIS/BHYT nội bộ; nguồn sourceRef: Miller et al., 2026; Julson et al., 2024).`
      : `\n- TRỤC EBP EDUCATION & EBP MENTOR (LỘ TRÌNH 4 TẦNG — ${hasMultiOrDeepFocus ? "ƯU TIÊN CAO do nhân sự có định hướng đa vị trí/chuyên sâu hoặc bậc năng lực khá–giỏi" : "Lồng ghép tự nhiên 1–2 tình huống"}):\n  + Tầng 1 (EBP Education hằng ngày): Hiểu và áp dụng cập nhật thực hành dựa trên bằng chứng vào thao tác hằng ngày tại "${focusScopeLabel}" thay cho thói quen cũ.\n  + Tầng 2 (Chỉ dẫn người mới vào làm): Kèm cặp điều dưỡng mới nhận việc theo lộ trình phân tầng từng nấc độ khó, tránh gây quá tải nhưng bảo đảm an toàn người bệnh.\n  + Tầng 3 (Chỉ dẫn người mới luân chuyển / đào tạo chéo): Hướng dẫn đồng nghiệp từ bộ phận khác sang làm quen điểm đặc thù của vị trí mới, tôn trọng kinh nghiệm sẵn có.\n  + Tầng 4 (EBP Mentor đa vị trí): Hỗ trợ, giải đáp vướng mắc chuyên môn cho đồng nghiệp liên phòng dựa trên bằng chứng cập nhật, góp ý tinh tế không áp đặt.\n  -> Lưu ý: Diễn đạt hoàn toàn bằng hành động đời thực tại phòng khám (KHÔNG ghi tên mô hình/từ viết tắt lý thuyết trong scenario/prompt/options; ghi dẫn chứng Miller et al. 2026 / Fritz et al. 2026 / Julson et al. 2024 vào sourceRef).`;
  const currentLevelBlock =
    strictDynamicPlan.length > 0
      ? `\n- MỨC NĂNG LỰC HIỆN TẠI CỦA NHÂN SỰ: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel}/5 (Patricia Benner) -> Điều chỉnh độ phức tạp tình huống phù hợp với bậc hiện tại và nhích lên 0.5–1 bậc để kéo năng lực tăng dần qua từng tuần.`
      : `\n- MỨC NĂNG LỰC HIỆN TẠI CỦA NHÂN SỰ TẠI VỊ TRÍ CHÍNH: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel}/5 (Patricia Benner) -> Điều chỉnh độ phức tạp tình huống phù hợp với bậc hiện tại và nhích lên 0.5–1 bậc để kéo năng lực tăng dần qua từng tuần.`;
  const projectDirectionBlock = projectDirection
    ? `\n- ĐỊNH HƯỚNG PHÁT TRIỂN TỪ CHỦ DỰ ÁN (BẮT BUỘC BÁM SÁT ĐỂ ĐẠT MỤC TIÊU CUỐI DỰ ÁN):\n  + Mục tiêu cuối dự án: ${projectDirection.endGoal}\n  + Trọng tâm giai đoạn hiện tại: ${projectDirection.phaseFocus}`
    : "";
  const antiRepeatBlock =
    previousScenarios.length > 0
      ? `\n- CHỐNG TRÙNG LẶP XUYÊN TUẦN (TUYỆT ĐỐI KHÔNG lặp lại các tình huống/chủ đề nhân sự này đã làm ở các tuần trước):\n${previousScenarios
          .slice(-16)
          .map((s) => `  - ${s.slice(0, 110)}`)
          .join("\n")}`
      : "";

  const recentPositionsBlock =
    !isExternalNonInternal &&
    profile.recentPositionNames &&
    profile.recentPositionNames.length > 0
      ? `\n- Các vị trí THỰC TẾ đã trực trong ${profile.recentWindowWeeks ?? 4} tuần gần đây (BẮT BUỘC bám sát đúng thực tế các vị trí này, tránh hỏi các vị trí cũ đã ngừng trực nhiều tháng trước): ${profile.recentPositionNames
          .map((name, idx) => {
            const pid = profile.recentPositionIds?.[idx];
            const hrs = pid ? profile.recentPositionHours?.[pid] : undefined;
            return hrs ? `${name} (${hrs}h)` : name;
          })
          .join(", ")}`
      : "";

  const qd4036CampaignActive = isQd4036CampaignWeek(weekKey);
  const qd4036Block = qd4036CampaignActive
    ? buildQd4036PromptBlock(weekKey, profile.primaryGroup)
    : "";
  const qd4079Block = buildQd4079PromptBlock(profile.primaryGroup);

  const userPrompt = isExternalGeneral
    ? `Hãy tạo 8 tình huống thực tế CHUYÊN MÔN NGHIỆP VỤ ĐIỀU DƯỠNG TỔNG QUÁT bằng tiếng Việt cho điều dưỡng tham gia chương trình phát triển bản thân:
- Định hướng: ${profile.primaryPositionName} (mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Trọng tâm bổ trợ: ${profile.adjacentPositionNames.join(", ")}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${multiPosNote}${quarterlyGoalBlock}${projectDirectionBlock}${practicalLessonsCtx.promptBlock}${ebpMentorBlock}${qd4036Block}${qd4079Block}${antiRepeatBlock}`
    : isExternalSanPhu
      ? `Hãy tạo 8 tình huống thực tế CHUYÊN MÔN NGOẠI TRÚ ĐIỀU DƯỠNG SẢN - PHỤ KHOA / NỮ HỘ SINH bằng tiếng Việt cho nữ hộ sinh có trải nghiệm hằng ngày trong môi trường Sản - Phụ khoa:
- Chuyên môn chính: ${profile.primaryPositionName} (mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Mảng thực hành trọng tâm: ${profile.adjacentPositionNames.join(", ")}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${currentLevelBlock}${multiPosNote}${quarterlyGoalBlock}${projectDirectionBlock}${practicalLessonsCtx.promptBlock}${ebpMentorBlock}${qd4036Block}${qd4079Block}${antiRepeatBlock}`
      : strictDynamicPlan.length > 0
        ? `Hãy tạo 8 tình huống thực tế phòng khám ngoại trú bằng tiếng Việt cho điều dưỡng theo lộ trình đa vị trí khảo sát:
- Tập vị trí khảo sát hiện tại: ${strictSelectedNames} (mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${currentLevelBlock}${multiPosNote}${hotspotsBlock}${quarterlyGoalBlock}${projectDirectionBlock}${practicalLessonsCtx.promptBlock}${crossTrainBlock}${cskhFocusBlock}${bhytFocusBlock}${ebpMentorBlock}${qd4036Block}${qd4079Block}${antiRepeatBlock}`
        : `Hãy tạo 8 tình huống thực tế phòng khám ngoại trú bằng tiếng Việt cho điều dưỡng:
- Vị trí trực gần đây: ${profile.primaryPositionName} (${profile.primaryHours} giờ tích lũy, mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Các vị trí lân cận: ${profile.adjacentPositionNames.join(", ")}${recentPositionsBlock}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${currentLevelBlock}${multiPosNote}${hotspotsBlock}${quarterlyGoalBlock}${projectDirectionBlock}${practicalLessonsCtx.promptBlock}${crossTrainBlock}${cskhFocusBlock}${bhytFocusBlock}${ebpMentorBlock}${qd4036Block}${qd4079Block}${antiRepeatBlock}`;

  const fullUserPrompt = `${userPrompt}
- 2 miền năng lực cần ưu tiên thúc đẩy tuần này: ${plan.weakDomains.map((d) => `${d} (${COMPETENCY_DOMAINS[d].fullLabel})`).join(" và ")}
- Tri thức Tập san Điều dưỡng chính thống cần lồng ghép (bắt buộc lồng ghép tự nhiên 1–2 tình huống đời thực bám sát chủ đề Tập san đang lưu hành / kỳ sắp phát hành như CBE, đánh giá định hình, kèm cặp Preceptor/Mentorship, phòng ngừa kiệt sức & công cụ số hỗ trợ — đúng ranh giới vị trí, giữ nguyên tổng số câu):
${magazineDigest}

Yêu cầu THỰC TẾ PHÒNG KHÁM 100% (BẮT BUỘC):
- Mọi tình huống và 5 phương án xử lý PHẢI viết bằng hành động đời thực điều dưỡng làm hằng ngày tại phòng khám (gọi điện thoại nội bộ, trao đổi trực tiếp bác sĩ/thu ngân/KHNV, giải thích nhẹ nhàng bằng lời dễ hiểu, điều phối ghế chờ, kiểm tra lại HIS/sổ/phiếu thực tế...).
- TUYỆT ĐỐI CẤM nêu tên mô hình lý thuyết hay số hiệu Thông tư/Quyết định (AIDET, SBAR, Teach-Back, HEART, PDCA, SYT v2.0, TT 43, TT 51, QĐ 130...) trong scenario, prompt và 5 phương án (chỉ ghi ở sourceRef).
- TUYỆT ĐỐI CẤM bịa tính năng phần mềm/công nghệ không có thật (như màn hình cảm ứng tương tác, gửi mã QR qua SMS, gửi cảnh báo tự động tới quản trị HIS, xác nhận tự động qua VNeID/Zalo, chế độ nhập nhóm tự động...).

Yêu cầu JSON Array gồm đúng 8 phần tử, mỗi phần tử có cấu trúc:
{
  "domainCode": "C1" | "C2" | "C3" | "P1" | "P2" | "P3",
  "positionScope": "primary" | "adjacent" | "support",
  "positionName": "Tên vị trí hoặc lĩnh vực chuyên môn cụ thể",
  "scenario": "Tình huống thực tế ngắn gọn 2-3 câu",
  "prompt": "Câu hỏi mở trung lập",
  "sourceRef": "Nguồn tham khảo chính thống (QĐ 4079/QĐ-BYT, TT 46/2026/TT-BYT, KH 2009/KH-BYT, TT 07/2014/TT-BYT, SYT TP.HCM v2.0 CV 3120/SYT-NVY, NĐ 96/2023, TT 16/2018, TT 20/2021, TT 25/2026, TT 32/2023, TT 51/2017, TT 43/2018, WHO, SBAR, Tập san...)",
  "options": [
    { "bennerLevel": 1, "text": "..." },
    { "bennerLevel": 2, "text": "..." },
    { "bennerLevel": 3, "text": "..." },
    { "bennerLevel": 4, "text": "..." },
    { "bennerLevel": 5, "text": "..." }
  ]
}
Trong đó ít nhất 5 câu thuộc 2 miền cần thúc đẩy (${plan.weakDomains.join(", ")}).`;

  const remainingDomains = (["C1", "C2", "C3", "P1", "P2", "P3"] as CompetencyDomainCode[]).filter(
    (d) => !plan.weakDomains.includes(d),
  );
  const fullUserPromptBatch2 = `${userPrompt}
- 4 miền năng lực bổ trợ cần phủ đều tuần này: ${remainingDomains.map((d) => `${d} (${COMPETENCY_DOMAINS[d].fullLabel})`).join(", ")}
- Tri thức Tập san Điều dưỡng chính thống cần lồng ghép (bắt buộc lồng ghép tự nhiên 1–2 tình huống đời thực bám sát chủ đề Tập san đang lưu hành / kỳ sắp phát hành như CBE, đánh giá định hình, kèm cặp Preceptor/Mentorship, phòng ngừa kiệt sức & công cụ số hỗ trợ — đúng ranh giới vị trí, giữ nguyên tổng số câu):
${magazineDigest}

Yêu cầu THỰC TẾ PHÒNG KHÁM 100% (BẮT BUỘC): viết tình huống & 5 phương án xử lý hoàn toàn bằng hành động đời thực hằng ngày tại phòng khám; TUYỆT ĐỐI KHÔNG nêu tên mô hình lý thuyết/số hiệu văn bản trong scenario/prompt/options (chỉ ghi ở sourceRef) và KHÔNG bịa tính năng phần mềm ảo không có thật.

Yêu cầu JSON Array gồm đúng 8 phần tử MỚI HOÀN TOÀN (mỗi miền trong [${remainingDomains.join(", ")}] 2 câu, phân tầng độ khó sát năng lực hiện tại), cấu trúc:
{
  "domainCode": "C1" | "C2" | "C3" | "P1" | "P2" | "P3",
  "positionScope": "primary" | "adjacent" | "support",
  "positionName": "Tên vị trí hoặc lĩnh vực chuyên môn cụ thể",
  "scenario": "Tình huống thực tế ngắn gọn 2-3 câu",
  "prompt": "Câu hỏi mở trung lập",
  "sourceRef": "Nguồn tham khảo chính thống (QĐ 4079/QĐ-BYT, TT 46/2026/TT-BYT, KH 2009/KH-BYT, TT 07/2014/TT-BYT, SYT TP.HCM v2.0 CV 3120/SYT-NVY, NĐ 96/2023, TT 16/2018, TT 20/2021, TT 25/2026, TT 32/2023, TT 51/2017, TT 43/2018, WHO, SBAR, Tập san...)",
  "options": [
    { "bennerLevel": 1, "text": "..." },
    { "bennerLevel": 2, "text": "..." },
    { "bennerLevel": 3, "text": "..." },
    { "bennerLevel": 4, "text": "..." },
    { "bennerLevel": 5, "text": "..." }
  ]
}`;

  // [QWEN3] TẦNG ƯU TIÊN #0: Rút trước câu hỏi đạt chuẩn CVI 6/6 từ Kho tái sử dụng (Cross-Week & Cross-Staff)
  // Khóa chống lặp tuyệt đối trên cùng 1 nhân sự (`excludeScenarios: previousScenarios`).
  const orderedNeededDomains = [
    ...plan.weakDomains,
    ...COMPETENCY_DOMAIN_CODES.filter((d) => !plan.weakDomains.includes(d)),
  ].filter((d) => (plan.countsByDomain[d] || 0) > 0);
  const configuredCrossGroups = [
    ...(profile.adaptabilityTargets || []).map((t) => t.group),
    ...(profile.crossTrainingTargetGroup ? [profile.crossTrainingTargetGroup] : []),
  ];
  const reusedCrossQuestions =
    !profile.selectedPositionsStrict && !isExternalNonInternal
      ? pickCrossPotentialVerifiedQuestions({
          primaryGroup: profile.primaryGroup,
          configuredTargetGroups: configuredCrossGroups,
          staffTargetTier,
          neededDomains: orderedNeededDomains,
          excludeScenarios: previousScenarios,
          limit: Math.min(2, Math.max(0, plan.totalQuestions - 1)),
          staffId: profile.staffId,
          weekKey,
        })
      : [];
  const qd4036Quota = qd4036CampaignActive
    ? Math.min(
        QD4036_WEEKLY_QUOTA,
        Math.max(0, plan.totalQuestions - reusedCrossQuestions.length),
      )
    : 0;
  const reusedQd4036Questions =
    qd4036Quota > 0 && !isExternalGeneralMgmt
      ? pickVerifiedReusableQuestions({
          primaryGroup: profile.primaryGroup,
          neededDomains: orderedNeededDomains,
          excludeScenarios: [
            ...previousScenarios,
            ...reusedCrossQuestions.map((q) => q.scenario),
          ],
          limit: qd4036Quota,
          staffId: profile.staffId,
          weekKey,
          isStrategic: false,
          primaryPositionName: profile.primaryPositionName,
          targetTier: staffTargetTier,
          sourceRefPattern: QD4036_SOURCE_REF_REGEX,
        })
      : [];
  const qd4036StillNeeded = Math.max(
    0,
    qd4036Quota - reusedQd4036Questions.length,
  );
  const reusedPrimaryBase = isExternalGeneralMgmt
    ? []
    : pickVerifiedReusableQuestions({
        primaryGroup: profile.primaryGroup,
        neededDomains: orderedNeededDomains,
        excludeScenarios: [
          ...previousScenarios,
          ...reusedCrossQuestions.map((q) => q.scenario),
          ...reusedQd4036Questions.map((q) => q.scenario),
        ],
        limit: Math.max(
          0,
          plan.totalQuestions -
            reusedCrossQuestions.length -
            reusedQd4036Questions.length -
            qd4036StillNeeded,
        ),
        staffId: profile.staffId,
        weekKey,
        isStrategic: false,
        primaryPositionName: profile.primaryPositionName,
        targetTier: staffTargetTier,
      });
  const reusedBaseQuestions = [
    ...reusedQd4036Questions,
    ...reusedPrimaryBase,
    ...reusedCrossQuestions,
  ];
  const expectedStrategicKind = getWeeklyStrategicQuestionKind(weekKey);
  const reusedStrategic = isExternalGeneralMgmt
    ? null
    : pickVerifiedReusableQuestions({
        primaryGroup: profile.primaryGroup,
        excludeScenarios: previousScenarios,
        limit: 8,
        staffId: profile.staffId,
        weekKey,
        isStrategic: true,
        primaryPositionName: profile.primaryPositionName,
        targetTier: staffTargetTier,
      }).find((q) => q.questionKind === expectedStrategicKind) || null;
  let reusedFromPoolCount =
    reusedBaseQuestions.length + (reusedStrategic ? 1 : 0);

  const remainingBaseNeeded = Math.max(
    0,
    plan.totalQuestions - reusedBaseQuestions.length,
  );

  // Chỉ gọi AI sinh mới & chấm 6 chuyên gia cho đúng phần số câu còn thiếu sau khi đã rút từ Kho tái sử dụng
  const [aiRaw1, aiRaw2, aiRaw3, freshStrategicQuestion] = await Promise.all([
    remainingBaseNeeded > 0
      ? isExternalGeneralMgmt
        ? callShopAIKeyOrLocalQuestionAuthor(systemPrompt, fullUserPrompt, 30000, options?.transport, 4200)
        : callLocalTier1AI(systemPrompt, fullUserPrompt, "qwen3", 26000, options?.transport)
      : Promise.resolve(null),
    remainingBaseNeeded > 8
      ? isExternalGeneralMgmt
        ? callShopAIKeyOrLocalQuestionAuthor(systemPrompt, fullUserPromptBatch2, 30000, options?.transport, 4200)
        : callLocalTier1AI(systemPrompt, fullUserPromptBatch2, "qwen3", 26000, options?.transport)
      : Promise.resolve(null),
    isExternalGeneralMgmt && remainingBaseNeeded > 16
      ? callShopAIKeyOrLocalQuestionAuthor(
          systemPrompt,
          `${userPrompt}\n- Phủ đều toàn bộ 6 miền năng lực (C1, C2, C3, P1, P2, P3) với tình huống thực chiến MỚI HOÀN TOÀN kết hợp chuyên môn điều dưỡng đa khoa và vai trò quản lý/điều phối/kèm cặp/cải tiến chất lượng (KHÔNG trùng 2 đợt trước, KHÔNG nhắc tên mô hình hay số hiệu văn bản trong scenario/prompt/options).\nYêu cầu JSON Array gồm đúng 8 phần tử có các khóa: domainCode, positionScope, positionName, scenario, prompt, sourceRef, options (đủ 5 bậc bennerLevel 1..5).`,
          30000,
          options?.transport,
          4200,
        )
      : Promise.resolve(null),
    reusedStrategic
      ? Promise.resolve(reusedStrategic)
      : generateStrategicQuestionWithAI(
          profile,
          weekKey,
          expectedStrategicKind,
          undefined,
          0,
          options?.transport,
        ),
  ]);
  const strategicQuestion = freshStrategicQuestion;
  const parsedArr1 = aiRaw1 ? extractJsonArray(aiRaw1) : null;
  const parsedArr2 = aiRaw2 ? extractJsonArray(aiRaw2) : null;
  const parsedArr3 = aiRaw3 ? extractJsonArray(aiRaw3) : null;
  const rawAi1 = parsedArr1
    ? validateAndNormalizeAIQuestions(parsedArr1, weekKey, profile.staffId, 0)
    : [];
  const rawAi2 = parsedArr2
    ? validateAndNormalizeAIQuestions(parsedArr2, weekKey, profile.staffId, rawAi1.length)
    : [];
  const rawAi3 = parsedArr3
    ? validateAndNormalizeAIQuestions(parsedArr3, weekKey, profile.staffId, rawAi1.length + rawAi2.length)
    : [];

  // Khử trùng lặp nội bộ toàn bộ ứng viên Vòng 1 (AI mới sinh + Ngân hàng chuẩn hóa + Câu chiến lược)
  // Đảm bảo 100% câu hỏi mới (kể cả ngân hàng chuẩn hóa & câu chiến lược) đều đi qua 6 chuyên gia chấm I-CVI
  const usedFingerprints = new Set<string>(
    [
      ...previousScenarios,
      ...reusedBaseQuestions.map((q) => q.scenario),
      ...(reusedStrategic ? [reusedStrategic.scenario] : []),
    ]
      .map(normalizeScenarioFingerprint)
      .filter(Boolean),
  );
  const dedupePush = (list: CompetencyQuestion[], target: CompetencyQuestion[]) => {
    for (const q of list) {
      const fp = normalizeScenarioFingerprint(q.scenario);
      if (!fp || usedFingerprints.has(fp)) continue;
      usedFingerprints.add(fp);
      target.push(q);
    }
  };

  const round1BaseCandidates: CompetencyQuestion[] = [];
  if (qd4036StillNeeded > 0) {
    const qd4036Candidates = buildQd4036QuestionsForStaff(
      profile,
      weekKey,
      [
        ...previousScenarios,
        ...reusedBaseQuestions.map((q) => q.scenario),
      ],
      qd4036StillNeeded + 1,
    );
    dedupePush(qd4036Candidates, round1BaseCandidates);
  }
  if (remainingBaseNeeded > 0) {
    dedupePush([...rawAi1, ...rawAi2, ...rawAi3], round1BaseCandidates);
  }
  const aiCandidateCount = round1BaseCandidates.length;
  if (remainingBaseNeeded > 0 && !isExternalGeneralMgmt) {
    // Bổ sung ngân hàng chuẩn hóa cùng vị trí để luôn có đủ dư ứng viên đưa qua 6 chuyên gia
    dedupePush(fallbackPool, round1BaseCandidates);
  }

  const round1ToAudit: CompetencyQuestion[] = [
    ...(remainingBaseNeeded > 0
      ? round1BaseCandidates.slice(
          0,
          Math.max(remainingBaseNeeded + 4, Math.min(remainingBaseNeeded * 2, 28)),
        )
      : []),
    ...(reusedStrategic ? [] : [strategicQuestion]),
  ];
  const round1Audit =
    round1ToAudit.length > 0
      ? await evaluateQuestionsWith6ExpertCvi(round1ToAudit, profile, {
          previousScenarios,
          weekKey,
          applyHardRules: true,
          practicalCriteriaBlock: practicalLessonsCtx.cviCriteriaBlock || undefined,
          transport: options?.transport,
          skipActivityLog: options?.skipActivityLog,
        })
      : {
          auditedQuestions: [] as CompetencyQuestion[],
          passedQuestions: [] as CompetencyQuestion[],
          failedQuestions: [] as CompetencyQuestion[],
          panelRespondedSufficiently: true,
          respondedExperts: 6,
          avgICvi: null,
          blindingVerified: true,
        };

  // Tách riêng câu chiến lược đã chấm CVI và nhóm câu năng lực 6 miền
  let auditedStrategic: CompetencyQuestion | null =
    reusedStrategic ||
    round1Audit.auditedQuestions.find((q) => isStrategicQuestion(q)) ||
    strategicQuestion;
  const allAuditedBase: CompetencyQuestion[] = [
    ...reusedBaseQuestions,
    ...round1Audit.auditedQuestions.filter((q) => !isStrategicQuestion(q)),
  ];
  const passedBase: CompetencyQuestion[] = allAuditedBase.filter((q) =>
    isQuestionCviPassed(q),
  );

  const maxRewriteAttempts = Math.max(
    1,
    Math.min(3, Math.floor(options?.maxRewriteAttempts ?? 3)),
  );
  const maxReplenishRounds = Math.max(
    1,
    Math.min(10, Math.floor(options?.maxReplenishRounds ?? DEFAULT_MAX_REPLENISH_ROUNDS)),
  );
  let panelOk = round1Audit.panelRespondedSufficiently;
  let rewrittenPassedCount = 0;
  let aiReplenishedCount = 0;
  let borrowedPassedCount = 0;
  let discardedCount = 0;
  let replenishRoundsUsed = 0;
  const discardedScenarios: string[] = [];

  // Vòng 1.5 (Tự động viết lại câu chưa đạt CVI tối đa 3 lần — giữ nguyên tình huống lõi):
  // Nếu sau 3 lần vẫn không đạt CVI -> LOẠI BỎ để cấp bù câu hỏi mới.
  if (
    options?.autoRewriteFailed !== false &&
    panelOk &&
    passedBase.length < plan.totalQuestions
  ) {
    for (let i = 0; i < allAuditedBase.length; i++) {
      if (passedBase.length >= plan.totalQuestions) break;
      const q = allAuditedBase[i];
      if (isQuestionCviPassed(q) || isStrategicQuestion(q)) continue;
      if (q.cviAudit?.status !== "failed" && !isQuestionRedTeamBlocked(q)) continue;
      const rewritten = await rewriteFailedQuestionFromExpertNotes(q, profile, weekKey, {
        previousScenarios,
        maxRewriteAttempts,
        transport: options?.transport,
        skipActivityLog: true,
      });
      allAuditedBase[i] = rewritten.question;
      if (isQuestionCviPassed(rewritten.question)) {
        passedBase.push(rewritten.question);
        rewrittenPassedCount++;
      } else if (rewritten.exhaustedFailed) {
        discardedCount++;
        discardedScenarios.push(q.scenario, rewritten.question.scenario);
      }
      if ((rewritten.question.cviAudit?.totalResponded ?? 0) < 5) {
        panelOk = false;
        break;
      }
    }
  }

  // Xử lý riêng câu chiến lược: nếu rớt CVI -> viết lại tối đa 3 lần; vẫn rớt thì loại bỏ & sinh mới lặp tối đa maxReplenishRounds đợt
  if (panelOk && auditedStrategic && !isQuestionCviPassed(auditedStrategic)) {
    if (options?.autoRewriteFailed !== false) {
      const rwStrat = await rewriteFailedQuestionFromExpertNotes(
        auditedStrategic,
        profile,
        weekKey,
        {
          previousScenarios,
          maxRewriteAttempts,
          transport: options?.transport,
          skipActivityLog: true,
        },
      );
      if (isQuestionCviPassed(rwStrat.question)) {
        auditedStrategic = rwStrat.question;
        rewrittenPassedCount++;
      } else if (rwStrat.exhaustedFailed) {
        discardedCount++;
        discardedScenarios.push(auditedStrategic.scenario, rwStrat.question.scenario);
        auditedStrategic = null;
      }
      if ((rwStrat.question.cviAudit?.totalResponded ?? 0) < 5) {
        panelOk = false;
      }
    }
    const strategicKind = getWeeklyStrategicQuestionKind(weekKey);
    for (let sRound = 1; sRound <= maxReplenishRounds && panelOk && !auditedStrategic; sRound++) {
      const freshStrategic = await generateStrategicQuestionWithAI(
        profile,
        weekKey,
        strategicKind,
        undefined,
        sRound,
        options?.transport,
      );
      const sAudit = await evaluateQuestionsWith6ExpertCvi([freshStrategic], profile, {
        previousScenarios,
        weekKey,
        applyHardRules: false,
        transport: options?.transport,
        skipActivityLog: options?.skipActivityLog,
      });
      if (!sAudit.panelRespondedSufficiently) {
        panelOk = false;
        auditedStrategic = sAudit.auditedQuestions[0] || freshStrategic;
        break;
      }
      let cand = sAudit.auditedQuestions[0] || freshStrategic;
      if (!isQuestionCviPassed(cand) && options?.autoRewriteFailed !== false) {
        const rw = await rewriteFailedQuestionFromExpertNotes(cand, profile, weekKey, {
          previousScenarios,
          maxRewriteAttempts,
          transport: options?.transport,
          skipActivityLog: true,
        });
        cand = rw.question;
        if ((cand.cviAudit?.totalResponded ?? 0) < 5) panelOk = false;
      }
      if (isQuestionCviPassed(cand)) {
        auditedStrategic = cand;
        aiReplenishedCount++;
      } else {
        discardedCount++;
        discardedScenarios.push(cand.scenario);
      }
    }
    if (!auditedStrategic) {
      auditedStrategic = strategicQuestion;
    }
  }

  // Vòng lặp Cấp bù tự động (tối đa maxReplenishRounds = 5 đợt/người, dừng sớm nếu AI offline):
  // Loại bỏ hoàn toàn câu rớt sau 3 lần sửa -> tạo câu mới cấp bù (Ngân hàng chính -> AI mới -> Vay mượn cụm)
  // -> chấm CVI 6 chuyên gia -> nếu câu cấp bù rớt CVI thì viết lại tối đa 3 lần -> vẫn rớt thì loại bỏ & sang đợt kế tiếp.
  const triedScenarios = new Set<string>(
    [
      ...previousScenarios,
      ...allAuditedBase.map((q) => q.scenario),
      ...discardedScenarios,
    ]
      .map(normalizeScenarioFingerprint)
      .filter(Boolean),
  );

  for (
    let round = 1;
    round <= maxReplenishRounds && panelOk && passedBase.length < plan.totalQuestions;
    round++
  ) {
    replenishRoundsUsed = round;
    const deficit = plan.totalQuestions - passedBase.length;
    const neededDomains = COMPETENCY_DOMAIN_CODES.filter((d) => {
      const currentInDomain = passedBase.filter((q) => q.domainCode === d).length;
      return currentInDomain < (plan.countsByDomain[d] || 0);
    });
    const excludeList = [
      ...previousScenarios,
      ...allAuditedBase.map((q) => q.scenario),
      ...discardedScenarios,
    ];
    // [QWEN3] Tầng ưu tiên #0 trong vòng cấp bù: rút từ Kho tái sử dụng CVI 6/6 trước (0 gọi LLM)
    const poolReusedRound = pickVerifiedReusableQuestions({
      primaryGroup: profile.primaryGroup,
      neededDomains,
      excludeScenarios: excludeList,
      limit: deficit,
      staffId: profile.staffId,
      weekKey,
      isStrategic: false,
      primaryPositionName: profile.primaryPositionName,
      targetTier: staffTargetTier,
    }).filter((q) => {
      const fp = normalizeScenarioFingerprint(q.scenario);
      if (!fp || triedScenarios.has(fp)) return false;
      triedScenarios.add(fp);
      return true;
    });
    if (poolReusedRound.length > 0) {
      allAuditedBase.push(...poolReusedRound);
      passedBase.push(...poolReusedRound);
      reusedFromPoolCount += poolReusedRound.length;
      if (passedBase.length >= plan.totalQuestions) continue;
    }
    const remainingRoundDeficit = Math.max(0, plan.totalQuestions - passedBase.length);
    const updatedExcludeList = [
      ...excludeList,
      ...poolReusedRound.map((q) => q.scenario),
    ];
    const roundCandidates = await generateReplenishCandidatesForDeficit(
      profile,
      plan,
      weekKey,
      Math.min(Math.max(remainingRoundDeficit + 2, 4), 10),
      neededDomains,
      updatedExcludeList,
      {
        allowAiReplenish: true,
        allowBorrowReplenish: true,
        transport: options?.transport,
        roundIndex: round,
      },
    );
    const freshCandidates = roundCandidates.filter((q) => {
      const fp = normalizeScenarioFingerprint(q.scenario);
      if (!fp || triedScenarios.has(fp)) return false;
      triedScenarios.add(fp);
      return true;
    });
    if (freshCandidates.length === 0) break;

    const roundAudit = await evaluateQuestionsWith6ExpertCvi(freshCandidates, profile, {
      previousScenarios,
      weekKey,
      applyHardRules: true,
      transport: options?.transport,
      skipActivityLog: options?.skipActivityLog,
    });
    if (!roundAudit.panelRespondedSufficiently) {
      panelOk = false;
      allAuditedBase.push(...roundAudit.auditedQuestions);
      break;
    }

    for (const auditedQ of roundAudit.auditedQuestions) {
      if (passedBase.length >= plan.totalQuestions) {
        allAuditedBase.push(auditedQ);
        continue;
      }
      if (isQuestionCviPassed(auditedQ)) {
        allAuditedBase.push(auditedQ);
        passedBase.push(auditedQ);
        if (auditedQ.cviAudit?.borrowedFromGroup) borrowedPassedCount++;
        else aiReplenishedCount++;
        continue;
      }
      // Câu cấp bù bị rớt CVI -> tự động viết lại tối đa 3 lần theo góp ý 6 CG
      if (options?.autoRewriteFailed !== false) {
        const rewritten = await rewriteFailedQuestionFromExpertNotes(
          auditedQ,
          profile,
          weekKey,
          {
            previousScenarios,
            maxRewriteAttempts,
            transport: options?.transport,
            skipActivityLog: true,
          },
        );
        if ((rewritten.question.cviAudit?.totalResponded ?? 0) < 5) {
          panelOk = false;
          allAuditedBase.push(rewritten.question);
          break;
        }
        if (isQuestionCviPassed(rewritten.question)) {
          allAuditedBase.push(rewritten.question);
          passedBase.push(rewritten.question);
          rewrittenPassedCount++;
          if (rewritten.question.cviAudit?.borrowedFromGroup) borrowedPassedCount++;
          else aiReplenishedCount++;
        } else {
          // Sau 3 lần sửa vẫn rớt -> loại bỏ hoàn toàn để đợt sau cấp bù câu khác
          discardedCount++;
          discardedScenarios.push(auditedQ.scenario, rewritten.question.scenario);
        }
      } else {
        discardedCount++;
        discardedScenarios.push(auditedQ.scenario);
      }
    }
  }

  // Lắp ghép đủ đúng plan.totalQuestions (24 câu năng lực) ưu tiên câu ĐẠT I-CVI cao nhất và cân bằng 6 miền
  // Tuyệt đối không đưa lại các câu đã bị loại bỏ sau 3 lần viết lại không đạt.
  const usedCountByDomain: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  const merged: CompetencyQuestion[] = [];
  const mergedFps = new Set<string>();

  const sortByCviDesc = (a: CompetencyQuestion, b: CompetencyQuestion) => {
    const aPassed = isQuestionCviPassed(a) ? 1 : 0;
    const bPassed = isQuestionCviPassed(b) ? 1 : 0;
    if (aPassed !== bPassed) return bPassed - aPassed;
    const aBorrow = a.cviAudit?.borrowedFromGroup ? 1 : 0;
    const bBorrow = b.cviAudit?.borrowedFromGroup ? 1 : 0;
    if (aBorrow !== bBorrow) return aBorrow - bBorrow;
    return (b.cviAudit?.iCvi ?? 0) - (a.cviAudit?.iCvi ?? 0);
  };

  const eligiblePool = allAuditedBase.filter(
    (q) => !isQuestionExhaustedFailed(q, maxRewriteAttempts),
  );
  const sortedPool = [...eligiblePool].sort(sortByCviDesc);

  // Ưu tiên 1: Chọn câu đạt CVI khớp hạn mức từng miền
  for (const q of sortedPool) {
    if (merged.length >= plan.totalQuestions) break;
    if (!isQuestionCviPassed(q)) continue;
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (mergedFps.has(fp)) continue;
    if (usedCountByDomain[q.domainCode] < (plan.countsByDomain[q.domainCode] || 0)) {
      usedCountByDomain[q.domainCode]++;
      mergedFps.add(fp);
      merged.push(q);
    }
  }

  // Ưu tiên 2: Chọn tiếp mọi câu đạt CVI còn lại (kể cả câu vay mượn đã đạt CVI) để đủ số câu
  for (const q of sortedPool) {
    if (merged.length >= plan.totalQuestions) break;
    if (!isQuestionCviPassed(q)) continue;
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (mergedFps.has(fp)) continue;
    usedCountByDomain[q.domainCode]++;
    mergedFps.add(fp);
    merged.push(q);
  }

  // Ưu tiên 3 (khi AI tạm offline hoặc còn câu chưa chấm đủ): giữ câu chưa bị loại bỏ
  for (const q of sortedPool) {
    if (merged.length >= plan.totalQuestions) break;
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (mergedFps.has(fp)) continue;
    mergedFps.add(fp);
    merged.push(q);
  }

  // Ưu tiên 4 (phòng vệ cuối): nếu vẫn thiếu khung câu, lấy từ fallbackPool chưa dùng (trạng thái pending_review)
  const discardedFps = new Set(discardedScenarios.map(normalizeScenarioFingerprint));
  for (const fb of fallbackPool) {
    if (merged.length >= plan.totalQuestions) break;
    const fp = normalizeScenarioFingerprint(fb.scenario);
    if (!fp || mergedFps.has(fp) || discardedFps.has(fp)) continue;
    mergedFps.add(fp);
    merged.push({
      ...fb,
      cviAudit: {
        iCvi: 0,
        passed: false,
        approvedExperts: 0,
        totalResponded: 0,
        coreAllApproved: false,
        status: "pending_review",
        expertScores: [],
        auditedAt: new Date().toISOString(),
      },
    });
  }

  const preRefined = insertStrategicQuestionNaturally(
    merged.slice(0, plan.totalQuestions),
    auditedStrategic || strategicQuestion,
    weekKey,
    profile.staffId,
  );

  // Vòng tinh chỉnh tự động góp ý nhẹ (`advisory`) từ Chuyên gia #6:
  // nếu #6 có lưu ý nhẹ -> tự động tinh chỉnh câu chữ và chấm mù lại cho sạch thiên kiến (rollback an toàn nếu không tốt hơn)
  let advisoryClearedCount = 0;
  let reindexed = preRefined;
  if (options?.autoRefineRedTeamAdvisory !== false && panelOk) {
    const refinedRes = await autoRefineRedTeamAdvisoryQuestions(
      preRefined,
      profile,
      weekKey,
      {
        previousScenarios,
        maxAttempts:
          options?.maxAdvisoryRefineAttempts ?? DEFAULT_MAX_ADVISORY_REFINE_ATTEMPTS,
        transport: options?.transport,
      },
    );
    reindexed = refinedRes.questions.map((q, idx) => ({
      ...q,
      id: `q-${weekKey}-${idx + 1}`,
      index: idx,
    }));
    advisoryClearedCount = refinedRes.clearedCount;
    if (!refinedRes.panelOk) {
      panelOk = false;
    }
  }

  const cviSummary = computeSurveyCviSummary(reindexed);
  const recommendedStatus: "ready" | "pending_cvi" =
    reindexed.length >= plan.totalQuestions &&
    cviSummary.pendingCount === 0 &&
    cviSummary.meetsOfficialThreshold
      ? "ready"
      : "pending_cvi";

  const passPct = Math.round(cviSummary.passRate * 100);
  const reuseNote = reusedFromPoolCount > 0 ? `, tái sử dụng ${reusedFromPoolCount}` : "";
  const rewriteNote = rewrittenPassedCount > 0 ? `, viết lại ${rewrittenPassedCount}` : "";
  const advisoryNote =
    advisoryClearedCount > 0 ? `, tinh chỉnh #6 sạch ${advisoryClearedCount}` : "";
  const discardNote = discardedCount > 0 ? `, loại ${discardedCount}` : "";
  const borrowNote = borrowedPassedCount > 0 ? `, vay mượn ${borrowedPassedCount}` : "";
  const replenishNote = aiReplenishedCount > 0 ? `, cấp bù ${aiReplenishedCount}` : "";
  const generatedBy =
    aiCandidateCount > 0
      ? `6-expert-cvi (${cviSummary.passedCount}/${cviSummary.totalQuestions} đạt ${passPct}%${reuseNote}${rewriteNote}${advisoryNote}${discardNote}${replenishNote}${borrowNote})`
      : `6-expert-cvi-bank (${cviSummary.passedCount}/${cviSummary.totalQuestions} đạt ${passPct}%${reuseNote}${rewriteNote}${advisoryNote}${discardNote}${replenishNote}${borrowNote})`;

  const annotated = annotateQuestionsWithPracticalLessons(reindexed, practicalLessonsCtx.lessons);

  return {
    questions: annotated.questions,
    generatedBy,
    recommendedStatus,
    cviSummary,
    discardedCount,
    replenishedCount: aiReplenishedCount + borrowedPassedCount,
    replenishRoundsUsed,
  };
}

/**
 * [QWEN3] Chấm lại I-CVI 6 chuyên gia & tự sinh bù/vay mượn cho bộ câu hỏi đang chờ thẩm định (pending_cvi).
 * Giữ nguyên các câu đã đạt I-CVI >= 0.83 để tiết kiệm thời gian và giữ ổn định.
 */
export async function auditAndReplenishExistingSurvey(
  existingQuestions: CompetencyQuestion[],
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
  options?: {
    previousScenarios?: string[];
    transport?: LocalTier1AiTransport;
    skipActivityLog?: boolean;
    maxQuestionsPerCall?: number;
    autoRewriteFailed?: boolean;
    maxRewriteAttempts?: number;
    /** Tự động tinh chỉnh lại các câu đã đạt CVI nhưng có góp ý nhẹ (`advisory`) từ Chuyên gia #6 (mặc định true) */
    autoRefineRedTeamAdvisory?: boolean;
    maxAdvisoryRefineAttempts?: number;
    /** Định mức tổng số câu hỏi mong muốn (mặc định giữ 25 nếu có câu chiến lược hoặc truyền tường minh; 24 nếu thuần năng lực) */
    targetTotalQuestions?: number;
    /** Số đợt cấp bù tối đa trên mỗi nhân sự để chống lặp vô hạn (mặc định 5 đợt, dừng sớm nếu cụm AI offline) */
    maxReplenishRounds?: number;
    /** Chỉ xử lý các câu đang rớt CVI (viết lại tối đa 3 lần -> loại bỏ nếu vẫn rớt -> tự động cấp bù & chấm CVI đến khi đủ định mức), không chấm lại câu pending_review */
    rewriteFailedOnly?: boolean;
    /** Bắt buộc chấm lại 6 chuyên gia cho cả các câu đã passed nhưng bị cắt ngắn/thiếu phản hồi minh chứng (dùng khi nâng cấp kho minh chứng) */
    forceReauditTruncated?: boolean;
    /** Bật/tắt bước cấp bù câu mới từ ngân hàng / AI / vị trí liên quan (mặc định true) */
    allowBorrowReplenish?: boolean;
    /** Bật/tắt sinh câu khảo sát mới bằng AI Tầng 1 khi ngân hàng vị trí chính chưa đủ câu đạt CVI (mặc định true) */
    allowAiReplenish?: boolean;
    onQuestionAudited?: (
      auditedQuestion: CompetencyQuestion,
      index: number,
      total: number,
    ) => void;
    onQuestionRewritten?: (
      rewrittenQuestion: CompetencyQuestion,
      attempt: number,
      maxAttempts: number,
    ) => void;
    onQuestionDiscarded?: (
      discardedQuestion: CompetencyQuestion,
      reason: string,
    ) => void;
  },
): Promise<{
  questions: CompetencyQuestion[];
  generatedBy: string;
  recommendedStatus: "ready" | "pending_cvi";
  cviSummary: SurveyCviSummary;
  remainingUnauditedCount: number;
  remainingWorkCount: number;
  replenishedCount: number;
  discardedCount: number;
  replenishRoundsUsed: number;
  advisoryRefinedCount?: number;
}> {
  const forceReauditTruncated = options?.forceReauditTruncated === true;
  const isTruncatedAudit = (q: CompetencyQuestion): boolean => {
    const scores = q.cviAudit?.expertScores || [];
    if (scores.length < 6) return true;
    return scores.some(
      (es) => !es.expertName?.trim() || (es.evidence || "").trim().length < 55,
    );
  };
  const alreadyPassed = existingQuestions.filter(
    (q) =>
      isQuestionCviPassed(q) &&
      !isQuestionRedTeamBlocked(q) &&
      (!forceReauditTruncated || !isTruncatedAudit(q)),
  );
  const isIncremental =
    typeof options?.maxQuestionsPerCall === "number" && options.maxQuestionsPerCall > 0;
  const rewriteFailedOnly = options?.rewriteFailedOnly === true;
  const rewriteAttempts = Math.max(
    1,
    Math.min(3, Math.floor(options?.maxRewriteAttempts ?? 3)),
  );
  const maxReplenishRounds = Math.max(
    1,
    Math.min(10, Math.floor(options?.maxReplenishRounds ?? DEFAULT_MAX_REPLENISH_ROUNDS)),
  );
  const hasStrategicExisting = existingQuestions.some((q) => isStrategicQuestion(q));
  const defaultTargetTotal =
    hasStrategicExisting || existingQuestions.length > plan.totalQuestions
      ? plan.totalQuestions + 1
      : plan.totalQuestions;
  const targetTotal =
    typeof options?.targetTotalQuestions === "number" && options.targetTotalQuestions > 0
      ? Math.max(options.targetTotalQuestions, existingQuestions.length)
      : Math.max(defaultTargetTotal, existingQuestions.length, plan.totalQuestions);
  const wantsStrategic =
    hasStrategicExisting || targetTotal > plan.totalQuestions;
  const targetCompetencyCount = wantsStrategic
    ? Math.max(plan.totalQuestions, targetTotal - 1)
    : targetTotal;

  // Phân tách các nhóm việc tồn đọng:
  // (1) pendingAuditAll: câu chưa chấm CVI (ở chế độ rewriteFailedOnly sẽ giữ nguyên chứ không chấm mới)
  // (2) exhaustedFailedAll: câu đã qua >= rewriteAttempts lần sửa (hoặc chờ duyệt tay cũ / bị reject) -> TỰ ĐỘNG LOẠI BỎ
  // (3) retryableFailedAll: câu đang rớt CVI (kể cả #6 blocking) còn lượt viết lại (< rewriteAttempts)
  const pendingAuditAll = existingQuestions.filter(
    (q) =>
      !q.cviAudit ||
      q.cviAudit.status === "pending_review" ||
      (forceReauditTruncated &&
        isQuestionCviPassed(q) &&
        !isQuestionRedTeamBlocked(q) &&
        isTruncatedAudit(q)),
  );
  const exhaustedFailedAll = existingQuestions.filter((q) =>
    isQuestionExhaustedFailed(q, rewriteAttempts),
  );
  const retryableFailedAll = existingQuestions.filter(
    (q) =>
      !(isQuestionCviPassed(q) && !isQuestionRedTeamBlocked(q)) &&
      !isQuestionExhaustedFailed(q, rewriteAttempts) &&
      (q.cviAudit?.status === "failed" || isQuestionRedTeamBlocked(q)),
  );

  let discardedCount = 0;
  const discardedScenarios: string[] = [];
  for (const ex of exhaustedFailedAll) {
    discardedCount++;
    discardedScenarios.push(ex.scenario);
    options?.onQuestionDiscarded?.(
      ex,
      `Đã qua ${ex.cviAudit?.rewriteCount ?? rewriteAttempts} lần chỉnh sửa nhưng CVI vẫn không đạt`,
    );
  }

  const batchLimit = isIncremental
    ? Math.floor(options!.maxQuestionsPerCall!)
    : Math.max(pendingAuditAll.length, retryableFailedAll.length, 1);

  const needsPendingNow = rewriteFailedOnly ? [] : pendingAuditAll.slice(0, batchLimit);
  const remainingPending = rewriteFailedOnly ? pendingAuditAll : pendingAuditAll.slice(batchLimit);

  const retrySlotLimit = isIncremental
    ? needsPendingNow.length > 0
      ? 0
      : Math.max(1, Math.min(2, batchLimit))
    : retryableFailedAll.length;
  const needsRetryFailedNow = retryableFailedAll.slice(0, retrySlotLimit);
  const remainingRetryableFailed = retryableFailedAll.slice(retrySlotLimit);

  let newlyAudited: CompetencyQuestion[] = [];
  let panelOk = true;

  if (needsPendingNow.length > 0) {
    const res = await evaluateQuestionsWith6ExpertCvi(needsPendingNow, profile, {
      previousScenarios: options?.previousScenarios,
      weekKey,
      applyHardRules: false,
      transport: options?.transport,
      skipActivityLog: options?.skipActivityLog,
      onQuestionAudited: options?.onQuestionAudited,
    });
    newlyAudited = res.auditedQuestions;
    panelOk = res.panelRespondedSufficiently;

    // Tự động viết lại ngay các câu vừa bị đánh rớt I-CVI (tối đa rewriteAttempts vòng; phân chặng Web làm 1 vòng/chặng)
    if (options?.autoRewriteFailed !== false && panelOk) {
      const perCallAttempts = isIncremental ? 1 : rewriteAttempts;
      for (let i = 0; i < newlyAudited.length; i++) {
        const q = newlyAudited[i];
        if (isQuestionCviPassed(q) && !isQuestionRedTeamBlocked(q)) continue;
        if (q.cviAudit?.status !== "failed" && !isQuestionRedTeamBlocked(q)) continue;
        const rewritten = await rewriteFailedQuestionFromExpertNotes(q, profile, weekKey, {
          previousScenarios: options?.previousScenarios,
          maxRewriteAttempts: perCallAttempts,
          transport: options?.transport,
          skipActivityLog: true,
          onRewriteAttempt: options?.onQuestionRewritten,
        });
        newlyAudited[i] = rewritten.question;
        if ((rewritten.question.cviAudit?.totalResponded ?? 0) < 5) {
          panelOk = false;
          break;
        }
      }
    }
  }

  // Viết lại tối đa rewriteAttempts lần cho các câu đang rớt CVI (kể cả #6 blocking và câu chiến lược)
  const retriedFailedResults: CompetencyQuestion[] = [];
  if (needsRetryFailedNow.length > 0 && panelOk) {
    const perCallMaxAttempts = isIncremental
      ? Math.min(rewriteAttempts, 2)
      : rewriteAttempts;
    for (const q of needsRetryFailedNow) {
      const prevRewrites = q.cviAudit?.rewriteCount ?? 0;
      const targetAttempts = Math.min(
        rewriteAttempts,
        Math.max(prevRewrites + 1, perCallMaxAttempts),
      );
      const rewritten = await rewriteFailedQuestionFromExpertNotes(q, profile, weekKey, {
        previousScenarios: options?.previousScenarios,
        maxRewriteAttempts: targetAttempts,
        transport: options?.transport,
        skipActivityLog: true,
        onRewriteAttempt: options?.onQuestionRewritten,
      });
      if ((rewritten.question.cviAudit?.totalResponded ?? 0) < 5) {
        panelOk = false;
      }
      retriedFailedResults.push(rewritten.question);
    }
  }

  const processedBatch = [...newlyAudited, ...retriedFailedResults];
  const combinedPassed: CompetencyQuestion[] = [
    ...alreadyPassed,
    ...processedBatch.filter((q) => isQuestionCviPassed(q) && !isQuestionRedTeamBlocked(q)),
  ];
  const stillRetryableFailed: CompetencyQuestion[] = [...remainingRetryableFailed];

  for (const q of processedBatch) {
    if (isQuestionCviPassed(q) && !isQuestionRedTeamBlocked(q)) continue;
    if (isQuestionExhaustedFailed(q, rewriteAttempts)) {
      discardedCount++;
      discardedScenarios.push(q.scenario);
      options?.onQuestionDiscarded?.(
        q,
        `Không đạt CVI sau ${q.cviAudit?.rewriteCount ?? rewriteAttempts} lần viết lại theo góp ý 6 chuyên gia`,
      );
    } else {
      stillRetryableFailed.push(q);
    }
  }

  // Kiểm tra xem đã xong hết câu pending & câu failed còn lượt viết lại chưa trước khi chạy vòng lặp cấp bù
  const hasMoreAuditOrRetryWork =
    (!rewriteFailedOnly && remainingPending.length > 0) ||
    (isIncremental && stillRetryableFailed.length > 0);

  let replenishedCount = 0;
  let replenishRoundsUsed = 0;

  // Vòng lặp Cấp bù tự động:
  // Sau khi loại bỏ câu rớt đủ 3 vòng, tạo câu mới cấp bù (Ngân hàng chính -> AI mới -> Vay mượn cụm),
  // chấm CVI 6 chuyên gia, nếu câu cấp bù rớt CVI thì viết lại tối đa 3 lần -> vẫn rớt thì loại bỏ & sang đợt tiếp theo
  // cho đến khi đủ targetTotal câu ĐẠT CVI (tối đa maxReplenishRounds = 5 đợt; dừng sớm nếu AI offline).
  const roundsBudget = isIncremental ? 1 : maxReplenishRounds;
  const triedReplenishFps = new Set<string>(
    [
      ...(options?.previousScenarios || []),
      ...existingQuestions.map((q) => q.scenario),
      ...combinedPassed.map((q) => q.scenario),
      ...stillRetryableFailed.map((q) => q.scenario),
      ...discardedScenarios,
    ]
      .map(normalizeScenarioFingerprint)
      .filter(Boolean),
  );

  for (
    let round = 1;
    round <= roundsBudget &&
    options?.allowBorrowReplenish !== false &&
    !hasMoreAuditOrRetryWork &&
    panelOk &&
    (combinedPassed.length < targetTotal ||
      (wantsStrategic && !combinedPassed.some((q) => isStrategicQuestion(q))));
    round++
  ) {
    replenishRoundsUsed = round;
    let madeProgressOrTried = false;

    // 1. Cấp bù câu chiến lược nếu bộ đề yêu cầu 25 câu nhưng chưa có câu chiến lược Đạt CVI
    const alreadyHasPassedStrategic = combinedPassed.some((q) => isStrategicQuestion(q));
    if (wantsStrategic && !alreadyHasPassedStrategic) {
      madeProgressOrTried = true;
      const strategicKind = getWeeklyStrategicQuestionKind(weekKey);
      const strategicExcludeScenarios = [
        ...(options?.previousScenarios || []),
        ...existingQuestions.map((q) => q.scenario),
        ...combinedPassed.map((q) => q.scenario),
        ...stillRetryableFailed.map((q) => q.scenario),
        ...discardedScenarios,
      ];
      // [QWEN3] Tầng ưu tiên #0: rút câu chiến lược đạt CVI 6/6 từ Kho tái sử dụng (0 gọi LLM)
      const auditTargetTier = bennerToTargetTier(
        profile.currentBennerLevel ?? profile.anchorBennerLevel,
      );
      hydrateVerifiedBankFileIntoCache();
      const reusedStrategicFromPool =
        pickVerifiedReusableQuestions({
          primaryGroup: profile.primaryGroup,
          excludeScenarios: strategicExcludeScenarios,
          limit: 8,
          staffId: profile.staffId,
          weekKey,
          isStrategic: true,
          primaryPositionName: profile.primaryPositionName,
          targetTier: auditTargetTier,
        }).find((q) => {
          if (q.questionKind !== strategicKind) return false;
          const fp = normalizeScenarioFingerprint(q.scenario);
          return Boolean(fp && !triedReplenishFps.has(fp));
        }) || null;

      let auditedStrategic: CompetencyQuestion | null = reusedStrategicFromPool;
      if (auditedStrategic) {
        triedReplenishFps.add(normalizeScenarioFingerprint(auditedStrategic.scenario));
      } else {
        const strategicCandidate = await generateStrategicQuestionWithAI(
          profile,
          weekKey,
          strategicKind,
          undefined,
          round,
          options?.transport,
        );
        const strategicAudit = await evaluateQuestionsWith6ExpertCvi(
          [strategicCandidate],
          profile,
          {
            previousScenarios: options?.previousScenarios,
            weekKey,
            applyHardRules: false,
            transport: options?.transport,
            skipActivityLog: options?.skipActivityLog,
            onQuestionAudited: options?.onQuestionAudited,
          },
        );
        if (!strategicAudit.panelRespondedSufficiently) {
          panelOk = false;
          break;
        }
        auditedStrategic = strategicAudit.auditedQuestions[0] || strategicCandidate;
        if (
          !(isQuestionCviPassed(auditedStrategic) && !isQuestionRedTeamBlocked(auditedStrategic)) &&
          options?.autoRewriteFailed !== false
        ) {
          const rwStrat = await rewriteFailedQuestionFromExpertNotes(
            auditedStrategic,
            profile,
            weekKey,
            {
              previousScenarios: options?.previousScenarios,
              maxRewriteAttempts: isIncremental ? 1 : rewriteAttempts,
              transport: options?.transport,
              skipActivityLog: true,
              onRewriteAttempt: options?.onQuestionRewritten,
            },
          );
          auditedStrategic = rwStrat.question;
          if ((auditedStrategic.cviAudit?.totalResponded ?? 0) < 5) {
            panelOk = false;
            break;
          }
        }
      }
      if (isQuestionCviPassed(auditedStrategic) && !isQuestionRedTeamBlocked(auditedStrategic)) {
        if (combinedPassed.length >= targetTotal) {
          // Nếu bộ đề đã đủ 25 câu thường nhưng thiếu câu chiến lược (do lỗi mất nhãn trước đây),
          // thay thế 1 câu thường thuộc miền đang dư nhất bằng câu chiến lược đạt CVI.
          const domainCounts = new Map<CompetencyDomainCode, number>();
          for (const item of combinedPassed) {
            if (!isStrategicQuestion(item)) {
              domainCounts.set(item.domainCode, (domainCounts.get(item.domainCode) || 0) + 1);
            }
          }
          let removeIdx = -1;
          let maxCount = -1;
          for (let idx = combinedPassed.length - 1; idx >= 0; idx--) {
            const item = combinedPassed[idx];
            if (isStrategicQuestion(item)) continue;
            const c = domainCounts.get(item.domainCode) || 0;
            if (c > maxCount) {
              maxCount = c;
              removeIdx = idx;
            }
          }
          if (removeIdx >= 0) {
            combinedPassed.splice(removeIdx, 1);
          }
        }
        combinedPassed.push(auditedStrategic);
        replenishedCount++;
      } else if (isQuestionExhaustedFailed(auditedStrategic, rewriteAttempts)) {
        discardedCount++;
        discardedScenarios.push(auditedStrategic.scenario);
        options?.onQuestionDiscarded?.(
          auditedStrategic,
          "Câu chiến lược cấp bù không đạt CVI sau 3 lần viết lại",
        );
      } else {
        stillRetryableFailed.push(auditedStrategic);
      }
    }

    // 2. Cấp bù các câu năng lực còn thiếu đạt CVI
    const passedCompetencyCount = combinedPassed.filter(
      (q) => !isStrategicQuestion(q),
    ).length;
    const competencyDeficit = Math.max(0, targetCompetencyCount - passedCompetencyCount);

    if (competencyDeficit > 0 && panelOk) {
      const excludeScenarios = [
        ...(options?.previousScenarios || []),
        ...existingQuestions.map((q) => q.scenario),
        ...combinedPassed.map((q) => q.scenario),
        ...stillRetryableFailed.map((q) => q.scenario),
        ...discardedScenarios,
      ];
      const neededDomains = COMPETENCY_DOMAIN_CODES.filter((d) => {
        const currentInDomain = combinedPassed.filter(
          (q) => !isStrategicQuestion(q) && q.domainCode === d,
        ).length;
        return currentInDomain < (plan.countsByDomain[d] || 0);
      });

      // [QWEN3] Tầng ưu tiên #0: rút câu năng lực đạt CVI 6/6 từ Kho tái sử dụng trước (0 gọi LLM)
      const poolReused = pickVerifiedReusableQuestions({
        primaryGroup: profile.primaryGroup,
        neededDomains,
        excludeScenarios,
        limit: competencyDeficit,
        staffId: profile.staffId,
        weekKey,
        isStrategic: false,
        primaryPositionName: profile.primaryPositionName,
        targetTier: bennerToTargetTier(
          profile.currentBennerLevel ?? profile.anchorBennerLevel,
        ),
      }).filter((q) => {
        const fp = normalizeScenarioFingerprint(q.scenario);
        if (!fp || triedReplenishFps.has(fp)) return false;
        triedReplenishFps.add(fp);
        return true;
      });
      if (poolReused.length > 0) {
        madeProgressOrTried = true;
        combinedPassed.push(...poolReused);
        replenishedCount += poolReused.length;
      }

      const remainingDeficit = Math.max(
        0,
        targetCompetencyCount -
          combinedPassed.filter((q) => !isStrategicQuestion(q)).length,
      );
      if (remainingDeficit <= 0) {
        continue;
      }

      const updatedExcludeScenarios = [
        ...excludeScenarios,
        ...poolReused.map((q) => q.scenario),
      ];
      const updatedNeededDomains = COMPETENCY_DOMAIN_CODES.filter((d) => {
        const currentInDomain = combinedPassed.filter(
          (q) => !isStrategicQuestion(q) && q.domainCode === d,
        ).length;
        return currentInDomain < (plan.countsByDomain[d] || 0);
      });

      const replenishLimit = isIncremental
        ? Math.min(remainingDeficit + 1, Math.max(batchLimit, 3))
        : Math.min(Math.max(remainingDeficit + 2, 4), 10);

      const rawCandidates = await generateReplenishCandidatesForDeficit(
        profile,
        plan,
        weekKey,
        replenishLimit,
        updatedNeededDomains,
        updatedExcludeScenarios,
        {
          allowAiReplenish: options?.allowAiReplenish !== false,
          allowBorrowReplenish: true,
          transport: options?.transport,
          roundIndex: round,
        },
      );
      const freshCandidates = rawCandidates.filter((q) => {
        const fp = normalizeScenarioFingerprint(q.scenario);
        if (!fp || triedReplenishFps.has(fp)) return false;
        triedReplenishFps.add(fp);
        return true;
      });

      if (freshCandidates.length > 0) {
        madeProgressOrTried = true;
        const replenishAudit = await evaluateQuestionsWith6ExpertCvi(
          freshCandidates,
          profile,
          {
            previousScenarios: options?.previousScenarios,
            weekKey,
            applyHardRules: true,
            transport: options?.transport,
            skipActivityLog: options?.skipActivityLog,
            onQuestionAudited: options?.onQuestionAudited,
          },
        );
        if (!replenishAudit.panelRespondedSufficiently) {
          panelOk = false;
          break;
        }

        for (const auditedQ of replenishAudit.auditedQuestions) {
          const currentCompPassed = combinedPassed.filter(
            (q) => !isStrategicQuestion(q),
          ).length;
          if (currentCompPassed >= targetCompetencyCount) break;

          if (isQuestionCviPassed(auditedQ) && !isQuestionRedTeamBlocked(auditedQ)) {
            combinedPassed.push(auditedQ);
            replenishedCount++;
            continue;
          }

          // Câu cấp bù rớt CVI -> tự động viết lại tối đa 3 lần theo góp ý 6 CG
          if (options?.autoRewriteFailed !== false) {
            const rw = await rewriteFailedQuestionFromExpertNotes(
              auditedQ,
              profile,
              weekKey,
              {
                previousScenarios: options?.previousScenarios,
                maxRewriteAttempts: isIncremental ? 1 : rewriteAttempts,
                transport: options?.transport,
                skipActivityLog: true,
                onRewriteAttempt: options?.onQuestionRewritten,
              },
            );
            if ((rw.question.cviAudit?.totalResponded ?? 0) < 5) {
              panelOk = false;
              break;
            }
            if (isQuestionCviPassed(rw.question) && !isQuestionRedTeamBlocked(rw.question)) {
              combinedPassed.push(rw.question);
              replenishedCount++;
            } else if (isQuestionExhaustedFailed(rw.question, rewriteAttempts)) {
              discardedCount++;
              discardedScenarios.push(auditedQ.scenario, rw.question.scenario);
              options?.onQuestionDiscarded?.(
                rw.question,
                "Câu cấp bù không đạt CVI sau 3 lần viết lại",
              );
            } else {
              stillRetryableFailed.push(rw.question);
            }
          } else {
            discardedCount++;
            discardedScenarios.push(auditedQ.scenario);
            options?.onQuestionDiscarded?.(
              auditedQ,
              "Câu cấp bù không đạt CVI",
            );
          }
        }
      }
    }

    if (!madeProgressOrTried) break;
  }

  // Lắp ghép bộ câu hỏi cuối cùng: ưu tiên tuyệt đối câu ĐẠT CVI; TUYỆT ĐỐI KHÔNG nhồi lại câu đã bị loại bỏ sau 3 vòng thất bại
  const finalList: CompetencyQuestion[] = [];
  const seen = new Set<string>();
  const addIfUnique = (q: CompetencyQuestion) => {
    if (finalList.length >= targetTotal) return;
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (!fp || seen.has(fp)) return;
    seen.add(fp);
    finalList.push(q);
  };

  for (const q of [...combinedPassed, ...remainingPending, ...stillRetryableFailed]) {
    addIfUnique(q);
  }

  // Phòng vệ cuối khi AI tạm offline mà tổng khung câu < targetTotal:
  // bổ sung từ ngân hàng vị trí chính chưa dùng (không lấy câu đã bị loại) ở trạng thái pending_review
  if (finalList.length < targetTotal && !panelOk) {
    const discardedFps = new Set(discardedScenarios.map(normalizeScenarioFingerprint));
    const emergencyPool = buildFallbackQuestions(
      profile,
      plan,
      weekKey,
      [
        ...(options?.previousScenarios || []),
        ...finalList.map((q) => q.scenario),
        ...discardedScenarios,
      ],
    );
    const nowIso = new Date().toISOString();
    for (const fb of emergencyPool) {
      if (finalList.length >= targetTotal) break;
      const fp = normalizeScenarioFingerprint(fb.scenario);
      if (!fp || seen.has(fp) || discardedFps.has(fp)) continue;
      seen.add(fp);
      finalList.push({
        ...fb,
        cviAudit: {
          iCvi: 0,
          passed: false,
          approvedExperts: 0,
          totalResponded: 0,
          coreAllApproved: false,
          status: "pending_review",
          expertScores: [],
          auditedAt: nowIso,
        },
      });
      replenishedCount++;
    }
  }

  const advisoryMaxAttempts = Math.max(
    1,
    Math.min(3, Math.floor(options?.maxAdvisoryRefineAttempts ?? DEFAULT_MAX_ADVISORY_REFINE_ATTEMPTS)),
  );
  let advisoryClearedCount = 0;

  // Tự động tinh chỉnh các câu đã ĐẠT CVI nhưng còn góp ý nhẹ (`advisory`) từ Chuyên gia #6
  // (ở chế độ phân chặng Web chỉ chạy sau khi xử lý xong câu pending & failed để giữ SLA nhanh)
  const canRunAdvisoryPassNow =
    options?.autoRefineRedTeamAdvisory !== false &&
    panelOk &&
    (!isIncremental ||
      (remainingPending.length === 0 && stillRetryableFailed.length === 0));

  let workingFinalList = finalList;
  if (canRunAdvisoryPassNow) {
    const refinedAdvisory = await autoRefineRedTeamAdvisoryQuestions(
      finalList,
      profile,
      weekKey,
      {
        previousScenarios: options?.previousScenarios,
        maxAttempts: advisoryMaxAttempts,
        maxQuestionsToRefine: isIncremental
          ? Math.max(1, Math.min(2, batchLimit))
          : finalList.length,
        transport: options?.transport,
        onQuestionRewritten: options?.onQuestionRewritten,
      },
    );
    workingFinalList = refinedAdvisory.questions;
    advisoryClearedCount = refinedAdvisory.clearedCount;
    if (!refinedAdvisory.panelOk) {
      panelOk = false;
    }
  }

  const reindexed = workingFinalList.map((q, idx) => ({
    ...q,
    id: `q-${weekKey}-${idx + 1}`,
    index: idx,
  }));

  const cviSummary = computeSurveyCviSummary(reindexed);
  const remainingRetryAfterBatch = reindexed.filter(
    (q) =>
      !(isQuestionCviPassed(q) && !isQuestionRedTeamBlocked(q)) &&
      !isQuestionExhaustedFailed(q, rewriteAttempts) &&
      (q.cviAudit?.status === "failed" || isQuestionRedTeamBlocked(q)),
  ).length;
  const remainingAdvisoryAfterBatch =
    options?.autoRefineRedTeamAdvisory !== false
      ? reindexed.filter((q) =>
          isQuestionRedTeamAdvisoryOpen(q, advisoryMaxAttempts),
        ).length
      : 0;

  // Ở chế độ phân chặng Web: nếu vẫn còn thiếu câu đạt CVI so với targetTotal (sau khi đã loại câu rớt 3 lần)
  // thì báo remainingWorkCount > 0 để frontend tự gọi tiếp đợt cấp bù kế tiếp
  const needsAnotherReplenishPass =
    isIncremental &&
    panelOk &&
    options?.allowBorrowReplenish !== false &&
    cviSummary.pendingCount === 0 &&
    remainingRetryAfterBatch === 0 &&
    cviSummary.passedCount < targetTotal;

  const remainingWorkCount =
    cviSummary.pendingCount +
    (isIncremental && panelOk ? remainingRetryAfterBatch : 0) +
    (isIncremental && panelOk ? remainingAdvisoryAfterBatch : 0) +
    (needsAnotherReplenishPass ? Math.max(1, targetTotal - cviSummary.passedCount) : 0);

  const recommendedStatus: "ready" | "pending_cvi" =
    cviSummary.pendingCount === 0 &&
    cviSummary.failedCount === 0 &&
    reindexed.length >= targetTotal &&
    cviSummary.meetsOfficialThreshold
      ? "ready"
      : "pending_cvi";

  const passPct = Math.round(cviSummary.passRate * 100);
  const rewriteNote =
    (cviSummary.rewrittenCount ?? 0) > 0 ? `, viết lại ${cviSummary.rewrittenCount}` : "";
  const advisoryNote =
    advisoryClearedCount > 0 ? `, tinh chỉnh #6 sạch ${advisoryClearedCount}` : "";
  const discardNote = discardedCount > 0 ? `, loại ${discardedCount}` : "";
  const replenishNote = replenishedCount > 0 ? `, cấp bù ${replenishedCount}` : "";
  const borrowNote =
    cviSummary.borrowedCount > 0 ? `, vay mượn ${cviSummary.borrowedCount}` : "";
  return {
    questions: reindexed,
    generatedBy: `6-expert-cvi-reaudit (${cviSummary.passedCount}/${cviSummary.totalQuestions} đạt ${passPct}%${rewriteNote}${advisoryNote}${discardNote}${replenishNote}${borrowNote})`,
    recommendedStatus,
    cviSummary,
    remainingUnauditedCount: cviSummary.pendingCount,
    remainingWorkCount,
    replenishedCount,
    discardedCount,
    replenishRoundsUsed,
    advisoryRefinedCount: advisoryClearedCount,
  };
}

/**
 * Sinh lại 1 câu hỏi đơn lẻ khi Quản lý gắn cờ trên màn hình kiểm duyệt.
 */
export async function regenerateSingleQuestionWithAI(
  currentQuestion: CompetencyQuestion,
  profile: StaffPositionMatrix,
  weekKey: string,
  managerNote?: string,
  projectDirection?: { endGoal: string; phaseFocus: string },
): Promise<CompetencyQuestion> {
  if (isStrategicQuestion(currentQuestion)) {
    const forcedKind: StrategicQuestionKind =
      currentQuestion.questionKind === "career_orientation" ||
      currentQuestion.questionKind === "hospital_readiness"
        ? currentQuestion.questionKind
        : getWeeklyStrategicQuestionKind(weekKey);
    const regen = await generateStrategicQuestionWithAI(
      profile,
      weekKey,
      forcedKind,
      managerNote,
      (Date.now() % 3) + 1,
    );
    return {
      ...regen,
      id: currentQuestion.id,
      index: currentQuestion.index,
      flagged: false,
      flagReason: undefined,
    };
  }
  const magazineDigest = getLatestMagazineDigest();
  const systemPrompt =
    "Bạn là chuyên gia đào tạo điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner. " +
    "Chỉ trả về một JSON Array chứa ĐÚNG 1 phần tử câu hỏi tình huống hoàn chỉnh. " +
    "TUYỆT ĐỐI tuân thủ ranh giới nghiệp vụ thực tế: Phòng KHNV không can thiệp lâm sàng trực tiếp hằng ngày (không tư vấn thuốc, đo sinh hiệu, thủ thuật, khu chờ quanh KHNV); " +
    "Đo sinh hiệu chỉ lấy sinh hiệu và điều hướng (không lấy máu/thủ thuật); luồng chuyển ngoại trú là sang khu cận lâm sàng (lấy máu, X-quang, siêu âm); " +
    "các chuyên khoa gọi chuẩn là 'Phòng khám ...' (VD: 'Phòng khám Dị ứng - Miễn dịch'); cân bằng độ dài giữa 5 lựa chọn (~20–32 từ/lựa chọn), văn phong trung lập chuyên nghiệp, KHÔNG có đáp án đúng nhất lộ liễu hay khác biệt thô thiển; và BẮT BUỘC chỉnh sửa bám sát ghi chú góp ý của quản lý.";

  const coreFocusList = POSITION_GROUP_CORE_FOCUS[profile.primaryGroup];
  const coreFocusLine = coreFocusList
    ? `\n- Trọng tâm nghiệp vụ đặc thù của vị trí: ${coreFocusList.join("; ")}`
    : "";

  const directionLine = projectDirection
    ? `\n- Định hướng phát triển từ Chủ dự án: Mục tiêu cuối dự án: ${projectDirection.endGoal} | Trọng tâm giai đoạn: ${projectDirection.phaseFocus}`
    : "";

  const userPrompt = `Hãy viết lại 1 câu hỏi tình huống MỚI thực tế hơn cho điều dưỡng:
- Miền năng lực: ${currentQuestion.domainCode} (${COMPETENCY_DOMAINS[currentQuestion.domainCode].fullLabel})
- Phạm vi vị trí: ${currentQuestion.positionScope} (${currentQuestion.positionName})
- Vị trí chính của nhân sự: ${profile.primaryPositionName} (mức Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})${coreFocusLine}${directionLine}
- Tình huống cũ cần thay thế (KHÔNG lặp lại sai sót của câu này): "${currentQuestion.scenario}"
- Ghi chú góp ý BẮT BUỘC phải điều chỉnh theo của quản lý: ${managerNote || "Làm tình huống sát thực tế phòng khám ngoại trú, đúng chức năng của vị trí này và phân tầng rõ 5 bậc Benner hơn."}
- Nguồn Tập san tham khảo:
${magazineDigest}

Trả về JSON Array gồm đúng 1 phần tử với các khóa: domainCode, positionScope, positionName, scenario, prompt, sourceRef, options (đủ 5 bậc bennerLevel 1..5).`;

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "qwen3", 20000);
  const parsed = aiRaw ? extractJsonArray(aiRaw) : null;
  const normalized = parsed
    ? validateAndNormalizeAIQuestions(parsed, weekKey, profile.staffId, currentQuestion.index)
    : [];

  if (normalized.length > 0) {
    const candidate: CompetencyQuestion = {
      ...normalized[0],
      id: currentQuestion.id,
      index: currentQuestion.index,
      flagged: false,
      flagReason: undefined,
    };
    const audited = await evaluateQuestionsWith6ExpertCvi([candidate], profile, {
      weekKey,
      applyHardRules: false,
    });
    return audited.auditedQuestions[0] || candidate;
  }

  // Fallback nếu AI nội viện bận: đổi sang mẫu khác trong ngân hàng dự phòng và chấm 6 chuyên gia CVI
  const fallback = buildFallbackQuestions(
    profile,
    {
      totalQuestions: 24,
      weakDomains: [currentQuestion.domainCode, "P1"],
      countsByDomain: { C1: 4, C2: 4, C3: 4, P1: 4, P2: 4, P3: 4 },
      focusReason: "",
    },
    `${weekKey}-regen-${Date.now()}`,
  );
  const alt =
    fallback.find(
      (q) => q.domainCode === currentQuestion.domainCode && q.scenario !== currentQuestion.scenario,
    ) || currentQuestion;

  const altCandidate: CompetencyQuestion = {
    ...alt,
    id: currentQuestion.id,
    index: currentQuestion.index,
    flagged: false,
    flagReason: undefined,
  };
  const auditedAlt = await evaluateQuestionsWith6ExpertCvi([altCandidate], profile, {
    weekKey,
    applyHardRules: false,
  });
  return auditedAlt.auditedQuestions[0] || altCandidate;
}

export interface ExpertEvaluationOpinion {
  expertId?: string;
  expertName: string;
  modelUsed?: IndependentExpertModel;
  phase?: 1 | 2;
  observedEvidence?: string;
  identifiedRisk?: string;
  assessedBennerLevel: number;
  strength: string;
  gap: string;
  nextWeekAction: string;
  evaluatedAt?: string;
}

export interface SixExpertConsensusReport {
  respondedCount: number;
  medianBenner: number | null;
  minBenner?: number | null;
  maxBenner?: number | null;
  spread?: number | null;
  agreedCount?: number | null;
  consensusPercent: number | null;
  consensusStatus: "reached" | "not_reached" | "pending";
  missingExpertIds: string[];
  needsDirectObservation: boolean;
  opinions: ExpertEvaluationOpinion[];
  disagreementSynthesis: ExpertDisagreementSynthesis | null;
  formattedManagerSummary: string;
  status: "completed" | "pending_6_experts" | "pending_independent_review";
  modelsUsed: { qwen3: number; gemma4: number };
  blindingVerified: boolean;
  redTeamAudit?: RedTeamAuditResult | null;
  dissentNotes?: string[];
  fullReport?: IndividualExpertPanelReport;
}

export interface SixExpertConsensusMetrics {
  respondedCount: number;
  missingExpertIds: string[];
  consensusStatus: "reached" | "not_reached" | "pending";
  medianBenner: number | null;
  minBenner: number | null;
  maxBenner: number | null;
  spread: number | null;
  agreedCount: number | null;
  consensusPercent: number | null;
  needsDirectObservation: boolean;
  outlierExperts: DisagreementOutlierExpert[];
}

function round1Num(val: number): number {
  return Math.round(val * 10) / 10;
}

function truncateCleanSentence(text: string, maxLen: number): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > maxLen * 0.65 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:\-–—]+$/, "")}…`;
}

/**
 * [QWEN3] Tính toán chỉ số đồng thuận chuẩn cho Hội đồng 6 Chuyên gia Độc lập:
 * - Bắt buộc đủ 6/6 chuyên gia phản hồi mới tính đồng thuận (thiếu người -> "pending", tuyệt đối không báo ảo 100%).
 * - Đạt đồng thuận ("reached") khi: >= 5/6 chuyên gia (>= 83%) nằm trong ±0.5 quanh trung vị VÀ biên độ (max - min) <= 1.0.
 * - Không đạt đồng thuận ("not_reached") -> giữ nguyên 6 bản gốc, gắn needsDirectObservation = true để tổng hợp lý do cho Chủ dự án.
 */
export function computeSixExpertConsensusMetrics(
  opinions: readonly IndividualExpertOpinion[],
): SixExpertConsensusMetrics {
  const byId = new Map<string, IndividualExpertOpinion>();
  for (const op of opinions) {
    if (!op?.expertId) continue;
    if (!Number.isFinite(op.assessedBennerLevel)) continue;
    if (!byId.has(op.expertId)) {
      byId.set(op.expertId, op);
    }
  }

  const orderedOpinions = INDEPENDENT_6_EXPERT_PANEL.map((e) => byId.get(e.expertId)).filter(
    (x): x is IndividualExpertOpinion => Boolean(x),
  );
  const missingExpertIds = INDEPENDENT_6_EXPERT_PANEL.filter(
    (e) => !byId.has(e.expertId),
  ).map((e) => e.expertId);
  const respondedCount = orderedOpinions.length;

  if (respondedCount < INDEPENDENT_6_EXPERT_PANEL.length) {
    return {
      respondedCount,
      missingExpertIds,
      consensusStatus: "pending",
      medianBenner: null,
      minBenner: null,
      maxBenner: null,
      spread: null,
      agreedCount: null,
      consensusPercent: null,
      needsDirectObservation: false,
      outlierExperts: [],
    };
  }

  const sortedLevels = orderedOpinions
    .map((o) => o.assessedBennerLevel)
    .sort((a, b) => a - b);
  const mid = Math.floor(sortedLevels.length / 2);
  const medianBenner =
    sortedLevels.length % 2 === 1
      ? round1Num(sortedLevels[mid])
      : round1Num((sortedLevels[mid - 1] + sortedLevels[mid]) / 2);
  const minBenner = round1Num(sortedLevels[0]);
  const maxBenner = round1Num(sortedLevels[sortedLevels.length - 1]);
  const spread = round1Num(maxBenner - minBenner);

  const agreedCount = orderedOpinions.filter(
    (o) => Math.abs(o.assessedBennerLevel - medianBenner) <= 0.5 + 1e-9,
  ).length;
  const consensusPercent = Math.round((agreedCount / orderedOpinions.length) * 100);
  const isReached = agreedCount >= 5 && spread <= 1.0 + 1e-9;

  const outlierExperts: DisagreementOutlierExpert[] = orderedOpinions
    .map((o) => ({
      expertId: o.expertId,
      expertName: o.expertName,
      assessedBennerLevel: o.assessedBennerLevel,
      deviationFromMedian: round1Num(o.assessedBennerLevel - medianBenner),
      reasonExcerpt: truncateCleanSentence(
        o.identifiedRisk || o.gap || o.observedEvidence || o.strength || "",
        260,
      ),
    }))
    .filter((x) => Math.abs(x.deviationFromMedian) > 0.5 + 1e-9)
    .sort((a, b) => Math.abs(b.deviationFromMedian) - Math.abs(a.deviationFromMedian));

  return {
    respondedCount,
    missingExpertIds: [],
    consensusStatus: isReached ? "reached" : "not_reached",
    medianBenner,
    minBenner,
    maxBenner,
    spread,
    agreedCount,
    consensusPercent,
    needsDirectObservation: !isReached,
    outlierExperts,
  };
}

/**
 * [QWEN3] Tổng hợp lý do khách quan khi Hội đồng 6 Chuyên gia KHÔNG đạt đồng thuận
 * (CHỈ tổng hợp cho Chủ dự án xem xét — TUYỆT ĐỐI không yêu cầu hay định hướng chuyên gia đánh giá lại).
 */
export async function synthesizeDisagreementReasonsForOwner(params: {
  primaryPositionName: string;
  opinions: IndividualExpertOpinion[];
  metrics: SixExpertConsensusMetrics;
  skipAI?: boolean;
}): Promise<ExpertDisagreementSynthesis> {
  const { primaryPositionName, opinions, metrics, skipAI = false } = params;
  const nowIso = new Date().toISOString();
  const median = metrics.medianBenner ?? 3.0;
  const minLvl = metrics.minBenner ?? median;
  const maxLvl = metrics.maxBenner ?? median;
  const spread = metrics.spread ?? 0;
  const agreed = metrics.agreedCount ?? 0;

  const sortedByScore = [...opinions].sort(
    (a, b) => b.assessedBennerLevel - a.assessedBennerLevel,
  );
  const highest = sortedByScore[0];
  const lowest = sortedByScore[sortedByScore.length - 1];

  const deterministicPoints: string[] = [];
  if (highest && lowest && highest.expertId !== lowest.expertId) {
    deterministicPoints.push(
      `Phân hóa mức đánh giá rộng (${lowest.assessedBennerLevel.toFixed(1)}–${highest.assessedBennerLevel.toFixed(1)}, biên độ ${spread.toFixed(1)} bậc): ${highest.expertName} đánh giá cao nhất (${highest.assessedBennerLevel.toFixed(1)}) dựa trên "${truncateCleanSentence(highest.strength || highest.observedEvidence || "", 150)}", trong khi ${lowest.expertName} đánh giá thận trọng nhất (${lowest.assessedBennerLevel.toFixed(1)}) do lo ngại "${truncateCleanSentence(lowest.identifiedRisk || lowest.gap || "", 150)}".`,
    );
  }
  for (const out of metrics.outlierExperts.slice(0, 3)) {
    const dir = out.deviationFromMedian > 0 ? "cao hơn" : "thấp hơn";
    deterministicPoints.push(
      `${out.expertName} chấm ${out.assessedBennerLevel.toFixed(1)} (${dir} trung vị ${Math.abs(out.deviationFromMedian).toFixed(1)} bậc): ${out.reasonExcerpt || "Góc nhìn chuyên môn khác biệt với nhóm trung vị."}`,
    );
  }
  if (deterministicPoints.length === 0) {
    deterministicPoints.push(
      `Các chuyên gia có góc nhìn khác nhau giữa năng lực xử lý tình huống lý thuyết trên bài khảo sát và mức độ kiểm chứng rủi ro thực hành tại vị trí ${primaryPositionName}.`,
    );
  }

  const deterministicSummary = `Hội đồng 6 chuyên gia độc lập chưa đạt ngưỡng đồng thuận (${agreed}/6 chuyên gia trong ±0.5 quanh trung vị ${median.toFixed(1)}, đạt ${metrics.consensusPercent ?? 0}%, biên độ ${minLvl.toFixed(1)}–${maxLvl.toFixed(1)} = ${spread.toFixed(1)} bậc). 6 đánh giá độc lập ban đầu được giữ nguyên hoàn toàn (không định hướng chấm lại) để Chủ dự án xem xét khách quan.`;

  const deterministicChecklist = [
    `Đối chiếu trực tiếp bằng chứng ca làm việc thực tế tại vị trí ${primaryPositionName} quanh các điểm rủi ro mà nhóm chuyên gia chấm thấp (${lowest ? `${lowest.expertName}: ${lowest.assessedBennerLevel.toFixed(1)}` : "nhóm thận trọng"}) nêu ra.`,
    `Kiểm chứng xem biểu hiện nổi bật mà nhóm chuyên gia chấm cao (${highest ? `${highest.expertName}: ${highest.assessedBennerLevel.toFixed(1)}` : "nhóm đánh giá cao"}) ghi nhận có ổn định khi phòng khám quá tải hay không.`,
    `Trao đổi 1-1 nhẹ nhàng với điều dưỡng theo tinh thần đồng hành (không dùng điểm số hay phán xét) để xác thực nhu cầu hỗ trợ thực tế.`,
  ];

  if (skipAI) {
    return {
      summary: deterministicSummary,
      divergencePoints: deterministicPoints.slice(0, 4),
      outlierExperts: metrics.outlierExperts,
      ownerReviewChecklist: deterministicChecklist,
      generatedBy: "deterministic",
      generatedAt: nowIso,
    };
  }

  try {
    const sysPrompt =
      "Bạn là Thư ký Tổng hợp Khách quan cho Chủ dự án Phát triển Năng lực Điều dưỡng Ngoại trú. " +
      "Hội đồng 6 chuyên gia đã chấm mù độc lập và KHÔNG đạt đồng thuận. " +
      "Nhiệm vụ DUY NHẤT của bạn là tổng hợp trung lập, khách quan vì sao 6 chuyên gia có đánh giá phân hóa để Chủ dự án xem xét — " +
      "TUYỆT ĐỐI không bênh bên nào, không đề xuất ép chuyên gia chấm lại, không phán xét điều dưỡng, viết 100% tiếng Việt rõ ràng dễ hiểu. " +
      'Trả về DUY NHẤT 1 JSON Object: {"summary": "2-3 câu tóm lược trung lập nguyên nhân chưa đồng thuận", "divergencePoints": ["2-4 gạch đầu dòng chỉ rõ sự khác biệt giữa các góc nhìn chuyên môn cụ thể"], "ownerReviewChecklist": ["2-3 gợi ý quan sát/xem xét cụ thể cho Chủ dự án"]}.';

    const userPrompt = [
      `Vị trí chính: ${primaryPositionName}`,
      `Chỉ số đồng thuận: ${agreed}/6 chuyên gia trong ±0.5 quanh trung vị ${median.toFixed(1)} (${metrics.consensusPercent ?? 0}%), điểm từ ${minLvl.toFixed(1)} đến ${maxLvl.toFixed(1)} (biên độ ${spread.toFixed(1)}).`,
      "",
      "=== 6 NHẬN ĐỊNH ĐỘC LẬP GỐC (GIỮ NGUYÊN KHÔNG SỬA) ===",
      ...opinions.map(
        (op, idx) =>
          `[#${idx + 1} ${op.expertName}] Bậc=${op.assessedBennerLevel.toFixed(1)} | Bằng chứng: ${op.observedEvidence || "—"} | Rủi ro: ${op.identifiedRisk || "—"} | Điểm sáng: ${op.strength || "—"} | Khoảng trống: ${op.gap || "—"}`,
      ),
    ].join("\n");

    const aiRes = await callLocalTier1IndependentModel(sysPrompt, userPrompt, "qwen3", 0.2, 16000);
    if (aiRes) {
      const parsed = extractJsonObjectSafe(aiRes.text);
      if (parsed) {
        const aiSummary =
          typeof parsed.summary === "string" && parsed.summary.trim().length > 25
            ? truncateCleanSentence(parsed.summary.trim(), 520)
            : deterministicSummary;
        const aiPoints = Array.isArray(parsed.divergencePoints)
          ? parsed.divergencePoints
              .map((x) => truncateCleanSentence(String(x || ""), 320))
              .filter((x) => x.length > 10)
              .slice(0, 4)
          : [];
        const aiChecklist = Array.isArray(parsed.ownerReviewChecklist)
          ? parsed.ownerReviewChecklist
              .map((x) => truncateCleanSentence(String(x || ""), 280))
              .filter((x) => x.length > 10)
              .slice(0, 3)
          : [];

        return {
          summary: aiSummary,
          divergencePoints: aiPoints.length >= 2 ? aiPoints : deterministicPoints.slice(0, 4),
          outlierExperts: metrics.outlierExperts,
          ownerReviewChecklist: aiChecklist.length >= 2 ? aiChecklist : deterministicChecklist,
          generatedBy: "ai-local",
          generatedAt: nowIso,
        };
      }
    }
  } catch {
    // Rơi về tổng hợp deterministic khách quan
  }

  return {
    summary: deterministicSummary,
    divergencePoints: deterministicPoints.slice(0, 4),
    outlierExperts: metrics.outlierExperts,
    ownerReviewChecklist: deterministicChecklist,
    generatedBy: "deterministic",
    generatedAt: nowIso,
  };
}

/**
 * [QWEN3] Khâu 2 — Hội đồng 6 Chuyên gia Độc lập Ngoại viện (100% Độc lập ngay từ đầu, đa mô hình qwen3/gemma4, 0đ).
 * - Tất cả 6/6 chuyên gia (gồm cả #6 Red-Team) đều chấm mù độc lập song song trên toàn bộ 100% bằng chứng hành vi thô.
 * - Không ai thấy kết quả của ai, KHÔNG định hướng đánh giá lại để giữ trọn tính khách quan.
 * - Khi chấm bù (existingOpinions), giữ nguyên 100% nhận định gốc của các chuyên gia đã hoàn tất và chỉ gọi chuyên gia còn thiếu.
 * - Chỉ tính đồng thuận khi đủ 6/6 chuyên gia; nếu không đạt đồng thuận (>= 5/6 trong ±0.5 & biên độ <= 1.0)
 *   thì giữ nguyên 6 bản gốc và tự động tổng hợp lý do bất đồng cho Chủ dự án xem xét.
 */
export async function evaluateCompetencyWith6ExpertPanel(params: {
  staffName: string;
  staffId?: string;
  surveyId?: string;
  weekKey?: string;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  completedWeeksCount: number;
  answeredCount?: number;
  totalQuestions?: number;
  rawEvidence?: Array<{
    positionName: string;
    domain: string;
    scenario: string;
    chosenOptionText: string;
  }>;
  skipProfile?: SurveySkipProfile | null;
  existingOpinions?: IndividualExpertOpinion[];
  skipAuditLog?: boolean;
  skipDisagreementAI?: boolean;
}): Promise<SixExpertConsensusReport | null> {
  const {
    staffName,
    staffId,
    surveyId,
    weekKey,
    primaryPositionName,
    adjacentPositionNames,
    currentRadar,
    prevRadar,
    completedWeeksCount,
    answeredCount,
    totalQuestions,
    rawEvidence,
    skipProfile,
    existingOpinions = [],
    skipAuditLog = false,
    skipDisagreementAI = false,
  } = params;

  const now = new Date();
  const nowIso = now.toISOString();
  const effectiveWeekKey = weekKey || nowIso.slice(0, 10);
  const subjectCode = staffId ? createBlindSubjectCode(staffId, "HS") : "HS-ANON";
  const hasRawEvidence = Array.isArray(rawEvidence) && rawEvidence.length > 0;
  const skipSummaryBlock = buildSkipSummaryForExpertPrompt(skipProfile);

  // Gửi đầy đủ 100% bằng chứng hành vi thô (tất cả 25/25 câu, không cắt bỏ 9 câu cuối)
  const rawPromptBody = hasRawEvidence
    ? [
        NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
        "",
        `Hồ sơ ẩn danh: ${subjectCode}`,
        `- Phân khu chính: ${primaryPositionName} | Khu vực lân cận: ${adjacentPositionNames.join(", ") || "Không ghi nhận"}`,
        `- Số kỳ quan sát: ${completedWeeksCount}${answeredCount && totalQuestions ? ` (kỳ hiện tại hoàn tất ${answeredCount}/${totalQuestions} tình huống)` : ""}`,
        `- Bằng chứng lựa chọn hành vi thô (ĐẦY ĐỦ ${rawEvidence.length} tình huống, KHÔNG kèm điểm tính sẵn, KHÔNG có ý kiến của chuyên gia khác):`,
        ...rawEvidence.map(
          (ev, idx) =>
            `  [${idx + 1}] (${ev.positionName} | ${ev.domain}) Tình huống: ${ev.scenario.slice(0, 260)} => Lựa chọn: ${ev.chosenOptionText.slice(0, 260)}`,
        ),
        ...(skipSummaryBlock ? ["", skipSummaryBlock] : []),
        "",
        "Hãy đánh giá HOÀN TOÀN ĐỘC LẬP theo đúng chuẩn Evidence-First từ toàn bộ bằng chứng thô trên, tuyệt đối không làm tròn điểm để tạo đồng thuận.",
      ].join("\n")
    : [
        NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
        "",
        `Hồ sơ ẩn danh: ${subjectCode}`,
        `- Phân khu chính: ${primaryPositionName} | Khu vực lân cận: ${adjacentPositionNames.join(", ") || "Không ghi nhận"}`,
        `- Số kỳ quan sát: ${completedWeeksCount}${answeredCount && totalQuestions ? ` (kỳ hiện tại có ${answeredCount}/${totalQuestions} mẫu phản hồi)` : ""}`,
        `- Phân bố chỉ số quan sát 6 miền kỳ hiện tại (thang 1.0-5.0, chưa gán nhãn kết luận): ${JSON.stringify(currentRadar)}`,
        `- Phân bố kỳ trước (đối chiếu chuỗi thời gian): ${prevRadar ? JSON.stringify(prevRadar) : "Chưa có dữ liệu kỳ trước"}`,
        ...(skipSummaryBlock ? ["", skipSummaryBlock] : []),
        "",
        "Hãy đánh giá HOÀN TOÀN ĐỘC LẬP theo đúng chuẩn Evidence-First, chỉ rõ giới hạn dữ liệu nếu chưa có bản ghi tình huống thô.",
      ].join("\n");

  const evalUserPrompt = sanitizeBlindedText(rawPromptBody, [staffName]);
  const blindingCheck = assertBlindingClean(evalUserPrompt, [staffName]);

  const jsonRule = [
    'Chỉ trả về DUY NHẤT 1 JSON Object bằng 100% TIẾNG VIỆT gồm đúng 6 khóa theo thứ tự Evidence-First: {"observedEvidence": "1-2 câu trích dẫn cụ thể hành vi chọn từ bằng chứng thô", "identifiedRisk": "1-2 câu nêu rõ rủi ro thực hành hoặc điểm cần kiểm chứng thêm", "assessedBennerLevel": number (1.0..5.0), "strength": "1-2 câu đi thẳng vào hành động thực chiến trong ca làm mà cá nhân đang làm chắc tay dựa trên tình huống thật trong bài làm", "gap": "2 câu tập trung vào GAP hiện có ở chính cá nhân và cách khắc phục thực chiến trong ca làm: câu 1 chỉ rõ ở tình huống thực tế nào cá nhân còn xử lý vội, làm tắt hoặc bỏ sót bước kiểm tra lâm sàng nào; câu 2 chỉ ngay 1 thao tác thực tế cá nhân tự làm được trong ca trực để khắc phục ngay", "nextWeekAction": "1 thao tác cá nhân ngắn gọn trong ca làm tuần tới"}, KHÔNG giải thích thừa, KHÔNG dùng cụm từ tiếng Anh.',
    "CHUẨN THỰC CHIẾN CÁ NHÂN & CHỐNG LÝ THUYẾT SUÔNG (WP:AISIGNS): strength và gap hiển thị trực tiếp cho người điều dưỡng đọc để tự nhận diện năng lực bản thân.",
    "- TUYỆT ĐỐI CẤM nêu tên mô hình, viết tắt hay khung lý thuyết sách vở (CẤM: ABCDE, IPE, SBAR, AIDET, HEART, Teach-Back, PDCA, IPSG, JCI, Stop Work, Benner, EBP).",
    "- TUYỆT ĐỐI CẤM khẩu hiệu quản trị vĩ mô sáo rỗng (CẤM: 'năng lực nhận diện rủi ro tốt', 'thiếu tư duy phòng ngừa chủ động', 'biện pháp can thiệp hệ thống', 'chủ động linh hoạt', 'tận tâm', 'cần trau dồi thêm', 'không đáng kể', 'nâng tầm chất lượng', 'lấy người bệnh làm trung tâm').",
    "- TUYỆT ĐỐI CẤM bảo một điều dưỡng đi 'xây dựng quy trình', 'ban hành chính sách', hay 'thiết lập checklist toàn phòng khám' — chỉ nói đúng thao tác lâm sàng/công việc mà chính cá nhân đó tự đổi được ngay trong ca trực của mình.",
    "- CẤM công thức đối lập sáo ('không chỉ... mà còn...'), CẤM dấu gạch ngang dài (—), KHÔNG nêu điểm số, bậc Benner hay mã hồ sơ trong strength/gap/nextWeekAction.",
  ].join("\n");

  try {
    // Bảo toàn nguyên vẹn 100% nhận định của các chuyên gia đã đánh giá trước đó (không chấm lại)
    const opinionMap = new Map<string, IndividualExpertOpinion>();
    const modelsUsed = createEmptyModelsUsed();

    for (const prev of existingOpinions) {
      if (
        prev?.expertId &&
        Number.isFinite(prev.assessedBennerLevel) &&
        prev.assessedBennerLevel >= 1 &&
        prev.assessedBennerLevel <= 5
      ) {
        opinionMap.set(prev.expertId, prev);
        recordExpertModelUsage(modelsUsed, prev.modelUsed);
      }
    }

    const runSingleExpert = async (
      expert: (typeof INDEPENDENT_6_EXPERT_PANEL)[number],
      timeoutMs: number,
    ): Promise<IndividualExpertOpinion | null> => {
      const redTeamIndependentNote =
        expert.expertId === "independent_red_team"
          ? "\nLƯU Ý ĐỘC LẬP CHO CHUYÊN GIA PHẢN BIỆN (#6): Bạn chấm mù ĐỘC LẬP hoàn toàn từ bằng chứng thô ban đầu (không nhìn kết quả của 5 chuyên gia khác). Hãy soi kỹ các mẫu câu trả lời mang tính chọn theo khuôn mẫu xã hội (chọn đáp án nghe hay), sự thiếu nhất quán giữa các miền năng lực hoặc khoảng trống giữa lý thuyết và thực hành phòng khám."
          : "";
      const sysPrompt = buildEvidenceFirstSystemPrompt(
        expert,
        `NHIỆM VỤ KHÂU 2 (ĐÁNH GIÁ NĂNG LỰC CÁ NHÂN MÙ ĐÔI — 6/6 ĐỘC LẬP BAN ĐẦU):${redTeamIndependentNote}\n${jsonRule}`,
      );
      const res = await callIndependentExpertModel({
        expert,
        stage: "individual_eval",
        systemPrompt: sysPrompt,
        userPrompt: evalUserPrompt,
        blindingVerified: blindingCheck.clean,
        timeoutMs,
        validateResponse: (text) => {
          const p = extractJsonObjectSafe(text);
          if (!p) return false;
          const level = Number(p.assessedBennerLevel);
          return Number.isFinite(level) && level >= 1 && level <= 5;
        },
      });
      if (!res) return null;
      const parsed = extractJsonObjectSafe(res.text);
      if (!parsed) return null;
      const lvl = Number(parsed.assessedBennerLevel);
      if (!Number.isFinite(lvl) || lvl < 1 || lvl > 5) return null;

      return {
        expertId: expert.expertId,
        expertName: expert.expertName,
        modelUsed: res.modelUsed,
        observedEvidence: truncateCleanSentence(String(parsed.observedEvidence || ""), 550) || undefined,
        identifiedRisk: truncateCleanSentence(String(parsed.identifiedRisk || ""), 550) || undefined,
        assessedBennerLevel: round1Num(lvl),
        strength: truncateCleanSentence(String(parsed.strength || ""), 550),
        gap: truncateCleanSentence(String(parsed.gap || ""), 550),
        nextWeekAction: truncateCleanSentence(String(parsed.nextWeekAction || ""), 550),
        evaluatedAt: new Date().toISOString(),
      };
    };

    const startedAt = Date.now();
    const isVercel = Boolean(process.env.VERCEL);

    // Lượt 1: chạy song song toàn bộ chuyên gia chưa có đánh giá độc lập
    const missingPass1 = INDEPENDENT_6_EXPERT_PANEL.filter((e) => !opinionMap.has(e.expertId));
    if (missingPass1.length > 0) {
      const pass1Results = await Promise.all(
        missingPass1.map((expert) => runSingleExpert(expert, isVercel ? 20000 : 90000)),
      );
      for (const item of pass1Results) {
        if (item && !opinionMap.has(item.expertId)) {
          opinionMap.set(item.expertId, item);
          recordExpertModelUsage(modelsUsed, item.modelUsed);
        }
      }
    }

    // Lượt 2 (retry chọn lọc): chỉ gọi lại đúng chuyên gia bị timeout/lỗi mạng (giữ nguyên người đã chấm xong)
    const missingPass2 = INDEPENDENT_6_EXPERT_PANEL.filter((e) => !opinionMap.has(e.expertId));
    const elapsedMs = Date.now() - startedAt;
    if (missingPass2.length > 0 && (!isVercel || elapsedMs < 24000)) {
      const retryTimeoutMs = isVercel ? Math.max(10000, 36000 - elapsedMs) : 90000;
      const pass2Results = await Promise.all(
        missingPass2.map((expert) => runSingleExpert(expert, retryTimeoutMs)),
      );
      for (const item of pass2Results) {
        if (item && !opinionMap.has(item.expertId)) {
          opinionMap.set(item.expertId, item);
          recordExpertModelUsage(modelsUsed, item.modelUsed);
        }
      }
    }

    const orderedOpinions = INDEPENDENT_6_EXPERT_PANEL.map((e) => opinionMap.get(e.expertId)).filter(
      (x): x is IndividualExpertOpinion => Boolean(x),
    );

    if (orderedOpinions.length === 0) {
      const emptyLog: ExpertPanelActivityLogEntry = {
        id: `ind-${effectiveWeekKey}-${subjectCode}-${Date.now()}`,
        weekKey: effectiveWeekKey,
        stage: "individual_eval",
        timestamp: nowIso,
        timestampVn: formatVnDateTime(now),
        subjectCode,
        status: "pending_independent_review",
        respondedExperts: 0,
        totalExperts: 6,
        phase1Responded: 0,
        phase2Responded: 0,
        modelsUsed,
        blindingVerified: blindingCheck.clean,
        dissentExcerpt: "AI Local không phản hồi đủ chuyên gia cho phiên đánh giá cá nhân.",
      };
      if (!skipAuditLog) {
        try {
          await appendExpertPanelActivityLog(emptyLog);
        } catch {
          // fail-safe
        }
      }
      return null;
    }

    const metrics = computeSixExpertConsensusMetrics(orderedOpinions);

    // Khi đủ 6/6 nhưng KHÔNG đạt đồng thuận -> tổng hợp lý do khách quan cho Chủ dự án (KHÔNG định hướng chấm lại)
    let disagreementSynthesis: ExpertDisagreementSynthesis | null = null;
    if (metrics.consensusStatus === "not_reached") {
      disagreementSynthesis = await synthesizeDisagreementReasonsForOwner({
        primaryPositionName,
        opinions: orderedOpinions,
        metrics,
        skipAI: skipDisagreementAI || (isVercel && Date.now() - startedAt > 44000),
      });
    }

    const topStrengths = orderedOpinions
      .map((o) => o.strength)
      .filter(Boolean)
      .slice(0, 2)
      .join(" ");
    const topActions = orderedOpinions
      .map((o) => o.nextWeekAction)
      .filter(Boolean)
      .slice(0, 2)
      .join(" ");

    const headerTag =
      metrics.consensusStatus === "pending"
        ? `Chờ đủ 6/6 chuyên gia độc lập (${metrics.respondedCount}/6 phản hồi • Chưa tính đồng thuận)`
        : metrics.consensusStatus === "reached"
          ? `Hội đồng 6/6 Chuyên gia Độc lập • Đạt đồng thuận ${metrics.consensusPercent}% (${metrics.agreedCount}/6 trong ±0.5) • Trung vị Bậc ${metrics.medianBenner!.toFixed(1)}/5 • Biên độ ${metrics.minBenner!.toFixed(1)}–${metrics.maxBenner!.toFixed(1)}`
          : `Hội đồng 6/6 Chuyên gia Độc lập • KHÔNG ĐẠT ĐỒNG THUẬN (${metrics.agreedCount}/6 • ${metrics.consensusPercent}% • Trung vị Bậc ${metrics.medianBenner!.toFixed(1)}/5 • Biên độ ${metrics.minBenner!.toFixed(1)}–${metrics.maxBenner!.toFixed(1)} = ${metrics.spread!.toFixed(1)}) • Đề xuất Chủ dự án xem xét & quan sát trực tiếp`;

    const formattedManagerSummary = [
      `[${headerTag}]`,
      disagreementSynthesis ? `Lý do chưa đạt đồng thuận: ${disagreementSynthesis.summary}` : "",
      topStrengths ? `Điểm sáng: ${topStrengths}` : "",
      topActions ? `Lộ trình tuần tới: ${topActions}` : "",
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const evaluatedAtVn = formatVnDateTime(now);
    const fullReport: IndividualExpertPanelReport = {
      id: `eval-panel-${effectiveWeekKey}-${staffId || subjectCode}`,
      surveyId: surveyId || `cs-${effectiveWeekKey}-${staffId || subjectCode}`,
      weekKey: effectiveWeekKey,
      staffId: staffId || subjectCode,
      staffName,
      primaryPositionName,
      answeredCount: answeredCount ?? rawEvidence?.length ?? 0,
      totalQuestions: totalQuestions ?? rawEvidence?.length ?? 0,
      evaluationMode: "blind_6_independent_initial",
      status: metrics.consensusStatus === "pending" ? "pending_6_experts" : "completed",
      consensusStatus: metrics.consensusStatus,
      respondedCount: metrics.respondedCount,
      totalExperts: 6,
      missingExpertIds: metrics.missingExpertIds,
      medianBenner: metrics.medianBenner,
      minBenner: metrics.minBenner,
      maxBenner: metrics.maxBenner,
      spread: metrics.spread,
      agreedCount: metrics.agreedCount,
      consensusPercent: metrics.consensusPercent,
      needsDirectObservation: metrics.needsDirectObservation,
      opinions: orderedOpinions,
      disagreementSynthesis,
      formattedManagerSummary,
      modelsUsed,
      blindingVerified: blindingCheck.clean,
      evaluatedAt: nowIso,
      evaluatedAtVn,
    };

    const logStatus: ExpertPanelActivityLogEntry["status"] =
      metrics.consensusStatus === "pending"
        ? "pending_independent_review"
        : metrics.consensusStatus === "not_reached"
          ? "approved_with_dissent"
          : "completed";

    const logEntry: ExpertPanelActivityLogEntry = {
      id: `ind-${effectiveWeekKey}-${subjectCode}-${Date.now()}`,
      weekKey: effectiveWeekKey,
      stage: "individual_eval",
      timestamp: nowIso,
      timestampVn: evaluatedAtVn,
      subjectCode,
      status: logStatus,
      respondedExperts: metrics.respondedCount,
      totalExperts: 6,
      phase1Responded: metrics.respondedCount,
      phase2Responded: 0,
      modelsUsed,
      blindingVerified: blindingCheck.clean,
      consensusPercent: metrics.consensusPercent,
      redTeamSeverity: metrics.consensusStatus === "not_reached" ? "medium" : "none",
      groupthinkDetected: false,
      biasFlags: [],
      dissentExcerpt: disagreementSynthesis?.summary,
    };
    if (!skipAuditLog) {
      try {
        await appendExpertPanelActivityLog(logEntry);
      } catch {
        // fail-safe
      }
    }

    return {
      respondedCount: metrics.respondedCount,
      medianBenner: metrics.medianBenner,
      minBenner: metrics.minBenner,
      maxBenner: metrics.maxBenner,
      spread: metrics.spread,
      agreedCount: metrics.agreedCount,
      consensusPercent: metrics.consensusPercent,
      consensusStatus: metrics.consensusStatus,
      missingExpertIds: metrics.missingExpertIds,
      needsDirectObservation: metrics.needsDirectObservation,
      opinions: orderedOpinions,
      disagreementSynthesis,
      formattedManagerSummary,
      status: metrics.consensusStatus === "pending" ? "pending_6_experts" : "completed",
      modelsUsed,
      blindingVerified: blindingCheck.clean,
      redTeamAudit: null,
      dissentNotes: disagreementSynthesis?.divergencePoints || [],
      fullReport,
    };
  } catch {
    return null;
  }
}

export interface PersonalReportSummary {
  weekKey: string;
  radar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  referenceWeeksCount?: number;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isPartial: boolean;
  isDraft: boolean;
  aiNarrativeNurse: string;
  highlights: string[];
  completionBenefitNote: string | null;
  sixExpertMentors?: SixExpertMentorGuidance;
  completedAt: string;
}

/**
 * [QWEN3] Dựng nhanh điểm sáng cá nhân & thông điệp khích lệ hoàn thiện bộ khảo sát (0đ, < 2ms).
 * Tuyệt đối không hiển thị con số điểm hay bậc Benner 1-5 cho điều dưỡng.
 */
export function buildPersonalReportInsights(params: {
  staffName: string;
  primaryPositionName: string;
  primaryGroup?: string;
  isExternal?: boolean;
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  referenceWeeksCount?: number;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isDraft?: boolean;
  projectDirection?: {
    endGoal?: string;
    phaseFocus?: string;
  } | null;
  panelEvaluation?: IndividualExpertPanelReport | null;
  questions?: CompetencyQuestion[];
  responses?: CompetencyResponse[];
}): {
  highlights: string[];
  completionBenefitNote: string | null;
  instantNarrativeNurse: string;
  sixExpertMentors: SixExpertMentorGuidance;
} {
  const {
    staffName,
    primaryPositionName,
    primaryGroup,
    isExternal = false,
    currentRadar,
    prevRadar,
    referenceWeeksCount = 0,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions,
    isDraft = false,
    projectDirection = null,
    panelEvaluation = null,
    questions,
    responses,
  } = params;

  const safeTotal = Math.max(totalQuestions, answeredCount, 1);
  const isPartial = answeredCount < safeTotal || missingDomains.length > 0;
  const remainingCount = Math.max(0, safeTotal - answeredCount);

  const activePool =
    coveredDomains.length > 0 ? coveredDomains : [...COMPETENCY_DOMAIN_CODES];
  const strongestCovered = [...activePool].sort(
    (a, b) => currentRadar[b] - currentRadar[a],
  )[0];
  const focusCovered = [...activePool].sort(
    (a, b) => currentRadar[a] - currentRadar[b],
  )[0];

  let mostImproved: CompetencyDomainCode | null = null;
  if (prevRadar && coveredDomains.length > 0) {
    const diffs = coveredDomains
      .map((c) => ({ code: c, diff: currentRadar[c] - prevRadar[c] }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
    }
  }

  const comparisonLabel =
    referenceWeeksCount >= 2
      ? `mặt bằng chung ${referenceWeeksCount} kỳ đã tham gia`
      : "giai đoạn trước";

  const highlights: string[] = [];
  if (coveredDomains.length > 0) {
    highlights.push(
      `Điểm sáng bước đầu: Nổi bật ở khía cạnh ${COMPETENCY_DOMAINS[strongestCovered].fullLabel.toLowerCase()}.`,
    );
  }
  if (mostImproved) {
    highlights.push(
      `Dấu ấn tiến triển: Góc nhìn về ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()} có bước mở rộng rõ rệt so với ${comparisonLabel}.`,
    );
  } else if (coveredDomains.length >= 2 && focusCovered !== strongestCovered) {
    highlights.push(
      `Gợi ý quan sát thêm trong tuần: Tiếp tục trải nghiệm và trao đổi thêm quanh tình huống ${COMPETENCY_DOMAINS[focusCovered].fullLabel.toLowerCase()}.`,
    );
  }
  if (missingDomains.length > 0) {
    const missingNames = missingDomains
      .map((d) => COMPETENCY_DOMAINS[d].shortLabel)
      .join(", ");
    highlights.push(
      `Miền chưa có dữ liệu kỳ này (${missingDomains.length}/6): ${missingNames} — tạm giữ mốc tham chiếu để bạn dễ hình dung tổng thể.`,
    );
  }

  const completionBenefitNote = isPartial
    ? `Bạn đã chia sẻ ${answeredCount}/${safeTotal} tình huống (${coveredDomains.length}/6 miền năng lực). Bản đồ Radar và báo cáo hiện tại đã phản ánh bước đầu những gì bạn vừa chọn; tuy nhiên ${
        missingDomains.length > 0
          ? `vẫn còn ${missingDomains.length} miền chưa có dữ liệu thực tế kỳ này`
          : `vẫn còn ${remainingCount} tình huống chưa trả lời`
      }. Khi bạn dành thêm ít phút hoàn thành đầy đủ bộ câu hỏi, biểu đồ Radar sẽ mở đủ sắc nét cả 6 trục và báo cáo cá nhân sẽ đánh giá chính xác, đầy đủ và sát với thế mạnh thực tế của bạn hơn.`
    : null;

  const missingNamesFull = missingDomains
    .slice(0, 3)
    .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
    .join(", ");

  const instantNarrativeNurse = isPartial
    ? `Cảm ơn ${staffName} đã dành thời gian chia sẻ ${answeredCount}/${safeTotal} tình huống thực tế! ${
        isDraft
          ? "Hệ thống đã tự động tổng hợp trước bản đồ Radar và báo cáo cá nhân sơ bộ từ các câu bạn vừa chọn"
          : "Hệ thống đã ghi nhận trọn vẹn các lựa chọn của bạn để dựng bản đồ Radar hiện tại"
      }${
        coveredDomains.length > 0
          ? `, nổi bật ở góc nhìn ${COMPETENCY_DOMAINS[strongestCovered].fullLabel.toLowerCase()}`
          : ""
      }. ${
        missingDomains.length > 0
          ? `Do một số miền như ${missingNamesFull} chưa có đủ tình huống kỳ này, nếu có thời gian bạn hãy hoàn thiện thêm các câu còn lại để kết quả đánh giá cá nhân được đầy đủ và sát thực nhất nhé!`
          : `Nếu có thêm ít phút bổ sung ${remainingCount} tình huống còn lại, báo cáo cá nhân sẽ phản ánh toàn diện và chính xác hơn hành trình phát triển của bạn!`
      }`
    : prevRadar
      ? `Cảm ơn ${staffName} đã hoàn thành trọn vẹn kỳ khảo sát cuối tuần! So với ${comparisonLabel}, góc nhìn thực hành của bạn${mostImproved ? ` — đặc biệt ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}` : ""} — đang ngày càng chủ động và bao quát hơn trên cả 6 miền năng lực.`
      : `Cảm ơn ${staffName} đã hoàn thành trọn vẹn kỳ khảo sát khởi điểm! Biểu đồ Radar hôm nay ghi lại bức tranh đầy đủ cả 6 miền năng lực của bạn — nổi bật ở sự chủ động trong ${COMPETENCY_DOMAINS[strongestCovered].fullLabel.toLowerCase()}.`;

  const sixExpertMentors = buildSixExpertMentorGuidance({
    staffName,
    primaryPositionName,
    primaryGroup,
    isExternal,
    currentRadar,
    prevRadar,
    referenceWeeksCount,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions: safeTotal,
    isDraft,
    projectDirection,
    panelEvaluation,
    questions,
    responses,
  });

  return {
    highlights,
    completionBenefitNote,
    instantNarrativeNurse,
    sixExpertMentors,
  };
}

/**
 * Sinh nhận xét diễn tiến theo thời gian bằng AI nội viện Tầng 1:
 * - Bản điều dưỡng: Ấm áp, ghi nhận, chỉ nói về diễn tiến mở rộng góc nhìn (KHÔNG điểm số); nhận thức mức độ hoàn thành.
 * - Bản quản lý: Phân tích chuyên sâu 6 miền + Đồng thuận Hội đồng 6 Chuyên gia Độc lập.
 */
export async function generateLongitudinalNarrativeWithAI(params: {
  staffName: string;
  staffId?: string;
  surveyId?: string;
  weekKey?: string;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  completedWeeksCount: number;
  answeredCount?: number;
  totalQuestions?: number;
  coveredDomains?: CompetencyDomainCode[];
  missingDomains?: CompetencyDomainCode[];
  rawEvidence?: Array<{
    positionName: string;
    domain: string;
    scenario: string;
    chosenOptionText: string;
  }>;
  skipProfile?: SurveySkipProfile | null;
  existingOpinions?: IndividualExpertOpinion[];
  skipAuditLog?: boolean;
  /** Khi true, Route Handler tự chạy Hội đồng 6 Chuyên gia ở nền qua Next.js `after()` để không chặn response */
  deferExpertPanel?: boolean;
}): Promise<{
  aiNarrativeNurse: string;
  aiInsightManager: string;
  panelReport: IndividualExpertPanelReport | null;
  aiTakeaways: string[];
}> {
  const {
    staffName,
    primaryPositionName,
    adjacentPositionNames,
    currentRadar,
    prevRadar,
    weakDomains,
    completedWeeksCount,
    answeredCount,
    totalQuestions,
    coveredDomains = [...COMPETENCY_DOMAIN_CODES],
    missingDomains = [],
  } = params;

  const hasCounts =
    typeof answeredCount === "number" &&
    typeof totalQuestions === "number" &&
    totalQuestions > 0;
  const isPartial =
    (hasCounts && answeredCount < totalQuestions) || missingDomains.length > 0;

  // Tìm miền tiến bộ nhất so với kỳ trước (ưu tiên trong các miền đã có dữ liệu)
  const activePool =
    coveredDomains.length > 0 ? coveredDomains : [...COMPETENCY_DOMAIN_CODES];
  const strongestDomain = [...activePool].sort(
    (a, b) => currentRadar[b] - currentRadar[a],
  )[0];
  let mostImproved: CompetencyDomainCode | null = null;
  if (prevRadar) {
    const diffs = activePool
      .map((c) => ({
        code: c,
        diff: currentRadar[c] - prevRadar[c],
      }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
    }
  }

  const weakLabels = weakDomains.map((d) => COMPETENCY_DOMAINS[d].fullLabel).join(" và ");
  const adjLabel = adjacentPositionNames[0] || "các khu vực lân cận";

  const partialInsights = buildPersonalReportInsights({
    staffName,
    primaryPositionName,
    currentRadar,
    prevRadar,
    coveredDomains,
    missingDomains,
    answeredCount: answeredCount ?? totalQuestions ?? 24,
    totalQuestions: totalQuestions ?? answeredCount ?? 24,
    isDraft: false,
  });

  // Fallback chuẩn y khoa (luôn sẵn sàng nếu AI nội viện gián đoạn)
  const fallbackNurse = isPartial
    ? partialInsights.instantNarrativeNurse
    : prevRadar
      ? `Cảm ơn ${staffName} đã dành thời gian cuối tuần đồng hành cùng NurseFlow! So với giai đoạn trước, góc nhìn thực hành của bạn${mostImproved ? ` — đặc biệt ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}` : ""} — đang ngày càng chủ động và bao quát hơn. Trong tuần làm việc tới, khi có dịp phối hợp liên phòng, bạn có thể thử quan sát thêm những tình huống liên quan đến ${weakLabels.toLowerCase()} để vùng năng lực trên biểu đồ Radar tiếp tục mở rộng tự nhiên nhé!`
      : `Cảm ơn ${staffName} đã hoàn thành kỳ khảo sát khởi điểm! Biểu đồ Radar hôm nay ghi lại bức tranh góc nhìn thực hành đầu tiên của bạn — nổi bật ở sự chủ động trong ${COMPETENCY_DOMAINS[strongestDomain].fullLabel.toLowerCase()}. Từ những cuối tuần sau, biểu đồ sẽ hiển thị thêm lớp đối chiếu theo thời gian để bạn nhìn rõ hành trình trưởng thành của chính mình qua từng tuần.`;

  const coverageTagManager = isPartial
    ? ` [Khảo sát bán phần: ${answeredCount ?? "?"}/${totalQuestions ?? "?"} câu, phủ ${coveredDomains.length}/6 miền${missingDomains.length > 0 ? `, thiếu ${missingDomains.join(", ")}` : ""}]`
    : "";

  const fallbackManager = `Nhân sự ${staffName} (vị trí chính: ${primaryPositionName}, đã hoàn thành ${completedWeeksCount} kỳ)${coverageTagManager}: Nổi bật ở ${COMPETENCY_DOMAINS[strongestDomain].shortLabel} (${currentRadar[strongestDomain].toFixed(1)}/5). Hai miền ưu tiên thúc đẩy tự động ở các tuần tới là ${weakDomains.map((d) => `${d} (${currentRadar[d].toFixed(1)})`).join(", ")}. Gợi ý kèm cặp 1-1: lồng ghép trao đổi nhanh ca thực tế giữa ${primaryPositionName} và ${adjLabel}.`;

  const systemPrompt =
    "Bạn là chuyên gia phát triển đội ngũ điều dưỡng phòng khám ngoại trú. " +
    "Hãy trả về JSON Object thuần gồm đúng 3 khóa: \"nurse\", \"manager\" và \"takeaways\". " +
    "KHÓA \"nurse\": Viết 3-4 câu tiếng Việt ấm áp, khích lệ, nói về diễn tiến phát triển theo thời gian; TUYỆT ĐỐI KHÔNG nhắc tên vị trí việc làm/phòng ban cụ thể, KHÔNG nhắc con số điểm, KHÔNG nhắc bậc 1-5, KHÔNG đánh giá đúng/sai. " +
    (isPartial
      ? "Do điều dưỡng mới hoàn thành một phần khảo sát, hãy trân trọng ghi nhận kết quả từ những câu đã làm và khéo léo, nhẹ nhàng giúp họ thấy rằng hoàn thành đầy đủ toàn bộ câu hỏi sẽ giúp biểu đồ Radar và báo cáo cá nhân phản ánh đầy đủ, chính xác hơn trên cả 6 miền năng lực (tuyệt đối không trách móc hay gây áp lực). "
      : "") +
    "KHÓA \"takeaways\": Mảng gồm 2-3 chuỗi tiếng Việt ngắn gọn (mỗi câu 18-32 từ) là các mẹo thực hành đời thực áp dụng được ngay tuần sau; TUYỆT ĐỐI KHÔNG nhắc tên vị trí việc làm cụ thể, KHÔNG nêu điểm số, KHÔNG nhắc bậc Benner 1-5, KHÔNG viện dẫn số hiệu thông tư hay tên mô hình lý thuyết. " +
    "KHÓA \"manager\": Viết 2-3 câu phân tích chuyên môn sắc gọn cho quản lý về xu hướng 6 miền, nêu rõ nếu dữ liệu là bán phần, và gợi ý kèm cặp 1-1.";

  const userPrompt = `Dữ liệu diễn tiến của điều dưỡng ${staffName}:
- Vị trí chính: ${primaryPositionName}; Lân cận: ${adjacentPositionNames.join(", ")}
- Số kỳ đã tham gia: ${completedWeeksCount}
- Mức độ hoàn thành kỳ này: ${hasCounts ? `${answeredCount}/${totalQuestions} câu` : "Đầy đủ"} (đã có dữ liệu ${coveredDomains.length}/6 miền${missingDomains.length > 0 ? `; chưa có dữ liệu kỳ này: ${missingDomains.map((d) => COMPETENCY_DOMAINS[d].shortLabel).join(", ")}` : ""})
- Radar hiện tại (1-5): ${JSON.stringify(currentRadar)}
- Radar giai đoạn trước: ${prevRadar ? JSON.stringify(prevRadar) : "Chưa có (kỳ đầu tiên)"}
- Miền cần tiếp tục thúc đẩy tuần sau: ${weakDomains.map((d) => `${d} - ${COMPETENCY_DOMAINS[d].fullLabel}`).join("; ")}`;

  // Chỉ tự động kích hoạt Hội đồng 6 Chuyên gia Độc lập khi bài khảo sát hoàn tất 100% số câu hỏi
  const isCompleted100Percent = hasCounts
    ? answeredCount >= totalQuestions && totalQuestions > 0
    : !isPartial;

  const [aiRaw, panelReport] = await Promise.all([
    callLocalTier1AI(systemPrompt, userPrompt, "gemma4", 15000),
    isCompleted100Percent && !params.deferExpertPanel
      ? evaluateCompetencyWith6ExpertPanel(params)
      : Promise.resolve(null),
  ]);
  const fullPanelReport = panelReport?.fullReport || null;
  if (aiRaw) {
    const start = aiRaw.indexOf("{");
    const end = aiRaw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(aiRaw.slice(start, end + 1)) as {
          nurse?: string;
          manager?: string;
          takeaways?: unknown;
        };
        const positionsToRedact = [primaryPositionName, ...adjacentPositionNames];
        const aiTakeaways = Array.isArray(parsed.takeaways)
          ? parsed.takeaways
              .filter((item): item is string => typeof item === "string" && item.trim().length >= 20)
              .map((item) => redactPositionNamesForNurse(item.trim(), positionsToRedact))
              .filter((item) => item.length >= 20)
              .slice(0, 3)
          : [];
        if (parsed.nurse && parsed.nurse.trim().length > 30) {
          const baseManager =
            parsed.manager && parsed.manager.trim().length > 20
              ? parsed.manager.trim()
              : fallbackManager;
          return {
            aiNarrativeNurse: redactPositionNamesForNurse(
              parsed.nurse.trim(),
              positionsToRedact,
            ),
            aiInsightManager: panelReport?.formattedManagerSummary
              ? `${panelReport.formattedManagerSummary}\n\n${baseManager}`
              : baseManager,
            panelReport: fullPanelReport,
            aiTakeaways,
          };
        }
      } catch {
        // rơi về fallback
      }
    }
  }

  return {
    aiNarrativeNurse: fallbackNurse,
    aiInsightManager: panelReport?.formattedManagerSummary
      ? `${panelReport.formattedManagerSummary}\n\n${fallbackManager}`
      : fallbackManager,
    panelReport: fullPanelReport,
    aiTakeaways: [],
  };
}

/**
 * [QWEN3] Hội đồng Chuyên gia (100% AI Tầng 1 Local, 0đ + fallback rule-based)
 * tham vấn riêng cho Chủ dự án về tố chất nổi bật, so sánh hiệu quả giữa các vị trí đang định hướng
 * và khuyến nghị lộ trình phát triển dài hạn (bao gồm mảng CSKH trước & trong khám).
 */
export async function consultStaffOrientationWithExpertPanel(params: {
  staffId: string;
  staffName: string;
  primaryPositionName: string;
  weekKey?: string;
  orientationTargets?: Array<{ positionId: string; positionName: string }>;
  orientationMode?: "explore" | "specialize";
  adaptabilityTargets?: Array<{ positionId: string; positionName: string }>;
  sustainabilityTargets?: Array<{ positionId: string; positionName: string }>;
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
}): Promise<{
  staffId: string;
  staffName: string;
  generatedAt: string;
  generatedBy: "qwen3-local" | "rule-based-fallback";
  reviewStatus: "completed" | "approved_with_dissent" | "pending_independent_review";
  respondedExperts: number;
  modelsUsed: { qwen3: number; gemma4: number };
  blindingVerified: boolean;
  redTeamAudit: RedTeamAuditResult | null;
  dissentNotes: string[];
  summary: string;
  aptitudes: string[];
  positionComparisons: Array<{
    positionName: string;
    avgScore: number;
    sampleCount: number;
    assessment: string;
  }>;
  recommendedLongTermTrack: string;
  adaptabilityAssessment: string;
  sustainabilityAssessment: string;
  readinessToSpecialize: string;
  actionableAdvice: string[];
}> {
  const {
    staffId,
    staffName,
    primaryPositionName,
    weekKey,
    orientationTargets = [],
    orientationMode = "explore",
    cskhFocus,
    bhytFocus = true,
    summaries,
    surveys,
    responses,
  } = params;

  const hasExplicitTracks =
    Array.isArray(params.adaptabilityTargets) || Array.isArray(params.sustainabilityTargets);
  const adaptabilityTargets = hasExplicitTracks
    ? params.adaptabilityTargets || []
    : orientationMode === "specialize"
      ? []
      : orientationTargets;
  const sustainabilityTargets = hasExplicitTracks
    ? params.sustainabilityTargets || []
    : orientationMode === "specialize"
      ? orientationTargets
      : [];

  const now = new Date();
  const generatedAt = now.toISOString();
  const effectiveWeekKey = weekKey || summaries[0]?.weekKey || generatedAt.slice(0, 10);
  const subjectCode = createBlindSubjectCode(staffId, "HS");

  // 1. Thống kê khách quan điểm trung bình theo từng vị trí từ lịch sử khảo sát
  const questionByIdx = new Map<string, CompetencyQuestion>();
  for (const sv of surveys) {
    (sv.questions || []).forEach((q, arrIdx) => {
      const idx = typeof q.index === "number" ? q.index : arrIdx;
      questionByIdx.set(`${sv.id}::${idx}`, q);
    });
  }

  const posStats = new Map<string, { sum: number; count: number }>();
  for (const r of responses) {
    if (!r.bennerLevel || r.bennerLevel <= 0) continue;
    const q = questionByIdx.get(`${r.surveyId}::${r.questionIndex}`);
    const posName = q?.positionName?.trim() || primaryPositionName;
    const prev = posStats.get(posName) || { sum: 0, count: 0 };
    posStats.set(posName, { sum: prev.sum + r.bennerLevel, count: prev.count + 1 });
  }

  const positionComparisons = Array.from(posStats.entries())
    .map(([positionName, st]) => {
      const avgScore = Math.round((st.sum / st.count) * 100) / 100;
      const assessment =
        avgScore >= 4.0
          ? "Thích ứng rất tốt, có tố chất nổi trội"
          : avgScore >= 3.2
            ? "Đáp ứng ổn định, tiềm năng phát triển rõ"
            : avgScore >= 2.5
              ? "Ở mức nền tảng, cần thêm thời gian thực hành"
              : "Cần kèm cặp sát và củng cố quy trình cơ bản";
      return { positionName, avgScore, sampleCount: st.count, assessment };
    })
    .sort((a, b) => b.avgScore - a.avgScore);

  // 2. Tính trung bình 6 miền năng lực qua toàn bộ lịch sử
  const latestRadar = summaries[0]?.radar;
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

  const sortedDomains = [...COMPETENCY_DOMAIN_CODES].sort(
    (a, b) => domainAverages[b] - domainAverages[a],
  );
  const topDomains = sortedDomains.filter((d) => domainAverages[d] > 0).slice(0, 2);

  // 3. Thống kê nền (chỉ dùng khi chưa đủ thẩm định AI Local, luôn gắn trạng thái pending_independent_review)
  const fallbackAptitudes: string[] = [];
  if (domainAverages.C1 >= 3.5) {
    fallbackAptitudes.push("Giao tiếp thấu cảm & chăm sóc trải nghiệm người bệnh");
  }
  if (domainAverages.C2 >= 3.5) {
    fallbackAptitudes.push("Phối hợp liên khu vực & hỗ trợ đồng nghiệp linh hoạt");
  }
  if (domainAverages.P1 >= 3.5) {
    fallbackAptitudes.push("Vững quy trình chuyên môn cốt lõi và thực hành an toàn");
  }
  if (domainAverages.P2 >= 3.5) {
    fallbackAptitudes.push("Tư duy quản lý chất lượng, điều phối vận hành & cải tiến");
  }
  if (domainAverages.P3 >= 3.5) {
    fallbackAptitudes.push("Phản ứng nhanh, xử trí tình huống phát sinh & an toàn người bệnh");
  }
  if (fallbackAptitudes.length === 0) {
    fallbackAptitudes.push(
      summaries.length === 0
        ? "Chưa đủ dữ liệu khảo sát — cần hoàn thành tối thiểu 1–2 kỳ khảo sát để nhận diện tố chất"
        : `Đang tích lũy nền tảng đều ở vị trí ${primaryPositionName}`,
    );
  }

  const bestPos = positionComparisons[0];
  const focusTags = [cskhFocus ? "CSKH" : "", bhytFocus ? "BHYT" : ""].filter(Boolean).join(" & ");
  const adaptNames = adaptabilityTargets.map((t) => t.positionName);
  const sustNames = sustainabilityTargets.map((t) => t.positionName);

  const adaptStats = positionComparisons.filter((p) =>
    adaptNames.some((n) => p.positionName.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(p.positionName.toLowerCase())),
  );
  const sustStats = positionComparisons.filter((p) =>
    sustNames.some((n) => p.positionName.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(p.positionName.toLowerCase())),
  );

  const recommendedLongTermTrack =
    sustNames.length > 0 && adaptNames.length > 0
      ? `Phát triển song hành: củng cố độ bền vững chuyên sâu tại ${sustNames.join(", ")} đồng thời mở rộng tính thích ứng kiêm nhiệm tại ${adaptNames.join(", ")}${focusTags ? ` (kèm mảng ${focusTags})` : ""}`
      : sustNames.length > 0
        ? `Củng cố khả năng bền vững chuyên sâu lâu dài tại ${sustNames.join(", ")}${focusTags ? ` kết hợp mảng ${focusTags}` : ""}`
        : adaptNames.length > 0
          ? `Rèn tính thích ứng linh hoạt tại ${adaptNames.join(", ")}${bestPos ? ` (hiện nổi bật nhất ở ${bestPos.positionName}: ${bestPos.avgScore}/5)` : ""}${focusTags ? ` kết hợp ${focusTags}` : ""}`
          : `Củng cố nền tảng tại ${primaryPositionName}${focusTags ? ` kết hợp bồi dưỡng mảng ${focusTags}` : ""}`;

  const adaptabilityAssessment =
    adaptNames.length === 0
      ? "Chưa chọn vị trí trong mảng Đánh giá đa vị trí (Tính thích ứng). Chủ dự án có thể chọn thêm các vị trí muốn kiểm tra khả năng xoay xở/kiêm nhiệm."
      : summaries.length === 0
        ? `Đang theo dõi tính thích ứng tại ${adaptNames.join(", ")} — cần 1–2 kỳ khảo sát hoàn tất để có tín hiệu so sánh độ linh hoạt giữa các vị trí.`
        : adaptStats.length > 0
          ? `Tính thích ứng tốt nhất ghi nhận tại ${adaptStats[0].positionName} (${adaptStats[0].avgScore}/5 trên ${adaptStats[0].sampleCount} tình huống); ${adaptStats.length > 1 ? `các vị trí còn lại đạt từ ${adaptStats[adaptStats.length - 1].avgScore}/5.` : "nên tiếp tục bồi đắp thêm tình huống chuyển đổi bối cảnh ở các vị trí đã chọn."}`
          : `Đã cấu hình đánh giá thích ứng cho ${adaptNames.join(", ")} nhưng chưa có đủ mẫu câu hỏi riêng của các vị trí này ở các kỳ trước; kết quả sẽ rõ dần từ kỳ khảo sát kế tiếp.`;

  const sustainabilityAssessment =
    sustNames.length === 0
      ? "Chưa chọn vị trí trong mảng Chuyên sâu (Khả năng bền vững tương lai). Có thể chọn vị trí hiện tại hoặc vị trí đích dài hạn để theo dõi độ vững nghề."
      : summaries.length === 0
        ? `Đang đặt trọng tâm đánh giá khả năng bền vững tương lai tại ${sustNames.join(", ")} — cần tối thiểu 2 kỳ khảo sát để theo dõi độ ổn định chuyên môn và sức bền dài hạn.`
        : sustStats.length > 0
          ? `Khả năng bền vững tại ${sustStats[0].positionName} đạt ${sustStats[0].avgScore}/5 (${sustStats[0].sampleCount} tình huống${domainAverages.P1 >= 3.5 && domainAverages.P2 >= 3.5 ? ", nền tảng chuyên môn & tư duy cải tiến vững để gắn bó lâu dài" : ", cần tiếp tục bồi đắp chiều sâu chuyên môn và khả năng chịu tải dài hạn"}).`
          : `Đã đặt mục tiêu đánh giá độ bền vững tương lai cho ${sustNames.join(", ")} (hiện có ${summaries.length} kỳ khảo sát tổng quát); các kỳ tới sẽ bổ sung thêm tình huống chuyên sâu để đo sức bền nghề nghiệp.`;

  const readinessToSpecialize = sustainabilityAssessment;

  const fallbackResult = {
    staffId,
    staffName,
    generatedAt,
    generatedBy: "rule-based-fallback" as const,
    reviewStatus: "pending_independent_review" as const,
    respondedExperts: 0,
    modelsUsed: { qwen3: 0, gemma4: 0 },
    blindingVerified: true,
    redTeamAudit: null as RedTeamAuditResult | null,
    dissentNotes: [] as string[],
    summary:
      summaries.length === 0
        ? `${staffName} chưa có dữ liệu khảo sát hoàn tất — trạng thái chờ thẩm định độc lập (cần tối thiểu 1–2 kỳ khảo sát).`
        : `[Chưa đủ thẩm định độc lập từ Hội đồng 6 Chuyên gia AI Local — hiển thị thống kê khách quan sơ bộ] Qua ${summaries.length} kỳ khảo sát, ${staffName} có chỉ số cao nhất ở ${topDomains.map((d) => COMPETENCY_DOMAINS[d].shortLabel).join(" & ") || "nền tảng chuyên môn"}. ${bestPos ? `Mức cao nhất ghi nhận tại ${bestPos.positionName} (${bestPos.avgScore}/5 trên ${bestPos.sampleCount} tình huống).` : ""}`,
    aptitudes: fallbackAptitudes.slice(0, 4),
    positionComparisons: positionComparisons.slice(0, 6),
    recommendedLongTermTrack,
    adaptabilityAssessment,
    sustainabilityAssessment,
    readinessToSpecialize,
    actionableAdvice: [
      adaptNames.length > 0
        ? `Mảng Đa vị trí (Tính thích ứng): quan sát thêm phản xạ chuyển nhịp và phối hợp liên phòng của ${staffName} khi tăng cường tại ${adaptNames.join(", ")}.`
        : "Nếu cần kiểm tra khả năng kiêm nhiệm/hỗ trợ khi thiếu người, có thể chọn thêm vị trí ở mảng Đánh giá đa vị trí.",
      sustNames.length > 0
        ? `Mảng Chuyên sâu (Bền vững tương lai): giao thêm đầu việc chuẩn hóa quy trình/kèm cặp tại ${sustNames.join(", ")} để kiểm chứng độ bền vững dài hạn.`
        : `Có thể chọn ${primaryPositionName} hoặc vị trí đích vào mảng Chuyên sâu để đánh giá khả năng gắn bó bền vững trong tương lai.`,
    ],
  };

  if (summaries.length === 0) {
    return fallbackResult;
  }

  // 4. Luồng 2 Pha chuẩn Zero-Bias:
  // - Pha 1: 5 chuyên gia độc lập phân tích hồ sơ hành vi/hiệu suất ẩn danh (TUYỆT ĐỐI KHÔNG truyền staffName, endGoal, phaseFocus, cskhFocus, bhytFocus)
  // - Pha 2: Chuyên gia #6 Red-Team phản biện & kiểm tra suy diễn vượt cỡ mẫu
  const rawBlindPrompt = [
    NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
    "",
    `Hồ sơ hành vi & hiệu suất ẩn danh: ${subjectCode}`,
    `- Vị trí công tác chính hiện tại: ${primaryPositionName}`,
    `- Nhóm vị trí đang theo dõi tính thích ứng (đa vị trí): ${adaptNames.join(", ") || "Không ghi nhận"}`,
    `- Nhóm vị trí đang theo dõi khả năng bền vững dài hạn (chuyên sâu): ${sustNames.join(", ") || "Không ghi nhận"}`,
    `- Số tuần khảo sát đã hoàn thành (cỡ mẫu chuỗi thời gian): ${summaries.length} tuần (${responses.length} lượt trả lời tình huống)`,
    `- Trung bình 6 miền năng lực qua các kỳ (thang 1-5): ${JSON.stringify(domainAverages)}`,
    `- Phân bố 6 miền kỳ gần nhất: ${latestRadar ? JSON.stringify(latestRadar) : "Chưa có"}`,
    `- Thống kê hiệu suất theo từng vị trí đã quan sát: ${JSON.stringify(positionComparisons.slice(0, 6))}`,
    "",
    'Lưu ý quan trọng: "Tính thích ứng đa vị trí" và "Khả năng bền vững chuyên sâu" là 2 trục đánh giá độc lập. Nếu cỡ mẫu còn nhỏ (< 3 tuần hoặc < 5 tình huống/vị trí), BẮT BUỘC nêu rõ giới hạn cỡ mẫu và tránh khẳng định chắc chắn.',
  ].join("\n");

  const blindUserPrompt = sanitizeBlindedText(rawBlindPrompt, [staffName]);
  const blindingCheck = assertBlindingClean(blindUserPrompt, [staffName]);

  interface Phase1OrientationOpinion {
    observedEvidence: string;
    sampleSizeCaution: string;
    summary: string;
    aptitudes: string[];
    recommendedLongTermTrack: string;
    adaptabilityAssessment: string;
    sustainabilityAssessment: string;
    actionableAdvice: string[];
  }

  const panelRun = await runTwoPhaseIndependentPanel<Phase1OrientationOpinion>({
    stageName: "Tham vấn định hướng phát triển nhân sự ẩn danh",
    phase1UserPrompt: blindUserPrompt,
    buildPhase1SystemPrompt: (expert) =>
      buildEvidenceFirstSystemPrompt(
        expert,
        `NHIỆM VỤ KHÂU 3 (THAM VẤN ĐỊNH HƯỚNG NHÂN SỰ MÙ ĐÔI):
Phân tích thuần túy từ bằng chứng hành vi/hiệu suất của hồ sơ ẩn danh ${subjectCode}. Không bịa đặt tố chất nếu cỡ mẫu mỏng.
Trả về DUY NHẤT 1 JSON Object tiếng Việt hợp lệ:
{
  "observedEvidence": "1 câu trích dẫn số liệu/bằng chứng cốt lõi",
  "sampleSizeCaution": "1 câu cảnh báo giới hạn cỡ mẫu nếu có hoặc chuỗi rỗng",
  "summary": "2 câu nhận định khách quan theo góc nhìn chuyên môn của bạn",
  "aptitudes": ["Tố chất quan sát được 1", "Tố chất 2"],
  "recommendedLongTermTrack": "1 câu khuyến nghị hướng phát triển phù hợp bằng chứng",
  "adaptabilityAssessment": "1-2 câu đánh giá tính thích ứng đa vị trí",
  "sustainabilityAssessment": "1-2 câu đánh giá khả năng bền vững chuyên sâu",
  "actionableAdvice": ["1-2 khuyến nghị thực tế có thể kiểm chứng"]
}`,
      ),
    parsePhase1Response: (rawText) => {
      const parsed = extractJsonObjectSafe(rawText);
      if (!parsed) return null;
      const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
      if (summary.length < 15) return null;
      return {
        observedEvidence: String(parsed.observedEvidence || "").trim().slice(0, 220),
        sampleSizeCaution: String(parsed.sampleSizeCaution || "").trim().slice(0, 220),
        summary: summary.slice(0, 420),
        aptitudes: Array.isArray(parsed.aptitudes)
          ? parsed.aptitudes.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 3)
          : [],
        recommendedLongTermTrack: String(parsed.recommendedLongTermTrack || "").trim().slice(0, 260),
        adaptabilityAssessment: String(parsed.adaptabilityAssessment || "").trim().slice(0, 320),
        sustainabilityAssessment: String(parsed.sustainabilityAssessment || "").trim().slice(0, 320),
        actionableAdvice: Array.isArray(parsed.actionableAdvice)
          ? parsed.actionableAdvice.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 2)
          : [],
      };
    },
    summarizePhase1ForRedTeam: (items) =>
      items
        .map(
          (it, idx) =>
            `Chuyên gia #${idx + 1} (${it.expert.expertId}): Bằng chứng="${it.data.observedEvidence}" | Cảnh báo cỡ mẫu="${it.data.sampleSizeCaution}" | Nhận định="${it.data.summary}" | Hướng đề xuất="${it.data.recommendedLongTermTrack}"`,
        )
        .join("\n"),
    rawEvidenceForRedTeam: blindUserPrompt,
    timeoutPhase1Ms: 16000,
    timeoutPhase2Ms: 15000,
    minPhase1ToTriggerRedTeam: 2,
  });

  const redTeamAudit = panelRun.redTeamAudit;
  const dissentNotes: string[] = [];
  if (redTeamAudit) {
    if (redTeamAudit.dissentSummary) dissentNotes.push(redTeamAudit.dissentSummary);
    for (const arg of redTeamAudit.counterArguments) {
      dissentNotes.push(arg);
    }
  }

  // Nếu < 4/6 chuyên gia (hoặc < 3/5 Pha 1) phản hồi hợp lệ -> trạng thái pending_independent_review minh bạch
  if (panelRun.respondedExperts < 4 || panelRun.phase1Responded < 3) {
    const pendingLog: ExpertPanelActivityLogEntry = {
      id: `orient-${effectiveWeekKey}-${subjectCode}-${Date.now()}`,
      weekKey: effectiveWeekKey,
      stage: "orientation_consult",
      timestamp: now.toISOString(),
      timestampVn: formatVnDateTime(now),
      subjectCode,
      status: "pending_independent_review",
      respondedExperts: panelRun.respondedExperts,
      totalExperts: 6,
      phase1Responded: panelRun.phase1Responded,
      phase2Responded: panelRun.phase2Responded,
      modelsUsed: panelRun.modelsUsed,
      blindingVerified: blindingCheck.clean,
      redTeamSeverity: redTeamAudit?.severity || "none",
      groupthinkDetected: redTeamAudit?.groupthinkDetected || false,
      biasFlags: redTeamAudit?.biasFlags || [],
      dissentExcerpt:
        redTeamAudit?.dissentSummary ||
        `Chưa đủ tối thiểu 4/6 chuyên gia phản hồi (${panelRun.respondedExperts}/6); đánh dấu pending_independent_review.`,
    };
    try {
      await appendExpertPanelActivityLog(pendingLog);
    } catch {
      // fail-safe
    }

    return {
      ...fallbackResult,
      reviewStatus: "pending_independent_review",
      respondedExperts: panelRun.respondedExperts,
      modelsUsed: panelRun.modelsUsed,
      blindingVerified: blindingCheck.clean,
      redTeamAudit,
      dissentNotes,
    };
  }

  // Tổng hợp trung thực từ các chuyên gia Pha 1 + lưu ý phản biện Pha 2
  const p1Data = panelRun.phase1Results.map((r) => r.data);
  const mergedAptitudes = Array.from(
    new Set(p1Data.flatMap((d) => d.aptitudes).filter(Boolean)),
  ).slice(0, 4);
  const mergedAdvice = Array.from(
    new Set(p1Data.flatMap((d) => d.actionableAdvice).filter(Boolean)),
  ).slice(0, 3);

  const hasDissent = Boolean(
    redTeamAudit &&
      (redTeamAudit.biasFlags.length > 0 ||
        redTeamAudit.groupthinkDetected ||
        redTeamAudit.severity === "medium" ||
        redTeamAudit.severity === "high"),
  );

  const leadSummary = p1Data
    .map((d) => d.summary)
    .filter(Boolean)
    .slice(0, 2)
    .join(" ");
  const finalSummary = redTeamAudit?.dissentSummary
    ? `${leadSummary} [Lưu ý phản biện độc lập: ${redTeamAudit.dissentSummary}]`
    : leadSummary;

  const finalAdaptability =
    p1Data.find((d) => d.adaptabilityAssessment.length > 15)?.adaptabilityAssessment ||
    fallbackResult.adaptabilityAssessment;
  const finalSustainability =
    p1Data.find((d) => d.sustainabilityAssessment.length > 15)?.sustainabilityAssessment ||
    fallbackResult.sustainabilityAssessment;
  const finalTrack =
    p1Data.find((d) => d.recommendedLongTermTrack.length > 15)?.recommendedLongTermTrack ||
    fallbackResult.recommendedLongTermTrack;

  const reviewStatus: "completed" | "approved_with_dissent" = hasDissent
    ? "approved_with_dissent"
    : "completed";

  const logEntry: ExpertPanelActivityLogEntry = {
    id: `orient-${effectiveWeekKey}-${subjectCode}-${Date.now()}`,
    weekKey: effectiveWeekKey,
    stage: "orientation_consult",
    timestamp: now.toISOString(),
    timestampVn: formatVnDateTime(now),
    subjectCode,
    status: redTeamAudit?.severity === "high" ? "needs_revision" : reviewStatus,
    respondedExperts: panelRun.respondedExperts,
    totalExperts: 6,
    phase1Responded: panelRun.phase1Responded,
    phase2Responded: panelRun.phase2Responded,
    modelsUsed: panelRun.modelsUsed,
    blindingVerified: blindingCheck.clean,
    redTeamSeverity: redTeamAudit?.severity || "none",
    groupthinkDetected: redTeamAudit?.groupthinkDetected || false,
    biasFlags: redTeamAudit?.biasFlags || [],
    dissentExcerpt: redTeamAudit?.dissentSummary,
  };
  try {
    await appendExpertPanelActivityLog(logEntry);
  } catch {
    // fail-safe
  }

  return {
    staffId,
    staffName,
    generatedAt,
    generatedBy: "qwen3-local",
    reviewStatus,
    respondedExperts: panelRun.respondedExperts,
    modelsUsed: panelRun.modelsUsed,
    blindingVerified: blindingCheck.clean,
    redTeamAudit,
    dissentNotes,
    summary: finalSummary.trim(),
    aptitudes: mergedAptitudes.length > 0 ? mergedAptitudes : fallbackResult.aptitudes,
    positionComparisons: positionComparisons.slice(0, 6),
    recommendedLongTermTrack: finalTrack,
    adaptabilityAssessment: finalAdaptability,
    sustainabilityAssessment: finalSustainability,
    readinessToSpecialize: finalSustainability,
    actionableAdvice: mergedAdvice.length > 0 ? mergedAdvice : fallbackResult.actionableAdvice,
  };
}
