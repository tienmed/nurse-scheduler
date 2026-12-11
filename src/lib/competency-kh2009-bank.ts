import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 10 tình huống SJT chuẩn 5 bậc Patricia Benner tích hợp Kế hoạch số 2009/KH-BYT
 * (ban hành 28/10/2026 của Bộ Y tế — triển khai Quyết định 1189/QĐ-TTg ngày 02/7/2026 về hệ giá trị
 * quốc gia, hệ giá trị văn hóa, hệ giá trị gia đình, chuẩn mực con người Việt Nam trong ngành Y tế),
 * song hành Thông tư 07/2014/TT-BYT về Quy tắc ứng xử tại cơ sở y tế.
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Chuyển hóa thành hành vi ứng xử đời thực ngoại trú (không hỏi thuộc lòng số hiệu/khẩu hiệu).
 * 2. Đúng ranh giới nghiệp vụ 11 nhóm vị trí (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 3. Cân bằng độ dài 5 phương án (~20–38 từ/lựa chọn), giọng điệu trung lập chuyên nghiệp, không lộ đáp án.
 * 4. Tách riêng tình huống ấm áp, nhân văn cho nhóm Điều dưỡng Tổng quát ngoài PK (dieu_duong_tong_quat).
 */
export const KH2009_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== TRỤC 1: VĂN HÓA ỨNG XỬ NHÂN VĂN & TÔN TRỌNG GIA ĐÌNH NGƯỜI BỆNH ====================
  {
    key: "kh2009-vh-reception-elderly-family",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "ksk"],
    targetTier: 2,
    scenario:
      "Buổi sáng đông khách tại {position}, một cụ ông lớn tuổi đi cùng con gái từ tỉnh xa lên khám nhưng lúng túng giấy tờ, nghe không rõ và tỏ ra ngại ngùng khi hàng người phía sau đang chờ.",
    prompt: "Bạn sẽ ứng xử và hỗ trợ gia đình người bệnh này như thế nào để vừa giữ nhịp tiếp đón vừa thể hiện văn hóa phục vụ nhân văn?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Chuẩn mực văn hóa ứng xử & hệ giá trị gia đình trong ngành Y tế); TT 07/2014/TT-BYT",
    levels: {
      1: "Nhờ con gái cụ đứng riêng ra một góc điền lại đầy đủ thông tin hành chính cho rõ ràng, trong lúc đó mời lượt người bệnh tiếp theo lên làm thủ tục trước.",
      2: "Nói to hơn từng mục cần thiết để cụ ông dễ nghe, hướng dẫn nhanh thủ tục đăng ký rồi chuyển sang lượt kế tiếp để tránh kéo dài hàng chờ phía sau.",
      3: "Chào hỏi lễ phép, nói chậm rãi gần tầm nghe của cụ và nhờ người nhà phối hợp kiểm tra giấy tờ, đồng thời xin phép người kế sau thông cảm thêm ít giây.",
      4: "Đón tiếp ân cần bằng giọng ấm áp, hỗ trợ điền nhanh thông tin hành chính giúp gia đình cụ an tâm và hướng dẫn cụ thể vị trí ngồi chờ ưu tiên thuận tiện.",
      5: "Giữ thái độ kính trọng người cao tuổi, hoàn tất thủ tục gọn gàng với sự phối hợp của người nhà, hướng dẫn lộ trình rõ ràng và nhắn điểm tiếp theo hỗ trợ thêm.",
    },
  },
  {
    key: "kh2009-vh-vitals-privacy-respect",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg"],
    targetTier: 2,
    scenario:
      "Trong khung giờ đông người tại {position}, một người bệnh trung niên tỏ ra e ngại khi bạn hỏi nhanh tiền sử bệnh nền và cân nặng vì có vài khách khác đang đứng khá sát phía sau.",
    prompt: "Bạn sẽ điều chỉnh cách giao tiếp và không gian thực hiện như thế nào để tôn trọng phẩm giá và sự riêng tư của người bệnh?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Xây dựng môi trường y tế văn minh, nhân văn); TT 46/2026/TT-BYT",
    levels: {
      1: "Tiếp tục hỏi nhanh các thông tin cần thiết với giọng bình thường để kịp tiến độ lấy dấu hiệu sinh tồn, vì đây là câu hỏi sàng lọc quen thuộc của mọi lượt khám.",
      2: "Hạ giọng nhỏ hơn đôi chút khi trao đổi và nhắc người bệnh cứ yên tâm trả lời ngắn gọn để hoàn thành sớm bước kiểm tra trước khi vào phòng khám.",
      3: "Lịch sự mời các khách kế tiếp đứng chờ sau vạch phân cách, hạ giọng trao đổi riêng vừa đủ nghe và chỉ ghi nhận thông tin cần thiết đúng phạm vi nhiệm vụ.",
      4: "Tạo khoảng riêng tư tế nhị ngay tại bàn thao tác, mời người đứng sau lùi nhẹ với thái độ nhã nhặn và xác nhận thông tin sức khỏe bằng giọng điệu tôn trọng.",
      5: "Bảo vệ trọn vẹn sự riêng tư khi khai thác thông tin nhạy cảm, điều phối trật tự hàng chờ khéo léo và đề xuất bố trí thêm vách ngăn nhẹ tại vị trí dễ nhìn.",
    },
  },
  {
    key: "kh2009-vh-clinic-cultural-sensitivity",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Sau khi hoàn tất lượt khám tại {position}, người bệnh lớn tuổi chia sẻ rằng ở nhà gia đình vẫn quen áp dụng mẹo dân gian song song với hướng dẫn y khoa và có vẻ tự ái khi sợ bị chê là lạc hậu.",
    prompt: "Bạn sẽ trò chuyện và hướng dẫn lại như thế nào theo tinh thần tôn trọng văn hóa gia đình nhưng vẫn giữ vững an toàn y khoa?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Tôn trọng hệ giá trị văn hóa, gia đình gắn với khoa học & nhân văn); TT 07/2014/TT-BYT",
    levels: {
      1: "Khuyên thẳng người bệnh nên dừng ngay các mẹo dân gian chưa có căn cứ khoa học để tránh làm ảnh hưởng kết quả điều trị mà bác sĩ vừa dặn dò.",
      2: "Lắng nghe qua câu chuyện của người bệnh rồi nhắc lại nguyên văn lời dặn trong toa khám, đề nghị gia đình tuân thủ đúng hướng dẫn của phòng khám.",
      3: "Ghi nhận sự quan tâm chăm sóc của gia đình, giải thích nhẹ nhàng lý do cần ưu tiên hướng dẫn chuyên môn và mời người bệnh hỏi lại bác sĩ nếu muốn dùng thêm gì.",
      4: "Thể hiện sự tôn trọng thói quen gia đình bằng giọng gần gũi, dùng kỹ thuật Teach-Back giúp người bệnh hiểu rõ lợi ích của hướng dẫn y khoa và tránh tương tác bất lợi.",
      5: "Lắng nghe không phán xét, kết nối mong muốn chăm sóc của gia đình với nguyên tắc an toàn y khoa, trao đổi rõ cùng người thân đi kèm và ghi nhận lưu ý cho lần tái khám.",
    },
  },

  // ==================== TRỤC 2: GẮN VĂN HÓA ỨNG XỬ VỚI CHUYỂN ĐỔI SỐ & BHYT MINH BẠCH ====================
  {
    key: "kh2009-cds-his-delay-transparency",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "phong_kham", "thu_thuat", "sieu_am"],
    targetTier: 2,
    scenario:
      "Giờ cao điểm tại {position}, hệ thống phần mềm HIS và cổng tra cứu dữ liệu điện tử bỗng phản hồi chậm khoảng 5–10 phút, khiến vài người bệnh chờ phía trước bắt đầu tỏ vẻ sốt ruột.",
    prompt: "Bạn sẽ giao tiếp và điều phối trong lúc chờ khắc phục kỹ thuật như thế nào để giảm phiền hà cho người bệnh?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Gắn văn hóa phục vụ với chuyển đổi số y tế, minh bạch quy trình & giảm phiền hà)",
    levels: {
      1: "Tập trung thao tác làm mới màn hình máy tính liên tục để hệ thống chạy lại nhanh nhất có thể, khi nào xong sẽ gọi tên người bệnh như bình thường.",
      2: "Trả lời ngắn gọn khi có người bệnh đến hỏi rằng mạng nội bộ đang chậm nên mong mọi người ngồi đợi thêm một lúc cho bộ phận kỹ thuật xử lý.",
      3: "Chủ động ngẩng mặt thông báo rõ ràng lý do hệ thống đang cập nhật trong ít phút, xin lỗi vì sự bất tiện và báo bộ phận kỹ thuật kiểm tra song song.",
      4: "Thông báo minh bạch mốc thời gian dự kiến tới khu chờ, chủ động hỏi thăm ưu tiên người cao tuổi hoặc người đang mệt và giữ thái độ bình tĩnh, ân cần.",
      5: "Chủ động truyền thông đồng bộ với các khu vực liên quan, ưu tiên hỗ trợ nhóm người bệnh dễ tổn thương trong lúc chờ và ghi nhận điểm nghẽn chuyển đổi số để cải tiến.",
    },
  },
  {
    key: "kh2009-cds-bhyt-policy-empathy",
    domainCode: "C3",
    defaultScope: "support",
    onlyGroups: ["tiep_nhan", "phong_kham", "thu_thuat", "khnv"],
    targetTier: 3,
    scenario:
      "Một người bệnh tỏ ra gay gắt khi thủ tục đối chiếu thông tin BHYT điện tử hoặc phạm vi quyền lợi chi trả không như kỳ vọng ban đầu, cho rằng phòng khám gây khó dễ cho người dân.",
    prompt: "Bạn sẽ ứng xử và giải thích như thế nào để vừa giữ chuẩn mực y đức văn minh vừa đảm bảo đúng quy định BHYT?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Chuẩn mực ứng xử trong lĩnh vực khám chữa bệnh & bảo hiểm y tế); QĐ 130/QĐ-BYT",
    levels: {
      1: "Giải thích ngắn gọn rằng đây là quy định chung của cơ quan Bảo hiểm xã hội trên hệ thống điện tử, nhân viên phòng khám chỉ thực hiện đúng nên không thể thay đổi.",
      2: "Giữ giọng đều đặn, đọc lại điều kiện hưởng BHYT hiện hành và hướng dẫn người bệnh liên hệ bộ phận thu ngân hoặc cơ quan bảo hiểm để hỏi thêm chi tiết.",
      3: "Lắng nghe trọn vẹn bức xúc mà không ngắt lời, công nhận sự lo lắng về chi phí rồi giải thích rõ ràng, minh bạch từng quyền lợi người bệnh đang được hưởng.",
      4: "Mời người bệnh trao đổi ở góc yên tĩnh hơn để hạ nhiệt căng thẳng, đối chiếu từng mục minh bạch trên hệ thống và phối hợp tổ BHYT/KHNV hướng dẫn phương án thuận lợi nhất.",
      5: "Giữ thái độ tôn trọng và công tâm, tháo gỡ vướng mắc BHYT minh bạch cùng tổ chuyên trách để bảo vệ quyền lợi chính đáng của người bệnh, đồng thời rút kinh nghiệm hướng dẫn từ sớm.",
    },
  },

  // ==================== TRỤC 3: MÔI TRƯỜNG Y TẾ VĂN MINH, TÔN TRỌNG ĐỒNG NGHIỆP & KỶ CƯƠNG ====================
  {
    key: "kh2009-mt-no-public-blame",
    domainCode: "C2",
    defaultScope: "adjacent",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Khi tiếp nhận một lượt người bệnh chuyển từ khu vực khác sang {position}, bạn nhận ra một thông tin hướng dẫn trước đó chưa khớp khiến người bệnh phải đi lại thêm một đoạn và tỏ ra không vui.",
    prompt: "Bạn sẽ xử lý với người bệnh và trao đổi lại với đồng nghiệp khu vực trước như thế nào để giữ môi trường làm việc văn minh?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Văn hóa công sở, đoàn kết & chuẩn mực ứng xử nội bộ); TT 07/2014/TT-BYT",
    levels: {
      1: "Giải thích ngay cho người bệnh hiểu rằng khu vực trước đã hướng dẫn chưa chính xác nên mình mới phải làm lại, để người bệnh không hiểu lầm trách nhầm vị trí của mình.",
      2: "Lặng lẽ điều chỉnh lại thủ tục cho người bệnh đi tiếp đúng quy trình mà không nhắc tới sai sót trước đó, nhưng cũng bỏ qua không phản hồi lại cho đồng nghiệp.",
      3: "Xin lỗi người bệnh vì sự bất tiện khi phải di chuyển thêm, ưu tiên xử lý gọn phần việc tại vị trí mình và nhắn tin riêng trao đổi nhẹ nhàng với đồng nghiệp để cùng lưu ý.",
      4: "Đặt trải nghiệm người bệnh lên trước bằng lời xin lỗi chân thành và hỗ trợ thuận tiện ngay, sau đó trao đổi riêng mang tính xây dựng với đồng nghiệp để thống nhất cách hướng dẫn.",
      5: "Xử lý êm đẹp cho người bệnh mà không đổ lỗi công khai, phối hợp đồng nghiệp rà soát điểm dễ nhầm giữa hai khâu và đề xuất câu hướng dẫn thống nhất cho cả nhóm.",
    },
  },
  {
    key: "kh2009-mt-emergency-calm-dignity",
    domainCode: "C3",
    defaultScope: "adjacent",
    onlyGroups: ["cap_cuu", "sinh_hieu", "phong_kham"],
    targetTier: 3,
    scenario:
      "Khi ê-kíp phải ưu tiên đưa ngay một người bệnh mệt nặng vào khu vực xử trí khẩn tại {position}, một khách đang chờ khám thường quy đứng dậy phản ứng lớn tiếng vì cho rằng bị chen ngang thiếu công bằng.",
    prompt: "Bạn sẽ điều phối và giao tiếp như thế nào để vừa giữ trọn an toàn cấp cứu vừa duy trì không khí ứng xử văn minh tại khu chờ?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Môi trường y tế văn minh, an toàn & chuẩn mực ứng xử); TT 07/2014/TT-BYT",
    levels: {
      1: "Nhắc lớn để vị khách đó hiểu ngay rằng ca cấp cứu đương nhiên phải được ưu tiên trước theo quy định của mọi cơ sở y tế, đề nghị mọi người trật tự ngồi chờ.",
      2: "Tập trung toàn bộ vào việc hỗ trợ ca ưu tiên trước, tạm thời chưa giải thích gì với khu chờ để tránh đôi co làm mất thời gian xử lý chuyên môn.",
      3: "Giữ bình tĩnh, nhanh chóng giải thích ngắn gọn rằng có người bệnh đang mệt nặng cần kiểm tra khẩn và cam kết sẽ tiếp tục đúng thứ tự ngay sau ít phút.",
      4: "Phân công rõ người hỗ trợ ca khẩn và người ra giải thích nhã nhặn với vị khách đang bức xúc, bày tỏ sự cảm ơn trước sự sẻ chia của mọi người trong sảnh chờ.",
      5: "Vừa bảo đảm phản ứng cấp cứu chuẩn mực vừa giữ an toàn tâm lý khu chờ bằng lời giải thích thấu cảm, thông báo lại tiến độ ngay khi ổn định và cập nhật quản lý nếu căng thẳng kéo dài.",
    },
  },
  {
    key: "kh2009-mt-khnv-culture-monitoring",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Phòng KHNV nhận được một góp ý từ hòm thư trải nghiệm người bệnh phản ánh giọng nói có phần gấp gáp của nhân viên tại một khu vực vào khung giờ cao điểm sáng thứ Hai.",
    prompt: "Với vai trò quản lý chuyên môn và chất lượng tại {position}, bạn sẽ tiếp cận và xử lý góp ý này như thế nào theo tinh thần văn hóa y tế xây dựng?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Giám sát văn hóa ứng xử, xây dựng môi trường y tế văn minh & nhân văn); TT 43/2018/TT-BYT",
    levels: {
      1: "Chuyển nguyên văn nội dung góp ý lên nhóm chung của toàn phòng khám ngay trong ngày để nhắc nhở chung mọi vị trí chú ý thái độ giao tiếp giờ cao điểm.",
      2: "Ghi nhận phản ánh vào sổ tổng hợp cuối tháng để báo cáo Ban Giám đốc, đồng thời chờ xem có thêm phản ánh tương tự nào nữa mới trao đổi với khu vực liên quan.",
      3: "Xác minh nhẹ nhàng bối cảnh khung giờ cao điểm hôm đó, trao đổi riêng với Điều dưỡng trưởng và nhân sự liên quan theo hướng lắng nghe nguyên nhân quá tải trước khi góp ý.",
      4: "Tiếp cận đa chiều không quy chụp: lắng nghe áp lực thực tế của nhân sự giờ cao điểm, cùng tìm giải pháp giảm ùn tắc và thống nhất kịch bản giao tiếp ngắn gọn, thân thiện.",
      5: "Biến góp ý người bệnh thành cơ hội cải tiến văn hóa phục vụ: trao đổi tôn trọng riêng tư, rà soát điều phối nhân lực khung giờ đông và nhân rộng mô hình ứng xử văn minh toàn phòng khám.",
    },
  },
  {
    key: "kh2009-mt-clean-civilized-space",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh", "ksk"],
    targetTier: 2,
    scenario:
      "Sau đợt khách đông liên tục buổi sáng tại {position}, bạn thấy mặt bàn thao tác còn nhiều vỏ giấy hướng dẫn, ghế chờ trước cửa hơi xô lệch và có chai nước bỏ quên của khách trước.",
    prompt: "Bạn sẽ chủ động duy trì hình ảnh không gian khám chữa bệnh xanh – sạch – đẹp – văn minh như thế nào trong nhịp làm việc bận rộn?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Mô hình cơ sở y tế xanh - sạch - đẹp - văn minh); TT 46/2026/TT-BYT",
    levels: {
      1: "Tiếp tục gọi lượt người bệnh tiếp theo vào phòng cho kịp giờ khám của bác sĩ, để đến cuối buổi sáng bộ phận vệ sinh tổng dọn lại toàn bộ một lượt.",
      2: "Gạt gọn đống giấy tờ sang một góc bàn thao tác cho đỡ vướng tay trước khi gọi khách mới, còn khu ghế chờ bên ngoài sẽ nhắn hộ lý thu dọn sau.",
      3: "Dành khoảng một phút giữa hai lượt khám thu dọn mặt bàn gọn gàng, bỏ rác đúng phân loại và báo hộ lý hỗ trợ chỉnh lại ghế chờ bên ngoài sạch đẹp.",
      4: "Giữ thói quen làm gọn ngay bề mặt làm việc theo tiêu chuẩn sạch đẹp – vô khuẩn, chủ động xếp lại vật dụng khu chờ và kiểm tra lối đi an toàn trước khi mời khách kế tiếp.",
      5: "Duy trì không gian khám chữa bệnh luôn gọn gàng, thân thiện theo chuẩn 5S suốt cả ca, phối hợp nhịp nhàng với hộ lý và lan tỏa thói quen giữ gìn môi trường văn minh cho đồng nghiệp.",
    },
  },

  // ==================== TRỤC 4: ĐIỀU DƯỠNG TỔNG QUÁT NGOÀI PHÒNG KHÁM (ẤM ÁP, NHÂN VĂN) ====================
  {
    key: "kh2009-ext-humanistic-calling",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 1,
    scenario:
      "Dù hiện tại không trực tiếp làm chuyên môn điều dưỡng trong phòng khám, một người quen biết bạn từng học ngành điều dưỡng đã tìm đến chia sẻ nỗi lo lắng về bệnh tật của người thân và hỏi lời khuyên gần gũi.",
    prompt: "Khoảnh khắc đồng hành đầy tính nhân văn ấy gợi mở cho bạn cách ứng xử và cảm nhận như thế nào về giá trị nghề điều dưỡng?",
    sourceRef: "Kế hoạch 2009/KH-BYT (28/10/2026 — Chuẩn mực con người Việt Nam nghĩa tình, nhân văn & giá trị y đức ngành Y tế)",
    levels: {
      1: "Khéo léo từ chối trao đổi sâu vì lâu rồi không trực tiếp làm nghề nên sợ nói chưa sát, khuyên họ nên đến thẳng bệnh viện gặp bác sĩ chuyên khoa.",
      2: "Nghe nhanh câu chuyện rồi gửi họ vài đường link bài viết y khoa phổ thông để gia đình tự đọc tham khảo thêm trước khi đi khám chính thức.",
      3: "Dành thời gian lắng nghe chân thành để họ vơi bớt lo âu, chia sẻ những lưu ý chăm sóc cơ bản an toàn và khuyên họ đưa người thân đi khám đúng chuyên khoa.",
      4: "Lắng nghe thấu cảm với sự ấm áp của người có nền tảng điều dưỡng, giúp gia đình hệ thống lại các câu hỏi cần trao đổi với bác sĩ để buổi khám hiệu quả và an tâm hơn.",
      5: "Đồng hành bằng trọn vẹn sự nghĩa tình và trách nhiệm đúng ranh giới chuyên môn, nhận ra giá trị nhân văn sâu sắc của nghề điều dưỡng luôn hiện hữu và nuôi dưỡng niềm tự hào nghề nghiệp.",
    },
  },
];
