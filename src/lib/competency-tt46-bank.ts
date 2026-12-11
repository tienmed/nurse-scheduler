import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 14 tình huống SJT chuẩn 5 bậc Patricia Benner tích hợp Thông tư 46/2026/TT-BYT
 * (ban hành 15/11/2026, hiệu lực 01/01/2027) — Quy định tiêu chuẩn chất lượng cơ bản đối với
 * cơ sở khám bệnh, chữa bệnh có hình thức tổ chức không phải là bệnh viện (4 nhóm / 25 tiêu chuẩn).
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Ranh giới nghiệp vụ 11 nhóm vị trí ngoại trú (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 2. Cân bằng độ dài 5 phương án (~20–35 từ/lựa chọn), giọng điệu trung lập chuyên nghiệp, không lộ đáp án đúng nhất.
 * 3. Tách riêng tình huống ấm áp, nhân văn cho nhóm Điều dưỡng Tổng quát (dieu_duong_tong_quat), không hỏi quy trình nội bộ.
 */
export const TT46_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== NHÓM I: CƠ SỞ VẬT CHẤT ====================
  {
    key: "tt46-csvc-reception-signage",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "khnv"],
    targetTier: 2,
    scenario:
      "Đầu ca sáng tại {position}, bạn nhận thấy bảng chỉ dẫn phân khu phòng khám và thông tin giờ làm việc niêm yết ở khu vực đón tiếp bị bong mờ một góc, khiến vài người bệnh lớn tuổi đi nhầm hướng.",
    prompt: "Bạn sẽ xử lý vấn đề cơ sở vật chất và chỉ dẫn người bệnh này như thế nào theo chuẩn chất lượng phòng khám?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục I Phụ lục — Cơ sở vật chất: Khu đón tiếp, biển hiệu & sơ đồ chỉ dẫn)",
    levels: {
      1: "Tạm thời đứng tại quầy chỉ tay hướng dẫn lại cho từng người bệnh hỏi đường để giữ nhịp tiếp đón, cuối ngày sẽ nhắc bộ phận hành chính xem lại.",
      2: "Hướng dẫn rõ từng lượt người bệnh đi đúng khu vực cần đến, đồng thời ghi chú lại vị trí bảng chỉ dẫn bị mờ để báo quản lý trong buổi giao ban.",
      3: "Chủ động dán tạm giấy chỉ dẫn rõ chữ dễ nhìn tại vị trí bị mờ, hướng dẫn người bệnh tận tình và gửi tin báo ngay bộ phận quản trị khắc phục trong ngày.",
      4: "Phối hợp nhanh với bộ phận hành chính đặt bảng chỉ dẫn tạm đúng chuẩn nhận diện, kiểm tra thêm các biển báo quanh khu đón tiếp và theo dõi tiến độ thay mới.",
      5: "Đảm bảo người bệnh di chuyển thuận tiện ngay lập tức, tổng rà soát biển hiệu, sơ đồ chỉ dẫn khu đón tiếp theo tiêu chuẩn cơ bản và đề xuất lịch kiểm tra định kỳ.",
    },
  },
  {
    key: "tt46-csvc-waste-environment",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "cap_cuu", "noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Giữa khung giờ cao điểm tại {position}, bạn phát hiện hộp kháng thủng đựng vật sắc nhọn đã gần chạm vạch 3/4 và có một gạc thấm dịch bị bỏ nhầm vào thùng chất thải sinh hoạt thông thường.",
    prompt: "Bạn sẽ xử lý tình huống quản lý chất thải y tế và vệ sinh môi trường này như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục I Phụ lục — Vệ sinh môi trường & chất thải y tế); TT 20/2021/TT-BYT",
    levels: {
      1: "Tiếp tục hoàn tất lượt người bệnh đang có mặt trong phòng để tránh gián đoạn, sau đó nhờ nhân viên hộ lý đến thu gom và thay hộp mới vào cuối buổi sáng.",
      2: "Nhắc mọi người trong phòng tạm chú ý không bỏ thêm vật sắc nhọn vào hộp đầy và gọi điện báo bộ phận vệ sinh môi trường lên hỗ trợ thay thùng mới sớm.",
      3: "Đeo găng tay bảo hộ, đóng nắp khóa an toàn hộp sắc nhọn tại vạch 3/4, chuyển miếng gạc sai thùng đúng quy định và thay hộp kháng thủng dự phòng ngay.",
      4: "Xử lý an toàn ngay hộp sắc nhọn và rác lây nhiễm bằng phương tiện phòng hộ, báo hộ lý thu gom đúng luồng rồi trao đổi nhẹ nhàng cùng ê-kíp để tránh nhầm lẫn.",
      5: "Khắc phục triệt để ngay tại nguồn, kiểm tra lại vị trí đặt thùng rác và nhãn màu phân loại trong phòng, đồng thời đề xuất bố trí hộp dự phòng sát tầm tay đầu ca.",
    },
  },
  {
    key: "tt46-csvc-radiation-safety",
    domainCode: "P2",
    defaultScope: "support",
    onlyGroups: ["khnv", "ksk", "tiep_nhan", "sinh_hieu"],
    targetTier: 3,
    scenario:
      "Khi điều phối đoàn khách khám sức khỏe định kỳ và người bệnh ngoại trú có chỉ định chụp X-quang, bạn thấy một phụ nữ trẻ băn khoăn về an toàn tia X và vài người đứng chờ sát cửa phòng chụp.",
    prompt: "Bạn sẽ phối hợp bảo đảm yêu cầu an toàn bức xạ và hướng dẫn người bệnh theo đúng vai trò tại {position} như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục I Phụ lục — An toàn bức xạ); Thông tư 25/2026/TT-BYT",
    levels: {
      1: "Mời mọi người đứng lùi lại một chút khỏi cửa phòng chụp cho gọn lối đi và giải thích ngắn gọn rằng chụp X-quang thông thường diễn ra rất nhanh nên cứ yên tâm.",
      2: "Hướng dẫn người bệnh đứng chờ đúng vạch quy định bên ngoài, đồng thời nhắc vị khách nữ báo lại trực tiếp với kỹ thuật viên X-quang khi vào tới lượt chụp.",
      3: "Mời khách chờ đúng khu vực an toàn cách cửa phòng chụp, hỏi khéo khả năng mang thai của khách nữ và báo sớm cho kỹ thuật viên/bác sĩ xem xét chỉ định phù hợp.",
      4: "Giải thích rõ nguyên tắc an toàn bức xạ giúp khách an tâm, điều phối khu chờ thông thoáng theo biển cảnh báo và phối hợp kỹ thuật viên sàng lọc thai kỳ trước khi chụp.",
      5: "Điều phối luồng chờ chuẩn an toàn bức xạ, sàng lọc chủ động nhóm nguy cơ cùng kỹ thuật viên và đề xuất bổ sung bảng hỏi sàng lọc thai kỳ ngay tại điểm hướng dẫn CLS.",
    },
  },

  // ==================== NHÓM II: NHÂN SỰ ====================
  {
    key: "tt46-ns-scope-practice",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv", "phong_kham", "thu_thuat", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Do một đồng nghiệp nghỉ đột xuất vào buổi sáng, khối lượng công việc tại {position} tăng cao và có đề xuất nhờ một nhân sự chưa có phạm vi chuyên môn phù hợp làm thay một phần công việc chuyên biệt.",
    prompt: "Bạn sẽ xử lý đề xuất phân công này như thế nào để vừa giữ tiến độ vừa tuân thủ tiêu chuẩn nhân sự?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục II Phụ lục — Tiêu chuẩn nhân sự & phạm vi hành nghề); NĐ 96/2023/NĐ-CP",
    levels: {
      1: "Đồng ý để đồng nghiệp đó tạm hỗ trợ phần việc chuyên biệt trong lúc đông khách nhằm giải tỏa nhanh hàng chờ, rồi mình sẽ xem lại kết quả sau khi vãn người.",
      2: "Nhờ đồng nghiệp đó làm phụ các thao tác nhỏ trước trong khi mình làm chính, còn nếu có vướng mắc gì thì dừng lại hỏi ý kiến quản lý sau buổi khám.",
      3: "Trao đổi thẳng thắn về ranh giới phạm vi hành nghề, chỉ phân công phần việc hành chính hoặc hỗ trợ nằm trong quyền hạn của họ và báo quản lý điều phối người phù hợp.",
      4: "Tách bạch rõ phần việc được phép hỗ trợ và phần chuyên môn bắt buộc đúng chức danh, báo ngay Phòng KHNV/Điều dưỡng trưởng tăng cường nhân sự có chứng chỉ phù hợp.",
      5: "Giữ vững kỷ luật phạm vi hành nghề không thỏa hiệp, chủ động đề xuất phương án điều phối chéo từ cụm phòng lân cận đủ điều kiện và cập nhật ma trận nhân sự dự phòng.",
    },
  },
  {
    key: "tt46-ns-cme-continuous",
    domainCode: "P3",
    defaultScope: "support",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Phòng KHNV thông báo lịch cập nhật kiến thức y khoa liên tục (CME) về tiêu chuẩn chất lượng phòng khám mới vào cuối tuần, nhưng lịch trực và công việc cá nhân của bạn tại {position} tháng này khá dày.",
    prompt: "Bạn sẽ chủ động lên kế hoạch đáp ứng yêu cầu cập nhật kiến thức y khoa liên tục (CME) như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục II Phụ lục — Cập nhật kiến thức y khoa liên tục); TT 32/2023/TT-BYT",
    levels: {
      1: "Tạm gác đợt học này sang quý sau khi công việc tại phòng khám bớt bận rộn hơn, vì thời hạn tích lũy giờ tín chỉ trong chu kỳ 5 năm vẫn còn khá dài.",
      2: "Xin tài liệu bài giảng từ đồng nghiệp đi học về tự đọc lại vào lúc rảnh để nắm ý chính, còn phần chứng nhận giờ tín chỉ sẽ tìm khóa học khác bổ sung sau.",
      3: "Kiểm tra lại số giờ CME cá nhân đã tích lũy trong năm, sắp xếp đăng ký tham gia đúng buổi phù hợp và nộp bản sao chứng nhận về Phòng KHNV sau khi hoàn tất.",
      4: "Chủ động rà soát kế hoạch học CME cả năm, trao đổi sớm với quản lý để sắp xếp lịch tham dự không ảnh hưởng ca làm việc và ứng dụng điểm mới vào vị trí mình phụ trách.",
      5: "Lập lộ trình tích lũy CME đều đặn hằng năm gắn với mảng năng lực cần nâng cao, hoàn tất hồ sơ minh chứng đúng hạn và tóm tắt các điểm cốt lõi chia sẻ lại cho nhóm.",
    },
  },

  // ==================== NHÓM III: THIẾT BỊ Y TẾ ====================
  {
    key: "tt46-tb-equipment-readiness",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "thu_thuat"],
    targetTier: 2,
    scenario:
      "Trước khi đón người bệnh đầu tiên tại {position}, bạn mở sổ theo dõi thiết bị y tế và kiểm tra nhanh máy chuyên dụng thì thấy một phụ kiện dự phòng chưa có trong danh mục sẵn sàng tại phòng.",
    prompt: "Bạn sẽ kiểm soát điều kiện sẵn sàng của thiết bị y tế và hồ sơ quản lý đầu ca như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục III Phụ lục — Đủ thiết bị y tế & hồ sơ quản lý thiết bị)",
    levels: {
      1: "Vẫn bắt đầu tiếp nhận người bệnh bình thường vì máy chính đang chạy ổn định, đến khi nào cần dùng tới phụ kiện dự phòng đó mới sang phòng khác mượn tạm.",
      2: "Ghi chú lại việc thiếu phụ kiện vào sổ theo dõi thiết bị của phòng để ca sau lưu ý, đồng thời nhắn tin hỏi đồng nghiệp xem phụ kiện đó đang cất ở ngăn tủ nào.",
      3: "Kiểm tra lại danh mục chuẩn và hồ sơ bàn giao thiết bị tại phòng, liên hệ ngay bộ phận vật tư/kỹ thuật bổ sung đủ phụ kiện trước khi bắt đầu ca làm việc đông khách.",
      4: "Đối chiếu bảng kiểm thiết bị đầu ca với danh mục kỹ thuật đăng ký, bổ sung đủ phụ kiện dự phòng, ghi nhận rõ vào sổ quản lý và báo bác sĩ phụ trách nắm trạng thái máy.",
      5: "Hoàn thiện đầy đủ trạng thái sẵn sàng thiết bị và hồ sơ quản lý ngay đầu ca, xác định nguyên nhân thiếu hụt để chuẩn hóa khâu bàn giao giữa hai ca sáng và chiều.",
    },
  },
  {
    key: "tt46-tb-maintenance-protocol",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sieu_am", "ecg", "noi_soi_tmh", "sinh_hieu", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Đang trong buổi khám tại {position}, thiết bị y tế chính bất ngờ hiện cảnh báo lỗi kỹ thuật trên màn hình và tín hiệu đo có dấu hiệu chập chờn dù vẫn còn vài người bệnh đang chờ bên ngoài.",
    prompt: "Bạn sẽ thực hiện quy trình vận hành, bảo dưỡng và xử lý sự cố thiết bị y tế này như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục III Phụ lục — Quy trình vận hành, bảo dưỡng, bảo trì thiết bị y tế)",
    levels: {
      1: "Tắt nguồn khởi động lại máy vài lần rồi tiếp tục đo cho hết số người bệnh đang chờ để tránh phải giải thích hay chuyển phòng gây mất thời gian của khách.",
      2: "Tạm ngưng đo vài phút chờ máy nguội lại, nếu màn hình hết báo lỗi thì tiếp tục sử dụng nốt buổi khám rồi mới báo kỹ thuật kiểm tra vào cuối ngày.",
      3: "Ngừng ngay việc sử dụng thiết bị có cảnh báo lỗi, dán nhãn tạm ngưng sử dụng, báo kỹ thuật kiểm tra theo quy trình vận hành và thông báo lịch sự cho người bệnh.",
      4: "Tạm khóa thiết bị lỗi đúng quy trình an toàn, phối hợp bác sĩ và Phòng KHNV điều phối người bệnh sang máy/phòng dự phòng, đồng thời ghi đầy đủ nhật ký bảo trì.",
      5: "Chủ động ngưng máy an toàn tránh sai số lâm sàng, điều phối mượt luồng người bệnh bằng giao tiếp minh bạch, theo dõi biên bản sửa chữa và kiểm tra lại trước khi đưa vào dùng.",
    },
  },
  {
    key: "tt46-tb-calibration-expiry",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg", "sieu_am", "ksk"],
    targetTier: 3,
    scenario:
      "Khi kiểm tra đầu tuần tại {position}, bạn phát hiện tem kiểm định/hiệu chuẩn trên một máy đo huyết áp điện tử (hoặc thiết bị đo lường chuyên dụng) chỉ còn khoảng 10 ngày nữa là hết hiệu lực.",
    prompt: "Bạn sẽ hành động như thế nào để bảo đảm tiêu chuẩn kiểm định, hiệu chuẩn thiết bị y tế luôn còn hiệu lực?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục III Phụ lục — Kiểm định, hiệu chuẩn thiết bị y tế còn hiệu lực); NĐ 96/2023/NĐ-CP",
    levels: {
      1: "Tiếp tục dùng máy bình thường vì vẫn còn 10 ngày mới hết hạn tem, đợi đến đúng ngày hết hạn rồi báo bộ phận thiết bị mang đi kiểm định một lượt.",
      2: "Ghi nhớ mốc hết hạn của máy đó để nhắc đồng nghiệp dùng máy khác sau 10 ngày nữa, còn hiện tại vẫn ưu tiên tập trung phục vụ người bệnh trong ca.",
      3: "Chụp ảnh tem kiểm định và gửi báo cáo ngay cho Phòng KHNV/bộ phận vật tư để kịp lên lịch kiểm định nối tiếp trước ngày hết hạn, không để gián đoạn hiệu lực.",
      4: "Báo sớm Phòng KHNV kèm mã thiết bị và ngày hết hạn, kiểm tra luôn hạn kiểm định các thiết bị đo lường còn lại trong khu vực và chuẩn bị sẵn máy dự phòng thay thế.",
      5: "Kích hoạt quy trình kiểm định kịp thời trước hạn cho toàn bộ thiết bị trong khu vực, theo dõi xác nhận lịch từ kỹ thuật và đề xuất bảng nhắc tự động trước 30 ngày.",
    },
  },

  // ==================== NHÓM IV: CHUYÊN MÔN ====================
  {
    key: "tt46-cm-clinical-flow",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "sinh_hieu", "phong_kham", "ksk"],
    targetTier: 2,
    scenario:
      "Vào giờ cao điểm sáng thứ Hai tại {position}, lượng người bệnh khám thông thường, tái khám đọc kết quả CLS và người cao tuổi tăng dồn cùng lúc, tạo nguy cơ ùn ứ và bức xúc tại khu vực chờ.",
    prompt: "Bạn sẽ tổ chức và phối hợp phân luồng quy trình khám chữa bệnh khoa học như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục IV Phụ lục — Quy trình khám bệnh, chữa bệnh khoa học, hợp lý); QĐ 1313/QĐ-BYT",
    levels: {
      1: "Gọi lần lượt đúng theo số thứ tự hiển thị trên hệ thống từ nhỏ đến lớn để bảo đảm công bằng tuyệt đối, còn ai sốt ruột thì khuyên họ kiên nhẫn chờ thêm.",
      2: "Tăng tốc độ thao tác của riêng mình tại {position} để giải quyết nhanh từng lượt khách, hạn chế trao đổi dài dòng nhằm sớm giảm bớt lượng người đang ngồi chờ.",
      3: "Chủ động nhận diện nhóm ưu tiên theo quy định (người cao tuổi yếu, phụ nữ mang thai, dấu hiệu mệt), cập nhật thời gian chờ minh bạch và hướng dẫn rõ quy trình từng bước.",
      4: "Phân luồng rõ nhóm khám mới, đọc kết quả và nhóm ưu tiên, chủ động gọi điện thoại nội bộ phối hợp khu vực liên quan điều tiết nhịp gọi số tránh ùn cục bộ.",
      5: "Điều phối nhịp nhàng luồng người bệnh theo ưu tiên lâm sàng và thông tin minh bạch, kết nối liên khu vực giải tỏa điểm nghẽn và ghi nhận nguyên nhân để tối ưu khung giờ cao điểm.",
    },
  },
  {
    key: "tt46-cm-safe-medication",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Trước khi hướng dẫn toa thuốc ngoại trú cho một người bệnh lớn tuổi tại {position}, bạn đối chiếu phiếu khám và phát hiện người bệnh đang dùng sẵn một thuốc cùng hoạt chất ở nhà nhưng chưa kịp kể với bác sĩ.",
    prompt: "Bạn sẽ xử lý tình huống bảo đảm an toàn sử dụng thuốc này theo quy chế chuyên môn như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục IV Phụ lục — An toàn kê đơn và sử dụng thuốc hợp lý); IPSG 3",
    levels: {
      1: "Dặn người bệnh khi về nhà tự ngừng bớt một loại thuốc cũ để tránh uống trùng liều, rồi hoàn tất bàn giao toa thuốc mới để người bệnh kịp ra quầy dược.",
      2: "Ghi chú thêm dòng lưu ý bằng bút mực vào mép toa thuốc về loại thuốc đang dùng ở nhà để nhân viên nhà thuốc xem thêm và tự tư vấn lại cho người bệnh.",
      3: "Tạm dừng bàn giao toa thuốc, hỏi kỹ tên thuốc, hàm lượng và liều người bệnh đang dùng tại nhà rồi mời người bệnh chờ ít phút để báo bác sĩ khám rà soát lại đơn.",
      4: "Thu thập chính xác danh mục thuốc đang dùng và tiền sử dị ứng, báo ngắn gọn theo SBAR với bác sĩ điều chỉnh toa trên HIS, sau đó hướng dẫn lại người bệnh bằng Teach-Back.",
      5: "Chặn kịp thời nguy cơ trùng hoạt chất bằng phối hợp SBAR với bác sĩ và xác nhận Teach-Back với người bệnh, đồng thời chia sẻ ca rút kinh nghiệm khai thác thuốc đang dùng đầu buổi khám.",
    },
  },
  {
    key: "tt46-cm-medical-records",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg", "thu_thuat", "phong_kham"],
    targetTier: 2,
    scenario:
      "Cuối một buổi sáng đông khách tại {position}, một đồng nghiệp gợi ý tạm ghi nháp chỉ số và diễn biến kỹ thuật ra giấy rời cho nhanh rồi đến cuối giờ trưa mới nhập bù toàn bộ lên hệ thống hồ sơ điện tử.",
    prompt: "Bạn sẽ ứng xử và thực hiện quy chuẩn lập, cập nhật hồ sơ bệnh án ngoại trú như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục IV Phụ lục — Lập, cập nhật và quản lý hồ sơ bệnh án); QĐ 130/QĐ-BYT",
    levels: {
      1: "Đồng ý ghi nháp ra giấy trong khung giờ đông nhất để giải phóng nhanh hàng chờ, miễn là trước khi hết ca sáng mình kiểm tra lại và nhập đủ lên máy tính.",
      2: "Ghi nháp các thông số đơn giản của vài ca liền nhau vào sổ tay rồi tranh thủ nhập lại sau mỗi 30 phút để đỡ bị nhầm lẫn giữa các người bệnh với nhau.",
      3: "Giữ nguyên tắc nhập trực tiếp thời gian thực ngay sau mỗi lượt người bệnh để tránh nhầm lẫn thông tin và bảo đảm tính pháp lý, đồng thời sắp xếp thao tác gọn gàng hơn.",
      4: "Giải thích nhẹ nhàng với đồng nghiệp về rủi ro sai lệch hồ sơ và xuất toán BHYT khi nhập bù, duy trì ghi chép thời gian thực và phân chia nhịp hỗ trợ hợp lý giữa hai người.",
      5: "Kiên định ghi chép thời gian thực chuẩn xác cho từng người bệnh, tối ưu thao tác nhập liệu nhanh không sai sót và đề xuất cải tiến mẫu nhập gọn giúp cả nhóm giữ chuẩn ngay cả giờ cao điểm.",
    },
  },
  {
    key: "tt46-cm-emergency-referral",
    domainCode: "P1",
    defaultScope: "adjacent",
    onlyGroups: ["cap_cuu", "sinh_hieu", "phong_kham", "thu_thuat"],
    targetTier: 4,
    scenario:
      "Một người bệnh tại {position} đột ngột xuất hiện đau tức ngực dữ dội, vã mồ hôi lạnh và tụt huyết áp, vượt quá khả năng xử trí thông thường và cần cấp cứu tại chỗ song song đánh giá chuyển tuyến kịp thời.",
    prompt: "Bạn sẽ phối hợp xử trí cấp cứu tại chỗ và chuẩn bị chuyển tuyến an toàn như thế nào?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục IV Phụ lục — Ứng phó cấp cứu tại chỗ, hội chẩn & chuyển tuyến); TT 51/2017/TT-BYT",
    levels: {
      1: "Đỡ người bệnh nằm nghỉ tại chỗ, trấn an tinh thần rồi nhanh chóng đi tìm bác sĩ trực gần nhất đến thăm khám và chờ chỉ định cụ thể bước tiếp theo.",
      2: "Đo lại huyết áp và mạch cho người bệnh, chuẩn bị sẵn xe đẩy để đưa sang Phòng cấp cứu và gọi điện báo người nhà sớm biết tình trạng để chuẩn bị chuyển viện.",
      3: "Kích hoạt ngay báo động cấp cứu nội viện gọi bác sĩ và Phòng cấp cứu hỗ trợ tại chỗ, đặt người bệnh tư thế an toàn, theo dõi sinh hiệu liên tục và chuẩn bị phương tiện cấp cứu.",
      4: "Phối hợp chặt với bác sĩ thực hiện y lệnh cấp cứu ban đầu, bàn giao ngắn gọn theo SBAR khi kích hoạt xe cấp cứu chuyển tuyến và chuẩn bị đầy đủ hồ sơ, kết quả cận lâm sàng đi kèm.",
      5: "Giữ bình tĩnh điều phối nhịp nhàng giữa xử trí ổn định ban đầu, phân công đồng nghiệp hỗ trợ người nhà và kết nối bàn giao SBAR khép kín với đơn vị tiếp nhận tuyến trên.",
    },
  },
  {
    key: "tt46-cm-patient-rights-privacy",
    domainCode: "C1",
    defaultScope: "primary",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Tại {position}, một người đi cùng (tự xưng là đồng nghiệp cơ quan) đề nghị bạn cho xem nhanh kết quả khám và chẩn đoán của người bệnh đang ngồi ở khu vực khác để báo về công ty giúp.",
    prompt: "Bạn sẽ ứng xử như thế nào để bảo đảm quyền và bảo mật thông tin cá nhân của người bệnh?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Mục IV Phụ lục — Bảo đảm quyền và bảo mật thông tin người bệnh); Luật KCB 15/2023/QH15",
    levels: {
      1: "Chỉ nói sơ qua tình trạng sức khỏe chung là ổn hay cần theo dõi thêm mà không đọc chi tiết kết quả xét nghiệm để người đi cùng yên tâm ra về.",
      2: "Từ chối khéo bằng cách nói mình chưa có kết quả cuối cùng trong tay và hướng dẫn người đó tự gọi điện hỏi trực tiếp người bệnh hoặc đợi bác sĩ ra trao đổi.",
      3: "Giải thích lịch sự nhưng kiên quyết rằng thông tin khám chữa bệnh là bí mật cá nhân của người bệnh, chỉ cung cấp trực tiếp cho chính người bệnh hoặc người được ủy quyền hợp pháp.",
      4: "Bảo mật tuyệt đối hồ sơ, dùng tông giọng tôn trọng giải thích quy định bảo vệ quyền riêng tư theo Luật KCB, đồng thời mời người đi cùng chờ gặp trực tiếp người bệnh trao đổi.",
      5: "Giữ vững nguyên tắc bảo mật không ngoại lệ với thái độ thấu cảm để tránh gây căng thẳng, kiểm tra che chắn màn hình HIS quanh khu vực làm việc và nhắc nhở văn hóa bảo mật trong nhóm.",
    },
  },

  // ==================== NHÓM ĐIỀU DƯỠNG TỔNG QUÁT (NGOÀI PK) — ẤM ÁP, NHÂN VĂN ====================
  {
    key: "tt46-ext-quality-pride-cme",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 1,
    scenario:
      "Bạn tình cờ đọc được tin Bộ Y tế ban hành chuẩn chất lượng mới cho các phòng khám (Thông tư 46/2026/TT-BYT), trong đó nhấn mạnh quyền được giải thích rõ ràng của người bệnh và việc người làm nghề y liên tục cập nhật kiến thức.",
    prompt: "Dưới góc nhìn của một người mang trong mình nền tảng đào tạo điều dưỡng, điều gì ở tinh thần chuẩn hóa chất lượng và tôn trọng người bệnh này khiến bạn suy ngẫm nhất?",
    sourceRef: "Thông tư 46/2026/TT-BYT (Nhóm II CME & Nhóm IV Quyền người bệnh) — Kết nối giá trị cốt lõi nghề Điều dưỡng",
    levels: {
      1: "Thấy mừng vì ngành y tế ngày càng có quy định rõ ràng hơn để bảo vệ người đi khám, còn bản thân mình hiện tại chủ yếu quan tâm với tư cách một người dân bình thường.",
      2: "Cảm thấy quen thuộc với những nguyên tắc chăm sóc an toàn từng được học ở trường và tò mò muốn đọc thêm xem môi trường phòng khám hiện nay đã thay đổi hiện đại ra sao.",
      3: "Nhận ra những giá trị nhân văn cốt lõi của nghề điều dưỡng như lắng nghe, tôn trọng quyền người bệnh và học hỏi liên tục vẫn luôn đồng hành trong cuộc sống hằng ngày của mình.",
      4: "Thấy thêm tự hào về nền tảng chuyên môn mình từng được đào tạo, chủ động tìm đọc vài tài liệu cập nhật nhẹ nhàng để giữ sự kết nối ấm áp với tri thức chăm sóc sức khỏe.",
      5: "Cảm nhận rõ ngọn lửa nghề và ý nghĩa xã hội của công việc điều dưỡng chuẩn mực, sẵn sàng từng bước mở lòng tìm hiểu cơ hội học hỏi hoặc kết nối lại với cộng đồng điều dưỡng khi phù hợp.",
    },
  },
];
