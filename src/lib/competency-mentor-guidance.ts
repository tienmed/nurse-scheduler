import {
  classifyPositionGroup,
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  isExternalWithoutInternalBhyt,
  type PositionGroupKey,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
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
  nextStep: string;
  projectLink: string;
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
 * [QWEN3] Bộ lọc nhân văn (Defense-in-Depth) cho toàn bộ nội dung Mentor gửi tới điều dưỡng:
 * - Loại sạch tuyệt đối điểm số, thang điểm, nhãn bậc Benner (1–5), chỉ số thẩm định nội bộ
 *   và tên trường cấu hình nội bộ của Quản lý.
 * - Với nhóm ngoài PK không dùng HIS/BHYT (`dieu_duong_tong_quat`, `san_phu`), loại sạch
 *   thuật ngữ quy trình nội bộ phòng khám.
 */
export function sanitizeMentorTextForNurse(
  rawText: string,
  options?: { stripInternalClinicTerms?: boolean },
): string {
  if (!rawText) return "";

  let cleaned = rawText
    .replace(/\s+/g, " ")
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
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (options?.stripInternalClinicTerms) {
    cleaned = cleaned
      .replace(/\b(?:HIS|BHYT|BHXH|EMR)\b/gi, "hồ sơ chuyên môn")
      .replace(/xuất toán/gi, "sai sót hồ sơ")
      .replace(/phòng khám đa khoa nội bộ/gi, "môi trường chăm sóc ngoại trú")
      .replace(/\s{2,}/g, " ")
      .trim();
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
  primaryPositionName: string,
): {
  practicalActivityTip: string;
  professionalStandardTip: string;
  safetyImprovementTip: string;
  communicationTip: string;
  careerPathTip: string;
  stripInternalClinicTerms: boolean;
} {
  const stripInternalClinicTerms = isExternalWithoutInternalBhyt(group);

  if (group === "dieu_duong_tong_quat") {
    return {
      practicalActivityTip:
        "Chọn 1 tình huống giao tiếp hoặc chăm sóc sức khỏe gần gũi trong đời sống hằng ngày để tự hình dung cách một người điều dưỡng quan sát và hỗ trợ an toàn.",
      professionalStandardTip:
        "Ôn lại nhẹ nhàng các nguyên tắc chăm sóc điều dưỡng nền tảng, an toàn người bệnh và đạo đức nghề nghiệp mà không cần tạo áp lực về quy trình hành chính.",
      safetyImprovementTip:
        "Giữ thói quen nhận diện sớm các dấu hiệu bất thường về sức khỏe và nguyên tắc phòng ngừa rủi ro cơ bản để luôn sẵn sàng khi có cơ hội quay lại chuyên môn.",
      communicationTip:
        "Sự thấu cảm và thái độ lắng nghe chân thành chính là sợi dây giữ lửa nghề điều dưỡng đẹp nhất — hãy ghi nhận từng bước bạn kết nối lại với chuyên môn đã được đào tạo.",
      careerPathTip:
        "Đi từng bước thoải mái từ việc khơi lại tư duy nghề nghiệp, cập nhật kiến thức nền tảng đến mở rộng khả năng quay lại thực hành chuyên môn trong tương lai khi phù hợp.",
      stripInternalClinicTerms: true,
    };
  }

  if (group === "san_phu") {
    return {
      practicalActivityTip:
        "Trong thực hành Sản - Phụ khoa ngoại trú, chú ý chuẩn hóa chuỗi hỏi bệnh sử thai kỳ (LMP/PARA), chuẩn bị kín đáo khi phụ khám và hướng dẫn dấu hiệu cảnh báo rõ ràng cho thai phụ.",
      professionalStandardTip:
        "Giữ vững ranh giới tư vấn chuyên môn của Nữ hộ sinh/Điều dưỡng Sản - Phụ khoa, tuân thủ chặt quy trình vô khuẩn dụng cụ phụ khoa và xử trí ban đầu các tình huống khẩn cấp sản phụ.",
      safetyImprovementTip:
        "Luôn đặt quyền riêng tư, kiểm soát nhiễm khuẩn dụng cụ thăm khám và nhận diện sớm dấu hiệu nguy hiểm thai kỳ làm ưu tiên hàng đầu trong mỗi lượt chăm sóc.",
      communicationTip:
        "Duy trì giọng nói nhẹ nhàng, kín đáo và dùng kỹ thuật kiểm tra mức độ hiểu (Teach-Back) giúp thai phụ và phụ nữ thăm khám cảm thấy an tâm, được tôn trọng.",
      careerPathTip:
        "Tiếp tục đào sâu thực hành Sản - Phụ khoa ngoại trú theo bằng chứng mới, từng bước xây dựng phong thái chuyên nghiệp và sẵn sàng chia sẻ kinh nghiệm chăm sóc bà mẹ — phụ nữ.",
      stripInternalClinicTerms: true,
    };
  }

  if (group === "khnv") {
    return {
      practicalActivityTip:
        "Trong tuần tới, chọn 1 đầu việc điều phối hồ sơ, lịch đoàn khám sức khỏe hoặc rà soát quy trình tại Phòng Kế hoạch Nghiệp vụ để chuẩn hóa thao tác kiểm tra chéo giảm phải chỉnh sửa lặp lại.",
      professionalStandardTip:
        "Củng cố vững vàng phân cấp thẩm quyền, quy chế chuyên môn, tiêu chuẩn chất lượng phòng khám và quy định hồ sơ pháp lý để tham mưu mạch lạc, đúng vai trò Phòng KHNV.",
      safetyImprovementTip:
        "Nhìn các phản ánh và sai sót hồ sơ dưới góc độ cải tiến quy trình hệ thống (PDCA), biến mỗi điểm nghẽn phát hiện được thành giải pháp phòng ngừa chung cho toàn phòng khám.",
      communicationTip:
        "Khi trao đổi điều phối giữa các bộ phận hoặc giải đáp phản ánh, giữ phong thái điềm tĩnh, trung lập và rõ đầu mối sẽ giúp đồng nghiệp hợp tác thuận lợi hơn.",
      careerPathTip:
        "Mở rộng năng lực từ vận hành chuẩn xác các mảng được giao sang tư duy điều phối liên phòng, chuẩn hóa chất lượng và đồng hành hỗ trợ đồng nghiệp trẻ.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "tiep_nhan") {
    return {
      practicalActivityTip:
        "Tập trung làm mượt khâu tiếp đón, xác nhận đúng thông tin đăng ký, phân luồng người bệnh ưu tiên và kết nối rõ ràng qua điện thoại nội bộ khi cần phối hợp với các khu vực ở xa.",
      professionalStandardTip:
        "Giữ vững ranh giới nghiệp vụ hành chính — đăng ký khám, hẹn lịch và tiếp nhận chỉ định từ bên ngoài, chuyển ngay các câu hỏi chuyên môn lâm sàng về đúng khu vực phụ trách.",
      safetyImprovementTip:
        "Kiểm tra đối chiếu chính xác thông tin nhận diện người bệnh ngay từ khâu đầu vào giúp giảm thiểu tối đa nhầm lẫn cho toàn bộ chuỗi khám chữa bệnh phía sau.",
      communicationTip:
        "Một lời chào ấm áp, thông tin thời gian chờ minh bạch và sự kiên nhẫn khi người bệnh lo lắng tạo nên ấn tượng tin cậy đầu tiên cho cả phòng khám.",
      careerPathTip:
        "Phát triển từ thành thạo thủ tục đầu vào sang nắm bắt nhịp vận hành liên khu vực để điều phối luồng khách chủ động và hỗ trợ đồng nghiệp hiệu quả.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "sinh_hieu") {
    return {
      practicalActivityTip:
        "Trong mỗi lượt đo dấu hiệu sinh tồn, rèn thói quen ghi nhận đầy đủ thời gian thực, nhận diện nhanh chỉ số bất thường và hướng dẫn rõ đường đi tới phòng khám hoặc cận lâm sàng.",
      professionalStandardTip:
        "Thực hiện chuẩn kỹ thuật đo sinh hiệu và điều phối người bệnh đúng phạm vi nhiệm vụ, phối hợp kịp thời với khu vực cấp cứu hoặc đo điện tim khi phát hiện dấu hiệu cảnh báo.",
      safetyImprovementTip:
        "Quan sát tổng trạng người bệnh ngay tại sảnh chờ và báo ngay cho bác sĩ khi thấy dấu hiệu bất thường là hàng rào an toàn sớm rất giá trị của phòng khám ngoại trú.",
      communicationTip:
        "Giải thích ngắn gọn ý nghĩa bước đo và hướng dẫn khu vực tiếp theo bằng ngôn ngữ dễ hiểu giúp người bệnh giảm căng thẳng khi di chuyển trong phòng khám.",
      careerPathTip:
        "Tiếp tục làm chủ nhịp sàng lọc ban đầu, đồng thời tìm hiểu sâu hơn cách phối hợp liên hoàn với các khu vực lân cận để xử lý êm đẹp giờ cao điểm.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "cap_cuu") {
    return {
      practicalActivityTip:
        "Duy trì kiểm tra sẵn sàng phương tiện cấp cứu đầu ca và thuần thục chuỗi báo động, huy động hỗ trợ liên khu vực khi phát sinh tình huống khẩn cấp bất ngờ.",
      professionalStandardTip:
        "Nắm chắc các bước xử trí cấp cứu ban đầu, phác đồ phản vệ và nguyên tắc phối hợp theo y lệnh rõ ràng trong môi trường áp lực thời gian cao.",
      safetyImprovementTip:
        "Giữ kỷ luật đối chiếu an toàn, ghi chép thời gian thực và rà soát lại bài học sau mỗi tình huống khẩn để không ngừng nâng độ tin cậy cho ê-kíp.",
      communicationTip:
        "Truyền đạt ngắn gọn, rõ ràng theo cấu trúc SBAR với bác sĩ và trấn an kịp thời người nhà giúp giữ bình tĩnh cho cả ê-kíp trong tình huống cấp bách.",
      careerPathTip:
        "Hướng tới vai trò trụ cột xử lý tình huống nhanh, từng bước chia sẻ kinh nghiệm thực chiến và đồng hành huấn luyện phản xạ an toàn cho đồng nghiệp.",
      stripInternalClinicTerms: false,
    };
  }

  if (group === "sieu_am") {
    return {
      practicalActivityTip:
        "Chủ động rà soát danh sách chỉ định và hướng dẫn chuẩn bị tiền siêu âm sớm, đồng thời sẵn sàng phương án điều phối linh hoạt khi lịch kỹ thuật hoặc máy móc thay đổi đột xuất.",
      professionalStandardTip:
        "Giữ chuẩn quy trình vô khuẩn đầu dò, bảo mật hình ảnh — thông tin người bệnh và phối hợp nhịp nhàng với phòng khám chuyên khoa khi cần xác nhận lại chỉ định.",
      safetyImprovementTip:
        "Kiểm soát nhiễm khuẩn đầu dò giữa các lượt khám và đối chiếu đúng người bệnh — đúng vị trí siêu âm giúp bảo vệ an toàn tuyệt đối cho người bệnh.",
      communicationTip:
        "Thông báo kịp thời, tế nhị khi người bệnh cần chờ thêm hoặc chuyển phòng siêu âm giúp giữ trải nghiệm khám bệnh nhẹ nhàng và tôn trọng.",
      careerPathTip:
        "Phát triển từ vận hành trơn tru khu vực Siêu âm sang nâng cao kỹ năng điều phối linh hoạt và phối hợp chuyên sâu với các phòng khám chuyên khoa.",
      stripInternalClinicTerms: false,
    };
  }

  // Mặc định cho các phòng khám chuyên khoa / thủ thuật / RHM / vị trí lâm sàng ngoại trú khác
  return {
    practicalActivityTip: `Trong tuần tới tại ${primaryPositionName}, tập trung làm mượt 1 khâu phối hợp bàn giao giữa ca sáng — ca chiều hoặc hướng dẫn người bệnh sau khám thật rõ ràng, dễ nhớ.`,
    professionalStandardTip: `Tiếp tục giữ vững chuẩn mực quy trình chuyên môn, rà soát kỹ tiền sử dị ứng/chỉ định và tuân thủ đúng phạm vi thực hành điều dưỡng tại ${primaryPositionName}.`,
    safetyImprovementTip:
      "Duy trì thói quen nhận diện sớm rủi ro an toàn người bệnh, kiểm soát nhiễm khuẩn và chia sẻ cởi mở các bài học thực tế để cùng tập thể cải tiến bền vững.",
    communicationTip:
      "Kết hợp lắng nghe thấu cảm với cách giải thích ngắn gọn, kiểm tra lại mức độ hiểu của người bệnh giúp tăng sự tin cậy và giảm lo âu trong suốt buổi khám.",
    careerPathTip: `Từng bước đi từ làm chủ vững vàng ${primaryPositionName} sang sẵn sàng hỗ trợ các phòng khám cùng khu vực và chia sẻ kinh nghiệm với đồng nghiệp mới.`,
    stripInternalClinicTerms: false,
  };
}

function buildEarlyMentorOpinion(params: {
  def: MentorDefinition;
  staffName: string;
  primaryPositionName: string;
  group: PositionGroupKey;
  strongestDomain: CompetencyDomainCode;
  focusDomain: CompetencyDomainCode;
  mostImproved: CompetencyDomainCode | null;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isDraft: boolean;
  projectEndGoal: string;
  projectPhaseFocus: string;
}): PersonalMentorOpinion {
  const {
    def,
    primaryPositionName,
    group,
    strongestDomain,
    focusDomain,
    mostImproved,
    coveredDomains,
    missingDomains,
    answeredCount,
    totalQuestions,
    isDraft,
    projectEndGoal,
    projectPhaseFocus,
  } = params;

  const boundary = getPositionBoundaryContext(group, primaryPositionName);
  const strongestLabel = COMPETENCY_DOMAINS[strongestDomain].fullLabel.toLowerCase();
  const focusLabel = COMPETENCY_DOMAINS[focusDomain].fullLabel.toLowerCase();
  const missingNames = missingDomains
    .slice(0, 3)
    .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
    .join(", ");

  const safePhase = projectPhaseFocus
    ? `trọng tâm giai đoạn hiện tại (${projectPhaseFocus})`
    : "nhịp đồng hành phát triển năng lực định kỳ của dự án";
  const safeEndGoal = projectEndGoal
    ? `mục tiêu dài hạn của dự án (${projectEndGoal})`
    : "mục tiêu xây dựng đội ngũ điều dưỡng vững chuyên môn, chủ động và nhân văn";

  let observation = "";
  let nextStep = "";
  let projectLink = "";

  switch (def.expertId) {
    case "clinical_outpatient_auditor": {
      observation = mostImproved
        ? `Qua ${answeredCount}/${totalQuestions} tình huống đã chia sẻ tại ${primaryPositionName}, bạn đang thể hiện sự chủ động rõ nét hơn ở khía cạnh ${COMPETENCY_DOMAINS[mostImproved].fullLabel.toLowerCase()} trong nhịp làm việc thực tế.`
        : `Từ những tình huống đầu tiên bạn chọn tại ${primaryPositionName}, có thể thấy nền tảng xử lý khá vững ở khía cạnh ${strongestLabel}.`;
      nextStep = boundary.practicalActivityTip;
      projectLink = `Mỗi tình huống thực tế bạn suy ngẫm hằng tuần đều giúp nối sát thực hành ca trực với ${safePhase}.`;
      break;
    }
    case "healthcare_legal_auditor": {
      observation =
        coveredDomains.length >= 4
          ? `Cách bạn tiếp cận các tình huống tại ${primaryPositionName} cho thấy ý thức tôn trọng quy trình chuẩn và phối hợp đúng vai trò chuyên môn.`
          : `Những lựa chọn bước đầu của bạn phản ánh sự cẩn trọng trong chuẩn mực nghề nghiệp tại ${primaryPositionName}; khi có thêm dữ liệu ở các miền còn lại, định hướng chuyên môn sẽ càng rõ nét hơn.`;
      nextStep = boundary.professionalStandardTip;
      projectLink = `Giữ vững chuẩn mực chuyên môn từ sớm là nền tảng an toàn để bạn tiến xa cùng ${safeEndGoal}.`;
      break;
    }
    case "psychometric_benner_scholar": {
      observation =
        missingDomains.length > 0
          ? `Hiện bạn đã mở góc nhìn ở ${coveredDomains.length}/6 miền năng lực (${answeredCount}/${totalQuestions} tình huống${isDraft ? ", đang lưu nháp" : ""}). Các miền ${missingNames} còn trống nên bức tranh tư duy lâm sàng mới ở bước phác thảo ban đầu.`
          : `Bạn đã chia sẻ đầy đủ trên cả 6 miền năng lực, tạo cơ sở tin cậy để theo dõi sự mở rộng tư duy thực hành theo thời gian.`;
      nextStep =
        missingDomains.length > 0
          ? `Khi thuận tiện, hãy thử hoàn thiện thêm vài tình huống ở nhóm ${missingNames} và dành 5 phút tự hỏi "vì sao cách này an toàn hơn" để rèn tư duy dựa trên bằng chứng (EBP).`
          : `Trong tuần tới, chọn 1 tình huống gần gũi với ${focusLabel} để tự đối chiếu kinh nghiệm cá nhân với hướng dẫn chuyên môn mới (EBP).`;
      projectLink =
        "Mỗi kỳ phản hồi không phải để chấm điểm, mà giúp bạn tự nhìn thấy cách lập luận nghề nghiệp của mình sâu sắc hơn qua từng tháng.";
      break;
    }
    case "patient_safety_qa_auditor": {
      observation = `Điểm đáng ghi nhận trong các lựa chọn của bạn là tinh thần quan tâm tới trải nghiệm an toàn và sự mạch lạc khi xử lý tình huống liên quan đến ${strongestLabel}.`;
      nextStep = boundary.safetyImprovementTip;
      projectLink = `Tư duy phát hiện sớm rủi ro và cải tiến nhẹ nhàng mỗi tuần chính là đóng góp thiết thực nhất của bạn vào ${safeEndGoal}.`;
      break;
    }
    case "org_psych_comm_specialist": {
      observation = `Cảm ơn bạn đã chia sẻ chân thật các lựa chọn của mình — đây là dấu hiệu tích cực của sự tự tin và tinh thần sẵn sàng lắng nghe chính mình trong nghề điều dưỡng.`;
      nextStep = boundary.communicationTip;
      projectLink =
        "Dự án luôn đặt sự thoải mái tâm lý lên hàng đầu: giữ được niềm vui và sự bình tĩnh trong giao tiếp sẽ giúp bạn bền bỉ đường dài.";
      break;
    }
    case "independent_red_team": {
      observation =
        strongestDomain !== focusDomain
          ? `Hành trình phát triển của bạn đang có điểm tựa tốt từ ${strongestLabel}; đồng thời còn nhiều dư địa thú vị để bồi đắp thêm ở khía cạnh ${focusLabel}.`
          : `Bạn đang khởi đầu hành trình phát triển cá nhân rất đều tay tại ${primaryPositionName}, tạo đà thuận lợi cho các bước mở rộng tiếp theo.`;
      nextStep = boundary.careerPathTip;
      projectLink = `Lộ trình cá nhân của bạn sẽ đồng hành cùng ${safePhase}, từng bước mở rộng từ vững vị trí hiện tại sang tư duy chủ động và sẻ chia cùng tập thể.`;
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
    }),
    nextStep: sanitizeMentorTextForNurse(nextStep, {
      stripInternalClinicTerms: boundary.stripInternalClinicTerms,
    }),
    projectLink: sanitizeMentorTextForNurse(projectLink, {
      stripInternalClinicTerms: boundary.stripInternalClinicTerms,
    }),
  };
}

function adaptPanelOpinionToMentor(params: {
  def: MentorDefinition;
  opinion: IndividualExpertOpinion;
  earlyFallback: PersonalMentorOpinion;
  stripInternalClinicTerms: boolean;
}): PersonalMentorOpinion {
  const { def, opinion, earlyFallback, stripInternalClinicTerms } = params;
  const sanitizedStrength = sanitizeMentorTextForNurse(opinion.strength || "", {
    stripInternalClinicTerms,
  });
  const sanitizedAction = sanitizeMentorTextForNurse(opinion.nextWeekAction || "", {
    stripInternalClinicTerms,
  });

  const observation =
    sanitizedStrength.length >= 24 ? sanitizedStrength : earlyFallback.observation;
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
    nextStep,
    projectLink: earlyFallback.projectLink,
  };
}

/**
 * [QWEN3] Xây dựng 6 Ý kiến Mentor sớm từ 6 Chuyên gia Độc lập cho Báo cáo cá nhân (`/phat-trien`).
 * - Hoạt động ngay từ đợt đầu (chỉ cần >= 1 câu đã trả lời, kể cả bản nháp `in_progress`).
 * - Nếu đã có kết quả `IndividualExpertPanelReport` từ Hội đồng 6 Chuyên gia AI: chuyển hóa &
 *   lọc sạch tuyệt đối mọi điểm số/bậc Benner thành lời khuyên Mentor đồng hành cá nhân hóa.
 * - Nếu chưa có hoặc còn thiếu chuyên gia: bổ sung ngay nhận định Mentor sớm theo đúng vị trí,
 *   ranh giới nghiệp vụ, các miền đã trả lời/còn trống và mục tiêu lộ trình dự án.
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
    projectDirection,
    panelEvaluation,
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
  if (prevRadar && coveredDomains.length > 0) {
    const diffs = coveredDomains
      .map((c) => ({ code: c, diff: currentRadar[c] - prevRadar[c] }))
      .sort((a, b) => b.diff - a.diff);
    if (diffs[0] && diffs[0].diff > 0.15) {
      mostImproved = diffs[0].code;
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

  const projectEndGoal = sanitizeMentorTextForNurse(
    projectDirection?.endGoal || "",
    { stripInternalClinicTerms },
  );
  const projectPhaseFocus = sanitizeMentorTextForNurse(
    projectDirection?.phaseFocus || "",
    { stripInternalClinicTerms },
  );

  let panelUsedCount = 0;
  const mentors: PersonalMentorOpinion[] = SIX_MENTOR_DEFINITIONS.map((def) => {
    const earlyFallback = buildEarlyMentorOpinion({
      def,
      staffName,
      primaryPositionName,
      group,
      strongestDomain,
      focusDomain,
      mostImproved,
      coveredDomains,
      missingDomains,
      answeredCount,
      totalQuestions: safeTotal,
      isDraft,
      projectEndGoal,
      projectPhaseFocus,
    });

    const matchedOpinion = opinionByExpert.get(def.expertId);
    if (matchedOpinion && (matchedOpinion.strength || matchedOpinion.nextWeekAction)) {
      panelUsedCount += 1;
      return adaptPanelOpinionToMentor({
        def,
        opinion: matchedOpinion,
        earlyFallback,
        stripInternalClinicTerms,
      });
    }

    return earlyFallback;
  });

  const mode = panelUsedCount > 0 ? "panel_enriched" : "early_roadmap";
  const introNote =
    mode === "panel_enriched"
      ? `6 Chuyên gia đồng hành cùng dự án đã gửi góc nhìn Mentor riêng dành cho ${staffName} — tập trung gợi ý phát triển tư duy, hoạt động thực hành và lộ trình nghề nghiệp (không chấm điểm, không xếp hạng).`
      : `Dựa trên ${answeredCount}/${safeTotal} tình huống bạn vừa chia sẻ, 6 Chuyên gia đồng hành đã gửi sớm những gợi ý Mentor đầu tiên cho hành trình phát triển của ${staffName} — hoàn toàn mang tính khích lệ và định hướng thực tế.`;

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
    "- Trả lời bằng tiếng Việt ấm áp, tôn trọng, chân thành như một người Mentor đồng hành phát triển bản thân.",
    "- TUYỆT ĐỐI KHÔNG nhắc tới bất kỳ con số điểm đánh giá nào, KHÔNG nhắc 'Bậc 1..5', 'Benner level', xếp hạng hay thuật ngữ chấm điểm nội bộ.",
    "- Đưa ra 2–3 gợi ý hành động nhỏ, thực tế, dễ áp dụng ngay trong tuần (ngắn gọn, tối đa ~180 từ).",
    `- ${boundaryRule}`,
  ].join("\n");

  const recentHistory = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "Điều dưỡng" : "Mentor"}: ${h.content.trim()}`)
    .join("\n");

  const userPrompt = [
    `Người đang trao đổi: ${staffName}`,
    `Vị trí hiện tại: ${primaryPositionName}`,
    `Các miền đã phản hồi gần nhất: ${coveredText}`,
    `Miền còn ít dữ liệu: ${missingText}`,
    safePhase ? `Trọng tâm giai đoạn hiện tại của dự án: ${safePhase}` : "",
    safeGoal ? `Định hướng dài hạn của dự án: ${safeGoal}` : "",
    recentHistory ? `Lịch sử trao đổi gần nhất:\n${recentHistory}` : "",
    `Câu hỏi / chia sẻ mới của điều dưỡng:\n"${message.trim()}"`,
    "Hãy phản hồi ngắn gọn, thực tế và khích lệ đúng vai trò Mentor của bạn.",
  ]
    .filter(Boolean)
    .join("\n");

  return { systemPrompt, userPrompt, stripInternalClinicTerms };
}

/**
 * [QWEN3] Instant deterministic fallback (< 2ms, 0đ) khi AI Tầng 1 Local offline/timeout:
 * luôn trả về lời khuyên Mentor ấm áp, sát câu hỏi và tôn trọng tuyệt đối ranh giới vị trí.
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
      ? ` Khi thuận tiện, bạn cũng có thể thử xem thêm vài tình huống ở mảng ${missingDomains
          .slice(0, 2)
          .map((d) => COMPETENCY_DOMAINS[d].shortLabel.toLowerCase())
          .join(", ")} để góc nhìn đồng hành đầy đủ hơn.`
      : "";

  let rawReply = "";

  if (target.mentorId === "all") {
    rawReply = `Chào ${staffName}, cảm ơn bạn đã chủ động trao đổi cùng 6 Mentor! Từ góc nhìn tổng hợp tại ${primaryPositionName}: (1) Về thực hành hằng ngày: ${boundary.practicalActivityTip} (2) Về giao tiếp và giữ nhịp bình tĩnh: ${boundary.communicationTip} (3) Về định hướng dài hạn: ${boundary.careerPathTip}${missingHint}`;
  } else if (target.mentorId === "expert_1") {
    rawReply = `Chào ${staffName}, với góc nhìn ${target.mentorRole} tại ${primaryPositionName}: ${
      isAskingCrossPosition
        ? `Để sẵn sàng hỗ trợ thêm khu vực khác, bạn hãy bắt đầu từ việc nắm thật chắc nhịp đầu vào — đầu ra của ${primaryPositionName}, sau đó quan sát thêm 1 khâu liền kề mỗi tuần.`
        : boundary.practicalActivityTip
    } Bạn cứ chọn đúng 1 thói quen nhỏ để áp dụng đều trong 3–5 ngày tới là đã thấy khác biệt rõ rệt.`;
  } else if (target.mentorId === "expert_2") {
    rawReply = `Chào ${staffName}, với vai trò ${target.mentorRole}: ${boundary.professionalStandardTip} Khi gặp tình huống còn băn khoăn về ranh giới xử lý, việc chủ động xác nhận lại với người phụ trách hoặc bác sĩ luôn là thói quen chuyên nghiệp và an toàn nhất.`;
  } else if (target.mentorId === "expert_3") {
    rawReply = `Chào ${staffName}, rất vui khi bạn quan tâm đến tư duy học tập! ${
      isAskingEbp
        ? "Với quỹ thời gian 15 phút mỗi tuần, bạn chỉ cần chọn 1 tình huống thật vừa gặp trong tuần, đặt 1 câu hỏi ngắn (PICO đơn giản) rồi đọc 1 khuyến cáo tin cậy hoặc trao đổi nhanh với đồng nghiệp có kinh nghiệm."
        : "Cách rèn tư duy nghề nghiệp bền vững nhất là tự hỏi sau mỗi tình huống khó: 'Điều gì giúp cách xử lý này an toàn và dễ hiểu hơn cho người bệnh?'."
    }${missingHint}`;
  } else if (target.mentorId === "expert_4") {
    rawReply = `Chào ${staffName}, từ góc nhìn ${target.mentorRole}: ${boundary.safetyImprovementTip} Đừng ngại ghi chú lại một điểm nhỏ có thể làm gọn hơn trong công việc hằng ngày — những cải tiến bền vững nhất luôn bắt đầu từ quan sát thực tế của người trực tiếp làm nghề.`;
  } else if (target.mentorId === "expert_5") {
    rawReply = `Chào ${staffName}, cảm ơn bạn đã chia sẻ rất chân thành. ${
      isAskingStressOrComm
        ? "Khi đối diện áp lực hoặc người bệnh đang sốt ruột, hãy dừng lại 2 giây hít thở chậm, lắng nghe trọn vẹn trước khi giải thích từng bước rõ ràng — sự bình tĩnh của bạn sẽ tự nhiên hạ nhiệt cuộc trao đổi."
        : boundary.communicationTip
    } Hãy ghi nhận cả những nỗ lực nhỏ nhất của chính mình sau mỗi ngày làm việc nhé!`;
  } else {
    rawReply = `Chào ${staffName}, từ góc nhìn ${target.mentorRole}: ${
      isAskingCrossPosition
        ? `Bước chuẩn bị tốt nhất để mở rộng sang các vị trí khác là giữ vững nền tảng tại ${primaryPositionName}, chủ động học hỏi quy trình phối hợp liên phòng và đặt cho mình 1 mục tiêu nhỏ mỗi tháng.`
        : boundary.careerPathTip
    }${missingHint}`;
  }

  return sanitizeMentorTextForNurse(rawReply, {
    stripInternalClinicTerms: boundary.stripInternalClinicTerms,
  });
}
