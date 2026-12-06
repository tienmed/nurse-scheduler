import type {
  BennerLevel,
  CareerTrackCode,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencySummary,
  PositionScope,
  StrategicQuestionKind,
} from "@/lib/types";
import {
  CAREER_TRACK_CODES,
  CAREER_TRACK_META,
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  getWeeklyStrategicQuestionKind,
  isStrategicQuestion,
  POSITION_GROUP_CORE_FOCUS,
  shuffleOptionsDeterministic,
  type AdaptiveSurveyPlan,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  buildFallbackQuestions,
  buildFallbackStrategicQuestion,
  normalizeScenarioFingerprint,
} from "@/lib/competency-fallback-bank";
import { getAllMagazineIssues } from "@/lib/magazine-data";
import { computeOrientationQuestionBudgets } from "@/lib/competency-orientation";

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

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "qwen3", 18000);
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
async function auditAndFilterRealisticQuestions(
  candidates: CompetencyQuestion[],
  profile: StaffPositionMatrix,
  previousScenarios: string[] = [],
): Promise<CompetencyQuestion[]> {
  if (candidates.length === 0) return [];
  const seenFingerprints = new Set(previousScenarios.map(normalizeScenarioFingerprint));

  // Lớp 1: Bộ lọc bất biến cứng theo ranh giới vị trí, mặt bằng ngoại trú & chống trùng lặp xuyên tuần
  const rulePassed = candidates.filter((q) => {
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

    if (profile.primaryGroup === "sieu_am" || profile.primaryGroup === "ecg" || profile.primaryGroup === "noi_soi_tmh") {
      if (text.includes("van lam nhu thang truoc")) {
        return false;
      }
    }

    return true;
  });

  if (rulePassed.length === 0) return [];

  // Lớp 2: Hội đồng Kiểm duyệt 6 Chuyên gia Độc lập chạy song song trên AI Tầng 1 Local (qwen3, 0đ, timeout 12s)
  // Tính chỉ số đồng thuận nội dung I-CVI (thang 1..4 chuẩn Lynn 1986 / Polit & Beck 2006):
  // - 3 Chuyên gia Lõi (bắt buộc đều chấm >= 3): (1) Điều dưỡng trưởng lâu năm, (2) Bác sĩ Phòng KHNV, (3) Chuyên gia MCQ/SJT
  // - 3 Chuyên gia Liên ngành: (4) QLCL & An toàn người bệnh (IPSG), (5) Tâm lý Giao tiếp Y khoa, (6) Giảng viên Điều dưỡng chuyên khung Patricia Benner
  // - Tiêu chuẩn thông qua: I-CVI >= 0.83 (>= 5/6 chuyên gia chấm 3-4/4) VÀ cả 3 chuyên gia lõi đều chấm >= 3.
  try {
    const listText = rulePassed
      .map(
        (q, idx) =>
          `[${idx}] (${q.positionName}): ${q.scenario}\n` +
          q.options
            .map((o, oi) => `   (${oi + 1}) ${o.text}`)
            .join("\n"),
      )
      .join("\n\n");

    const scoreInstruction =
      "Chấm điểm từng câu theo thang 1-4 chuẩn CVI (1=Không đạt, 2=Cần sửa nhiều, 3=Đạt/phù hợp, 4=Rất phù hợp & xuất sắc). " +
      `Chỉ trả về một JSON Array gồm đúng ${rulePassed.length} số nguyên (1..4) theo đúng thứ tự [0..${rulePassed.length - 1}], KHÔNG kèm giải thích.`;

    const experts: Array<{ id: string; isCore: boolean; systemPrompt: string }> = [
      {
        id: "head_nurse",
        isCore: true,
        systemPrompt:
          "Bạn là Điều dưỡng trưởng giàu kinh nghiệm lâu năm, nắm rõ từng ngóc ngách vận hành và mặt bằng phòng khám ngoại trú (Tiếp nhận ở xa Đo sinh hiệu; Dị ứng - Miễn dịch lầu 2 độc lập; ghép phòng cùng cụm khu vực; luồng chuyển sang CLS lấy máu/X-quang/siêu âm; sự cố máy siêu âm/HIS; báo động cấp cứu). " +
          "Hãy đánh giá tính thực tế, khả thi và loại bỏ mọi tình huống giả định không tồn tại ở ngoại trú. " +
          scoreInstruction,
      },
      {
        id: "khnv_doctor",
        isCore: true,
        systemPrompt:
          "Bạn là Bác sĩ Phòng Kế hoạch Nghiệp vụ (KHNV) phòng khám ngoại trú. " +
          "Hãy thẩm định nội dung chuyên môn, pháp lý y tế (Bộ tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM v2.0 theo CV 3120/SYT-NVY, Nghị định 96/2023/NĐ-CP, TT 16/2018/TT-BYT KSNK, TT 20/2021/TT-BYT chất thải y tế, TT 25/2026/TT-BYT KSK định kỳ, QĐ 130/QĐ-BYT BHYT, TT 18/2022 giấy nghỉ hưởng BHXH, TT 32/2023 phạm vi hành nghề, TT 51/2017 phản vệ, TT 43/2018 sự cố y khoa) và ĐÚNG CHỨC NĂNG NHIỆM VỤ điều dưỡng theo đúng vị trí (không vượt thẩm quyền bác sĩ; KHNV không can thiệp lâm sàng trực tiếp hằng ngày; Tiếp nhận không tư vấn thuốc/đo sinh hiệu; Đo sinh hiệu không lấy máu/thủ thuật). " +
          scoreInstruction,
      },
      {
        id: "mcq_psychometrician",
        isCore: true,
        systemPrompt:
          "Bạn là Chuyên gia Đo lường & Đánh giá Giáo dục Y khoa chuyên về tiêu chuẩn đặt câu hỏi MCQ / SJT. " +
          "Hãy thẩm định chất lượng kỹ thuật câu hỏi: thân câu (stem) rõ ràng không nhập nhằng; 5 phương án cân bằng độ dài (~20-32 từ/phương án, không để 1 phương án dài vượt trội); văn phong trung lập chuyên nghiệp, KHÔNG lộ manh mối (cueing), hoàn toàn KHÔNG có đáp án đúng nhất lộ liễu hay đáp án khác biệt/tiêu cực thô thiển. " +
          scoreInstruction,
      },
      {
        id: "patient_safety_qa",
        isCore: false,
        systemPrompt:
          "Bạn là Chuyên gia Quản lý Chất lượng Bệnh viện & An toàn Người bệnh (QLCL / IPSG). " +
          "Hãy thẩm định khía cạnh Bộ tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM Phiên bản 2.0 (23 tiêu chí / 297 tiểu mục theo CV 3120/SYT-NVY), 6 mục tiêu An toàn người bệnh quốc tế (IPSG), KSNK & xử trí phơi nhiễm (TT 16/2018/TT-BYT), phân loại chất thải y tế tại nguồn (TT 20/2021/TT-BYT), kiểm định thiết bị (NĐ 96/2023/NĐ-CP), văn hóa báo cáo sự cố tự nguyện không đổ lỗi (TT 43/2018/TT-BYT) và tư duy cải tiến PDCA. " +
          scoreInstruction,
      },
      {
        id: "medical_communication",
        isCore: false,
        systemPrompt:
          "Bạn là Chuyên gia Tâm lý Giao tiếp Y khoa & Trải nghiệm Người bệnh. " +
          "Hãy thẩm định tính nhân văn, thấu cảm (HEART/AIDET/Teach-Back), bảo mật thông tin nhạy cảm, kỹ năng hạ nhiệt bức xúc người bệnh/người nhà, phối hợp đội nhóm (TeamSTEPPS) và bảo đảm các lựa chọn không mang giọng điệu phán xét hay giáo điều. " +
          scoreInstruction,
      },
      {
        id: "benner_lecturer",
        isCore: false,
        systemPrompt:
          "Bạn là Giảng viên Điều dưỡng Đại học chuyên sâu về khung năng lực Patricia Benner ('From Novice to Expert', 5 bậc từ Tập sự đến Chuyên gia). " +
          "Hãy thẩm định xem 5 phương án trả lời có phản ánh sự phân tầng tư duy lâm sàng/điều phối mượt mà, chuẩn học thuật từ Bậc 1 đến Bậc 5 mà không bị viết kiểu đúng/sai nhị nguyên hay gãy bậc hay không. " +
          scoreInstruction,
      },
    ];

    const sharedAuditUser =
      `Vị trí nhân sự đang đánh giá: ${profile.primaryPositionName} (nhóm ${profile.primaryGroup}).\n` +
      `Danh sách ${rulePassed.length} câu hỏi cần chấm điểm CVI (1..4):\n${listText}\n` +
      `Trả về JSON Array gồm đúng ${rulePassed.length} số nguyên (1..4), ví dụ: [${rulePassed.map(() => 4).join(", ")}].`;

    const rawResponses = await Promise.all(
      experts.map((ex) => callLocalTier1AI(ex.systemPrompt, sharedAuditUser, "qwen3", 12000)),
    );

    const parsedScores = rawResponses.map((raw) => {
      const arr = raw ? extractJsonArray(raw) : null;
      if (!Array.isArray(arr) || arr.length !== rulePassed.length) return null;
      const nums = arr.map((v) => {
        if (typeof v === "number") return v;
        if (typeof v === "object" && v !== null && "score" in v) {
          return Number((v as { score: unknown }).score);
        }
        return Number(v);
      });
      if (nums.some((n) => !Number.isFinite(n) || n < 1 || n > 4)) return null;
      return nums;
    });

    const respondedCount = parsedScores.filter((s) => s !== null).length;
    if (respondedCount > 0) {
      const approved = rulePassed.filter((_, qIdx) => {
        let agree = 0;
        let total = 0;
        let coreAllApproved = true;

        for (let eIdx = 0; eIdx < experts.length; eIdx++) {
          const scores = parsedScores[eIdx];
          if (!scores) continue;
          total++;
          const score = scores[qIdx];
          if (score >= 3) {
            agree++;
          } else if (experts[eIdx].isCore) {
            coreAllApproved = false;
          }
        }

        if (total === 0) return true;
        const iCvi = agree / total;
        // Chuẩn CVI hội đồng 6 chuyên gia: I-CVI >= 0.83 (>= 5/6 đồng thuận) và 3 chuyên gia lõi cùng duyệt
        return coreAllApproved && iCvi >= 0.83;
      });
      return approved;
    }
  } catch {
    // Nếu AI giám sát bận/timeout, giữ nguyên tập đã qua Lớp 1 cứng
  }

  return rulePassed;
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
  },
): Promise<{ questions: CompetencyQuestion[]; generatedBy: string }> {
  const previousScenarios = options?.previousScenarios || [];
  const projectDirection = options?.projectDirection;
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
    "(8) Lồng ghép tự nhiên các tiêu chí chất lượng phòng khám đa khoa của Sở Y tế TP.HCM (Phiên bản 2.0 — 23 tiêu chí theo CV 3120/SYT-NVY) và Bộ Y tế (NĐ 96/2023/NĐ-CP kiểm định thiết bị & GPHN, TT 16/2018/TT-BYT KSNK/vô khuẩn/xử trí phơi nhiễm, TT 20/2021/TT-BYT phân loại chất thải y tế tại nguồn, công khai giá/quy trình).";

  const isExternalGeneral = profile.primaryGroup === "dieu_duong_tong_quat";
  const coreFocusList = POSITION_GROUP_CORE_FOCUS[profile.primaryGroup];
  const coreFocusBlock = coreFocusList
    ? `\n- Trọng tâm nghiệp vụ ĐẶC THÙ bắt buộc xoay quanh:\n${coreFocusList.map((t) => `  + ${t}`).join("\n")}`
    : "";
  const multiPosNote = isExternalGeneral
    ? "\n- LƯU Ý ĐỐI TƯỢNG ĐIỀU DƯỠNG TỔNG QUÁT (NGOÀI PK): Đây là những người CÓ BẰNG CẤP ĐIỀU DƯỠNG nhưng hiện tại KHÔNG làm công việc chuyên môn điều dưỡng trong phòng khám. MỤC ĐÍCH KHẢO SÁT là khơi gợi, tìm lại nơi họ TÌNH YÊU NGHỀ ĐIỀU DƯỠNG và đánh thức KHẢ NĂNG QUAY LẠI ĐÚNG LĨNH VỰC ĐÃ ĐƯỢC ĐÀO TẠO trong tương lai. Tuyệt đối KHÔNG hỏi quy trình nội bộ phòng khám (HIS, BHYT, phòng cụ thể) và KHÔNG dùng giọng kiểm tra đánh đố gây áp lực quên tay nghề; thay vào đó hãy dùng tông giọng ấm áp, nhân văn, truyền cảm hứng gắn với chăm sóc người bệnh, sơ cứu ban đầu, giao tiếp thấu cảm (AIDET/Teach-Back), kết nối đồng nghiệp điều dưỡng và sự sẵn sàng từng bước tái hội nhập nghề."
    : profile.hasMultiPositionShifts
      ? "\n- LƯU Ý KIÊM NHIỆM, HỖ TRỢ LIÊN PHÒNG & SỰ CỐ Y KHOA: Nhân sự này thường xuyên KIÊM NHIỀU VỊ TRÍ trong cùng 1 buổi -> bắt buộc có tình huống thực tế về xử lý ưu tiên/chống trùng giờ BHXH khi kiêm nhiệm, tinh thần chủ động hỗ trợ nhau giữa các phòng khi một phòng quá tải, VÀ quy trình xử lý/báo cáo khi phát hiện sự cố liên quan đến người bệnh/chuyên môn (TT 43/2018/TT-BYT)."
      : "\n- LƯU Ý KIÊM NHIỆM, HỖ TRỢ LIÊN PHÒNG & SỰ CỐ Y KHOA: Lồng ghép tình huống thực tế về kiêm nhiều vị trí trong 1 buổi, tinh thần hỗ trợ nhau giữa các phòng khi một phòng quá tải, VÀ quy trình xử lý/báo cáo khi phát hiện sự cố liên quan đến người bệnh/chuyên môn (TT 43/2018/TT-BYT).";

  const hotspotsBlock =
    !isExternalGeneral && weeklyHotspots.length > 0
      ? `\n- TÌNH HUỐNG THỰC TẾ PHÁT SINH TRONG TUẦN DO QUẢN LÝ GHI NHẬN (ƯU TIÊN CAO NHẤT — hãy sử dụng chính các dữ kiện thực tế này để chuyển hóa thành 2–4 câu hỏi ĐỜI THỰC, TỰ NHIÊN, GẦN GŨI với ngôn ngữ và nhịp làm việc hằng ngày tại phòng khám, ẩn danh hoàn toàn cá nhân/phòng cụ thể, TUYỆT ĐỐI tránh viết rập khuôn hay lý thuyết sách vở):\n${weeklyHotspots.map((h) => `  * ${h}`).join("\n")}`
      : "";
  const quarterlyGoalBlock = isExternalGeneral
    ? "\n- MỤC TIÊU NHÓM ĐIỀU DƯỠNG TỔNG QUÁT (NGOÀI PK): Khơi lại tình yêu nghề điều dưỡng, giữ ấm bản sắc chăm sóc người bệnh, xóa bỏ tâm lý e ngại 'lâu không làm lâm sàng sợ quên tay nghề' và đánh giá/nuôi dưỡng khả năng từng bước quay lại đúng lĩnh vực điều dưỡng đã được đào tạo trong tương lai."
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

  const adaptabilityBlock =
    !isExternalGeneral && adaptabilityList.length > 0
      ? `\n- MẢNG ĐÁNH GIÁ ĐA VỊ TRÍ (TÍNH THÍCH ỨNG) DO CHỦ DỰ ÁN CHỈ ĐỊNH: ${adaptabilityList
          .map((t) => `"${t.positionName}" (mức khởi điểm Bậc ${t.bennerLevel ?? 1.5}/5)`)
          .join(", ")} -> BẮT BUỘC phân bổ khoảng ${maxAdaptability} tình huống thực tế (xoay xở khi tăng cường/kiêm nhiệm đột xuất, chuyển đổi bối cảnh nhanh, phối hợp liên phòng, xử lý khi chưa quen nhịp) để đánh giá TÍNH THÍCH ỨNG của nhân sự với các vị trí này.`
      : "";
  const sustainabilityBlock =
    !isExternalGeneral && sustainabilityList.length > 0
      ? `\n- MẢNG CHUYÊN SÂU (KHẢ NĂNG BỀN VỮNG TRONG TƯƠNG LAI) DO CHỦ DỰ ÁN CHỈ ĐỊNH: ${sustainabilityList
          .map((t) => `"${t.positionName}" (mốc hiện tại Bậc ${t.bennerLevel ?? profile.currentBennerLevel ?? 2.5}/5)`)
          .join(", ")} -> BẮT BUỘC phân bổ khoảng ${maxSustainability} tình huống thực chiến có chiều sâu (làm chủ chuyên môn phức tạp, duy trì ổn định dưới áp lực kéo dài/chống kiệt sức, chủ động chuẩn hóa quy trình/cải tiến PDCA, kèm cặp đồng nghiệp mới và gắn bó dài hạn) để đánh giá KHẢ NĂNG BỀN VỮNG với các vị trí này trong tương lai.`
      : "";
  const crossTrainBlock = `${adaptabilityBlock}${sustainabilityBlock}`;
  const cskhFocusBlock =
    !isExternalGeneral && profile.cskhFocus
      ? `\n- MẢNG TRỌNG TÂM MỚI: CHĂM SÓC KHÁCH HÀNG (CSKH TRƯỚC & TRONG KHÁM DO ĐIỀU DƯỠNG THỰC HIỆN) -> BẮT BUỘC lồng ghép ít nhất 2 tình huống thực chiến về đón tiếp chủ động, nhận diện khách cần ưu tiên/lo âu, điều phối giảm thời gian chờ và cập nhật thông tin minh bạch (phù hợp đúng ranh giới vị trí "${profile.primaryPositionName}").`
      : "";
  const bhytFocusBlock =
    !isExternalGeneral && profile.bhytFocus
      ? `\n- MẢNG TRỌNG TÂM BHYT (CHUYÊN MÔN ĐIỀU DƯỠNG & LIÊN KẾT PHỐI HỢP PHÒNG NGỪA/XỬ LÝ XUẤT TOÁN) -> BẮT BUỘC lồng ghép 1–2 tình huống thực chiến về kiểm soát điều kiện/chứng từ BHYT theo góc nhìn chuyên môn (QĐ 130/QĐ-BYT, TT 32/2023, NĐ 96/2023, TT 18/2022) và liên kết phối hợp với tổ BHYT/KHNV khi có cảnh báo xuất toán hoặc ghi nhận sai sót liên quan đến điều dưỡng (phù hợp đúng ranh giới vị trí "${profile.primaryPositionName}").`
      : "";
  const currentLevelBlock = `\n- MỨC NĂNG LỰC HIỆN TẠI CỦA NHÂN SỰ TẠI VỊ TRÍ CHÍNH: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel}/5 (Patricia Benner) -> Điều chỉnh độ phức tạp tình huống phù hợp với bậc hiện tại và nhích lên 0.5–1 bậc để kéo năng lực tăng dần qua từng tuần.`;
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

  const userPrompt = isExternalGeneral
    ? `Hãy tạo 8 tình huống thực tế CHUYÊN MÔN NGHIỆP VỤ ĐIỀU DƯỠNG TỔNG QUÁT bằng tiếng Việt cho điều dưỡng tham gia chương trình phát triển bản thân:
- Định hướng: ${profile.primaryPositionName} (mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Trọng tâm bổ trợ: ${profile.adjacentPositionNames.join(", ")}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${multiPosNote}${quarterlyGoalBlock}${projectDirectionBlock}${antiRepeatBlock}`
    : `Hãy tạo 8 tình huống thực tế phòng khám ngoại trú bằng tiếng Việt cho điều dưỡng:
- Vị trí chính: ${profile.primaryPositionName} (${profile.primaryHours} giờ tích lũy, mốc Benner hiện tại: Bậc ${profile.currentBennerLevel ?? profile.anchorBennerLevel})
- Các vị trí lân cận: ${profile.adjacentPositionNames.join(", ")}
- Lĩnh vực hỗ trợ: ${profile.supportPositionNames.join(", ")}${coreFocusBlock}${currentLevelBlock}${multiPosNote}${hotspotsBlock}${quarterlyGoalBlock}${projectDirectionBlock}${crossTrainBlock}${cskhFocusBlock}${bhytFocusBlock}${antiRepeatBlock}`;

  const fullUserPrompt = `${userPrompt}
- 2 miền năng lực cần ưu tiên thúc đẩy tuần này: ${plan.weakDomains.map((d) => `${d} (${COMPETENCY_DOMAINS[d].fullLabel})`).join(" và ")}
- Tri thức Tập san Điều dưỡng chính thống cần lồng ghép:
${magazineDigest}

Yêu cầu JSON Array gồm đúng 8 phần tử, mỗi phần tử có cấu trúc:
{
  "domainCode": "C1" | "C2" | "C3" | "P1" | "P2" | "P3",
  "positionScope": "primary" | "adjacent" | "support",
  "positionName": "Tên vị trí hoặc lĩnh vực chuyên môn cụ thể",
  "scenario": "Tình huống thực tế ngắn gọn 2-3 câu",
  "prompt": "Câu hỏi mở trung lập",
  "sourceRef": "Nguồn tham khảo chính thống (SYT TP.HCM v2.0 CV 3120/SYT-NVY, NĐ 96/2023, TT 16/2018, TT 20/2021, TT 25/2026, TT 32/2023, TT 51/2017, TT 43/2018, WHO, SBAR, Tập san...)",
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
- Tri thức Tập san Điều dưỡng chính thống cần lồng ghép:
${magazineDigest}

Yêu cầu JSON Array gồm đúng 8 phần tử MỚI HOÀN TOÀN (mỗi miền trong [${remainingDomains.join(", ")}] 2 câu, phân tầng độ khó sát năng lực hiện tại), cấu trúc:
{
  "domainCode": "C1" | "C2" | "C3" | "P1" | "P2" | "P3",
  "positionScope": "primary" | "adjacent" | "support",
  "positionName": "Tên vị trí hoặc lĩnh vực chuyên môn cụ thể",
  "scenario": "Tình huống thực tế ngắn gọn 2-3 câu",
  "prompt": "Câu hỏi mở trung lập",
  "sourceRef": "Nguồn tham khảo chính thống (SYT TP.HCM v2.0 CV 3120/SYT-NVY, NĐ 96/2023, TT 16/2018, TT 20/2021, TT 25/2026, TT 32/2023, TT 51/2017, TT 43/2018, WHO, SBAR, Tập san...)",
  "options": [
    { "bennerLevel": 1, "text": "..." },
    { "bennerLevel": 2, "text": "..." },
    { "bennerLevel": 3, "text": "..." },
    { "bennerLevel": 4, "text": "..." },
    { "bennerLevel": 5, "text": "..." }
  ]
}`;

  // Chạy song song 2 lượt AI Tầng 1 Local (8 + 8 = 16 câu mới/tuần, 0đ) + 1 câu chiến lược
  const [aiRaw1, aiRaw2, strategicQuestion] = await Promise.all([
    callLocalTier1AI(systemPrompt, fullUserPrompt, "qwen3", 28000),
    callLocalTier1AI(systemPrompt, fullUserPromptBatch2, "qwen3", 28000),
    generateStrategicQuestionWithAI(profile, weekKey),
  ]);
  const parsedArr1 = aiRaw1 ? extractJsonArray(aiRaw1) : null;
  const parsedArr2 = aiRaw2 ? extractJsonArray(aiRaw2) : null;
  const rawAi1 = parsedArr1
    ? validateAndNormalizeAIQuestions(parsedArr1, weekKey, profile.staffId, 0)
    : [];
  const rawAi2 = parsedArr2
    ? validateAndNormalizeAIQuestions(parsedArr2, weekKey, profile.staffId, rawAi1.length)
    : [];
  // Khử trùng lặp nội bộ giữa 2 batch trước khi đưa qua Hội đồng 6 Chuyên gia
  const batchSeen = new Set<string>();
  const rawAiQuestions = [...rawAi1, ...rawAi2].filter((q) => {
    const fp = normalizeScenarioFingerprint(q.scenario);
    if (!fp || batchSeen.has(fp)) return false;
    batchSeen.add(fp);
    return true;
  });
  const aiQuestions = await auditAndFilterRealisticQuestions(
    rawAiQuestions,
    profile,
    previousScenarios,
  );

  if (aiQuestions.length === 0) {
    const withStrategic = insertStrategicQuestionNaturally(
      fallbackPool.slice(0, plan.totalQuestions),
      strategicQuestion,
      weekKey,
      profile.staffId,
    );
    return {
      questions: withStrategic,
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

  const reindexed = insertStrategicQuestionNaturally(
    merged.slice(0, plan.totalQuestions),
    strategicQuestion,
    weekKey,
    profile.staffId,
  );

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

export interface ExpertEvaluationOpinion {
  expertName: string;
  assessedBennerLevel: number;
  strength: string;
  gap: string;
  nextWeekAction: string;
}

export interface SixExpertConsensusReport {
  respondedCount: number;
  medianBenner: number;
  consensusPercent: number;
  needsDirectObservation: boolean;
  opinions: ExpertEvaluationOpinion[];
  formattedManagerSummary: string;
}

/**
 * [QWEN3] Hội đồng Đánh giá Năng lực Hằng tuần gồm 6 Chuyên gia Độc lập (AI Tầng 1 Local qwen3, 0đ).
 * Chạy song song 6 chuyên gia đánh giá độc lập kết quả khảo sát + vòng đời phát triển theo chuỗi thời gian,
 * sau đó tổng hợp Chỉ số Đồng thuận liên giám khảo (Inter-Rater Consensus %) cho Quản lý.
 */
export async function evaluateCompetencyWith6ExpertPanel(params: {
  staffName: string;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  completedWeeksCount: number;
  answeredCount?: number;
  totalQuestions?: number;
}): Promise<SixExpertConsensusReport | null> {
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
  } = params;

  const jsonRule =
    'Chỉ trả về JSON Object thuần gồm đúng 4 khóa: {"assessedBennerLevel": number (1.0..5.0), "strength": "1 câu ngắn điểm sáng", "gap": "1 câu ngắn khoảng trống cần kèm", "nextWeekAction": "1 gợi ý cụ thể tuần tới"}, KHÔNG giải thích thừa.';

  const panelExperts: Array<{ name: string; systemPrompt: string }> = [
    {
      name: "Điều dưỡng trưởng Lâm sàng & Vận hành",
      systemPrompt:
        "Bạn là Điều dưỡng trưởng Lâm sàng & Điều phối Vận hành phòng khám ngoại trú. Đánh giá độc lập độ chín thực chiến tại vị trí trực, xử lý sự cố giờ cao điểm và độ sẵn sàng kiêm nhiệm/xoay vòng. " +
        jsonRule,
    },
    {
      name: "Bác sĩ Phòng KHNV & Pháp lý Y tế",
      systemPrompt:
        "Bạn là Bác sĩ Phòng Kế hoạch Nghiệp vụ (KHNV). Đánh giá độc lập mức độ tuân thủ quy chế chuyên môn, đúng chức năng nhiệm vụ điều dưỡng và an toàn pháp lý (SYT v2.0, TT 25/2026, QĐ 130 BHYT, TT 18/2022 BHXH, NĐ 96/2023). " +
        jsonRule,
    },
    {
      name: "Chuyên gia Khung Patricia Benner (Giảng viên)",
      systemPrompt:
        "Bạn là Giảng viên Điều dưỡng Đại học chuyên khung năng lực Patricia Benner (5 bậc Tập sự -> Chuyên gia). Định vị chính xác bậc Benner hiện tại của nhân sự và thiết kế bước kèm cặp 1-1 phù hợp tuần tới. " +
        jsonRule,
    },
    {
      name: "Chuyên gia QLCL & An toàn Người bệnh (IPSG)",
      systemPrompt:
        "Bạn là Chuyên gia Quản lý Chất lượng & An toàn Người bệnh (IPSG, KSNK TT 16/2018, Chất thải y tế TT 20/2021, Sự cố y khoa TT 43/2018, PDCA). Đánh giá độc lập năng lực nhận diện rủi ro sớm và tư duy cải tiến chất lượng. " +
        jsonRule,
    },
    {
      name: "Chuyên gia Tâm lý Nghề nghiệp & Giao tiếp Y khoa",
      systemPrompt:
        "Bạn là Chuyên gia Tâm lý Nghề nghiệp & Giao tiếp Y khoa (HEART/AIDET/Teach-Back, TeamSTEPPS, EQ). Đánh giá độc lập năng lực thấu cảm, bảo mật, phối hợp đội nhóm và động lực gắn bó lâu dài với nghề điều dưỡng. " +
        jsonRule,
    },
    {
      name: "Chuyên gia Dữ liệu Học tập & Hoạch định Nhân sự",
      systemPrompt:
        "Bạn là Chuyên gia Dữ liệu Học tập & Hoạch định Nhân sự Y tế (Longitudinal Competency Analytics). Đánh giá vòng đời phát triển theo chuỗi thời gian (so sánh kỳ này vs kỳ trước, độ ổn định phong độ) và đề xuất lộ trình nâng bậc/đào tạo chéo dài hạn. " +
        jsonRule,
    },
  ];

  const evalUserPrompt = `Hồ sơ khảo sát tuần của nhân sự:
- Họ tên: ${staffName} | Vị trí chính: ${primaryPositionName} | Lân cận: ${adjacentPositionNames.join(", ")}
- Vòng đời phát triển: đã hoàn thành ${completedWeeksCount} kỳ${answeredCount && totalQuestions ? ` (kỳ này trả lời ${answeredCount}/${totalQuestions} câu)` : ""}
- Radar hiện tại (1.0-5.0): ${JSON.stringify(currentRadar)}
- Radar kỳ trước: ${prevRadar ? JSON.stringify(prevRadar) : "Chưa có (kỳ khởi điểm)"}
- 2 miền cần thúc đẩy: ${weakDomains.join(", ")}

Hãy đưa ra đánh giá độc lập theo đúng chuyên môn của bạn.`;

  try {
    const raws = await Promise.all(
      panelExperts.map((ex) => callLocalTier1AI(ex.systemPrompt, evalUserPrompt, "qwen3", 14000)),
    );

    const opinions: ExpertEvaluationOpinion[] = [];
    for (let i = 0; i < panelExperts.length; i++) {
      const raw = raws[i];
      if (!raw) continue;
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start < 0 || end <= start) continue;
      try {
        const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<ExpertEvaluationOpinion>;
        const lvl = Number(parsed.assessedBennerLevel);
        if (!Number.isFinite(lvl) || lvl < 1 || lvl > 5) continue;
        opinions.push({
          expertName: panelExperts[i].name,
          assessedBennerLevel: Math.round(lvl * 10) / 10,
          strength: String(parsed.strength || "").trim(),
          gap: String(parsed.gap || "").trim(),
          nextWeekAction: String(parsed.nextWeekAction || "").trim(),
        });
      } catch {
        // Bỏ qua nếu 1 chuyên gia trả về JSON không hợp lệ
      }
    }

    if (opinions.length === 0) return null;

    const sortedLevels = opinions.map((o) => o.assessedBennerLevel).sort((a, b) => a - b);
    const mid = Math.floor(sortedLevels.length / 2);
    const medianBenner =
      sortedLevels.length % 2 === 1
        ? sortedLevels[mid]
        : Math.round(((sortedLevels[mid - 1] + sortedLevels[mid]) / 2) * 10) / 10;

    const agreedWithMedian = opinions.filter(
      (o) => Math.abs(o.assessedBennerLevel - medianBenner) <= 0.5,
    ).length;
    const consensusPercent = Math.round((agreedWithMedian / opinions.length) * 100);
    const spread = sortedLevels[sortedLevels.length - 1] - sortedLevels[0];
    const needsDirectObservation = spread > 0.8 || consensusPercent < 67;

    const topStrengths = opinions
      .map((o) => o.strength)
      .filter(Boolean)
      .slice(0, 2)
      .join(" ");
    const topActions = opinions
      .map((o) => o.nextWeekAction)
      .filter(Boolean)
      .slice(0, 2)
      .join(" ");

    const formattedManagerSummary =
      `[Hội đồng Đánh giá 6 Chuyên gia (${opinions.length}/6 phản hồi) • Đồng thuận ${consensusPercent}% • Trung vị Bậc ${medianBenner.toFixed(1)}/5` +
      `${needsDirectObservation ? " • Lưu ý: có chênh lệch góc nhìn, đề xuất quản lý quan sát trực tiếp ca trực" : ""}] ` +
      `${topStrengths ? `Điểm sáng đồng thuận: ${topStrengths} ` : ""}` +
      `${topActions ? `Lộ trình tuần tới: ${topActions}` : ""}`.trim();

    return {
      respondedCount: opinions.length,
      medianBenner,
      consensusPercent,
      needsDirectObservation,
      opinions,
      formattedManagerSummary,
    };
  } catch {
    return null;
  }
}

export interface PersonalReportSummary {
  weekKey: string;
  radar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isPartial: boolean;
  isDraft: boolean;
  aiNarrativeNurse: string;
  highlights: string[];
  completionBenefitNote: string | null;
  completedAt: string;
}

/**
 * [QWEN3] Dựng nhanh điểm sáng cá nhân & thông điệp khích lệ hoàn thiện bộ khảo sát (0đ, < 2ms).
 * Tuyệt đối không hiển thị con số điểm hay bậc Benner 1-5 cho điều dưỡng.
 */
export function buildPersonalReportInsights(params: {
  staffName: string;
  primaryPositionName: string;
  currentRadar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isDraft?: boolean;
}): {
  highlights: string[];
  completionBenefitNote: string | null;
  instantNarrativeNurse: string;
} {
  const {
    staffName,
    primaryPositionName,
    currentRadar,
    prevRadar,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions,
    isDraft = false,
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

  const highlights: string[] = [];
  if (coveredDomains.length > 0) {
    highlights.push(
      `Điểm sáng bước đầu: Nổi bật ở khía cạnh ${COMPETENCY_DOMAINS[strongestCovered].fullLabel.toLowerCase()} tại vị trí ${primaryPositionName}.`,
    );
  }
  if (mostImproved) {
    highlights.push(
      `Dấu ấn tiến triển: Góc nhìn về ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()} có bước mở rộng rõ rệt so với giai đoạn trước.`,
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
    ? `Cảm ơn ${staffName} đã dành thời gian chia sẻ ${answeredCount}/${safeTotal} tình huống thực tế tại vị trí ${primaryPositionName}! ${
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
      ? `Cảm ơn ${staffName} đã hoàn thành trọn vẹn kỳ khảo sát cuối tuần tại vị trí ${primaryPositionName}! So với giai đoạn trước, góc nhìn thực hành của bạn${mostImproved ? ` — đặc biệt ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}` : ""} — đang ngày càng chủ động và bao quát hơn trên cả 6 miền năng lực.`
      : `Cảm ơn ${staffName} đã hoàn thành trọn vẹn kỳ khảo sát khởi điểm tại vị trí ${primaryPositionName}! Biểu đồ Radar hôm nay ghi lại bức tranh đầy đủ cả 6 miền năng lực của bạn — nổi bật ở sự chủ động trong ${COMPETENCY_DOMAINS[strongestCovered].fullLabel.toLowerCase()}.`;

  return {
    highlights,
    completionBenefitNote,
    instantNarrativeNurse,
  };
}

/**
 * Sinh nhận xét diễn tiến theo thời gian bằng AI nội viện Tầng 1:
 * - Bản điều dưỡng: Ấm áp, ghi nhận, chỉ nói về diễn tiến mở rộng góc nhìn (KHÔNG điểm số); nhận thức mức độ hoàn thành.
 * - Bản quản lý: Phân tích chuyên sâu 6 miền + Đồng thuận Hội đồng 6 Chuyên gia Độc lập.
 */
export async function generateLongitudinalNarrativeWithAI(params: {
  staffName: string;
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
}): Promise<{ aiNarrativeNurse: string; aiInsightManager: string }> {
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
      ? `Cảm ơn ${staffName} đã dành thời gian cuối tuần đồng hành cùng NurseFlow! So với giai đoạn trước, góc nhìn thực hành của bạn tại vị trí ${primaryPositionName}${mostImproved ? ` — đặc biệt ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}` : ""} — đang ngày càng chủ động và bao quát hơn. Trong tuần làm việc tới, khi có dịp phối hợp với ${adjLabel}, bạn có thể thử quan sát thêm những tình huống liên quan đến ${weakLabels.toLowerCase()} để vùng năng lực trên biểu đồ Radar tiếp tục mở rộng tự nhiên nhé!`
      : `Cảm ơn ${staffName} đã hoàn thành kỳ khảo sát khởi điểm tại vị trí ${primaryPositionName}! Biểu đồ Radar hôm nay ghi lại bức tranh góc nhìn thực hành đầu tiên của bạn — nổi bật ở sự chủ động trong ${COMPETENCY_DOMAINS[strongestDomain].fullLabel.toLowerCase()}. Từ những cuối tuần sau, biểu đồ sẽ hiển thị thêm lớp đối chiếu theo thời gian để bạn nhìn rõ hành trình trưởng thành của chính mình qua từng tuần.`;

  const coverageTagManager = isPartial
    ? ` [Khảo sát bán phần: ${answeredCount ?? "?"}/${totalQuestions ?? "?"} câu, phủ ${coveredDomains.length}/6 miền${missingDomains.length > 0 ? `, thiếu ${missingDomains.join(", ")}` : ""}]`
    : "";

  const fallbackManager = `Nhân sự ${staffName} (vị trí chính: ${primaryPositionName}, đã hoàn thành ${completedWeeksCount} kỳ)${coverageTagManager}: Nổi bật ở ${COMPETENCY_DOMAINS[strongestDomain].shortLabel} (${currentRadar[strongestDomain].toFixed(1)}/5). Hai miền ưu tiên thúc đẩy tự động ở các tuần tới là ${weakDomains.map((d) => `${d} (${currentRadar[d].toFixed(1)})`).join(", ")}. Gợi ý kèm cặp 1-1: lồng ghép trao đổi nhanh ca thực tế giữa ${primaryPositionName} và ${adjLabel}.`;

  const systemPrompt =
    "Bạn là chuyên gia phát triển đội ngũ điều dưỡng phòng khám ngoại trú. " +
    "Hãy trả về JSON Object thuần gồm đúng 2 khóa: \"nurse\" và \"manager\". " +
    "KHÓA \"nurse\": Viết 3-4 câu tiếng Việt ấm áp, khích lệ, nói về diễn tiến phát triển theo thời gian gắn vị trí làm việc; TUYỆT ĐỐI KHÔNG nhắc con số điểm, KHÔNG nhắc bậc 1-5, KHÔNG đánh giá đúng/sai. " +
    (isPartial
      ? "Do điều dưỡng mới hoàn thành một phần khảo sát, hãy trân trọng ghi nhận kết quả từ những câu đã làm và khéo léo, nhẹ nhàng giúp họ thấy rằng hoàn thành đầy đủ toàn bộ câu hỏi sẽ giúp biểu đồ Radar và báo cáo cá nhân phản ánh đầy đủ, chính xác hơn trên cả 6 miền năng lực (tuyệt đối không trách móc hay gây áp lực). "
      : "") +
    "KHÓA \"manager\": Viết 2-3 câu phân tích chuyên môn sắc gọn cho quản lý về xu hướng 6 miền, nêu rõ nếu dữ liệu là bán phần, và gợi ý kèm cặp 1-1.";

  const userPrompt = `Dữ liệu diễn tiến của điều dưỡng ${staffName}:
- Vị trí chính: ${primaryPositionName}; Lân cận: ${adjacentPositionNames.join(", ")}
- Số kỳ đã tham gia: ${completedWeeksCount}
- Mức độ hoàn thành kỳ này: ${hasCounts ? `${answeredCount}/${totalQuestions} câu` : "Đầy đủ"} (đã có dữ liệu ${coveredDomains.length}/6 miền${missingDomains.length > 0 ? `; chưa có dữ liệu kỳ này: ${missingDomains.map((d) => COMPETENCY_DOMAINS[d].shortLabel).join(", ")}` : ""})
- Radar hiện tại (1-5): ${JSON.stringify(currentRadar)}
- Radar giai đoạn trước: ${prevRadar ? JSON.stringify(prevRadar) : "Chưa có (kỳ đầu tiên)"}
- Miền cần tiếp tục thúc đẩy tuần sau: ${weakDomains.map((d) => `${d} - ${COMPETENCY_DOMAINS[d].fullLabel}`).join("; ")}`;

  const [aiRaw, panelReport] = await Promise.all([
    callLocalTier1AI(systemPrompt, userPrompt, "gemma4", 15000),
    evaluateCompetencyWith6ExpertPanel(params),
  ]);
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
          const baseManager =
            parsed.manager && parsed.manager.trim().length > 20
              ? parsed.manager.trim()
              : fallbackManager;
          return {
            aiNarrativeNurse: parsed.nurse.trim(),
            aiInsightManager: panelReport?.formattedManagerSummary
              ? `${panelReport.formattedManagerSummary}\n\n${baseManager}`
              : baseManager,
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
    orientationTargets = [],
    orientationMode = "explore",
    cskhFocus,
    bhytFocus = true,
    summaries,
    surveys,
    responses,
    projectDirection,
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

  const generatedAt = new Date().toISOString();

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

  // 3. Fallback rule-based chuẩn xác (dùng khi AI Local bận hoặc chưa đủ dữ liệu)
  const fallbackAptitudes: string[] = [];
  if (domainAverages.C1 >= 3.5 || cskhFocus) {
    fallbackAptitudes.push("Giao tiếp thấu cảm & chăm sóc trải nghiệm khách hàng (CSKH trước & trong khám)");
  }
  if (domainAverages.C2 >= 3.5) {
    fallbackAptitudes.push("Phối hợp liên khu vực & hỗ trợ đồng nghiệp linh hoạt");
  }
  if (domainAverages.P1 >= 3.5) {
    fallbackAptitudes.push(
      bhytFocus
        ? "Vững quy trình chuyên môn cốt lõi, kiểm soát chứng từ BHYT và thực hành an toàn"
        : "Vững quy trình chuyên môn cốt lõi và thực hành an toàn",
    );
  }
  if (domainAverages.P2 >= 3.5) {
    fallbackAptitudes.push("Tư duy quản lý chất lượng, điều phối vận hành & cải tiến (KHNV/QLCL)");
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
    summary:
      summaries.length === 0
        ? `${staffName} chưa có dữ liệu khảo sát hoàn tất. Hệ thống sẽ bắt đầu thu thập tín hiệu theo các mảng đã chọn (${[adaptNames.length > 0 ? `Thích ứng: ${adaptNames.join(", ")}` : "", sustNames.length > 0 ? `Chuyên sâu bền vững: ${sustNames.join(", ")}` : "", focusTags].filter(Boolean).join(" | ") || primaryPositionName}) trong 1–2 kỳ đầu.`
        : `Qua ${summaries.length} kỳ khảo sát, ${staffName} thể hiện điểm mạnh nổi trội ở ${topDomains.map((d) => COMPETENCY_DOMAINS[d].shortLabel).join(" & ") || "nền tảng chuyên môn"}. ${bestPos ? `Hiệu quả cao nhất ghi nhận tại ${bestPos.positionName} (${bestPos.avgScore}/5 trên ${bestPos.sampleCount} tình huống).` : ""}`,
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
      bhytFocus
        ? "Tiếp tục rèn phản xạ đối chiếu chỉ định/chứng từ BHYT và phối hợp kịp thời với tổ BHYT khi có cảnh báo nguy cơ xuất toán."
        : "Cân nhắc bật lại mảng BHYT nếu nhân sự tham gia trực tiếp quy trình có thanh toán BHYT tại phòng khám.",
    ],
  };

  if (summaries.length === 0) {
    return fallbackResult;
  }

  // 4. Gọi AI Tầng 1 Local (Qwen3, 0đ) để phân tích chuyên sâu như Hội đồng Chuyên gia
  const systemPrompt = `Bạn là Hội đồng Chuyên gia phát triển nhân lực điều dưỡng (gồm Điều dưỡng trưởng, Bác sĩ Phòng KHNV và Chuyên gia Quản trị Nhân sự Y tế) đang tham vấn riêng cho Chủ dự án.
Lưu ý quan trọng: "Đánh giá đa vị trí" (đánh giá tính thích ứng với các vị trí được chọn) và "Chuyên sâu" (đánh giá khả năng bền vững lâu dài với các vị trí được chọn trong tương lai) là 2 MẢNG ĐỘC LẬP, không phải 2 bước nối tiếp nhau.
Trả về DUY NHẤT JSON hợp lệ (tiếng Việt chuyên nghiệp, khách quan, súc tích):
{
  "summary": "2-3 câu tổng quan tố chất và triển vọng phát triển của nhân sự",
  "aptitudes": ["Tố chất 1", "Tố chất 2", "Tố chất 3"],
  "recommendedLongTermTrack": "1 câu khuyến nghị hướng phát triển phù hợp nhất",
  "adaptabilityAssessment": "1-2 câu đánh giá riêng về TÍNH THÍCH ỨNG với các vị trí đã chọn ở mảng Đánh giá đa vị trí",
  "sustainabilityAssessment": "1-2 câu đánh giá riêng về KHẢ NĂNG BỀN VỮNG TRONG TƯƠNG LAI với các vị trí đã chọn ở mảng Chuyên sâu",
  "actionableAdvice": ["Khuyến nghị 1 cho Chủ dự án", "Khuyến nghị 2 cho Chủ dự án"]
}`;

  const userPrompt = `Dữ liệu tổng hợp quá trình khảo sát của điều dưỡng ${staffName}:
- Vị trí chính hiện tại: ${primaryPositionName}
- Mảng 1 — Đánh giá đa vị trí (Tính thích ứng): ${adaptNames.join(", ") || "Chưa chọn"}
- Mảng 2 — Chuyên sâu (Khả năng bền vững tương lai): ${sustNames.join(", ") || "Chưa chọn"}
- Định hướng mảng CSKH trước & trong khám: ${cskhFocus ? "ĐANG BẬT" : "Chưa bật"}
- Định hướng mảng BHYT (chuyên môn & phối hợp phòng ngừa/xử lý xuất toán): ${bhytFocus ? "ĐANG BẬT" : "Đang tắt"}
- Số tuần khảo sát đã hoàn thành: ${summaries.length}
- Điểm trung bình 6 miền năng lực (thang 1-5): ${JSON.stringify(domainAverages)}
- Radar kỳ gần nhất: ${latestRadar ? JSON.stringify(latestRadar) : "Chưa có"}
- So sánh hiệu quả theo từng vị trí đã khảo sát: ${JSON.stringify(positionComparisons.slice(0, 6))}
- Định hướng Chủ dự án: ${projectDirection ? `${projectDirection.endGoal} | Trọng tâm: ${projectDirection.phaseFocus}` : "Chuẩn ngoại trú SYT v2.0 & CSKH"}`;

  const aiRaw = await callLocalTier1AI(systemPrompt, userPrompt, "qwen3", 18000);
  if (aiRaw) {
    const start = aiRaw.indexOf("{");
    const end = aiRaw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(aiRaw.slice(start, end + 1)) as Partial<typeof fallbackResult>;
        if (parsed.summary && parsed.summary.trim().length > 20) {
          const parsedAdaptability =
            typeof parsed.adaptabilityAssessment === "string" && parsed.adaptabilityAssessment.trim()
              ? parsed.adaptabilityAssessment.trim()
              : fallbackResult.adaptabilityAssessment;
          const parsedSustainability =
            typeof parsed.sustainabilityAssessment === "string" && parsed.sustainabilityAssessment.trim()
              ? parsed.sustainabilityAssessment.trim()
              : typeof parsed.readinessToSpecialize === "string" && parsed.readinessToSpecialize.trim()
                ? parsed.readinessToSpecialize.trim()
                : fallbackResult.sustainabilityAssessment;
          return {
            staffId,
            staffName,
            generatedAt,
            generatedBy: "qwen3-local",
            summary: parsed.summary.trim(),
            aptitudes:
              Array.isArray(parsed.aptitudes) && parsed.aptitudes.length > 0
                ? parsed.aptitudes.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
                : fallbackResult.aptitudes,
            positionComparisons: positionComparisons.slice(0, 6),
            recommendedLongTermTrack:
              typeof parsed.recommendedLongTermTrack === "string" && parsed.recommendedLongTermTrack.trim()
                ? parsed.recommendedLongTermTrack.trim()
                : fallbackResult.recommendedLongTermTrack,
            adaptabilityAssessment: parsedAdaptability,
            sustainabilityAssessment: parsedSustainability,
            readinessToSpecialize: parsedSustainability,
            actionableAdvice:
              Array.isArray(parsed.actionableAdvice) && parsed.actionableAdvice.length > 0
                ? parsed.actionableAdvice.map((x) => String(x).trim()).filter(Boolean).slice(0, 3)
                : fallbackResult.actionableAdvice,
          };
        }
      } catch {
        // rơi về fallback rule-based
      }
    }
  }

  return fallbackResult;
}
