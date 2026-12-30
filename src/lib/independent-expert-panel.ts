import type {
  ExpertModelsUsageCount,
  ExpertPanelActivityLogEntry,
  ExpertPanelStage,
  IndependentExpertModel,
  PeriodicExpertGovernanceReport,
  RedTeamAuditResult,
} from "@/lib/types";
import {
  callShopAIKeyExpertModels,
  type ShopAIKeyExpertTransport,
  type ShopAIKeyProviderKind,
} from "@/lib/shopaikey-expert-gateway";

/**
 * [QWEN3] Kiến trúc Hội đồng 6 Chuyên gia Độc lập Ngoại viện (Zero-Bias Blind Expert Panel)
 * Single Source of Truth dùng chung cho cả 4 khâu:
 *   1. Thẩm định ngân hàng câu hỏi (question_audit)
 *   2. Đánh giá năng lực cá nhân (individual_eval)
 *   3. Tham vấn định hướng nhân sự (orientation_consult)
 *   4. Thẩm định báo cáo tuần (weekly_report_review)
 *
 * Tuân thủ tuyệt đối:
 * - 100% AI Tầng 1 Local (qwen3 / gemma4, 0đ), tuyệt đối không gọi Cloud API.
 * - Đa mô hình thực sự: phân bổ xen kẽ qwen3 & gemma4 với nhiệt độ riêng theo vai trò.
 * - Mù đôi (Blinding): không truyền tên/email nhân sự, mục tiêu chủ dự án hay neo điểm mẫu.
 * - Evidence-First: Bằng chứng thô trước -> Hạn chế/Rủi ro -> Nhận định/Điểm sau.
 * - 2 Pha: Pha 1 (5 chuyên gia độc lập chấm mù song song) -> Pha 2 (Chuyên gia #6 Red-Team phản biện).
 */

export interface IndependentExpertProfile {
  expertId:
    | "clinical_outpatient_auditor"
    | "healthcare_legal_auditor"
    | "psychometric_benner_scholar"
    | "patient_safety_qa_auditor"
    | "org_psych_comm_specialist"
    | "independent_red_team";
  expertName: string;
  role: string;
  isCore: boolean;
  phase: 1 | 2;
  preferredModel: "qwen3" | "gemma4";
  /**
   * Cấu hình model ShopAIKey chủ lực cho 2 khâu ĐÃ ẨN DANH (Zero-PII):
   * - "local_qwen3": ưu tiên giữ mỏ neo AI nội viện Qwen4 (0đ) tạo đủ 4 họ model độc lập.
   * - Tên model cụ thể: pin cứng theo chuyên gia trên ShopAIKey.
   */
  shopaikeyModelByStage: {
    question_audit: string | "local_qwen3";
    individual_eval: string | "local_qwen3";
  };
  /** Fallback Tầng 1 trên ShopAIKey khi model chủ lực lỗi/429 trước khi rơi về Local Tầng 2 */
  shopaikeyFallbackModel: string;
  temperature: number;
  focus: string;
  personaDirective: string;
}

export const INDEPENDENT_6_EXPERT_PANEL: readonly IndependentExpertProfile[] = [
  {
    expertId: "clinical_outpatient_auditor",
    expertName: "Kiểm định viên Thực hành Điều dưỡng Ngoại trú",
    role: "Kiểm định viên độc lập ngoại viện — Vận hành & Thực hành lâm sàng ngoại trú",
    isCore: true,
    phase: 1,
    preferredModel: "qwen3",
    shopaikeyModelByStage: {
      question_audit: "gemini-3.1-flash-lite",
      individual_eval: "gemini-3.1-flash-lite",
    },
    shopaikeyFallbackModel: "gpt-4.1-mini",
    temperature: 0.2,
    focus:
      "Tính thực tế lâm sàng theo từng phân khu vật lý phòng khám ngoại trú, ranh giới nhiệm vụ điều dưỡng và tính khả thi trong ca làm việc.",
    personaDirective:
      "Bạn là Kiểm định viên Thực hành Điều dưỡng Ngoại trú độc lập ngoại viện. Bạn đánh giá thuần túy dựa trên bằng chứng thực hành và mặt bằng vận hành phòng khám ngoại trú, tuyệt đối không thiên vị theo bất kỳ kỳ vọng quản trị nội bộ nào.",
  },
  {
    expertId: "healthcare_legal_auditor",
    expertName: "Chuyên gia Pháp lý Y tế & Phạm vi Hành nghề",
    role: "Kiểm định viên độc lập ngoại viện — Quy chế chuyên môn & Pháp lý y tế",
    isCore: true,
    phase: 1,
    preferredModel: "gemma4",
    shopaikeyModelByStage: {
      question_audit: "claude-haiku-5-5",
      individual_eval: "claude-haiku-5-5",
    },
    shopaikeyFallbackModel: "gpt-4.1-mini",
    temperature: 0.15,
    focus:
      "Tuân thủ pháp lý y tế Việt Nam (Luật Khám bệnh, chữa bệnh số 15/2023/QH15 — VBHN 214/2026/VBHN-LQ-VPQH hợp nhất Luật Dân số 113/2025 hiệu lực 01/07/2026 và Luật 54/2026 hiệu lực 01/03/2027; Luật BHXH số 41/2024/QH15 — VBHN 19/VBHN-VPQH mảng y tế, hợp đồng KCB BHYT, chứng từ nghỉ hưởng BHXH/thai sản/GĐYK; QĐ 4079/QĐ-BYT ngày 28/12/2026 khử khuẩn, tiệt khuẩn dụng cụ y tế thay thế QĐ 3671/QĐ-BYT; TT 46/2026/TT-BYT tiêu chuẩn chất lượng cơ bản phòng khám, KH 2009/KH-BYT ngày 28/10/2026 & TT 07/2014/TT-BYT quy tắc ứng xử và văn hóa y tế, SYT TP.HCM v2.0 CV 3120/SYT-NVY, NĐ 96/2023/NĐ-CP, TT 32/2023/TT-BYT, TT 16/2018, TT 20/2021, TT 25/2026, QĐ 130 BHYT, TT 18/2022 BHXH, TT 51/2017 phản vệ, TT 43/2018 sự cố y khoa) và đúng ranh giới phạm vi hành nghề.",
    personaDirective:
      "Bạn là Chuyên gia Pháp lý Y tế & Phạm vi Hành nghề độc lập ngoại viện. Bạn soi chiếu khắt khe mọi tình huống, hành vi và khuyến nghị theo văn bản quy phạm pháp luật y tế hiện hành, thẳng thắn chỉ ra mọi điểm vượt thẩm quyền hoặc sai căn cứ pháp lý.",
  },
  {
    expertId: "psychometric_benner_scholar",
    expertName: "Chuyên gia Đo lường Giáo dục Y khoa & Khung Patricia Benner",
    role: "Học giả độc lập ngoại viện — Psychometrics (MCQ/SJT) & Patricia Benner",
    isCore: true,
    phase: 1,
    preferredModel: "qwen3",
    shopaikeyModelByStage: {
      question_audit: "gpt-4.1-mini",
      individual_eval: "gpt-4.1-mini",
    },
    shopaikeyFallbackModel: "gemini-3.1-flash-lite",
    temperature: 0.2,
    focus:
      "Chất lượng trắc nghiệm tình huống SJT/MCQ (không cueing, cân bằng độ dài, không nhị nguyên đúng/sai thô thiển), phân tầng 5 bậc Patricia Benner chuẩn học thuật và kỷ luật thống kê (không suy diễn quá cỡ mẫu).",
    personaDirective:
      "Bạn là Chuyên gia Đo lường Giáo dục Y khoa & Khung Patricia Benner độc lập ngoại viện. Bạn chỉ căn cứ vào dữ liệu quan sát được, kiên quyết từ chối suy diễn khi cỡ mẫu nhỏ hoặc dữ liệu thiếu, và soi lỗi kỹ thuật đo lường (cueing, lệch độ dài, gãy bậc Benner).",
  },
  {
    expertId: "patient_safety_qa_auditor",
    expertName: "Kiểm định viên QLCL & An toàn Người bệnh (IPSG/JCI)",
    role: "Kiểm định viên độc lập ngoại viện — QLCL & 6 Mục tiêu An toàn Người bệnh",
    isCore: false,
    phase: 1,
    preferredModel: "gemma4",
    shopaikeyModelByStage: {
      question_audit: "local_qwen3",
      individual_eval: "local_qwen3",
    },
    shopaikeyFallbackModel: "gemini-3.1-flash-lite",
    temperature: 0.25,
    focus:
      "Tiêu chuẩn chất lượng cơ bản phòng khám (TT 46/2026/TT-BYT — 4 nhóm/25 tiêu chuẩn), 6 mục tiêu An toàn người bệnh quốc tế (IPSG/JCI), kiểm soát nhiễm khuẩn, khử khuẩn – tiệt khuẩn dụng cụ y tế (QĐ 4079/QĐ-BYT ngày 28/12/2026 thay thế QĐ 3671/QĐ-BYT), xử trí phơi nhiễm, quản lý sự cố tự nguyện không đổ lỗi và nhận diện rủi ro tiềm ẩn sớm.",
    personaDirective:
      "Bạn là Kiểm định viên Quản lý Chất lượng & An toàn Người bệnh (IPSG/JCI) độc lập ngoại viện. Bạn ưu tiên phát hiện lỗ hổng an toàn người bệnh, lỗi kiểm soát nhiễm khuẩn và nguy cơ hình thành văn hóa đổ lỗi.",
  },
  {
    expertId: "org_psych_comm_specialist",
    expertName: "Chuyên gia Tâm lý Tổ chức & Giao tiếp Y khoa",
    role: "Chuyên gia độc lập ngoại viện — An toàn tâm lý, Giao tiếp & Bảo mật",
    isCore: false,
    phase: 1,
    preferredModel: "qwen3",
    shopaikeyModelByStage: {
      question_audit: "gpt-5-nano",
      individual_eval: "claude-haiku-5-5",
    },
    shopaikeyFallbackModel: "gemini-3.1-flash-lite",
    temperature: 0.35,
    focus:
      "An toàn tâm lý nhân viên y tế, bảo mật ẩn danh tuyệt đối trong tài liệu tập thể, chuẩn giao tiếp thấu cảm (HEART/AIDET/Teach-Back, TeamSTEPPS), chuẩn mực văn hóa y tế nhân văn theo Kế hoạch 2009/KH-BYT (28/10/2026) & TT 07/2014/TT-BYT, và tránh ngôn ngữ phán xét/áp đặt/khẩu hiệu giáo điều.",
    personaDirective:
      "Bạn là Chuyên gia Tâm lý Tổ chức & Giao tiếp Y khoa độc lập ngoại viện. Bạn kiểm định mức độ tôn trọng an toàn tâm lý, ẩn danh dữ liệu, ngôn ngữ trung lập nhân văn và phát hiện dấu hiệu gây áp lực ẩn lên nhân sự.",
  },
  {
    expertId: "independent_red_team",
    expertName: "Chuyên gia Phản biện Độc lập (Devil's Advocate / Red-Team)",
    role: "Phản biện viên độc lập ngoại viện — Săn thiên kiến & Phá đồng thuận giả",
    isCore: false,
    phase: 2,
    preferredModel: "gemma4",
    shopaikeyModelByStage: {
      question_audit: "gpt-4.1-mini",
      individual_eval: "gpt-4.1-mini",
    },
    shopaikeyFallbackModel: "claude-haiku-5-5",
    temperature: 0.45,
    focus:
      "Kiểm toán ngược kết luận của 5 chuyên gia Pha 1 so với bằng chứng thô: phát hiện thiên kiến xác nhận (confirmation bias), đồng thuận giả (groupthink), halo effect, cueing, hoặc kết luận lạc quan vượt dữ liệu.",
    personaDirective:
      "Bạn là Chuyên gia Phản biện Độc lập (Devil's Advocate / Red-Team) ngoại viện. Nhiệm vụ duy nhất của bạn là kiểm toán ngược bằng chứng thô và nhận định ẩn danh của 5 chuyên gia Pha 1 để săn tìm thiên kiến, lỗ hổng lập luận, đồng thuận giả (groupthink), lỗi suy diễn vượt cỡ mẫu hoặc ngôn ngữ dẫn dắt (cueing). Không bao giờ khen xã giao.",
  },
] as const;

export const PHASE1_EXPERTS: readonly IndependentExpertProfile[] =
  INDEPENDENT_6_EXPERT_PANEL.filter((e) => e.phase === 1);

export const PHASE2_RED_TEAM_EXPERT: IndependentExpertProfile =
  INDEPENDENT_6_EXPERT_PANEL.find((e) => e.phase === 2)!;

/**
 * Mô tả vật lý phân khu khách quan (trung tính 100%).
 * Tuyệt đối KHÔNG chứa tên dự án, mục tiêu Chủ dự án hay kỳ vọng nội bộ.
 */
export const NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET = `BẢNG MÔ TẢ MẶT BẰNG & PHÂN KHU VẬT LÝ PHÒNG KHÁM NGOẠI TRÚ (CHỈ DỮ KIỆN VẬT LÝ):
- Quầy Tiếp nhận nằm tách biệt và ở khoảng cách xa khu vực Đo sinh hiệu (không liền kề, không đo sinh hiệu tại quầy tiếp nhận).
- Khu Dị ứng - Miễn dịch đặt độc lập tại lầu 2, tách riêng với các phòng khám nội/ngoại ở tầng dưới.
- Các phòng khám chuyên khoa ngoại trú bố trí theo cụm khu vực; điều dưỡng hỗ trợ luồng người bệnh trong cụm phòng khám được phân công.
- Luồng Cận lâm sàng (CLS) gồm khu lấy mẫu xét nghiệm, X-quang, siêu âm, điện tim (ECG), nội soi tai mũi họng nằm tách khu với quầy tiếp nhận và bàn đo sinh hiệu.
- Phòng Kế hoạch Nghiệp vụ (KHNV) thực hiện công tác tổng hợp, điều phối, hồ sơ/quy chế, không trực tiếp thực hiện thủ thuật lâm sàng hằng ngày.
- Hệ thống quản lý khám chữa bệnh vận hành qua phần mềm HIS; phần mềm khám sức khỏe sử dụng HMEDIC/Web Portal; không áp dụng quy trình chuyển phiếu giấy thủ công hoặc bàn giao hồ sơ nội trú giữa các tầng.
- Quy chuẩn nội bộ tại bàn Đo sinh hiệu trong Khám sức khỏe (HD-KSK-SH02 v1.1 — 18/12/2026): bắt buộc đo đủ 4 chỉ số (Chiều cao, Cân nặng, Huyết áp, Mạch) mới được phân loại (thiếu 1 trong 4 cấm chọn phân loại); ô Phân loại Thể lực chốt theo cột BMI trên Bảng tra nhanh 5 giây để khớp kiểm tra tự động của HMEDIC; khi HA/Mạch rơi vào mức Loại II–V phải ghi trung thực số đo (không hạ thấp) và khoanh đỏ chuyển BS Nội chốt chuyên khoa Tuần hoàn (kết luận chung lấy mức nặng nhất); kỹ thuật đo chuẩn (nghỉ >= 5 phút, ngồi tựa lưng, không bắt chéo chân, tay ngang tim, không quấn cuff ngoài áo dày, đo chiều cao tháo giày/mũ theo cm); cờ đỏ Loại V (HA >= 180/110–120 hoặc < 85/55 mmHg, Mạch < 45 hoặc >= 120 l/p kèm triệu chứng cấp, đau ngực/khó thở/chóng mặt/xây xẩm/vã mồ hôi) phải DỪNG KHÁM, cho nằm/ngồi nghỉ an toàn và BÁO BS TRỰC NGAY; khám tuyển đối chiếu thêm QĐ 1613/BYT-QĐ (Nam < 150 cm hoặc < 41 kg; Nữ < 143 cm hoặc < 38 kg -> Loại V).
- Phối hợp liên chuyên khoa ngoại trú (IPE) thực tế tại 11 chuyên khoa (BSGĐ, Sản–Phụ khoa, Ngoại, Nội, Da liễu, Mắt, TMH, RHM, Độc chất, Dị ứng–Miễn dịch, YHCT): điều dưỡng nhận diện sớm cờ đỏ lâm sàng (tiền sản giật, sốc sớm, hạ đường huyết, SJS/TEN, bỏng hóa chất mắt, pin cúc áo, biến cố thuốc tê/phản vệ, garô rắn cắn, vựng châm), giữ an toàn & riêng tư người bệnh và phối hợp đúng tuyến với Bác sĩ chuyên khoa, Dược sĩ lâm sàng, KTV Xét nghiệm/CĐHA, Tâm lý và Công tác xã hội.`;

export const EVIDENCE_FIRST_SYSTEM_RULES = `QUY TẮC THẨM ĐỊNH ĐỘC LẬP (BẮT BUỘC):
1. Độc lập & Không thiên vị: Bạn là kiểm định viên ngoại viện, không biết và không phục vụ mục tiêu truyền thông của đơn vị.
2. Evidence-First (Bằng chứng trước -> Rủi ro/Hạn chế -> Nhận định/Điểm sau): Luôn trích dẫn ngắn bằng chứng quan sát trực tiếp từ dữ liệu thô trước khi kết luận; nếu dữ liệu mỏng hoặc thiếu, phải nêu rõ giới hạn cỡ mẫu.
3. Không suy diễn, không khen xã giao: Chấm điểm nghiêm khắc, trung thực theo thang đo; tuyệt đối không tự làm tròn lên để tạo đồng thuận đẹp.
4. Ngôn ngữ 100% TIẾNG VIỆT rõ ràng, dễ hiểu: Mọi nội dung giải thích, bằng chứng (evidence), nhận xét và cờ phản biện (redTeamFlag, biasFlags, dissentSummary) BẮT BUỘC viết hoàn toàn bằng tiếng Việt đầy đủ, mạch lạc để điều dưỡng và quản lý phòng khám đọc hiểu ngay. CẤM viết tiếng Anh hoặc dùng cụm viết tắt/thuật ngữ tiếng Anh thô (như "Unbalanced length", "technical cueing", "Option 3/4", "social desirability", "halo effect"); nếu đề cập phương án phải ghi rõ "Phương án 1/2/3/4/5" và giải thích cụ thể vấn đề.`;

/**
 * Định dạng ngày giờ Việt Nam chuẩn dd/mm/yyyy, hh:mm:ss (24h, GMT+7, Asia/Ho_Chi_Minh).
 */
export function formatVnDateTime(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}:${map.second}`;
}

import {
  callLocalTier1Gateway,
  extractJsonArraySafe,
  extractJsonObjectSafe,
  stripThinkTags,
  type LocalTier1AiTransport,
} from "@/lib/local-tier1-ai-gateway";

export { extractJsonArraySafe, extractJsonObjectSafe, stripThinkTags };

/**
 * [QWEN3] Gọi AI Tầng 1 Local đa mô hình (qwen3 / gemma4, 0đ, tuyệt đối không gọi Cloud API).
 * Ủy quyền hoàn toàn qua LocalTier1AiGateway để thống nhất timeout, fallback, dọn <think> và telemetry.
 */
export async function callLocalTier1IndependentModel(
  systemPrompt: string,
  userPrompt: string,
  preferredModel: "qwen3" | "gemma4",
  temperature: number,
  timeoutMs = 16000,
  transport?: LocalTier1AiTransport,
): Promise<{ text: string; modelUsed: "qwen3" | "gemma4" } | null> {
  const fallbackModel: "qwen3" | "gemma4" =
    preferredModel === "qwen3" ? "gemma4" : "qwen3";
  const isVercelServerless = Boolean(process.env.VERCEL);
  // Trên Vercel (giới hạn cứng 60s): cấp timeout đủ rộng (28s) cho cả qwen4 và qwen2.5-7b (thực tế ~8-20s khi chạy song song 6 chuyên gia).
  // Trên Local / Windows Task Scheduler: cấp timeout rộng (90s) để 100% 6/6 chuyên gia đa mô hình đều phản hồi đủ.
  const primaryTimeoutMs = isVercelServerless
    ? Math.max(timeoutMs, 28000)
    : Math.max(timeoutMs, 90000);
  const secondaryTimeoutMs = isVercelServerless
    ? Math.max(timeoutMs, 28000)
    : Math.max(timeoutMs, 60000);
  return callLocalTier1Gateway({
    systemPrompt,
    userPrompt,
    preferredModel,
    fallbackModels: [fallbackModel],
    temperature,
    maxTokens: 1600,
    timeoutMs: primaryTimeoutMs,
    fallbackTimeoutMs: secondaryTimeoutMs,
    transport,
  });
}

export function createEmptyModelsUsed(): ExpertModelsUsageCount {
  return { qwen3: 0, gemma4: 0, shopaikey: 0, byModel: {} };
}

export function recordExpertModelUsage(
  modelsUsed: ExpertModelsUsageCount,
  modelUsed: IndependentExpertModel | string | undefined,
): void {
  if (!modelUsed || modelUsed === "none") return;
  if (modelUsed === "qwen3") {
    modelsUsed.qwen3 += 1;
  } else if (modelUsed === "gemma4") {
    modelsUsed.gemma4 += 1;
  } else {
    modelsUsed.shopaikey = (modelsUsed.shopaikey || 0) + 1;
  }
  if (!modelsUsed.byModel) modelsUsed.byModel = {};
  modelsUsed.byModel[modelUsed] = (modelsUsed.byModel[modelUsed] || 0) + 1;
}

export interface IndependentExpertCallResult {
  text: string;
  modelUsed: IndependentExpertModel;
  provider: ShopAIKeyProviderKind | "local_tier1";
}

/**
 * [QWEN3] Cổng gọi model đa họ cho Hội đồng 6 Chuyên gia với Zero-PII Cloud Gate & Fallback 2 tầng:
 * - Nếu có localTransport giả lập (unit test) -> chạy thẳng localTransport để bảo toàn deterministic tests.
 * - Khâu orientation_consult / weekly_report_review HOẶC !blindingVerified -> khóa cứng 100% AI nội viện (Local).
 * - Khâu question_audit / individual_eval ĐÃ ẨN DANH (blindingVerified=true):
 *   + Chuyên gia #4 (local_qwen3): ưu tiên Local qwen3 (0đ) tạo đủ 4 họ model -> fallback ShopAIKey -> fallback Local gemma4.
 *   + 5 chuyên gia còn lại: Pin model chủ lực ShopAIKey -> fallback Tầng 1 ShopAIKey -> fallback Tầng 2 Local qwen3/gemma4.
 */
export async function callIndependentExpertModel(params: {
  expert: IndependentExpertProfile;
  stage: ExpertPanelStage;
  systemPrompt: string;
  userPrompt: string;
  blindingVerified: boolean;
  timeoutMs?: number;
  maxTokens?: number;
  localTransport?: LocalTier1AiTransport;
  shopaikeyTransport?: ShopAIKeyExpertTransport;
  validateResponse?: (text: string) => boolean;
}): Promise<IndependentExpertCallResult | null> {
  const {
    expert,
    stage,
    systemPrompt,
    userPrompt,
    blindingVerified,
    timeoutMs = 24000,
    maxTokens = 1600,
    localTransport,
    shopaikeyTransport,
    validateResponse,
  } = params;

  const isCloudAllowedStage =
    stage === "question_audit" || stage === "individual_eval";

  // 1. Khi test truyền localTransport (không truyền shopaikeyTransport) hoặc không được phép ra Cloud -> 100% Local
  if (
    (localTransport && !shopaikeyTransport) ||
    !isCloudAllowedStage ||
    !blindingVerified
  ) {
    const localRes = await callLocalTier1IndependentModel(
      systemPrompt,
      userPrompt,
      expert.preferredModel,
      expert.temperature,
      timeoutMs,
      localTransport,
    );
    return localRes
      ? { text: localRes.text, modelUsed: localRes.modelUsed, provider: "local_tier1" }
      : null;
  }

  const shopaikeyAll6 = ["1", "true", "on"].includes(
    (process.env.EXPERT_PANEL_SHOPAIKEY_ALL6 || "").trim().toLowerCase(),
  );
  const primaryChoice =
    shopaikeyAll6 && expert.shopaikeyModelByStage[stage] === "local_qwen3"
      ? expert.shopaikeyFallbackModel
      : expert.shopaikeyModelByStage[stage];

  // 2. Mỏ neo nội viện (#4 patient_safety_qa_auditor): ưu tiên Local qwen3 (0đ) -> ShopAIKey fallback -> Local gemma4
  if (primaryChoice === "local_qwen3") {
    const localQwen = await callLocalTier1Gateway({
      systemPrompt,
      userPrompt,
      preferredModel: "qwen3",
      fallbackModels: [],
      temperature: expert.temperature,
      maxTokens,
      timeoutMs: Math.min(timeoutMs, Boolean(process.env.VERCEL) ? 18000 : 45000),
      transport: localTransport,
    });
    if (localQwen && (!validateResponse || validateResponse(localQwen.text))) {
      return { text: localQwen.text, modelUsed: localQwen.modelUsed, provider: "local_tier1" };
    }

    const cloudFallback = await callShopAIKeyExpertModels({
      systemPrompt,
      userPrompt,
      models: [expert.shopaikeyFallbackModel],
      temperature: expert.temperature,
      maxTokens,
      timeoutMs,
      transport: shopaikeyTransport,
      validateResponse,
    });
    if (cloudFallback) {
      return {
        text: cloudFallback.text,
        modelUsed: cloudFallback.modelUsed,
        provider: cloudFallback.provider,
      };
    }

    const localGemma = await callLocalTier1IndependentModel(
      systemPrompt,
      userPrompt,
      "gemma4",
      expert.temperature,
      timeoutMs,
      localTransport,
    );
    return localGemma
      ? { text: localGemma.text, modelUsed: localGemma.modelUsed, provider: "local_tier1" }
      : null;
  }

  // 3. 5 chuyên gia Pin model ShopAIKey -> Fallback Tầng 1 ShopAIKey -> Fallback Tầng 2 Local
  const cloudRes = await callShopAIKeyExpertModels({
    systemPrompt,
    userPrompt,
    models: [primaryChoice, expert.shopaikeyFallbackModel],
    temperature: expert.temperature,
    maxTokens,
    timeoutMs,
    transport: shopaikeyTransport,
    validateResponse,
  });
  if (cloudRes) {
    return {
      text: cloudRes.text,
      modelUsed: cloudRes.modelUsed,
      provider: cloudRes.provider,
    };
  }

  const localFallback = await callLocalTier1IndependentModel(
    systemPrompt,
    userPrompt,
    expert.preferredModel,
    expert.temperature,
    timeoutMs,
    localTransport,
  );
  return localFallback
    ? {
        text: localFallback.text,
        modelUsed: localFallback.modelUsed,
        provider: "local_tier1",
      }
    : null;
}

/**
 * Tạo mã ẩn danh ổn định dạng HS-01..HS-99 từ chuỗi đầu vào (staffId / seed).
 */
export function createBlindSubjectCode(seed: string, prefix = "HS"): string {
  const normalized = (seed || "anon").trim();
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 99;
  }
  const num = String((Math.abs(hash) % 99) + 1).padStart(2, "0");
  return `${prefix}-${num}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const INTERNAL_BIAS_KEYS_PATTERN =
  /\b(endGoal|phaseFocus|cskhFocus|bhytFocus|projectDirection|weeklyHotspots)\b|đề án phát triển|mục tiêu cuối dự án|trọng tâm giai đoạn|chủ dự án|tập san điều dưỡng/gi;

const ANCHOR_EXAMPLE_PATTERN =
  /\[\s*4\s*,\s*4\s*,\s*4(?:\s*,\s*4)*\s*\]|ví dụ\s*:\s*\[\s*4/gi;

/**
 * Làm sạch văn bản trước khi gửi cho Hội đồng Chuyên gia mù đôi:
 * - Xóa mọi tên/email/định danh nhân sự truyền vào `forbiddenTerms`.
 * - Gỡ bỏ các khóa mục tiêu nội bộ (`endGoal`, `phaseFocus`, `cskhFocus`, `bhytFocus`).
 * - Gỡ bỏ các chuỗi neo điểm ví dụ (`[4, 4, 4]`).
 */
export function sanitizeBlindedText(
  input: string,
  forbiddenTerms: string[] = [],
): string {
  let out = input || "";

  const sortedTerms = Array.from(
    new Set(
      forbiddenTerms
        .map((t) => (t || "").trim())
        .filter((t) => t.length >= 3),
    ),
  ).sort((a, b) => b.length - a.length);

  for (const term of sortedTerms) {
    out = out.replace(new RegExp(escapeRegExp(term), "gi"), "[ĐÃ ẨN DANH]");
  }

  // Ẩn địa chỉ email bất kỳ còn sót
  out = out.replace(
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    "[EMAIL ĐÃ ẨN]",
  );

  // Gỡ các khóa cấu hình mục tiêu nội bộ và ví dụ neo điểm
  out = out.replace(INTERNAL_BIAS_KEYS_PATTERN, "[ĐÃ LƯỢC BỎ]");
  out = out.replace(ANCHOR_EXAMPLE_PATTERN, "[KHÔNG NEO ĐIỂM MẪU]");

  return out;
}

/**
 * Kiểm chứng tính sạch mù đôi (Blinding Cleanliness) của prompt trước khi gửi cho chuyên gia.
 * Export để unit test và runtime audit cùng kiểm chứng.
 */
export function assertBlindingClean(
  promptText: string,
  forbiddenIdentifiers: string[] = [],
): { clean: boolean; violations: string[] } {
  const violations: string[] = [];
  const raw = promptText || "";
  const lower = raw.toLowerCase();

  for (const rawTerm of forbiddenIdentifiers) {
    const term = (rawTerm || "").trim();
    if (term.length < 3) continue;
    if (lower.includes(term.toLowerCase())) {
      violations.push(`Chứa định danh bị cấm: "${term}"`);
    }
  }

  const forbiddenKeywords = [
    { key: "endGoal", label: "trường mục tiêu nội bộ endGoal" },
    { key: "phaseFocus", label: "trường trọng tâm nội bộ phaseFocus" },
    { key: "cskhFocus", label: "cờ định hướng nội bộ cskhFocus" },
    { key: "bhytFocus", label: "cờ định hướng nội bộ bhytFocus" },
    { key: "projectDirection", label: "trường định hướng đề án projectDirection" },
    { key: "weeklyHotspots", label: "dữ liệu hotspots nội bộ weeklyHotspots" },
  ];
  for (const item of forbiddenKeywords) {
    if (new RegExp(`\\b${item.key}\\b`, "i").test(raw)) {
      violations.push(`Chứa ${item.label}`);
    }
  }

  const forbiddenProjectPhrases = [
    { pattern: /mục tiêu cuối dự án/i, label: "cụm từ 'mục tiêu cuối dự án'" },
    { pattern: /trọng tâm giai đoạn/i, label: "cụm từ 'trọng tâm giai đoạn'" },
    { pattern: /chủ dự án/i, label: "cụm từ 'chủ dự án'" },
    { pattern: /đề án phát triển/i, label: "cụm từ 'đề án phát triển'" },
  ];
  for (const item of forbiddenProjectPhrases) {
    if (item.pattern.test(raw)) {
      violations.push(`Chứa ${item.label}`);
    }
  }

  if (/\[\s*4\s*,\s*4\s*,\s*4(?:\s*,\s*4)*\s*\]/.test(raw)) {
    violations.push("Chứa chuỗi neo điểm mẫu [4, 4, 4]");
  }

  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(raw)) {
    violations.push("Chứa địa chỉ email chưa ẩn danh");
  }

  return {
    clean: violations.length === 0,
    violations,
  };
}

/**
 * Tạo System Prompt chuẩn Evidence-First cho từng chuyên gia độc lập.
 */
export function buildEvidenceFirstSystemPrompt(
  expert: IndependentExpertProfile,
  stageInstruction: string,
): string {
  return [
    expert.personaDirective,
    `Vai trò: ${expert.role}.`,
    `Trọng tâm kiểm định: ${expert.focus}`,
    EVIDENCE_FIRST_SYSTEM_RULES,
    stageInstruction,
  ].join("\n\n");
}

export interface Phase1ExpertRunItem<T> {
  expert: IndependentExpertProfile;
  modelUsed: "qwen3" | "gemma4";
  data: T;
}

export interface TwoPhasePanelRunResult<T> {
  phase1Results: Phase1ExpertRunItem<T>[];
  redTeamAudit: RedTeamAuditResult | null;
  modelsUsed: { qwen3: number; gemma4: number };
  phase1Responded: number;
  phase2Responded: number;
  respondedExperts: number;
}

function normalizeSeverity(
  val: unknown,
  biasFlagsCount: number,
  groupthink: boolean,
): "none" | "low" | "medium" | "high" {
  const s = String(val || "").trim().toLowerCase();
  if (s === "none" || s === "low" || s === "medium" || s === "high") {
    if (s === "none" && (biasFlagsCount > 0 || groupthink)) return "low";
    return s;
  }
  if (groupthink && biasFlagsCount >= 2) return "high";
  if (groupthink || biasFlagsCount >= 2) return "medium";
  if (biasFlagsCount === 1) return "low";
  return "none";
}

/**
 * [QWEN3] Điều phối 2 Pha chuẩn Zero-Bias:
 * - Pha 1: 5 chuyên gia chuyên môn chấm mù song song trên qwen3/gemma4 theo cấu hình riêng.
 * - Pha 2: Chuyên gia #6 (Red-Team / Devil's Advocate) nhận bằng chứng thô + tóm tắt ẩn danh
 *   kết luận Pha 1 để săn thiên kiến, phát hiện đồng thuận giả (groupthink) và đưa luận điểm phản biện.
 */
export async function runTwoPhaseIndependentPanel<T>(params: {
  stageName: string;
  phase1UserPrompt: string;
  buildPhase1SystemPrompt: (expert: IndependentExpertProfile) => string;
  parsePhase1Response: (
    rawText: string,
    expert: IndependentExpertProfile,
  ) => T | null;
  summarizePhase1ForRedTeam: (items: Phase1ExpertRunItem<T>[]) => string;
  rawEvidenceForRedTeam: string;
  timeoutPhase1Ms?: number;
  timeoutPhase2Ms?: number;
  minPhase1ToTriggerRedTeam?: number;
}): Promise<TwoPhasePanelRunResult<T>> {
  const {
    stageName,
    phase1UserPrompt,
    buildPhase1SystemPrompt,
    parsePhase1Response,
    summarizePhase1ForRedTeam,
    rawEvidenceForRedTeam,
    timeoutPhase1Ms = 15000,
    timeoutPhase2Ms = 15000,
    minPhase1ToTriggerRedTeam = 1,
  } = params;

  const modelsUsed = { qwen3: 0, gemma4: 0 };

  // Pha 1: 5 chuyên gia độc lập chạy song song
  const phase1Calls = await Promise.all(
    PHASE1_EXPERTS.map(async (expert): Promise<Phase1ExpertRunItem<T> | null> => {
      const sysPrompt = buildPhase1SystemPrompt(expert);
      const res = await callLocalTier1IndependentModel(
        sysPrompt,
        phase1UserPrompt,
        expert.preferredModel,
        expert.temperature,
        timeoutPhase1Ms,
      );
      if (!res) return null;
      const parsed = parsePhase1Response(res.text, expert);
      if (!parsed) return null;
      return {
        expert,
        modelUsed: res.modelUsed,
        data: parsed,
      };
    }),
  );

  const phase1Results = phase1Calls.filter(
    (item): item is Phase1ExpertRunItem<T> => item !== null,
  );
  for (const item of phase1Results) {
    modelsUsed[item.modelUsed] += 1;
  }

  let redTeamAudit: RedTeamAuditResult | null = null;

  // Pha 2: Chuyên gia #6 Red-Team kiểm toán ngược
  if (phase1Results.length >= minPhase1ToTriggerRedTeam) {
    const redTeamSys = buildEvidenceFirstSystemPrompt(
      PHASE2_RED_TEAM_EXPERT,
      `NHIỆM VỤ PHA 2 (KIỂM TOÁN PHẢN BIỆN — ${stageName}):
Đối chiếu bằng chứng thô với bảng tóm tắt ẩn danh kết luận của 5 chuyên gia Pha 1.
Tìm: (1) Thiên kiến xác nhận / lạc quan quá mức, (2) Đồng thuận giả (groupthink — mọi người khen giống nhau bất chấp thiếu dữ liệu), (3) Lỗi suy diễn vượt cỡ mẫu, (4) Dấu hiệu dẫn dắt (cueing) hoặc bỏ sót rủi ro.
Chỉ trả về DUY NHẤT 1 JSON Object viết 100% bằng TIẾNG VIỆT rõ ràng, dễ hiểu (tuyệt đối không viết câu/cụm từ tiếng Anh trong giá trị chuỗi):
{
  "biasFlags": ["danh sách cờ thiên kiến giải thích rõ bằng tiếng Việt nếu có, rỗng [] nếu sạch"],
  "severity": "none" | "low" | "medium" | "high",
  "groupthinkDetected": true | false,
  "dissentSummary": "1-2 câu tiếng Việt tóm lược phản biện trọng tâm hoặc xác nhận không phát hiện thiên kiến nghiêm trọng",
  "counterArguments": ["1-3 luận điểm phản biện cụ thể bằng tiếng Việt dựa trên bằng chứng thô"]
}`,
    );

    const redTeamUser = [
      "=== BẰNG CHỨNG THÔ ===",
      rawEvidenceForRedTeam.slice(0, 6500),
      "",
      `=== TÓM TẮT ẨN DANH KẾT LUẬN PHA 1 (${phase1Results.length}/5 CHUYÊN GIA PHẢN HỒI) ===`,
      summarizePhase1ForRedTeam(phase1Results).slice(0, 4500),
    ].join("\n");

    const rtRes = await callLocalTier1IndependentModel(
      redTeamSys,
      redTeamUser,
      PHASE2_RED_TEAM_EXPERT.preferredModel,
      PHASE2_RED_TEAM_EXPERT.temperature,
      timeoutPhase2Ms,
    );

    if (rtRes) {
      const parsed = extractJsonObjectSafe(rtRes.text);
      if (parsed) {
        modelsUsed[rtRes.modelUsed] += 1;
        const biasFlags = Array.isArray(parsed.biasFlags)
          ? parsed.biasFlags
              .map((x) => String(x || "").trim())
              .filter(Boolean)
              .slice(0, 8)
          : [];
        const counterArguments = Array.isArray(parsed.counterArguments)
          ? parsed.counterArguments
              .map((x) => String(x || "").trim())
              .filter(Boolean)
              .slice(0, 5)
          : [];
        const groupthinkDetected = Boolean(parsed.groupthinkDetected);
        const severity = normalizeSeverity(
          parsed.severity,
          biasFlags.length,
          groupthinkDetected,
        );
        const dissentSummary =
          typeof parsed.dissentSummary === "string" &&
          parsed.dissentSummary.trim().length > 0
            ? parsed.dissentSummary.trim().slice(0, 400)
            : biasFlags.length > 0
              ? `Phát hiện ${biasFlags.length} tín hiệu cần rà soát lại: ${biasFlags.join("; ")}.`
              : "Không phát hiện thiên kiến đáng kể trong kết luận Pha 1.";

        redTeamAudit = {
          expertId: PHASE2_RED_TEAM_EXPERT.expertId,
          expertName: PHASE2_RED_TEAM_EXPERT.expertName,
          modelUsed: rtRes.modelUsed,
          biasFlags,
          severity,
          groupthinkDetected,
          dissentSummary,
          counterArguments,
        };
      }
    }
  }

  const phase1Responded = phase1Results.length;
  const phase2Responded = redTeamAudit ? 1 : 0;

  return {
    phase1Results,
    redTeamAudit,
    modelsUsed,
    phase1Responded,
    phase2Responded,
    respondedExperts: phase1Responded + phase2Responded,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function parseTimestampMs(ts?: string): number | null {
  if (!ts) return null;
  const ms = Date.parse(ts);
  return Number.isNaN(ms) ? null : ms;
}

function isCandidateNewerOrEqual(
  candidate: ExpertPanelActivityLogEntry,
  current: ExpertPanelActivityLogEntry,
): boolean {
  const cTs = (candidate.timestamp || "").trim();
  const curTs = (current.timestamp || "").trim();
  if (cTs === curTs) return true;
  const cMs = parseTimestampMs(cTs);
  const curMs = parseTimestampMs(curTs);
  if (cMs !== null && curMs !== null) {
    return cMs >= curMs;
  }
  return cTs.localeCompare(curTs) >= 0;
}

/**
 * [QWEN3] Chỉ giữ lại duy nhất phiên sau cùng cho mỗi khóa (stage, weekKey, subjectCode).
 * Nếu cùng timestamp, ưu tiên bản ghi xuất hiện sau cùng trong mảng đầu vào.
 */
export function dedupeLatestExpertLogs(
  logs: ExpertPanelActivityLogEntry[],
): ExpertPanelActivityLogEntry[] {
  const latestByKey = new Map<string, ExpertPanelActivityLogEntry>();
  for (const entry of logs) {
    const stage = String(entry.stage || "").trim();
    const weekKey = String(entry.weekKey || "").trim();
    const subjectCode = String(entry.subjectCode || "HS-ANON").trim().toUpperCase();
    const key = `${stage}|${weekKey}|${subjectCode}`;
    const existing = latestByKey.get(key);
    if (!existing || isCandidateNewerOrEqual(entry, existing)) {
      latestByKey.set(key, entry);
    }
  }
  return Array.from(latestByKey.values());
}

/**
 * [QWEN3] Tổng hợp Báo cáo Hoạt động Định kỳ & Hồ sơ Minh chứng Nghiệm thu
 * cho Hội đồng 6 Chuyên gia Độc lập Ngoại viện (theo tuần / đợt / toàn kỳ).
 */
export function buildPeriodicExpertGovernanceReport(
  logs: ExpertPanelActivityLogEntry[],
  options?: {
    scope?: "week" | "phase" | "all";
    fromWeekKey?: string | null;
    toWeekKey?: string | null;
    allAvailableWeeks?: string[];
  },
): PeriodicExpertGovernanceReport {
  const now = new Date();
  const scope = options?.scope || "all";
  const fromWeekKey = options?.fromWeekKey || null;
  const toWeekKey = options?.toWeekKey || null;

  const dedupedLogs = dedupeLatestExpertLogs(logs);
  const sortedLogs = [...dedupedLogs].sort((a, b) =>
    (b.timestamp || "").localeCompare(a.timestamp || ""),
  );

  const byStage: Record<ExpertPanelStage, number> = {
    question_audit: 0,
    individual_eval: 0,
    orientation_consult: 0,
    weekly_report_review: 0,
  };

  let sumResponded = 0;
  let sumTotalExperts = 0;
  let totalQwen3 = 0;
  let totalGemma4 = 0;
  let totalShopAIKey = 0;
  const totalByModel: Record<string, number> = {};

  let qEvaluated = 0;
  let qApproved = 0;
  let qRejected = 0;
  let qRedTeamFlagged = 0;

  let cleanConsensusSessions = 0;
  let dissentOrFlaggedSessions = 0;
  let groupthinkDetectedCount = 0;
  let pendingIndependentReviewCount = 0;
  let blindingVerifiedCount = 0;

  const redTeamDissentLog: PeriodicExpertGovernanceReport["redTeamDissentLog"] = [];

  for (const entry of sortedLogs) {
    if (entry.stage in byStage) {
      byStage[entry.stage] += 1;
    }
    sumResponded += entry.respondedExperts || 0;
    sumTotalExperts += entry.totalExperts || 6;
    totalQwen3 += entry.modelsUsed?.qwen3 || 0;
    totalGemma4 += entry.modelsUsed?.gemma4 || 0;
    totalShopAIKey += entry.modelsUsed?.shopaikey || 0;
    if (entry.modelsUsed?.byModel) {
      for (const [mKey, mCount] of Object.entries(entry.modelsUsed.byModel)) {
        if (typeof mCount === "number" && mCount > 0) {
          totalByModel[mKey] = (totalByModel[mKey] || 0) + mCount;
        }
      }
    }

    if (entry.stage === "question_audit") {
      qEvaluated += entry.questionsEvaluated || 0;
      qApproved += entry.questionsApproved || 0;
      qRejected += entry.questionsRejected || 0;
      qRedTeamFlagged += entry.questionsRedTeamFlagged || 0;
    }

    if (entry.status === "pending_independent_review") {
      pendingIndependentReviewCount += 1;
    }

    if (entry.blindingVerified) {
      blindingVerifiedCount += 1;
    }

    const hasDissent =
      entry.status === "approved_with_dissent" ||
      entry.status === "needs_revision" ||
      Boolean(entry.groupthinkDetected) ||
      (entry.biasFlags && entry.biasFlags.length > 0) ||
      entry.redTeamSeverity === "medium" ||
      entry.redTeamSeverity === "high";

    if (entry.groupthinkDetected) {
      groupthinkDetectedCount += 1;
    }

    if (entry.status !== "pending_independent_review") {
      if (hasDissent) {
        dissentOrFlaggedSessions += 1;
      } else {
        cleanConsensusSessions += 1;
      }
    }

    if (
      (entry.dissentExcerpt && entry.dissentExcerpt.trim().length > 0) ||
      (entry.biasFlags && entry.biasFlags.length > 0) ||
      entry.groupthinkDetected
    ) {
      redTeamDissentLog.push({
        id: entry.id,
        weekKey: entry.weekKey,
        stage: entry.stage,
        timestampVn: entry.timestampVn,
        subjectCode: entry.subjectCode,
        severity: entry.redTeamSeverity || "none",
        groupthinkDetected: Boolean(entry.groupthinkDetected),
        biasFlags: entry.biasFlags || [],
        dissentExcerpt:
          entry.dissentExcerpt ||
          (entry.biasFlags && entry.biasFlags.length > 0
            ? entry.biasFlags.join("; ")
            : "Ghi nhận phản biện độc lập."),
      });
    }
  }

  const totalSessions = sortedLogs.length;
  const totalModelCalls = totalQwen3 + totalGemma4 + totalShopAIKey;
  const evaluatedSessions = cleanConsensusSessions + dissentOrFlaggedSessions;

  const weekSet = new Set<string>(options?.allAvailableWeeks || []);
  for (const l of sortedLogs) {
    if (l.weekKey) weekSet.add(l.weekKey);
  }
  const availableWeeks = Array.from(weekSet).sort((a, b) => b.localeCompare(a));

  const blindingComplianceRate =
    totalSessions > 0 ? round1((blindingVerifiedCount / totalSessions) * 100) : 100;

  return {
    generatedAt: now.toISOString(),
    generatedAtVn: formatVnDateTime(now),
    scope,
    fromWeekKey,
    toWeekKey,
    availableWeeks,
    summary: {
      totalSessions,
      byStage,
      actualResponseRate:
        sumTotalExperts > 0 ? round1((sumResponded / sumTotalExperts) * 100) : 0,
      modelDistribution: {
        qwen3: totalQwen3,
        gemma4: totalGemma4,
        qwen3Percent:
          totalModelCalls > 0 ? round1((totalQwen3 / totalModelCalls) * 100) : 0,
        gemma4Percent:
          totalModelCalls > 0 ? round1((totalGemma4 / totalModelCalls) * 100) : 0,
        ...(totalShopAIKey > 0
          ? {
              shopaikey: totalShopAIKey,
              shopaikeyPercent:
                totalModelCalls > 0
                  ? round1((totalShopAIKey / totalModelCalls) * 100)
                  : 0,
            }
          : {}),
        ...(Object.keys(totalByModel).length > 0 ? { byModel: totalByModel } : {}),
      },
      questionAuditStats: {
        totalEvaluated: qEvaluated,
        totalApproved: qApproved,
        totalRejected: qRejected,
        totalRedTeamFlagged: qRedTeamFlagged,
        rejectionRate:
          qEvaluated > 0 ? round1((qRejected / qEvaluated) * 100) : 0,
      },
      consensusVsDissent: {
        cleanConsensusSessions,
        dissentOrFlaggedSessions,
        dissentRate:
          evaluatedSessions > 0
            ? round1((dissentOrFlaggedSessions / evaluatedSessions) * 100)
            : 0,
        groupthinkDetectedCount,
      },
      pendingIndependentReviewCount,
      pendingIndependentReviewRate:
        totalSessions > 0
          ? round1((pendingIndependentReviewCount / totalSessions) * 100)
          : 0,
      blindingComplianceRate,
      blindingCertified: totalSessions === 0 || blindingVerifiedCount === totalSessions,
    },
    panelRoster: INDEPENDENT_6_EXPERT_PANEL.map((e) => ({
      expertId: e.expertId,
      expertName: e.expertName,
      role: e.role,
      isCore: e.isCore,
      phase: e.phase,
      preferredModel: e.preferredModel,
      shopaikeyModel: e.shopaikeyModelByStage.question_audit,
      temperature: e.temperature,
    })),
    redTeamDissentLog: redTeamDissentLog.slice(0, 50),
    recentSessions: sortedLogs.slice(0, 100),
  };
}
