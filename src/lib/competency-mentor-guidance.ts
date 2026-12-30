import {
  classifyPositionGroup,
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  isExternalWithoutInternalBhyt,
  type PositionGroupKey,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  IndividualExpertOpinion,
  IndividualExpertPanelReport,
} from "@/lib/types";

export type PersonalMentorRoleCode =
  | "clinical_outpatient_auditor"
  | "healthcare_legal_auditor"
  | "psychometric_benner_scholar"
  | "patient_safety_qa_auditor"
  | "org_psych_comm_specialist"
  | "independent_red_team";

export type PersonalMentorFocusAxis =
  | "hoat_dong"
  | "chuyen_mon"
  | "tu_duy"
  | "an_toan"
  | "giao_tiep"
  | "lo_trinh";

export interface PersonalMentorOpinion {
  mentorId: Exclude<MentorChatTargetId, "all">;
  expertId: PersonalMentorRoleCode;
  mentorName: string;
  mentorRole: string;
  focusAxis: PersonalMentorFocusAxis;
  source: "panel_ai" | "early_guidance";
  observation: string;
  selfReflection: string;
  nextStep: string;
  /** @deprecated Bỏ khẩu hiệu nối dự án; giữ optional rỗng để tương thích ngược */
  projectLink?: string;
}

export interface SixExpertMentorGuidance {
  mode: "panel_enriched" | "early_roadmap";
  panelRespondedCount: number;
  introNote: string;
  mentors: PersonalMentorOpinion[];
}

export type MentorChatTargetId =
  | "expert_1"
  | "expert_2"
  | "expert_3"
  | "expert_4"
  | "expert_5"
  | "expert_6"
  | "all";

export interface MentorChatHistoryItem {
  role: "user" | "mentor";
  content: string;
}

export interface ResolvedMentorTarget {
  mentorId: MentorChatTargetId;
  expertId: PersonalMentorRoleCode | "all";
  mentorName: string;
  mentorRole: string;
  focusAxis: PersonalMentorFocusAxis | "all";
}

interface MentorDefinition {
  mentorId: Exclude<MentorChatTargetId, "all">;
  expertId: PersonalMentorRoleCode;
  mentorName: string;
  mentorRole: string;
  focusAxis: PersonalMentorFocusAxis;
}

const SIX_MENTOR_DEFINITIONS: readonly MentorDefinition[] = [
  {
    mentorId: "expert_1",
    expertId: "clinical_outpatient_auditor",
    mentorName: "Điều dưỡng trưởng Ngoại trú",
    mentorRole: "Mentor Hoạt động Thực chiến",
    focusAxis: "hoat_dong",
  },
  {
    mentorId: "expert_2",
    expertId: "healthcare_legal_auditor",
    mentorName: "Bác sĩ Kế hoạch Nghiệp vụ",
    mentorRole: "Mentor Chuẩn mực Chuyên môn",
    focusAxis: "chuyen_mon",
  },
  {
    mentorId: "expert_3",
    expertId: "psychometric_benner_scholar",
    mentorName: "Chuyên gia Đo lường & Giáo dục Y khoa",
    mentorRole: "Mentor Tư duy & Học tập EBP",
    focusAxis: "tu_duy",
  },
  {
    mentorId: "expert_4",
    expertId: "patient_safety_qa_auditor",
    mentorName: "Chuyên gia Quản lý Chất lượng & An toàn",
    mentorRole: "Mentor An toàn & Cải tiến",
    focusAxis: "an_toan",
  },
  {
    mentorId: "expert_5",
    expertId: "org_psych_comm_specialist",
    mentorName: "Chuyên gia Tâm lý Giao tiếp Y khoa",
    mentorRole: "Mentor Giao tiếp & Giữ lửa nghề",
    focusAxis: "giao_tiep",
  },
  {
    mentorId: "expert_6",
    expertId: "independent_red_team",
    mentorName: "Giảng viên Điều dưỡng Đại học",
    mentorRole: "Mentor Lộ trình Phát triển Cá nhân",
    focusAxis: "lo_trinh",
  },
];

/**
 * [QWEN3] Che toàn bộ tên vị trí việc làm cụ thể trong nội dung hiển thị cho điều dưỡng
 * (tránh làm lộ định hướng/vị trí đang khảo sát thích ứng, kể cả dữ liệu đã lưu từ các kỳ trước).
 */
export function redactPositionNamesForNurse(
  rawText: string,
  positionNames: Array<string | null | undefined>,
): string {
  if (!rawText) return "";
  const uniqueNames = Array.from(
    new Set(
      positionNames
        .map((n) => (typeof n === "string" ? n.trim() : ""))
        .filter((n) => n.length >= 3),
    ),
  ).sort((a, b) => b.length - a.length);

  if (uniqueNames.length === 0) return rawText;

  let cleaned = rawText;
  for (const name of uniqueNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // 1. "tại vị trí <pos>" / "ở vị trí <pos>" / "từ vị trí <pos>"
    cleaned = cleaned.replace(
      new RegExp(
        `\\s*(?:tại|ở|từ)\\s+vị\\s+trí\\s+(?:phòng\\s+khám\\s+|phòng\\s+|khu\\s+vực\\s+)?${escaped}(?![\\p{L}\\p{N}])`,
        "giu",
      ),
      "",
    );
    // 2. "phối hợp với/cùng <pos>" / "kết nối cùng <pos>"
    cleaned = cleaned.replace(
      new RegExp(
        `(?:phối\\s+hợp|kết\\s+nối)\\s+(?:với|cùng)\\s+(?:phòng\\s+khám\\s+|phòng\\s+|khu\\s+vực\\s+)?${escaped}(?![\\p{L}\\p{N}])`,
        "giu",
      ),
      "phối hợp liên phòng",
    );
    // 3. "tại/ở/từ <pos>" đứng giữa hoặc cuối câu
    cleaned = cleaned.replace(
      new RegExp(
        `\\s*(?:tại|ở|từ)\\s+(?:phòng\\s+khám\\s+|phòng\\s+|khu\\s+vực\\s+)?${escaped}(?![\\p{L}\\p{N}])`,
        "giu",
      ),
      "",
    );
    // 4. Tên vị trí đứng độc lập còn sót lại
    cleaned = cleaned.replace(
      new RegExp(
        `(?<![\\p{L}\\p{N}])(?:phòng\\s+khám\\s+)?${escaped}(?![\\p{L}\\p{N}])`,
        "giu",
      ),
      "công việc hiện tại",
    );
  }

  return cleaned
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/([,.;:])\s*([,.;:])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * [QWEN3] Bộ lọc nhân văn (Defense-in-Depth) cho toàn bộ nội dung Mentor gửi tới điều dưỡng:
 * - Loại sạch tuyệt đối điểm số, thang điểm, nhãn bậc Benner (1–5), chỉ số thẩm định nội bộ
 *   và tên trường cấu hình nội bộ của Quản lý.
 * - Với nhóm ngoài PK không dùng HIS/BHYT (`dieu_duong_tong_quat`, `san_phu`), loại sạch
 *   thuật ngữ quy trình nội bộ phòng khám.
 * - Khi có `redactPositions`, loại sạch tên vị trí việc làm cụ thể.
 */
export function sanitizeMentorTextForNurse(
  rawText: string,
  options?: {
    stripInternalClinicTerms?: boolean;
    preserveParagraphs?: boolean;
    redactPositions?: Array<string | null | undefined>;
  },
): string {
  if (!rawText) return "";

  const preserveParagraphs = Boolean(options?.preserveParagraphs);

  let cleaned = rawText
    // Chuẩn hóa ký tự điều khiển vô hình & dấu ngoặc theo chuẩn authentic-voice-writer
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    // Bóc cú pháp Markdown thô để không lộ ** hoặc # trong khung chat
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/(^|\n)\s{0,3}#{1,6}\s+/g, "$1")
    .replace(/(^|\n)\s*\*\s+/g, "$1- ")
    // Chuẩn hóa khoảng trắng: giữ ngắt đoạn cho chat nếu preserveParagraphs = true
    .replace(/\r\n?/g, "\n");

  if (preserveParagraphs) {
    cleaned = cleaned
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
  } else {
    cleaned = cleaned.replace(/\s+/g, " ");
  }

  cleaned = cleaned
    // Loại bỏ mã hồ sơ ẩn danh, chỉ mục câu thô và ký hiệu mô hình lý thuyết thừa từ báo cáo thẩm định AI
    .replace(/(?:hồ\s*sơ\s*ẩn\s*danh\s*)?\bHS-[A-Z0-9]{3,10}\b/gi, "bạn")
    .replace(/\(\s*tình\s*huống\s*\[?\d+\]?\s*\)/gi, "")
    .replace(/\[(?:\d{1,2})\]/g, "")
    .replace(/\(\s*(?:IPE|SBAR|PDCA|ABCDE|AIDET|IPSG|JCI|Stop\s*Work)\s*\)/gi, "")
    // Hạn chế dấu gạch ngang dài (—) theo chuẩn authentic-voice-writer
    .replace(/\s*—\s*/g, ", ")
    // Loại bỏ mọi dạng nhãn bậc Benner / Level / điểm số thô (dùng Unicode boundary cho tiếng Việt)
    .replace(/(?<![\p{L}\p{N}])(?:bậc|mức|cấp)\s*benner\s*[:\-]?\s*[1-5](?:[.,]\d+)?(?:\s*\/\s*5)?/giu, "góc nhìn thực hành")
    .replace(/(?<![\p{L}\p{N}])benner\s*(?:level|bậc|mức)?\s*[:\-]?\s*[1-5](?:[.,]\d+)?(?:\s*\/\s*5)?/giu, "góc nhìn thực hành")
    .replace(/(?<![\p{L}\p{N}])bậc\s*[1-5](?:[.,]\d+)?(?:\s*[-–]\s*[1-5](?:[.,]\d+)?)?(?:\s*\([^)]*\))?/giu, "bước phát triển phù hợp")
    .replace(/(?<![\p{L}\p{N}])level\s*[1-5](?:[.,]\d+)?(?:\s*\/\s*5)?/giu, "bước phát triển phù hợp")
    .replace(/(?<![\p{L}\p{N}])(?:điểm\s*(?:số|đánh giá|trung vị|trung bình)?|score)\s*[:\-]?\s*\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?/giu, "ghi nhận thực hành")
    .replace(/\b\d+(?:[.,]\d+)?\s*\/\s*[45]\b/g, "")
    .replace(/\bI-?CVI\s*(?:>=|>|=|<=|<)?\s*\d*(?:[.,]\d+)?/gi, "")
    .replace(/(?<![\p{L}\p{N}])(?:trung vị|median)\s*[:\-]?\s*\d*(?:[.,]\d+)?/giu, "")
    .replace(/(?<![\p{L}\p{N}])đồng thuận\s*\d+(?:[.,]\d+)?%/giu, "")
    // Loại bỏ mọi rò rỉ cấu hình nội bộ Quản lý
    .replace(/\b(?:adaptabilityTargets|sustainabilityTargets|needsDirectObservation|redTeamSeverity|manualDecision|crossTrainingTargetGroup)\b/gi, "")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/([,.;:])\s*([,.;:])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  if (options?.stripInternalClinicTerms) {
    cleaned = cleaned
      .replace(/\b(?:HIS|BHYT|BHXH|EMR)\b/gi, "hồ sơ chuyên môn")
      .replace(/xuất toán/gi, "sai sót hồ sơ")
      .replace(/phòng khám đa khoa nội bộ/gi, "môi trường chăm sóc ngoại trú")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }

  if (options?.redactPositions && options.redactPositions.length > 0) {
    cleaned = redactPositionNamesForNurse(cleaned, options.redactPositions);
  }

  return cleaned;
}

function resolveGroupKey(
  primaryPositionName: string,
  primaryGroup?: PositionGroupKey | string,
): PositionGroupKey {
  if (primaryGroup) return primaryGroup as PositionGroupKey;
  return classifyPositionGroup({
    id: "",
    name: primaryPositionName,
    area: "",
  });
}

function getPositionBoundaryContext(
  group: PositionGroupKey,
  _primaryPositionName: string,
): {
  practicalActivityTip: string;
  professionalStandardTip: string;
  safetyImprovementTip: string;
  communicationTip: string;
  careerPathTip: string;
  practicalBlindSpot: string;
  standardBlindSpot: string;
  safetyBlindSpot: string;
  communicationBlindSpot: string;
  stripInternalClinicTerms: boolean;
} {
  const stripInternalClinicTerms = isExternalWithoutInternalBhyt(group);

  if (group === "dieu_duong_tong_quat") {
    return {
      practicalActivityTip:
        "Tuần này chọn một tình huống chăm sóc sức khỏe quen thuộc quanh mình, thử tự liệt kê 2 dấu hiệu cần hỏi thêm trước khi đưa ra lời khuyên.",
      professionalStandardTip:
        "Khi đọc lại một hướng dẫn chăm sóc sức khỏe, tách rõ phần điều dưỡng tự hướng dẫn được và phần cần khuyên người bệnh đi khám bác sĩ ngay.",
      safetyImprovementTip:
        "Tập thói quen tự kiểm tra nhanh các dấu hiệu cảnh báo sớm (khó thở, choáng, đau tăng dần, dị ứng) trước khi trấn an người đối diện.",
      communicationTip:
        "Trước khi giải thích cách chăm sóc, thử hỏi một câu ngắn để biết người nghe đang lo điều gì nhất, câu trả lời của bạn sẽ đi trúng ý hơn.",
      careerPathTip:
        "Giữ nhịp đọc 1 tình huống lâm sàng ngắn mỗi tuần thay vì ôn dồn, phản xạ nghề nghiệp sẽ tự quay lại mà không gây áp lực.",
      practicalBlindSpot:
        "Khi rời môi trường lâm sàng một thời gian, phản xạ hay bị nghiêng về trả lời theo cảm tính thay vì hỏi kiểm chứng từng dấu hiệu trước.",
      standardBlindSpot:
        "Ranh giới giữa tư vấn chăm sóc hỗ trợ và lời khuyên điều trị đôi khi dễ bị mờ nếu người thân hoặc người hỏi đang sốt ruột.",
      safetyBlindSpot:
        "Ở tình huống tưởng như nhẹ, thói quen trấn an ngay có thể làm bỏ qua một dấu hiệu bất thường cần được đánh giá y khoa sớm.",
      communicationBlindSpot:
        "Giải thích quá nhiều thông tin một lúc thường khiến người nghe khó nhớ bước quan trọng nhất cần làm ngay.",
      stripInternalClinicTerms: true,
    };
  }

  if (group === "san_phu") {
    return {
      practicalActivityTip:
        "Trong lượt khám tuần tới, chuẩn hóa lại thứ tự hỏi nhanh ngày kinh cuối, tiền sử sản khoa và dấu hiệu bất thường trước khi vào bước phụ khám.",
      professionalStandardTip:
        "Rà lại ranh giới tư vấn của điều dưỡng Sản - Phụ khoa: phần nào hướng dẫn chăm sóc và theo dõi tại nhà, phần nào chuyển ngay bác sĩ kết luận.",
      safetyImprovementTip:
        "Kiểm tra lại một khâu dễ sót nhất trong ca là chuẩn bị che chắn riêng tư và đối chiếu dụng cụ vô khuẩn trước khi mời người bệnh lên bàn khám.",
      communicationTip:
        "Sau khi dặn dấu hiệu cảnh báo thai kỳ hoặc lịch tái khám, nhờ người bệnh nhắc lại 1 đến 2 ý chính để chắc chắn họ nhớ đúng khi về nhà.",
      careerPathTip:
        "Chọn đúng một nhóm tình huống hay gặp (thai kỳ nguy cơ, hậu sản hoặc tư vấn sàng lọc phụ khoa) để đối chiếu lại hướng dẫn thực hành mới trong tháng này.",
      practicalBlindSpot:
        "Khi phòng khám đông, khâu hỏi tiền sử nhanh hoặc chuẩn bị tâm lý trước khi phụ khám dễ bị rút ngắn hơn mức cần thiết.",
      standardBlindSpot:
        "Người bệnh Sản - Phụ khoa thường hỏi dồn về kết quả hoặc thuốc ngay ngoài bàn khám, dễ kéo mình vào việc giải thích vượt phạm vi nếu không khéo chốt lại với bác sĩ.",
      safetyBlindSpot:
        "Thao tác lặp lại hằng ngày ở khâu kiểm soát nhiễm khuẩn dụng cụ hoặc nhận diện dấu hiệu tiền sản giật, ra huyết dễ tạo cảm giác quen tay mà bỏ qua bước rà chéo.",
      communicationBlindSpot:
        "Với thai phụ đang lo lắng, nói quá nhanh hoặc dùng từ chuyên môn khiến họ gật đầu cho xong nhưng vẫn chưa thật sự hiểu khi nào cần quay lại viện ngay.",
      stripInternalClinicTerms: true,
    };
  }

  if (group === "khnv") {
    return {
      practicalActivityTip:
        "Tuần này chọn đúng một loại hồ sơ hoặc phiếu hay phải chỉnh sửa lại nhất, ghi ra 2 lỗi lặp lại nhiều nhất để gắn thành bước rà chéo 30 giây trước khi ký chuyển.",
      professionalStandardTip:
        "Trước khi trả lời một đề nghị phối hợp liên phòng, đối chiếu nhanh phân cấp thẩm quyền và văn bản hướng dẫn hiện hành để câu trả lời rõ người chịu trách nhiệm.",
      safetyImprovementTip:
        "Khi tiếp nhận một sai sót hồ sơ hay phản ánh, thử viết lại nguyên nhân theo khâu quy trình bị hở thay vì dừng ở việc nhắc cá nhân làm cẩn thận hơn.",
      communicationTip:
        "Khi trao đổi điều phối giữa các bộ phận, chốt gọn đầu việc, người phụ trách và mốc thời gian phản hồi ngay trong tin nhắn hoặc cuộc gọi đầu tiên.",
      careerPathTip:
        "Chọn một điểm nghẽn hành chính đang làm đồng nghiệp tốn nhiều thao tác nhất để đề xuất thí điểm cách rút gọn ở quy mô nhỏ trong tuần tới.",
      practicalBlindSpot:
        "Khi xử lý nhiều đầu việc hành chính cùng lúc, thói quen sửa tay ngay cho kịp tiến độ dễ khiến lỗi gốc lặp lại ở những lượt hồ sơ sau.",
      standardBlindSpot:
        "Trong các yêu cầu gấp từ nhiều bộ phận, việc đồng ý hỗ trợ nhanh mà chưa chốt rõ phạm vi thẩm quyền dễ tạo tiền lệ khó xử về sau.",
      safetyBlindSpot:
        "Nếu chỉ dừng ở khắc phục từng hồ sơ sai lẻ tẻ mà không ghi lại mẫu hình lỗi, rủi ro hệ thống vẫn nằm nguyên ở khâu đầu vào.",
      communicationBlindSpot:
        "Trao đổi công việc kiểu nhắc chung chung dễ làm người nghe có cảm giác bị kiểm tra hơn là được hỗ trợ tháo gỡ vướng mắc.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "tiep_nhan") {
    return {
      practicalActivityTip:
        "Trong giờ đông sáng, thử cố định bước đọc lại họ tên, năm sinh và dịch vụ đăng ký ngay trước khi bấm lưu phiếu để giảm phải sửa lại giữa chừng.",
      professionalStandardTip:
        "Khi người bệnh hỏi sâu về chẩn đoán, đọc kết quả hay cách dùng thuốc, chốt gọn một câu hẹn chuyển sang đúng khu vực chuyên môn thay vì cố giải thích thêm.",
      safetyImprovementTip:
        "Khi gặp người bệnh có biểu hiện mệt rõ, khó thở hoặc ưu tiên đặc biệt tại khu vực chờ, gọi ngay điện thoại nội bộ báo khu vực chuyên môn gần nhất thay vì chờ theo số thứ tự.",
      communicationTip:
        "Khi hàng chờ kéo dài, báo trước khoảng thời gian dự kiến và bước tiếp theo người bệnh cần làm ngay lúc phát số để họ chủ động chờ hơn.",
      careerPathTip:
        "Dành vài phút sau ca trao đổi với khu vực kế tiếp xem thông tin đầu vào nào hay thiếu nhất, từ đó chỉnh lại cách hỏi ngay tại quầy.",
      practicalBlindSpot:
        "Lúc khách dồn đông, phản xạ bấm nhanh cho kịp hàng chờ dễ làm sót bước đối chiếu thông tin định danh hoặc nhu cầu khám thực sự của người bệnh.",
      standardBlindSpot:
        "Muốn giúp người bệnh khỏi phải hỏi nhiều nơi đôi khi khiến mình vô tình trả lời lấn sang phần tư vấn chuyên môn lâm sàng.",
      safetyBlindSpot:
        "Do khoảng cách xa với khu vực lâm sàng, nếu không chủ động gọi điện nội bộ sớm khi thấy ca bất thường, người bệnh có thể phải tự di chuyển trong tình trạng mệt.",
      communicationBlindSpot:
        "Khi đang bận xử lý máy tính mà trả lời ngắn gọn, người bệnh dễ hiểu nhầm là thái độ vội vàng dù bạn đang cố làm nhanh cho họ.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "sinh_hieu") {
    return {
      practicalActivityTip:
        "Rèn thói quen nhập chỉ số ngay sau khi đo xong từng người thay vì nhớ nhẩm vài lượt rồi mới ghi, nhất là lúc sảnh chờ bắt đầu đông.",
      professionalStandardTip:
        "Khi thấy chỉ số huyết áp, mạch hoặc SpO2 bất thường, thực hiện đo kiểm tra lại đúng kỹ thuật và báo ngay khu vực cấp cứu hoặc đo điện tim thay vì tự quyết định trì hoãn.",
      safetyImprovementTip:
        "Trước khi gọi lượt kế tiếp, liếc nhanh tổng trạng người đang ngồi chờ (sắc mặt, nhịp thở, dáng ngồi) để phát hiện sớm người cần ưu tiên trước.",
      communicationTip:
        "Nói ngắn gọn 1 câu về chỉ số vừa đo và chỉ rõ hướng đi tới khu vực tiếp theo để người bệnh lớn tuổi không bị lúng túng giữa hành lang.",
      careerPathTip:
        "Thử ghi lại trong 1 tuần những khung giờ hay ùn ứ nhất và cách báo phối hợp nhanh với khu vực kế cận để giảm chờ cục bộ.",
      practicalBlindSpot:
        "Khi sảnh chờ đông liên tục, việc đo nhanh và dồn ghi chép về sau dễ làm mất chi tiết quan trọng hoặc nhầm giữa hai người bệnh liền kề.",
      standardBlindSpot:
        "Đôi lúc người bệnh nhờ giải thích ngay chỉ số cao thấp hay hỏi có cần uống thuốc không, dễ kéo mình ra khỏi phạm vi sàng lọc và điều phối.",
      safetyBlindSpot:
        "Tập trung quá nhiều vào con số trên máy đo đôi khi làm bỏ lỡ dấu hiệu mệt lả, vã mồ hôi hay loạng choạng của người bệnh ngay trước mắt.",
      communicationBlindSpot:
        "Chỉ đọc số hoặc chỉ tay về phía hành lang khiến người mới đi khám lần đầu dễ đi nhầm phòng rồi phải quay lại hỏi lại.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "cap_cuu") {
    return {
      practicalActivityTip:
        "Đầu mỗi ca, tự rà nhanh 3 nhóm vật tư dễ thiếu nhất trên xe cấp cứu trong 2 phút và báo bù ngay nếu thấy sắp hết cơ số.",
      professionalStandardTip:
        "Trong tình huống khẩn, luôn đọc lặp lại rõ ràng tên thuốc và liều trước khi thực hiện y lệnh miệng để chặn nhầm lẫn dưới áp lực thời gian.",
      safetyImprovementTip:
        "Ngay sau khi ca khẩn ổn định, dành 3 phút đối chiếu lại mốc giờ xử trí và thông số đã ghi để hồ sơ khớp hoàn toàn với diễn tiến thực tế.",
      communicationTip:
        "Khi gọi hỗ trợ bác sĩ hoặc điều dưỡng khu vực lân cận, báo thẳng tình trạng hiện tại, chỉ số chính và việc cần hỗ trợ ngay trong 15 giây đầu.",
      careerPathTip:
        "Sau mỗi tình huống xử trí nhanh trong tháng, ghi lại 1 điểm ê-kíp làm khớp và 1 điểm bị khựng để trao đổi ngắn cùng đồng nghiệp.",
      practicalBlindSpot:
        "Dưới áp lực chạy đua với thời gian, thói quen tự làm luôn mọi khâu thay vì gọi hỗ trợ sớm dễ khiến mình bị quá tải ở phút quyết định.",
      standardBlindSpot:
        "Trong ca gấp có nhiều y lệnh miệng liên tiếp, bỏ qua bước nhắc lại liều và đường dùng là khe hở dễ gây nhầm nhất.",
      safetyBlindSpot:
        "Khi tình huống vừa qua cơn căng thẳng, khâu ghi chép bổ sung mốc giờ và theo dõi lại sau xử trí thường dễ bị chậm hoặc thiếu chi tiết.",
      communicationBlindSpot:
        "Tập trung xử trí chuyên môn khiến người nhà đứng ngoài dễ hoảng loạn nếu không có một câu cập nhật ngắn rằng ê-kíp đang làm gì.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "sieu_am") {
    return {
      practicalActivityTip:
        "Đầu buổi, rà nhanh danh sách chỉ định để nhắc sớm những người cần nhịn ăn hoặc nhịn tiểu, tránh tới lượt mới phát hiện chưa đủ điều kiện làm kỹ thuật.",
      professionalStandardTip:
        "Khi gặp chỉ định vượt phạm vi thực hiện của bác sĩ trực hôm đó hoặc vướng điều kiện bảo hiểm, gọi xác nhận lại với phòng khám chỉ định trước khi báo người bệnh.",
      safetyImprovementTip:
        "Giữ cố định bước vệ sinh đầu dò và đối chiếu lại họ tên, vị trí cần khảo sát trước khi bắt đầu từng lượt, kể cả khi khách đang chờ đông.",
      communicationTip:
        "Nếu máy gặp trục trặc hoặc cần chuyển phòng, báo thẳng lý do ngắn gọn và ước lượng thời gian chờ mới để người bệnh yên tâm hợp tác.",
      careerPathTip:
        "Ghi lại 1 đến 2 tình huống hay phải gọi xác nhận lại chỉ định trong tuần để thống nhất cách báo trước với các phòng khám liên quan.",
      practicalBlindSpot:
        "Khi lượng khách siêu âm tăng đột ngột, việc chưa rà sớm nhóm cần chuẩn bị đặc biệt dễ gây ùn ứ dây chuyền vào giữa buổi.",
      standardBlindSpot:
        "Nếu tự giải thích thay bác sĩ về kết quả hình ảnh hoặc tự ý đổi kỹ thuật khi chưa xác nhận lại, rủi ro hiểu nhầm chuyên môn rất cao.",
      safetyBlindSpot:
        "Nhịp quay vòng khách nhanh là lúc bước kiểm soát nhiễm khuẩn đầu dò và che chắn riêng tư dễ bị làm lướt nhất.",
      communicationBlindSpot:
        "Để người bệnh ngồi chờ lâu mà không biết vì sao lượt sau lại vào trước dễ tạo bức xúc dù lý do chuyên môn hoàn toàn chính đáng.",
      stripInternalClinicTerms: false,
    };
  }

  // [QWEN3] Ngữ cảnh ranh giới chuyên môn Khu Thanh trùng / Đơn vị TKTT (QĐ 4079/QĐ-BYT)
  if (group === "thanh_trung") {
    return {
      practicalActivityTip:
        "Đầu mỗi ca, tự rà lại 3 điểm then chốt tại Khu Thanh trùng: nồng độ thử MEC dung dịch ngâm KKMĐC, chỉ thị Bowie-Dick/PCD đầu ngày và tem hạn dùng trên các gói trong kho vô khuẩn.",
      professionalStandardTip:
        "Luôn kiểm tra đủ độ sạch chống biofilm và phân loại đúng nguy cơ dụng cụ trước khi chọn hấp ướt hay ngâm KKMĐC; tuyệt đối không rút ngắn thời gian tiếp xúc khi phòng khám đông.",
      safetyImprovementTip:
        "Khi phát hiện gói ẩm hoặc chỉ thị hóa/sinh học không đạt, cách ly ngay toàn bộ mẻ hấp liên quan và báo đầu mối phòng sử dụng để thu hồi trước khi dùng cho người bệnh.",
      communicationTip:
        "Khi bàn giao dụng cụ giữa các phòng thủ thuật, RHM, Nội soi TMH với Khu Thanh trùng, ghi rõ mã mẻ, số lượng và tình trạng dụng cụ cần xử lý đặc biệt để tránh thất lạc hoặc sai sót.",
      careerPathTip:
        "Chọn 1 nhóm dụng cụ đặc thù (đầu dò siêu âm, ống nội soi TMH hoặc bộ dụng cụ RHM) để đối chiếu lại đúng hướng dẫn nhà sản xuất (IFU) và QĐ 4079/QĐ-BYT trong tuần này.",
      practicalBlindSpot:
        "Khi phòng khám đông ca thủ thuật liên tiếp, áp lực trả dụng cụ nhanh dễ khiến khâu làm sạch ban đầu và sấy khô trước đóng gói bị làm lướt.",
      standardBlindSpot:
        "Quen tay xếp gói dày vào lò hấp hoặc dùng chung cách xử lý cho dụng cụ không chịu nhiệt có thể làm hỏng chỉ thị tiệt khuẩn hoặc giảm tuổi thọ thiết bị.",
      safetyBlindSpot:
        "Chủ quan với một gói ẩm nhẹ ở mép hoặc bỏ qua một chỉ số cơ học lệch chuẩn trên biểu đồ lò hấp dễ dẫn tới nguy cơ mất vô khuẩn hàng loạt.",
      communicationBlindSpot:
        "Nếu không phản hồi ngay mã mẻ hoặc lý do trả lại dụng cụ chưa làm sạch sơ bộ đúng cách cho phòng lâm sàng, lỗi bàn giao sẽ lặp lại ở các ca sau.",
      stripInternalClinicTerms: false,
    };
  }

  return {
    practicalActivityTip:
      "Tuần này chọn đúng một khâu hay bị khựng trong ca, như bàn giao cuối buổi sáng hoặc kiểm tra lại toa hướng dẫn trước khi người bệnh ra về, rồi làm đều trong 3 đến 5 ngày.",
    professionalStandardTip:
      "Trước khi hướng dẫn người bệnh thực hiện bước tiếp theo, đối chiếu lại nhanh tiền sử dị ứng và chỉ định của bác sĩ để tránh bỏ sót thông tin quan trọng.",
    safetyImprovementTip:
      "Chọn một thao tác mình đang làm hoàn toàn theo trí nhớ, thử đặt một điểm dừng 10 giây để kiểm tra chéo lại trước khi chốt lượt khám.",
    communicationTip:
      "Sau khi dặn cách dùng thuốc hoặc bước làm cận lâm sàng, hỏi người bệnh nhắc lại 1 ý quan trọng nhất thay vì hỏi chung chung xem họ đã hiểu chưa.",
    careerPathTip:
      "Ngoài công việc quen tay hằng ngày, chọn 1 khâu phối hợp liền kề hay chạm tới nhất để quan sát cách đồng nghiệp xử lý khi cao điểm.",
    practicalBlindSpot:
      "Khi ca khám vào giờ đông, phản xạ hay nghiêng về giải quyết nhanh từng lượt mà dễ rút gọn bước bàn giao hoặc rà soát lại thông tin cuối lượt.",
    standardBlindSpot:
      "Những câu hỏi phát sinh ngoài lề của người bệnh dễ kéo mình trả lời theo kinh nghiệm cá nhân thay vì xác nhận lại với bác sĩ phụ trách.",
    safetyBlindSpot:
      "Chính những thao tác đã làm hàng trăm lần mới dễ phát sinh sơ suất nếu mình bỏ qua bước đối chiếu lại vì tin vào trí nhớ.",
    communicationBlindSpot:
      "Khi phải dặn nhiều đầu việc trong thời gian ngắn, người bệnh thường chỉ nhớ câu cuối cùng nếu mình không tách rõ từng bước.",
    stripInternalClinicTerms: false,
  };
}

interface ExtractedScenarioCue {
  questionIndex: number;
  domain: CompetencyDomainCode;
  bennerLevel: number;
  scenarioShort: string;
  chosenShort: string;
}

const MENTOR_PREFERRED_DOMAINS: Record<PersonalMentorRoleCode, CompetencyDomainCode[]> = {
  clinical_outpatient_auditor: ["C1", "C2"],
  healthcare_legal_auditor: ["C2", "P2"],
  psychometric_benner_scholar: ["C3", "P2", "C1"],
  patient_safety_qa_auditor: ["C1", "C3"],
  org_psych_comm_specialist: ["P1", "P3"],
  independent_red_team: ["P3", "C3", "P2"],
};

function shortenClause(raw: string, maxChars: number): string {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxChars) return normalized.replace(/[.;:,\s]+$/, "");
  const slice = normalized.slice(0, maxChars);
  const lastBreak = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("; "), slice.lastIndexOf(", "), slice.lastIndexOf(" "));
  const cut = lastBreak >= Math.floor(maxChars * 0.55) ? slice.slice(0, lastBreak) : slice;
  return `${cut.replace(/[.;:,\s]+$/, "")}...`;
}

function extractBehaviorCuesForMentors(params: {
  questions?: CompetencyQuestion[];
  responses?: CompetencyResponse[];
  stripInternalClinicTerms: boolean;
  redactPositions: Array<string | null | undefined>;
}): {
  strongestByOrder: ExtractedScenarioCue[];
  growthByOrder: ExtractedScenarioCue[];
} {
  const { questions, responses, stripInternalClinicTerms, redactPositions } = params;
  if (!questions?.length || !responses?.length) {
    return { strongestByOrder: [], growthByOrder: [] };
  }

  const latestByIndex = new Map<number, CompetencyResponse>();
  for (const r of responses) {
    if (typeof r.questionIndex === "number") {
      latestByIndex.set(r.questionIndex, r);
    }
  }

  const cues: ExtractedScenarioCue[] = [];
  for (const [qIdx, resp] of latestByIndex.entries()) {
    const q = questions[qIdx];
    if (!q || !q.scenario) continue;
    const chosenOpt =
      q.options.find((o) => o.id === resp.selectedOptionId) ||
      q.options.find((o) => o.bennerLevel === resp.bennerLevel);

    const scenarioClean = sanitizeMentorTextForNurse(q.scenario, {
      stripInternalClinicTerms,
      redactPositions,
    });
    const chosenClean = sanitizeMentorTextForNurse(chosenOpt?.text || "", {
      stripInternalClinicTerms,
      redactPositions,
    });
    if (!scenarioClean) continue;

    cues.push({
      questionIndex: qIdx,
      domain: q.domainCode,
      bennerLevel: Number.isFinite(resp.bennerLevel) ? resp.bennerLevel : 3,
      scenarioShort: shortenClause(scenarioClean, 96),
      chosenShort: shortenClause(chosenClean, 96),
    });
  }

  const strongestByOrder = [...cues]
    .filter((c) => c.bennerLevel >= 4)
    .sort((a, b) => b.bennerLevel - a.bennerLevel);
  const growthByOrder = [...cues]
    .filter((c) => c.bennerLevel <= 3)
    .sort((a, b) => a.bennerLevel - b.bennerLevel);

  return { strongestByOrder, growthByOrder };
}

function pickUniqueCue(
  pool: ExtractedScenarioCue[],
  preferredDomains: CompetencyDomainCode[],
  usedIndexes: Set<number>,
): ExtractedScenarioCue | null {
  const byPreferred = pool.find(
    (c) => preferredDomains.includes(c.domain) && !usedIndexes.has(c.questionIndex),
  );
  if (byPreferred) {
    usedIndexes.add(byPreferred.questionIndex);
    return byPreferred;
  }
  const anyUnused = pool.find((c) => !usedIndexes.has(c.questionIndex));
  if (anyUnused) {
    usedIndexes.add(anyUnused.questionIndex);
    return anyUnused;
  }
  return null;
}

function isGenericPlaceholderText(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  if (s.length < 22) return true;
  return /^(không đáng kể|chưa ghi nhận thêm|không có|chưa có dữ liệu|tiếp tục phát huy|cần trau dồi thêm|cần cố gắng thêm|chưa phát hiện|bình thường|ổn định)\.?$/i.test(
    s,
  );
}

function buildEarlyMentorOpinion(params: {
  def: MentorDefinition;
  staffName: string;
  primaryPositionName: string;
  group: PositionGroupKey;
  strongestDomain: CompetencyDomainCode;
  focusDomain: CompetencyDomainCode;
  mostImproved: CompetencyDomainCode | null;
  mostDeclined: CompetencyDomainCode | null;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isDraft: boolean;
  strongCue: ExtractedScenarioCue | null;
  growthCue: ExtractedScenarioCue | null;
}): PersonalMentorOpinion {
  const {
    def,
    primaryPositionName,
    group,
    strongestDomain,
    focusDomain,
    mostImproved,
    mostDeclined,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions,
    isDraft,
    strongCue,
    growthCue,
  } = params;

  const boundary = getPositionBoundaryContext(group, primaryPositionName);
  const strongestLabel = COMPETENCY_DOMAINS[strongestDomain].fullLabel.toLowerCase();
  const focusLabel = COMPETENCY_DOMAINS[focusDomain].fullLabel.toLowerCase();
  const missingNames = missingDomains
    .slice(0, 3)
    .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
    .join(", ");

  let observation = "";
  let selfReflection = "";
  let nextStep = "";

  switch (def.expertId) {
    case "clinical_outpatient_auditor": {
      if (strongCue) {
        observation = `Trong tình huống "${strongCue.scenarioShort}", cách bạn chọn xử lý cho thấy phản xạ thực tế khá chắc tay: bạn chủ động đi thẳng vào khâu cần giải quyết thay vì chờ nhắc.`;
      } else if (mostImproved) {
        observation = `So với kỳ trước, qua ${answeredCount}/${totalQuestions} tình huống đã làm, phản xạ thực hành của bạn ở mảng ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()} đã gọn và chủ động hơn rõ.`;
      } else {
        observation = `Qua ${answeredCount}/${totalQuestions} tình huống vừa chọn, mảng ${strongestLabel} đang là phần bạn xử lý chắc tay và giữ nhịp ổn định nhất.`;
      }

      if (growthCue) {
        selfReflection = `Ở tình huống "${growthCue.scenarioShort}", phương án bạn chọn có xu hướng xử lý gọn cho xong trước mắt. Trong ca làm thật, hãy dừng thêm vài giây chốt lại đầu mối kiểm tra hoặc báo nối với khâu kế tiếp trước khi chuyển lượt.`;
      } else {
        selfReflection = `${boundary.practicalBlindSpot} ${boundary.practicalActivityTip}`;
      }
      nextStep = boundary.practicalActivityTip;
      break;
    }

    case "healthcare_legal_auditor": {
      if (strongCue) {
        observation = `Với tình huống "${strongCue.scenarioShort}", bạn giữ đúng vai trò điều dưỡng và biết dừng đúng chỗ cần xác nhận chuyên môn.`;
      } else if (coveredDomains.length >= 4) {
        observation = `Cách bạn xử lý các tình huống vừa qua cho thấy bạn nắm khá rõ phạm vi việc của mình, ít bị cuốn theo cách làm cảm tính.`;
      } else {
        observation = `Từ những câu đầu tiên, bạn có xu hướng chọn phương án tôn trọng quy trình thay vì tự ý bỏ bước.`;
      }

      if (growthCue) {
        selfReflection = `Khi gặp tình huống "${growthCue.scenarioShort}", cách chọn hiện tại vẫn còn khoảng hở về xác nhận thông tin hoặc phân rõ thẩm quyền. Khi người bệnh giục trong ca, hãy dừng lại xác nhận nhanh với bác sĩ hoặc người phụ trách thay vì trả lời vội cho xong.`;
      } else {
        selfReflection = `${boundary.standardBlindSpot} ${boundary.professionalStandardTip}`;
      }
      nextStep = boundary.professionalStandardTip;
      break;
    }

    case "psychometric_benner_scholar": {
      if (missingDomains.length > 0) {
        observation = `Bạn mới đi qua ${coveredDomains.length}/6 miền (${answeredCount}/${totalQuestions} tình huống${isDraft ? ", đang lưu nháp" : ""}), nên hiện chỉ thấy rõ nếp suy luận ở mảng ${strongestLabel}.`;
        selfReflection = `Còn thiếu dữ liệu ở nhóm ${missingNames}. Khi một vài mảng bị bỏ trống, chính bạn cũng khó thấy mình đang mạnh đều hay chỉ mạnh ở những tình huống quen tay.`;
        nextStep = `Khi tiện tay, mở thêm 2 đến 3 tình huống ở nhóm ${missingNames} và trước khi chọn hãy tự hỏi cách nào chặn được rủi ro ở bước kế tiếp.`;
      } else {
        observation =
          strongestDomain !== focusDomain
            ? `Trên đủ 6 miền đã làm, cách lập luận của bạn khá sắc ở mảng ${strongestLabel}, biết nhìn trước hệ quả của thao tác.`
            : `Các lựa chọn của bạn phân bổ khá đều trên cả 6 miền, cho thấy tư duy xử lý không bị lệch hẳn về một mảng quen thuộc.`;
        selfReflection =
          strongestDomain !== focusDomain
            ? `Độ chênh giữa mảng bạn làm vững (${strongestLabel}) và mảng ${focusLabel} cho thấy thói quen suy luận của bạn chưa bật đều ở mọi loại tình huống. Hãy để ý xem ở mảng ${focusLabel} mình hay chọn theo thói quen cũ hay có dừng lại đối chiếu lý do.`
            : `Khi các mảng tương đối đều nhau, điểm dễ gặp là chọn theo cảm giác quen tay mà ít kiểm tra lại xem hướng dẫn mới có thay đổi gì không.`;
        nextStep = `Tuần tới, nhặt đúng 1 tình huống thuộc mảng ${focusLabel} vừa gặp trong ca, đối chiếu nhanh cách mình làm với hướng dẫn chuyên môn hiện hành trong 10 phút.`;
      }
      break;
    }

    case "patient_safety_qa_auditor": {
      if (strongCue) {
        observation = `Trong tình huống "${strongCue.scenarioShort}", bạn chú ý chặn sớm nguy cơ nhầm lẫn trước khi nó kéo sang khâu sau, đây là thói quen an toàn rất đáng giữ.`;
      } else {
        observation = `Ở mảng ${strongestLabel}, các lựa chọn của bạn cho thấy bạn để ý tới thứ tự kiểm tra và tính mạch lạc của thao tác.`;
      }

      if (growthCue) {
        selfReflection = `Ngược lại, ở tình huống "${growthCue.scenarioShort}", lựa chọn hiện tại vẫn dựa khá nhiều vào việc xử lý tình thế tại chỗ mà chưa có bước kiểm tra chéo hoặc cảnh báo sớm. Cách vá nhanh trong ca là cố định một điểm dừng 10 giây đối chiếu lại trước khi chốt thao tác.`;
      } else {
        selfReflection = `${boundary.safetyBlindSpot} ${boundary.safetyImprovementTip}`;
      }
      nextStep = boundary.safetyImprovementTip;
      break;
    }

    case "org_psych_comm_specialist": {
      if (strongCue) {
        observation = `Trong tình huống "${strongCue.scenarioShort}", bạn chọn cách trao đổi bình tĩnh và rõ ý, giúp người nghe nắm được việc cần làm mà không tăng thêm căng thẳng.`;
      } else {
        observation = `Cách bạn phản hồi cho thấy bạn giữ được sự điềm tĩnh khi đối diện tình huống có áp lực, ít phản ứng vội vàng.`;
      }

      if (growthCue) {
        selfReflection = `Ở tình huống "${growthCue.scenarioShort}", câu trả lời thiên về giải quyết thủ tục nhanh nên phần giải thích hoặc trấn an người đối diện còn hơi mỏng. Lần tới gặp ca tương tự, tách rõ lý do và mốc thời gian chờ trong 1 đến 2 câu ngắn rồi hỏi lại xem họ đã rõ chưa.`;
      } else {
        selfReflection = `${boundary.communicationBlindSpot} ${boundary.communicationTip}`;
      }
      nextStep = boundary.communicationTip;
      break;
    }

    case "independent_red_team": {
      if (mostImproved && mostDeclined && mostImproved !== mostDeclined) {
        observation = `So với các kỳ trước, bạn đang lên tay rõ ở mảng ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()}, cho thấy phần bạn chủ động rèn đã bắt đầu thành phản xạ.`;
        selfReflection = `Cùng lúc đó, mảng ${COMPETENCY_DOMAINS[mostDeclined].fullLabel.toLowerCase()} lại hơi chững nhịp hơn trước. Hãy tự nhìn xem thời gian gần đây có áp lực hay thói quen mới nào khiến bạn ít để ý mảng này hơn không.`;
      } else if (strongestDomain !== focusDomain) {
        observation = `Nhìn tổng thể bài làm, bạn có điểm tựa khá rõ ở mảng ${strongestLabel} và giữ được sự nhất quán khi gặp tình huống quen.`;
        selfReflection = growthCue
          ? `Điểm cần nhìn thẳng nằm ở mảng ${focusLabel}, thể hiện qua tình huống "${growthCue.scenarioShort}": khi gặp ca hơi lệch nhịp thường ngày, bạn có xu hướng chọn phương án an toàn thụ động thay vì chủ động mở bước phối hợp.`
          : `Mảng ${focusLabel} đang là vùng còn mỏng nhất so với phần còn lại của chính bạn. Nhận diện rõ vùng này ngay từ bây giờ giúp bạn tập trung rèn đúng chỗ thay vì học dàn trải.`;
      } else {
        observation = `Các câu trả lời của bạn khá nhất quán và ít mâu thuẫn giữa các tình huống, cho thấy bạn trả lời sát với cách mình làm thật.`;
        selfReflection = growthCue
          ? `Ở tình huống "${growthCue.scenarioShort}", cách xử lý hiện tại mới dừng ở mức đủ an toàn tối thiểu. Nếu muốn tiến thêm một bước, hãy thử đặt mình ở vai người chủ động ngăn tình huống đó tái diễn trong ca.`
          : `Khi nền tảng đã tương đối đều, rủi ro dễ gặp nhất là dừng lại ở vùng quen tay. Thử tự hỏi khâu nào trong tuần vừa rồi khiến bạn phải ngập ngừng lâu nhất.`;
      }
      nextStep = boundary.careerPathTip;
      break;
    }
  }

  return {
    mentorId: def.mentorId,
    expertId: def.expertId,
    mentorName: def.mentorName,
    mentorRole: def.mentorRole,
    focusAxis: def.focusAxis,
    source: "early_guidance",
    observation: sanitizeMentorTextForNurse(observation, {
      stripInternalClinicTerms: boundary.stripInternalClinicTerms,
      redactPositions: [primaryPositionName],
    }),
    selfReflection: sanitizeMentorTextForNurse(selfReflection, {
      stripInternalClinicTerms: boundary.stripInternalClinicTerms,
      redactPositions: [primaryPositionName],
    }),
    nextStep: sanitizeMentorTextForNurse(nextStep, {
      stripInternalClinicTerms: boundary.stripInternalClinicTerms,
      redactPositions: [primaryPositionName],
    }),
    projectLink: "",
  };
}

function adaptPanelOpinionToMentor(params: {
  def: MentorDefinition;
  opinion: IndividualExpertOpinion;
  earlyFallback: PersonalMentorOpinion;
  stripInternalClinicTerms: boolean;
  redactPositions?: Array<string | null | undefined>;
}): PersonalMentorOpinion {
  const { def, opinion, earlyFallback, stripInternalClinicTerms, redactPositions } = params;
  const filterOpts = { stripInternalClinicTerms, redactPositions };

  const sanitizedStrength = sanitizeMentorTextForNurse(opinion.strength || "", filterOpts);
  const sanitizedEvidence = sanitizeMentorTextForNurse(opinion.observedEvidence || "", filterOpts);
  const sanitizedGap = sanitizeMentorTextForNurse(opinion.gap || "", filterOpts);
  const sanitizedRisk = sanitizeMentorTextForNurse(opinion.identifiedRisk || "", filterOpts);
  const sanitizedAction = sanitizeMentorTextForNurse(opinion.nextWeekAction || "", filterOpts);

  let observation = earlyFallback.observation;
  if (sanitizedStrength.length >= 24) {
    observation = sanitizedStrength;
  } else if (sanitizedEvidence.length >= 28) {
    observation = sanitizedEvidence;
  }

  let selfReflection = earlyFallback.selfReflection;
  if (!isGenericPlaceholderText(sanitizedGap)) {
    selfReflection = sanitizedGap;
  } else if (!isGenericPlaceholderText(sanitizedRisk)) {
    selfReflection = sanitizedRisk;
  }

  const nextStep =
    sanitizedAction.length >= 20 ? sanitizedAction : earlyFallback.nextStep;

  return {
    mentorId: def.mentorId,
    expertId: def.expertId,
    mentorName: def.mentorName,
    mentorRole: def.mentorRole,
    focusAxis: def.focusAxis,
    source: "panel_ai",
    observation,
    selfReflection,
    nextStep,
    projectLink: "",
  };
}

/**
 * [QWEN3] Xây dựng 6 Ý kiến Mentor sớm từ 6 Chuyên gia Độc lập cho Báo cáo cá nhân (`/phat-trien`).
 * - Hoạt động ngay từ đợt đầu (chỉ cần >= 1 câu đã trả lời, kể cả bản nháp `in_progress`).
 * - Nạp trực tiếp bằng chứng tình huống từ `questions` + `responses` và tận dụng đủ
 *   `strength` + `gap`/`identifiedRisk` + `nextWeekAction` từ Hội đồng 6 Chuyên gia AI
 *   để người khảo sát nhận diện rõ điểm vững tay và điểm cần soi lại ở bản thân (chuẩn authentic-voice-writer).
 * - Lọc sạch tuyệt đối điểm số, bậc Benner, mã hồ sơ ẩn danh và tên vị trí cụ thể.
 */
export function buildSixExpertMentorGuidance(params: {
  staffName: string;
  primaryPositionName: string;
  primaryGroup?: PositionGroupKey | string;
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
}): SixExpertMentorGuidance {
  const {
    staffName,
    primaryPositionName,
    primaryGroup,
    currentRadar,
    prevRadar,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions,
    isDraft = false,
    panelEvaluation,
    questions,
    responses,
  } = params;

  const group: PositionGroupKey = resolveGroupKey(primaryPositionName, primaryGroup);
  const stripInternalClinicTerms = isExternalWithoutInternalBhyt(group);
  const safeTotal = Math.max(totalQuestions, answeredCount, 1);

  const activePool =
    coveredDomains.length > 0 ? coveredDomains : [...COMPETENCY_DOMAIN_CODES];
  const strongestDomain = [...activePool].sort(
    (a, b) => currentRadar[b] - currentRadar[a],
  )[0];
  const focusDomain = [...activePool].sort(
    (a, b) => currentRadar[a] - currentRadar[b],
  )[0];

  let mostImproved: CompetencyDomainCode | null = null;
  let mostDeclined: CompetencyDomainCode | null = null;
  if (prevRadar && coveredDomains.length > 0) {
    const diffs = coveredDomains
      .map((c) => ({ code: c, diff: currentRadar[c] - prevRadar[c] }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
    }
    const lowest = diffs[diffs.length - 1];
    if (lowest && lowest.diff < -0.15) {
      mostDeclined = lowest.code;
    }
  }

  const opinionByExpert = new Map<string, IndividualExpertOpinion>();
  if (panelEvaluation?.opinions?.length) {
    for (const op of panelEvaluation.opinions) {
      if (op?.expertId) {
        opinionByExpert.set(op.expertId, op);
      }
    }
  }

  const { strongestByOrder, growthByOrder } = extractBehaviorCuesForMentors({
    questions,
    responses,
    stripInternalClinicTerms,
    redactPositions: [primaryPositionName],
  });
  const usedStrongIndexes = new Set<number>();
  const usedGrowthIndexes = new Set<number>();

  let panelUsedCount = 0;
  const mentors: PersonalMentorOpinion[] = SIX_MENTOR_DEFINITIONS.map((def) => {
    const preferred = MENTOR_PREFERRED_DOMAINS[def.expertId];
    const strongCue = pickUniqueCue(strongestByOrder, preferred, usedStrongIndexes);
    const growthCue = pickUniqueCue(growthByOrder, preferred, usedGrowthIndexes);

    const earlyFallback = buildEarlyMentorOpinion({
      def,
      staffName,
      primaryPositionName,
      group,
      strongestDomain,
      focusDomain,
      mostImproved,
      mostDeclined,
      coveredDomains,
      missingDomains,
      answeredCount,
      totalQuestions: safeTotal,
      isDraft,
      strongCue,
      growthCue,
    });

    const matchedOpinion = opinionByExpert.get(def.expertId);
    if (matchedOpinion && (matchedOpinion.strength || matchedOpinion.gap || matchedOpinion.nextWeekAction)) {
      panelUsedCount += 1;
      return adaptPanelOpinionToMentor({
        def,
        opinion: matchedOpinion,
        earlyFallback,
        stripInternalClinicTerms,
        redactPositions: [primaryPositionName],
      });
    }

    return earlyFallback;
  });

  const mode = panelUsedCount > 0 ? "panel_enriched" : "early_roadmap";
  const introNote =
    mode === "panel_enriched"
      ? `6 Mentor đã đọc bài làm của ${staffName} để chỉ ra thói quen thực hành đang làm chắc tay và một điểm nên tự soi lại kèm cách chỉnh ngay trong ca. Nội dung chỉ giúp bạn tự nhìn lại mình, không chấm điểm hay xếp hạng.`
      : `Từ ${answeredCount}/${safeTotal} tình huống ${staffName} vừa chọn, 6 Mentor gửi trước góc nhìn về điểm bạn đang xử lý gọn tay và chỗ nên chỉnh ngay trong ca làm. Nội dung chỉ để bạn tự đối chiếu với thực tế, không chấm điểm.`;

  return {
    mode,
    panelRespondedCount: panelUsedCount,
    introNote: sanitizeMentorTextForNurse(introNote, { stripInternalClinicTerms }),
    mentors,
  };
}

export function resolveMentorChatTarget(rawMentorId?: string | null): ResolvedMentorTarget {
  const normalized = (rawMentorId || "all").trim().toLowerCase();
  if (normalized === "all" || normalized === "panel") {
    return {
      mentorId: "all",
      expertId: "all",
      mentorName: "Cả 6 Mentor Đồng hành",
      mentorRole: "Góc nhìn tổng hợp từ Hội đồng 6 Chuyên gia",
      focusAxis: "all",
    };
  }

  const matched = SIX_MENTOR_DEFINITIONS.find(
    (item) => item.mentorId === normalized || item.expertId === normalized,
  );
  if (matched) {
    return {
      mentorId: matched.mentorId,
      expertId: matched.expertId,
      mentorName: matched.mentorName,
      mentorRole: matched.mentorRole,
      focusAxis: matched.focusAxis,
    };
  }

  return {
    mentorId: "all",
    expertId: "all",
    mentorName: "Cả 6 Mentor Đồng hành",
    mentorRole: "Góc nhìn tổng hợp từ Hội đồng 6 Chuyên gia",
    focusAxis: "all",
  };
}

export function buildMentorChatPrompts(params: {
  target: ResolvedMentorTarget;
  staffName: string;
  primaryPositionName: string;
  primaryGroup?: PositionGroupKey | string;
  isExternal?: boolean;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  projectDirection?: { endGoal?: string; phaseFocus?: string } | null;
  message: string;
  history?: MentorChatHistoryItem[];
}): {
  systemPrompt: string;
  userPrompt: string;
  stripInternalClinicTerms: boolean;
} {
  const {
    target,
    staffName,
    primaryPositionName,
    primaryGroup,
    coveredDomains,
    missingDomains,
    projectDirection,
    message,
    history = [],
  } = params;

  const group: PositionGroupKey = resolveGroupKey(primaryPositionName, primaryGroup);
  const stripInternalClinicTerms = isExternalWithoutInternalBhyt(group);

  let boundaryRule =
    "Tôn trọng đúng phạm vi nhiệm vụ của điều dưỡng tại vị trí hiện tại, không tư vấn vượt thẩm quyền bác sĩ.";
  if (group === "dieu_duong_tong_quat") {
    boundaryRule =
      "Người trao đổi thuộc nhóm Điều dưỡng Tổng quát ngoài phòng khám (hiện chưa làm chuyên môn điều dưỡng nội bộ). Giữ tông giọng ấm áp, truyền cảm hứng kết nối lại tình yêu nghề; TUYỆT ĐỐI KHÔNG nhắc quy trình HIS, BHYT, BHXH hay xuất toán nội bộ.";
  } else if (group === "san_phu") {
    boundaryRule =
      "Người trao đổi làm chuyên môn Sản - Phụ khoa ngoại trú (Nữ hộ sinh / Điều dưỡng Sản - Phụ). Tập trung vào thực hành Sản - Phụ khoa ngoại trú an toàn, kín đáo; TUYỆT ĐỐI KHÔNG nhắc quy trình HIS, BHYT, BHXH nội bộ phòng khám.";
  } else if (group === "khnv") {
    boundaryRule =
      "Người trao đổi công tác tại Phòng Kế hoạch Nghiệp vụ (KHNV). Tập trung vào quản trị chuyên môn, quy trình, hồ sơ, chất lượng, điều phối; TUYỆT ĐỐI KHÔNG gán tình huống tiêm truyền, làm thủ thuật lâm sàng trực tiếp hay đo sinh hiệu.";
  } else if (group === "tiep_nhan") {
    boundaryRule =
      "Người trao đổi làm khu vực Tiếp nhận. Tập trung vào tiếp đón, đăng ký, hẹn lịch, điều phối hành chính; không gán tư vấn thuốc hay thủ thuật lâm sàng.";
  } else if (group === "sinh_hieu") {
    boundaryRule =
      "Người trao đổi làm khu vực Đo sinh hiệu. Tập trung vào đo dấu hiệu sinh tồn, sàng lọc dấu hiệu cảnh báo và điều phối luồng khám; không gán lấy máu hay thủ thuật.";
  } else if (group === "thanh_trung") {
    boundaryRule =
      "Người trao đổi công tác tại Khu Thanh trùng / Đơn vị TKTT (QĐ 4079/QĐ-BYT). Tập trung vào phân loại Spaulding, làm sạch chống biofilm, đóng gói 1 chiều, hấp ướt, ngâm KKMĐC, giám sát 3 tầng, kho vô khuẩn và thu hồi mẻ lỗi; TUYỆT ĐỐI KHÔNG gán tình huống khám bệnh trực tiếp, tư vấn thuốc hay đo sinh hiệu.";
  }

  const coveredText =
    coveredDomains.length > 0
      ? coveredDomains.map((c) => COMPETENCY_DOMAINS[c].shortLabel).join(", ")
      : "chưa có dữ liệu khảo sát";
  const missingText =
    missingDomains.length > 0
      ? missingDomains.map((c) => COMPETENCY_DOMAINS[c].shortLabel).join(", ")
      : "đã phủ đủ 6 miền";

  const safePhase = sanitizeMentorTextForNurse(projectDirection?.phaseFocus || "", {
    stripInternalClinicTerms,
  });
  const safeGoal = sanitizeMentorTextForNurse(projectDirection?.endGoal || "", {
    stripInternalClinicTerms,
  });

  const systemPrompt = [
    `Bạn đang đóng vai "${target.mentorName}" (${target.mentorRole}) trong Hội đồng 6 Chuyên gia đồng hành phát triển năng lực điều dưỡng.`,
    "NGUYÊN TẮC BẮT BUỘC:",
    "- TUYỆT ĐỐI KHÔNG nhắc tới bất kỳ con số điểm đánh giá nào, KHÔNG nhắc 'Bậc 1..5', 'Benner level', xếp hạng hay thuật ngữ chấm điểm nội bộ.",
    "- TUYỆT ĐỐI KHÔNG nêu tên vị trí việc làm cụ thể (như tên phòng/bộ phận đang làm) trong câu trả lời vì đang trong giai đoạn khảo sát năng lực và tìm vị trí thích ứng.",
    `- ${boundaryRule}`,
    "PHONG CÁCH VIẾT TỰ NHIÊN (CHUẨN AUTHENTIC VOICE WRITER / WP:AISIGNS):",
    "- Mở đầu trực diện từ thực tế công việc hoặc tình huống người hỏi đang gặp (Problem-First). CẤM rào đón kiểu chatbot ('Câu hỏi rất hay!', 'Cảm ơn bạn đã hỏi', 'Dưới đây là 3 gợi ý nhỏ...').",
    "- CẤM khẩu hiệu rỗng ('nâng tầm chất lượng', 'lấy người bệnh làm trung tâm', 'đóng vai trò then chốt'), CẤM công thức đối lập sáo rỗng ('không chỉ là X mà còn là Y', 'không đến từ X mà là kết quả của Y'), CẤM ép liệt kê đúng 3 mục đánh số 1. 2. 3.",
    "- CẤM dùng cú pháp Markdown (không dùng **in đậm**, *in nghiêng*, # tiêu đề). Hạn chế tối đa dấu gạch ngang dài (—); ưu tiên dấu phẩy, dấu chấm hoặc tách câu đơn.",
    "- Giải thích bằng ví dụ thực tế ngay tại phòng khám hoặc ẩn dụ đời thường trực quan, chỉ rõ ai làm khâu nào và làm bằng cách nào. Ưu tiên gợi ý 1–2 việc nhỏ thử áp dụng ngay trong tuần (tư duy thí điểm nhỏ, không tạo áp lực).",
    "- Giọng văn tiếng Việt chuẩn mực, điềm tĩnh, thấu cảm như đồng nghiệp đi trước chia sẻ thẳng thắn nhưng ấm áp; đan xen câu phức giải thích với câu đơn ngắn chốt ý.",
    "- Viết gọn thành 2–3 đoạn văn ngắn cách nhau một dòng trống (tổng khoảng 110–170 từ). Khi hết ý thì dừng tự nhiên, CẤM đoạn kết tóm tắt ('Tóm lại', 'Nhìn chung') hay lời chúc sáo rỗng ('Chúc bạn luôn vững vàng và tìm thấy niềm vui...').",
  ].join("\n");

  const recentHistory = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "Điều dưỡng" : "Mentor"}: ${h.content.trim()}`)
    .join("\n");

  const userPrompt = [
    `Người đang trao đổi: ${staffName}`,
    `Các miền đã phản hồi gần nhất: ${coveredText}`,
    `Miền còn ít dữ liệu: ${missingText}`,
    safePhase ? `Trọng tâm giai đoạn hiện tại của dự án: ${safePhase}` : "",
    safeGoal ? `Định hướng dài hạn của dự án: ${safeGoal}` : "",
    recentHistory ? `Lịch sử trao đổi gần nhất:\n${recentHistory}` : "",
    `Câu hỏi / chia sẻ mới của điều dưỡng:\n"${message.trim()}"`,
    "Trả lời trực tiếp bằng văn bản thuần chia 2–3 đoạn ngắn tự nhiên, không Markdown, không rào đón hay chúc kết sáo rỗng.",
  ]
    .filter(Boolean)
    .join("\n");

  return { systemPrompt, userPrompt, stripInternalClinicTerms };
}

/**
 * [QWEN3] Instant deterministic fallback (< 2ms, 0đ) khi AI Tầng 1 Local offline/timeout:
 * viết theo chuẩn authentic-voice-writer (đi thẳng vào ý, tách đoạn gọn, không rào đón/Markdown)
 * và tôn trọng tuyệt đối ranh giới vị trí.
 */
export function generateMentorChatFallbackReply(params: {
  target: ResolvedMentorTarget;
  staffName: string;
  primaryPositionName: string;
  primaryGroup?: PositionGroupKey | string;
  missingDomains?: CompetencyDomainCode[];
  message: string;
}): string {
  const {
    target,
    staffName,
    primaryPositionName,
    primaryGroup,
    missingDomains = [],
    message,
  } = params;

  const group: PositionGroupKey = resolveGroupKey(primaryPositionName, primaryGroup);
  const boundary = getPositionBoundaryContext(group, primaryPositionName);
  const lowerMsg = message.toLowerCase();

  const isAskingEbp = /ebp|học|tài liệu|15 phút|đọc|tư duy|chứng cứ/.test(lowerMsg);
  const isAskingCrossPosition = /vị trí khác|hỗ trợ|đa vị trí|chuyển|mở rộng|lộ trình/.test(lowerMsg);
  const isAskingStressOrComm = /áp lực|bức xúc|giao tiếp|người bệnh|khách hàng|mệt|ngại/.test(lowerMsg);

  const missingHint =
    missingDomains.length > 0
      ? `\n\nKhi rảnh, ${staffName} có thể xem thêm vài tình huống ở mảng ${missingDomains
          .slice(0, 2)
          .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
          .join(", ")} để góc nhìn đồng hành sát thực tế hơn.`
      : "";

  let rawReply = "";

  if (target.mentorId === "all") {
    rawReply = `Từ góc nhìn tổng hợp của 6 Mentor, điểm nên làm trước nằm ở thao tác lặp lại hằng ngày. ${boundary.practicalActivityTip}\n\nSong song với chuyên môn, giữ nhịp trao đổi bình tĩnh giúp giảm rất nhiều căng thẳng trong ca. ${boundary.communicationTip}${missingHint}`;
  } else if (target.mentorId === "expert_1") {
    rawReply = isAskingCrossPosition
      ? `Muốn hỗ trợ thêm khu vực khác mà không bị rối nhịp, trước hết cần nắm gọn đầu vào và đầu ra trong công việc hằng ngày.\n\nMỗi tuần ${staffName} thử chọn đúng một khâu liền kề để quan sát cách đồng nghiệp xử lý trong giờ đông khách, rồi trao đổi nhanh vài phút sau ca để nhớ mạch phối hợp.`
      : `Trong nhịp làm việc hằng ngày, phản xạ thường chững lại nhất khi vừa đông việc vừa gặp tình huống khác thường. ${boundary.practicalActivityTip}\n\nTuần này ${staffName} chỉ cần chọn đúng một thao tác hay bị khựng nhất để làm đều trong 3 đến 5 ngày, tay quen nhịp rồi mọi khâu sau sẽ nhẹ hơn.`;
  } else if (target.mentorId === "expert_2") {
    rawReply = `Điểm dễ gây lúng túng nhất trong thực tế là những tình huống nằm sát ranh giới nhiệm vụ. ${boundary.professionalStandardTip}\n\nKhi còn phân vân một bước xử lý có thuộc phạm vi của mình hay không, dừng lại xác nhận nhanh với người phụ trách hoặc bác sĩ là cách làm chắc tay và an toàn nhất cho cả người bệnh lẫn ${staffName}.`;
  } else if (target.mentorId === "expert_3") {
    rawReply = isAskingEbp
      ? `Với 15 phút mỗi tuần, đừng cố đọc tài liệu dài dễ nản. ${staffName} chỉ cần nhặt đúng một tình huống thật vừa gặp trong ca, viết ra một câu hỏi ngắn gọn rồi đối chiếu với một khuyến cáo tin cậy hoặc hỏi lại đồng nghiệp có kinh nghiệm.\n\nLàm đều từng mẩu nhỏ như vậy dễ nhớ lâu hơn nhiều so với việc gom lại học một lần.${missingHint}`
      : `Cách rèn tư duy thực hành nhẹ nhàng nhất là sau một tình huống hơi khó, tự hỏi lại một câu: nếu gặp ca tương tự vào tuần sau, mình sẽ đổi khâu nào để người bệnh dễ hiểu và an toàn hơn.\n\nChỉ cần giữ thói quen nhìn lại ngắn gọn như vậy, kinh nghiệm ca trực sẽ tự động gom thành phản xạ nghề nghiệp.${missingHint}`;
  } else if (target.mentorId === "expert_4") {
    rawReply = `Nhiều sai sót lặp lại trong ca không phải do sơ suất cá nhân, mà do một bước thao tác đang quá dễ nhầm. ${boundary.safetyImprovementTip}\n\nTuần này ${staffName} thử ghi lại đúng một điểm nhỏ thấy rườm rà hoặc dễ sót trong công việc hằng ngày, rồi bàn thử với nhóm xem có thể rút gọn cách kiểm tra chéo hay không.`;
  } else if (target.mentorId === "expert_5") {
    rawReply = isAskingStressOrComm
      ? `Khi người bệnh đang sốt ruột hoặc ca làm bị dồn áp lực, phản xạ tự nhiên của mình hay là nói nhanh hơn để giải quyết cho xong, nhưng cách đó lại dễ làm cả hai bên căng thẳng thêm.\n\nLần tới gặp tình huống như vậy, ${staffName} thử dừng khoảng hai giây để nghe trọn câu người bệnh nói, sau đó giải thích từng bước thật ngắn và rõ mốc thời gian chờ.`
      : `Trong môi trường ngoại trú nhịp nhanh, cách mở lời bình tĩnh thường quyết định phần lớn bầu không khí của cả lượt khám. ${boundary.communicationTip}`;
  } else {
    rawReply = isAskingCrossPosition
      ? `Để mở rộng sang các vị trí khác một cách chắc chắn, nền tảng vẫn là làm chủ nhịp công việc hiện tại trước.\n\nThay vì học dàn trải nhiều mảng cùng lúc, ${staffName} chọn trước một khâu phối hợp liên phòng hay chạm tới nhất để làm quen trong tháng này.${missingHint}`
      : `Lộ trình nghề nghiệp đi bền nhất khi mỗi giai đoạn chỉ tập trung vào một bước chuyển rõ ràng. ${boundary.careerPathTip}${missingHint}`;
  }

  return sanitizeMentorTextForNurse(rawReply, {
    stripInternalClinicTerms: boundary.stripInternalClinicTerms,
    preserveParagraphs: true,
    redactPositions: [primaryPositionName],
  });
}
