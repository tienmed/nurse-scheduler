import type {
  BennerLevel,
  CareerTrackCode,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  PositionScope,
  StrategicQuestionKind,
} from "@/lib/types";
import {
  CAREER_TRACK_CODES,
  CAREER_TRACK_META,
  COMPETENCY_DOMAIN_CODES,
  getIsoWeekNumber,
  getWeeklyStrategicQuestionKind,
  shuffleOptionsDeterministic,
  type AdaptiveSurveyPlan,
  type PositionGroupKey,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";

import { EXPANDED_POSITION_TEMPLATES } from "@/lib/competency-banks";
import { ICN_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-icn-bank";
import { TT46_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-tt46-bank";
import { KH2009_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-kh2009-bank";
import { LUAT_KBCB_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-luat-kbcb-bank";
import { LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-luat-bhxh-bhyt-bank";
import { CLINIC_PRACTICE_COMPETENCY_TEMPLATES } from "@/lib/competency-clinic-practice-bank";
import { EBP_MENTOR_COMPETENCY_TEMPLATES } from "@/lib/competency-ebp-bank";
import { QD4036_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-qd4036-bank";
// [QWEN3] Ngân hàng tình huống chuyên đề QĐ 4079/QĐ-BYT ngày 28/12/2026 (Khử khuẩn – Tiệt khuẩn)
import { QD4079_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-qd4079-bank";

export interface FallbackScenarioTemplate {
  key: string;
  domainCode: CompetencyDomainCode;
  defaultScope: PositionScope;
  onlyGroups?: PositionGroupKey[];
  excludeGroups?: PositionGroupKey[];
  targetTier?: 1 | 2 | 3 | 4;
  scenario: string;
  prompt: string;
  sourceRef: string;
  levels: Record<BennerLevel, string>;
}

/**
 * [QWEN3] Ngân hàng 24 tình huống chuẩn y khoa ngoại trú (6 miền x 4 tình huống x 5 bậc Benner).
 * Dùng làm nguồn dự phòng an toàn 100% khi cụm AI nội viện tạm bảo trì (Tier 1 Fallback Protocol).
 */
export const COMPETENCY_FALLBACK_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== C1: GIAO TIẾP KHÁCH HÀNG / NGƯỜI BỆNH ====================
  {
    key: "c1-wait-elderly",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "tiep_nhan"],
    scenario:
      "Giờ cao điểm sáng đầu tuần tại {position}, một bệnh nhân lớn tuổi đã chờ 25 phút vì phòng khám có ca phức tạp kéo dài. Bệnh nhân đến quầy với vẻ mặt căng thẳng, nói lớn tiếng và đòi rút sổ về.",
    prompt: "Bạn sẽ ưu tiên cách xử lý nào trong tình huống này?",
    sourceRef: "Kỹ thuật giao tiếp thấu cảm HEART & Quản trị trải nghiệm ngoại trú",
    levels: {
      1: "Giải thích ngắn gọn rằng bác sĩ đang bận khám ca nặng nên bác vui lòng ngồi chờ thêm theo đúng số thứ tự.",
      2: "Xin lỗi bác vì để bác chờ lâu, kiểm tra lại số thứ tự trên máy rồi mời bác ra ghế ngồi đợi thêm ít phút.",
      3: "Giữ giọng điềm tĩnh, công nhận sự mệt mỏi của bác, kiểm tra nhanh tiến độ phòng khám để báo mốc thời gian ước lượng cụ thể và mời bác uống nước.",
      4: "Mời bác sang góc yên tĩnh hơn, hỏi xem bác có đang mệt hay nhịn đói làm xét nghiệm không; báo mốc thời gian rõ ràng hoặc phối hợp điều phối sang phòng tương đương nếu phù hợp.",
      5: "Xoa dịu cảm xúc bác ở góc riêng, đánh giá nhanh an toàn thể trạng trong lúc chờ, phối hợp điều phối phương án khám tối ưu; sau ca ghi nhận điểm nghẽn khung giờ để đề xuất thông báo chủ động cho người chờ tiếp theo.",
    },
  },
  {
    key: "c1-post-visit-edu",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Sau khi hoàn tất quy trình tại {position}, một bệnh nhân mắc tăng huyết áp mới được kê đơn 3 loại thuốc nhưng có vẻ lúng túng, hỏi lại nhiều lần về giờ uống thuốc trong khi phía sau vẫn còn 4 người đang chờ.",
    prompt: "Bạn sẽ hướng dẫn người bệnh theo hướng nào?",
    sourceRef: "Kỹ thuật Teach-Back (WHO Patient Safety) & Tư vấn điều dưỡng ngoại trú",
    levels: {
      1: "Dặn bệnh nhân cứ uống đúng theo hướng dẫn đã in sẵn trên toa thuốc và quầy dược sẽ giải thích thêm.",
      2: "Đọc nhanh lại tên và số lần uống của từng thuốc trên toa rồi mời bệnh nhân sang quầy tiếp theo.",
      3: "Khoanh tròn rõ khung giờ Sáng/Chiều trên toa, giải thích ngắn gọn bằng ngôn ngữ dễ hiểu và dặn tái khám đúng hẹn.",
      4: "Dùng ký hiệu trực quan trên toa và mời bệnh nhân nhắc lại ngắn gọn cách uống (Teach-Back) để chắc chắn họ hiểu đúng, đồng thời dặn 1–2 dấu hiệu cần báo bác sĩ sớm.",
      5: "Áp dụng Teach-Back ngắn gọn kèm đánh dấu trực quan trên toa, kiểm tra xem ở nhà có người thân hỗ trợ nhắc thuốc không; đồng thời điều phối ánh mắt/cử chỉ thân thiện báo người chờ phía sau yên tâm chờ thêm 1 phút.",
    },
  },
  {
    key: "c1-anxious-procedure",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Tại phòng thủ thuật/lấy mẫu xét nghiệm, một bệnh nhân trẻ lần đầu làm thủ thuật/lấy máu tỏ ra rất lo lắng, tay run nhẹ và nói rằng trước đây từng bị choáng khi nhìn thấy kim tiêm.",
    prompt: "Bạn sẽ tiếp cận và giao tiếp với người bệnh như thế nào?",
    sourceRef: "An toàn thực hành ngoại trú & Phòng ngừa ngất phế vị (Vasovagal Syncope)",
    levels: {
      1: "Động viên bệnh nhân đừng lo vì thao tác rất nhanh và tiến hành ngay để xong sớm.",
      2: "Bảo bệnh nhân hít thở sâu, quay mặt sang hướng khác rồi bắt đầu thực hiện kỹ thuật.",
      3: "Trấn an nhẹ nhàng, giải thích ngắn gọn từng bước sắp làm để bệnh nhân chủ động tâm lý và cho bệnh nhân ngồi tựa lưng vững trước khi thực hiện.",
      4: "Cho bệnh nhân nằm hoặc ngồi ngả an toàn ngay từ đầu, trò chuyện đánh lạc hướng nhẹ nhàng, theo dõi sắc mặt suốt quá trình và dặn ngồi nghỉ 5–10 phút sau xong.",
      5: "Chủ động bố trí tư thế nằm phòng ngừa ngất phế vị, giao tiếp trấn an tôn trọng cảm giác lo âu, phối hợp chuẩn bị sẵn nước ấm/dụng cụ theo dõi sau thủ thuật và ghi chú ngắn vào lưu ý chăm sóc cho lần khám sau.",
    },
  },
  {
    key: "c1-privacy-sensitive",
    domainCode: "C1",
    defaultScope: "support",
    excludeGroups: ["khnv"],
    scenario:
      "Trong lúc khu chờ kết quả xét nghiệm khá đông, một bệnh nhân đến hỏi về kết quả xét nghiệm có tính nhạy cảm cá nhân và trông rất ngại ngùng khi có người đứng sát phía sau.",
    prompt: "Bạn sẽ giao tiếp và xử lý tình huống này ra sao?",
    sourceRef: "Luật Khám bệnh, chữa bệnh 2023 – Quyền bảo mật thông tin người bệnh",
    levels: {
      1: "Tra cứu nhanh trên màn hình và đọc kết quả vừa đủ nghe để bệnh nhân nắm ngay thông tin.",
      2: "Hạ thấp giọng nói và đưa tờ kết quả cho bệnh nhân tự đọc tại quầy.",
      3: "Mời người đứng sau lùi nhẹ giữ khoảng cách riêng tư, xác nhận đúng 2 yếu tố định danh rồi trao phong bì/phiếu kết quả kín đáo.",
      4: "Chủ động mời bệnh nhân sang góc trao đổi riêng tư, xác nhận định danh chuẩn, trao kết quả kín đáo và hướng dẫn gặp bác sĩ tư vấn trực tiếp mà không để lộ thông tin trên màn hình quay ra ngoài.",
      5: "Bảo vệ trọn vẹn không gian riêng tư và dữ liệu màn hình khi trao đổi, giải tỏa tâm lý e ngại cho người bệnh; đồng thời rà soát lại cách bố trí vạch chờ riêng tư tại khu vực để tránh lặp lại cho các ca nhạy cảm khác.",
    },
  },

  // ==================== CSKH TRƯỚC & TRONG KHÁM (DO ĐIỀU DƯỠNG THỰC HIỆN) ====================
  {
    key: "cskh-tiep-nhan-vip-elderly",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Lúc 8h10 giờ cao điểm tại khu Tiếp nhận, một cụ bà ngoài 75 tuổi đi khám một mình có vẻ lo lắng, đi chậm và cầm nhiều giấy tờ cũ không rõ cần đăng ký chuyên khoa nào, trong khi hàng chờ phía sau đã có 6 khách.",
    prompt: "Bạn sẽ đón tiếp và chăm sóc trải nghiệm khách hàng trong tình huống này như thế nào?",
    sourceRef: "Chuẩn CSKH Ngoại trú (AIDET) & SYT TP.HCM v2.0 – Hỗ trợ người bệnh ưu tiên",
    levels: {
      1: "Nhắc cụ đứng gọn sang một bên để tự tìm giấy tờ trước, đồng thời tiếp tục gọi số người tiếp theo cho khỏi ùn tắc.",
      2: "Hỏi nhanh cụ muốn khám bệnh gì để nhập phiếu đăng ký ngay theo đúng số thứ tự đang xếp hàng ở quầy.",
      3: "Chủ động chào hỏi nhẹ nhàng, mời cụ ngồi ghế ưu tiên cạnh quầy, xem nhanh giấy tờ cũ để hướng dẫn đúng chuyên khoa và đăng ký ưu tiên.",
      4: "Đón tiếp bằng nụ cười, mời cụ ngồi ghế ưu tiên, giải thích rõ quy trình từng bước bằng giọng chậm rãi và nhắn điện thoại nội bộ khu Đo sinh hiệu hỗ trợ đón tiếp.",
      5: "Chủ động đón tiếp thấu cảm theo AIDET, sắp xếp luồng ưu tiên minh bạch để khách sau vẫn hài lòng, phối hợp điện thoại nội bộ với khu Đo sinh hiệu đón cụ và ghi chú hỗ trợ di chuyển trên hồ sơ.",
    },
  },
  {
    key: "cskh-tiep-nhan-wait-transparent",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Hệ thống đặt lịch hẹn Âm ngữ trị liệu và khám chuyên khoa buổi sáng đang dồn 10 khách cùng khung 9h00, một phụ huynh bắt đầu sốt ruột hỏi vì sao đã đặt lịch trước mà vẫn phải chờ lâu.",
    prompt: "Bạn sẽ giao tiếp và cập nhật thông tin cho khách hàng ra sao?",
    sourceRef: "Chuẩn CSKH Ngoại trú (HEART) & Quản trị trải nghiệm thời gian chờ",
    levels: {
      1: "Giải thích ngắn gọn rằng hôm nay phòng khám đông khách nên ai cũng phải chờ thêm một chút theo lượt.",
      2: "Kiểm tra lại giờ hẹn trên máy tính, báo phụ huynh cứ ngồi đợi thêm và khi nào tới lượt sẽ có loa gọi tên.",
      3: "Xin lỗi vì sự chờ đợi, kiểm tra chính xác vị trí trong hàng chờ và thông báo rõ khoảng thời gian dự kiến còn lại để phụ huynh yên tâm.",
      4: "Lắng nghe thấu cảm, xin lỗi chân thành, cập nhật minh bạch thời gian chờ dự kiến, hướng dẫn chỗ ngồi thoải mái cho bé và chủ động báo lại nếu có thay đổi.",
      5: "Áp dụng mô hình HEART hạ nhiệt bức xúc, minh bạch tiến độ phòng khám qua điện thoại nội bộ, chủ động sắp xếp trải nghiệm chờ thân thiện cho bé và ghi nhận khung giờ dồn lịch báo KHNV tối ưu.",
    },
  },
  {
    key: "cskh-sinh-hieu-anxious-coordination",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu"],
    targetTier: 2,
    scenario:
      "Tại khu vực Đo sinh hiệu, một khách hàng lần đầu đến khám tổng quát tỏ ra căng thẳng, huyết áp đo lần đầu hơi cao và liên tục hỏi liệu có phải chờ lấy máu hay siêu âm rất lâu không.",
    prompt: "Bạn sẽ chăm sóc tâm lý và điều phối hướng dẫn khách hàng như thế nào?",
    sourceRef: "Chuẩn CSKH trước khám (AIDET) & Quy trình lấy dấu hiệu sinh tồn",
    levels: {
      1: "Ghi nhận chỉ số huyết áp vừa đo vào hệ thống và chỉ tay hướng dẫn khách sang khu lấy máu xếp hàng.",
      2: "Nói khách cứ bình tĩnh, ngồi nghỉ vài phút rồi đo lại huyết áp cho chính xác hơn trước khi đi khám.",
      3: "Mời khách ngồi nghỉ thư giãn 5 phút, trò chuyện nhẹ nhàng để giảm lo âu rồi đo lại huyết áp, đồng thời giải thích rõ thứ tự các bước tiếp theo.",
      4: "Chủ động trấn an tâm lý, mời khách nghỉ ngơi uống nước ấm trước khi đo lại huyết áp chuẩn, hướng dẫn lộ trình đi qua khu xét nghiệm/siêu âm rõ ràng để giảm cảm giác chờ đợi mơ hồ.",
      5: "Kết hợp chăm sóc cảm xúc trước khám và chuẩn kỹ thuật đo lại sinh hiệu sau nghỉ ngơi, cung cấp lộ trình khám minh bạch theo khung giờ ít đông và trao đổi nhanh với khu cận lâm sàng khi cần hỗ trợ.",
    },
  },
  {
    key: "cskh-phong-kham-delay-update",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am"],
    targetTier: 2,
    scenario:
      "Tại {position}, bác sĩ đang xử lý một ca phức tạp kéo dài hơn dự kiến 20 phút khiến 5 bệnh nhân bên ngoài bắt đầu nhìn đồng hồ, tỏ vẻ mệt mỏi và có người đến gõ cửa hỏi thăm.",
    prompt: "Bạn sẽ thực hiện CSKH trong khám để giữ trải nghiệm tích cực ra sao?",
    sourceRef: "Chuẩn CSKH trong khám (HEART/AIDET) & Quản lý hàng chờ ngoại trú",
    levels: {
      1: "Nhắc nhẹ bệnh nhân quay lại ghế ngồi chờ vì bác sĩ đang bận khám bên trong, xong ca sẽ gọi tên.",
      2: "Mở cửa báo nhanh rằng ca hiện tại hơi lâu nên mọi người chịu khó đợi thêm khoảng 15 đến 20 phút.",
      3: "Chủ động ra khu vực chờ xin lỗi vì sự chậm trễ, thông báo rõ thời gian dự kiến và mời bệnh nhân cần đi vệ sinh hoặc uống nước cứ thoải mái không lo mất lượt.",
      4: "Chủ động cập nhật minh bạch cho từng bệnh nhân đang chờ, quan sát nhận diện người lớn tuổi hoặc mệt mỏi để ưu tiên chỗ ngồi và nước uống, đồng thời giữ liên lạc sát với bác sĩ.",
      5: "Chủ động cập nhật định kỳ mỗi 10–15 phút theo chuẩn AIDET, sàng lọc sớm khách có dấu hiệu mệt hoặc cần ưu tiên, phối hợp linh hoạt với phòng khám lân cận cùng cụm nếu quá tải để giảm thời gian chờ.",
    },
  },
  {
    key: "cskh-phong-kham-empathy-first-visit",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Một khách hàng trung niên đến {position} lần đầu tỏ ra khá rụt rè, không quen quy trình phòng khám và lo lắng khi thấy nhiều người ra vào nhanh trong khi mình chưa rõ khi nào được gọi tên.",
    prompt: "Bạn sẽ chủ động tiếp cận và tạo trải nghiệm an tâm cho khách hàng như thế nào?",
    sourceRef: "Trải nghiệm người bệnh ngoại trú & Giao tiếp chủ động (AIDET)",
    levels: {
      1: "Tiếp tục làm việc theo danh sách trên màn hình, đợi đến đúng số thứ tự của khách thì gọi vào khám.",
      2: "Khi khách đến gần bàn thì trả lời ngắn gọn số thứ tự hiện tại và chỉ chỗ ngồi chờ bên ngoài.",
      3: "Chủ động chào hỏi, kiểm tra nhanh vị trí lượt khám của khách, giải thích ngắn gọn quy trình sắp tới và mời khách ngồi ở vị trí dễ nghe loa gọi.",
      4: "Áp dụng AIDET giới thiệu bản thân, xác nhận nhu cầu khách, thông báo rõ thời gian chờ dự kiến cùng các bước chuẩn bị trước khi vào khám để khách hoàn toàn chủ động.",
      5: "Tạo cảm giác được chào đón ngay từ ánh nhìn đầu tiên, hướng dẫn trực quan quy trình trước và trong khám, chủ động kiểm tra lại sau 10 phút nếu khách còn chờ và chia sẻ cách đón tiếp này trong nhóm.",
    },
  },
  {
    key: "cskh-khnv-standardize-wait-experience",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Qua tổng hợp phản ánh tuần gần đây, Phòng KHNV ghi nhận khách hàng thường bức xúc nhất ở giai đoạn chờ trước khi vào khám chuyên khoa và chờ kết quả cận lâm sàng do thiếu thông tin cập nhật thời gian chờ.",
    prompt: "Với vai trò Phòng KHNV, bạn sẽ xây dựng và điều phối giải pháp CSKH trước & trong khám như thế nào?",
    sourceRef: "SYT TP.HCM v2.0 – Tiêu chí Trải nghiệm người bệnh & Cải tiến PDCA",
    levels: {
      1: "Nhắc nhở chung các điều dưỡng tại cuộc họp giao ban cần giao tiếp nhẹ nhàng hơn để giảm phản ánh của khách.",
      2: "Gửi thông báo yêu cầu các khu vực tự theo dõi thời gian chờ và báo lại cho KHNV khi có khách hàng than phiền.",
      3: "Rà soát các khung giờ hay ùn tắc, ban hành hướng dẫn ngắn về việc chủ động cập nhật thời gian chờ mỗi 15 phút tại khu Tiếp nhận và các phòng khám.",
      4: "Phân tích dữ liệu thời gian chờ theo từng cụm phòng khám, xây dựng kịch bản chuẩn AIDET cho điều dưỡng đón tiếp – điều phối khách ưu tiên và theo dõi chỉ số hài lòng hằng tuần.",
      5: "Thiết lập chuẩn CSKH trước & trong khám theo chu trình PDCA: chuẩn hóa luồng khách ưu tiên, cơ chế báo động chờ >20 phút, đào tạo thực chiến cho nhóm điều dưỡng định hướng CSKH và báo cáo tham mưu Ban Giám đốc.",
    },
  },

  // ==================== MẢNG BHYT (CHUYÊN MÔN & PHỐI HỢP PHÒNG NGỪA/XỬ LÝ XUẤT TOÁN) ====================
  // Ghi chú mở rộng: Có thể bổ sung thêm tình huống BHYT thực tế phát sinh của phòng khám với tiền tố key "bhyt-" tại khối này.
  {
    key: "bhyt-tiep-nhan-eligibility-gate",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Tại khu Tiếp nhận, một người bệnh đăng ký khám BHYT mang giấy chuyển tuyến đã quá hạn hiệu lực và thông tin trên CCCD chưa khớp dữ liệu cổng tra cứu BHXH, trong khi người bệnh đề nghị vẫn mở phiếu BHYT ngay.",
    prompt: "Bạn sẽ kiểm soát điều kiện BHYT đầu vào và phối hợp xử lý tình huống này như thế nào?",
    sourceRef: "QĐ 130/QĐ-BYT, Luật BHYT & Quy trình kiểm soát đầu vào phòng ngừa xuất toán",
    levels: {
      1: "Tạm nhập thông tin thẻ theo lời người bệnh để kịp lượt khám rồi để bộ phận kế toán BHYT cuối tháng tự rà soát lại sau.",
      2: "Từ chối đăng ký BHYT ngay tại quầy và yêu cầu người bệnh quay về tuyến dưới xin lại giấy chuyển tuyến mới rồi quay lại sau.",
      3: "Giải thích nhẹ nhàng quy định hiệu lực giấy chuyển tuyến và thông tin tra cứu trên cổng BHXH, hướng dẫn người bệnh lựa chọn khám dịch vụ hoặc bổ sung giấy tờ.",
      4: "Kiểm tra kỹ trạng thái thẻ trên cổng giám định BHXH, giải thích minh bạch quyền lợi cho người bệnh và liên hệ nhanh tổ BHYT xác nhận phương án hợp lệ trước khi mở phiếu.",
      5: "Đối chiếu chuẩn dữ liệu cổng BHXH, giải thích thấu cảm các lựa chọn phù hợp quy định, phối hợp tổ BHYT xử lý trường hợp lệch thông tin và ghi nhận lỗi thường gặp để ngăn xuất toán.",
    },
  },
  {
    key: "bhyt-sinh-hieu-ecg-order-verification",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg"],
    targetTier: 2,
    scenario:
      "Tại {position}, người bệnh BHYT mang phiếu chỉ định đo ECG nhưng bạn nhận thấy trên hệ thống HIS đã ghi nhận một lượt đo ECG cùng ngày trước đó chưa rõ lý do chỉ định lại, dễ bị giám định BHYT cảnh báo xuất toán.",
    prompt: "Bạn sẽ đối chiếu chuyên môn và phối hợp liên khu vực trong tình huống này ra sao?",
    sourceRef: "QĐ 130/QĐ-BYT – Chuẩn dữ liệu XML 4210 & Ghi chép thời gian thực kỹ thuật điều dưỡng",
    levels: {
      1: "Thực hiện đo ECG ngay theo phiếu người bệnh mang tới vì đã có chỉ định trên giấy, không cần kiểm tra lại lịch sử trong ngày.",
      2: "Hỏi qua người bệnh xem lúc sáng đã đo ECG chưa rồi mới quyết định có thực hiện tiếp hay không để đỡ mất thời gian chờ.",
      3: "Tạm dừng thực hiện, kiểm tra lại lịch sử chỉ định trên HIS và gọi điện thoại nội bộ cho phòng khám xác nhận rõ mục đích chỉ định lần hai.",
      4: "Đối chiếu chỉ định trên HIS, liên hệ bác sĩ phòng khám xác nhận y lệnh bổ sung có ghi rõ lý do lâm sàng và cập nhật đúng giờ thực hiện cùng chữ ký xác nhận.",
      5: "Chủ động xác minh chỉ định trùng lặp với bác sĩ và tổ BHYT trước khi thực hiện, bảo đảm ghi nhận thời gian thực khớp dữ liệu XML và giảm nguy cơ xuất toán hồ sơ.",
    },
  },
  {
    key: "bhyt-phong-kham-order-bhxh-review",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 3,
    scenario:
      "Tại {position}, trước khi kết thúc lượt khám BHYT và in giấy chứng nhận nghỉ việc hưởng BHXH, bạn phát hiện số ngày nghỉ và một dịch vụ kỹ thuật trên bảng kê HIS có sai lệch so với thực tế thực hiện.",
    prompt: "Bạn sẽ xử lý và phối hợp với bác sĩ cùng bộ phận BHYT như thế nào?",
    sourceRef: "QĐ 130/QĐ-BYT, TT 18/2022/TT-BYT (Giấy nghỉ hưởng BHXH) & Quy trình rà soát bảng kê 01/BV",
    levels: {
      1: "In luôn bảng kê và giấy nghỉ hưởng BHXH theo dữ liệu sẵn trên máy để giải phóng nhanh hàng chờ bệnh nhân bên ngoài phòng khám.",
      2: "Sửa tay lại thông tin sai lệch trên tờ giấy in ra rồi đưa người bệnh mang sang quầy thu ngân thanh toán cho kịp giờ.",
      3: "Tạm giữ hồ sơ chưa in hoàn tất, báo ngay cho bác sĩ khám điều chỉnh lại chỉ định và số ngày nghỉ đúng trên HIS rồi mới in lại bản chuẩn.",
      4: "Đối chiếu kỹ bảng kê chi phí với thực tế thực hiện, phối hợp bác sĩ hiệu chỉnh đồng bộ dữ liệu HIS và kiểm tra lại giấy nghỉ BHXH trước khi bàn giao người bệnh.",
      5: "Chặn sai sót ngay tại phòng khám bằng cách đối chiếu chéo y lệnh, bảng kê và giấy nghỉ BHXH, phối hợp tổ BHYT khi cần mở khóa chỉnh sửa và ghi nhận điểm hay lệch để rút kinh nghiệm.",
    },
  },
  {
    key: "bhyt-thu-thuat-consumables-signature",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 3,
    scenario:
      "Trong ca hỗ trợ thủ thuật có thanh toán BHYT tại {position}, thực tế phát sinh thay đổi loại vật tư tiêu hao so với phiếu dự trù trên HIS và người bệnh chuẩn bị ra về khi chưa ký xác nhận phiếu thực hiện thủ thuật.",
    prompt: "Bạn sẽ kiểm soát chứng từ BHYT và phối hợp cập nhật như thế nào để tránh xuất toán?",
    sourceRef: "QĐ 130/QĐ-BYT, TT 32/2023/TT-BYT & Quy chuẩn đối chiếu vật tư – biên bản thủ thuật BHYT",
    levels: {
      1: "Để người bệnh ra về trước cho thuận tiện rồi cuối buổi tự cập nhật lại danh mục vật tư trên phần mềm theo trí nhớ của ca trực.",
      2: "Nhắc người bệnh ký xác nhận nhanh vào phiếu thủ thuật cũ, còn phần vật tư chênh lệch sẽ ghi chú ngoài giấy để cuối ngày tính sau.",
      3: "Mời người bệnh nán lại ít phút ký xác nhận phiếu thực hiện thủ thuật và báo bác sĩ điều chỉnh đúng vật tư tiêu hao đã dùng trên HIS.",
      4: "Đối chiếu khớp tên thủ thuật, giờ thực hiện, vật tư tiêu hao thực dùng trên HIS và hướng dẫn người bệnh ký xác nhận đầy đủ trước khi kết thúc lượt.",
      5: "Bảo đảm tính khớp nối 100% giữa thực tế thủ thuật, dữ liệu vật tư HIS và chữ ký xác nhận, chủ động báo tổ BHYT kiểm tra mã vật tư ngoài gói nếu phát sinh để tránh bị xuất toán.",
    },
  },
  {
    key: "bhyt-sieu-am-practitioner-scope",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    targetTier: 3,
    scenario:
      "Phòng khám chuyên khoa chuyển sang {position} một người bệnh có chỉ định siêu âm BHYT, nhưng bác sĩ siêu âm trực ca hôm đó không thuộc danh sách đăng ký thực hiện dịch vụ BHYT nên hồ sơ chắc chắn bị xuất toán nếu vẫn làm theo diện BHYT.",
    prompt: "Bạn sẽ phối hợp xử lý với phòng khám, tổ BHYT và người bệnh như thế nào?",
    sourceRef: "NĐ 96/2023/NĐ-CP, QĐ 130/QĐ-BYT – Phạm vi hành nghề & Nhân lực đăng ký BHYT",
    levels: {
      1: "Vẫn tiến hành siêu âm như bình thường để người bệnh khỏi chờ đợi rồi nhờ bác sĩ khác ký tên trên phiếu kết quả vào cuối buổi.",
      2: "Báo trực tiếp với người bệnh là hôm nay máy hoặc bác sĩ không làm BHYT nên đề nghị người bệnh tự quay lại quầy thu ngân hủy phiếu.",
      3: "Tạm dừng thực hiện, liên hệ ngay bác sĩ phòng khám và tổ BHYT để thống nhất phương án chuyển phòng siêu âm có bác sĩ BHYT hoặc tư vấn đổi dịch vụ phù hợp.",
      4: "Chủ động chặn sai phạm nhân lực BHYT ngay trước khi làm, phối hợp điện thoại nội bộ với phòng khám và tổ BHYT sắp xếp phương án hợp lệ và giải thích rõ ràng cho người bệnh.",
      5: "Tuân thủ nghiêm quy định nhân lực BHYT, điều phối trơn tru giữa phòng khám – tổ BHYT – KHNV để người bệnh không bị phiền hà, đồng thời cập nhật thông báo sớm đầu ca tránh chỉ định nhầm.",
    },
  },
  {
    key: "bhyt-khnv-audit-rejection-pdca",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 4,
    scenario:
      "Cuối tháng, tổ BHYT chuyển Phòng KHNV danh sách một số hồ sơ ngoại trú bị cảnh báo nguy cơ xuất toán trên cổng giám định BHXH liên quan đến khâu điều dưỡng như thiếu chữ ký xác nhận thực hiện kỹ thuật và lệch giờ thực hiện trên HIS.",
    prompt: "Với vai trò Phòng KHNV, bạn sẽ phối hợp với tổ BHYT và đội ngũ điều dưỡng xử lý ra sao?",
    sourceRef: "QĐ 130/QĐ-BYT, TT 43/2018/TT-BYT (Văn hóa an toàn) & SYT TP.HCM v2.0 (Quản trị BHYT/PDCA)",
    levels: {
      1: "Chuyển nguyên danh sách hồ sơ cảnh báo cho từng điều dưỡng liên quan tự viết bản kiểm điểm và tự tìm cách giải trình với tổ BHYT.",
      2: "Nhắc chung trong cuộc họp giao ban yêu cầu toàn bộ điều dưỡng cẩn thận hơn khi nhập HIS và ký phiếu để tháng sau không bị nhắc tên.",
      3: "Phối hợp tổ BHYT rà soát từng nhóm lỗi hồ sơ, làm việc trực tiếp với điều dưỡng liên quan để bổ sung chứng từ giải trình hợp lệ theo đúng quy định.",
      4: "Cùng tổ BHYT phân loại nguyên nhân gốc của từng nhóm sai sót điều dưỡng, hoàn thiện hồ sơ giải trình minh bạch và ban hành bảng kiểm nhanh trước khi kết thúc lượt khám.",
      5: "Chủ trì phối hợp liên phòng KHNV – Tổ BHYT theo tinh thần không đổ lỗi, vừa giải trình chặt chẽ giảm xuất toán kỳ hiện tại vừa chuẩn hóa quy trình PDCA và đào tạo lại điểm hay sai.",
    },
  },
  {
    key: "bhyt-cross-team-error-coordination",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: [
      "phong_kham",
      "thu_thuat",
      "sieu_am",
      "ecg",
      "tiep_nhan",
      "sinh_hieu",
      "khnv",
      "noi_soi_tmh",
      "cap_cuu",
      "ksk",
    ],
    targetTier: 3,
    scenario:
      "Tổ BHYT liên hệ khu vực {position} thông báo một hồ sơ khám hôm qua đang bị giữ lại trước khi đẩy cổng XML do ghi nhận thiếu thông tin xác nhận thực hiện từ khâu điều dưỡng, cần phối hợp kiểm tra gấp trong ngày.",
    prompt: "Bạn sẽ phối hợp với tổ BHYT để đối chiếu và khắc phục sai sót này như thế nào?",
    sourceRef: "QĐ 130/QĐ-BYT – Phối hợp liên phòng xử lý sai sót hồ sơ BHYT & TT 43/2018/TT-BYT",
    levels: {
      1: "Báo bận đang đông bệnh nhân nên hẹn tổ BHYT để sang tuần sau rảnh sẽ kiểm tra lại sổ sách và trả lời sau.",
      2: "Trả lời nhanh qua điện thoại rằng hôm qua ca trực đã làm đúng quy trình rồi, đề nghị tổ BHYT tự đối chiếu lại với bác sĩ.",
      3: "Tiếp nhận rõ mã hồ sơ từ tổ BHYT, tranh thủ khoảng trống giữa hai lượt khám kiểm tra lại sổ thực hiện và phản hồi kết quả đối chiếu trong ngày.",
      4: "Ghi nhận chi tiết mã hồ sơ và mốc thời gian cần đối chiếu, phối hợp xác minh khách quan với ca trực liên quan, phản hồi đủ chứng từ cho tổ BHYT đúng hạn đẩy cổng.",
      5: "Chủ động phối hợp nhanh, minh bạch với tổ BHYT để hoàn tất đối chiếu đúng hạn cổng XML, đồng thời rút kinh nghiệm ngay trong nhóm trực để chặn lặp lại lỗi tương tự.",
    },
  },

  // ==================== C2: GIAO TIẾP & PHỐI HỢP ĐỒNG NGHIỆP ====================
  {
    key: "c2-overload-support",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    scenario:
      "Cuối buổi sáng, đồng nghiệp ở phòng khám lân cận ({adjacent}) đang quá tải 7–8 bệnh nhân chờ cùng lúc và bắt đầu thao tác vội, trong khi phòng {position} của bạn vừa tạm vãn khách khoảng 15 phút.",
    prompt: "Bạn sẽ phối hợp với đồng nghiệp như thế nào?",
    sourceRef: "TeamSTEPPS – Mutual Support & Hỗ trợ chéo an toàn người bệnh",
    levels: {
      1: "Ở lại vị trí hiện tại để dọn dẹp và chuẩn bị sổ sách cho ca chiều, tránh rời vị trí khi chưa được phân công.",
      2: "Hỏi nhanh xem đồng nghiệp có cần phụ gì không, nếu đồng nghiệp nói không sao thì quay lại vị trí cũ.",
      3: "Báo ngắn với khu vực mình phụ trách rồi sang hỗ trợ 10 phút giải phóng bớt hàng chờ, vẫn giữ liên lạc khi có bệnh mới.",
      4: "Chủ động xin phép sang chia luồng rõ ràng: nhận nhóm ca thường quy để đồng nghiệp tập trung ca cần sàng lọc kỹ, đồng thời nhắc nhẹ bước định danh 2 yếu tố tránh nhầm lẫn khi đông.",
      5: "Phối hợp tách luồng mượt mà đảm bảo an toàn định danh; sau khi vãn khách cùng trao đổi nhanh nguyên nhân dồn khách cuối buổi để đề xuất điều phối KHNV tối ưu phân bổ giờ cao điểm.",
    },
  },
  {
    key: "c2-shift-handover",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    scenario:
      "Gần hết ca sáng tại phòng khám chuyên khoa ({position}), vẫn còn 2 bệnh nhân hẹn quay lại đọc kết quả cận lâm sàng vào đầu ca chiều và 1 thiết bị đo vừa báo pin yếu. Điều dưỡng phụ trách ca chiều chuẩn bị vào nhận bàn.",
    prompt: "Bạn sẽ bàn giao ca trực theo cách nào?",
    sourceRef: "Chuẩn bàn giao an toàn người bệnh (WHO High 5s – Handover Communication)",
    levels: {
      1: "Để sẵn 2 hồ sơ trên bàn để đồng nghiệp ca chiều vào tự xem và xử lý tiếp.",
      2: "Nói miệng nhanh với đồng nghiệp rằng còn 2 hồ sơ đang đợi kết quả rồi kết thúc ca.",
      3: "Bàn giao rõ danh sách 2 bệnh nhân chờ kết quả, lưu ý cụ thể việc cần làm tiếp theo và báo tình trạng thiết bị pin yếu để ca chiều chủ động.",
      4: "Bàn giao có cấu trúc (tên bệnh nhân, tiến độ cận lâm sàng, hẹn quay lại), chủ động thay/sạc sẵn thiết bị trước khi rời bàn và xác nhận lại rằng đồng nghiệp đã nắm rõ.",
      5: "Hoàn tất bàn giao chuẩn hóa kèm xử lý dứt điểm thiết bị pin yếu trước giờ chuyển ca, đồng thời ghi chú ngắn vào sổ bàn giao khu vực để cả nhóm dễ theo dõi liên tục nếu có đổi người đột xuất.",
    },
  },
  {
    key: "c2-gentle-safety-check",
    domainCode: "C2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv"],
    scenario:
      "Khi hướng dẫn chuyển người bệnh sang khu cận lâm sàng (lấy máu, chờ gọi X-quang hoặc siêu âm), bạn nhận thấy đồng nghiệp vừa gọi nhầm tên một bệnh nhân trùng họ và chuẩn bị thực hiện bước tiếp theo.",
    prompt: "Bạn sẽ nhắc và phối hợp với đồng nghiệp ra sao?",
    sourceRef: "Mục tiêu An toàn Người bệnh Quốc tế IPSG 1 & Văn hóa phản hồi xây dựng",
    levels: {
      1: "Ngại làm đồng nghiệp mất mặt trước bệnh nhân nên đợi xem bệnh nhân có tự phát hiện ra không.",
      2: "Nói lớn ngay trước mặt mọi người rằng đồng nghiệp đang gọi nhầm người để dừng lại kịp thời.",
      3: "Nhanh chóng bước lại gần, nhắc khéo bằng giọng bình tĩnh để cùng kiểm tra lại họ tên và năm sinh của bệnh nhân trước khi thao tác.",
      4: "Can thiệp kịp thời bằng câu nói tự nhiên bảo vệ uy tín đồng nghiệp ('Chị ơi mình đối chiếu lại năm sinh giúp em với ạ'), xác nhận đúng 2 yếu tố định danh rồi tiếp tục quy trình an toàn.",
      5: "Dừng sai sót tinh tế, giữ trọn niềm tin của bệnh nhân và tôn trọng đồng nghiệp; sau ca trao đổi riêng nhẹ nhàng về mẹo đánh dấu hồ sơ trùng họ để cả hai khu vực phòng tránh chung.",
    },
  },
  {
    key: "c2-new-colleague",
    domainCode: "C2",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    scenario:
      "Một điều dưỡng mới được điều chuyển tăng cường sang hỗ trợ phòng khám chuyên khoa kế bên đang khá lúng túng với quy trình nhập phiếu trên phần mềm HIS vào giờ đông khách.",
    prompt: "Bạn sẽ hỗ trợ đồng nghiệp mới theo cách nào?",
    sourceRef: "Văn hóa đồng hành & Đào tạo tại chỗ (Preceptorship) trong điều dưỡng",
    levels: {
      1: "Tập trung hoàn thành thật nhanh phần việc của mình để không làm chậm tiến độ chung.",
      2: "Chỉ nhanh vài nút bấm chính trên màn hình rồi để đồng nghiệp tự làm quen dần.",
      3: "Hướng dẫn ngắn gọn 3 bước thao tác cốt lõi nhất để đồng nghiệp chạy được luồng chính, dặn nếu vướng thì gọi ngay.",
      4: "Tạm gánh bớt 2–3 ca phức tạp để đồng nghiệp mới làm quen từ ca chuẩn trước, hướng dẫn mẹo tránh lỗi thường gặp và kiểm tra nhanh lại ca đầu tiên cho an tâm.",
      5: "Phân luồng thông minh giúp đồng nghiệp mới vừa làm được việc ngay vừa không quá tải, kèm hướng dẫn ngắn các điểm dễ sai sót BHYT/định danh và chia sẻ bộ ghi chú nhanh để dùng chung cho các lần luân chuyển sau.",
    },
  },

  // ==================== C3: GIAO TIẾP CẤP TRÊN & BÁC SĨ ====================
  {
    key: "c3-order-clarify",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Khi tiếp nhận phiếu chỉ định tại {position}, bạn đối chiếu thấy liều thuốc/chỉ định có điểm bất thường so với nhóm tuổi và sổ cũ ghi tiền sử dị ứng. Bác sĩ đang khám bệnh nhân tiếp theo rất bận.",
    prompt: "Bạn sẽ trao đổi với bác sĩ theo hướng nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT & Chuẩn giao tiếp SBAR (Tập san NurseFlow Số 01)",
    levels: {
      1: "Thực hiện đúng theo y lệnh đã ký trên hệ thống vì bác sĩ đã khám và chịu trách nhiệm chỉ định.",
      2: "Tạm dừng thực hiện và đứng chờ bác sĩ khám xong ca hiện tại rồi hỏi chung chung xem có cần đổi thuốc không.",
      3: "Tạm dừng thực hiện, xin phép trao đổi nhanh với bác sĩ nêu rõ tên bệnh nhân, liều thuốc trên phiếu và tiền sử dị ứng để bác sĩ xác nhận lại y lệnh.",
      4: "Tạm dừng an toàn, trấn an bệnh nhân chờ kiểm tra; trình bày súc tích theo chuẩn SBAR (Tình huống – Tiền sử dị ứng – Điểm chênh lệch – Đề nghị xác nhận/điều chỉnh trên HIS) trước khi làm.",
      5: "Thực hiện tạm dừng an toàn và báo cáo SBAR chuẩn xác giúp bác sĩ cập nhật y lệnh; sau đó dặn bệnh nhân lưu thông tin dị ứng khi đi khám và kiểm tra xem cảnh báo dị ứng trên HIS đã bật nổi bật chưa.",
    },
  },
  {
    key: "c3-escalate-bottleneck",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "tiep_nhan", "sinh_hieu", "sieu_am", "ecg", "noi_soi_tmh"],
    scenario:
      "Khoảng 09:30 sáng, lượng khách đổ về khu vực {position} và {adjacent} tăng đột biến gần gấp đôi bình thường, thời gian chờ đã vượt quá 25 phút và bắt đầu có khách phàn nàn.",
    prompt: "Bạn sẽ báo cáo tình hình cho Điều phối / Cấp trên thế nào?",
    sourceRef: "Quản trị luồng ngoại trú & Báo cáo điều phối chủ động",
    levels: {
      1: "Cố gắng làm nhanh hết sức tại vị trí của mình, đợi đến khi quản lý đi ngang qua hỏi thì mới báo.",
      2: "Nhắn nhanh một câu rằng khu vực đang rất đông và nhờ cấp trên xuống xem giúp.",
      3: "Báo sớm cho điều phối biết số lượng khách đang chờ, thời gian chờ hiện tại và đề nghị hỗ trợ thêm nhân lực tạm thời.",
      4: "Báo cáo ngắn gọn theo dữ liệu thực tế (số ca chờ, điểm nghẽn cụ thể ở khâu nào) kèm đề xuất phương án cụ thể như mở thêm bàn phụ hoặc điều chuyển người từ khâu đang vãn.",
      5: "Chủ động báo cáo sớm trước khi quá tải đỉnh điểm kèm phân tích điểm nghẽn và đề xuất phương án chia luồng khả thi; sau buổi trực tổng hợp nhanh nguyên nhân để tối ưu kế hoạch nhân sự các khung giờ tương tự.",
    },
  },
  {
    key: "c3-his-workflow-improvement",
    domainCode: "C3",
    defaultScope: "primary",
    excludeGroups: ["khnv", "sieu_am", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Qua nhiều tuần trực tại {position}, bạn nhận thấy một thao tác trên phần mềm HIS hoặc cách bố trí dụng cụ/máy in phiếu tại bàn thường xuyên gây chậm 2–3 phút cho mỗi lượt khách vào giờ cao điểm.",
    prompt: "Bạn sẽ phản ánh và trao đổi đề xuất cải tiến này với cấp trên như thế nào?",
    sourceRef: "Cải tiến chất lượng liên tục (CQI / PDCA) tại phòng khám ngoại trú",
    levels: {
      1: "Tiếp tục làm theo cách cũ vì đây là thói quen vận hành từ trước đến nay.",
      2: "Trao đổi riêng với vài đồng nghiệp rằng thao tác này hơi bất tiện và tốn thời gian.",
      3: "Nêu điểm bất cập này trong buổi họp giao ban để cấp trên và bộ phận liên quan xem xét.",
      4: "Ghi nhận cụ thể tần suất phát sinh chậm trong 1 tuần và trình bày kèm 1–2 gợi ý sắp xếp lại bàn/phím tắt HIS để cấp trên đánh giá.",
      5: "Thu thập minh chứng thực tế về thời gian chờ bị kéo dài, đề xuất phương án cải tiến gọn nhẹ theo chu trình PDCA (thử nghiệm 1 tuần, đo lại thời gian phục vụ) và sẵn sàng phối hợp cùng KHNV/CNTT triển khai.",
    },
  },
  {
    key: "c3-clinical-change",
    domainCode: "C3",
    defaultScope: "adjacent",
    excludeGroups: ["khnv"],
    scenario:
      "Một bệnh nhân đang chờ khám lại sau khi có kết quả xét nghiệm tại khu vực {adjacent} bỗng than chóng mặt nhẹ, vã mồ hôi trán. Bạn cần báo ngay cho bác sĩ phụ trách.",
    prompt: "Cách bạn trình bày thông tin với bác sĩ sẽ như thế nào?",
    sourceRef: "Chuẩn giao tiếp lâm sàng SBAR (WHO / JCI)",
    levels: {
      1: "Vào báo nhanh 'Bác sĩ ơi có bệnh nhân ngoài ghế chờ bị chóng mặt, bác ra xem giùm'.",
      2: "Báo tên bệnh nhân và triệu chứng chóng mặt, sau đó mới quay ra lấy máy đo huyết áp khi bác sĩ yêu cầu.",
      3: "Đo nhanh mạch, huyết áp cho bệnh nhân trước rồi báo ngay cho bác sĩ cả triệu chứng và chỉ số sinh hiệu vừa đo.",
      4: "Đặt bệnh nhân ở tư thế an toàn, đo nhanh mạch/huyết áp/SpO2 và báo cáo chuẩn SBAR (Tình huống – Bệnh sử/lý do khám – Chỉ số vừa đo – Đề nghị bác sĩ đánh giá ưu tiên ngay).",
      5: "Ổn định tư thế an toàn và thu thập bộ chỉ số sinh tồn hoàn chỉnh (kèm đường huyết mao mạch nếu nghi hạ đường huyết do nhịn đói xét nghiệm), báo cáo SBAR sắc nét cho bác sĩ và chuẩn bị sẵn phương án chuyển phòng cấp cứu nếu cần.",
    },
  },

  // ==================== P1: CHUYÊN MÔN VỊ TRÍ ĐANG LÀM CHÍNH ====================
  {
    key: "p1-red-flags-triage",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "phong_kham", "cap_cuu"],
    scenario:
      "Tại vị trí {position}, một nam bệnh nhân 58 tuổi đến khám vì 'đau thượng vị âm ỉ từ sáng'. Bạn ghi nhận mạch 108 lần/phút, huyết áp 95/60 mmHg, da hơi lạnh ẩm dù bệnh nhân vẫn tự đi lại được và muốn ngồi chờ tới số.",
    prompt: "Nhận định và hành động chuyên môn của bạn là gì?",
    sourceRef: "Outpatient Triage – Nhận diện sớm 6 dấu hiệu cảnh báo đỏ (Tập san NurseFlow Số 01)",
    levels: {
      1: "Ghi đầy đủ chỉ số vào phiếu rồi hướng dẫn bệnh nhân ra ghế chờ khám Nội theo đúng số thứ tự.",
      2: "Đo lại huyết áp sau 5 phút để chắc chắn máy không sai, nếu vẫn thấp thì dặn bệnh nhân ngồi gần cửa phòng khám.",
      3: "Nhận diện dấu hiệu bất thường (mạch nhanh, huyết áp thấp, da lạnh ẩm), không để ngồi chờ thường quy mà báo ngay bác sĩ ưu tiên khám sớm.",
      4: "Xếp ngay nhóm ưu tiên khẩn (Red Flag nghi tim mạch/xuất huyết tiêu hóa), mời bệnh nhân nằm/ngồi nghỉ tại chỗ không tự đi lại, đo thêm SpO2 và hỏi nhanh triệu chứng kèm theo trong lúc gọi bác sĩ tiếp nhận.",
      5: "Kích hoạt phân loại khẩn tức thì: cố định tư thế an toàn, đánh giá bộ dấu hiệu cảnh báo đỏ (SpO2, đau lan ngực/khó thở, tiền sử tim mạch), phối hợp đồng nghiệp giữ luồng không ùn ứ khi bàn giao SBAR trực tiếp và chuẩn bị sẵn điện tim/xe cấp cứu.",
    },
  },
  {
    key: "p1-legal-documentation",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg", "thu_thuat", "cap_cuu", "phong_kham"],
    scenario:
      "Trong buổi sáng rất đông tại {position}, bạn vừa thực hiện xong 3 kỹ thuật chăm sóc/đo chỉ số liên tiếp cho 3 bệnh nhân. Một đồng nghiệp gợi ý để cuối buổi trưa rảnh hãy nhập giờ thực hiện và ký xác nhận một lượt.",
    prompt: "Bạn sẽ xử lý việc ghi chép hồ sơ ngoại trú như thế nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT – Quy định ghi chép hồ sơ bệnh án ngoại trú (Tập san Số 01)",
    levels: {
      1: "Làm theo gợi ý để cuối buổi nhập một lượt cho nhanh, tránh để bệnh nhân chờ lâu.",
      2: "Ghi tạm vài con số ra giấy nháp, cuối buổi rảnh mới đối chiếu nhập lại vào hệ thống HIS.",
      3: "Nhập thông tin và xác nhận ngay sau từng bệnh nhân dù mất thêm ít giây để đảm bảo chính xác tên và kết quả.",
      4: "Ghi nhận trung thực đúng thời điểm thực hiện đến từng phút ngay sau mỗi thao tác, đối chiếu khớp chữ ký số/y lệnh trước khi chuyển bệnh nhân sang bước kế tiếp.",
      5: "Duy trì nguyên tắc ghi chép thời gian thực chuẩn pháp lý TT 32/2023 cho từng ca (tuyệt đối không ký khống/ký gộp), đồng thời trao đổi nhẹ với đồng nghiệp về rủi ro sai lệch dữ liệu và xuất toán BHYT nếu dồn nhập cuối buổi.",
    },
  },
  {
    key: "p1-patient-id-check",
    domainCode: "P1",
    defaultScope: "primary",
    excludeGroups: ["khnv", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu"],
    scenario:
      "Tại {position}, bạn tiếp nhận một bệnh nhân quen mặt đi tái khám định kỳ hàng tháng. Bệnh nhân đưa sổ và nói nhanh 'vẫn làm như tháng trước nhé em'.",
    prompt: "Bạn sẽ thực hiện bước kiểm tra chuyên môn ban đầu ra sao?",
    sourceRef: "An toàn người bệnh – Định danh 2 yếu tố & Đối chiếu chỉ định hiện hành",
    levels: {
      1: "Vì đã quen mặt bệnh nhân nên tiến hành ngay theo quy trình quen thuộc để tạo cảm giác thân thiện.",
      2: "Nhìn lướt tên trên sổ thấy quen rồi thực hiện luôn mà không cần hỏi lại năm sinh hay đối chiếu phiếu mới.",
      3: "Vẫn kiểm tra đủ họ tên, năm sinh và đọc kỹ chỉ định mới nhất hôm nay trên hệ thống trước khi tiến hành.",
      4: "Đối chiếu đủ 2 yếu tố định danh và rà kỹ xem chỉ định hôm nay có thay đổi gì so với tháng trước không (thuốc mới, xét nghiệm mới, tiền sử dị ứng mới phát sinh).",
      5: "Thực hiện trọn vẹn kiểm tra an toàn định danh và rà soát thay đổi lâm sàng giữa 2 lần tái khám một cách tự nhiên, giải thích nhẹ nhàng cho bệnh nhân hiểu bước đối chiếu giúp bảo vệ an toàn cho chính họ.",
    },
  },
  {
    key: "p1-equipment-readiness",
    domainCode: "P1",
    defaultScope: "primary",
    excludeGroups: ["khnv", "tiep_nhan", "ksk"],
    scenario:
      "Đầu ca sáng tại {position}, khi kiểm tra nhanh thiết bị đo/dụng cụ trước giờ tiếp nhận bệnh nhân, bạn thấy một máy đo có chỉ số chênh lệch nhẹ so với máy dự phòng.",
    prompt: "Bạn xử lý tình huống chuyên môn này thế nào?",
    sourceRef: "Quản lý trang thiết bị y tế & Đảm bảo chất lượng kết quả cận lâm sàng/sinh hiệu",
    levels: {
      1: "Vẫn dùng tạm máy đó vì mức chênh lệch nhỏ, chắc không ảnh hưởng nhiều đến việc khám.",
      2: "Tự cộng/trừ nhẩm mức chênh lệch khi ghi kết quả cho bệnh nhân trong ca sáng.",
      3: "Tạm ngưng sử dụng máy nghi sai số, chuyển sang máy dự phòng đã kiểm chuẩn và báo cho người phụ trách vật tư kiểm tra.",
      4: "Dán nhãn 'Tạm ngưng – Chờ hiệu chuẩn' để đồng nghiệp ca sau không dùng nhầm, sử dụng máy dự phòng đạt chuẩn và ghi nhận vào sổ theo dõi thiết bị.",
      5: "Cách ly thiết bị nghi sai số bằng nhãn cảnh báo rõ ràng, vận hành máy dự phòng chuẩn xác, rà soát xem có ca nào đầu giờ sáng vừa đo bằng máy đó cần kiểm tra lại không và phối hợp lịch hiệu chuẩn định kỳ cho toàn khu vực.",
    },
  },

  // ==================== P2: NĂNG LỰC CÁC VỊ TRÍ LÂN CẬN ====================
  {
    key: "p2-bhyt-timeline",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv", "tiep_nhan", "ksk", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Bệnh nhân được chỉ định thực hiện 2 kỹ thuật liên tiếp giữa {position} và {adjacent}. Bạn nhận thấy trên hệ thống HIS, khung giờ ghi nhận 2 kỹ thuật của cùng một điều dưỡng có nguy cơ trùng lặp nhau.",
    prompt: "Bạn sẽ xử lý phối hợp liên vị trí như thế nào?",
    sourceRef: "Quyết định 130/QĐ-BYT – Kiểm tra chéo thời gian BHYT (Tập san NurseFlow Số 01)",
    levels: {
      1: "Thực hiện nhanh cả 2 kỹ thuật rồi bấm xác nhận hoàn tất trên phần mềm cùng một thời điểm cho gọn.",
      2: "Thực hiện lần lượt từng kỹ thuật nhưng không kiểm tra lại mốc giờ hiển thị trên phần mềm HIS.",
      3: "Thực hiện lần lượt rõ ràng, ghi nhận đúng giờ bắt đầu – kết thúc thực tế trên phiếu và HIS để tránh trùng khung giờ BHYT.",
      4: "Sắp xếp thứ tự hợp lý về mặt lâm sàng, tách bạch rõ khung giờ thực hiện và trao đổi nhanh với điều dưỡng khu vực lân cận để bệnh nhân quay lại đọc kết quả mượt mà.",
      5: "Bảo đảm trình tự lâm sàng an toàn kết hợp tách bạch khung giờ và người thực hiện đúng chuẩn QĐ 130/QĐ-BYT; đồng thời chia sẻ lưu ý này cho nhóm nhân sự luân chuyển sang khu vực lân cận để phòng ngừa xuất toán BHYT chung.",
    },
  },
  {
    key: "p2-clean-handoff",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv", "tiep_nhan"],
    scenario:
      "Trước khi chuyển bệnh nhân từ {position} sang {adjacent}, bạn thấy phiếu chuyển còn thiếu 1 thông tin nền quan trọng (ví dụ cân nặng/tiền sử dị ứng hoặc ghi chú ưu tiên) mà khâu bên kia chắc chắn sẽ cần.",
    prompt: "Bạn xử lý thế nào để khâu lân cận vận hành thuận lợi?",
    sourceRef: "Tối ưu hóa chuỗi giá trị khám ngoại trú (Lean Healthcare Handoff)",
    levels: {
      1: "Chuyển luôn bệnh nhân sang để khâu bên kia tự hỏi bổ sung khi cần.",
      2: "Dặn miệng bệnh nhân lát nữa sang phòng bên cạnh nhớ tự nhắc điều dưỡng thông tin đó.",
      3: "Dành thêm 30 giây hỏi và điền bổ sung đầy đủ thông tin còn thiếu trên phiếu/HIS trước khi mời bệnh nhân di chuyển.",
      4: "Hoàn thiện đầy đủ thông tin đầu vào đúng chuẩn mà khâu lân cận cần, đánh dấu rõ các lưu ý đặc biệt giúp đồng nghiệp tiếp nhận xử lý liền mạch không phải hỏi lặp lại bệnh nhân.",
      5: "Chuẩn hóa trọn vẹn dữ liệu đầu vào trước khi chuyển khâu giúp giảm thời gian chờ toàn tuyến; đồng thời thống nhất nhanh với khu vực lân cận danh mục 3–4 trường bắt buộc cần kiểm tra để cả hai khâu luôn khớp nhau.",
    },
  },
  {
    key: "p2-cross-coverage",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv"],
    scenario:
      "Sáng nay một điều dưỡng ở khu vực {adjacent} xin nghỉ phép đột xuất, bạn được điều phối nhờ hỗ trợ tạm thời 1 buổi tại vị trí đó dù đây không phải vị trí trực chính hàng ngày của bạn.",
    prompt: "Bạn sẽ tiếp cận ca hỗ trợ tại vị trí lân cận này ra sao?",
    sourceRef: "Năng lực linh hoạt & Đào tạo chéo điều dưỡng phòng khám ngoại trú",
    levels: {
      1: "Ngần ngại nhận vì sợ không quen quy trình, làm chậm hoặc dễ sai sót.",
      2: "Nhận hỗ trợ nhưng chỉ làm các thao tác phụ rất nhỏ, các phần việc chính đợi người khác sang xử lý.",
      3: "Chủ động dành 5 phút đầu ca xem lại bảng kiểm quy trình cốt lõi của vị trí đó, xác nhận các điểm an toàn quan trọng và thực hiện cẩn trọng từng bước.",
      4: "Nắm nhanh quy trình trọng yếu và các vị trí vật tư/máy móc thiết yếu của khâu lân cận, phối hợp chặt với bác sĩ/đồng nghiệp kế bên khi gặp ca đặc thù để giữ nhịp phục vụ ổn định.",
      5: "Nhanh chóng bắt nhịp vận hành khâu lân cận một cách an toàn và bình tĩnh, giữ mượt luồng liên kết với vị trí chính của mình; sau ca ghi chú lại những điểm mới học được để nâng độ sẵn sàng dự phòng cho bản thân và đội ngũ.",
    },
  },
  {
    key: "p2-queue-coordination",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv", "cap_cuu"],
    scenario:
      "Bạn nhận thấy bệnh nhân từ {position} sau khi xong đang dồn sang khu Đo sinh hiệu hoặc một phòng khám chuyên khoa cùng lúc 10 người trong khi một bàn/phòng tương đương khác gần đó lại đang trống.",
    prompt: "Bạn sẽ phối hợp điều tiết luồng bệnh nhân thế nào?",
    sourceRef: "Điều phối luồng người bệnh ngoại trú & Giảm thời gian chờ",
    levels: {
      1: "Tiếp tục hướng dẫn bệnh nhân sang đúng phòng ghi mặc định vì việc điều tiết là của bộ phận tiếp nhận.",
      2: "Nói với bệnh nhân phòng kia đang đông nên cứ chịu khó ngồi đợi thêm một chút.",
      3: "Trao đổi nhanh với đồng nghiệp ở khu vực lân cận xem có thể san bớt bệnh nhân sang bàn/phòng đang trống không rồi hướng dẫn bệnh nhân.",
      4: "Chủ động kết nối nhanh giữa hai khu vực lân cận để xác nhận khả năng tiếp nhận, điều hướng nhóm bệnh nhân phù hợp sang điểm trống và cập nhật rõ trên hệ thống để không thất lạc thứ tự.",
      5: "Điều tiết luồng linh hoạt giữa các vị trí lân cận mà vẫn giữ nguyên tính công bằng thứ tự và đồng bộ HIS, đồng thời phản hồi nhanh với điều phối về khung giờ hay xảy ra lệch tải giữa các phòng.",
    },
  },

  // ==================== P3: LĨNH VỰC CÓ LIÊN QUAN & HỖ TRỢ ====================
  {
    key: "p3-anaphylaxis-tt51",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan"],
    scenario:
      "Tại khu vực chờ sau thủ thuật gần {position}, sau tiêm 7 phút một bệnh nhân đột ngột nổi mề đay nhanh vùng cổ, ngứa họng và hơi tức ngực. Bác sĩ phụ trách đang bận trong buồng khám kế bên.",
    prompt: "Bạn sẽ xử trí khẩn cấp theo hướng nào?",
    sourceRef: "Thông tư 51/2017/TT-BYT & Thông tư 32/2023/TT-BYT (Tập san NurseFlow Số 01)",
    levels: {
      1: "Để bệnh nhân ngồi tại chỗ, chạy ngay sang buồng khám gõ cửa gọi bác sĩ sang xem trước khi làm bất cứ việc gì.",
      2: "Mời bệnh nhân nằm xuống, lấy máy đo huyết áp và chờ bác sĩ sang ra y lệnh tiêm thuốc chống dị ứng.",
      3: "Nhận diện nghi ngờ phản vệ độ II, cho bệnh nhân nằm đầu thấp/nghiêng an toàn, hô gọi đồng nghiệp báo bác sĩ ngay và mở hộp chống sốc chuẩn bị sẵn Adrenaline.",
      4: "Nhận định phản vệ độ II, lập tức cho bệnh nhân nằm tư thế an toàn, tiêm bắp Adrenaline 1mg/1ml đúng liều phác đồ TT 51/2017 mà không trì hoãn chờ y lệnh, đồng thời gọi hỗ trợ, cho thở oxy và theo dõi dấu sinh hiệu mỗi 3–5 phút.",
      5: "Xử trí chuẩn phác đồ TT 51/2017 ngay tức thì (tư thế + Adrenaline tiêm bắp + gọi đội), phân vai nhanh cho đồng nghiệp lân cận (báo bác sĩ, ghi mốc thời gian từng phút, trấn an người nhà); sau ổn định hoàn tất hồ sơ chuẩn pháp lý và rà soát bổ sung ngay cơ số hộp chống sốc.",
    },
  },
  {
    key: "p3-infection-control",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan"],
    scenario:
      "Vào giờ cao điểm liên tục tại phòng khám (liên quan khu vực {position}), bạn tiếp xúc lần lượt nhiều bệnh nhân có triệu chứng hô hấp trong khi dung dịch sát khuẩn tay nhanh tại bàn vừa cạn bình.",
    prompt: "Bạn xử lý vấn đề kiểm soát nhiễm khuẩn này ra sao?",
    sourceRef: "Hướng dẫn Kiểm soát Nhiễm khuẩn Bộ Y tế & 5 Thời điểm Vệ sinh tay WHO",
    levels: {
      1: "Tiếp tục khám/đo thêm vài ca nữa cho vãn khách rồi mới đi lấy bình sát khuẩn mới.",
      2: "Đeo cùng một đôi găng tay sạch cho nhiều bệnh nhân liên tiếp để thay thế việc rửa tay nhanh.",
      3: "Dừng 1 phút đi rửa tay bằng xà phòng/lấy bình sát khuẩn dự phòng trước khi tiếp xúc bệnh nhân kế tiếp.",
      4: "Tuân thủ nghiêm 5 thời điểm vệ sinh tay (lấy ngay bình dự phòng và thay găng đúng quy định giữa từng người bệnh), đồng thời kiểm tra khẩu trang và khoảng cách an toàn hô hấp.",
      5: "Đảm bảo 100% vệ sinh tay và phòng ngừa chuẩn hô hấp không bỏ sót ca nào; đồng thời kiểm tra nhanh lượng dung dịch ở các bàn lân cận và báo bổ sung định mức dự phòng giờ cao điểm để không đứt quãng kiểm soát nhiễm khuẩn.",
    },
  },
  {
    key: "p3-fall-prevention",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv"],
    scenario:
      "Sàn hành lang gần lối di chuyển giữa {position} và {adjacent} vừa bị đổ một ít nước từ ly của khách, trong khi có một sản phụ và một cụ già chống gậy đang đi tới.",
    prompt: "Bạn sẽ phản ứng thế nào để bảo đảm an toàn người bệnh?",
    sourceRef: "Mục tiêu An toàn Người bệnh Quốc tế IPSG 6 – Phòng ngừa té ngã",
    levels: {
      1: "Nhắc miệng ngắn gọn 'đường trơn coi chừng nhé' rồi quay lại tiếp tục việc trên bàn.",
      2: "Nhắn nhóm hộ lý ra lau dọn nhưng vẫn để lối đi đó chưa có cảnh báo tạm thời.",
      3: "Lập tức nhắc và đỡ/dẫn hướng cụ già và sản phụ đi vòng qua vùng khô, đồng thời gọi hộ lý ra lau ngay.",
      4: "Đặt ngay biển/vật cảnh báo tạm thời hoặc đứng chắn vị trí ướt, hỗ trợ hai người bệnh đi qua an toàn và gọi hộ lý xử lý dứt điểm bề mặt trơn.",
      5: "Chặn nguy cơ té ngã tức thì bằng cảnh báo trực quan và hỗ trợ trực tiếp người bệnh nguy cơ cao, phối hợp hộ lý làm khô hoàn toàn; sau đó rà lại xem vị trí đặt bình nước uống có dễ gây nhỏ giọt ra lối đi chính không để đề xuất điều chỉnh.",
    },
  },
  {
    key: "p3-ksk-khnv-support",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv", "ksk", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Cuối tuần hoặc ngày cao điểm có đoàn Khám Sức Khỏe doanh nghiệp đông bất ngờ, bộ phận Hồ sơ KSK / KHNV nhờ các khu vực lâm sàng kiểm tra kỹ đủ chữ ký và kết luận trước khi khách rời phòng.",
    prompt: "Bạn sẽ phối hợp hỗ trợ công tác hồ sơ liên quan này thế nào?",
    sourceRef: "Quy trình Khám sức khỏe định kỳ Thông tư 25/2026/TT-BYT & Phối hợp vận hành KSK – KHNV",
    levels: {
      1: "Chỉ làm phần việc chuyên môn của phòng mình, việc rà soát thiếu mục là trách nhiệm của quầy tổng hợp KSK.",
      2: "Nhắc khách tự kiểm tra lại tờ giấy khám xem đã đi đủ các phòng chưa.",
      3: "Kiểm tra nhanh mục khám của phòng mình đã ký tên, đóng dấu/nhập đầy đủ trên hệ thống trước khi hướng dẫn khách sang mục tiếp theo.",
      4: "Hoàn tất đầy đủ mục của phòng mình kèm liếc nhanh lộ trình các mục còn lại trên phiếu KSK để chỉ rõ cho khách phòng kế tiếp ngắn nhất, giảm cảnh khách quay vòng tìm phòng.",
      5: "Bảo đảm hồ sơ sạch 100% tại điểm chạm của mình và định hướng luồng di chuyển mượt cho khách đoàn; nếu thấy nhóm khách bị dồn ở một chuyên khoa cụ thể, báo nhanh cho đầu mối KSK/KHNV để đảo thứ tự khám kịp thời.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT CHO VỊ TRÍ KHNV (5 MẢNG TRỌNG TÂM) ====================
  {
    key: "khnv-p1-governance-rules-authority",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Một phòng khám chuyên khoa đề nghị áp dụng ngay từ sáng mai một thay đổi về quy trình thu nhận bệnh nhân và bổ sung một kỹ thuật mới chưa có trong danh mục kỹ thuật đăng ký BHYT, đồng thời đề nghị điều dưỡng tại {position} xác nhận triển khai luôn cho kịp lịch.",
    prompt: "Với hiểu biết về quy tắc và trách nhiệm quản lý chuyên môn của Phòng KHNV, bạn sẽ xử lý đề nghị này như thế nào?",
    sourceRef: "Quy chế quản lý chuyên môn Phòng KHNV, Nghị định 96/2023/NĐ-CP & Tiêu chí SYT TP.HCM v2.0",
    levels: {
      1: "Đồng ý cho phòng khám triển khai thử ngay từ sáng mai để đáp ứng nhu cầu bệnh nhân trước, sau đó cuối tuần mới báo cáo bổ sung cho lãnh đạo phòng KHNV.",
      2: "Từ chối thẳng ngay tại chỗ bằng lời nói ngắn gọn rằng phòng KHNV không cho phép thay đổi gì khi chưa có công văn hướng dẫn mới từ Sở Y tế.",
      3: "Giải thích rõ nguyên tắc mọi thay đổi quy trình hoặc bổ sung kỹ thuật đều cần rà soát danh mục phê duyệt/BHXH và trình Ban Giám đốc duyệt trước khi áp dụng.",
      4: "Ghi nhận chi tiết đề xuất của phòng khám, đối chiếu ngay danh mục kỹ thuật đã được SYT phê duyệt cùng điều kiện thanh toán BHYT để tham mưu rõ hồ sơ cần chuẩn bị trước khi trình lãnh đạo.",
      5: "Giữ vững kỷ luật quản lý chuyên môn đúng thẩm quyền Phòng KHNV (không duyệt vượt cấp, không để triển khai trái danh mục phê duyệt), đồng thời đồng hành hướng dẫn phòng khám hoàn thiện hồ sơ trình Ban Giám đốc và cập nhật đồng bộ toàn hệ thống khi được duyệt.",
    },
  },
  {
    key: "khnv-c3-operational-kpi-governance",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Đầu tuần khi thực hiện trách nhiệm giám sát vận hành tại {position}, bạn đồng thời ghi nhận 3 vấn đề: tỷ lệ in lại giấy nghỉ hưởng BHXH tăng, thời gian chờ tại một cụm phòng khám kéo dài và 2 hồ sơ nhân sự sắp đến hạn cập nhật giờ CME.",
    prompt: "Bạn sẽ thể hiện vai trò điều phối và trách nhiệm tham mưu của Phòng KHNV như thế nào?",
    sourceRef: "Trách nhiệm quản lý chuyên môn & điều hành chất lượng Phòng KHNV (SYT v2.0 / TT 32/2023)",
    levels: {
      1: "Ưu tiên xử lý từng việc nhỏ lẻ khi có người nhắc đến trước, còn các đầu việc khác ghi chú tạm vào sổ theo dõi để cuối tháng tổng hợp báo cáo chung một lần.",
      2: "Gửi một tin nhắn dài liệt kê cả 3 vấn đề lên nhóm chat chung của toàn phòng khám để các bộ phận tự chủ động nhìn thấy và tự khắc phục phần việc của mình.",
      3: "Phân tách rõ 3 nhóm việc theo đầu mối phụ trách, chủ động liên hệ từng bộ phận nhắc tiến độ và báo cáo tóm tắt tình hình trong buổi giao ban gần nhất.",
      4: "Sắp xếp thứ tự ưu tiên theo mức độ rủi ro pháp lý – an toàn – trải nghiệm người bệnh, làm việc cụ thể với từng đầu mối để chốt giải pháp và báo cáo SBAR kèm tiến độ lên Ban Giám đốc.",
      5: "Phát huy trọn vẹn vai trò trung tâm điều phối chuyên môn của Phòng KHNV: phân loại rủi ro rõ ràng, điều phối khắc phục đồng bộ từng đầu mối gắn mốc thời gian cụ thể và tham mưu cơ chế cảnh báo sớm giúp vận hành phòng khám ổn định bền vững.",
    },
  },
  {
    key: "khnv-bhyt-audit",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Khi rà soát định kỳ hồ sơ BHYT ngoại trú cuối tuần tại {position}, bạn phát hiện một số ca có nguy cơ xuất toán do trùng khung giờ thực hiện giữa đo điện tim và khí dung trên HIS hoặc thiếu chữ ký xác nhận của điều dưỡng thực hiện.",
    prompt: "Bạn sẽ xử lý và điều phối khắc phục mảng hồ sơ BHYT này như thế nào?",
    sourceRef: "Quyết định 130/QĐ-BYT & Quản trị rủi ro giám định BHYT ngoại trú (KHNV)",
    levels: {
      1: "Ghi nhận lại danh sách các hồ sơ bị lỗi để chờ cuối tháng chuyển cho phòng tài chính/kế toán tự xử lý.",
      2: "Gửi tin nhắn chung trên nhóm nhắc mọi người nhớ ký đầy đủ và chú ý giờ thực hiện trên phần mềm.",
      3: "Liên hệ trực tiếp các điều dưỡng liên quan rà soát, hoàn thiện hồ sơ hợp lệ theo đúng thực tế chuyên môn trước kỳ đẩy cổng giám định BHYT.",
      4: "Phân loại nguyên nhân lỗi (do thói quen nhập gộp cuối buổi hay do 1 người kiêm 2 kỹ thuật sát giờ), hướng dẫn chỉnh chuẩn từng khu vực và lập bảng kiểm nhanh cho tuần tới.",
      5: "Hoàn tất rà soát sạch hồ sơ trước kỳ đẩy cổng XML, đồng thời thiết lập quy trình kiểm tra chéo định kỳ giữa tuần theo từng điểm nóng kỹ thuật và tham mưu cấu hình cảnh báo sớm trên HIS để giảm xuất toán bền vững.",
    },
  },
  {
    key: "khnv-ksk-deployment",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng khám chuẩn bị triển khai một đoàn Khám Sức Khỏe doanh nghiệp 120 người trong 2 buổi sáng liên tiếp, đồng thời vẫn duy trì phục vụ bệnh nhân khám BHYT/dịch vụ thường quy tại các khu vực {adjacent}.",
    prompt: "Bạn sẽ tổ chức triển khai khám sức khỏe theo hướng nào để vận hành thông suốt?",
    sourceRef: "Quy trình tổ chức Khám sức khỏe định kỳ Thông tư 25/2026/TT-BYT & Điều phối KHNV",
    levels: {
      1: "Đợi đến sáng ngày đoàn đến mới chia khách xếp hàng chung với luồng khám thường quy tại các phòng.",
      2: "In sẵn phiếu KSK và thông báo cho các phòng biết sáng mai có đoàn đông để mọi người chuẩn bị tinh thần.",
      3: "Phân bổ trước khung giờ tiếp đón theo từng nhóm nhỏ của đoàn, bố trí nhân sự đầu mối hướng dẫn luồng và kiểm tra đủ vật tư/biểu mẫu trước 1 ngày.",
      4: "Lập phương án tách luồng khách đoàn KSK và khách khám thường quy, phân tải hợp lý tại các nút thắt (Tiếp nhận, Đo sinh hiệu, Cận lâm sàng) và bố trí điểm rà soát hồ sơ hoàn chỉnh trước khi khách về.",
      5: "Xây dựng kịch bản điều phối toàn diện (nhân lực dự phòng, đảo thứ tự chuyên khoa linh hoạt khi ùn ứ, kiểm soát 100% chữ ký/kết luận hồ sơ KSK chuẩn liên thông) và tổ chức họp nhanh 5 phút cuối buổi rút kinh nghiệm tối ưu cho các đoàn sau.",
    },
  },
  {
    key: "khnv-schedule-operations",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Tối Chủ nhật, 2 điều dưỡng bất ngờ báo nghỉ ốm/phép đột xuất cho sáng Thứ 2 — đúng vào khung giờ cao điểm khiến vị trí Tiếp nhận và một phòng khám chuyên khoa ({adjacent}) bị thiếu người.",
    prompt: "Bạn sẽ sắp lịch vận hành và điều phối thay thế cho điều dưỡng như thế nào?",
    sourceRef: "Nguyên tắc điều phối lịch trực NurseFlow (giờ tích lũy 4/n, công bằng tải & đào tạo chéo)",
    levels: {
      1: "Giữ nguyên lịch đã gửi, để sáng Thứ 2 các phòng tự linh động hỗ trợ nhau khi thấy thiếu người.",
      2: "Gọi ngẫu nhiên 2 điều dưỡng bất kỳ sang lấp chỗ trống mà chưa kiểm tra xem họ đã từng làm vị trí đó hay chưa.",
      3: "Kiểm tra danh sách điều dưỡng có kinh nghiệm tại vị trí thiếu, điều chuyển tạm thời và thông báo rõ sự thay đổi cho người được điều chuyển trước giờ vào ca.",
      4: "Đối chiếu giờ tích lũy chuyên môn và định mức từng vị trí (giữ vững Tiếp nhận 2 người, ưu tiên phòng ít người thay thế được), cân đối tải ca Sáng/Chiều công bằng và thông báo sớm cho cả điều dưỡng lẫn bác sĩ phòng liên quan.",
      5: "Kích hoạt phương án điều phối tối ưu dựa trên dữ liệu giờ tích lũy và lịch sử xoay vòng, bảo toàn chất lượng tại các vị trí trọng yếu mà không gây quá tải cho 1 cá nhân; đồng thời cập nhật minh bạch trên hệ thống và ghi nhận vị trí cần đào tạo chéo thêm nguồn dự phòng.",
    },
  },
  {
    key: "khnv-clinical-supervision",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Khi thực hiện giám sát hoạt động chuyên môn điều dưỡng tại khu vực {adjacent} vào giờ đông bệnh, bạn nhận thấy một điều dưỡng đang bỏ qua bước xác nhận 2 yếu tố định danh và thao tác vệ sinh tay nhanh chưa đủ giữa các ca.",
    prompt: "Bạn sẽ thực hiện giám sát và trao đổi chuyên môn với điều dưỡng đó ra sao?",
    sourceRef: "Giám sát tuân thủ chuyên môn điều dưỡng & Văn hóa an toàn người bệnh không đổ lỗi",
    levels: {
      1: "Ghi âm thầm vào biên bản lỗi để cuối tháng đưa ra phê bình chung trong cuộc họp giao ban.",
      2: "Nhắc lớn ngay tại quầy trước mặt bệnh nhân để điều dưỡng dừng lại làm đúng quy trình.",
      3: "Can thiệp nhẹ nhàng bảo đảm an toàn ca hiện tại, sau đó trao đổi riêng ngắn gọn nhắc lại quy chuẩn định danh 2 yếu tố và vệ sinh tay.",
      4: "Hỗ trợ giảm áp lực luồng bệnh nhân ngay lúc đó để điều dưỡng có nhịp thở thao tác chuẩn, sau ca trao đổi riêng theo hướng xây dựng (tìm hiểu nguyên nhân do thiếu bình sát khuẩn hay quá tải) và thống nhất cách khắc phục.",
      5: "Can thiệp tinh tế bảo vệ an toàn người bệnh và uy tín đồng nghiệp, tìm rõ nguyên nhân gốc rễ (áp lực luồng, bố trí dụng cụ hay thói quen), kèm cặp nhắc lại chuẩn chuyên môn và đưa vào trọng tâm giám sát hỗ trợ toàn khu vực trong tuần kế tiếp.",
    },
  },
  {
    key: "khnv-comprehensive-oversight",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Cuối tháng, bạn cần thực hiện giám sát toàn diện hoạt động điều dưỡng toàn phòng khám để tổng hợp báo cáo và tham mưu kế hoạch tháng tới cho Ban Giám đốc.",
    prompt: "Bạn sẽ tiếp cận công tác giám sát toàn diện này theo góc độ nào?",
    sourceRef: "Quản trị chất lượng điều dưỡng toàn diện & Chu trình PDCA phòng khám ngoại trú",
    levels: {
      1: "Chỉ tổng hợp lại số buổi trực và số ngày nghỉ phép của từng điều dưỡng trong tháng rồi nộp báo cáo.",
      2: "Liệt kê các sự cố hoặc sai sót đã xảy ra trong tháng để báo cáo cấp trên nắm tình hình.",
      3: "Tổng hợp đầy đủ các mảng: lịch vận hành/nghỉ phép, tuân thủ quy trình chuyên môn, tình hình hồ sơ BHYT và tiến độ các đợt KSK trong tháng.",
      4: "Phân tích mối liên hệ giữa các chỉ số (ví dụ khung giờ thiếu người dẫn đến tăng sai sót hồ sơ BHYT hay chờ đợi lâu), chỉ rõ các khu vực đang làm tốt và các điểm nghẽn cần hỗ trợ.",
      5: "Xây dựng bức tranh giám sát toàn diện 360 độ (chất lượng chuyên môn, an toàn người bệnh/hộp chống sốc/KSNK, kiểm soát BHYT, hiệu quả triển khai KSK, cân bằng lịch trực và năng lực xoay vòng từng cá nhân), kèm 2–3 đề xuất cải tiến cụ thể có lộ trình cho tháng kế tiếp.",
    },
  },
  {
    key: "khnv-stakeholder-comm",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Đại diện nhân sự của một doanh nghiệp khám sức khỏe (hoặc bệnh nhân BHYT) gọi điện/đến bàn {position} tỏ ra bức xúc vì cho rằng tiến độ trả hồ sơ KSK bị chậm và một mục xét nghiệm chưa rõ cách giải thích.",
    prompt: "Bạn sẽ giao tiếp và điều phối xử lý phản ánh này như thế nào?",
    sourceRef: "Quy tắc ứng xử Bộ Y tế (TT 07/2014) & Quản trị trải nghiệm khách hàng KSK/BHYT",
    levels: {
      1: "Giải thích rằng hồ sơ đang nằm ở bộ phận khác nên đề nghị họ chờ thêm hoặc tự liên hệ lại sau.",
      2: "Ghi nhận lời phàn nàn lên giấy và hẹn khi nào có kết quả sẽ gọi báo lại.",
      3: "Lắng nghe điềm tĩnh, xin lỗi vì sự bất tiện, kiểm tra ngay trạng thái hồ sơ trên hệ thống để báo mốc thời gian trả chính xác.",
      4: "Xoa dịu cảm xúc đối tác/khách hàng, trực tiếp rà soát tiến độ với đầu mối KSK/Cận lâm sàng để chốt giờ bàn giao cụ thể và mời bác sĩ/chuyên môn giải thích rõ mục xét nghiệm còn băn khoăn.",
      5: "Xử lý trọn vẹn phản ánh với cam kết thời gian rõ ràng và kết nối giải thích chuyên môn thỏa đáng; đồng thời rà soát lại khâu trễ trong quy trình tổng hợp hồ sơ KSK/BHYT để thiết lập mốc cảnh báo sớm không để tái diễn.",
    },
  },
  {
    key: "khnv-director-reporting",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Khi giám sát toàn diện trong tuần, bạn nhận thấy tỷ lệ điều dưỡng đăng ký nghỉ phép/đi học tuần tới tăng cao trùng ngày có lịch đoàn KSK lớn, có nguy cơ ảnh hưởng cả luồng BHYT lẫn KSK.",
    prompt: "Bạn sẽ báo cáo và tham mưu cho Ban Giám đốc / Cấp trên thế nào?",
    sourceRef: "Chuẩn báo cáo điều hành SBAR & Quản trị rủi ro vận hành KHNV",
    levels: {
      1: "Chờ đến gần ngày đó xem tình hình thực tế có thiếu người thật không rồi mới báo cáo.",
      2: "Báo ngắn gọn với cấp trên rằng tuần tới rất đông và thiếu nhiều điều dưỡng, xin ý kiến chỉ đạo.",
      3: "Báo cáo sớm số lượng nhân sự vắng mặt theo từng buổi, quy mô đoàn KSK và đề nghị cấp trên duyệt điều chỉnh một phần lịch.",
      4: "Trình bày súc tích theo SBAR kèm bảng cân đối nhân lực từng ca (buổi nào thiếu mấy người, ảnh hưởng vị trí nào) và đề xuất sẵn 2 phương án khả thi (tăng cường điều phối chéo hoặc giãn khung giờ đón đoàn KSK).",
      5: "Chủ động tham mưu sớm bằng dữ liệu cân đối tải rõ ràng cùng 2 phương án tối ưu (bảo toàn định mức an toàn BHYT + tiến độ KSK + quyền lợi nhân sự), sẵn sàng kịch bản dự phòng nếu phát sinh thêm phép đột xuất và cập nhật kịp thời cho toàn đội ngũ sau khi phê duyệt.",
    },
  },
  {
    key: "khnv-bhxh-leave-cert-improvement",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Qua nhiều tuần theo dõi tại {position}, bạn ghi nhận quy trình lập giấy chứng nhận nghỉ việc hưởng BHXH thường phát sinh sai sót thông tin hành chính hoặc mã chẩn đoán, dẫn tới phải nhập và in lại nhiều lần, gây lãng phí và kéo dài thời gian chờ đợi của người bệnh.",
    prompt: "Bạn sẽ phản ánh và đề xuất cải tiến quy trình này với cấp trên như thế nào?",
    sourceRef: "Cải tiến chất lượng liên tục (CQI / PDCA) & Quy định cấp giấy nghỉ hưởng BHXH (TT 18/2022/TT-BYT)",
    levels: {
      1: "Tiếp tục hỗ trợ sửa và in lại từng tờ khi có sai sót phát sinh vì đây là việc vẫn hay gặp trong giờ đông khách.",
      2: "Nhắc miệng chung với một số phòng khám rằng cần chú ý nhập kỹ hơn để đỡ phải in lại.",
      3: "Nêu tình trạng hay phải sửa và in lại giấy nghỉ hưởng BHXH trong buổi họp giao ban để cấp trên nhắc nhở toàn đơn vị.",
      4: "Thống kê cụ thể số ca sai sót và nhóm lỗi hay gặp nhất trong 2 tuần (sai tên đơn vị công tác, số ngày nghỉ, mã ICD...) kèm 1–2 đề xuất rút gọn bước đối chiếu trước khi in để trình cấp trên xem xét.",
      5: "Thu thập số liệu lỗi và thời gian chờ thực tế, đề xuất giải pháp cải tiến theo chu trình PDCA (bảng kiểm đối chiếu 30 giây trước khi bấm in + cấu hình trường bắt buộc trên HIS), thí điểm trong 1–2 tuần và đo lại tỷ lệ in lại để nhân rộng toàn phòng khám.",
    },
  },
  {
    key: "khnv-complaint-resolution",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Một người nhà bệnh nhân đến phòng {position} phản ánh gay gắt về việc thời gian chờ kết quả cận lâm sàng lâu và thái độ hướng dẫn tại quầy chưa rõ ràng, yêu cầu gặp lãnh đạo phòng khám ngay.",
    prompt: "Với vai trò điều phối KHNV, bạn sẽ tiếp nhận và xử lý phản ánh này như thế nào?",
    sourceRef: "Thông tư 07/2014/TT-BYT & Quy trình giải quyết phản ánh/khiếu nại tại KHNV",
    levels: {
      1: "Giải thích rằng phòng khám hôm nay rất đông nên chậm là bình thường và mời họ quay lại quầy chờ tiếp.",
      2: "Ghi tên và số điện thoại người phản ánh vào sổ để cuối buổi báo lại cho lãnh đạo.",
      3: "Mời người nhà ngồi xuống lắng nghe bình tĩnh, xin lỗi vì trải nghiệm chưa tốt và kiểm tra ngay tiến độ kết quả của bệnh nhân trên hệ thống.",
      4: "Xoa dịu cảm xúc người nhà tại không gian riêng, trực tiếp phối hợp khu vực cận lâm sàng/tiếp nhận xác minh nguyên nhân trễ để chốt mốc trả kết quả rõ ràng, đồng thời báo cáo nhanh lãnh đạo khi cần.",
      5: "Xử lý trọn vẹn phản ánh bằng thái độ cầu thị, giải quyết dứt điểm khâu trễ cho người bệnh và kiểm tra sự hài lòng trước khi họ ra về; sau đó ghi nhận nguyên nhân gốc rễ vào giao ban để cải thiện quy trình hướng dẫn chung.",
    },
  },
  {
    key: "khnv-team-conflict-mediation",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Sau một buổi sáng đông bệnh nhân, điều dưỡng hai khu vực phàn nàn với phòng {position} về việc phân bổ kiêm nhiệm chưa đồng đều và cho rằng khu vực bên kia chậm hỗ trợ chéo.",
    prompt: "Bạn sẽ điều phối và hòa giải nội bộ giữa các điều dưỡng như thế nào?",
    sourceRef: "Kỹ thuật giao tiếp điều phối nội bộ & Công bằng phân bổ tải NurseFlow",
    levels: {
      1: "Nghe cho qua và nhắc mọi người tự thông cảm cho nhau vì phòng khám lúc nào cũng bận.",
      2: "Đứng về phía khu vực phản ánh trước rồi nhắc nhở khu vực còn lại phải hỗ trợ nhiều hơn.",
      3: "Lắng nghe cả hai phía một cách khách quan, rà lại lịch phân công buổi sáng để giải thích rõ lý do điều phối.",
      4: "Trao đổi riêng với từng đầu mối dựa trên dữ liệu thực tế (số ca, số vị trí kiêm nhiệm, giờ tích lũy) để hai bên hiểu áp lực của nhau và thống nhất quy ước báo hỗ trợ chéo rõ ràng hơn.",
      5: "Chủ động đối chiếu dữ liệu tải ca công khai minh bạch, điều chỉnh ngay điểm bất hợp lý trong phân công tuần tới và thiết lập cơ chế tín hiệu hỗ trợ chéo sớm giúp hai khu vực phối hợp nhịp nhàng, giữ vững tinh thần đoàn kết.",
    },
  },
  {
    key: "khnv-credential-compliance",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Trước khi chốt lịch tuần mới cho các khu vực {adjacent}, phòng {position} cần rà soát chứng chỉ hành nghề, phạm vi hoạt động chuyên môn và danh sách phân công đăng ký với cơ quan BHXH để tránh rủi ro xuất toán.",
    prompt: "Bạn sẽ tổ chức kiểm tra chéo hồ sơ nhân sự – BHXH này như thế nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT & Quy định đăng ký nhân lực khám chữa bệnh BHYT",
    levels: {
      1: "Chỉ xếp lịch theo thói quen các tuần trước, khi nào BHXH có văn bản nhắc mới rà lại danh sách.",
      2: "Kiểm tra nhanh tên bác sĩ chính mà chưa đối chiếu phạm vi thực hiện kỹ thuật của điều dưỡng đi kèm.",
      3: "Đối chiếu danh sách phân công tuần mới với hồ sơ nhân lực đã đăng ký BHXH để đảm bảo người trực thủ thuật có đủ điều kiện hợp lệ.",
      4: "Rà soát đồng bộ chứng chỉ hành nghề, giấy phép hoạt động, nhân sự đi học/nghỉ phép và cập nhật kịp thời thay đổi nhân lực lên cổng BHXH trước khi áp dụng lịch mới.",
      5: "Chuẩn hóa bảng đối chiếu tự động giữa lịch phân công và ma trận năng lực/chứng chỉ đăng ký BHXH, cảnh báo sớm các chứng chỉ sắp đến hạn CME hoặc nhân sự mới cần bổ sung hồ sơ để bảo vệ 100% tính hợp lệ pháp lý.",
    },
  },
  {
    key: "khnv-quality-inspection-prep",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng khám chuẩn bị đón đợt kiểm tra đánh giá chất lượng và tuân thủ quy chế chuyên môn (hồ sơ bệnh án, hộp chống sốc, kiểm soát nhiễm khuẩn, quy trình KSK) trong 2 tuần tới.",
    prompt: "Với vai trò đầu mối tại phòng {position}, bạn sẽ tổ chức công tác chuẩn bị như thế nào?",
    sourceRef: "Bộ tiêu chí chất lượng phòng khám & Quản trị tuân thủ chuyên môn KHNV",
    levels: {
      1: "Chờ sát ngày kiểm tra 1–2 hôm mới nhắc các phòng tự dọn dẹp và bổ sung sổ sách còn thiếu.",
      2: "Gửi bộ tiêu chí kiểm tra vào nhóm chung để từng bộ phận tự đọc và tự chịu trách nhiệm phần mình.",
      3: "Lập bảng kiểm các hạng mục trọng tâm, phân công đầu mối từng khu vực và kiểm tra nhắc tiến độ trước đợt đánh giá.",
      4: "Tổ chức tự kiểm tra chéo (mock audit) theo từng nhóm tiêu chí (hồ sơ BHYT/KSK, cơ số chống sốc, KSNK, lịch trực), ghi nhận rõ điểm thiếu và hỗ trợ khắc phục dứt điểm từng khu vực.",
      5: "Biến đợt kiểm tra thành cơ hội chuẩn hóa vận hành bền vững: hoàn thiện bộ checklist định kỳ hàng tháng, tổ chức tự đánh giá chéo không đổ lỗi và duy trì trạng thái sẵn sàng kiểm tra mọi thời điểm thay vì làm đối phó.",
    },
  },
  {
    key: "khnv-c1-bhxh-cert-inquiry",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Một người bệnh quay lại phòng {position} sau 2 ngày khám để xin điều chỉnh lại thông tin đơn vị công tác bị ghi nhầm trên giấy chứng nhận nghỉ việc hưởng BHXH và tỏ ra lo lắng sợ không được cơ quan bảo hiểm thanh toán.",
    prompt: "Bạn sẽ tiếp đón và xử lý yêu cầu điều chỉnh giấy nghỉ hưởng BHXH này như thế nào?",
    sourceRef: "Thông tư 18/2022/TT-BYT & Quy trình cấp lại/điều chỉnh giấy nghỉ hưởng BHXH tại KHNV",
    levels: {
      1: "Nói rằng giấy đã in và ký rồi nên rất khó sửa, đề nghị người bệnh tự về hỏi lại cơ quan bảo hiểm.",
      2: "Nhận lại tờ giấy cũ và hẹn người bệnh vài ngày sau quay lại lấy mà chưa kiểm tra xem cần xác nhận gì.",
      3: "Giải thích nhẹ nhàng quy định thu hồi bản cũ – cấp lại đúng thông tin, kiểm tra đối chiếu CCCD/thẻ BHYT và hướng dẫn người bệnh chờ hoàn tất thủ tục.",
      4: "Trấn an người bệnh yên tâm về quyền lợi BHXH, rà soát chính xác toàn bộ trường thông tin trên HIS trước khi trình ký cấp lại đúng quy định hủy tờ cũ, đồng thời báo mốc thời gian nhận rõ ràng.",
      5: "Giải quyết nhanh gọn, minh bạch quyền lợi cho người bệnh trong một lần đi lại; đồng thời ghi nhận lỗi hay sai ở khâu nhập tên đơn vị để bổ sung hướng dẫn kiểm tra chéo cho khu Tiếp nhận và các phòng khám.",
    },
  },
  {
    key: "khnv-c1-ksk-contract-consult",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Một công ty mới liên hệ phòng {position} hỏi thông tin tổ chức gói Khám Sức Khỏe định kỳ cho 80 nhân viên, đồng thời đặt nhiều câu hỏi chi tiết về danh mục theo Thông tư 25/2026/TT-BYT, thời gian trả hồ sơ và cách xếp khung giờ không ảnh hưởng ca làm.",
    prompt: "Bạn sẽ tư vấn và phối hợp thông tin với đại diện doanh nghiệp như thế nào?",
    sourceRef: "Thông tư 25/2026/TT-BYT & Kỹ năng giao tiếp đối tác KSK doanh nghiệp (KHNV)",
    levels: {
      1: "Gửi vội một bảng giá chung và bảo doanh nghiệp tự chọn danh mục rồi báo lại ngày muốn khám.",
      2: "Trả lời rời rạc từng câu hỏi qua điện thoại mà không ghi chú lại nhu cầu đặc thù của doanh nghiệp.",
      3: "Giải thích rõ danh mục bắt buộc theo TT 25/2026/TT-BYT, thời gian dự kiến trả kết quả và hẹn gửi bảng kế hoạch sơ bộ qua email.",
      4: "Lắng nghe đặc thù ngành nghề/ca kíp của doanh nghiệp, tư vấn gói danh mục đúng quy định pháp lý, đề xuất chia khung giờ hợp lý để không ùn ứ và chốt rõ mốc giao hồ sơ tổng hợp.",
      5: "Cung cấp bản đề xuất lịch trình trọn gói rõ ràng (danh mục TT 25/2026, hướng dẫn chuẩn bị trước khám, mốc trả hồ sơ và đầu mối hỗ trợ trực tiếp), đồng thời phối hợp sớm các bộ phận nội bộ để bảo đảm cam kết chất lượng với đối tác.",
    },
  },
  {
    key: "khnv-c1-hotline-feedback",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng {position} nhận được một phản ánh qua hòm thư góp ý/đường dây nóng về việc bảng chỉ dẫn khu cận lâm sàng và khu chờ kết quả xét nghiệm chưa dễ nhìn đối với người cao tuổi.",
    prompt: "Bạn sẽ phản hồi người góp ý và điều phối xử lý thông tin này như thế nào?",
    sourceRef: "Quản trị trải nghiệm người bệnh ngoại trú & Văn hóa tiếp thu phản hồi (KHNV)",
    levels: {
      1: "Lưu lại tờ góp ý vào hồ sơ cuối tháng mà không cần liên hệ lại vì đây chỉ là góp ý nhỏ.",
      2: "Trả lời ngắn gọn cảm ơn người góp ý đã quan tâm và hứa sẽ xem xét khi có điều kiện.",
      3: "Gọi điện/nhắn tin cảm ơn người góp ý một cách trân trọng và trực tiếp đi khảo sát lại vị trí bảng chỉ dẫn được nhắc tới.",
      4: "Phản hồi cảm ơn chân thành, khảo sát thực tế tầm nhìn tại hành lang cùng bộ phận hành chính/tiếp nhận và đề xuất điều chỉnh cỡ chữ, mũi tên hướng dẫn rõ ràng hơn.",
      5: "Biến góp ý của người bệnh thành cải tiến thực tế nhanh chóng: phản hồi kết quả khắc phục để người bệnh thấy ý kiến được tôn trọng và thiết lập lịch kiểm tra định kỳ hệ thống biển báo – luồng di chuyển toàn phòng khám.",
    },
  },
  {
    key: "khnv-c2-leave-quota-coordination",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Trong cùng một buổi sáng giữa tuần tới, có 3 điều dưỡng cùng nộp đơn xin nghỉ phép năm và đi học, vượt định mức cơ số nghỉ cho phép của phòng khám và có nguy cơ thiếu người trực các phòng khám chuyên khoa.",
    prompt: "Bạn sẽ trao đổi và điều phối cùng các điều dưỡng như thế nào?",
    sourceRef: "Quy định cơ số nghỉ phép điều dưỡng NurseFlow & Điều phối công bằng tải",
    levels: {
      1: "Từ chối đồng loạt tất cả các đơn xin nghỉ để bảo đảm đủ người trực mà không trao đổi thêm.",
      2: "Duyệt theo cảm tính người nộp quen biết trước, các trường hợp còn lại để tự xoay xở.",
      3: "Thông báo rõ định mức cơ số nghỉ phép của buổi đó, ưu tiên trường hợp đi học/đăng ký sớm và trao đổi xem ai có thể dời sang buổi khác phù hợp hơn.",
      4: "Minh bạch lịch đăng ký phép toàn đơn vị, lắng nghe lý do cấp thiết của từng người để thống nhất phương án hoán đổi ca/dời ngày công bằng mà vẫn giữ vững an toàn vận hành.",
      5: "Phối hợp khéo léo giữ trọn quyền lợi chính đáng của nhân sự lẫn cơ số trực an toàn (kết hợp rà nguồn điều dưỡng dự phòng/xoay vòng), đồng thời nhắc lịch khóa đăng ký phép sớm định kỳ giúp cả đội ngũ chủ động kế hoạch hơn.",
    },
  },
  {
    key: "khnv-c2-cross-dept-his-sync",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Bộ phận CNTT/Dược vừa cập nhật danh mục vật tư tiêu hao BHYT mới trên phần mềm HIS vào đầu tuần, nhưng nhiều điều dưỡng ở các phòng khám chưa nắm kịp cách chọn mã mới dẫn tới chậm thao tác.",
    prompt: "Với vai trò điều phối tại phòng {position}, bạn sẽ phối hợp truyền đạt và hỗ trợ đội ngũ ra sao?",
    sourceRef: "Phối hợp liên bộ phận KHNV – Dược – CNTT & Chuẩn hóa hướng dẫn nhanh",
    levels: {
      1: "Chuyển tiếp nguyên văn công văn/bảng Excel danh mục dài lên nhóm chat để mọi người tự tra cứu.",
      2: "Chờ phòng nào gặp lỗi gọi lên hỏi thì mới hướng dẫn riêng cho phòng đó.",
      3: "Tóm tắt 3–4 thay đổi quan trọng nhất thành tin nhắn ngắn gọn kèm ảnh chụp màn hình thao tác đúng trên HIS gửi trước giờ làm việc.",
      4: "Phối hợp CNTT/Dược kiểm thử trước trên 1 ca mẫu, gửi bảng hướng dẫn nhanh 1 trang theo từng nhóm phòng khám và đi rà nhanh 10 phút đầu ca sáng ở các phòng có nhiều thủ thuật.",
      5: "Thiết lập quy trình đồng bộ thay đổi HIS chuẩn: kiểm thử trước – phát hành hướng dẫn trực quan ngắn gọn – hỗ trợ trực tiếp đầu ca và theo dõi lỗi phát sinh trong 48 giờ đầu để kịp thời hiệu chỉnh cùng CNTT/Dược.",
    },
  },
  {
    key: "khnv-c2-onboarding-new-nurse",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng khám chuẩn bị tiếp nhận một điều dưỡng mới về công tác. Bạn được phân công xây dựng lộ trình làm quen quy trình ngoại trú và bố trí người kèm cặp trong 2 tuần đầu.",
    prompt: "Bạn sẽ phối hợp với các điều dưỡng kỳ cựu để tổ chức tiếp nhận nhân sự mới như thế nào?",
    sourceRef: "Quy trình hội nhập & Đào tạo kèm cặp điều dưỡng mới (Preceptorship)",
    levels: {
      1: "Xếp ngay nhân sự mới vào trực độc lập một vị trí đang thiếu người để tự học qua thực tế.",
      2: "Đưa bộ quy trình giấy cho nhân sự mới tự đọc 1 ngày rồi phân ngẫu nhiên đi theo ai rảnh.",
      3: "Phân công rõ một điều dưỡng có kinh nghiệm kèm cặp trong tuần đầu, bắt đầu từ các vị trí cơ bản trước khi xoay sang phòng chuyên khoa.",
      4: "Lập lộ trình 2 tuần theo từng mốc rõ ràng (quy chuẩn định danh, HIS, BHYT, KSNK, an toàn cấp cứu), trao đổi thống nhất mục tiêu với người kèm cặp và kiểm tra tiến độ cuối mỗi tuần.",
      5: "Thiết kế lộ trình hội nhập chuẩn hóa theo khung Benner kết hợp bảng kiểm thực hành, điều chỉnh tải ca hợp lý cho cả người kèm lẫn người mới, và ghi nhận năng lực ban đầu vào ma trận phân công xoay vòng của phòng khám.",
    },
  },
  {
    key: "khnv-c3-bhyt-deduction-brief",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Cơ quan BHXH vừa gửi thông báo đề nghị giải trình một nhóm hồ sơ ngoại trú tháng trước có nguy cơ bị xuất toán do ghi nhận thời gian thực hiện kỹ thuật chưa khớp quy định QĐ 130/QĐ-BYT.",
    prompt: "Bạn sẽ tổng hợp và báo cáo Ban Giám đốc để xử lý đợt giải trình này như thế nào?",
    sourceRef: "Quyết định 130/QĐ-BYT & Quy trình giải trình giám định BHYT (KHNV)",
    levels: {
      1: "Chuyển nguyên văn danh sách lỗi của BHXH lên Ban Giám đốc chờ chỉ đạo cách trả lời.",
      2: "Chỉ báo tổng số tiền có nguy cơ bị xuất toán mà chưa phân tách rõ nguyên nhân thuộc nhóm kỹ thuật nào.",
      3: "Rà soát lại từng hồ sơ trong danh sách, phân nhóm lỗi cụ thể và báo cáo Ban Giám đốc kèm đề xuất các ca đủ căn cứ giải trình.",
      4: "Trình bày báo cáo SBAR rõ ràng (số lượng ca, giá trị, nguyên nhân gốc rễ theo từng nhóm kỹ thuật), chuẩn bị sẵn bộ hồ sơ minh chứng giải trình cho các ca hợp lệ và đề xuất biện pháp chặn lặp lỗi tháng tới.",
      5: "Chủ động hoàn thiện trọn gói hồ sơ giải trình đúng hạn pháp lý kèm phân tích xu hướng lỗi theo từng tháng cho Ban Giám đốc, đồng thời đề xuất thiết lập quy tắc kiểm tra tự động trước khi đẩy cổng XML hằng tuần.",
    },
  },
  {
    key: "khnv-c3-equipment-budget-proposal",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Qua tổng hợp giám sát vật tư/thiết bị định kỳ từ các khu vực, bạn thấy một số thiết bị đo sinh hiệu và phụ kiện đầu đo đã cũ, thường xuyên phải hiệu chuẩn lại gây gián đoạn giờ cao điểm.",
    prompt: "Bạn sẽ tham mưu đề xuất thay thế/bổ sung trang thiết bị lên Ban Giám đốc như thế nào?",
    sourceRef: "Quản trị trang thiết bị y tế & Kỹ năng tham mưu điều hành KHNV",
    levels: {
      1: "Nhắn miệng với lãnh đạo rằng máy móc dạo này hay hỏng và xin mua thêm máy mới.",
      2: "Chờ đến khi máy hỏng hẳn không dùng được nữa mới làm tờ trình mua gấp.",
      3: "Lập danh sách các thiết bị đang xuống cấp, nêu số lần phải sửa chữa/hiệu chuẩn gần đây và đề xuất số lượng cần mua bổ sung.",
      4: "Tổng hợp số liệu thực tế (tuổi đời thiết bị, tần suất trục trặc, tác động đến thời gian chờ người bệnh) kèm phương án ưu tiên thay thế theo thứ tự cấp thiết và dự toán tham khảo để Ban Giám đốc dễ quyết định.",
      5: "Xây dựng đề xuất đầu tư – bảo trì theo lộ trình rõ ràng (ưu tiên thiết bị trọng yếu trước, phương án dự phòng trong lúc chờ mua sắm và lịch kiểm định định kỳ hằng năm) giúp bảo đảm chất lượng chuyên môn lẫn tối ưu ngân sách.",
    },
  },
  {
    key: "khnv-p1-schedule-fairness-audit",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Khi rà soát ma trận lịch phân công điều dưỡng trong 4 tuần liên tiếp tại {position}, bạn nhận thấy một số nhân sự thường xuyên phải kiêm nhiệm 3–4 vị trí trong cùng ca sáng, trong khi một số vị trí khác còn thiếu người dự phòng khi có phép đột xuất.",
    prompt: "Bạn sẽ điều chỉnh kế hoạch phân bổ lịch và xoay vòng đào tạo chéo như thế nào?",
    sourceRef: "Nguyên tắc cân bằng tải & Đào tạo chéo điều dưỡng NurseFlow",
    levels: {
      1: "Giữ nguyên cách xếp lịch cũ vì những người đang kiêm nhiều vị trí làm việc nhanh và quen tay nhất.",
      2: "Đổi ngẫu nhiên vài vị trí cho người khác mà không xem xét họ đã từng làm vị trí đó hay chưa.",
      3: "Rà soát số buổi kiêm nhiệm của từng điều dưỡng để san bớt tải trong tuần tới và lên danh sách các vị trí đang thiếu người dự phòng.",
      4: "Dựa vào dữ liệu giờ tích lũy chuyên môn và giới hạn tải ca để tái cân bằng phân công công bằng, đồng thời bố trí 1–2 buổi kèm cặp đào tạo chéo ở các vị trí mỏng nguồn dự phòng.",
      5: "Thiết lập cơ chế đánh giá độ cân bằng tải định kỳ hằng tháng kết hợp kế hoạch xoay vòng đào tạo chéo có chủ đích (gắn với mục tiêu phát triển cá nhân), bảo đảm mọi vị trí trọng yếu đều có ít nhất 2–3 nhân sự sẵn sàng thay thế an toàn.",
    },
  },
  {
    key: "khnv-p1-cme-training-plan",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Đầu quý mới, phòng {position} cần lập kế hoạch cập nhật kiến thức y khoa liên tục (CME) và sinh hoạt chuyên môn định kỳ cho đội ngũ điều dưỡng nhưng vẫn phải bảo đảm không làm gián đoạn lịch khám bệnh hằng ngày.",
    prompt: "Bạn sẽ xây dựng và triển khai kế hoạch đào tạo chuyên môn này như thế nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT (cập nhật kiến thức y khoa liên tục) & Quản trị đào tạo KHNV",
    levels: {
      1: "Để từng điều dưỡng tự tìm lớp học bên ngoài khi nào gần hết hạn chứng chỉ hành nghề thì tự bổ sung.",
      2: "Chọn ngẫu nhiên vài chủ đề lý thuyết chung để tổ chức sinh hoạt vào cuối giờ hành chính.",
      3: "Rà soát hạn giờ CME của từng điều dưỡng, tổng hợp nhu cầu đào tạo và xếp lịch học luân phiên theo nhóm để không thiếu người trực.",
      4: "Kết hợp kết quả khảo sát năng lực 6 miền (Radar) và các lỗi hay gặp trong tháng (BHYT, giao tiếp, KSNK) để chọn chủ đề đào tạo thiết thực, tổ chức luân phiên 2 đợt và theo dõi đầy đủ hồ sơ CME.",
      5: "Xây dựng bản đồ đào tạo theo quý gắn chặt nhu cầu thực chiến phòng khám + hạn CME từng cá nhân (kết hợp Tập san Điều dưỡng nội bộ và thực hành tình huống ngắn), đo lường hiệu quả cải thiện trước – sau đào tạo để báo cáo Ban Giám đốc.",
    },
  },
  {
    key: "khnv-p2-ksk-cls-bottleneck",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Trong buổi sáng có đoàn Khám Sức Khỏe 70 người, khâu lấy mẫu xét nghiệm và siêu âm bắt đầu bị dồn khách cục bộ trong khi các phòng khám lâm sàng khác đang có khoảng trống.",
    prompt: "Với vai trò điều phối KHNV, bạn sẽ điều tiết liên bộ phận giữa KSK và các khu vực chuyên khoa thế nào?",
    sourceRef: "Điều phối luồng KSK – Cận lâm sàng & Tối ưu hóa thời gian chờ ngoại trú",
    levels: {
      1: "Để đoàn khách tiếp tục xếp hàng lần lượt theo thứ tự mục in sẵn trên tờ phiếu KSK từ trên xuống dưới.",
      2: "Nhắc khách kiên nhẫn ngồi chờ vì khâu xét nghiệm và siêu âm lúc nào cũng lâu hơn.",
      3: "Trao đổi nhanh với đầu mối dẫn đoàn để tạm chuyển một nửa nhóm chưa tới lượt sang khám các chuyên khoa đang trống trước.",
      4: "Chủ động điều phối đảo thứ tự luồng khám linh hoạt (ưu tiên nhóm cần nhịn đói làm xét nghiệm/siêu âm trước, nhóm đã ăn hoặc khám mắt/TMH/nội đi trước) và thống nhất tín hiệu với đầu mối các khu vực liên quan.",
      5: "Vận hành bảng điều phối luồng động theo thời gian thực giữa Tiếp nhận – CLS – Phòng khám chuyên khoa, vừa giải tỏa dồn ứ nhanh cho đoàn KSK vừa không ảnh hưởng người bệnh khám BHYT thường quy, đồng thời rút gọn kịch bản chia tốp cho các đoàn kế tiếp.",
    },
  },
  {
    key: "khnv-p2-bhxh-sick-leave-audit",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["khnv"],
    scenario:
      "Khi kiểm tra chéo hồ sơ cuối tuần giữa phòng {position} và các khu vực tiếp nhận/phòng khám, bạn phát hiện một số giấy chứng nhận nghỉ việc hưởng BHXH ghi sai số ngày nghỉ tối đa hoặc thiếu thông tin đối chiếu mã thẻ/CCCD trước khi đẩy cổng.",
    prompt: "Bạn sẽ phối hợp rà soát và khắc phục liên khâu như thế nào?",
    sourceRef: "Thông tư 18/2022/TT-BYT & Kiểm soát chất lượng hồ sơ liên thông BHXH (KHNV)",
    levels: {
      1: "Đợi khi nào cổng BHXH báo lỗi đẩy dữ liệu thì mới gọi phòng khám kiểm tra lại từng tờ.",
      2: "Gửi danh sách lỗi lên nhóm chung nhắc các phòng tự rút kinh nghiệm cho tuần sau.",
      3: "Liên hệ trực tiếp phòng khám và khâu tiếp nhận liên quan để rà soát chỉnh đúng quy định trước thời hạn đẩy dữ liệu lên cổng BHXH.",
      4: "Phân loại rõ lỗi phát sinh ở khâu nhập hành chính hay khâu chỉ định ngày nghỉ, phối hợp khắc phục ngay trong ngày và thống nhất 3 điểm kiểm tra nhanh trước khi bấm in giấy.",
      5: "Hoàn tất làm sạch 100% hồ sơ trước khi liên thông BHXH, đồng thời xây dựng bảng hướng dẫn chuẩn ngắn gọn (mức ngày nghỉ tối đa, trường thông tin bắt buộc) dán tại bàn làm việc và rà lại sau 2 tuần để giảm tỷ lệ sai sót về gần 0%.",
    },
  },
  {
    key: "khnv-p3-emergency-drill-plan",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng khám chuẩn bị tổ chức buổi diễn tập nhanh 15 phút về quy trình kích hoạt cấp cứu phản vệ (TT 51/2017) và kiểm tra cơ số hộp chống sốc liên khu vực cho toàn bộ điều dưỡng.",
    prompt: "Với vai trò đầu mối KHNV, bạn sẽ tổ chức và đánh giá buổi diễn tập này như thế nào?",
    sourceRef: "Thông tư 51/2017/TT-BYT & Quản trị an toàn người bệnh ngoại trú (KHNV)",
    levels: {
      1: "Phát tài liệu phác đồ phản vệ bản in cho mọi người tự đọc và ký xác nhận đã phổ biến.",
      2: "Chỉ tổ chức riêng cho điều dưỡng phòng cấp cứu và phòng thủ thuật, các vị trí khác không cần tham gia.",
      3: "Lên lịch diễn tập ngắn vào đầu hoặc cuối buổi, phân vai rõ người phát hiện – người gọi hỗ trợ – người mang hộp chống sốc và kiểm tra hạn dùng thuốc cấp cứu.",
      4: "Tổ chức diễn tập tình huống sát thực tế ngoại trú có bấm giờ phản ứng, kiểm tra đồng bộ cơ số thuốc/oxy tại các khu vực và họp rút kinh nghiệm 5 phút ngay sau diễn tập theo tinh thần xây dựng.",
      5: "Chuẩn hóa lịch diễn tập nhanh định kỳ hằng quý kết hợp bảng kiểm tự kiểm tra cơ số cấp cứu hàng tuần, cập nhật các điểm còn lúng túng vào chương trình kèm cặp và Tập san Điều dưỡng để toàn phòng khám duy trì phản xạ an toàn ở mức cao nhất.",
    },
  },
  {
    key: "khnv-p3-incident-learning-system",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["khnv"],
    scenario:
      "Trong tháng có 2 sự cố suýt xảy ra (Near-Miss) được điều dưỡng chủ động báo cáo về phòng {position} nhưng nhân sự tỏ ra e ngại sợ bị trừ điểm thi đua hoặc phê bình công khai.",
    prompt: "Bạn sẽ xử lý báo cáo sự cố tự nguyện và xây dựng văn hóa an toàn người bệnh như thế nào?",
    sourceRef: "Thông tư 43/2018/TT-BYT – Báo cáo sự cố y khoa tự nguyện & Văn hóa không đổ lỗi",
    levels: {
      1: "Đưa tên cụ thể người liên quan ra nhắc nhở trong cuộc họp giao ban để cả phòng khám rút kinh nghiệm.",
      2: "Ghi nhận vào sổ sự cố rồi cất lưu hồ sơ theo quy định mà không có phản hồi hay hành động cải tiến nào.",
      3: "Bảo mật danh tính người báo cáo, cảm ơn tinh thần trung thực và trao đổi riêng để nắm rõ diễn biến sự cố suýt xảy ra.",
      4: "Phân tích nguyên nhân hệ thống (quy trình, bố trí nhãn/màn hình, áp lực giờ cao điểm) thay vì quy lỗi cá nhân, ẩn danh hoàn toàn khi chia sẻ bài học phòng tránh chung cho toàn đội ngũ.",
      5: "Khẳng định rõ nguyên tắc bảo vệ người báo cáo tự nguyện theo TT 43/2018, chuyển hóa mỗi báo cáo Near-Miss thành biện pháp phòng ngừa hệ thống cụ thể và ghi nhận tinh thần vì an toàn người bệnh để khuyến khích đội ngũ chủ động báo cáo sớm.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT CHO VỊ TRÍ TIẾP NHẬN ====================
  {
    key: "tn-c3-wrong-lab-slip-after-print",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Khi tiếp nhận đăng ký xét nghiệm theo chỉ định bác sĩ ngoài tại {position}, sau khi đã in phiếu chỉ định xét nghiệm cho người bệnh đi đóng tiền thì bạn phát hiện thông tin nhập vào trên hệ thống bị sai sót cần điều chỉnh kịp thời.",
    prompt: "Bạn sẽ xử lý khắc phục và phối hợp với thu ngân / khu cận lâm sàng như thế nào?",
    sourceRef: "An toàn định danh người bệnh IPSG 1 & Quy trình xử lý sai sót đăng ký hành chính (TT 43/2018)",
    levels: {
      1: "Đợi người bệnh sang khu cận lâm sàng nếu kỹ thuật viên phát hiện ra thì mới quay lại sửa.",
      2: "Gọi người bệnh quay lại bàn tiếp nhận nhưng ngại nói rõ có sai sót nên yêu cầu họ đi đóng lại từ đầu.",
      3: "Chủ động liên hệ ngay với quầy thu ngân hoặc gọi người bệnh quay lại, xin lỗi chân thành và điều chỉnh lại đúng thông tin trên phiếu trước khi đóng tiền/lấy mẫu.",
      4: "Phối hợp nhanh với thu ngân hủy/điều chỉnh phiếu kịp thời (hoặc báo ngay khu lấy mẫu nếu người bệnh đã đóng tiền) để người bệnh không phải chờ đợi lòng vòng, xác nhận lại đủ 2 yếu tố định danh và bàn giao phiếu chính xác.",
      5: "Chặn đứng sai sót êm ái trước khi ảnh hưởng đến việc đóng tiền hay lấy mẫu, giữ trọn niềm tin người bệnh; sau ca ghi nhận nguyên nhân dễ nhầm (nhập vội giờ cao điểm, chữ chỉ định viết tay khó đọc) vào báo cáo Near-Miss gửi KHNV để cải thiện bước đối chiếu trước khi bấm in.",
    },
  },
  {
    key: "tn-c2-two-staff-counter-sync",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Giờ cao điểm 08:00 sáng tại quầy {position} có 2 điều dưỡng trực cùng lúc: một bên đang xử lý đăng ký nhóm khách KSK doanh nghiệp dài, bên còn lại có 6 khách khám lẻ và điện thoại tổng đài đổ chuông liên tục.",
    prompt: "Bạn sẽ phối hợp phân vai với đồng nghiệp trực cùng quầy như thế nào?",
    sourceRef: "Phối hợp vận hành quầy Tiếp nhận (định mức 2 nhân sự/ca) & TeamSTEPPS",
    levels: {
      1: "Mỗi người làm riêng máy của mình, ai gặp khách đông hay điện thoại đổ chuông thì tự xoay xở.",
      2: "Nghe điện thoại vội vàng rồi để khách khám lẻ chờ lâu mà không trao đổi phân vai với đồng nghiệp.",
      3: "Trao đổi nhanh với đồng nghiệp tách luồng: một người chuyên xử lý khám lẻ & điện thoại, người còn lại hoàn tất hồ sơ khách đoàn.",
      4: "Phân vai rõ ràng theo luồng (khám lẻ ưu tiên/người cao tuổi – khách đoàn KSK – tổng đài), chủ động đỡ điện thoại khi đồng nghiệp đang nhập hồ sơ phức tạp và ra hiệu đồng bộ để cả hai quầy chạy mượt.",
      5: "Phối hợp nhịp nhàng như một cặp ăn ý: chia luồng rõ ràng, ưu tiên người cao tuổi/nhịn đói xét nghiệm, giữ giọng tổng đài bình tĩnh chuyên nghiệp và sau giờ cao điểm trao đổi nhanh cách sắp sẵn biểu mẫu cho sáng hôm sau.",
    },
  },
  {
    key: "tn-c2-speech-therapy-handover",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Cuối ca sáng tại {position}, có 2 phụ huynh vừa gọi điện xin dời lịch hẹn Âm ngữ trị liệu trong chiều nay và 1 phiếu chỉ định xét nghiệm của bác sĩ đối tác hẹn khách quay lại đóng tiền đầu giờ chiều. Đồng nghiệp ca chiều sắp vào thay ca.",
    prompt: "Bạn sẽ bàn giao các đầu việc hành chính và lịch hẹn này cho ca chiều như thế nào?",
    sourceRef: "Chuẩn bàn giao hành chính Tiếp nhận & Quản trị lịch hẹn Âm ngữ trị liệu",
    levels: {
      1: "Nhớ trong đầu rồi về, khi nào phụ huynh gọi lại ca chiều sẽ tự hỏi lại từ đầu.",
      2: "Ghi vội tên phụ huynh lên mẩu giấy rời để trên bàn mà không ghi khung giờ mới hay số điện thoại.",
      3: "Cập nhật lịch dời trên sổ/bảng lịch Âm ngữ trị liệu và nhắn rõ với đồng nghiệp ca chiều về 2 ca đổi lịch cùng 1 ca xét nghiệm hẹn quay lại.",
      4: "Cập nhật đầy đủ lên bảng lịch chung, xác nhận đã báo cho chuyên viên Âm ngữ trị liệu biết giờ trống/giờ mới và bàn giao rõ tên – số điện thoại – ghi chú của khách xét nghiệm cho ca chiều.",
      5: "Hoàn tất bàn giao sạch 100% trên cả hệ thống lịch hẹn và sổ bàn giao quầy (kèm xác nhận đồng bộ với chuyên viên Âm ngữ trị liệu), giúp ca chiều tiếp đón mượt mà không để phụ huynh hay khách phải trình bày lại.",
    },
  },
  {
    key: "tn-p1-bhyt-vssid-verify",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Một bệnh nhân lớn tuổi đến quầy {position} đăng ký khám BHYT nhưng quên mang thẻ giấy, chỉ có CCCD gắn chip và không rành cách mở ứng dụng VssID/VNeID trên điện thoại.",
    prompt: "Bạn sẽ thực hiện thủ tục tiếp nhận và hỗ trợ người bệnh theo cách nào?",
    sourceRef: "Quy định tiếp nhận khám chữa bệnh BHYT bằng CCCD gắn chip / VssID / VNeID",
    levels: {
      1: "Báo bệnh nhân không có thẻ BHYT giấy thì chuyển sang khám dịch vụ tự túc cho nhanh.",
      2: "Yêu cầu bệnh nhân tự đứng sang một bên gọi người nhà chụp ảnh thẻ gửi qua rồi mới tiếp nhận.",
      3: "Dùng đầu đọc quét mã QR trên CCCD gắn chip để tra cứu thông tuyến BHYT ngay trên hệ thống HIS và hoàn tất đăng ký cho bác.",
      4: "Quét CCCD tra cứu BHYT chuẩn xác trên cổng, giải thích nhẹ nhàng cho bác yên tâm rằng chỉ cần CCCD gắn chip vẫn hưởng đủ quyền lợi BHYT và kiểm tra khớp 2 yếu tố định danh trước khi in phiếu.",
      5: "Hoàn tất đăng ký BHYT mượt mà qua CCCD gắn chip, hướng dẫn ngắn gọn bác (hoặc người nhà) cách lưu thẻ trên VNeID/VssID cho những lần sau và dặn rõ hướng di chuyển sang khu Đo sinh hiệu.",
    },
  },
  {
    key: "tn-p1-his-slowdown-handling",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Khoảng 08:30 sáng tại {position}, hệ thống phần mềm HIS bỗng phản hồi chậm khoảng 3–4 phút khiến hàng khách chờ đăng ký khám dài dần và bắt đầu có người sốt ruột hỏi lý do.",
    prompt: "Bạn sẽ xử lý nghiệp vụ tiếp nhận và trấn an khách hàng như thế nào?",
    sourceRef: "Kỹ năng xử lý sự cố vận hành quầy Tiếp nhận & Giao tiếp chủ động",
    levels: {
      1: "Cúi đầu bấm máy liên tục trong im lặng chờ mạng hồi lại mà không giải thích với khách đang chờ.",
      2: "Than phiền trước mặt khách rằng phần mềm hay bị treo quá nên mọi người ráng đợi.",
      3: "Chủ động xin lỗi khách vì hệ thống đang xử lý chậm tạm thời, báo ngay bộ phận CNTT/KHNV kiểm tra và tiếp tục thu sẵn giấy tờ phân loại trong lúc chờ.",
      4: "Giao tiếp minh bạch, lịch sự để khách yên tâm, tận dụng vài phút chờ rà sẵn CCCD/giấy chỉ định bác sĩ ngoài/nhu cầu khám của từng khách để ngay khi HIS thông là nhập cực nhanh không ùn ứ.",
      5: "Giữ trọn trải nghiệm tích cực dù hệ thống chậm: chủ động thông báo thời gian dự kiến, sàng lọc trước giấy tờ và ưu tiên người cao tuổi/nhịn đói xét nghiệm, phối hợp nhanh CNTT/KHNV xử lý dứt điểm và rút ngắn tối đa thời gian giải tỏa hàng chờ.",
    },
  },
  {
    key: "tn-p3-data-privacy-counter",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Tại quầy {position} đang có nhiều khách đứng sát nhau làm thủ tục, màn hình máy tính đăng ký hiển thị thông tin cá nhân/số điện thoại/chẩn đoán cũ của bệnh nhân trước và một người đứng sau vô tình nhìn vào hỏi thăm về người quen.",
    prompt: "Bạn sẽ bảo đảm nguyên tắc bảo mật thông tin người bệnh tại quầy hành chính như thế nào?",
    sourceRef: "Luật Khám bệnh, chữa bệnh 2023 – Bảo mật thông tin hành chính & hồ sơ người bệnh",
    levels: {
      1: "Vẫn để nguyên màn hình cũ và trả lời sơ qua vài thông tin vì thấy họ nói là người quen của bệnh nhân.",
      2: "Tắt vội màn hình nhưng không giải thích lý do khiến người hỏi thấy khó chịu.",
      3: "Lịch sự từ chối cung cấp thông tin cá nhân của bệnh nhân khác theo quy định bảo mật và chuyển ngay sang màn hình đăng ký mới.",
      4: "Khéo léo giải thích quy định bảo mật thông tin người bệnh với thái độ tôn trọng, giữ góc màn hình không lộ ra ngoài và mời khách đứng đúng vạch chờ riêng tư.",
      5: "Bảo vệ tuyệt đối dữ liệu cá nhân/hồ sơ trên màn hình và giấy tờ tại quầy (úp mặt phiếu chưa giao, khóa màn hình khi rời bàn), đồng thời duy trì văn hóa nhắc nhẹ giữ khoảng cách riêng tư lịch sự tại quầy Tiếp nhận.",
    },
  },
  {
    key: "tn-p3-billing-sync-correction",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Khách hàng đăng ký gói xét nghiệm theo chỉ định bác sĩ ngoài tại {position} sau khi sang quầy Thu ngân mới phát hiện có 1 mục xét nghiệm khách muốn bỏ bớt vì đã làm tuần trước, quay lại đề nghị điều chỉnh phiếu.",
    prompt: "Bạn sẽ phối hợp giữa Tiếp nhận và Thu ngân xử lý yêu cầu điều chỉnh này như thế nào?",
    sourceRef: "Quy trình phối hợp Tiếp nhận – Thu ngân & Hài lòng khách hàng ngoại trú",
    levels: {
      1: "Nói phiếu đã in rồi không sửa được nữa, đề nghị khách cứ đóng tiền làm luôn cho đủ bộ.",
      2: "Gạch bút bi trực tiếp lên tờ phiếu in rồi bảo khách mang sang Thu ngân tự tính lại tiền.",
      3: "Kiểm tra lại danh mục trên HIS, hủy/cập nhật chính xác mục xét nghiệm theo mong muốn của khách, in lại phiếu mới và hướng dẫn khách sang Thu ngân.",
      4: "Cập nhật chính xác trên hệ thống, xác nhận lại với khách những mục còn lại có đảm bảo yêu cầu chuyên môn hay cần nhịn ăn không, đồng thời gọi/nhắn nhanh cho Thu ngân biết mã phiếu mới để khách không phải chờ lại từ đầu.",
      5: "Xử lý điều chỉnh minh bạch, đồng bộ 100% dữ liệu giữa Tiếp nhận – Thu ngân – Cận lâm sàng không để lệch thu chi hay sai mẫu xét nghiệm, và tạo thói quen đọc xác nhận nhanh lại danh mục trước khi bấm in phiếu cho mọi ca chỉ định ngoài.",
    },
  },
  {
    key: "tn-c2-ksk-morning-prep",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Sáng Thứ 5 có lịch đón đoàn Khám sức khỏe định kỳ (TT 25/2026) gồm 40 nhân viên doanh nghiệp từ 07:30, đồng thời vẫn tiếp nhận bệnh nhân khám BHYT thường quy tại quầy {position}.",
    prompt: "Bạn sẽ phối hợp cùng đồng nghiệp và bộ phận KSK chuẩn bị đón khách từ đầu ca như thế nào?",
    sourceRef: "Quy trình tổ chức Khám sức khỏe định kỳ TT 25/2026/TT-BYT & Điều phối Tiếp nhận",
    levels: {
      1: "Đợi đúng 07:30 khi đoàn khách tới đông rồi mới mở danh sách ra đối chiếu từng người.",
      2: "In sẵn danh sách đoàn nhưng để khách đoàn đứng xếp hàng chung một hàng với khách khám BHYT.",
      3: "Kiểm tra trước danh sách đoàn từ đầu ca, phân riêng một nhân sự tiếp nhận hồ sơ đoàn và một nhân sự giữ luồng khách khám BHYT thường quy.",
      4: "Phối hợp trước với đầu mối KSK/KHNV rà soát danh sách và phiếu khám chuẩn bị sẵn theo nhóm nhỏ, bố trí khu bàn tiếp nhận riêng cho đoàn để luồng khám BHYT không bị ùn ứ.",
      5: "Chủ động chuẩn bị trọn bộ hồ sơ/danh sách theo TT 25/2026 trước giờ đón khách 15 phút, phân luồng rõ ràng giữa khách đoàn và khách lẻ, đồng thời trao đổi nhanh với đầu mối dẫn đoàn để điều tiết nhịp vào quầy êm ái suốt buổi sáng.",
    },
  },
  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT CHO VỊ TRÍ HỒ SƠ KSK (TT 25/2026) ====================
  {
    key: "ksk-c1-group-guidance",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Trong buổi Khám sức khỏe định kỳ theo Thông tư 25/2026/TT-BYT, một nhóm nhân viên doanh nghiệp tỏ ra lúng túng không rõ thứ tự đi các mục khám (xét nghiệm máu, siêu âm, khám nội, mắt, TMH) và hỏi dồn tại bàn {position}.",
    prompt: "Bạn sẽ giao tiếp và hướng dẫn khách đoàn KSK như thế nào?",
    sourceRef: "Thông tư 25/2026/TT-BYT & Quản trị trải nghiệm khách hàng KSK doanh nghiệp",
    levels: {
      1: "Bảo khách cứ nhìn theo danh sách in trên tờ phiếu khám rồi tự đi tìm từng phòng theo thứ tự.",
      2: "Đọc nhanh một lượt tên tất cả các phòng rồi mời khách tự di chuyển.",
      3: "Hướng dẫn rõ ưu tiên làm các mục cần nhịn ăn (lấy máu, siêu âm bụng) trước, sau đó mới đi các phòng chuyên khoa khác.",
      4: "Giải thích ngắn gọn dễ hiểu theo lộ trình 2 chặng (nhịn ăn trước – chuyên khoa sau), đánh dấu trực quan các mục cần làm trên phiếu và chỉ rõ khu vực chờ tương ứng để khách không đi vòng vèo.",
      5: "Chủ động hướng dẫn mạch lạc theo nhóm nhỏ 5–7 người để không dồn ứ một phòng, dặn kỹ bước quay lại bàn tổng hợp nộp phiếu trước khi về và phối hợp trưởng đoàn doanh nghiệp giữ nhịp di chuyển êm ái.",
    },
  },
  {
    key: "ksk-c1-missing-result-explain",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Một khách hàng cá nhân làm hồ sơ Khám sức khỏe đi làm quay lại bàn {position} hỏi gấp kết quả trong ngày, nhưng một kết quả cận lâm sàng vẫn đang chờ hoàn tất ký duyệt nên chưa thể kết luận ngay.",
    prompt: "Bạn sẽ trao đổi và giữ sự hài lòng cho khách hàng ra sao?",
    sourceRef: "Quy tắc ứng xử Bộ Y tế (TT 07/2014) & Quy trình trả hồ sơ KSK TT 25/2026",
    levels: {
      1: "Nói gọn là chưa có kết quả nên mời khách cứ ngồi đợi khi nào có sẽ gọi tên.",
      2: "Giải thích rằng phòng xét nghiệm làm chậm nên bộ phận hồ sơ chưa thể trả được.",
      3: "Xin lỗi vì để khách chờ, gọi kiểm tra ngay tiến độ kết quả cận lâm sàng để báo mốc thời gian dự kiến chính xác cho khách.",
      4: "Xác minh trực tiếp mốc hoàn tất kết quả và giờ bác sĩ ký kết luận, thông báo rõ thời gian nhận hồ sơ hoặc đề xuất phương án nhận linh hoạt (chờ ngắn hoặc gửi thông báo khi xong) để khách chủ động công việc.",
      5: "Giao tiếp minh bạch, cầu thị giúp khách yên tâm chờ đúng giờ hẹn, đồng thời theo sát khâu ký kết luận ngay khi có kết quả CLS để trả hồ sơ chuẩn xác đủ chữ ký/dấu ngay lập tức.",
    },
  },
  {
    key: "ksk-c1-privacy-ksk-report",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Khi trả hồ sơ Khám sức khỏe định kỳ cho đoàn doanh nghiệp tại {position}, một đồng nghiệp cùng công ty của nhân viên khác đứng cạnh đề nghị xem giúp kết quả xét nghiệm máu của người kia vì 'họ nhờ xem hộ'.",
    prompt: "Bạn sẽ xử lý yêu cầu này theo nguyên tắc bảo mật thông tin y tế như thế nào?",
    sourceRef: "Luật Khám bệnh, chữa bệnh 2023 & Bảo mật hồ sơ KSK định kỳ TT 25/2026",
    levels: {
      1: "Mở hồ sơ đưa xem nhanh vì thấy họ làm cùng công ty và đi khám chung một đoàn.",
      2: "Chỉ đọc miệng kết quả tổng quát mà không đưa tờ phiếu cho người đó cầm.",
      3: "Lịch sự từ chối và giải thích rằng hồ sơ sức khỏe cá nhân chỉ được giao trực tiếp cho chính chủ hoặc người có ủy quyền/đầu mối hợp đồng đúng quy định.",
      4: "Từ chối khéo léo trên tinh thần bảo vệ quyền riêng tư người lao động, niêm phong kín từng bộ hồ sơ cá nhân trong phong bì riêng trước khi bàn giao theo đúng danh sách ký nhận của đầu mối doanh nghiệp.",
      5: "Thực hiện nghiêm quy chuẩn bảo mật 100% từ khâu xếp hồ sơ, đóng phong bì kín từng cá nhân đến biên bản bàn giao có chữ ký xác nhận, tạo sự tin cậy tuyệt đối cho cả người lao động lẫn doanh nghiệp đối tác.",
    },
  },
  {
    key: "ksk-c2-cls-missing-sign-sync",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["ksk"],
    scenario:
      "Cuối buổi sáng tổng hợp hồ sơ KSK tại {position}, bạn phát hiện 4 hồ sơ khách đoàn bị thiếu chữ ký hoặc chưa ghi kết luận phân loại sức khỏe ở một phòng chuyên khoa trong khi đoàn sắp kết thúc buổi khám.",
    prompt: "Bạn sẽ phối hợp với các phòng khám liên quan để bổ sung kịp thời như thế nào?",
    sourceRef: "Phối hợp vận hành Hồ sơ KSK – Phòng khám chuyên khoa (TT 25/2026/TT-BYT)",
    levels: {
      1: "Để nguyên 4 hồ sơ thiếu đó lại, chờ hôm sau hoặc khi nào công ty hỏi mới đi tìm phòng ký bổ sung.",
      2: "Nhắn tin trách móc lên nhóm chung rằng phòng khám làm ẩu hay quên ký hồ sơ KSK.",
      3: "Tập hợp riêng 4 hồ sơ thiếu, liên hệ trực tiếp điều dưỡng/bác sĩ phòng chuyên khoa liên quan để đối chiếu kết quả trên HIS và hoàn thiện chữ ký ngay trong buổi.",
      4: "Rà soát chính xác từng mục thiếu kèm kết quả đã lưu trên hệ thống, phối hợp nhẹ nhàng cùng phòng chuyên khoa hoàn tất ký kết luận đúng chuẩn TT 25/2026 trước khi chốt sổ ngày.",
      5: "Hoàn tất sạch 100% hồ sơ ngay trong ngày không gây phiền hà cho khách, đồng thời thống nhất mẹo đánh dấu nhanh những mục dễ sót chữ ký với điều dưỡng các phòng để giảm tỷ lệ thiếu mục các đoàn sau.",
    },
  },
  {
    key: "ksk-c2-shift-data-entry-sync",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Đoàn KSK 100 người khám trong 2 ngày liên tiếp; cuối ngày đầu tiên tại {position} mới nhập liệu xong 65 hồ sơ, còn 35 hồ sơ đang chờ kết quả xét nghiệm gửi về sáng hôm sau.",
    prompt: "Bạn sẽ tổ chức phân loại hồ sơ và phối hợp với đồng nghiệp/KHNV cho ngày khám tiếp theo ra sao?",
    sourceRef: "Quản trị tiến độ nhập liệu hồ sơ KSK định kỳ (TT 25/2026/TT-BYT)",
    levels: {
      1: "Xếp chung tất cả hồ sơ đã nhập và chưa nhập vào một chồng để sáng mai rà lại từ đầu.",
      2: "Tách sơ 2 chồng giấy nhưng không ghi rõ danh sách 35 người đang chờ kết quả mục nào.",
      3: "Phân riêng 2 nhóm hồ sơ (đã hoàn tất / đang chờ kết quả CLS) kèm danh sách đánh dấu mã hồ sơ còn thiếu để sáng mai xử lý nối tiếp ngay.",
      4: "Cập nhật bảng theo dõi tiến độ theo từng mã nhân viên (đã nhập – chờ CLS – chờ ký kết luận), báo nhanh tiến độ cho đầu mối KHNV để chủ động hẹn giờ trả hồ sơ chuẩn xác cho doanh nghiệp.",
      5: "Duy trì bảng kiểm soát tiến độ KSK minh bạch theo thời gian thực (0 thất lạc, rõ từng mục tồn), giúp bất kỳ đồng nghiệp nào vào hỗ trợ cũng tiếp nối được ngay trong 2 phút và bảo đảm trả hồ sơ đúng cam kết 100%.",
    },
  },
  {
    key: "ksk-p1-tt25-data-accuracy",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Khi nhập liệu và hoàn thiện hồ sơ Khám sức khỏe định kỳ theo Thông tư 25/2026/TT-BYT tại {position}, bạn thấy danh sách doanh nghiệp gửi có 2 nhân viên trùng họ tên và một số trường ngày sinh/số CCCD bị lệch giữa file Excel và phiếu khám giấy.",
    prompt: "Bạn sẽ thực hiện bước đối chiếu và chuẩn hóa dữ liệu hồ sơ KSK như thế nào?",
    sourceRef: "Thông tư 25/2026/TT-BYT – Chuẩn hóa thông tin hành chính & liên thông dữ liệu KSK",
    levels: {
      1: "Nhập theo file Excel công ty gửi cho nhanh mà không cần đối chiếu lại phiếu giấy hay CCCD.",
      2: "Tự đoán người nào ứng với phiếu nào dựa theo thứ tự xếp chồng hồ sơ.",
      3: "Tạm dừng nhập 2 hồ sơ trùng tên, đối chiếu trực tiếp CCCD/năm sinh trên hệ thống HIS và phiếu khám gốc trước khi nhập kết quả.",
      4: "Kiểm tra chéo đủ 3 yếu tố (họ tên – ngày sinh – số CCCD/mã nhân viên), xác nhận lại với đầu mối doanh nghiệp các trường lệch thông tin để bảo đảm 100% hồ sơ khớp đúng người trước khi xuất bản in/liên thông.",
      5: "Áp dụng quy trình đối soát dữ liệu đầu vào chuẩn ngay từ bước nhận danh sách doanh nghiệp (lọc trùng tên, chuẩn định dạng ngày sinh `dd/mm/yyyy` và CCCD trước ngày khám) để triệt tiêu hoàn toàn nguy cơ nhập nhầm kết quả giữa 2 người.",
    },
  },
  {
    key: "ksk-p1-final-audit-before-release",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["ksk"],
    scenario:
      "Trước giờ bàn giao 60 bộ hồ sơ Khám sức khỏe định kỳ (TT 25/2026) cho doanh nghiệp tại {position}, thời gian khá gấp nhưng bạn cần chắc chắn không có hồ sơ nào thiếu kết luận phân loại sức khỏe, dấu giáp lai ảnh hoặc kết quả xét nghiệm đính kèm.",
    prompt: "Bạn sẽ thực hiện khâu kiểm tra cuối cùng (QC hồ sơ) như thế nào?",
    sourceRef: "Quy trình kiểm soát chất lượng hồ sơ KSK định kỳ (TT 25/2026/TT-BYT)",
    levels: {
      1: "Đếm đủ số lượng 60 bộ là đóng thùng giao luôn vì từng phòng đã tự ký trước đó rồi.",
      2: "Chỉ lật xem ngẫu nhiên 2–3 bộ đầu tiên thấy ổn thì bàn giao hết cả đoàn.",
      3: "Rà soát lần lượt từng bộ hồ sơ theo danh mục cơ bản: đủ phiếu kết quả xét nghiệm, có kết luận phân loại sức khỏe và chữ ký bác sĩ kết luận.",
      4: "Kiểm tra 100% hồ sơ theo bảng kiểm chuẩn TT 25/2026 (thông tin hành chính, ảnh/dấu giáp lai nếu có yêu cầu, đủ kết quả CLS, phân loại sức khỏe, chữ ký & dấu đơn vị) và đối chiếu khớp số lượng với danh sách đoàn.",
      5: "Thực hiện kiểm soát chất lượng 2 lớp (đối soát hệ thống + rà bảng kiểm vật lý từng bộ), tách riêng các trường hợp có chỉ số bất thường cần tư vấn theo dõi sức khỏe để bác sĩ lưu ý riêng cho người lao động, bảo đảm bàn giao sạch 100% không sai sót.",
    },
  },
  {
    key: "ksk-c3-bottleneck-report-khnv",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["ksk"],
    scenario:
      "Trong 2 đợt KSK doanh nghiệp liên tiếp, bạn nhận thấy khâu chờ tập hợp phiếu giấy từ các phòng chuyên khoa về bàn {position} thường mất thêm 1–2 ngày làm chậm tiến độ trả hồ sơ cho đối tác.",
    prompt: "Bạn sẽ báo cáo và đề xuất cải tiến quy trình này với phòng KHNV / cấp trên như thế nào?",
    sourceRef: "Cải tiến quy trình vận hành KSK định kỳ (PDCA) & Phối hợp KSK – KHNV",
    levels: {
      1: "Chấp nhận chờ các phòng gom xong khi nào rảnh gửi về thì nhập liệu khi đó.",
      2: "Than phiền riêng với đồng nghiệp rằng các phòng gửi phiếu về chậm quá làm mình phải làm gấp.",
      3: "Báo cáo tình trạng chậm gom phiếu trong buổi giao ban để phòng KHNV nhắc các phòng gửi phiếu sớm hơn.",
      4: "Thống kê cụ thể thời gian trễ ở từng khâu (CLS, chuyên khoa, ký kết luận) qua 2 đợt KSK và đề xuất mốc giờ chốt gom phiếu cố định cuối mỗi buổi khám gửi KHNV xem xét.",
      5: "Đề xuất quy trình thu gom và nhập liệu cuốn chiếu ngay trong ngày khám (kèm bảng kiểm tra bàn giao phiếu cuối buổi sáng/chiều) giúp rút ngắn thời gian trả hồ sơ KSK từ vài ngày xuống đúng mốc cam kết mà không gây quá tải dồn cuối đợt.",
    },
  },
  {
    key: "tn-phone-speech-therapy",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Một phụ huynh gọi điện đến bàn {position} trong giờ cao điểm muốn tư vấn lịch hẹn đăng ký Âm ngữ trị liệu cho con 4 tuổi chậm nói, nhưng phụ huynh khá bối rối chưa biết quy trình đánh giá ban đầu và khung giờ phù hợp.",
    prompt: "Bạn sẽ nghe điện thoại và tư vấn lịch hẹn theo hướng nào?",
    sourceRef: "Chuẩn giao tiếp điện thoại AIDET & Quy trình đăng ký dịch vụ Âm ngữ trị liệu",
    levels: {
      1: "Báo ngắn gọn khung giờ phòng khám mở cửa rồi dặn phụ huynh cứ đưa bé đến trực tiếp quầy đăng ký.",
      2: "Trả lời nhanh các khung giờ còn trống trong tuần và chốt giờ hẹn mà chưa hỏi kỹ bé khám lần đầu hay tái tập.",
      3: "Chào hỏi thân thiện, hỏi rõ bé đăng ký đánh giá lần đầu hay theo lịch tập định kỳ, tư vấn khung giờ phù hợp và nhắc mang theo giấy tờ/hồ sơ cũ nếu có.",
      4: "Lắng nghe ấm áp để phụ huynh yên tâm, xác nhận nhu cầu (đánh giá mới hay tái tập), sắp khung giờ thuận tiện theo sinh hoạt của bé, nhắc rõ thời gian có mặt sớm 10 phút và cách liên hệ nếu cần đổi lịch.",
      5: "Tư vấn trọn vẹn bằng giọng điệu thấu cảm và thông tin rõ ràng về quy trình Âm ngữ trị liệu, ghi chú đầy đủ đặc điểm lưu ý của bé vào lịch hẹn để chuyên viên chuẩn bị trước; đồng thời giữ thời lượng cuộc gọi gọn gàng để không làm ùn quầy đăng ký trực tiếp.",
    },
  },
  {
    key: "tn-external-lab-order",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Một khách hàng mang toa chỉ định xét nghiệm của bác sĩ phòng khám bên ngoài đến bàn {position} yêu cầu đăng ký làm xét nghiệm máu và siêu âm ngay, nhưng khách vừa ăn sáng cách đó 30 phút và có 1 mục xét nghiệm phòng khám cần kiểm tra danh mục.",
    prompt: "Bạn sẽ xử lý đăng ký xét nghiệm do bác sĩ ngoài chỉ định này như thế nào?",
    sourceRef: "Quy trình tiếp nhận đăng ký xét nghiệm chỉ định ngoài & An toàn tiền phân tích",
    levels: {
      1: "Nhập đăng ký nhanh toàn bộ các mục khách yêu cầu trên tờ giấy để khách đi đóng tiền và sang làm ngay.",
      2: "Từ chối ngay vì đây là phiếu chỉ định của bác sĩ bên ngoài, mời khách đăng ký khám lại bác sĩ tại phòng khám.",
      3: "Đối chiếu từng mục trên phiếu với danh mục xét nghiệm phòng khám thực hiện được, giải thích những xét nghiệm bị ảnh hưởng bởi bữa ăn sáng và hỏi rõ khách có muốn thực hiện các mục phù hợp trước không.",
      4: "Kiểm tra kỹ danh mục kỹ thuật và yêu cầu tiền phân tích (nhịn ăn đối với đường huyết/mỡ máu), giải thích minh bạch các mục làm được ngay vs. mục cần hẹn sáng hôm sau, đăng ký chính xác thông tin định danh và chỉ dẫn rõ đường sang khu vực Cận lâm sàng.",
      5: "Rà soát chính xác danh mục và điều kiện tiền phân tích giúp khách tránh tốn chi phí làm xét nghiệm sai lệch kết quả, tư vấn phương án lịch hẹn tối ưu cho các mục cần nhịn đói; đồng thời liên hệ nhanh khu vực Cận lâm sàng xác nhận các xét nghiệm đặc thù để bàn giao khách mượt mà.",
    },
  },
  {
    key: "tn-walkin-ksk-handoff",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Sáng Thứ 3, tại bàn {position} cùng lúc có khách đăng ký khám lượt, khách đăng ký Khám sức khỏe đi làm và một người cao tuổi vừa đăng ký xong nhưng có vẻ hơi mệt. Do khu Đo sinh hiệu nằm ở vị trí cách xa bàn Tiếp nhận (không thể quan sát trực tiếp hay gọi miệng sang được), bạn cần phối hợp để bác được kiểm tra sớm.",
    prompt: "Bạn sẽ đăng ký và phối hợp chuyển luồng sang khu Đo sinh hiệu như thế nào?",
    sourceRef: "Phối hợp Tiếp nhận – Đo sinh hiệu & Tối ưu luồng khám ngoại trú",
    levels: {
      1: "Hoàn tất thủ tục đăng ký lần lượt từng người theo đúng thứ tự xếp hàng rồi chỉ đường cho khách tự đi sang khu Đo sinh hiệu.",
      2: "Đăng ký xong cho người cao tuổi trước nhưng không gọi báo hay ghi chú ưu tiên cho khu Đo sinh hiệu.",
      3: "Hoàn tất nhanh thủ tục đăng ký cho người cao tuổi có vẻ mệt, đồng thời gọi điện nội bộ hoặc nhắn tin báo khu Đo sinh hiệu chú ý ưu tiên lấy sinh hiệu trước cho bác.",
      4: "Phân loại nhanh nhu cầu (khám lượt, KSK, ưu tiên người cao tuổi mệt), nhập đầy đủ thông tin định danh/loại dịch vụ trên HIS, gọi báo trước cho điều dưỡng khu Đo sinh hiệu và hỗ trợ/nhờ người dẫn bác di chuyển an toàn sang khu Đo sinh hiệu.",
      5: "Điều phối nhịp nhàng cả 3 luồng (khám lượt – KSK – ca ưu tiên), hoàn thiện dữ liệu đầu vào sạch 100%, chủ động liên hệ nội bộ báo trước kèm ghi chú ưu tiên và bố trí hỗ trợ di chuyển an toàn giúp người cao tuổi được kiểm tra dấu hiệu sinh tồn tức thì mà luồng khách khác vẫn hài lòng.",
    },
  },
  {
    key: "tn-schedule-conflict-escalate",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Buổi sáng, khung giờ đăng ký Âm ngữ trị liệu và lịch khám lượt một chuyên khoa đã kín chỗ nhưng vẫn có khách đặt hẹn qua điện thoại và khách đến trực tiếp mong muốn được khám ngay trong buổi.",
    prompt: "Bạn sẽ trao đổi với Điều phối / Cấp trên hoặc chuyên viên phụ trách như thế nào?",
    sourceRef: "Điều phối lịch hẹn ngoại trú & Báo cáo kịp thời",
    levels: {
      1: "Tự ý nhận thêm hết các ca vào khung giờ đã kín rồi để phòng chuyên môn tự sắp xếp.",
      2: "Từ chối thẳng tất cả khách mới mà không kiểm tra xem có lịch trống khung giờ khác hoặc ca hủy nào không.",
      3: "Kiểm tra các khung giờ còn trống gần nhất để gợi ý cho khách; nếu khách có nhu cầu đặc biệt, trao đổi nhanh với chuyên viên/điều phối xem có nhận thêm được không trước khi xác nhận.",
      4: "Báo ngắn gọn số lượng khách đã đặt và thời gian ước lượng cho điều phối/chuyên viên, đề xuất phương án hợp lý (xếp vào khung giờ chiều hoặc danh sách dự phòng khi có ca hủy) và thông báo minh bạch với khách.",
      5: "Chủ động cân bằng kỳ vọng khách hàng với năng lực tiếp nhận thực tế của phòng chuyên môn bằng thông tin chính xác; cuối tuần tổng hợp lại các khung giờ thường xuyên quá tải lịch hẹn Âm ngữ trị liệu/khám lượt để tham mưu điều phối tối ưu phân bổ lịch.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT CHO VỊ TRÍ ĐO SINH HIỆU ====================
  {
    key: "sh-vitals-floor1-triage",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu"],
    scenario:
      "Tại bàn {position}, một bệnh nhân nữ 64 tuổi đến khám định kỳ, khi lấy dấu hiệu sinh tồn bạn đo được huyết áp 185/105 mmHg, mạch 96 lần/phút và bệnh nhân than hơi nặng đầu. Phòng khám của bệnh nhân nằm ở khu vực khám lầu 1.",
    prompt: "Bạn sẽ thực hiện đo sinh hiệu và điều hướng lên khu vực khám lầu 1 như thế nào?",
    sourceRef: "Chuẩn lấy dấu hiệu sinh tồn & Nhận diện cảnh báo đỏ điều hướng khu vực khám lầu 1",
    levels: {
      1: "Ghi chỉ số huyết áp vào phiếu rồi hướng dẫn bệnh nhân tự đi bộ lên khu vực khám lầu 1 ngồi chờ theo số thứ tự.",
      2: "Dặn bệnh nhân lên lầu 1 nói với điều dưỡng phòng khám rằng huyết áp hôm nay hơi cao.",
      3: "Mời bệnh nhân ngồi nghỉ yên tĩnh 5 phút rồi đo kiểm tra lại huyết áp; nếu vẫn rất cao thì báo ngay cho khu vực khám lầu 1 biết để ưu tiên tiếp nhận sớm và hướng dẫn đi thang máy an toàn.",
      4: "Cho bệnh nhân ngồi nghỉ tại chỗ, hỏi nhanh tiền sử uống thuốc huyết áp sáng nay và triệu chứng đi kèm (đau ngực, mờ mắt, yếu tay chân), đo lại xác nhận chỉ số rồi báo SBAR ngay cho bác sĩ/điều dưỡng lầu 1 kèm hỗ trợ đưa bệnh nhân đi thang máy an toàn.",
      5: "Đánh giá nhanh nguy cơ cơn tăng huyết áp cấp cứu ngay tại bàn sinh hiệu, giữ bệnh nhân ở tư thế nghỉ an toàn không tự leo cầu thang, báo cáo SBAR trực tiếp cho bác sĩ/lầu 1 để kích hoạt tiếp nhận ưu tiên ngay và phối hợp đồng nghiệp giữ luồng đo sinh hiệu thông suốt.",
    },
  },
  {
    key: "sh-no-blood-draw-routing",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu"],
    scenario:
      "Sau khi lấy dấu hiệu sinh tồn xong tại bàn {position}, một khách hàng có phiếu đăng ký xét nghiệm máu và khám chuyên khoa đưa tay ra hỏi: 'Em lấy máu ở đây luôn cho chú rồi chú lên lầu 1 khám nhé?'.",
    prompt: "Bạn sẽ giải thích và điều hướng khách hàng như thế nào?",
    sourceRef: "Phạm vi nhiệm vụ bàn Đo sinh hiệu (không lấy máu) & Điều hướng khu vực Cận lâm sàng – Lầu 1",
    levels: {
      1: "Trả lời ngắn gọn 'Ở đây không lấy máu chú ơi, chú đi sang chỗ xét nghiệm đi'.",
      2: "Giải thích bàn này chỉ đo huyết áp rồi chỉ tay đại khái về phía khu vực cận lâm sàng.",
      3: "Giải thích nhẹ nhàng rằng bàn Đo sinh hiệu chỉ lấy dấu hiệu sinh tồn, còn việc lấy máu sẽ do khu vực Cận lâm sàng thực hiện; chỉ dẫn rõ đường sang khu vực Cận lâm sàng rồi sau đó mới lên khu vực khám lầu 1.",
      4: "Giải thích lịch sự, kiểm tra nhanh phiếu của chú xem có xét nghiệm cần nhịn đói không để hướng dẫn chú đi lấy máu tại khu vực Cận lâm sàng trước (ăn nhẹ xong nếu cần rồi hãy lên khu vực khám lầu 1), chỉ rõ vị trí thang máy/bảng chỉ dẫn để chú dễ tìm.",
      5: "Giao tiếp ấm áp giúp khách hiểu rõ lộ trình tối ưu (lấy máu tại Cận lâm sàng trước khi lên khám lầu 1 để tiết kiệm thời gian đi lại và tránh hạ đường huyết nếu đang nhịn đói), chỉ dẫn trực quan dễ nhớ và chủ động báo hỗ trợ nếu khách lớn tuổi đi một mình.",
    },
  },
  {
    key: "sh-floor1-cls-coordination",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["sinh_hieu"],
    scenario:
      "Khoảng 09:00 sáng, lượng khách đã lấy dấu hiệu sinh tồn xong cần điều hướng lên khu vực khám lầu 1 và khu vực cận lâm sàng tăng nhanh, nhiều khách lần đầu đến phòng khám đứng phân vân ngay chân cầu thang/hành lang.",
    prompt: "Bạn sẽ điều hướng và phối hợp với các khu vực lân cận như thế nào?",
    sourceRef: "Điều hướng người bệnh ngoại trú (Lầu 1 & Cận lâm sàng) & Phối hợp liên khu vực",
    levels: {
      1: "Chỉ tập trung đo thật nhanh các chỉ số sinh tồn tại bàn, để khách tự nhìn bảng chỉ dẫn tìm lên lầu 1 hoặc cận lâm sàng.",
      2: "Đọc nhanh tên phòng cho khách nhớ rồi gọi ngay người tiếp theo vào đo.",
      3: "Khoanh/đánh dấu rõ số phòng khám lầu 1 hoặc khu vực cận lâm sàng trên phiếu và hướng dẫn ngắn gọn đường đi thang máy/lối rẽ trước khi mời khách di chuyển.",
      4: "Hướng dẫn lộ trình theo thứ tự hợp lý (những ai cần làm cận lâm sàng trước vs. lên khám lầu 1 trước), dùng mốc chỉ đường dễ hình dung và trao đổi nhanh với Tiếp nhận/lầu 1 nếu thấy thang máy hoặc một khu vực đang ùn ứ.",
      5: "Kết hợp đo sinh tồn chuẩn xác với điều hướng thông minh giảm tối đa cảnh khách đi nhầm tầng hoặc quay lại hỏi đường; ghi nhận những điểm khách hay nhầm lẫn giữa khu vực khám lầu 1 và cận lâm sàng để đề xuất cải thiện bảng chỉ dẫn trực quan cho toàn phòng khám.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT TUÂN THỦ QUY ĐỊNH BHXH CHO PHÒNG KHÁM / THỦ THUẬT ====================
  {
    key: "pk-bhxh-procedure-compliance",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Tại {position}, trước khi thực hiện một thủ thuật ngoại trú có hưởng BHYT, bạn đối chiếu phiếu chỉ định trên HIS thấy vật tư tiêu hao đi kèm chưa khớp danh mục thanh toán BHXH và mã kỹ thuật chưa đồng bộ rõ với chẩn đoán khám hôm nay.",
    prompt: "Bạn sẽ xử lý theo quy định của BHXH như thế nào trước khi tiến hành thủ thuật?",
    sourceRef: "Quy định giám định thanh toán BHXH ngoại trú & Quyết định 130/QĐ-BYT",
    levels: {
      1: "Tiến hành làm thủ thuật trước cho bệnh nhân khỏi chờ lâu, còn phần mã vật tư và chỉ định BHXH để cuối tháng phòng kế toán điều chỉnh.",
      2: "Tự ý đổi sang loại vật tư khác sẵn có trên bàn thủ thuật mà không cập nhật lại trên phần mềm HIS.",
      3: "Tạm dừng lại ít phút để trao đổi với bác sĩ rà soát lại chỉ định kỹ thuật và danh mục vật tư tiêu hao đúng quy định thanh toán BHXH trước khi thực hiện.",
      4: "Giải thích nhẹ nhàng cho bệnh nhân yên tâm chờ xác nhận bảo hiểm, trình bày rõ điểm chưa khớp giữa chẩn đoán – mã kỹ thuật – vật tư tiêu hao với bác sĩ để chuẩn hóa y lệnh điện tử đúng quy định BHXH trước khi thao tác.",
      5: "Bảo đảm 100% tính hợp lệ BHXH (đúng danh mục kỹ thuật phê duyệt, đúng vật tư tiêu hao thanh toán, khớp chẩn đoán) trước khi làm thủ thuật mà vẫn giữ trải nghiệm bệnh nhân thoải mái; sau ca chia sẻ lại lưu ý mã vật tư này cho đồng nghiệp cùng phòng tránh lặp lỗi xuất toán.",
    },
  },
  {
    key: "pk-bhxh-staff-credential-sign",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Vào giờ cao điểm tại phòng khám có làm thủ thuật ({position}), để làm nhanh hơn có ý kiến gợi ý rằng một nhân sự chưa có tên trong danh sách phân công/chứng chỉ thực hiện kỹ thuật đó làm giúp thủ thuật, rồi để người phụ trách chính ký tên xác nhận trên hồ sơ BHXH.",
    prompt: "Bạn nhìn nhận và xử lý đề xuất này ra sao theo quy định của BHXH và pháp lý y tế?",
    sourceRef: "Luật Khám bệnh, chữa bệnh 2023 (TT 32/2023/TT-BYT) & Quy định giám định nhân lực BHXH",
    levels: {
      1: "Đồng ý làm nhanh cho kịp giờ cao điểm miễn sao bệnh nhân được làm thủ thuật an toàn.",
      2: "Ngần ngại nhưng vẫn để thực hiện 1–2 ca đơn giản rồi ký xác nhận cho xong buổi sáng.",
      3: "Từ chối việc ký thay/ký khống và đề nghị chỉ nhân sự có đủ chứng chỉ hành nghề, đúng phân công mới trực tiếp thực hiện và ký tên trên phiếu thủ thuật BHXH.",
      4: "Giải thích bình tĩnh rằng người thực hiện và người ký hồ sơ BHXH bắt buộc phải trùng khớp, đúng phạm vi chứng chỉ hành nghề; thay vào đó phân công người kia hỗ trợ các khâu chuẩn bị không xâm lấn (chuẩn bị dụng cụ, trấn an bệnh nhân, điều hướng).",
      5: "Giữ vững nguyên tắc tuân thủ pháp lý và quy định BHXH (tuyệt đối không ký thay/không vượt phạm vi hành nghề), đồng thời tổ chức phân vai hợp lý giúp tăng tốc quy trình an toàn; nếu phòng thường xuyên quá tải thủ thuật, báo sớm cho KHNV điều phối thêm điều dưỡng đủ chứng chỉ hỗ trợ.",
    },
  },
  {
    key: "pk-bhxh-medical-record-sync",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Sau khi hoàn tất một thủ thuật tại {position}, bạn rà soát lại thấy thời gian kết thúc thủ thuật ghi trên phiếu giấy và mốc giờ đẩy dữ liệu XML trên phần mềm HIS bị lệch nhau, có nguy cơ bị hệ thống giám định BHXH tự động gắn cờ trùng giờ với dịch vụ kế tiếp của bệnh nhân.",
    prompt: "Bạn sẽ trao đổi với Bác sĩ / Điều phối KHNV và hoàn thiện hồ sơ như thế nào?",
    sourceRef: "Quyết định 130/QĐ-BYT – Chuẩn dữ liệu XML & Kiểm tra chéo thời gian BHXH",
    levels: {
      1: "Bỏ qua vì thủ thuật đã làm xong an toàn cho bệnh nhân, lệch vài phút chắc không sao.",
      2: "Tự sửa tay lại con số giờ trên phiếu giấy cho đẹp mà không đối chiếu lại dữ liệu trên phần mềm HIS.",
      3: "Kiểm tra lại đúng mốc giờ thực hiện thực tế, trao đổi với bác sĩ/người thực hiện để thống nhất cập nhật đồng bộ chính xác giữa phiếu thủ thuật và phần mềm HIS trước khi kết thúc lượt khám.",
      4: "Báo cáo ngắn gọn với bác sĩ về điểm lệch giờ có nguy cơ bị cổng BHXH cảnh báo theo QĐ 130, phối hợp chỉnh khớp trung thực theo đúng trình tự thời gian thực hiện thực tế và kiểm tra lại chữ ký điện tử đầy đủ.",
      5: "Hoàn tất đồng bộ trung thực hồ sơ giấy – điện tử đúng chuẩn BHXH ngay trong ca làm việc, đồng thời ghi nhận nguyên nhân gây lệch giờ (ví dụ bấm kết thúc trên HIS trễ) để trao đổi nhanh với nhóm phòng thủ thuật và KHNV nhằm phòng ngừa xuất toán hệ thống.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG KIÊM NHIỀU VỊ TRÍ TRONG CÙNG 1 BUỔI ====================
  {
    key: "multi-pos-priority-juggling",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv", "tiep_nhan", "sinh_hieu", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Trong cùng 1 buổi sáng bạn được phân công kiêm 2 vị trí ({position} và {adjacent}). Cả hai nơi đột ngột cùng cần xử lý một lúc: một bên có bệnh nhân lớn tuổi đang mệt cần ưu tiên kiểm tra sớm, bên kia có 3 khách đang chờ làm thủ tục thường quy.",
    prompt: "Khi kiêm nhiều vị trí trong cùng 1 buổi như vậy, bạn sẽ phân bổ ưu tiên và giữ nhịp ra sao?",
    sourceRef: "Quản trị ưu tiên lâm sàng & Vận hành kiêm nhiệm nhiều vị trí trong 1 ca trực",
    levels: {
      1: "Cố gắng chạy qua chạy lại thật nhanh làm dở dang mỗi bên một chút để hai bên đều thấy mình có mặt.",
      2: "Làm xong hết 3 khách thường quy ở vị trí mình đang đứng trước rồi mới sang xử lý bệnh nhân lớn tuổi ở vị trí còn lại.",
      3: "Báo ngắn 1 câu trấn an nhóm khách thường quy chờ 2 phút, ưu tiên xử lý ổn định ca bệnh nhân lớn tuổi đang mệt trước rồi quay lại giải quyết gọn luồng thường quy.",
      4: "Đánh giá nhanh mức độ ưu tiên an toàn người bệnh (ưu tiên ca lớn tuổi đang mệt), thông báo rõ mốc chờ 2–3 phút cho bác sĩ/khách ở vị trí thứ 2 để mọi người yên tâm, hoàn tất dứt điểm từng bước tránh nhầm hồ sơ giữa 2 vị trí.",
      5: "Phân loại ưu tiên tức thì theo an toàn lâm sàng, giao tiếp minh bạch giữ nhịp cả 2 vị trí và giữ kỷ luật 'xong gọn từng người – đối chiếu định danh 2 yếu tố' dù đang kiêm nhiệm; đồng thời chủ động trao đổi trước với bác sĩ hai phòng cách báo tín hiệu khi cần gấp.",
    },
  },
  {
    key: "multi-pos-bhxh-time-overlap",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan", "ksk", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Trong ca làm việc phải kiêm cùng lúc 2 vị trí ({position} và {adjacent}), bạn thực hiện liên tiếp các thao tác chuyên môn/kỹ thuật có ghi nhận lên hệ thống HIS cho nhiều bệnh nhân ở cả hai nơi.",
    prompt: "Bạn sẽ kiểm soát việc ghi nhận thời gian và tuân thủ quy định BHXH như thế nào khi kiêm nhiều vị trí?",
    sourceRef: "Quyết định 130/QĐ-BYT – Chống trùng khung giờ thực hiện của cùng 1 điều dưỡng khi kiêm vị trí",
    levels: {
      1: "Tập trung làm xong hết cho bệnh nhân hai bên, đến gần cuối buổi mới mở máy bấm xác nhận hoàn tất hàng loạt.",
      2: "Nhập kết quả ngay khi nhớ ra nhưng không để ý mốc giờ thực hiện giữa 2 phòng có đang bị chồng lên nhau trên HIS hay không.",
      3: "Ghi nhận trung thực đúng thời điểm bắt đầu – kết thúc thực tế ngay sau mỗi ca tại từng vị trí để tránh trùng khung giờ kỹ thuật trên HIS.",
      4: "Tách bạch rõ trình tự thực hiện và mốc giờ thực tế giữa hai vị trí kiêm nhiệm, đối chiếu chắc chắn tài khoản đăng nhập HIS đúng tên mình tại mỗi máy để dữ liệu XML gửi BHXH hoàn toàn hợp lệ.",
      5: "Duy trì kỷ luật đăng nhập/đăng xuất đúng tài khoản và ghi nhận thời gian thực chuẩn QĐ 130/QĐ-BYT khi luân chuyển giữa 2 phòng; nếu thấy lịch kiêm nhiệm gây xung đột mốc giờ kỹ thuật thường xuyên, chủ động góp ý với KHNV để điều chỉnh cặp vị trí kiêm nhiệm phù hợp hơn.",
    },
  },
  {
    key: "multi-pos-overload-escalation",
    domainCode: "C2",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan", "sinh_hieu", "dieu_duong_tong_quat", "san_phu"],
    scenario:
      "Bạn đang kiêm 2 vị trí trong cùng 1 buổi sáng ({position} và {adjacent}), nhưng đến 09:30 cả hai khu vực đồng loạt tăng đột biến lượng khách khiến bạn bắt đầu thấy quá tải và có nguy cơ bỏ sót bước an toàn.",
    prompt: "Bạn sẽ phối hợp với đồng nghiệp và điều phối KHNV như thế nào trong tình huống quá tải kiêm nhiệm này?",
    sourceRef: "An toàn người bệnh khi kiêm nhiệm & Hỗ trợ chéo TeamSTEPPS",
    levels: {
      1: "Im lặng cố gắng tự xoay xở một mình cho xong buổi sáng vì ngại làm phiền đồng nghiệp và cấp trên.",
      2: "Bực bội phàn nàn với đồng nghiệp xung quanh rằng bị xếp kiêm nhiều vị trí quá mệt.",
      3: "Chủ động báo sớm cho điều phối KHNV hoặc đồng nghiệp khu vực đang vãn biết cả 2 vị trí kiêm nhiệm đều đang đông để xin hỗ trợ tạm thời 1 vị trí.",
      4: "Đánh giá nhanh ngưỡng an toàn, giữ vững quy trình định danh/an toàn không làm ẩu, đồng thời báo súc tích cho KHNV và bác sĩ 2 phòng biết tình trạng dồn khách kèm đề xuất cụ thể cần hỗ trợ vị trí nào trước.",
      5: "Chủ động kích hoạt hỗ trợ chéo sớm trước khi xảy ra sai sót an toàn người bệnh, bàn giao ngắn gọn rõ ràng cho người sang phụ 1 vị trí trong 20–30 phút cao điểm; sau buổi trực phản hồi dữ liệu khung giờ dồn tải cho KHNV để tối ưu phương án kiêm nhiệm các tuần sau.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT CHO VỊ TRÍ CẤP CỨU ====================
  {
    key: "cc-c3-alert-rapid-backup",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu"],
    scenario:
      "Tại {position}, một người bệnh bất ngờ diễn tiến nặng (đau ngực dữ dội, vã mồ hôi, tụt huyết áp) trong khi bạn đang một mình trực phòng cấp cứu và các bác sĩ/điều dưỡng lân cận đang tập trung khám bệnh.",
    prompt: "Bạn sẽ kích hoạt quy tắc báo động và gọi hỗ trợ bác sĩ cùng điều dưỡng khu vực lân cận như thế nào?",
    sourceRef: "Quy trình báo động đỏ nội viện (Code Blue / Rapid Response) & Giao tiếp khẩn SBAR",
    levels: {
      1: "Tự mình xử lý từng bước một trong im lặng cho đến khi xong việc mới đi gọi bác sĩ sang xem.",
      2: "Rời khỏi người bệnh để chạy đi tìm từng phòng xem bác sĩ nào rảnh.",
      3: "Ở lại bên người bệnh, hô gọi lớn hoặc bấm chuông báo động để bác sĩ và điều dưỡng gần nhất chạy sang hỗ trợ ngay.",
      4: "Không rời người bệnh, lập tức kích hoạt báo động khẩn theo đúng quy ước (chuông/nội bộ/hô gọi rõ vị trí + tình trạng), đồng thời ổn định tư thế an toàn, gắn monitor/oxy và phân công nhanh cho điều dưỡng vừa chạy tới.",
      5: "Kích hoạt báo động khẩn chuẩn xác trong 10 giây đầu (không rời bệnh nhân), báo cáo SBAR tức thì cho bác sĩ trực khi vừa có mặt, phối hợp phân vai rõ ràng với điều dưỡng khu vực lân cận (Đo sinh hiệu/Đo ECG/lấy đường truyền/ghi mốc giờ) và chuẩn bị sẵn phương án chuyển viện an toàn.",
    },
  },
  {
    key: "cc-readiness-cart-drugs",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu"],
    scenario:
      "Đầu ca sáng tại phòng {position}, hôm trước đã có 1 ca cấp cứu hạ đường huyết và theo dõi khó thở. Khi nhận bàn giao đầu ca trong lúc phòng khám bắt đầu đón khách, bạn chuẩn bị kiểm tra xe cấp cứu, thuốc và thiết bị.",
    prompt: "Bạn sẽ thực hiện kiểm tra độ sẵn sàng vật tư, thuốc và thiết bị cấp cứu theo mức độ nào?",
    sourceRef: "Quy chuẩn kiểm tra xe cấp cứu, hộp chống sốc (TT 51/2017) & An toàn trang thiết bị hồi sức",
    levels: {
      1: "Nhìn lướt bên ngoài thấy xe cấp cứu còn nguyên vị trí nên bắt đầu ngồi chờ có ca bệnh mới mở kiểm tra.",
      2: "Chỉ hỏi miệng đồng nghiệp ca trước xem hôm qua có dùng hết thuốc gì không rồi ký sổ bàn giao.",
      3: "Mở kiểm tra nhanh danh mục thuốc chính trong hộp chống sốc, kiểm tra bình oxy còn khí và máy đo huyết áp/SpO2 hoạt động bình thường.",
      4: "Kiểm tra đầy đủ theo bảng kiểm đầu ca: cơ số & hạn dùng thuốc cấp cứu (Adrenaline, Glucose ưu trương, dịch truyền...), niêm phong hộp chống sốc, áp suất bình oxy, pin/dây điện cực máy monitor/ECG, bóng Ambu và bổ sung ngay các vật tư đã dùng hôm qua.",
      5: "Hoàn tất kiểm tra 100% bảng kiểm sẵn sàng (thuốc, vật tư, oxy, monitor, máy hút, phác đồ treo tường), gắn cảnh báo sớm thuốc cận hạn trong 30 ngày tới để dự trù bổ sung trước khi hết, bảo đảm phòng cấp cứu ở trạng thái 'kích hoạt trong 10 giây' suốt ca trực.",
    },
  },
  {
    key: "cc-mental-readiness-protocol",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu"],
    scenario:
      "Một người bệnh đột ngột ngã quỵ, lơ mơ, thở ngáp ngay gần khu vực chờ và được đưa gấp vào phòng {position}. Người nhà đi cùng rất hoảng loạn, gào khóc lớn tiếng đòi xử lý ngay trong khi bác sĩ đang từ buồng khám chạy sang.",
    prompt: "Bạn sẽ giữ tinh thần sẵn sàng và kích hoạt phác đồ cấp cứu ban đầu như thế nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT (thẩm quyền cấp cứu ban đầu) & Phác đồ hồi sức cơ bản BLS/CPR",
    levels: {
      1: "Bị cuốn theo sự hoảng loạn của người nhà, lúng túng đứng chờ bác sĩ chạy tới chỉ đạo từng bước.",
      2: "Gọi người nhà ra ngoài rồi loay hoay đi tìm máy đo huyết áp mà chưa kiểm tra ngay ý thức, nhịp thở và mạch cảnh.",
      3: "Giữ bình tĩnh, đặt bệnh nhân nằm phẳng an toàn, kiểm tra ngay đáp ứng – nhịp thở – mạch cảnh, hô gọi hỗ trợ kích hoạt đội cấp cứu và chuẩn bị sẵn oxy/xe cấp cứu.",
      4: "Giữ tinh thần thép bình tĩnh tuyệt đối, lập tức đánh giá ABC (đường thở – hô hấp – tuần hoàn), kích hoạt ép tim ngoài lồng ngực (CPR) hoặc hỗ trợ đường thở/oxy đúng phác đồ ngay không trì hoãn trong khi gọi bác sĩ và phân người trấn an mời người nhà ra khu vực an toàn.",
      5: "Làm chủ hoàn toàn hiện trường trong 15 giây đầu: kích hoạt phác đồ cấp cứu chuẩn xác theo đánh giá ABC, điều phối phân vai rõ ràng (người báo bác sĩ/gọi 115 khi cần, người gắn monitor/lấy đường truyền, người ghi mốc thời gian từng phút, người trấn an người nhà); sau ca tổ chức rà soát lại phác đồ và bổ sung tức thì cơ số thuốc/vật tư.",
    },
  },
  {
    key: "cc-protocol-drill-team",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["cap_cuu"],
    scenario:
      "Trong tuần có một điều dưỡng mới hoặc luân chuyển sang phụ khu vực {adjacent} gần phòng {position}. Bạn nhận thấy đồng nghiệp chưa nắm chắc vị trí đặt hộp chống sốc, bình oxy di động và các bước phối hợp khi có chuông báo cấp cứu.",
    prompt: "Bạn sẽ chuẩn bị tinh thần sẵn sàng và phối hợp phác đồ cùng đồng nghiệp như thế nào?",
    sourceRef: "Sẵn sàng phản ứng nhanh đội cấp cứu ngoại trú (Code Blue / Rapid Response Readiness)",
    levels: {
      1: "Đợi khi nào có tình huống cấp cứu thật xảy ra thì vừa làm vừa chỉ đồng nghiệp hỗ trợ.",
      2: "Nhắc chung chung rằng hộp chống sốc để trên tủ cạnh cửa, có gì cần thì chạy sang lấy.",
      3: "Dành 3 phút đầu ca chỉ rõ vị trí hộp chống sốc, xe cấp cứu, bình oxy và quy ước cách gọi hỗ trợ nhanh khi có ca khẩn.",
      4: "Hướng dẫn nhanh đồng nghiệp cách nhận diện 3 tình huống hay gặp nhất (phản vệ, hạ đường huyết, ngất/tụt huyết áp), chỉ rõ vị trí phác đồ treo tường và thống nhất phân vai sơ bộ nếu có báo động.",
      5: "Tạo thói quen kiểm tra nhanh '2 phút sẵn sàng cấp cứu' cùng đồng nghiệp lân cận mỗi khi có nhân sự mới luân chuyển, giúp cả khu vực thống nhất phản xạ phối hợp không bị động và đề xuất KHNV lồng ghép diễn tập tình huống ngắn định kỳ cho toàn phòng khám.",
    },
  },

  // ==================== TÌNH HUỐNG HỖ TRỢ NHAU GIỮA CÁC PHÒNG KHI QUÁ TẢI ====================
  {
    key: "cross-room-overload-mutual-aid",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    scenario:
      "Khoảng 10:00 sáng, một phòng khám kế bên cùng khu vực ({adjacent}) đột ngột quá tải với hơn 10 bệnh nhân chờ dồn cùng lúc và điều dưỡng phòng đó đang rất căng thẳng, trong khi phòng {position} bạn đang phụ trách vừa tạm lắng khoảng 15–20 phút.",
    prompt: "Bạn sẽ thể hiện tinh thần hỗ trợ giữa các phòng khi một phòng đang quá tải như thế nào?",
    sourceRef: "Văn hóa hỗ trợ liên phòng (Mutual Support – TeamSTEPPS) & An toàn người bệnh khi quá tải",
    levels: {
      1: "Ngồi nghỉ tại phòng mình cho đúng vị trí phân công vì sợ sang phụ phòng khác sẽ phát sinh thêm việc không thuộc trách nhiệm.",
      2: "Nhìn thấy phòng bên rất đông nhưng chỉ nhắn hỏi xã giao xem có mệt không rồi thôi.",
      3: "Xin phép nhanh bác sĩ phòng mình để sang phụ phòng bên các khâu hỗ trợ thiết thực (gọi bệnh, ổn định hàng chờ, chuẩn bị hồ sơ/dụng cụ không xâm lấn) trong 10–15 phút, vẫn giữ liên lạc khi phòng mình có khách mới.",
      4: "Chủ động sang tiếp ứng đúng việc giúp giảm nghẽn ngay cho đồng nghiệp (phân luồng người chờ, trấn an khách đang sốt ruột, hỗ trợ chuẩn bị hồ sơ/dụng cụ đúng phạm vi quy định BHXH), tránh để đồng nghiệp thao tác vội dễ sai sót.",
      5: "Phối hợp tiếp ứng mượt mà giữa hai phòng (vừa giữ an toàn định danh & không ký thay/trùng giờ BHXH, vừa giúp phòng bên giải phóng áp lực nhanh); sau giờ cao điểm cùng trao đổi với KHNV để cân đối phân bổ luồng hoặc nhân sự hỗ trợ định kỳ cho khung giờ hay ùn ứ này.",
    },
  },

  // ==================== BỘ TÌNH HUỐNG PHÁT HIỆN & XỬ LÝ SỰ CỐ Y KHOA (TT 43/2018/TT-BYT) ====================
  {
    key: "incident-patient-safety-response",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan"],
    scenario:
      "Trong ca trực tại {position}, bạn vừa phát hiện một sự cố liên quan đến người bệnh/chuyên môn (ví dụ: thực hiện nhầm bước kỹ thuật/phiếu chỉ định hoặc bệnh nhân bị trượt ngã nhẹ tại khu vực phòng khám) nhưng hiện tại người bệnh vẫn tỉnh táo.",
    prompt: "Khi phát hiện sự cố liên quan đến người bệnh và chuyên môn, bạn sẽ xử lý theo trình tự nào?",
    sourceRef: "Thông tư 43/2018/TT-BYT – Hướng dẫn phòng ngừa & báo cáo sự cố y khoa",
    levels: {
      1: "Thấy người bệnh vẫn tỉnh táo chưa có biểu hiện nặng nên tự xử lý lặng lẽ, không báo ai vì sợ bị phê bình.",
      2: "Hỏi thăm người bệnh thấy họ nói ổn rồi tiếp tục làm việc, chỉ kể riêng với một đồng nghiệp thân thiết.",
      3: "Lập tức ưu tiên kiểm tra an toàn cho người bệnh, báo ngay cho bác sĩ phụ trách đánh giá lâm sàng và báo cho quản lý trực tiếp nắm tình hình.",
      4: "Đặt an toàn người bệnh lên hàng đầu (đánh giá tình trạng, gọi bác sĩ thăm khám và xử trí ngay), giữ nguyên hiện trường/hồ sơ trung thực, thông báo kịp thời cấp quản lý và lập báo cáo sự cố y khoa theo đúng quy định Thông tư 43/2018/TT-BYT.",
      5: "Thực hiện chuẩn quy trình 4 bước: (1) Bảo đảm an toàn & chăm sóc lâm sàng tức thì cho người bệnh; (2) Báo ngay bác sĩ và quản lý trực tiếp; (3) Ghi chép trung thực & gửi báo cáo sự cố theo TT 43/2018/TT-BYT; (4) Chủ động tham gia phân tích nguyên nhân gốc rễ (RCA) theo văn hóa không đổ lỗi để vá lỗ hổng quy trình cho toàn phòng khám.",
    },
  },
  {
    key: "incident-near-miss-reporting",
    domainCode: "C3",
    defaultScope: "support",
    excludeGroups: ["khnv", "tiep_nhan"],
    scenario:
      "Trước khi tiến hành bước chuyên môn tại {position}, bạn kịp thời phát hiện ra một sai sót nguy hiểm suýt xảy ra (Near-Miss: ví dụ nhầm tên bệnh nhân trùng họ trên phiếu chỉ định hoặc nhầm loại thuốc/vật tư chuẩn bị sẵn) và đã chặn đứng trước khi tác động đến người bệnh.",
    prompt: "Sau khi đã chặn kịp sự cố suýt xảy ra này, bạn sẽ làm gì tiếp theo?",
    sourceRef: "Thông tư 43/2018/TT-BYT – Báo cáo sự cố tự nguyện (Near-Miss) & Văn hóa an toàn người bệnh",
    levels: {
      1: "Thở phào nhẹ nhõm vì chưa gây hậu quả cho bệnh nhân nên chỉnh lại cho đúng rồi bỏ qua không nhắc tới nữa.",
      2: "Chỉ nhắc miệng qua loa với người chuẩn bị trước đó rồi tiếp tục công việc.",
      3: "Chỉnh lại đúng chuẩn an toàn cho người bệnh hiện tại, trao đổi thẳng thắn mang tính xây dựng với đồng nghiệp liên quan để cả hai cùng rút kinh nghiệm.",
      4: "Hoàn tất an toàn cho bệnh nhân, trao đổi xây dựng không đổ lỗi với đồng nghiệp và ghi nhận vào kênh báo cáo sự cố tự nguyện (Near-Miss) gửi KHNV/Quản lý Chất lượng để cảnh báo chung.",
      5: "Chặn sai sót kịp thời và ghi nhận báo cáo tự nguyện Near-Miss theo TT 43/2018/TT-BYT kèm phân tích điểm dễ nhầm lẫn (ví dụ hai phiếu giống nhau đặt sát bàn), đề xuất giải pháp rào chắn đơn giản giúp toàn đội ngũ không lặp lại nguy cơ tương tự.",
    },
  },

  // ==================== BỔ SUNG TRỌNG TÂM 3 THÁNG: THAN PHIỀN GIAO TIẾP, THỦ THUẬT CHUYÊN KHOA & ĐÀO TẠO CHÉO ====================
  {
    key: "tn-complaint-tone-deescalation",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    scenario:
      "Một khách hàng tỏ ra không hài lòng và phản ánh trực tiếp tại bàn {position} rằng trước đó khi gọi điện hỏi lịch hẹn hoặc lúc đăng ký ban đầu, họ cảm thấy cách trả lời quá cộc lốc, thiếu giải thích rõ ràng khiến họ phải đi lại nhiều lần.",
    prompt: "Bạn sẽ xử lý lời than phiền về giao tiếp này như thế nào?",
    sourceRef: "Thông tư 07/2014/TT-BYT & Kỹ thuật hạ nhiệt phàn nàn LAST (Listen – Apologize – Solve – Thank)",
    levels: {
      1: "Giải thích ngay rằng do phòng khám quá đông và nhiều cuộc gọi nên không thể nói dài dòng được.",
      2: "Nói gọn một câu 'Dạ em xin lỗi' rồi tiếp tục hỏi giấy tờ để làm thủ tục cho xong.",
      3: "Lắng nghe hết phản ánh không ngắt lời, chân thành xin lỗi vì trải nghiệm chưa tốt và giải thích rõ ràng từng bước tiếp theo để khách không phải đi lại thêm.",
      4: "Áp dụng chuẩn LAST: giữ ánh mắt thân thiện, lắng nghe trọn vẹn, xin lỗi chân thành thay mặt đơn vị, trực tiếp hỗ trợ hoàn tất nhanh thủ tục đúng hướng và cảm ơn khách đã góp ý thẳng thắn.",
      5: "Chuyển hóa trọn vẹn sự không hài lòng của khách thành cảm giác được tôn trọng bằng quy trình LAST và theo dõi sát bước chuyển sang khu vực kế tiếp; cuối ca chia sẻ lại tình huống ẩn danh cùng nhóm Tiếp nhận để thống nhất câu chào/cách giải thích ấm áp hơn.",
    },
  },
  {
    key: "pk-specialty-procedure-care",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    scenario:
      "Tại phòng khám chuyên khoa có thực hiện thủ thuật ({position} – như TMH, RHM, Ngoại thay băng, Phụ khoa hoặc Da liễu), một bệnh nhân vừa lo lắng trước thủ thuật vừa mang thẻ BHYT nhưng chưa rõ thủ thuật hôm nay thực hiện mất bao lâu và cần lưu ý gì sau khi xong.",
    prompt: "Bạn sẽ chuẩn bị chuyên môn, giao tiếp và hồ sơ thủ thuật ra sao?",
    sourceRef: "Quy chuẩn thủ thuật ngoại trú vô khuẩn, tư vấn trước–sau thủ thuật & Tuân thủ BHXH",
    levels: {
      1: "Chuẩn bị dụng cụ sẵn trên khay rồi mời bệnh nhân vào làm ngay mà không cần giải thích thêm vì bác sĩ đã chỉ định.",
      2: "Dặn ngắn gọn bệnh nhân nằm/ngồi yên trong lúc làm thủ thuật để bác sĩ thao tác nhanh.",
      3: "Kiểm tra định danh 2 yếu tố, chuẩn bị dụng cụ vô khuẩn đầy đủ, giải thích ngắn gọn thời gian làm thủ thuật để bệnh nhân yên tâm và đối chiếu đúng chỉ định/vật tư trên HIS.",
      4: "Kết hợp chuẩn bị vô khuẩn chuẩn xác, trấn an tâm lý và bảo vệ sự riêng tư cho bệnh nhân suốt thủ thuật, kiểm tra khớp danh mục/giờ thực hiện BHXH trên HIS và dặn rõ chăm sóc tại nhà sau thủ thuật.",
      5: "Vận hành trọn vẹn chuỗi an toàn thủ thuật chuyên khoa (vô khuẩn + trấn an riêng tư + đối chiếu 100% quy định BHXH/vật tư + dặn dò Teach-Back dấu hiệu cần tái khám sớm), tạo trải nghiệm nhẹ nhàng giúp bệnh nhân tin tưởng phòng khám.",
    },
  },
  {
    key: "cross-training-readiness-leave",
    domainCode: "P2",
    defaultScope: "adjacent",
    excludeGroups: ["khnv"],
    scenario:
      "Sắp tới có đồng nghiệp nghỉ phép hoặc đi học dài ngày, bạn được lên kế hoạch đào tạo chéo để có thể kiêm nhiệm hoặc thay thế linh hoạt tại khu vực {adjacent} khi phát sinh nghỉ đột xuất.",
    prompt: "Bạn sẽ chủ động chuẩn bị cho đợt đào tạo chéo và sẵn sàng thay thế này như thế nào?",
    sourceRef: "Chiến lược Đào tạo chéo & Dự phòng nhân lực linh hoạt phòng khám ngoại trú (NurseFlow)",
    levels: {
      1: "Đợi đến đúng ngày bị phân công sang thay thế rồi mới hỏi đồng nghiệp xung quanh xem cần làm gì.",
      2: "Sang đứng quan sát qua loa một vài phút khi rảnh nhưng không ghi chú lại các bước quan trọng.",
      3: "Chủ động sang làm quen quy trình chính, vị trí dụng cụ/phần mềm và hỏi rõ 3–5 lưu ý dễ nhầm nhất tại vị trí lân cận đó.",
      4: "Tự lập sổ tay/ghi chú ngắn các bước cốt lõi, quy định BHXH và dấu hiệu cảnh báo đỏ của vị trí lân cận, đồng thời xin thực hành vài ca có đồng nghiệp chính quan sát góp ý trước khi đứng độc lập.",
      5: "Chủ động hoàn thiện năng lực thay thế an toàn tại vị trí lân cận theo lộ trình đào tạo chéo, sẵn sàng bắt nhịp ngay khi có phép đột xuất mà không làm gián đoạn chất lượng phục vụ; đồng thời chia sẻ bộ ghi chú nhanh cho các đồng nghiệp khác cùng học chéo.",
    },
  },

  // ==================== TIÊU CHÍ CHẤT LƯỢNG PHÒNG KHÁM ĐA KHOA SYT 2.0 (CV 3120/SYT-NVY) & BYT ====================
  {
    key: "syt-p3-medical-waste-tt20",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "noi_soi_tmh", "cap_cuu"],
    scenario:
      "Giữa buổi sáng đông khách tại {position}, bạn nhận thấy hộp đựng vật sắc nhọn đã gần đầy vượt vạch 3/4 và có vài miếng gạc dính dịch tiết bị bỏ nhầm sang thùng rác sinh hoạt màu xanh đặt cạnh bàn.",
    prompt: "Bạn sẽ ưu tiên xử lý tình huống quản lý chất thải y tế này theo hướng nào?",
    sourceRef: "Thông tư 20/2021/TT-BYT & Bộ tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM v2.0 (CV 3120/SYT-NVY)",
    levels: {
      1: "Tạm nén nhẹ nắp hộp sắc nhọn để dùng nốt đến cuối buổi sáng rồi giao hộ lý gom một lượt nhằm không làm gián đoạn nhịp tiếp nhận người bệnh đang chờ.",
      2: "Tiếp tục thực hiện xong thêm vài ca đang chờ trước cửa, sau đó nhắc hộ lý thay hộp sắc nhọn mới và gom riêng túi rác xanh có lẫn bông gạc dính dịch tiết.",
      3: "Đóng khóa niêm phong hộp sắc nhọn ngay khi chạm vạch 3/4, thay hộp mới đúng chuẩn và dùng kẹp chuyển gạc dính dịch sang thùng màu vàng trước khi tiếp ca mới.",
      4: "Đóng niêm phong hộp sắc nhọn quá vạch 3/4, xử lý đúng phân loại túi vàng – xanh theo Thông tư 20/2021/TT-BYT và bố trí lại vị trí hai thùng tránh tiện tay bỏ nhầm.",
      5: "Đóng khóa hộp sắc nhọn, thay hộp dự phòng và phân loại chuẩn Thông tư 20/2021/TT-BYT ngay lập tức; sau ca trao đổi nhanh với nhóm và hộ lý về mốc thay hộp sớm vào giờ cao điểm.",
    },
  },
  {
    key: "syt-p3-needlestick-exposure-tt16",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat", "cap_cuu", "noi_soi_tmh"],
    scenario:
      "Trong lúc thu gom dụng cụ sau một thủ thuật nhỏ tại {position}, một đồng nghiệp vô tình bị đầu kim đã sử dụng quẹt nhẹ gây xây xước chảy ít máu ở đầu ngón tay và tỏ ra lúng túng vì ngoài cửa vẫn còn khách chờ.",
    prompt: "Bạn sẽ hướng dẫn và phối hợp xử trí tình huống phơi nhiễm nghề nghiệp này ra sao?",
    sourceRef: "Thông tư 16/2018/TT-BYT (Kiểm soát nhiễm khuẩn & Xử trí phơi nhiễm) & Tiêu chí SYT v2.0",
    levels: {
      1: "Khuyên đồng nghiệp nặn mạnh cho ra hết máu, sát khuẩn nhanh bằng cồn rồi dán băng cá nhân để tiếp tục hỗ trợ nốt các ca đang chờ cho kịp tiến độ buổi sáng.",
      2: "Đề nghị đồng nghiệp rửa tay nhanh bằng dung dịch sát khuẩn, đeo thêm găng tay sạch làm tiếp và cuối buổi mới báo cáo phòng KHNV ghi nhận sự cố nghề nghiệp.",
      3: "Đỡ thay vị trí ngay để đồng nghiệp rửa vết thương dưới vòi nước chảy với xà phòng (không nặn bóp), sát khuẩn và liên hệ phòng KHNV làm phiếu đánh giá nguy cơ phơi nhiễm.",
      4: "Tiếp quản ngay công việc tại phòng để đồng nghiệp sơ cứu chuẩn Thông tư 16/2018/TT-BYT, đối chiếu tình trạng người bệnh nguồn và báo KHNV kích hoạt quy trình đánh giá dự phòng PEP sớm.",
      5: "Hỗ trợ đồng nghiệp sơ cứu đúng phác đồ không nặn bóp và kết nối KHNV đánh giá nguy cơ phơi nhiễm theo khung giờ vàng; sau ca cùng rà lại thao tác không đậy nắp kim để phòng tái diễn.",
    },
  },
  {
    key: "syt-p1-sterile-pack-tt16",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "noi_soi_tmh", "sieu_am"],
    scenario:
      "Trước khi chuẩn bị một kỹ thuật tại {position}, bạn kiểm tra bộ dụng cụ vô khuẩn vừa nhận từ khu Thanh trùng và thấy một gói dụng cụ bị ẩm nhẹ ở góc bao gói dù tem chỉ thị màu tiệt khuẩn vẫn đã đổi màu.",
    prompt: "Bạn sẽ quyết định xử lý bộ dụng cụ này theo hướng nào?",
    sourceRef:
      "QĐ 4079/QĐ-BYT (28/12/2026) & Thông tư 16/2018/TT-BYT (Khử khuẩn – Tiệt khuẩn) & Bộ tiêu chí Phòng khám đa khoa SYT v2.0",
    levels: {
      1: "Kiểm tra thấy tem chỉ thị đã đổi màu và phần ẩm chỉ ở mép ngoài nên cân nhắc sử dụng ngay cho kịp lượt bệnh nhân đang nằm chờ chuẩn bị trên bàn.",
      2: "Dùng gạc vô khuẩn thấm khô góc bao gói bên ngoài, mở kiểm tra dụng cụ bên trong nếu thấy khô ráo thì sử dụng rồi ghi chú nhắc khu Thanh trùng lưu ý hơn.",
      3: "Xem gói dụng cụ ẩm là mất tính vô khuẩn, tạm để riêng không sử dụng, lấy ngay bộ dụng cụ dự phòng còn nguyên vẹn khô ráo và báo lại khu Thanh trùng kiểm tra.",
      4: "Loại ngay gói bị ẩm theo nguyên tắc vô khuẩn Thông tư 16/2018/TT-BYT, kiểm tra nhanh các gói cùng mẻ hấp xem có hiện tượng ẩm tương tự không và phản hồi rõ mã mẻ cho Thanh trùng.",
      5: "Cách ly gói mất nguyên vẹn, sử dụng bộ dự phòng đạt chuẩn và rà soát toàn bộ lô cùng mẻ hấp; đồng thời phối hợp Thanh trùng – KHNV kiểm tra khâu sấy/bảo quản tủ dụng cụ tránh lặp lỗi.",
    },
  },
  {
    key: "syt-p1-device-calibration-nd96",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg", "sieu_am", "cap_cuu", "khnv"],
    scenario:
      "Khi rà soát danh mục trang thiết bị định kỳ tại {position} theo tiêu chí kiểm tra chất lượng phòng khám, bạn phát hiện tem kiểm định/hiệu chuẩn của một thiết bị đo chuyên dụng sẽ hết hạn trong 5 ngày tới.",
    prompt: "Bạn sẽ chủ động phối hợp xử lý tình huống quản lý trang thiết bị này như thế nào?",
    sourceRef: "Nghị định 96/2023/NĐ-CP & Bộ tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM v2.0",
    levels: {
      1: "Ghi nhớ trong sổ theo dõi cá nhân vì thiết bị vẫn còn hạn sử dụng 5 ngày và đang chạy ổn định, chờ đến sát ngày hết hạn mới báo bộ phận vật tư.",
      2: "Nhắn tin chung lên nhóm phòng khám thông báo thiết bị sắp hết hạn kiểm định để bộ phận hành chính hoặc quản lý thiết bị tự sắp xếp lịch kiểm định lại.",
      3: "Báo ngay cho đầu mối quản lý thiết bị và phòng KHNV về mốc hết hạn tem kiểm định kèm tên, mã máy để kịp liên hệ đơn vị hiệu chuẩn trước ngày hết hạn.",
      4: "Lập danh sách rõ mã thiết bị, ngày hết hạn và kiểm tra luôn phương án máy dự phòng đạt chuẩn trong ngày gửi đi hiệu chuẩn nhằm bảo đảm khám chữa bệnh không gián đoạn.",
      5: "Chủ động báo sớm cho KHNV – Vật tư kèm rà soát đồng loạt hạn kiểm định của các thiết bị cùng khu vực, đề xuất nhắc lịch tự động trước 30 ngày để luôn đạt mức cao tiêu chí SYT v2.0.",
    },
  },
  {
    key: "syt-p3-self-assessment-v2",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    scenario:
      "Phòng khám chuẩn bị kỳ tự đánh giá định kỳ 6 tháng theo Bộ tiêu chí chất lượng phòng khám đa khoa Phiên bản 2.0 của Sở Y tế TP.HCM (23 tiêu chí / 297 tiểu mục) để nhập báo cáo lên hệ thống Bộ Y tế. Một số tiểu mục về bảng kiểm KSNK và hồ sơ CME đang có nguy cơ dừng ở mức 2.",
    prompt: "Với vai trò điều phối tại {position}, bạn sẽ tổ chức rà soát và nâng mức tiêu chí như thế nào?",
    sourceRef: "Công văn 3120/SYT-NVY (Bộ tiêu chí chất lượng Phòng khám đa khoa v2.0) & Hệ thống danhgiaphongkham.khambenh.gov.vn",
    levels: {
      1: "Tổng hợp số liệu hiện có từ các phòng để nhập đúng hạn lên cổng đánh giá của Bộ Y tế, còn các tiểu mục chưa đạt mức cao sẽ để sang kỳ đánh giá 6 tháng sau.",
      2: "Gửi toàn bộ bảng 297 tiểu mục cho từng khu vực tự chấm điểm rồi thu lại cộng điểm trung bình trình Ban Giám đốc duyệt nộp lên hệ thống đánh giá trực tuyến.",
      3: "Lọc riêng các tiểu mục đang ở mức 1–2 về KSNK và hồ sơ CME, họp nhanh với các đầu mối liên quan để bổ sung minh chứng thực tế trước hạn tự đánh giá.",
      4: "Phân công rõ từng nhóm tiêu chí trong 23 tiêu chí SYT v2.0 theo chức năng từng bộ phận, kiểm tra chéo minh chứng thực tế tại hiện trường và lập kế hoạch khắc phục có thời hạn cụ thể.",
      5: "Tổ chức tự đánh giá trung thực theo 23 tiêu chí SYT v2.0 gắn với kế hoạch cải tiến chất lượng liên tục (ưu tiên xóa sạch nguy cơ mức 1, nâng bền vững mức 3–4), chuẩn hóa bộ hồ sơ minh chứng sẵn sàng đón đoàn kiểm tra Sở Y tế mọi lúc.",
    },
  },
  {
    key: "syt-c1-price-process-transparency",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "ksk"],
    scenario:
      "Tại khu vực {position}, một khách hàng lần đầu đến khám tỏ ra băn khoăn và hỏi lớn tiếng vì chưa hiểu rõ bảng giá dịch vụ kỹ thuật công khai có khác gì giữa khám BHYT và khám dịch vụ, cũng như quy trình đóng tiền – thực hiện cận lâm sàng.",
    prompt: "Bạn sẽ giải thích và hướng dẫn khách hàng theo chuẩn công khai minh bạch của SYT/BYT như thế nào?",
    sourceRef: "Bộ tiêu chí Phòng khám đa khoa SYT v2.0 (Công khai giá & quy trình) & Thông tư 07/2014/TT-BYT",
    levels: {
      1: "Chỉ tay về phía bảng niêm yết giá treo trên tường và mời khách tự đọc kỹ các mục phí BHYT và dịch vụ rồi quay lại đăng ký khi đã chọn xong.",
      2: "Nói ngắn gọn rằng khám BHYT sẽ rẻ hơn còn khám dịch vụ thì nhanh hơn, sau đó đề nghị khách quyết định nhanh để giải quyết tiếp các lượt khách phía sau.",
      3: "Giữ thái độ niềm nở, giải thích rõ ràng sự khác nhau về quyền lợi thanh toán giữa BHYT và dịch vụ, đồng thời chỉ dẫn cụ thể từng bước đóng tiền và đi làm cận lâm sàng.",
      4: "Lắng nghe trọn vẹn băn khoăn của khách, đối chiếu trực tiếp mục giá công khai theo nhu cầu khám cụ thể để khách chủ động lựa chọn minh bạch và hướng dẫn rõ sơ đồ di chuyển.",
      5: "Tư vấn minh bạch, dễ hiểu cả quyền lợi BHYT lẫn mức giá dịch vụ niêm yết giúp khách an tâm lựa chọn ngay tại quầy; sau ca góp ý bổ sung tờ tóm tắt quy trình khám ngắn gọn dễ nhìn tại sảnh chờ.",
    },
  },
  // ==================== BỘ TÌNH HUỐNG CHUYÊN BIỆT: SIÊU ÂM, ECG, NỘI SOI TMH ====================
  {
    key: "sa-p1-machine-breakdown",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    scenario:
      "Trong lúc đang tiến hành siêu âm cho một bệnh nhân tại {position}, máy siêu âm đột ngột báo lỗi treo màn hình/đầu dò buộc phải ngưng kỹ thuật giữa chừng để kỹ thuật viên kiểm tra hoặc chuyển người bệnh sang phòng siêu âm khác thực hiện tiếp.",
    prompt: "Bạn sẽ xử lý tình huống sự cố máy siêu âm đột xuất này như thế nào?",
    sourceRef: "Quản trị sự cố trang thiết bị cận lâm sàng & Trải nghiệm người bệnh tại Phòng Siêu âm",
    levels: {
      1: "Để bệnh nhân nằm chờ trên giường với gel còn trên bụng trong khi tự loay hoay khởi động lại máy nhiều lần không giải thích.",
      2: "Nói ngắn gọn máy bị hỏng rồi bảo bệnh nhân tự ra ngoài ghế chờ khi nào sửa xong sẽ gọi lại.",
      3: "Xin lỗi bệnh nhân, lau sạch gel và hỗ trợ chỉnh lại trang phục kín đáo, báo kỹ thuật kiểm tra máy và liên hệ phòng siêu âm khác tiếp nhận tiếp.",
      4: "Giữ bình tĩnh trấn an bệnh nhân, bảo vệ sự riêng tư tuyệt đối (lau gel, chỉnh trang phục, che rèm), chủ động liên hệ phòng siêu âm còn lại ưu tiên tiếp nhận ngay ca đang dở và báo nhanh cho KHNV/kỹ thuật để điều tiết các ca chờ phía sau.",
      5: "Xử lý êm ái sự cố kỹ thuật mà vẫn giữ trọn niềm tin và sự thoải mái của người bệnh: chuyển giao liền mạch sang phòng siêu âm dự phòng không để bệnh nhân phải chờ lại từ đầu, đồng thời thông báo chủ động cho khu chờ và phối hợp KHNV/kỹ thuật đánh giá khắc phục triệt để.",
    },
  },
  {
    key: "sa-c3-doctor-scope-mismatch",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    scenario:
      "Tại {position}, bạn tiếp nhận một phiếu chỉ định siêu âm chuyên sâu từ bác sĩ phòng khám gửi sang, nhưng bạn đã được KHNV thông báo trước rằng bác sĩ siêu âm trực hôm nay không thực hiện kỹ thuật chuyên sâu này.",
    prompt: "Bạn sẽ giao tiếp với người bệnh và phối hợp với bác sĩ phòng khám / KHNV như thế nào?",
    sourceRef: "Phạm vi năng lực chuyên môn Cận lâm sàng & Giao tiếp SBAR liên phòng",
    levels: {
      1: "Nói thẳng trước mặt bệnh nhân là bác sĩ siêu âm hôm nay không biết làm kỹ thuật này rồi trả phiếu lại cho bệnh nhân tự quay về phòng khám.",
      2: "Để bệnh nhân ngồi chờ đến lượt vào phòng rồi mới nhờ bác sĩ siêu âm tự giải thích và từ chối.",
      3: "Phát hiện ngay khi nhận phiếu, mời bệnh nhân ngồi chờ trong giây lát rồi gọi điện trao đổi kín với bác sĩ phòng khám và KHNV để tìm hướng điều phối phù hợp.",
      4: "Rà phiếu sớm tránh để bệnh nhân chờ uổng công, trao đổi lịch sự theo chuẩn SBAR với bác sĩ phòng khám và KHNV (xác nhận khả năng chuyển sang phòng siêu âm khác đủ năng lực hoặc hẹn lịch bác sĩ chuyên sâu phù hợp), sau đó giải thích khéo léo giữ uy tín cho cả hai bác sĩ.",
      5: "Chủ động đối chiếu danh mục kỹ thuật bác sĩ siêu âm thực hiện được ngay từ đầu ca với KHNV và các phòng khám; xử lý tình huống phát sinh tinh tế giúp người bệnh được điều hướng nhanh nhất, đồng thời nhắc cập nhật thông báo ngắn lên nhóm điều phối để tránh chỉ định lệch tiếp trong buổi.",
    },
  },
  {
    key: "sa-p2-bhyt-doctor-eligibility",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    scenario:
      "Hôm nay bác sĩ siêu âm trực tại {position} không thực hiện các ca thuộc diện BHYT theo danh sách đăng ký BHXH, nhưng vừa có một bệnh nhân khám BHYT cầm phiếu chỉ định siêu âm đến nộp tại cửa phòng.",
    prompt: "Bạn sẽ rà soát và phối hợp xử lý ca BHYT này như thế nào để bảo đảm quyền lợi người bệnh và tránh xuất toán BHYT?",
    sourceRef: "Quy định đăng ký nhân lực thực hiện kỹ thuật BHYT (QĐ 130/QĐ-BYT) & Phối hợp Phòng Siêu âm – KHNV",
    levels: {
      1: "Vẫn cho bệnh nhân vào siêu âm bình thường rồi để cuối buổi phòng KHNV tự xử lý hồ sơ BHYT.",
      2: "Từ chối làm ngay và bảo bệnh nhân tự quay lại bàn Tiếp nhận hoặc Thu ngân hỏi cách giải quyết.",
      3: "Kiểm tra ngay đối tượng BHYT trên phiếu trước khi gọi vào phòng, giải thích nhẹ nhàng cho bệnh nhân và gọi hỏi KHNV/Tiếp nhận phương án chuyển sang phòng siêu âm có bác sĩ BHYT.",
      4: "Phát hiện sớm ngay khâu tiếp nhận phiếu (tuyệt đối không để thực hiện sai quy định gây xuất toán BHYT), chủ động liên hệ phòng siêu âm khác có bác sĩ đủ điều kiện BHYT hoặc phối hợp bác sĩ phòng khám/KHNV để hướng dẫn người bệnh rõ ràng, không phải đi lại nhiều lần.",
      5: "Chủ động xác nhận trạng thái thực hiện BHYT của bác sĩ siêu âm ngay đầu ca với KHNV, Tiếp nhận và các phòng khám để phân luồng đúng từ đầu; khi có ca phát sinh thì điều phối êm ái, bảo toàn 100% quyền lợi BHYT cho người bệnh và tính hợp lệ pháp lý của phòng khám.",
    },
  },
  {
    key: "sa-privacy-prep-no-read",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    scenario:
      "Tại phòng {position}, một bệnh nhân nữ đến siêu âm bụng tổng quát và tuyến giáp tỏ ra lo lắng, liên tục hỏi nhỏ bạn 'Cô ơi trên màn hình thấy có khối u gì nguy hiểm không?' trong khi bác sĩ đang tập trung khảo sát và bên ngoài còn nhiều khách chờ.",
    prompt: "Bạn sẽ ứng xử, giữ riêng tư và đồng bộ hỗ trợ bác sĩ siêu âm như thế nào?",
    sourceRef:
      "Quy chuẩn điều dưỡng phòng Siêu âm (Tiền chuẩn bị, Riêng tư, KSNK đầu dò theo QĐ 4079/QĐ-BYT & TT 16/2018/TT-BYT & Giới hạn tư vấn kết quả)",
    levels: {
      1: "Nhìn màn hình và nói phỏng đoán cho bệnh nhân đỡ lo rằng 'nhìn qua chắc không sao đâu chị'.",
      2: "Im lặng không trả lời để tập trung gõ máy cho nhanh rồi mời bệnh nhân ra ngoài đợi.",
      3: "Kéo rèm kín đáo, nhẹ nhàng trấn an bệnh nhân yên tâm chờ bác sĩ khảo sát xong sẽ kết luận chính xác, đồng thời nhập liệu đúng từng chỉ số bác sĩ đọc.",
      4: "Bảo vệ sự riêng tư chu đáo, giao tiếp ấm áp đúng phạm vi (khẳng định bác sĩ sẽ giải thích trực tiếp kết quả), đối chiếu chính xác định danh 2 yếu tố + kích thước/trái-phải trước khi in và vệ sinh đầu dò đúng dung dịch quy định sau ca.",
      5: "Kết hợp trọn vẹn sự tinh tế riêng tư, kỷ luật không tự ý bình luận kết quả, nhập liệu chuẩn xác 100% không nhầm ảnh/hồ sơ và sát khuẩn đầu dò đúng chuẩn KSNK; đồng thời rà nhanh điều kiện tiền chuẩn bị (nhịn đói/căng bàng quang) của ca kế tiếp để giữ nhịp phòng mượt mà.",
    },
  },
  {
    key: "ecg-electrode-redflag",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["ecg"],
    scenario:
      "Tại phòng {position}, một bệnh nhân nam 62 tuổi vào đo điện tim (ECG) với cảm giác hơi nặng ngực trái. Khi gắn điện cực bạn thấy đường sóng bị nhiễu nhẹ do bệnh nhân hơi run lạnh và chưa tháo đồng hồ kim loại, đồng thời nhịp tim hiển thị khá nhanh.",
    prompt: "Bạn sẽ thao tác kỹ thuật ECG, giữ riêng tư và xử lý dấu hiệu bất thường như thế nào?",
    sourceRef: "Quy chuẩn kỹ thuật đo điện tim 12 chuyển đạo, An toàn tim mạch & QĐ 130/QĐ-BYT",
    levels: {
      1: "Bấm in luôn bản điện tim hơi nhiễu đó để bệnh nhân cầm lên phòng khám cho bác sĩ tự đọc.",
      2: "Kéo áo bệnh nhân lên cao mà quên kéo rèm riêng tư, đo lại nhanh một lần nữa rồi cho bệnh nhân tự đi bộ lên lầu 1.",
      3: "Kéo rèm kín đáo, mời bệnh nhân tháo đồng hồ kim loại, nằm thư giãn ấm áp, kiểm tra đúng vị trí 12 chuyển đạo để lấy bản ghi ECG sắc nét không nhiễu và ghi đúng giờ trên HIS.",
      4: "Đảm bảo chuẩn kỹ thuật 12 chuyển đạo không nhiễu trong không gian riêng tư, đồng thời nhận diện yếu tố nguy cơ (nặng ngực trái + nhịp nhanh) nên mời bệnh nhân nằm nghỉ tại chỗ và chuyển ngay bản ECG báo SBAR bác sĩ đọc ưu tiên.",
      5: "Hoàn tất bản ghi ECG 12 chuyển đạo đạt chuẩn chẩn đoán tức thì, giữ bệnh nhân an toàn tại chỗ không tự di chuyển khi đang nặng ngực, báo SBAR trực tiếp cho bác sĩ/phòng Cấp cứu đọc ngay, đồng thời đảm bảo mốc giờ trên HIS khớp thực tế không trùng giờ BHXH.",
    },
  },
  {
    key: "tmh-endoscopy-sterilization-bhxh",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["noi_soi_tmh"],
    scenario:
      "Tại phòng {position}, sáng nay bệnh nhân đăng ký nội soi Tai Mũi Họng rất đông nối tiếp nhau. Có ý kiến muốn rút ngắn thời gian ngâm khử khuẩn mức độ cao ống nội soi để giải phóng nhanh hàng chờ.",
    prompt: "Bạn sẽ xử lý quy trình Kiểm soát Nhiễm khuẩn và quy định BHXH tại phòng Nội soi TMH ra sao?",
    sourceRef:
      "QĐ 4079/QĐ-BYT (28/12/2026) & Thông tư 16/2018/TT-BYT (Khử khuẩn – Tiệt khuẩn ống nội soi) & Quy định thanh toán thủ thuật BHXH (QĐ 130)",
    levels: {
      1: "Lau nhanh ống nội soi bằng gạc cồn rồi dùng tiếp cho bệnh nhân sau để giảm thời gian chờ.",
      2: "Ngâm ống nội soi vào dung dịch khử khuẩn nhưng lấy ra sớm hơn thời gian quy định khi thấy bên ngoài đông khách.",
      3: "Kiên quyết tuân thủ đủ thời gian ngâm khử khuẩn mức độ cao theo đúng quy trình KSNK và giải thích nhẹ nhàng cho bệnh nhân chờ thêm ít phút vì an toàn của chính họ.",
      4: "Tuân thủ 100% quy chuẩn khử khuẩn/tiệt khuẩn ống nội soi giữa từng ca (ghi chép đầy đủ sổ theo dõi dung dịch/thời gian), đồng thời chuẩn bị sẵn tâm lý tư thế cho ca kế tiếp và đối chiếu chuẩn chỉ định/mốc giờ thủ thuật BHXH trên HIS.",
      5: "Giữ vững kỷ luật KSNK ống nội soi và tính hợp lệ BHXH (đúng chỉ định, vật tư, không trùng khung giờ QĐ 130) trong mọi áp lực đông khách; chủ động luân phiên hợp lý số lượng ống soi sẵn có và báo KHNV nếu cần bổ sung cơ số ống soi cho khung giờ cao điểm.",
    },
  },
  {
    key: "EXT-P1-5dung-lasa",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Trong ca chăm sóc đông người bệnh, bạn chuẩn bị thực hiện y lệnh thuốc tiêm có tên và hình dạng ống gần giống một thuốc nguy cơ cao khác (thuốc LASA) đặt ở ngăn kế bên.",
    prompt: "Bạn thực hiện kiểm soát an toàn dùng thuốc theo cách nào?",
    sourceRef: "6 Mục tiêu An toàn Người bệnh (WHO) & Quy chuẩn 5 đúng dùng thuốc",
    levels: {
      1: "Lấy nhanh ống thuốc theo vị trí quen tay để kịp giờ tiêm cho người bệnh.",
      2: "Đọc lướt tên thuốc một lần trước khi rút vào bơm tiêm rồi mang đi tiêm.",
      3: "Thực hiện đầy đủ 5 đúng và kiểm tra 3 lần (khi lấy, khi pha, trước khi tiêm), đối chiếu định danh 2 yếu tố người bệnh.",
      4: "Kiểm tra chéo độc lập (double-check) với đồng nghiệp đối với thuốc nguy cơ cao/LASA và giải thích rõ tác dụng, dấu hiệu bất thường cần báo ngay cho người bệnh.",
      5: "Kiểm tra chéo 5 đúng nghiêm ngặt, đồng thời đề xuất dán nhãn cảnh báo LASA và tách riêng vị trí bảo quản thuốc nguy cơ cao để phòng ngừa nhầm lẫn hệ thống cho toàn đơn vị.",
    },
  },
  {
    key: "EXT-P3-ksnk-phoi-nhiem",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Sau khi thực hiện thủ thuật tiêm truyền cho một người bệnh, bạn vô tình bị kim tiêm đã sử dụng đâm nhẹ xuyên qua găng tay gây trầy xước có rỉ máu đầu ngón tay.",
    prompt: "Bạn xử trí tình huống phơi nhiễm nghề nghiệp này như thế nào?",
    sourceRef: "Hướng dẫn Kiểm soát Nhiễm khuẩn & Xử trí Phơi nhiễm Nghề nghiệp (Bộ Y tế)",
    levels: {
      1: "Cố nặn mạnh cho hết máu rồi dán băng cá nhân và tiếp tục làm việc bình thường vì thấy vết thương nhỏ.",
      2: "Rửa tay nhanh bằng dung dịch sát khuẩn chứa cồn và đợi cuối buổi mới hỏi đồng nghiệp xem có cần làm gì không.",
      3: "Rửa ngay vết thương dưới vòi nước sạch với xà phòng (không nặn bóp), sát khuẩn, băng bảo vệ và báo ngay cho quản lý/bộ phận KSNK để lập biên bản phơi nhiễm.",
      4: "Xử trí tại chỗ đúng chuẩn (rửa nước sạch + xà phòng, không nặn ép), báo ngay bộ phận KSNK đánh giá nguy cơ phơi nhiễm nguồn bệnh và tư vấn dự phòng sau phơi nhiễm (PEP) trong khung giờ vàng.",
      5: "Tuân thủ trọn vẹn quy trình xử trí phơi nhiễm và theo dõi xét nghiệm đúng mốc, đồng thời rà soát nguyên nhân (hộp đựng vật sắc nhọn đặt quá xa/quá đầy, thói quen đậy nắp kim) để cải thiện an toàn chung cho cả nhóm.",
    },
  },
  {
    key: "EXT-C3-sbar-tro-nang",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Khi theo dõi người bệnh, bạn nhận thấy người bệnh đột ngột than mệt, vã mồ hôi lạnh, mạch nhanh 118 lần/phút và huyết áp tụt còn 85/55 mmHg so với mức nền 125/75 mmHg trước đó.",
    prompt: "Bạn hành động và trao đổi thông tin với Bác sĩ như thế nào?",
    sourceRef: "Mô hình bàn giao lâm sàng SBAR & Nhận định sớm dấu hiệu cảnh báo (NEWS2)",
    levels: {
      1: "Ghi chỉ số vào phiếu theo dõi rồi chờ đến lượt bác sĩ đi khám để báo.",
      2: "Gọi điện báo bác sĩ rằng người bệnh 'hơi mệt và tụt huyết áp' nhưng chưa chuẩn bị sẵn các thông số và tiền sử thuốc.",
      3: "Cho người bệnh nằm tư thế an toàn, đo lại đầy đủ sinh hiệu/SpO2 và gọi báo ngay cho bác sĩ các chỉ số bất thường.",
      4: "Ổn định tư thế, kiểm tra đường thở/SpO2/đường huyết mao mạch, chuẩn bị sẵn dụng cụ cấp cứu và báo cáo bác sĩ ngắn gọn theo cấu trúc SBAR kèm đề xuất can thiệp ưu tiên.",
      5: "Kích hoạt phản ứng nhanh tại chỗ, báo cáo SBAR sắc nét kèm xu hướng diễn tiến và tiền sử dị ứng/thuốc vừa dùng, phân công đồng nghiệp chuẩn bị đường truyền/thuốc cấp cứu và ghi chép mốc thời gian chuẩn xác.",
    },
  },
  {
    key: "EXT-C1-gdsk-lo-au",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Một người bệnh lớn tuổi và người nhà tỏ ra rất lo lắng, bối rối trước hướng dẫn chăm sóc và dùng nhiều loại thuốc tại nhà sau khi được điều trị, liên tục hỏi đi hỏi lại cùng một câu.",
    prompt: "Bạn giao tiếp và giáo dục sức khỏe theo cách nào?",
    sourceRef: "Giao tiếp trị liệu AIDET & Phương pháp kiểm chứng hiểu biết Teach-Back",
    levels: {
      1: "Nhắc người nhà đọc kỹ lại tờ hướng dẫn và đơn thuốc vì mọi thứ đã ghi đầy đủ trên giấy.",
      2: "Đọc nhanh lại một lượt các mốc giờ uống thuốc rồi kết thúc để kịp chăm sóc người bệnh khác.",
      3: "Kiên nhẫn giải thích chậm rãi từng loại thuốc bằng ngôn ngữ dễ hiểu, viết rõ sáng/trưa/chiều lên vỏ thuốc.",
      4: "Áp dụng AIDET trấn an tâm lý, giải thích từng nhóm thông tin trọng tâm (liều dùng, dấu hiệu cần đi khám lại ngay) và dùng kỹ thuật Teach-Back mời người nhà nhắc lại theo cách hiểu của họ.",
      5: "Tạo không gian giao tiếp thấu cảm, hệ thống hóa lịch dùng thuốc trực quan theo thói quen sinh hoạt của người bệnh, kiểm chứng bằng Teach-Back và kiểm tra thêm các rào cản tuân thủ tại nhà (khả năng nhìn, người hỗ trợ) để tư vấn trọn vẹn.",
    },
  },
  {
    key: "EXT-C1-rekindle-passion-magazine",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Dù hiện tại công việc hằng ngày không trực tiếp làm chuyên môn điều dưỡng, cuối tuần bạn nhận được số Tập san Điều dưỡng mới chia sẻ câu chuyện chăm sóc người bệnh và kiến thức lâm sàng cập nhật.",
    prompt: "Bạn thường tiếp nhận những tư liệu chuyên môn điều dưỡng như thế này theo cách nào?",
    sourceRef: "Kết nối bản sắc nghề nghiệp điều dưỡng & Học tập suốt đời (Benner Nursing Identity)",
    levels: {
      1: "Lưu lại hộp thư để đó khi nào thật sự có thời gian rảnh mới mở ra xem vì hiện tại công việc đang làm thuộc mảng khác không trực tiếp cần tới.",
      2: "Đọc lướt qua tiêu đề và các mục ngắn để nắm ý chung, xem đây như một kênh thông tin tham khảo thêm về sức khỏe trong gia đình.",
      3: "Dành 10–15 phút đọc kỹ các tình huống giao tiếp và chăm sóc thiết thực, đối chiếu với những kiến thức điều dưỡng đã từng được đào tạo ở trường.",
      4: "Đọc sâu các bài thực hành an toàn người bệnh và ghi chú lại những điểm mới so với thời đi học để giữ mạch tư duy lâm sàng luôn ấm nóng.",
      5: "Chủ động đọc, suy ngẫm cách ứng dụng cho bản thân và người xung quanh, đồng thời trao đổi thêm với đồng nghiệp điều dưỡng để nuôi dưỡng niềm yêu nghề và sự sẵn sàng chuyên môn.",
    },
  },
  {
    key: "EXT-C2-reconnect-nursing-peers",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Đơn vị tổ chức buổi sinh hoạt chuyên đề ngắn (30 phút) chia sẻ kinh nghiệm chăm sóc người bệnh ngoại trú và giao lưu cùng đội ngũ điều dưỡng, đồng thời mở cửa chào đón cả những nhân sự có bằng điều dưỡng đang công tác ở mảng khác.",
    prompt: "Bạn sẽ nhìn nhận và tham gia cơ hội kết nối nghề nghiệp này như thế nào?",
    sourceRef: "Cộng đồng thực hành Điều dưỡng (Community of Practice) & Đồng hành nghề nghiệp",
    levels: {
      1: "Ưu tiên hoàn thành công việc ở vị trí hiện tại và ngại tham dự vì sợ đã rời chuyên môn một thời gian sẽ khó bắt nhịp câu chuyện của mọi người.",
      2: "Tham gia ngồi nghe để cập nhật không khí chung nhưng ít trao đổi vì nghĩ mình đang làm mảng khác nên không cần đóng góp ý kiến chuyên môn.",
      3: "Sắp xếp thời gian tham dự buổi sinh hoạt, lắng nghe các tình huống thực tế của đồng nghiệp để gợi nhớ lại kiến thức và cảm giác gần gũi với nghề.",
      4: "Chủ động tham dự, đặt câu hỏi trao đổi cởi mở về những thay đổi mới trong thực hành điều dưỡng hiện nay để từng bước kết nối lại với môi trường lâm sàng.",
      5: "Tích cực tham gia giao lưu, chia sẻ góc nhìn hỗ trợ người bệnh từ vị trí hiện tại và chủ động giữ kết nối với nhóm điều dưỡng như một bước đệm tự nhiên nếu quay lại chuyên môn.",
    },
  },
  {
    key: "EXT-C3-return-to-practice-readiness",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Trong buổi trao đổi định hướng phát triển cá nhân, lãnh đạo gợi mở khả năng tạo điều kiện cho bạn kiến tập hoặc tham gia kèm cặp từng bước nếu trong tương lai bạn mong muốn quay lại đúng lĩnh vực điều dưỡng đã được đào tạo.",
    prompt: "Bạn sẽ phản hồi và chuẩn bị tâm thế cho cơ hội quay lại chuyên môn này như thế nào?",
    sourceRef: "Lộ trình tái hội nhập thực hành Điều dưỡng (Return-to-Practice Readiness)",
    levels: {
      1: "Thẳng thắn chia sẻ rằng mình đã quen với công việc hiện tại và cảm thấy khá an toàn nên chưa muốn thay đổi hay nghĩ đến việc quay lại lâm sàng.",
      2: "Bày tỏ sự trân trọng trước gợi ý nhưng còn e ngại vì lo mình đã rời thực hành lâu ngày sẽ chậm tay nghề và dễ tạo áp lực cho đồng nghiệp.",
      3: "Lắng nghe tích cực lộ trình hỗ trợ, trao đổi chân thành về những kỹ năng mình còn tự tin và những phần cần được ôn lại nếu có dịp thử sức.",
      4: "Chủ động cùng lãnh đạo phác thảo lộ trình từng bước (ôn kiến thức nền, kiến tập vài buổi ngắn không áp lực, có người kèm cặp) để kiểm chứng lại niềm yêu thích nghề.",
      5: "Đón nhận cơ hội với tâm thế cầu thị và chủ động xây dựng kế hoạch tự cập nhật kiến thức điều dưỡng, CME và kỹ năng giao tiếp lâm sàng để sẵn sàng quay lại đúng chuyên môn khi thời điểm phù hợp.",
    },
  },
  {
    key: "EXT-P1-family-red-flag-recognition",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Một đồng nghiệp cùng phòng làm việc (không thuộc khối lâm sàng) bỗng than chóng mặt, vã mồ hôi lạnh và run tay giữa buổi sáng. Mọi người xung quanh bối rối và nhớ ra bạn có nền tảng được đào tạo chuyên ngành điều dưỡng.",
    prompt: "Bạn sẽ vận dụng nền tảng chuyên môn điều dưỡng của mình để xử trí ban đầu ra sao?",
    sourceRef: "Nhận định điều dưỡng cơ bản & Phản xạ sơ cứu ban đầu (Basic Nursing Assessment)",
    levels: {
      1: "Đưa đồng nghiệp ngồi nghỉ tại ghế, pha một ly nước lọc và khuyên nằm gục xuống bàn một lát xem có tự đỡ hơn không rồi mới tính tiếp.",
      2: "Đoán có thể do mệt hoặc tụt đường huyết nhẹ nên đưa viên kẹo ngọt cho ăn ngay mà chưa hỏi tiền sử bệnh hay kiểm tra ý thức, mạch và huyết áp.",
      3: "Đỡ đồng nghiệp nằm nghỉ an toàn nơi thoáng khí, hỏi nhanh tiền sử (đái tháo đường, tim mạch, bỏ bữa sáng), kiểm tra mạch/huyết áp và báo ngay bộ phận y tế hỗ trợ.",
      4: "Giữ bình tĩnh đánh giá nhanh ý thức, mạch, huyết áp và dấu hiệu cảnh báo đỏ, hỗ trợ tư thế an toàn và báo ngắn gọn theo cấu trúc SBAR cho bác sĩ/y tế trực tiếp nhận.",
      5: "Phát huy trọn vẹn bản lĩnh người điều dưỡng: ổn định tư thế an toàn, nhận định nhanh dấu hiệu sinh tồn và tiền sử để xử trí phù hợp không trì hoãn, bàn giao SBAR mạch lạc cho y tế và trấn an mọi người xung quanh.",
    },
  },
  {
    key: "EXT-P2-overcome-rusty-skills",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Khi nghe nói về các quy chuẩn thực hành điều dưỡng mới (hồ sơ điện tử, quy trình an toàn người bệnh, chăm sóc ngoại trú hiện đại), bạn nhận ra nhiều điểm đã đổi mới khá nhiều so với thời điểm mình học tại trường.",
    prompt: "Bạn sẽ tiếp cận khoảng cách kiến thức và kỹ năng này theo hướng nào?",
    sourceRef: "Phát triển năng lực liên tục & Vượt qua rào cản tái hòa nhập nghề điều dưỡng",
    levels: {
      1: "Cảm thấy nghề điều dưỡng hiện nay thay đổi quá nhanh và nhiều quy định nên nghĩ rằng việc quay lại thực hành sẽ rất khó khăn đối với bản thân.",
      2: "Chỉ theo dõi sơ qua cho biết chứ chưa có kế hoạch cụ thể vì đợi khi nào chắc chắn chuyển sang làm chuyên môn mới bắt đầu học lại.",
      3: "Chủ động chọn 1–2 chủ đề cốt lõi dễ gần nhất (như giao tiếp người bệnh, 5 đúng dùng thuốc, đo sinh hiệu) để tự ôn lại từng chút mỗi tuần.",
      4: "Xem sự đổi mới là điều thú vị để học hỏi, tận dụng các bài khảo sát tình huống cuối tuần và Tập san Điều dưỡng để làm quen dần với tư duy thực hành hiện đại.",
      5: "Chủ động lập danh mục những điểm kiến thức cần cập nhật, xin tham dự các buổi sinh hoạt chuyên đề ngắn hoặc kiến tập quan sát có hướng dẫn để biến nỗi ngại quên tay nghề thành sự tự tin vững vàng.",
    },
  },
  {
    key: "EXT-P2-support-care-mindset",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Ở vị trí công việc hiện tại (ngoài lâm sàng), đôi lúc bạn vẫn gặp người bệnh hoặc người nhà đi lạc hành lang, lo âu tìm khu vực khám hoặc hỏi thăm về quy trình chăm sóc sức khỏe cơ bản.",
    prompt: "Bạn sẽ thể hiện tinh thần của một người được đào tạo ngành điều dưỡng trong khoảnh khắc đó như thế nào?",
    sourceRef: "Giá trị cốt lõi nghề Điều dưỡng – Tinh thần chăm sóc & Thấu cảm (Caring Science)",
    levels: {
      1: "Chỉ nhanh hướng đi về phía quầy hướng dẫn để họ tự hỏi bộ phận phụ trách vì công việc của mình hiện không thuộc mảng đón tiếp bệnh nhân.",
      2: "Trả lời ngắn gọn tên khu vực cần đến rồi quay lại ngay công việc trên bàn để không bị gián đoạn nhiệm vụ chuyên trách của mình.",
      3: "Mỉm cười lắng nghe nhu cầu của họ, hướng dẫn đường đi rõ ràng dễ nhớ và hỏi thăm xem họ có cần hỗ trợ thêm gì không.",
      4: "Chủ động quan sát thể trạng người bệnh (nhất là người cao tuổi, thai phụ), ân cần dẫn họ tới đúng khu vực hoặc kết nối trực tiếp với nhân sự tiếp nhận gần nhất.",
      5: "Gửi trọn sự ấm áp và tinh thần chăm sóc của người điều dưỡng trong từng điểm chạm nhỏ: giúp người bệnh thấy được tôn trọng, an tâm ngay từ hành lang và cảm nhận lại ý nghĩa nhân văn sâu sắc của nghề mình đã học.",
    },
  },
  {
    key: "EXT-P3-cme-license-awareness",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["dieu_duong_tong_quat"],
    scenario:
      "Bạn nhận được thông báo về các khóa cập nhật kiến thức y khoa liên tục (CME) ngắn hạn trực tuyến/tại chỗ dành cho người có văn bằng điều dưỡng nhằm duy trì kiến thức chuyên môn và mở rộng cơ hội nghề nghiệp trong tương lai.",
    prompt: "Bạn sẽ cân nhắc và sắp xếp việc tham gia cập nhật kiến thức chuyên môn này như thế nào?",
    sourceRef: "Thông tư 32/2023/TT-BYT (Cập nhật kiến thức y khoa liên tục) & Duy trì năng lực nghề nghiệp",
    levels: {
      1: "Tạm bỏ qua vì hiện tại vị trí công việc đang đảm nhận không yêu cầu bắt buộc phải có chứng chỉ cập nhật kiến thức y khoa liên tục.",
      2: "Đăng ký cho có tên nhưng ít dành thời gian theo dõi trọn vẹn nội dung vì cảm thấy chưa áp dụng ngay vào công việc hằng ngày.",
      3: "Chọn tham gia những chuyên đề gần gũi và hữu ích nhất (sơ cứu, an toàn người bệnh, giao tiếp y khoa) để giữ nền tảng kiến thức điều dưỡng không bị mai một.",
      4: "Chủ động sắp xếp tham gia đều đặn các buổi cập nhật ngắn, lưu giữ đầy đủ hồ sơ/chứng nhận học tập để luôn giữ rộng cánh cửa quay lại chuyên môn điều dưỡng.",
      5: "Xem cập nhật kiến thức điều dưỡng là khoản đầu tư dài hạn cho bản thân: học tập chủ động, đối chiếu với thực tế chăm sóc hiện đại và chia sẻ điều hữu ích với đồng nghiệp để giữ ngọn lửa yêu nghề luôn bền bỉ.",
    },
  },
];

export function formatPositionDisplayName(rawName: string): string {
  const name = rawName.trim();
  if (!name) return name;
  const lower = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  const nonClinicPrefixes = [
    "phong",
    "khu",
    "ban ",
    "quay ",
    "khnv",
    "tiep nhan",
    "do sinh hieu",
    "thanh trung",
    "nhap lieu",
    "ho so",
    "ksk",
    "sieu am",
    "ecg",
    "dien tim",
    "cap cuu",
    "ho tro",
    "dieu duong",
  ];
  if (nonClinicPrefixes.some((p) => lower.startsWith(p))) {
    return name;
  }
  return `Phòng khám ${name}`;
}

export function hydrateText(
  text: string,
  profile: StaffPositionMatrix,
  adjacentName: string,
): string {
  const posDisplay = formatPositionDisplayName(profile.primaryPositionName);
  const adjDisplay = formatPositionDisplayName(adjacentName);
  return text
    .replaceAll("{position}", posDisplay)
    .replaceAll("{adjacent}", adjDisplay)
    .replace(/khu vực Phòng khám/gi, "Phòng khám")
    .replace(/phòng Phòng khám/gi, "Phòng khám")
    .replace(/vị trí Phòng khám/gi, "Phòng khám")
    .replace(/phòng Đo sinh hiệu/gi, "khu vực Đo sinh hiệu")
    .replace(/phòng Tiếp nhận/gi, "khu vực Tiếp nhận");
}

export function normalizeScenarioFingerprint(text: string): string {
  return text
    .replace(/^\[[^\]]+\]\s*/g, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 96);
}

/**
 * [QWEN3] Suy luận tầng phát triển năng lực (1..4) của từng tình huống theo khung Patricia Benner:
 * - Tier 1 (B1–B2 Nền tảng): định danh, giao tiếp cơ bản, bảo mật, tiền chuẩn bị, khơi gợi yêu nghề.
 * - Tier 2 (B2–B3 Vận hành chuẩn): kiểm định thiết bị, phân loại rác TT 20/2021, bàn giao ca, phối hợp quầy/hồ sơ KSK.
 * - Tier 3 (B3–B4 Xử lý phức tạp): phản vệ TT 51/2017, phơi nhiễm TT 16/2018, máy hư đột xuất, lệch phạm vi/BHYT, báo động đỏ.
 * - Tier 4 (B4–B5 Chuyên gia & Hệ thống): tự đánh giá SYT v2.0, thẩm quyền KHNV, cải tiến PDCA, tham mưu BGD, chiến lược đào tạo.
 */
function inferTemplateTier(tpl: FallbackScenarioTemplate): 1 | 2 | 3 | 4 {
  if (tpl.targetTier) return tpl.targetTier;
  const k = tpl.key.toLowerCase();
  if (
    k.includes("self-assessment") ||
    k.includes("governance") ||
    k.includes("director") ||
    k.includes("budget") ||
    k.includes("fairness") ||
    k.includes("comprehensive") ||
    k.includes("improvement") ||
    k.includes("cme-training") ||
    k.includes("kpi")
  ) {
    return 4;
  }
  if (
    k.includes("anaphylaxis") ||
    k.includes("needlestick") ||
    k.includes("machine-breakdown") ||
    k.includes("scope-mismatch") ||
    k.includes("bhyt-doctor") ||
    k.includes("alert-rapid") ||
    k.includes("red-flags") ||
    k.includes("deduction") ||
    k.includes("overload") ||
    k.includes("conflict") ||
    k.includes("incident") ||
    k.includes("wrong-lab-slip") ||
    k.includes("return-to-practice")
  ) {
    return 3;
  }
  if (
    k.includes("privacy") ||
    k.includes("id-check") ||
    k.includes("rekindle") ||
    k.includes("guidance") ||
    k.includes("transparency") ||
    k.includes("phone") ||
    k.includes("vssid") ||
    k.includes("support-care")
  ) {
    return 1;
  }
  return 2;
}

export function bennerToTargetTier(bennerLevel?: number): 1 | 2 | 3 | 4 {
  const lvl = bennerLevel ?? 2.5;
  if (lvl < 2.2) return 1;
  if (lvl < 3.2) return 2;
  if (lvl < 4.2) return 3;
  return 4;
}

/**
 * Xây dựng bộ 24 câu hỏi cá nhân hóa từ ngân hàng chuẩn hóa dự phòng:
 * - Chống trùng lặp xuyên suốt nhiều tuần trên cùng 1 người (`previousScenarios`).
 * - Thích ứng tăng dần năng lực theo bậc hiện tại (`currentBennerLevel` / `anchorBennerLevel`).
 * - Lồng ghép kho câu hỏi tăng dần của vị trí mục tiêu phát triển (`crossTrainingTargetGroup`) nếu có chỉ định.
 */
export function buildFallbackQuestions(
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
  previousScenarios: string[] = [],
): CompetencyQuestion[] {
  const seenFingerprints = new Set(previousScenarios.map(normalizeScenarioFingerprint));
  const staffTargetTier = bennerToTargetTier(profile.currentBennerLevel ?? profile.anchorBennerLevel);

  const byDomain: Record<CompetencyDomainCode, FallbackScenarioTemplate[]> = {
    C1: [],
    C2: [],
    C3: [],
    P1: [],
    P2: [],
    P3: [],
  };

  const combinedTemplates = [
    ...COMPETENCY_FALLBACK_TEMPLATES,
    ...EXPANDED_POSITION_TEMPLATES,
    ...ICN_2026_COMPETENCY_TEMPLATES,
    ...TT46_2026_COMPETENCY_TEMPLATES,
    ...KH2009_2026_COMPETENCY_TEMPLATES,
    ...LUAT_KBCB_2026_COMPETENCY_TEMPLATES,
    ...LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES,
    ...CLINIC_PRACTICE_COMPETENCY_TEMPLATES,
    ...EBP_MENTOR_COMPETENCY_TEMPLATES,
    ...QD4036_2026_COMPETENCY_TEMPLATES,
    ...QD4079_2026_COMPETENCY_TEMPLATES,
  ];

  for (const tpl of combinedTemplates) {
    if (profile.primaryGroup === "san_phu" && !tpl.onlyGroups?.includes("san_phu")) {
      continue;
    }
    if (tpl.onlyGroups && !tpl.onlyGroups.includes(profile.primaryGroup)) {
      continue;
    }
    if (tpl.excludeGroups && tpl.excludeGroups.includes(profile.primaryGroup)) {
      continue;
    }
    byDomain[tpl.domainCode].push(tpl);
  }

  const questions: CompetencyQuestion[] = [];
  const usedKeys = new Set<string>();
  const allEligibleTemplates = combinedTemplates.filter((tpl) => {
    if (profile.primaryGroup === "san_phu" && !tpl.onlyGroups?.includes("san_phu")) return false;
    if (tpl.onlyGroups && !tpl.onlyGroups.includes(profile.primaryGroup)) return false;
    if (tpl.excludeGroups && tpl.excludeGroups.includes(profile.primaryGroup)) return false;
    return true;
  });

  // Kho câu hỏi tăng dần cho nhiều vị trí mục tiêu phát triển / đào tạo chéo (2 mảng độc lập + vị trí mới màu Tím)
  const dualTrackTargets = [
    ...(profile.sustainabilityTargets || []),
    ...(profile.adaptabilityTargets || []),
    ...(profile.autoSuggestedTargets || []),
  ];
  const dedupedDualTargets = Array.from(
    new Map(dualTrackTargets.map((t) => [t.positionId || `${t.group}:${t.positionName}`, t])).values(),
  );
  const strictDynamicPlan =
    profile.selectedPositionsStrict &&
    Array.isArray(profile.dynamicPositionPlan) &&
    profile.dynamicPositionPlan.length > 0
      ? profile.dynamicPositionPlan
      : [];
  const orientationTargets =
    strictDynamicPlan.length > 0
      ? strictDynamicPlan.map((p) => ({
          positionId: p.positionId,
          positionName: p.positionName,
          group: p.group,
          bennerLevel: p.bennerLevel ?? 2.0,
        }))
      : dedupedDualTargets.length > 0
        ? dedupedDualTargets
        : profile.orientationTargets && profile.orientationTargets.length > 0
          ? profile.orientationTargets.filter((t) => t.group !== profile.primaryGroup)
          : profile.crossTrainingTargetGroup && profile.crossTrainingTargetGroup !== profile.primaryGroup
            ? [
                {
                  positionId: profile.crossTrainingTargetPositionId || "",
                  positionName: profile.crossTrainingTargetPositionName || "",
                  group: profile.crossTrainingTargetGroup,
                  bennerLevel: profile.crossTrainingBennerLevel ?? 1.5,
                },
              ]
            : [];
  const orientationMode = profile.orientationMode || (orientationTargets.length > 1 ? "explore" : "specialize");

  const crossPoolsByTarget = orientationTargets.map((target) => {
    const planEntry = strictDynamicPlan.find((p) => p.positionId === target.positionId);
    const baseTier = bennerToTargetTier(target.bennerLevel ?? 1.5);
    const targetTier =
      planEntry?.focusDepth === "deep_sustainability"
        ? Math.min(4, baseTier + 1)
        : baseTier;
    const pool = combinedTemplates
      .filter((tpl) => {
        if (tpl.onlyGroups && !tpl.onlyGroups.includes(target.group)) return false;
        if (tpl.excludeGroups && tpl.excludeGroups.includes(target.group)) return false;
        return true;
      })
      .sort((a, b) => {
        const aSeen = seenFingerprints.has(normalizeScenarioFingerprint(a.scenario)) ? 1 : 0;
        const bSeen = seenFingerprints.has(normalizeScenarioFingerprint(b.scenario)) ? 1 : 0;
        if (aSeen !== bSeen) return aSeen - bSeen;
        const aSpec = a.onlyGroups?.includes(target.group) ? 0 : 1;
        const bSpec = b.onlyGroups?.includes(target.group) ? 0 : 1;
        if (aSpec !== bSpec) return aSpec - bSpec;
        const aDist = Math.abs(inferTemplateTier(a) - targetTier);
        const bDist = Math.abs(inferTemplateTier(b) - targetTier);
        return aDist - bDist;
      });
    return {
      target,
      pool,
      remainingQuota: planEntry?.questionCount ?? 0,
    };
  });

  const isStrictSelectedMode = strictDynamicPlan.length > 0;
  let crossInjectedCount = 0;
  let crossTargetRoundRobin = 0;
  const maxCrossInject = isStrictSelectedMode
    ? plan.totalQuestions
    : crossPoolsByTarget.length === 0
      ? 0
      : orientationMode === "explore"
        ? Math.min(6, Math.max(4, crossPoolsByTarget.length * 2))
        : 4;

  // Kho câu hỏi CSKH trước & trong khám khi nhân sự được bật cờ cskhFocus
  const cskhPool = profile.cskhFocus
    ? allEligibleTemplates
        .filter((tpl) => tpl.key.startsWith("cskh-"))
        .sort((a, b) => {
          const aSeen = seenFingerprints.has(normalizeScenarioFingerprint(a.scenario)) ? 1 : 0;
          const bSeen = seenFingerprints.has(normalizeScenarioFingerprint(b.scenario)) ? 1 : 0;
          return aSeen - bSeen;
        })
    : [];
  let cskhInjectedCount = 0;
  const maxCskhInject = profile.cskhFocus ? Math.min(3, cskhPool.length) : 0;

  // Kho câu hỏi BHYT (chuyên môn & phối hợp phòng ngừa/xử lý xuất toán) - mặc định bật cho điều dưỡng nội bộ
  const bhytPool = profile.bhytFocus
    ? allEligibleTemplates
        .filter((tpl) => tpl.key.startsWith("bhyt-"))
        .sort((a, b) => {
          const aSeen = seenFingerprints.has(normalizeScenarioFingerprint(a.scenario)) ? 1 : 0;
          const bSeen = seenFingerprints.has(normalizeScenarioFingerprint(b.scenario)) ? 1 : 0;
          if (aSeen !== bSeen) return aSeen - bSeen;
          const aSpec = a.onlyGroups?.length === 1 && a.onlyGroups[0] === profile.primaryGroup ? 0 : 1;
          const bSpec = b.onlyGroups?.length === 1 && b.onlyGroups[0] === profile.primaryGroup ? 0 : 1;
          return aSpec - bSpec;
        })
    : [];
  let bhytInjectedCount = 0;
  const maxBhytInject = profile.bhytFocus ? Math.min(2, bhytPool.length) : 0;

  let qIndex = 0;

  for (const domainCode of COMPETENCY_DOMAIN_CODES) {
    const needed = plan.countsByDomain[domainCode] || 0;
    const pool = byDomain[domainCode];
    if (pool.length === 0 || needed <= 0) continue;

    // Xoay điểm bắt đầu theo weekKey + staffId để mỗi tuần có thứ tự tình huống mới
    let offsetHash = 0;
    const seedStr = `${weekKey}-${profile.staffId}-${domainCode}`;
    for (let i = 0; i < seedStr.length; i++) {
      offsetHash = (offsetHash * 31 + seedStr.charCodeAt(i)) % 100000;
    }

    const rotatedPool = pool.map((_, idx) => pool[(offsetHash + idx) % pool.length]);
    // Sắp xếp ưu tiên: (1) Chưa từng hỏi nhân sự này ở các tuần trước -> (2) Sát tầng năng lực hiện tại -> (3) Chuyên biệt vị trí
    const domainCandidates = [...rotatedPool].sort((a, b) => {
      const aHyd = hydrateText(a.scenario, profile, profile.adjacentPositionNames[0] || "Đo sinh hiệu");
      const bHyd = hydrateText(b.scenario, profile, profile.adjacentPositionNames[0] || "Đo sinh hiệu");
      const aSeen = seenFingerprints.has(normalizeScenarioFingerprint(aHyd)) ? 1 : 0;
      const bSeen = seenFingerprints.has(normalizeScenarioFingerprint(bHyd)) ? 1 : 0;
      if (aSeen !== bSeen) return aSeen - bSeen;
      const aDist = Math.abs(inferTemplateTier(a) - staffTargetTier);
      const bDist = Math.abs(inferTemplateTier(b) - staffTargetTier);
      if (aDist !== bDist) return aDist - bDist;
      const aSpec = a.onlyGroups?.includes(profile.primaryGroup) ? 0 : 1;
      const bSpec = b.onlyGroups?.includes(profile.primaryGroup) ? 0 : 1;
      return aSpec - bSpec;
    });

    for (let i = 0; i < needed; i++) {
      let tpl: FallbackScenarioTemplate | undefined;
      let activeCrossTarget: { positionId: string; positionName: string; group: PositionGroupKey } | null = null;

      // [QWEN3] Khi bật chế độ 100% xoay quanh các vị trí đã chọn (tự focus theo Xanh/Cam/Đỏ/Tím):
      // Mọi câu hỏi đều rút từ đúng danh sách vị trí đã chọn theo định mức remainingQuota
      if (isStrictSelectedMode && crossPoolsByTarget.length > 0) {
        const rankedEntries = crossPoolsByTarget
          .map((entry, idx) => ({ entry, idx }))
          .sort((a, b) => b.entry.remainingQuota - a.entry.remainingQuota);

        for (const { entry, idx } of rankedEntries) {
          if (entry.remainingQuota <= 0 && rankedEntries.some((x) => x.entry.remainingQuota > 0)) {
            continue;
          }
          // Ưu tiên lồng ghép CSKH/BHYT đúng bối cảnh vị trí đã chọn nếu đang bật
          let match: FallbackScenarioTemplate | undefined;
          if (cskhInjectedCount < maxCskhInject && i === 0) {
            match = entry.pool.find(
              (c) => c.key.startsWith("cskh-") && c.domainCode === domainCode && !usedKeys.has(c.key),
            );
            if (match) cskhInjectedCount++;
          }
          if (!match && bhytInjectedCount < maxBhytInject && (i === 0 || (i === 1 && needed >= 2))) {
            match = entry.pool.find(
              (c) => c.key.startsWith("bhyt-") && c.domainCode === domainCode && !usedKeys.has(c.key),
            );
            if (match) bhytInjectedCount++;
          }
          if (!match) {
            match = entry.pool.find(
              (c) => c.domainCode === domainCode && !usedKeys.has(c.key),
            );
          }
          if (!match) {
            match = entry.pool.find((c) => !usedKeys.has(c.key));
          }
          if (match) {
            tpl = match;
            activeCrossTarget = entry.target;
            entry.remainingQuota = Math.max(0, entry.remainingQuota - 1);
            crossInjectedCount++;
            crossTargetRoundRobin = (idx + 1) % crossPoolsByTarget.length;
            break;
          }
        }
      }

      // Ưu tiên lồng ghép câu hỏi CSKH trước & trong khám nếu nhân sự được bật cskhFocus (chế độ fallback vị trí chính)
      if (!tpl && !isStrictSelectedMode && cskhInjectedCount < maxCskhInject && i === 0) {
        const cskhMatch = cskhPool.find(
          (c) => c.domainCode === domainCode && !usedKeys.has(c.key),
        );
        if (cskhMatch) {
          tpl = cskhMatch;
          cskhInjectedCount++;
        }
      }

      // Lồng ghép câu hỏi mảng BHYT (chuyên môn & phối hợp xuất toán/sai sót) khi nhân sự bật bhytFocus
      if (!tpl && !isStrictSelectedMode && bhytInjectedCount < maxBhytInject && (i === 0 || (i === 1 && needed >= 2))) {
        const bhytMatch = bhytPool.find(
          (c) => c.domainCode === domainCode && !usedKeys.has(c.key),
        );
        if (bhytMatch) {
          tpl = bhytMatch;
          bhytInjectedCount++;
        }
      }

      // Lồng ghép câu hỏi tăng dần từ kho các vị trí mục tiêu định hướng (chế độ cũ không strict)
      if (!tpl && !isStrictSelectedMode && crossInjectedCount < maxCrossInject && i === needed - 1 && crossPoolsByTarget.length > 0) {
        for (let attempt = 0; attempt < crossPoolsByTarget.length; attempt++) {
          const idx = (crossTargetRoundRobin + attempt) % crossPoolsByTarget.length;
          const entry = crossPoolsByTarget[idx];
          const crossMatch = entry.pool.find(
            (c) => c.domainCode === domainCode && !usedKeys.has(c.key),
          );
          if (crossMatch) {
            tpl = crossMatch;
            activeCrossTarget = entry.target;
            crossInjectedCount++;
            crossTargetRoundRobin = (idx + 1) % crossPoolsByTarget.length;
            break;
          }
        }
      }

      if (!tpl) {
        tpl = domainCandidates.find((c) => !usedKeys.has(c.key));
      }
      let isExtraVariant = false;
      if (!tpl) {
        // Ưu tiên lấy mẫu chưa từng làm ở các tuần trước trong toàn kho hợp lệ của nhóm vị trí
        const sortedFallbackAll = [...allEligibleTemplates].sort((a, b) => {
          const aSeen = seenFingerprints.has(normalizeScenarioFingerprint(a.scenario)) ? 1 : 0;
          const bSeen = seenFingerprints.has(normalizeScenarioFingerprint(b.scenario)) ? 1 : 0;
          if (aSeen !== bSeen) return aSeen - bSeen;
          return (
            Math.abs(inferTemplateTier(a) - staffTargetTier) -
            Math.abs(inferTemplateTier(b) - staffTargetTier)
          );
        });
        tpl = sortedFallbackAll.find((c) => !usedKeys.has(c.key));
      }
      if (!tpl) {
        tpl = domainCandidates[i % domainCandidates.length];
        isExtraVariant = true;
      }
      usedKeys.add(tpl.key);

      const effectiveProfile: StaffPositionMatrix =
        activeCrossTarget?.positionName
          ? {
              ...profile,
              primaryPositionName: activeCrossTarget.positionName,
            }
          : profile;

      const adjacentName =
        effectiveProfile.adjacentPositionNames[i % effectiveProfile.adjacentPositionNames.length] ||
        "Đo sinh hiệu";

      const scope: PositionScope = activeCrossTarget
        ? "adjacent"
        : isExtraVariant
          ? domainCode === "P1"
            ? "primary"
            : "adjacent"
          : tpl.defaultScope;

      const positionName = activeCrossTarget
        ? activeCrossTarget.positionName || adjacentName
        : scope === "primary"
          ? effectiveProfile.primaryPositionName
          : scope === "adjacent"
            ? adjacentName
            : effectiveProfile.supportPositionNames[i % effectiveProfile.supportPositionNames.length] ||
              "Hỗ trợ liên khu vực";

      const rawScenario = hydrateText(tpl.scenario, effectiveProfile, adjacentName);
      const scenario = isExtraVariant
        ? `[Tình huống nâng cao – phối hợp ${adjacentName}] ${rawScenario}`
        : rawScenario;

      const rawOptions: CompetencyOption[] = ([1, 2, 3, 4, 5] as BennerLevel[]).map(
        (lvl) => ({
          id: `q${qIndex + 1}-opt-${lvl}`,
          text: tpl.levels[lvl],
          bennerLevel: lvl,
        }),
      );

      const shuffled = shuffleOptionsDeterministic(
        rawOptions,
        `${weekKey}-${profile.staffId}-${tpl.key}-${qIndex}`,
      );

      questions.push({
        id: `q-${weekKey}-${qIndex + 1}`,
        index: qIndex,
        domainCode,
        positionScope: scope,
        positionName,
        scenario,
        prompt: tpl.prompt,
        sourceRef: tpl.sourceRef,
        options: shuffled,
      });

      qIndex++;
    }
  }

  return questions;
}

/**
 * [QWEN3] Bảng vay mượn an toàn giữa các nhóm vị trí khi vòng thẩm định I-CVI chưa đủ câu.
 * Tuân thủ nghiêm ranh giới nghiệp vụ ngoại trú:
 * - KHNV chỉ vay tình huống quản trị/BHYT/KSK/an toàn hệ thống (không vay lâm sàng trực tiếp).
 * - Đo sinh hiệu không vay thủ thuật/lấy máu hay Dị ứng - Miễn dịch.
 * - Tiếp nhận không vay đo sinh hiệu/tư vấn thuốc/cấp cứu.
 * - Điều dưỡng Tổng quát ngoài PK chỉ giữ phạm vi ngoài PK nhân văn, không vay HIS/BHYT nội bộ.
 */
export const SAFE_BORROW_GROUPS: Record<PositionGroupKey, PositionGroupKey[]> = {
  phong_kham: ["thu_thuat", "noi_soi_tmh", "sieu_am", "cap_cuu", "sinh_hieu", "ksk"],
  thu_thuat: ["phong_kham", "noi_soi_tmh", "cap_cuu", "sinh_hieu", "sieu_am"],
  sinh_hieu: ["cap_cuu", "ecg", "sieu_am", "ksk", "phong_kham"],
  tiep_nhan: ["ksk", "khnv"],
  sieu_am: ["ecg", "noi_soi_tmh", "sinh_hieu", "phong_kham", "ksk"],
  ecg: ["sinh_hieu", "sieu_am", "cap_cuu", "phong_kham"],
  noi_soi_tmh: ["phong_kham", "thu_thuat", "sieu_am", "sinh_hieu"],
  cap_cuu: ["sinh_hieu", "thu_thuat", "phong_kham", "ecg"],
  ksk: ["tiep_nhan", "sinh_hieu", "phong_kham", "sieu_am"],
  khnv: ["tiep_nhan", "ksk"],
  dieu_duong_tong_quat: ["dieu_duong_tong_quat"],
  san_phu: ["san_phu", "dieu_duong_tong_quat"],
  // [QWEN3] Thanh trùng chỉ vay mượn an toàn các tình huống liên quan KSNK/thủ thuật/quản lý hồ sơ từ nhóm tương thích
  thanh_trung: ["thu_thuat", "noi_soi_tmh", "khnv"],
};

const POSITION_GROUP_DISPLAY_NAME: Record<PositionGroupKey, string> = {
  tiep_nhan: "Khu Tiếp nhận",
  sinh_hieu: "Khu Đo sinh hiệu",
  phong_kham: "Phòng khám chuyên khoa",
  thu_thuat: "Phòng Thủ thuật / RHM",
  sieu_am: "Phòng Siêu âm",
  ecg: "Phòng Đo ECG",
  noi_soi_tmh: "Phòng Nội soi TMH",
  cap_cuu: "Phòng Cấp cứu",
  ksk: "Khám sức khỏe định kỳ",
  khnv: "Phòng KHNV",
  dieu_duong_tong_quat: "Điều dưỡng Tổng quát (Ngoài PK)",
  san_phu: "Điều dưỡng Sản - Phụ khoa / Nữ hộ sinh (Ngoại trú)",
  thanh_trung: "Khu Thanh trùng / Tiệt khuẩn tập trung (TKTT)",
};

/**
 * [QWEN3] Vay mượn câu hỏi ứng viên từ các vị trí lân cận/tương thích (chưa từng dùng)
 * để đưa qua Hội đồng 6 Chuyên gia chấm I-CVI nhằm đảm bảo bộ đề luôn đủ số câu.
 */
export function buildCrossPositionBorrowCandidates(
  profile: StaffPositionMatrix,
  weekKey: string,
  excludeScenarios: string[] = [],
  maxCount = 16,
  preferredDomains?: CompetencyDomainCode[],
): CompetencyQuestion[] {
  const seenFingerprints = new Set(excludeScenarios.map(normalizeScenarioFingerprint));
  const combinedTemplates = [
    ...COMPETENCY_FALLBACK_TEMPLATES,
    ...EXPANDED_POSITION_TEMPLATES,
    ...ICN_2026_COMPETENCY_TEMPLATES,
    ...TT46_2026_COMPETENCY_TEMPLATES,
    ...KH2009_2026_COMPETENCY_TEMPLATES,
    ...LUAT_KBCB_2026_COMPETENCY_TEMPLATES,
    ...LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES,
    ...CLINIC_PRACTICE_COMPETENCY_TEMPLATES,
    ...EBP_MENTOR_COMPETENCY_TEMPLATES,
    ...QD4036_2026_COMPETENCY_TEMPLATES,
    ...QD4079_2026_COMPETENCY_TEMPLATES,
  ];
  const borrowGroups = SAFE_BORROW_GROUPS[profile.primaryGroup] || [];
  const preferredDomainSet = new Set(preferredDomains || []);

  const candidates: Array<{
    tpl: FallbackScenarioTemplate;
    sourceGroup: PositionGroupKey;
    priority: number;
  }> = [];
  const pickedKeys = new Set<string>();

  for (let gIdx = 0; gIdx < borrowGroups.length; gIdx++) {
    const sourceGroup = borrowGroups[gIdx];
    for (const tpl of combinedTemplates) {
      if (pickedKeys.has(tpl.key)) continue;
      // Tuyệt đối tôn trọng excludeGroups của vị trí đích (profile.primaryGroup)
      if (tpl.excludeGroups && tpl.excludeGroups.includes(profile.primaryGroup)) continue;
      if (tpl.excludeGroups && tpl.excludeGroups.includes(sourceGroup)) continue;
      // Chọn các mẫu hợp lệ cho sourceGroup (hoặc tổng quát)
      if (tpl.onlyGroups && !tpl.onlyGroups.includes(sourceGroup)) continue;

      const sourceGroupLabel = POSITION_GROUP_DISPLAY_NAME[sourceGroup];
      const syntheticProfile: StaffPositionMatrix = {
        ...profile,
        primaryPositionName: sourceGroupLabel,
        primaryGroup: sourceGroup,
      };
      const adjacentName = profile.adjacentPositionNames[0] || "Phòng khám chuyên khoa";
      const hydrated = hydrateText(tpl.scenario, syntheticProfile, adjacentName);
      const fp = normalizeScenarioFingerprint(hydrated);
      if (!fp || seenFingerprints.has(fp)) continue;

      pickedKeys.add(tpl.key);
      const domainBoost = preferredDomainSet.has(tpl.domainCode) ? 0 : 10;
      candidates.push({
        tpl,
        sourceGroup,
        priority: domainBoost + gIdx,
      });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  const selected = candidates.slice(0, maxCount);

  return selected.map(({ tpl, sourceGroup }, idx) => {
    const sourceGroupLabel = POSITION_GROUP_DISPLAY_NAME[sourceGroup];
    const syntheticProfile: StaffPositionMatrix = {
      ...profile,
      primaryPositionName: sourceGroupLabel,
      primaryGroup: sourceGroup,
    };
    const adjacentName =
      profile.adjacentPositionNames[idx % Math.max(1, profile.adjacentPositionNames.length)] ||
      "Phòng khám chuyên khoa";
    const scenario = hydrateText(tpl.scenario, syntheticProfile, adjacentName);
    const rawOptions: CompetencyOption[] = ([1, 2, 3, 4, 5] as BennerLevel[]).map((lvl) => ({
      id: `q-borrow-${idx + 1}-opt-${lvl}`,
      text: tpl.levels[lvl],
      bennerLevel: lvl,
    }));
    const shuffled = shuffleOptionsDeterministic(
      rawOptions,
      `${weekKey}-${profile.staffId}-borrow-${tpl.key}-${idx}`,
    );

    return {
      id: `q-${weekKey}-borrow-${idx + 1}`,
      index: idx,
      domainCode: tpl.domainCode,
      positionScope: "adjacent",
      positionName: sourceGroupLabel,
      scenario,
      prompt: tpl.prompt,
      sourceRef: tpl.sourceRef,
      options: shuffled,
      cviAudit: {
        iCvi: 0,
        passed: false,
        approvedExperts: 0,
        totalResponded: 0,
        coreAllApproved: false,
        status: "pending_review",
        borrowedFromGroup: sourceGroup,
        borrowedFromPositionName: sourceGroupLabel,
        expertScores: [],
        auditedAt: "",
      },
    };
  });
}

interface CareerOrientationTemplate {
  key: string;
  topic: string;
  scenario: string;
  prompt: string;
  tracks: Record<CareerTrackCode, string>;
}

interface HospitalReadinessTemplate {
  key: string;
  topic: string;
  scenario: string;
  prompt: string;
  levels: Record<BennerLevel, string>;
}

/**
 * [QWEN3] Kho tình huống xoay vòng tuần chẵn: Định hướng phát triển nghề nghiệp gắn vị trí việc làm.
 */
const CAREER_ORIENTATION_TEMPLATES: CareerOrientationTemplate[] = [
  {
    key: "career-role-growth",
    topic: "career_12m_focus",
    scenario:
      "Trong kế hoạch phát triển chuyên môn 12 tháng tới xuất phát từ vị trí {position}, đơn vị dự kiến tạo điều kiện để mỗi điều dưỡng chọn một hướng đầu tư chiều sâu phù hợp với thế mạnh cá nhân.",
    prompt: "Nếu được chọn ngay lúc này, hướng phát triển nào khiến bạn thấy phù hợp và hứng thú nhất?",
    tracks: {
      clinical_specialist:
        "Đi sâu nâng cao tay nghề lâm sàng, làm chủ các kỹ thuật chuyên sâu và xử trí ca phức tạp gắn với mảng {position}.",
      management_coord:
        "Rèn luyện kỹ năng điều phối vận hành, phân bổ nguồn lực và phụ trách nhóm công việc tại khu vực {position}.",
      education_quality:
        "Tham gia xây dựng quy trình chuẩn (SOP), kiểm soát chất lượng chăm sóc và hướng dẫn điều dưỡng mới tại {position}.",
      cross_functional:
        "Mở rộng trải nghiệm sang nhiều vị trí chuyên môn khác nhau để trở thành điều dưỡng đa năng, linh hoạt hỗ trợ liên khu vực.",
      stable_outpatient:
        "Tập trung làm thật chắc, chuẩn mực và ổn định các quy trình chăm sóc ngoại trú thường quy tại vị trí {position} hiện tại.",
    },
  },
  {
    key: "career-project-lead",
    topic: "improvement_role",
    scenario:
      "Đơn vị sắp triển khai một dự án nâng cấp chất lượng phục vụ và chuẩn hóa chuyên môn liên quan trực tiếp đến luồng công việc tại {position}.",
    prompt: "Bạn cảm thấy mình sẽ phát huy tốt nhất và muốn đóng góp ở vai trò nào trong dự án này?",
    tracks: {
      clinical_specialist:
        "Trực tiếp thực hành thử nghiệm các kỹ thuật/chăm sóc chuyên khoa mới và phản hồi góc nhìn lâm sàng thực tế.",
      management_coord:
        "Phối hợp điều phối tiến độ giữa các bộ phận, tháo gỡ điểm nghẽn lịch trình và kết nối nhân sự thực hiện.",
      education_quality:
        "Biên soạn tài liệu hướng dẫn ngắn gọn, thiết kế bảng kiểm an toàn và tập huấn lại cho đồng nghiệp.",
      cross_functional:
        "Đảm nhận vai trò cầu nối luân phiên giữa {position} và các khu vực liên quan để đồng bộ quy trình liên khoa.",
      stable_outpatient:
        "Đảm bảo vận hành ổn định, chính xác từng bước công việc hàng ngày tại {position} để dự án triển khai thuận lợi.",
    },
  },
  {
    key: "career-training-choice",
    topic: "training_priority",
    scenario:
      "Giả sử trong năm tới bạn được ưu tiên cử tham gia một khóa bồi dưỡng nâng cao (có hỗ trợ thời gian làm việc) để bổ trợ trực tiếp cho công việc từ nền tảng {position}.",
    prompt: "Bạn sẽ ưu tiên đăng ký nhóm khóa học nào trước tiên?",
    tracks: {
      clinical_specialist:
        "Chứng chỉ chuyên sâu về kỹ thuật lâm sàng, chăm sóc chuyên khoa nâng cao và nhận diện sớm biến chứng.",
      management_coord:
        "Kỹ năng quản lý nhóm điều dưỡng, điều phối vận hành, giải quyết vấn đề và lập kế hoạch nhân sự.",
      education_quality:
        "Quản lý chất lượng bệnh viện/phòng khám, an toàn người bệnh và phương pháp kèm cặp, đào tạo thực hành.",
      cross_functional:
        "Đào tạo chéo đa chuyên khoa để tự tin đảm nhận nhiều vị trí từ tiếp nhận, khám bệnh đến thủ thuật và cận lâm sàng.",
      stable_outpatient:
        "Cập nhật kỹ năng chăm sóc ngoại trú thực tiễn, giao tiếp thấu cảm và tối ưu thao tác tại vị trí {position} hiện tại.",
    },
  },
  {
    key: "career-3year-vision",
    topic: "vision_2_3_years",
    scenario:
      "Nhìn về chặng đường 2–3 năm tới từ kinh nghiệm tích lũy được tại {position}, mỗi điều dưỡng đều có một hình mẫu nghề nghiệp riêng mà mình muốn hướng tới.",
    prompt: "Bức tranh công việc nào dưới đây gần với mong muốn phát triển lâu dài của bạn nhất?",
    tracks: {
      clinical_specialist:
        "Trở thành điều dưỡng chuyên sâu có tay nghề vững, được đồng nghiệp tin cậy ở các ca lâm sàng đòi hỏi kỹ thuật cao.",
      management_coord:
        "Đảm nhận vai trò điều dưỡng trưởng nhóm hoặc phụ trách điều phối hoạt động chuyên môn của một khu vực/đơn vị.",
      education_quality:
        "Phụ trách mảng đào tạo nội bộ, chuẩn hóa quy trình chuyên môn và nâng cao tiêu chuẩn an toàn người bệnh.",
      cross_functional:
        "Là nhân sự linh hoạt am hiểu nhiều khâu, sẵn sàng đảm nhận các vị trí mới khi đơn vị mở rộng thêm mảng dịch vụ.",
      stable_outpatient:
        "Gắn bó ổn định, làm việc chuẩn xác và cân bằng tốt giữa công việc chuyên môn ngoại trú với cuộc sống cá nhân.",
    },
  },
];

/**
 * [QWEN3] Kho tình huống xoay vòng tuần lẻ: Đo mức độ sẵn sàng tham gia khi hình thành Bệnh viện
 * thông qua tình huống mở rộng dịch vụ gián tiếp gắn với vị trí việc làm (thang ngầm 1–5).
 */
const HOSPITAL_READINESS_TEMPLATES: HospitalReadinessTemplate[] = [
  {
    key: "readiness-inpatient-extension",
    topic: "service_inpatient_scale",
    scenario:
      "Giả sử thời gian tới đơn vị mở rộng thêm khu lưu bệnh ngắn ngày và theo dõi chuyên sâu gắn liền với mảng {position} (có thể cần bàn giao liên ca và mở rộng phạm vi chăm sóc so với ngoại trú hiện tại).",
    prompt: "Với nền tảng hiện có tại {position}, bạn nhìn nhận mức độ sẵn sàng tham gia của mình theo hướng nào?",
    levels: {
      1: "Mình ưu tiên giữ ổn định công việc ngoại trú theo khung giờ hiện tại tại {position}, chưa có kế hoạch chuyển sang mô hình lưu bệnh.",
      2: "Mình còn khá thận trọng vì lo ảnh hưởng nhịp sinh hoạt và cường độ mới; cần xem cụ thể chế độ, lịch ca rồi mới cân nhắc.",
      3: "Mình sẵn sàng tham gia nếu được đào tạo bổ sung kỹ năng chăm sóc lưu bệnh và có giai đoạn chuyển tiếp rõ ràng.",
      4: "Mình sẵn sàng nhận phân công tham gia khu vực mở rộng để phát huy kinh nghiệm từ {position} và học hỏi thêm môi trường mới.",
      5: "Mình rất hào hứng và sẵn sàng xung phong tham gia ngay từ giai đoạn đầu để cùng xây dựng quy trình vận hành cho khu mở rộng.",
    },
  },
  {
    key: "readiness-new-tech-scale",
    topic: "service_new_techniques",
    scenario:
      "Khi đơn vị nâng quy mô hoạt động lên mức toàn diện hơn, mảng {position} dự kiến triển khai thêm các kỹ thuật chuyên sâu, trang thiết bị hiện đại và tiêu chuẩn thực hành khắt khe hơn kèm đợt tập huấn tập trung.",
    prompt: "Bạn sẽ đón nhận bước chuyển đổi quy mô chuyên môn này như thế nào?",
    levels: {
      1: "Mình thấy phù hợp nhất với các quy trình ngoại trú quen thuộc hiện nay, không ưu tiên mở rộng sang kỹ thuật quá phức tạp.",
      2: "Mình hơi e ngại áp lực tiêu chuẩn mới, sẽ cân nhắc thêm tùy khối lượng công việc thực tế khi triển khai.",
      3: "Mình sẵn sàng tiếp cận kỹ thuật mới nếu có người hướng dẫn thực hành sát sao và lộ trình làm quen từng bước.",
      4: "Mình sẵn sàng tham gia đầy đủ chương trình tập huấn và áp dụng ngay vào công việc khi đơn vị triển khai mở rộng.",
      5: "Mình chủ động đăng ký học sớm, mong muốn làm nhóm nòng cốt tiếp nhận chuyển giao kỹ thuật và hỗ trợ lại đồng nghiệp.",
    },
  },
  {
    key: "readiness-setup-core-team",
    topic: "service_core_setup",
    scenario:
      "Để chuẩn bị cho giai đoạn phát triển quy mô lớn hơn trong tương lai, đơn vị dự kiến lập một nhóm điều dưỡng nòng cốt từ các vị trí như {position} tham gia góp ý thiết kế quy trình, danh mục vật tư và vận hành thử nghiệm.",
    prompt: "Nếu có lời mời tham gia nhóm chuẩn bị này, phản ứng tự nhiên của bạn sẽ gần với phương án nào nhất?",
    levels: {
      1: "Mình ưu tiên tập trung làm tốt công việc hằng ngày tại {position}, nhường phần chuẩn bị mô hình mới cho các bạn khác.",
      2: "Mình chỉ muốn dừng ở mức đóng góp ý kiến khi được hỏi, chưa sẵn sàng tham gia sâu vào nhóm triển khai.",
      3: "Mình có thể tham gia hỗ trợ một phần công việc cụ thể nếu được phân định rõ nhiệm vụ và sắp xếp thời gian phù hợp.",
      4: "Mình sẵn sàng tham gia nhóm triển khai theo phân công để vừa đóng góp kinh nghiệm thực tế vừa làm quen sớm với mô hình mới.",
      5: "Mình chủ động xung phong tham gia sâu từ đầu, sẵn sàng gánh vác đầu việc thiết lập quy trình cho giai đoạn mở rộng.",
    },
  },
  {
    key: "readiness-shift-flexibility",
    topic: "service_extended_hours",
    scenario:
      "Khi số lượng người bệnh tăng cao và đơn vị mở rộng khung giờ hoạt động hoặc tổ chức ca trực tăng cường cho mảng liên quan đến {position} (đi kèm chính sách phụ cấp và sắp xếp nghỉ bù minh bạch).",
    prompt: "Bạn đánh giá khả năng thích ứng và mức độ sẵn sàng đồng hành của bản thân ở mức nào?",
    levels: {
      1: "Mình cần giữ cố định khung giờ hành chính ngoại trú như hiện nay nên khó sắp xếp tham gia ca mở rộng/trực.",
      2: "Mình còn phân vân khá nhiều về thời gian cá nhân, chỉ có thể cân nhắc trong trường hợp thật sự cần thiết và báo trước sớm.",
      3: "Mình có thể tham gia luân phiên ở tần suất vừa phải nếu lịch được thông báo sớm và có thời gian thích nghi dần.",
      4: "Mình sẵn sàng sắp xếp thời gian để tham gia đều đặn theo phân công chung khi đơn vị mở rộng quy mô phục vụ.",
      5: "Mình hoàn toàn sẵn sàng linh hoạt lịch ca, chủ động nhận phần việc tăng cường để hỗ trợ đơn vị vận hành trơn tru giai đoạn mở rộng.",
    },
  },
];

/**
 * [QWEN3] Sinh 1 câu hỏi chiến lược dự phòng xoay vòng theo tuần chẵn/tuần lẻ và vị trí việc làm.
 */
export function buildFallbackStrategicQuestion(
  profile: StaffPositionMatrix,
  weekKey: string,
  forcedKind?: StrategicQuestionKind,
  variantOffset = 0,
): CompetencyQuestion {
  const kind = forcedKind || getWeeklyStrategicQuestionKind(weekKey);
  const isoWeek = getIsoWeekNumber(weekKey);
  const adjacentName = profile.adjacentPositionNames[0] || "các khu vực lân cận";
  const posLabel = profile.isExternal
    ? `${profile.primaryPositionName}${profile.externalUnit ? ` (${profile.externalUnit})` : ""}`
    : profile.primaryPositionName;

  const hydrateStrategic = (text: string) =>
    text
      .replaceAll("{position}", posLabel)
      .replaceAll("{adjacent}", adjacentName);

  if (kind === "career_orientation") {
    const idx = Math.abs(Math.floor(isoWeek / 2) + variantOffset) % CAREER_ORIENTATION_TEMPLATES.length;
    const tpl = CAREER_ORIENTATION_TEMPLATES[idx];
    const rawOptions: CompetencyOption[] = CAREER_TRACK_CODES.map((trackCode) => ({
      id: `q-strat-opt-${trackCode}`,
      text: hydrateStrategic(tpl.tracks[trackCode]),
      bennerLevel: CAREER_TRACK_META[trackCode].levelValue,
      careerTrack: trackCode,
    }));
    const shuffled = shuffleOptionsDeterministic(
      rawOptions,
      `${weekKey}-${profile.staffId}-${tpl.key}-${variantOffset}`,
    );

    return {
      id: `q-${weekKey}-strategic`,
      index: 0,
      domainCode: "P1",
      positionScope: "primary",
      positionName: profile.primaryPositionName,
      scenario: hydrateStrategic(tpl.scenario),
      prompt: tpl.prompt,
      sourceRef: "Phát triển năng lực thực hành nghề nghiệp điều dưỡng",
      questionKind: "career_orientation",
      strategicTopic: tpl.topic,
      options: shuffled,
    };
  }

  const idx = Math.abs(Math.floor(isoWeek / 2) + variantOffset) % HOSPITAL_READINESS_TEMPLATES.length;
  const tpl = HOSPITAL_READINESS_TEMPLATES[idx];
  const rawOptions: CompetencyOption[] = ([1, 2, 3, 4, 5] as BennerLevel[]).map((lvl) => ({
    id: `q-strat-opt-r${lvl}`,
    text: hydrateStrategic(tpl.levels[lvl]),
    bennerLevel: lvl,
    readinessLevel: lvl,
  }));
  const shuffled = shuffleOptionsDeterministic(
    rawOptions,
    `${weekKey}-${profile.staffId}-${tpl.key}-${variantOffset}`,
  );

  return {
    id: `q-${weekKey}-strategic`,
    index: 0,
    domainCode: "P1",
    positionScope: "primary",
    positionName: profile.primaryPositionName,
    scenario: hydrateStrategic(tpl.scenario),
    prompt: tpl.prompt,
    sourceRef: "Phát triển năng lực thực hành nghề nghiệp điều dưỡng",
    questionKind: "hospital_readiness",
    strategicTopic: tpl.topic,
    options: shuffled,
  };
}
