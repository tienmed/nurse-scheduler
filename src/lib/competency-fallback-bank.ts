import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  PositionScope,
} from "@/lib/types";
import {
  COMPETENCY_DOMAIN_CODES,
  shuffleOptionsDeterministic,
  type AdaptiveSurveyPlan,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";

interface FallbackScenarioTemplate {
  key: string;
  domainCode: CompetencyDomainCode;
  defaultScope: PositionScope;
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
    defaultScope: "adjacent",
    scenario:
      "Tại khu vực {adjacent}, một bệnh nhân trẻ lần đầu làm thủ thuật/lấy máu tỏ ra rất lo lắng, tay run nhẹ và nói rằng trước đây từng bị choáng khi nhìn thấy kim tiêm.",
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
    scenario:
      "Trong lúc khu vực chờ quanh {position} khá đông, một bệnh nhân đến hỏi về kết quả xét nghiệm có tính nhạy cảm cá nhân và trông rất ngại ngùng khi có người đứng sát phía sau.",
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

  // ==================== C2: GIAO TIẾP & PHỐI HỢP ĐỒNG NGHIỆP ====================
  {
    key: "c2-overload-support",
    domainCode: "C2",
    defaultScope: "adjacent",
    scenario:
      "Cuối buổi sáng, đồng nghiệp ở khu vực {adjacent} đang quá tải 7–8 bệnh nhân chờ cùng lúc và bắt đầu thao tác vội, trong khi vị trí {position} của bạn vừa tạm vãn khách khoảng 15 phút.",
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
    scenario:
      "Gần hết ca sáng tại {position}, vẫn còn 2 hồ sơ bệnh nhân đang chờ kết quả cận lâm sàng quay lại đọc vào đầu ca chiều và 1 thiết bị đo vừa báo pin yếu. Đồng nghiệp ca chiều chuẩn bị vào nhận bàn.",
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
    scenario:
      "Khi phối hợp bàn giao hồ sơ giữa {position} và {adjacent}, bạn nhận thấy đồng nghiệp vừa gọi nhầm tên một bệnh nhân trùng họ và chuẩn bị thực hiện bước tiếp theo.",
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
    scenario:
      "Một điều dưỡng mới được điều chuyển tăng cường sang hỗ trợ khu vực gần {position} đang khá lúng túng với quy trình nhập phiếu trên phần mềm HIS vào giờ đông khách.",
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
    key: "c3-process-improvement",
    domainCode: "C3",
    defaultScope: "primary",
    scenario:
      "Qua nhiều tuần trực tại {position}, bạn nhận thấy một bước ghi chép/chuyển phiếu thủ công sang {adjacent} thường xuyên gây chậm trễ 3–4 phút cho mỗi bệnh nhân và dễ thất lạc giấy tờ.",
    prompt: "Bạn sẽ phản ánh và trao đổi vấn đề này với cấp trên ra sao?",
    sourceRef: "Cải tiến chất lượng liên tục (CQI / PDCA) tại phòng khám ngoại trú",
    levels: {
      1: "Tiếp tục làm theo quy trình cũ vì đây là cách phòng khám vẫn áp dụng từ trước đến nay.",
      2: "Trao đổi riêng với vài đồng nghiệp rằng bước này hơi rườm rà và tốn thời gian.",
      3: "Nêu vấn đề bất cập này trong buổi họp giao ban để cấp trên xem xét hướng giải quyết.",
      4: "Ghi nhận cụ thể số lần bị chậm/thất lạc trong 1 tuần và trình bày cùng 1–2 gợi ý rút gọn bước chuyển phiếu để cấp trên đánh giá.",
      5: "Thu thập minh chứng thực tế từ cả hai khu vực liên quan, đề xuất phương án cải tiến gọn nhẹ theo chu trình PDCA (thử nghiệm 1 tuần, đo lại thời gian chờ) và sẵn sàng phối hợp cùng nhóm triển khai.",
    },
  },
  {
    key: "c3-clinical-change",
    domainCode: "C3",
    defaultScope: "adjacent",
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
    scenario:
      "Bạn nhận thấy bệnh nhân từ {position} sau khi xong đang dồn sang {adjacent} cùng lúc 10 người trong khi một phòng/bàn tương đương khác gần đó lại đang trống.",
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
    scenario:
      "Cuối tuần hoặc ngày cao điểm có đoàn Khám Sức Khỏe doanh nghiệp đông bất ngờ, bộ phận Hồ sơ KSK / KHNV nhờ các khu vực lâm sàng kiểm tra kỹ đủ chữ ký và kết luận trước khi khách rời phòng.",
    prompt: "Bạn sẽ phối hợp hỗ trợ công tác hồ sơ liên quan này thế nào?",
    sourceRef: "Quy trình Khám sức khỏe Thông tư 32/2023 & Phối hợp vận hành KSK – KHNV",
    levels: {
      1: "Chỉ làm phần việc chuyên môn của phòng mình, việc rà soát thiếu mục là trách nhiệm của quầy tổng hợp KSK.",
      2: "Nhắc khách tự kiểm tra lại tờ giấy khám xem đã đi đủ các phòng chưa.",
      3: "Kiểm tra nhanh mục khám của phòng mình đã ký tên, đóng dấu/nhập đầy đủ trên hệ thống trước khi hướng dẫn khách sang mục tiếp theo.",
      4: "Hoàn tất đầy đủ mục của phòng mình kèm liếc nhanh lộ trình các mục còn lại trên phiếu KSK để chỉ rõ cho khách phòng kế tiếp ngắn nhất, giảm cảnh khách quay vòng tìm phòng.",
      5: "Bảo đảm hồ sơ sạch 100% tại điểm chạm của mình và định hướng luồng di chuyển mượt cho khách đoàn; nếu thấy nhóm khách bị dồn ở một chuyên khoa cụ thể, báo nhanh cho đầu mối KSK/KHNV để đảo thứ tự khám kịp thời.",
    },
  },
];

function hydrateText(
  text: string,
  profile: StaffPositionMatrix,
  adjacentName: string,
): string {
  return text
    .replaceAll("{position}", profile.primaryPositionName)
    .replaceAll("{adjacent}", adjacentName);
}

/**
 * Xây dựng bộ 24 câu hỏi cá nhân hóa từ ngân hàng chuẩn hóa dự phòng,
 * tuân thủ chính xác tỷ trọng thích ứng (AdaptiveSurveyPlan) và gắn vị trí chính/lân cận/hỗ trợ.
 */
export function buildFallbackQuestions(
  profile: StaffPositionMatrix,
  plan: AdaptiveSurveyPlan,
  weekKey: string,
): CompetencyQuestion[] {
  const byDomain: Record<CompetencyDomainCode, FallbackScenarioTemplate[]> = {
    C1: [],
    C2: [],
    C3: [],
    P1: [],
    P2: [],
    P3: [],
  };

  for (const tpl of COMPETENCY_FALLBACK_TEMPLATES) {
    byDomain[tpl.domainCode].push(tpl);
  }

  const questions: CompetencyQuestion[] = [];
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

    for (let i = 0; i < needed; i++) {
      const tpl = pool[(offsetHash + i) % pool.length];
      const adjacentName =
        profile.adjacentPositionNames[i % profile.adjacentPositionNames.length] ||
        "Đo sinh hiệu";

      const isExtraVariant = i >= pool.length;
      const scope: PositionScope = isExtraVariant
        ? domainCode === "P1"
          ? "primary"
          : "adjacent"
        : tpl.defaultScope;

      const positionName =
        scope === "primary"
          ? profile.primaryPositionName
          : scope === "adjacent"
            ? adjacentName
            : profile.supportPositionNames[i % profile.supportPositionNames.length] ||
              "Hỗ trợ liên khu vực";

      const rawScenario = hydrateText(tpl.scenario, profile, adjacentName);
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
