import { GLOBAL_FORBIDDEN_KEYWORDS } from "@/lib/roadmap-store";
import type {
  RoadmapAdvisorAnalysis,
  RoadmapEmailMode,
  RoadmapProfile,
  StaffSurveyDigest,
} from "@/lib/roadmap-types";

/**
 * [QWEN3] Cố vấn AI Nội viện Tầng 1 cho Module Lộ trình Kín.
 * Tuân thủ tuyệt đối [P0-TIER1-ADVICE-REPORT-INVARIANT]:
 * - 100% chỉ gọi cụm AI nội viện (https://pnt.badt.vn/qwen4 hoặc /qwen).
 * - Tuyệt đối KHÔNG gọi Gemini/Claude/OpenAI Cloud.
 * - Khi AI nội viện tạm gián đoạn: tự động fallback sang bộ mẫu chuẩn hóa theo từng nhóm lộ trình.
 */

const AI_ENDPOINTS = {
  qwen3: process.env.PNT_QWEN4_URL || "https://pnt.badt.vn/qwen4/v1/chat/completions",
  gemma4: process.env.PNT_QWEN_URL || "https://pnt.badt.vn/qwen/v1/chat/completions",
};

const AI_MODELS = {
  qwen3: process.env.PNT_QWEN4_MODEL || "qwen4-35b-a3b",
  gemma4: process.env.PNT_QWEN_MODEL || "qwen2.5-7b",
};

export interface GeneratedRoadmapDraft {
  advisorAnalysis: RoadmapAdvisorAnalysis;
  subject: string;
  bodyText: string;
  leakWarnings: string[];
}

export function detectLeakWarnings(
  subject: string,
  bodyText: string,
  extraForbiddenKeywords: string[] = [],
): string[] {
  const combined = `${subject}\n${bodyText}`.toLowerCase();
  const allKeywords = Array.from(
    new Set(
      [...GLOBAL_FORBIDDEN_KEYWORDS, ...extraForbiddenKeywords]
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length >= 2),
    ),
  );

  return allKeywords.filter((kw) => combined.includes(kw));
}

async function callLocalTier1(
  systemPrompt: string,
  userPrompt: string,
  model: "qwen3" | "gemma4",
  timeoutMs = 28000,
): Promise<string | null> {
  const token = process.env.AI_API_TOKEN || "";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(AI_ENDPOINTS[model], {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: AI_MODELS[model],
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 2400,
        temperature: 0.5,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content =
      data?.choices?.[0]?.message?.content ??
      data?.response ??
      data?.message?.content ??
      data?.content ??
      "";
    return typeof content === "string" && content.trim().length > 0 ? content.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonBlock(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = cleaned.match(/```json\s*([\s\S]*?)```/i) ?? cleaned.match(/```\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildFallbackDraft(
  profile: RoadmapProfile,
  mode: RoadmapEmailMode,
  customInstruction: string,
): GeneratedRoadmapDraft {
  const now = new Date().toISOString();
  const shortName = profile.staffName.replace(/^ĐD\.?\s*/i, "").trim() || profile.staffName;
  const quotedSnippet = profile.latestSurveyNotes.trim()
    ? profile.latestSurveyNotes.trim().slice(0, 140)
    : "những điểm vướng thực tế trong quá trình vận hành gần đây";

  let subject = "";
  let bodyText = "";
  let recommendedNextStep = profile.nextStepHint;

  if (mode === "initial-survey") {
    if (profile.trackGroup === "senior-advisor") {
      subject = `Xin lắng nghe thêm góc nhìn kinh nghiệm thực tế từ chị/cô ${shortName} về vận hành điều dưỡng`;
      bodyText = `Chào chị/cô ${shortName},\n\nThời gian này em đang rà soát lại một số hoạt động vận hành và phối hợp hằng ngày của đội ngũ điều dưỡng nhằm giúp công việc tại các khu vực (nhất là giờ cao điểm và đợt KSK) chạy êm và đỡ áp lực hơn cho mọi người.\n\nVới kinh nghiệm nhiều năm gắn bó và am hiểu sâu về công tác quản lý, vận hành điều dưỡng của chị/cô, em rất trân quý nếu chị/cô dành chút thời gian rảnh chia sẻ nhanh giúp em vài góc nhìn thực tế ngay trong email này:\n\n1. Theo kinh nghiệm thực chiến của chị/cô, 2–3 yếu tố cốt lõi nào quyết định một ca khám/đợt KSK vận hành trơn tru mà các bạn điều dưỡng trẻ thường hay bỏ sót nhất?\n2. Khi gặp tình huống phát sinh khó xử giữa người bệnh, bác sĩ và điều dưỡng, nguyên tắc xử lý nào chị/cô thấy hiệu quả nhất?\n3. Nếu đơn vị muốn ghi lại một số bài học thực tế quý báu của các anh/chị đi trước làm tài liệu tham khảo nội bộ cho lớp trẻ, chị/cô thấy cách nào nhẹ nhàng và không mất thời gian nhất (trò chuyện ngắn 20–30 phút để nhóm trẻ tự ghi chép, hay xem lướt góp ý trên bản nháp có sẵn)?\n4. Trong thời gian tới, nếu thỉnh thoảng đơn vị có buổi trao đổi chuyên môn hoặc gặp tình huống vận hành khó cần xin góc nhìn người đi trước, chị/cô có thấy thoải mái khi tụi em kết nối hỏi nhanh lúc thuận tiện sức khỏe và thời gian không ạ?\n\nChị/cô cứ trả lời lúc nào thong thả nhất nhé ạ. Rất cảm ơn chị/cô!\n\nTrân trọng.`;
    } else if (profile.trackGroup === "management-bhyt") {
      subject = `Trao đổi nhanh về tối ưu quy trình & góc nhìn từ công tác theo dõi BHYT`;
      bodyText = `Chào ${shortName},\n\nĐợt này anh/chị đang tổng hợp ý kiến thực tế từ các anh chị em điều dưỡng để cải thiện quy trình phối hợp và giảm áp lực sai sót trong công việc hằng ngày.\n\nThời gian qua em theo dõi sát mảng giám sát hoạt động BHYT qua các lỗi sai sót nên có góc nhìn rất rõ. Em dành khoảng 5 phút trả lời trực tiếp email này giúp anh/chị 4 ý ngắn gọn nhé:\n\n1. Từ các lỗi sai sót BHYT em đang theo dõi, theo em 2–3 nguyên nhân gốc lặp đi lặp lại nhiều nhất đang nằm ở khâu nào của quy trình vận hành?\n2. Em thấy mảng kiểm soát sai sót hiện tại có điểm giao thoa nào cần phối hợp chặt hơn với khâu ghi hồ sơ KSK/Lầu 2 hay khâu nhập vật tư y tế thủ thuật để chặn lỗi ngay từ đầu?\n3. Nếu chuẩn hóa thành tờ hướng dẫn nhanh 1 trang để hạn chế sai sót hồ sơ/BHYT khi làm việc tốc độ cao hoặc hỗ trợ chéo nhau, em nghĩ nên ưu tiên làm khâu nào trước nhất?\n4. Trong thời gian tới (2026–2027), bản thân em mong muốn được rèn luyện hoặc phát triển sâu hơn theo hướng nào trong công việc (chuẩn hóa quy trình & chất lượng, phân tích dữ liệu, điều phối & quản lý điều dưỡng...)?\n\nCảm ơn em đã chia sẻ thẳng thắn nhé!\n\nThân mến.`;
    } else if (profile.trackGroup === "management-vtyt") {
      subject = `Trao đổi nhanh về tối ưu vận hành & góc nhìn từ công tác theo dõi VTYT thủ thuật`;
      bodyText = `Chào ${shortName},\n\nĐợt này anh/chị đang tổng hợp góc nhìn thực tế từ các vị trí nòng cốt để cải thiện quy trình vận hành và phối hợp hậu cần giữa các phòng khám, giúp mọi người làm việc chủ động hơn.\n\nEm đang trực tiếp theo dõi hoạt động nhập vật tư y tế (VTYT) cho các thủ thuật nên nắm rất chắc thực tế tại các phòng. Em dành khoảng 5 phút trả lời trực tiếp email này giúp anh/chị 4 ý ngắn nhé:\n\n1. Trong quá trình theo dõi nhập VTYT cho các thủ thuật hiện tại, em thấy khâu nào đang dễ phát sinh vướng mắc nhất (thiếu/lệch định mức, đồng bộ giữa các phòng liên chuyên khoa hay bàn giao)?\n2. Theo em, để việc theo dõi VTYT thủ thuật vừa gọn nhẹ cho điều dưỡng tại phòng, vừa khớp chặt quy định thanh toán BHYT, mình nên cải tiến cách phối hợp như thế nào?\n3. Nếu xây dựng bảng chuẩn ngắn gọn (1 trang) về dụng cụ/VTYT cho các vị trí thủ thuật hoặc lấy mẫu (như Sản Phụ khoa, ECG...), em nghĩ cần nhấn mạnh điểm nào nhất để người trực thay không lúng túng?\n4. Nhìn về chặng đường sắp tới (2026–2027), em đang quan tâm phát triển năng lực bản thân theo hướng nào nhất (quản trị nguồn lực & tối ưu vận hành, chuẩn hóa quy trình, kỹ năng điều phối & quản lý điều dưỡng...)?\n\nCảm ơn em rất nhiều!\n\nThân mến.`;
    } else {
      subject = `Lấy ý kiến nhanh về hỗ trợ công việc & tài liệu hướng dẫn ngắn khu vực Lầu 2 / KSK`;
      bodyText = `Chào ${shortName},\n\nNhằm giúp công việc tại khu vực Lầu 2 và các đợt Khám sức khỏe (KSK) vận hành nhẹ nhàng hơn — đặc biệt để anh chị em dễ dàng hỗ trợ nhau khi đoàn KSK đông hoặc khi có người nghỉ phép — anh/chị đang rà soát lại các điểm cần chuẩn hóa thành tờ hướng dẫn nhanh 1 trang.\n\nEm dành giúp anh/chị 3–5 phút trả lời ngay trong email này nhé (chỉ để hiểu đúng nhu cầu thực tế, không phải đánh giá cá nhân đâu nha):\n\n1. Mức độ quen tay hiện tại của em ở 6 vị trí sau (ghi số 1 = Chưa từng làm | 2 = Biết sơ, cần kèm | 3 = Làm độc lập tốt | 4 = Thành thạo, hướng dẫn được):\n- Vị trí Mắt (đo thị lực cho KSK): ___\n- Vị trí Răng (hỗ trợ BS ghi sơ đồ 32 răng FDI trên FPT HIS): ___\n- Vị trí Sản Phụ khoa KSK (lấy PARA, chu kỳ kinh, phụ lấy mẫu phết TB CTC, tư vấn HPV): ___\n- Đo ECG (tế nhị, tránh nhiễu tín hiệu): ___\n- Đo Sinh hiệu (đảm bảo thời gian nghỉ, tránh căng bàng quang, hội chứng áo choàng trắng): ___\n- Điều phối luồng & rà soát hồ sơ KSK (sắp thứ tự siêu âm – đo HA, giãn tải cục bộ): ___\n\n2. Ở các vị trí mức 1–2, chi tiết nào khiến em ngại nhất nếu phải hỗ trợ đồng nghiệp lúc cao điểm?\n3. Nếu có sẵn tờ hướng dẫn 1 trang và đồng nghiệp kèm nhẹ lúc vắng khách, em muốn làm quen thêm 1–2 vị trí nào trước?\n4. Ở các vị trí em đã vững (mức 4), em có sẵn lòng góp vài mẹo làm nhanh vào tờ hướng dẫn chung cho nhóm không?\n\nCảm ơn em rất nhiều!\n\nThân mến.`;
    }
  } else {
    // Mode followup-guidance
    if (profile.trackGroup === "senior-advisor") {
      subject = `Cảm ơn chia sẻ quý báu của chị/cô ${shortName}`;
      bodyText = `Chào chị/cô ${shortName},\n\nĐọc những chia sẻ của chị/cô mà em thấy thấm thía thật sự, đặc biệt là góc nhìn về: "${quotedSnippet}". Đúng là những kinh nghiệm chỉ người gắn bó lâu năm mới nhìn ra được.\n\nEm hoàn toàn thống nhất là không nên để chị/cô phải ngồi viết lách vất vả. Sắp tới em xin phép hẹn chị/cô khoảng 30 phút uống trà buổi chiều thật nhẹ nhàng vào khung giờ vắng khách, có em cùng vài bạn trẻ ngồi nghe chị/cô kể lại vài tình huống thực tế; các bạn sẽ tự ghi chú tóm tắt rồi hôm nào rảnh gửi nhờ chị/cô liếc qua góp ý giúp.\n\nMọi kết nối về sau hoàn toàn tùy sức khỏe và lúc nào chị/cô thật sự thong thả, tuyệt đối không có áp lực gì đâu ạ.\n\nEm cảm ơn chị/cô nhiều lắm ạ!`;
    } else if (profile.trackGroup === "management-bhyt") {
      subject = `Phản hồi góp ý quy trình & phối hợp chuẩn hóa hồ sơ`;
      bodyText = `Chào ${shortName},\n\nCảm ơn em đã phân tích rất sắc về: "${quotedSnippet}". Anh/chị rất đồng tình rằng muốn giảm sai sót bền vững thì phải xử lý từ quy trình chứ không chỉ nhắc nhở từng ca lẻ.\n\nNhân dịp sắp tới có buổi trao đổi ngắn 30 phút buổi chiều nghe chị/cô đi trước chia sẻ kinh nghiệm vận hành thực tế, anh/chị mời em cùng tham gia ghi nhận chung. Sau đó, anh/chị nhờ em chủ trì rà soát góc độ chuẩn hồ sơ & phòng ngừa sai sót cho tờ hướng dẫn ngắn 1 trang khu vực Lầu 2/KSK (nhất là phần ghi sơ đồ răng trên FPT HIS và rà soát hồ sơ KSK), đồng thời đối chiếu chéo thêm với mảng VTYT thủ thuật nhé.\n\nEm xem hướng phối hợp này ổn chứ? Có cần hỗ trợ thêm gì cứ nhắn lại anh/chị nha!`;
    } else if (profile.trackGroup === "management-vtyt") {
      subject = `Phản hồi góp ý vận hành VTYT & bước phối hợp tiếp theo`;
      bodyText = `Chào ${shortName},\n\nCảm ơn em đã chia sẻ rất trúng thực tế về: "${quotedSnippet}". Nhìn cách em phân tích có thể thấy em nắm rất chắc vận hành tại các phòng.\n\nĐể tạo đà thực tế từ chính mảng công việc hiện tại, sắp tới anh/chị mời em cùng tham gia buổi nghe kinh nghiệm vận hành thực tế (khoảng 30 phút buổi chiều), sau đó em giúp anh/chị chủ trì xây dựng bảng chuẩn ngắn gọn 1 trang về dụng cụ/VTYT cho các vị trí thủ thuật & lấy mẫu ở Lầu 2 (như Sản Phụ khoa, ECG) và khớp chéo thêm với mảng theo dõi BHYT nhé.\n\nEm xem có vướng mắc gì về thời gian thì báo lại để anh/chị sắp xếp hỗ trợ nhé!`;
    } else {
      subject = `Cảm ơn phản hồi của ${shortName} về hỗ trợ công việc Lầu 2 / KSK`;
      bodyText = `Chào ${shortName},\n\nCảm ơn em đã phản hồi rất thẳng thắn, đặc biệt là ghi nhận về: "${quotedSnippet}".\n\nĐợt tới đơn vị sẽ chuẩn bị sẵn bộ tờ hướng dẫn bỏ túi 1 trang thật trực quan (có sẵn mẫu ký hiệu FPT HIS và checklist ngắn) đúng theo những điểm mọi người vừa góp ý. Khi nào khung giờ vắng khách, nhóm sẽ bố trí hướng dẫn nhẹ nhàng theo cặp để cả Lầu 2 đỡ áp lực lúc đoàn KSK đông và dễ hỗ trợ nhau khi cần nghỉ phép.\n\nCảm ơn tinh thần đồng đội của em rất nhiều!`;
    }
  }

  if (customInstruction.trim()) {
    recommendedNextStep = `${recommendedNextStep} (Ghi chú thêm của Chủ trì: ${customInstruction.trim()})`;
  }

  const leakWarnings = detectLeakWarnings(subject, bodyText, profile.forbiddenKeywords);

  return {
    advisorAnalysis: {
      readiness: profile.latestSurveyNotes.trim() ? "trung_binh" : "thap",
      signalsDetected: [
        profile.latestSurveyNotes.trim()
          ? "Đã có ghi nhận phản hồi khảo sát gần nhất từ điều dưỡng."
          : "Chưa có phản hồi email mới — đang tạo bản nháp chuẩn hóa theo giai đoạn hiện tại.",
        "AI Nội viện đang dùng bộ mẫu chuyên môn dự phòng (Rule-based Fallback) để đảm bảo an toàn dữ liệu.",
      ],
      psychologicalRisks: [
        "Cần giữ văn phong nhẹ nhàng, không dùng từ ngữ gây cảm giác áp đặt hoặc lộ lộ trình dài hạn.",
      ],
      recommendedNextStep,
      toneGuidance: "Ấm áp, tôn trọng, trích dẫn đúng ý thực tế người nhận đã chia sẻ.",
      generatedBy: "fallback-template",
      analyzedAt: now,
    },
    subject,
    bodyText,
    leakWarnings,
  };
}

export async function generatePersonalizedRoadmapDraft(params: {
  profile: RoadmapProfile;
  surveyDigest: StaffSurveyDigest;
  mode: RoadmapEmailMode;
  customInstruction?: string;
}): Promise<GeneratedRoadmapDraft> {
  const { profile, surveyDigest, mode, customInstruction = "" } = params;
  const now = new Date().toISOString();

  const systemPrompt = `Bạn là Cố vấn Chiến lược Nhân sự Điều dưỡng nội viện (CHỈ giao tiếp nội bộ với Chủ trì dự án).
NHIỆM VỤ:
1. Phân tích tín hiệu từ lịch sử khảo sát và tiến trình theo dõi của điều dưỡng, đối chiếu với Lộ trình Ẩn của Chủ trì dự án.
2. Soạn một bản nháp Email cá nhân hóa cực kỳ tự nhiên, ấm áp, chuyên nghiệp bằng TIẾNG VIỆT để Chủ trì dự án kiểm duyệt trước khi gửi.
3. QUY TẮC TUYỆT ĐỐI KHÔNG TIẾT LỘ:
   - Email gửi đi TUYỆT ĐỐI KHÔNG ĐƯỢC tiết lộ bất kỳ từ ngữ nào về kế hoạch ẩn, quy hoạch quản lý, lộ trình 2027, bàn giao trước nghỉ hưu, cố vấn không lương, ép đa vị trí hay việc có hệ thống theo dõi lộ trình.
   - Các từ khóa cấm tuyệt đối trong subject và bodyText: ${[...GLOBAL_FORBIDDEN_KEYWORDS, ...profile.forbiddenKeywords].join(", ")}.
   - Email phải đọc lên giống hệt một trao đổi công việc định kỳ chân thành, trích lại ý họ vừa góp ý (nếu có) rồi gợi mở nhẹ nhàng 1 bước hành động nhỏ tự nhiên.

TRẢ VỀ DUY NHẤT 1 KHỐI JSON HỢP LỆ THEO SCHEMA SAU (không giải thích thêm):
{
  "readiness": "thap" | "trung_binh" | "cao",
  "signalsDetected": ["tín hiệu 1", "tín hiệu 2"],
  "psychologicalRisks": ["rủi ro tâm lý cần tránh"],
  "recommendedNextStep": "bước tiếp theo khuyến nghị cho Chủ trì",
  "toneGuidance": "sắc thái giao tiếp khuyến nghị",
  "subject": "Tiêu đề email tự nhiên, không lộ ý đồ",
  "bodyText": "Nội dung email đầy đủ tiếng Việt (dùng \\n để xuống dòng), tuyệt đối không chứa từ khóa cấm"
}`;

  const userPrompt = `THÔNG TIN NỘI BỘ (CHỈ DÙNG ĐỂ PHÂN TÍCH — KHÔNG TIẾT LỘ TRONG EMAIL):
- Nhân sự: ${profile.staffName} (${profile.trackLabel})
- Chế độ email cần soạn: ${mode === "initial-survey" ? "Email Khảo sát cá nhân hóa ban đầu" : "Email Phản hồi sau khảo sát có định hướng ngầm theo lộ trình"}
- Mục tiêu lộ trình ẩn: ${profile.hiddenGoal}
- Giai đoạn hiện tại: ${profile.currentStage}
- Bước đệm kế tiếp mong muốn: ${profile.nextStepHint}
- Tiến trình theo dõi của Chủ trì: ${profile.progressNotes || "Chưa có ghi chú thêm"}
- Nội dung trả lời khảo sát / email mới nhất của điều dưỡng: ${profile.latestSurveyNotes || "Chưa có (hãy soạn theo chế độ đã chọn)"}
- Dữ liệu khảo sát năng lực trên hệ thống NurseFlow:
  + Số đợt khảo sát đã làm: ${surveyDigest.completedSurveysCount} (gần nhất: ${surveyDigest.latestWeekKey || "chưa có"})
  + Nhóm năng lực cần bồi dưỡng: ${surveyDigest.weakDomains.join(", ") || "chưa có"}
  + Nhận định nội bộ gần nhất: ${surveyDigest.aiInsightManager || "chưa có"}
  + Tóm tắt câu trả lời gần đây: ${surveyDigest.recentAnswersSummary || "chưa có"}
- Chỉ dẫn thêm từ Chủ trì dự án cho lần gửi này: ${customInstruction || "Không có"}`;

  let raw = await callLocalTier1(systemPrompt, userPrompt, "qwen3", 28000);
  let generatedBy: RoadmapAdvisorAnalysis["generatedBy"] = "qwen3-local";

  if (!raw) {
    raw = await callLocalTier1(systemPrompt, userPrompt, "gemma4", 20000);
    generatedBy = "gemma4-local";
  }

  if (!raw) {
    return buildFallbackDraft(profile, mode, customInstruction);
  }

  const parsed = extractJsonBlock(raw);
  if (!parsed || typeof parsed.subject !== "string" || typeof parsed.bodyText !== "string") {
    return buildFallbackDraft(profile, mode, customInstruction);
  }

  const subject = parsed.subject.trim();
  const bodyText = parsed.bodyText.trim();
  const leakWarnings = detectLeakWarnings(subject, bodyText, profile.forbiddenKeywords);

  const readinessRaw = String(parsed.readiness ?? "trung_binh");
  const readiness: RoadmapAdvisorAnalysis["readiness"] =
    readinessRaw === "cao" || readinessRaw === "thap" ? readinessRaw : "trung_binh";

  return {
    advisorAnalysis: {
      readiness,
      signalsDetected: Array.isArray(parsed.signalsDetected)
        ? parsed.signalsDetected.map(String).slice(0, 5)
        : ["Đã phân tích từ dữ liệu khảo sát và hồ sơ theo dõi."],
      psychologicalRisks: Array.isArray(parsed.psychologicalRisks)
        ? parsed.psychologicalRisks.map(String).slice(0, 4)
        : ["Giữ văn phong tự nhiên, tránh gây cảm giác áp đặt."],
      recommendedNextStep: String(parsed.recommendedNextStep || profile.nextStepHint),
      toneGuidance: String(parsed.toneGuidance || "Ấm áp, tôn trọng, không lộ kế hoạch tổng."),
      generatedBy,
      analyzedAt: now,
    },
    subject,
    bodyText,
    leakWarnings,
  };
}
