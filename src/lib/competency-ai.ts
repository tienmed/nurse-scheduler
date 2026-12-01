import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencySummary,
  PositionScope,
} from "@/lib/types";
import {
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  shuffleOptionsDeterministic,
  type AdaptiveSurveyPlan,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import { buildFallbackQuestions } from "@/lib/competency-fallback-bank";
import { getAllMagazineIssues } from "@/lib/magazine-data";

/**
 * [QWEN3] Engine AI Nội Viện (Tầng 1 duy nhất: https://pnt.badt.vn)
 * Tuân thủ nghiêm [P0-TIER1-ADVICE-REPORT-INVARIANT]:
 * - 100% chỉ gọi cụm AI nội viện (qwen3 / qwen2.5 / gemma4).
 * - Tuyệt đối KHÔNG vượt tầng sang Gemini/Claude Cloud.
 * - Khi AI nội viện gián đoạn: tự động fallback sang bộ mẫu chuẩn hóa y khoa.
 */

const AI_ENDPOINTS = {
  qwen3: process.env.QWEN3_API_URL || "https://pnt.badt.vn/qwen3",
  qwen25: process.env.QWEN25_API_URL || "https://pnt.badt.vn/qwen25",
  gemma4: process.env.GEMMA4_API_URL || "https://pnt.badt.vn/gemma4",
};

async function callLocalTier1AI(
  systemPrompt: string,
  userPrompt: string,
  model: "qwen3" | "qwen25" | "gemma4" = "qwen3",
  timeoutMs = 25000,
): Promise<string | null> {
  const token = process.env.AI_API_TOKEN || "";
  if (!token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(AI_ENDPOINTS[model], {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 4096,
        temperature: 0.6,
        thinking_mode: model === "qwen3",
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      if (model === "qwen3") {
        return callLocalTier1AI(systemPrompt, userPrompt, "qwen25", 18000);
      }
      return null;
    }

    const data = await res.json();
    const content =
      data.response ||
      data.output ||
      data.text ||
      data.choices?.[0]?.message?.content ||
      null;
    return typeof content === "string" && content.trim().length > 0 ? content : null;
  } catch {
    if (model === "qwen3") {
      return callLocalTier1AI(systemPrompt, userPrompt, "qwen25", 15000);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getLatestMagazineDigest(): string {
  try {
    const issues = getAllMagazineIssues();
    const latest = issues[0];
    if (!latest) return "Thông tư 32/2023/TT-BYT, Thông tư 51/2017/TT-BYT, Quyết định 130/QĐ-BYT.";

    const lines: string[] = [`Tập san số ${latest.issueNumber}: ${latest.title}`];
    for (const sec of latest.sections.slice(0, 5)) {
      for (const art of sec.articles.slice(0, 2)) {
        const cite = art.citations?.[0]?.docNumberOrDoi || art.badge || "Tập san NurseFlow";
        const takeaway = art.keyTakeaways?.[0] || art.summary;
        lines.push(`- [${cite}] ${art.title}: ${takeaway}`);
      }
    }
    return lines.join("\n");
  } catch {
    return "Thông tư 32/2023/TT-BYT, Thông tư 51/2017/TT-BYT, Quyết định 130/QĐ-BYT.";
  }
}

function extractJsonArray(raw: string): unknown[] | null {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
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
      positionName: (q.positionName || "Phòng khám ngoại trú").trim(),
      scenario: q.scenario.trim(),
      prompt: (q.prompt || "Bạn sẽ ưu tiên xử lý tình huống này theo hướng nào?").trim(),
      sourceRef: (q.sourceRef || "Tập san Điều dưỡng NurseFlow & Quy chuẩn Bộ Y tế").trim(),
      options: shuffled,
    });
  }

  return result;
}

/**
 * Sinh bộ 24 câu hỏi cá nhân hóa kết hợp AI nội viện + Tập san điều dưỡng.
 * Nếu AI nội viện trả về chưa đủ 24 câu hoặc gián đoạn, tự động bù khít bằng bộ mẫu chuẩn hóa.
 */
export async function generatePersonalizedSurveyQuestions(
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
): Promise<{ questions: CompetencyQuestion[]; generatedBy: string }> {
  const magazineDigest = getLatestMagazineDigest();
  const fallbackPool = buildFallbackQuestions(profile, plan, weekKey);

  // Gọi AI nội viện sinh nhóm câu hỏi trọng tâm (10 câu thúc đẩy năng lực yếu + cập nhật Tập san)
  // và ghép hài hòa để đảm bảo tổng thời gian sinh tối Thứ 6 cực nhanh và ổn định.
  const systemPrompt =
    "Bạn là chuyên gia phát triển năng lực điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner. " +
    "Chỉ trả về JSON Array thuần hợp lệ, KHÔNG kèm giải thích hay markdown thừa. " +
    "Mọi lựa chọn phải mang tính phân tầng tư duy (Bậc 1 Tập sự -> Bậc 5 Chuyên gia), tuyệt đối KHÔNG viết theo kiểu đúng/sai thô thiển.";

  const userPrompt = `Hãy tạo 8 tình huống thực tế phòng khám ngoại trú bằng tiếng Việt cho điều dưỡng:
- Vị trí chính: ${profile.primaryPositionName} (${profile.primaryHours} giờ tích lũy, mốc Benner tham chiếu: Bậc ${profile.anchorBennerLevel})
- Các vị trí lân cận: ${profile.adjacentPositionNames.join(", ")}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}
- 2 miền năng lực cần ưu tiên thúc đẩy tuần này: ${plan.weakDomains.map((d) => `${d} (${COMPETENCY_DOMAINS[d].fullLabel})`).join(" và ")}
- Tri thức Tập san Điều dưỡng chính thống cần lồng ghép:
${magazineDigest}

Yêu cầu JSON Array gồm đúng 8 phần tử, mỗi phần tử có cấu trúc:
{
  "domainCode": "C1" | "C2" | "C3" | "P1" | "P2" | "P3",
  "positionScope": "primary" | "adjacent" | "support",
  "positionName": "Tên vị trí cụ thể",
  "scenario": "Tình huống thực tế ngắn gọn 2-3 câu",
  "prompt": "Câu hỏi mở trung lập",
  "sourceRef": "Nguồn tham khảo chính thống (TT 32/2023, TT 51/2017, QĐ 130, SBAR, Tập san...)",
  "options": [
    { "bennerLevel": 1, "text": "..." },
    { "bennerLevel": 2, "text": "..." },
    { "bennerLevel": 3, "text": "..." },
    { "bennerLevel": 4, "text": "..." },
    { "bennerLevel": 5, "text": "..." }
  ]
}
Trong đó ít nhất 5 câu thuộc 2 miền cần thúc đẩy (${plan.weakDomains.join(", ")}), thực tế hóa vào vị trí chính và vị trí lân cận/hỗ trợ.`;

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "qwen3", 28000);
  const parsedArr = aiRaw ? extractJsonArray(aiRaw) : null;
  const aiQuestions = parsedArr
    ? validateAndNormalizeAIQuestions(parsedArr, weekKey, profile.staffId, 0)
    : [];

  if (aiQuestions.length === 0) {
    return {
      questions: fallbackPool,
      generatedBy: "fallback-standard-bank",
    };
  }

  // Ghép các câu AI mới sinh với phần còn lại của bộ chuẩn hóa để đủ đúng plan.totalQuestions (24 câu)
  const usedCountByDomain: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  const merged: CompetencyQuestion[] = [];

  for (const q of aiQuestions) {
    if (merged.length >= plan.totalQuestions) break;
    usedCountByDomain[q.domainCode]++;
    merged.push(q);
  }

  for (const fb of fallbackPool) {
    if (merged.length >= plan.totalQuestions) break;
    const targetForDomain = plan.countsByDomain[fb.domainCode] || 0;
    if (usedCountByDomain[fb.domainCode] < targetForDomain) {
      usedCountByDomain[fb.domainCode]++;
      merged.push(fb);
    }
  }

  // Nếu vẫn còn thiếu do AI phân bổ lệch miền, bù từ fallbackPool
  for (const fb of fallbackPool) {
    if (merged.length >= plan.totalQuestions) break;
    if (!merged.some((m) => m.scenario === fb.scenario)) {
      merged.push(fb);
    }
  }

  const reindexed = merged.slice(0, plan.totalQuestions).map((q, idx) => ({
    ...q,
    id: `q-${weekKey}-${idx + 1}`,
    index: idx,
  }));

  return {
    questions: reindexed,
    generatedBy: `qwen-local-hybrid (${aiQuestions.length} AI + ${reindexed.length - aiQuestions.length} chuẩn hóa)`,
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
): Promise<CompetencyQuestion> {
  const magazineDigest = getLatestMagazineDigest();
  const systemPrompt =
    "Bạn là chuyên gia đào tạo điều dưỡng ngoại trú theo khung 5 bậc Patricia Benner. " +
    "Chỉ trả về một JSON Array chứa ĐÚNG 1 phần tử câu hỏi tình huống hoàn chỉnh.";

  const userPrompt = `Hãy viết lại 1 câu hỏi tình huống MỚI thực tế hơn cho điều dưỡng:
- Miền năng lực: ${currentQuestion.domainCode} (${COMPETENCY_DOMAINS[currentQuestion.domainCode].fullLabel})
- Phạm vi vị trí: ${currentQuestion.positionScope} (${currentQuestion.positionName})
- Vị trí chính của nhân sự: ${profile.primaryPositionName}
- Ghi chú góp ý của quản lý: ${managerNote || "Làm tình huống sát thực tế phòng khám ngoại trú và phân tầng rõ 5 bậc Benner hơn."}
- Nguồn Tập san tham khảo:
${magazineDigest}

Trả về JSON Array gồm đúng 1 phần tử với các khóa: domainCode, positionScope, positionName, scenario, prompt, sourceRef, options (đủ 5 bậc bennerLevel 1..5).`;

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "qwen3", 20000);
  const parsed = aiRaw ? extractJsonArray(aiRaw) : null;
  const normalized = parsed
    ? validateAndNormalizeAIQuestions(parsed, weekKey, profile.staffId, currentQuestion.index)
    : [];

  if (normalized.length > 0) {
    return {
      ...normalized[0],
      id: currentQuestion.id,
      index: currentQuestion.index,
      flagged: false,
      flagReason: undefined,
    };
  }

  // Fallback nếu AI nội viện bận: đổi sang mẫu khác trong ngân hàng dự phòng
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

  return {
    ...alt,
    id: currentQuestion.id,
    index: currentQuestion.index,
    flagged: false,
    flagReason: undefined,
  };
}

/**
 * Sinh nhận xét diễn tiến theo thời gian bằng AI nội viện Tầng 1:
 * - Bản điều dưỡng: Ấm áp, ghi nhận, chỉ nói về diễn tiến mở rộng góc nhìn (KHÔNG điểm số).
 * - Bản quản lý: Phân tích chuyên sâu 6 miền, đề xuất kèm cặp 1-1 & xoay vòng vị trí.
 */
export async function generateLongitudinalNarrativeWithAI(params: {
  staffName: string;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  completedWeeksCount: number;
}): Promise<{ aiNarrativeNurse: string; aiInsightManager: string }> {
  const {
    staffName,
    primaryPositionName,
    adjacentPositionNames,
    currentRadar,
    prevRadar,
    weakDomains,
    completedWeeksCount,
  } = params;

  // Tìm miền tiến bộ nhất so với kỳ trước (nếu có)
  const strongestDomain = [...COMPETENCY_DOMAIN_CODES].sort(
    (a, b) => currentRadar[b] - currentRadar[a],
  )[0];
  let mostImproved: CompetencyDomainCode | null = null;
  if (prevRadar) {
    const diffs = COMPETENCY_DOMAIN_CODES.map((c) => ({
      code: c,
      diff: currentRadar[c] - prevRadar[c],
    })).sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
    }
  }

  const weakLabels = weakDomains.map((d) => COMPETENCY_DOMAINS[d].fullLabel).join(" và ");
  const adjLabel = adjacentPositionNames[0] || "các khu vực lân cận";

  // Fallback chuẩn y khoa (luôn sẵn sàng nếu AI nội viện gián đoạn)
  const fallbackNurse = prevRadar
    ? `Cảm ơn ${staffName} đã dành thời gian cuối tuần đồng hành cùng NurseFlow! So với giai đoạn trước, góc nhìn thực hành của bạn tại vị trí ${primaryPositionName}${mostImproved ? ` — đặc biệt ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}` : ""} — đang ngày càng chủ động và bao quát hơn. Trong tuần làm việc tới, khi có dịp phối hợp với ${adjLabel}, bạn có thể thử quan sát thêm những tình huống liên quan đến ${weakLabels.toLowerCase()} để vùng năng lực trên biểu đồ Radar tiếp tục mở rộng tự nhiên nhé!`
    : `Cảm ơn ${staffName} đã hoàn thành kỳ khảo sát khởi điểm tại vị trí ${primaryPositionName}! Biểu đồ Radar hôm nay ghi lại bức tranh góc nhìn thực hành đầu tiên của bạn — nổi bật ở sự chủ động trong ${COMPETENCY_DOMAINS[strongestDomain].fullLabel.toLowerCase()}. Từ những cuối tuần sau, biểu đồ sẽ hiển thị thêm lớp đối chiếu theo thời gian để bạn nhìn rõ hành trình trưởng thành của chính mình qua từng tuần.`;

  const fallbackManager = `Nhân sự ${staffName} (vị trí chính: ${primaryPositionName}, đã hoàn thành ${completedWeeksCount} kỳ): Nổi bật ở ${COMPETENCY_DOMAINS[strongestDomain].shortLabel} (${currentRadar[strongestDomain].toFixed(1)}/5). Hai miền ưu tiên thúc đẩy tự động ở các tuần tới là ${weakDomains.map((d) => `${d} (${currentRadar[d].toFixed(1)})`).join(", ")}. Gợi ý kèm cặp 1-1: lồng ghép trao đổi nhanh ca thực tế giữa ${primaryPositionName} và ${adjLabel}.`;

  const systemPrompt =
    "Bạn là chuyên gia phát triển đội ngũ điều dưỡng phòng khám ngoại trú. " +
    "Hãy trả về JSON Object thuần gồm đúng 2 khóa: \"nurse\" và \"manager\". " +
    "KHÓA \"nurse\": Viết 3-4 câu tiếng Việt ấm áp, khích lệ, nói về diễn tiến phát triển theo thời gian gắn vị trí làm việc; TUYỆT ĐỐI KHÔNG nhắc con số điểm, KHÔNG nhắc bậc 1-5, KHÔNG đánh giá đúng/sai. " +
    "KHÓA \"manager\": Viết 2-3 câu phân tích chuyên môn sắc gọn cho quản lý về xu hướng 6 miền và gợi ý kèm cặp 1-1.";

  const userPrompt = `Dữ liệu diễn tiến của điều dưỡng ${staffName}:
- Vị trí chính: ${primaryPositionName}; Lân cận: ${adjacentPositionNames.join(", ")}
- Số kỳ đã tham gia: ${completedWeeksCount}
- Radar hiện tại (1-5): ${JSON.stringify(currentRadar)}
- Radar giai đoạn trước: ${prevRadar ? JSON.stringify(prevRadar) : "Chưa có (kỳ đầu tiên)"}
- Miền cần tiếp tục thúc đẩy tuần sau: ${weakDomains.map((d) => `${d} - ${COMPETENCY_DOMAINS[d].fullLabel}`).join("; ")}`;

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "gemma4", 15000);
  if (aiRaw) {
    const start = aiRaw.indexOf("{");
    const end = aiRaw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(aiRaw.slice(start, end + 1)) as {
          nurse?: string;
          manager?: string;
        };
        if (parsed.nurse && parsed.nurse.trim().length > 30) {
          return {
            aiNarrativeNurse: parsed.nurse.trim(),
            aiInsightManager:
              parsed.manager && parsed.manager.trim().length > 20
                ? parsed.manager.trim()
                : fallbackManager,
          };
        }
      } catch {
        // rơi về fallback
      }
    }
  }

  return {
    aiNarrativeNurse: fallbackNurse,
    aiInsightManager: fallbackManager,
  };
}
