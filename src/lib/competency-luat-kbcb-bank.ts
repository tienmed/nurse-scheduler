import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 14 tình huống SJT chuẩn 5 bậc Patricia Benner tích hợp
 * Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (Văn bản hợp nhất số 214/2026/VBHN-LQ-VPQH,
 * xác thực ngày 23/12/2026 — hợp nhất Luật Quy hoạch 112/2025/QH15, Luật Dân số 113/2025/QH15
 * và Luật số 54/2026/QH16 hiệu lực 01/03/2027).
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Ranh giới nghiệp vụ 12 nhóm vị trí ngoại trú (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 2. Cân bằng độ dài 5 phương án (~20–32 từ/lựa chọn), giọng điệu trung lập chuyên nghiệp, không lộ đáp án đúng nhất.
 * 3. Tách riêng tình huống ấm áp, nhân văn cho nhóm Điều dưỡng Tổng quát (dieu_duong_tong_quat), không hỏi quy trình nội bộ.
 */
export const LUAT_KBCB_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== NHÓM I: QUYỀN & NGHĨA VỤ NGƯỜI BỆNH (ĐIỀU 8–18, 69) ====================
  {
    key: "kbcb-d10-privacy-records",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "phong_kham", "sieu_am", "sinh_hieu"],
    targetTier: 2,
    scenario:
      "Trong ca làm việc tại {position}, một người tự xưng là người nhà gọi điện đề nghị bạn đọc giúp kết quả khám và chẩn đoán gần nhất của người bệnh trưởng thành, nhưng không có giấy ủy quyền hay xác nhận từ người bệnh.",
    prompt:
      "Bạn sẽ xử lý yêu cầu cung cấp thông tin này như thế nào để bảo đảm quyền bí mật riêng tư theo Luật Khám bệnh, chữa bệnh?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 10 khoản 2 & Điều 69 khoản 2, 4",
    levels: {
      1: "Kiểm tra họ tên và ngày sinh người bệnh trên hệ thống, nếu người gọi trả lời khớp thông tin cơ bản thì đọc nhanh kết quả chung để họ yên tâm theo dõi.",
      2: "Từ chối đọc chi tiết kết quả qua điện thoại vì khó xác minh danh tính, đồng thời nhắn người gọi bảo người bệnh trực tiếp gọi lại hoặc đến nhận kết quả sau.",
      3: "Giải thích lịch sự rằng thông tin hồ sơ bệnh án được giữ bí mật theo quy định pháp luật và chỉ cung cấp khi có sự đồng ý hoặc ủy quyền hợp lệ của người bệnh.",
      4: "Giải thích nhẹ nhàng quy định bảo mật thông tin đời tư, hướng dẫn quy trình người bệnh tự tra cứu hoặc làm văn bản ủy quyền hợp lệ để được cấp tóm tắt hồ sơ.",
      5: "Ứng xử chuẩn mực bảo vệ tuyệt đối bí mật hồ sơ bệnh án, hướng dẫn kênh tiếp nhận yêu cầu đúng luật và ghi nhận tình huống nhắc đồng nghiệp thống nhất quy tắc xác minh.",
    },
  },
  {
    key: "kbcb-d12-cost-record-summary",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "khnv"],
    targetTier: 2,
    scenario:
      "Sau lượt khám ngoại trú, một người bệnh đến liên hệ tại {position} với thái độ băn khoăn, đề nghị được xem lại bản tóm tắt hồ sơ khám và giải thích chi tiết từng khoản chi phí dịch vụ đã thanh toán.",
    prompt:
      "Bạn sẽ tiếp nhận và giải quyết đề nghị của người bệnh như thế nào theo đúng quyền được cung cấp thông tin?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 12 & Điều 69 khoản 4 điểm d",
    levels: {
      1: "Giải thích ngắn gọn rằng bảng kê chi phí đã in sẵn trên biên lai thu ngân, đề nghị người bệnh tự xem lại từng dòng và liên hệ bộ phận tài chính nếu còn thắc mắc.",
      2: "Tiếp nhận yêu cầu của người bệnh, hướng dẫn họ viết đơn đề nghị gửi lại quầy rồi hẹn quay lại sau vài ngày khi bộ phận hành chính hoàn tất đối chiếu hồ sơ.",
      3: "Lắng nghe cầu thị, đối chiếu công khai từng khoản dịch vụ đã thu với bảng giá niêm yết và hướng dẫn người bệnh làm yêu cầu bằng văn bản để nhận tóm tắt hồ sơ.",
      4: "Giải thích minh bạch từng khoản chi phí bằng ngôn ngữ dễ hiểu, hỗ trợ người bệnh hoàn thiện yêu cầu văn bản cấp tóm tắt hồ sơ bệnh án và báo rõ mốc thời gian trả.",
      5: "Đáp ứng đầy đủ quyền được giải thích chi phí và cung cấp tóm tắt hồ sơ đúng thủ tục, kiểm tra lại các mục dễ gây hiểu nhầm để góp ý cải thiện bảng kê rõ ràng hơn.",
    },
  },
  {
    key: "kbcb-d13-refuse-treatment-written",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "cap_cuu", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Tại {position}, sau khi bác sĩ đã tư vấn rõ nguy cơ nếu không theo dõi hoặc thực hiện kỹ thuật cần thiết, người bệnh trưởng thành tỉnh táo vẫn cương quyết từ chối và muốn rời khỏi phòng khám ngay.",
    prompt:
      "Bạn sẽ phối hợp xử lý tình huống người bệnh từ chối khám bệnh, chữa bệnh này như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 13 khoản 1–2",
    levels: {
      1: "Tôn trọng quyết định của người bệnh và để họ ra về ngay để tránh tranh cãi kéo dài, sau đó ghi ngắn gọn vào sổ theo dõi là người bệnh tự ý bỏ về.",
      2: "Cố gắng thuyết phục thêm rằng việc ra về rất nguy hiểm, nếu người bệnh vẫn kiên quyết thì báo miệng lại cho bác sĩ biết và nhắc họ sớm quay lại khi mệt.",
      3: "Giữ thái độ điềm tĩnh, báo ngay bác sĩ khám để giải thích lại lần cuối và hướng dẫn người bệnh ký cam kết tự chịu trách nhiệm bằng văn bản trước khi rời đi.",
      4: "Phối hợp cùng bác sĩ xác nhận người bệnh đã hiểu rõ rủi ro, hoàn thiện đầy đủ văn bản cam kết từ chối lưu hồ sơ và dặn dò dấu hiệu cảnh báo cần tái khám gấp.",
      5: "Bảo đảm trọn vẹn quyền từ chối đi kèm cam kết pháp lý bằng văn bản lưu hồ sơ, cung cấp hướng dẫn an toàn khi về nhà và thống nhất quy trình xử lý chuẩn trong ê-kíp.",
    },
  },
  {
    key: "kbcb-d15-minor-representative",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "phong_kham", "thu_thuat", "ksk"],
    targetTier: 3,
    scenario:
      "Một học sinh dưới 18 tuổi đến khám tại {position} cùng một người lớn tự nhận là hàng xóm đi cùng; bác sĩ dự kiến chỉ định một kỹ thuật có xâm lấn nhẹ cần xác nhận đồng ý trước khi thực hiện.",
    prompt:
      "Bạn sẽ rà soát tư cách người đại diện của người bệnh như thế nào trước khi tiến hành bước tiếp theo?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 8 & Điều 15",
    levels: {
      1: "Mời người hàng xóm đi cùng ký xác nhận thay vào phiếu đồng ý thủ thuật để kịp thực hiện sớm cho cháu nhỏ, đồng thời ghi lại số điện thoại của họ vào hồ sơ.",
      2: "Tạm dừng làm thủ thuật và đề nghị người đi cùng tự gọi điện hỏi ý kiến cha mẹ cháu bé, nếu cha mẹ đồng ý qua điện thoại thì tiếp tục tiến hành theo lịch.",
      3: "Giải thích nhẹ nhàng quy định về người đại diện hợp pháp cho người chưa thành niên, tạm hoãn kỹ thuật chưa cấp cứu và báo bác sĩ để liên hệ cha mẹ hoặc người giám hộ.",
      4: "Kiểm tra giấy tờ xác định người đại diện hợp pháp theo đúng luật, phối hợp bác sĩ trao đổi với cha mẹ hoặc người giám hộ trước khi thực hiện và lưu xác nhận đầy đủ.",
      5: "Tuân thủ chặt chẽ quy định về người đại diện hợp pháp cho nhóm yếu thế, bảo đảm an toàn chờ đợi cho trẻ và đề xuất quy trình sàng lọc tư cách đại diện ngay từ khâu đầu.",
    },
  },

  // ==================== NHÓM II: HÀNH VI BỊ CẤM, QUYỀN & NGHĨA VỤ NGƯỜI HÀNH NGHỀ ====================
  {
    key: "kbcb-d34-fetal-sex-prohibition",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am", "san_phu"],
    targetTier: 2,
    scenario:
      "Trong buổi siêu âm thai định kỳ tại {position}, sau khi bác sĩ đã kết thúc phần chuyên môn, người nhà thai phụ kéo riêng bạn lại nài nỉ tiết lộ giới tính thai nhi và bóng gió gia đình muốn cân nhắc giữ thai theo giới tính.",
    prompt:
      "Bạn sẽ ứng xử ra sao trước yêu cầu này theo quy định hiện hành của Luật Khám bệnh, chữa bệnh?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 34 khoản 1 điểm d (Luật Dân số 113/2025/QH15, hiệu lực 01/07/2026)",
    levels: {
      1: "Nói tránh rằng mình không nhìn rõ màn hình siêu âm để họ khỏi gặng hỏi thêm, rồi hướng dẫn thai phụ ra ngoài nhận phiếu kết quả như thường lệ.",
      2: "Từ chối khéo rằng phòng khám không cho phép điều dưỡng trả lời thông tin này và khuyên người nhà nếu muốn biết thì tự trao đổi riêng lại với bác sĩ siêu âm.",
      3: "Từ chối rõ ràng nhưng tôn trọng, giải thích rằng pháp luật nghiêm cấm hành vi thông báo, tiết lộ giới tính thai nhi để phá thai và người vi phạm sẽ bị đình chỉ hành nghề.",
      4: "Giữ thái độ điềm tĩnh, giải thích rõ quy định pháp luật và đạo đức nghề nghiệp, đồng thời chuyển trọng tâm tư vấn sang sức khỏe thai nhi và báo bác sĩ nắm tình huống.",
      5: "Kiên quyết giữ vững chuẩn mực pháp lý và đạo đức nghề nghiệp với thái độ thấu cảm, bảo vệ tâm lý thai phụ và phối hợp ê-kíp ghi nhận hỗ trợ tư vấn tiền sản an toàn.",
    },
  },
  {
    key: "kbcb-d07-record-integrity",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "ecg", "noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Cuối buổi sáng tại {position}, bạn phát hiện một chỉ số theo dõi mình vừa ghi tay vào phiếu khám ngoại trú bị nhầm chữ số so với kết quả đo thực tế trên thiết bị, trong khi hồ sơ giấy và điện tử có giá trị pháp lý ngang nhau.",
    prompt:
      "Bạn sẽ xử lý sai sót ghi chép hồ sơ bệnh án này như thế nào để bảo đảm tính trung thực và hợp pháp?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 7 khoản 10 & Điều 69 khoản 1",
    levels: {
      1: "Dùng bút xóa phủ gọn chữ số ghi nhầm rồi viết đè lại giá trị đúng cho phiếu khám được sạch sẽ, sau đó cập nhật lại số đúng lên phần mềm phòng khám.",
      2: "Rút tờ phiếu cũ bỏ đi và chép lại nguyên một tờ phiếu mới có chỉ số đúng để hồ sơ trông ngay ngắn, tránh bị bộ phận kiểm tra hồ sơ nhắc nhở.",
      3: "Gạch ngang một đường rõ ràng qua chữ số nhầm sao cho vẫn đọc được nội dung cũ, ghi số đúng bên cạnh, ký ghi rõ họ tên, thời điểm sửa và đồng bộ lại trên bản điện tử.",
      4: "Chỉnh sửa minh bạch đúng quy chuẩn không tẩy xóa trên cả bản giấy và điện tử, báo bác sĩ khám kiểm tra lại nếu chỉ số ảnh hưởng quyết định lâm sàng.",
      5: "Thực hiện đính chính minh bạch đúng pháp lý hồ sơ bệnh án, đối chiếu lại ảnh hưởng lâm sàng với bác sĩ và rà soát thao tác nhập liệu để giảm nhầm lẫn giờ cao điểm.",
    },
  },
  {
    key: "kbcb-d22-d36-practice-registration-khnv",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Tại {position}, khi rà soát nhân sự chuẩn bị xếp lịch tháng tới, bạn phát hiện một nhân sự chuyên môn mới ký hợp đồng thỉnh giảng đang đăng ký hành nghề trùng khung giờ với một cơ sở khác và sắp đến hạn cập nhật kiến thức y khoa liên tục.",
    prompt:
      "Bạn sẽ tham mưu và xử lý hồ sơ đăng ký hành nghề, cập nhật kiến thức y khoa liên tục này như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 22, Điều 36 khoản 1 & Điều 38",
    levels: {
      1: "Tạm xếp lịch làm việc cho nhân sự trước để đáp ứng nhu cầu khám bệnh, đồng thời nhắc họ tự sắp xếp lại thời gian với cơ sở kia và bổ sung chứng nhận sau.",
      2: "Ghi chú tình trạng trùng lịch vào bảng theo dõi nội bộ của phòng và chờ đến đợt rà soát nhân sự định kỳ cuối quý mới tổng hợp báo cáo lãnh đạo xử lý.",
      3: "Chưa bố trí lịch hành nghề trong khung giờ bị trùng, yêu cầu điều chỉnh thống nhất thời gian không trùng lặp, lập văn bản đăng ký hành nghề bổ sung và nhắc hoàn tất CME.",
      4: "Tham mưu Ban Giám đốc tạm ngưng phân công khung giờ trùng, thực hiện đăng ký thay đổi người hành nghề đúng thời hạn và thiết lập nhắc lộ trình cập nhật kiến thức y khoa liên tục.",
      5: "Xử lý triệt để tuân thủ nguyên tắc không trùng giờ đăng ký hành nghề và nghĩa vụ CME, đồng thời chuẩn hóa bảng kiểm tra chéo hồ sơ pháp lý trước mọi quyết định xếp lịch.",
    },
  },
  {
    key: "kbcb-d40-d43-workplace-safety-threat",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "cap_cuu", "sinh_hieu", "phong_kham"],
    targetTier: 3,
    scenario:
      "Tại {position}, một thân nhân người bệnh bức xúc vì thời gian chờ lâu đã đập bàn, văng tục và tiến sát đe dọa trực tiếp đến an toàn thân thể của bạn khi bạn đang làm nhiệm vụ.",
    prompt:
      "Bạn sẽ xử lý tình huống mất an ninh trật tự và bảo vệ an toàn hành nghề này như thế nào theo quy định của Luật?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 40 khoản 3, Điều 43 khoản 3 & Điều 114 khoản 2",
    levels: {
      1: "Cố đứng tại chỗ tranh luận giải thích lớn tiếng lại để chứng minh mình làm đúng quy trình và yêu cầu người nhà phải tôn trọng nhân viên y tế.",
      2: "Im lặng chịu đựng tiếp tục làm việc để tránh làm lớn chuyện ảnh hưởng các khách hàng xung quanh, chờ đến khi thân nhân tự nguôi giận rồi mới báo lại đồng nghiệp.",
      3: "Giữ khoảng cách an toàn, tạm rời khỏi vị trí bị đe dọa theo quyền bảo đảm an toàn hành nghề và báo ngay người trực lãnh đạo, bộ phận bảo vệ hỗ trợ can thiệp.",
      4: "Tạm lùi về khu vực an toàn, kích hoạt cảnh báo an ninh báo lãnh đạo trực và công an địa phương nếu đe dọa leo thang, đồng thời bảo đảm người bệnh khác không bị hoảng loạn.",
      5: "Thực thi đúng quyền tạm rời vị trí khi bị đe dọa, báo ngay lãnh đạo và công an theo luật, bảo đảm an toàn người bệnh xung quanh rồi rút kinh nghiệm.",
    },
  },
  {
    key: "kbcb-d42-d71-incident-protection",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "cap_cuu", "noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Một đồng nghiệp tại {position} rất hoang mang vì xảy ra phản ứng bất lợi ngoài ý muốn sau một kỹ thuật dù đã làm đúng quy trình, và lo ngại thông tin chưa kiểm chứng sẽ bị đồn thổi quy kết lỗi cá nhân.",
    prompt:
      "Bạn sẽ hỗ trợ đồng nghiệp và phối hợp xử lý sự cố y khoa này theo tinh thần Luật Khám bệnh, chữa bệnh như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 7 khoản 21, Điều 42 & Điều 71",
    levels: {
      1: "Khuyên đồng nghiệp tạm giữ kín sự việc trong phạm vi phòng mình để tránh ảnh hưởng thi đua, nếu người bệnh không phản ánh thêm thì không cần lập báo cáo.",
      2: "Động viên đồng nghiệp yên tâm chờ xem phản ứng của gia đình người bệnh trong vài ngày tới, khi nào có khiếu nại chính thức mới báo cáo lãnh đạo và viết giải trình.",
      3: "Trấn an đồng nghiệp rằng người hành nghề làm đúng quy định được pháp luật bảo vệ, đồng thời hỗ trợ báo cáo sự cố y khoa trung thực để phân tích nguyên nhân phòng ngừa tái diễn.",
      4: "Phối hợp ghi nhận diễn biến khách quan, hỗ trợ đồng nghiệp hoàn thiện báo cáo sự cố theo văn hóa không đổ lỗi và nhắc tập thể không lan truyền thông tin quy kết khi chưa có kết luận.",
      5: "Đồng hành bảo vệ quyền lợi hợp pháp của đồng nghiệp theo quy định, thúc đẩy báo cáo minh bạch và cùng ê-kíp đề xuất giải pháp phòng ngừa tái diễn sự cố y khoa hệ thống.",
    },
  },

  // ==================== NHÓM III: CHUYÊN MÔN KỸ THUẬT NGOẠI TRÚ (ĐIỀU 61, 66, 74) ====================
  {
    key: "kbcb-d61-emergency-priority",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu", "sinh_hieu", "ecg"],
    targetTier: 2,
    scenario:
      "Tại {position}, một người bệnh mới bước vào đột ngột vã mồ hôi lạnh, khó thở và choáng váng nặng nhưng chưa kịp đăng ký thông tin hành chính hay đóng tạm ứng dịch vụ.",
    prompt:
      "Bạn sẽ hành động như thế nào để tuân thủ nguyên tắc cấp cứu trong Luật Khám bệnh, chữa bệnh?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 7 khoản 2 & Điều 61",
    levels: {
      1: "Nhờ người đi cùng chạy nhanh ra quầy tiếp nhận làm phiếu ưu tiên và xuất mã hồ sơ trước để bác sĩ có hồ sơ trên máy ngay khi vào khám.",
      2: "Đỡ người bệnh ngồi nghỉ tại ghế chờ, lấy nước ấm cho uống rồi gọi điện hỏi quầy tiếp nhận xem có thể mở mã khám khẩn cho trường hợp này hay không.",
      3: "Tiếp nhận ưu tiên cấp cứu ngay không chờ thủ tục hành chính, đặt người bệnh tư thế an toàn, đánh giá dấu hiệu sinh tồn tức thì và báo động bác sĩ cấp cứu hỗ trợ.",
      4: "Khởi động xử trí cấp cứu lập tức theo quy trình, theo dõi sát mạch, huyết áp, SpO2 phối hợp bác sĩ và phân công đồng nghiệp hỗ trợ hoàn thiện thủ tục hành chính song song.",
      5: "Bảo đảm nguyên tắc không trì hoãn cấp cứu vì thủ tục hay chi phí, điều phối nhịp nhàng sơ cứu với bác sĩ và bàn giao thông tin súc tích khi cần chuyển tuyến.",
    },
  },
  {
    key: "kbcb-d66-nursing-care-process",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "san_phu"],
    targetTier: 2,
    scenario:
      "Tại {position}, một người bệnh cao tuổi đến chăm sóc vết thương ngoại trú sau tiểu phẫu cho biết ở nhà sống một mình, hay quên lịch thay băng và lo lắng không biết dấu hiệu nào cần quay lại khám sớm.",
    prompt:
      "Bạn sẽ triển khai hoạt động chăm sóc người bệnh theo đúng nội dung chuyên môn của Điều 66 như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 66 khoản 2",
    levels: {
      1: "Thực hiện thay băng đúng kỹ thuật vô khuẩn theo chỉ định của bác sĩ, sau đó đưa lại sổ khám và dặn người bệnh nhớ quay lại tái khám đúng ngày hẹn.",
      2: "Thay băng cẩn thận theo y lệnh và dặn dò miệng các bước giữ khô vết thương ở nhà, khuyên người bệnh nên nhờ hàng xóm nhắc ngày quay lại cắt chỉ.",
      3: "Đánh giá tình trạng vết thương và nhu cầu hỗ trợ tại nhà, thực hiện kỹ thuật chăm sóc đúng quy trình rồi hướng dẫn chậm rãi cách tự theo dõi và dấu hiệu cần khám lại.",
      4: "Xác định rõ nhu cầu chăm sóc của người bệnh sống một mình, thực hiện thay băng chuẩn vô khuẩn, viết giấy dặn dò chữ to dễ nhớ và kiểm tra lại mức độ hiểu của người bệnh.",
      5: "Thực hiện trọn vẹn quy trình nhận định, can thiệp chăm sóc, giáo dục tự theo dõi bằng công cụ trực quan dễ nhớ và đánh giá đáp ứng để đề xuất kênh nhắc hẹn phù hợp người cao tuổi.",
    },
  },
  {
    key: "kbcb-d74-infection-control-advice",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "noi_soi_tmh", "san_phu"],
    targetTier: 2,
    scenario:
      "Trong khung giờ đông khách tại {position}, một người bệnh ho nhiều, tháo khẩu trang khi trao đổi và thân nhân đi cùng đặt túi đồ cá nhân lên bề mặt khu vực chuẩn bị dụng cụ sạch.",
    prompt:
      "Bạn sẽ thực hiện trách nhiệm kiểm soát nhiễm khuẩn và tư vấn cho người bệnh, thân nhân như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 74 khoản 1–2; TT 16/2018/TT-BYT",
    levels: {
      1: "Nhanh chóng hoàn tất lượt khám để người bệnh rời phòng sớm, sau khi họ ra ngoài mới lau khử khuẩn lại bề mặt bàn dụng cụ và rửa tay sát khuẩn.",
      2: "Nhắc ngắn gọn người nhà cất túi đồ xuống ghế và đề nghị người bệnh đeo lại khẩu trang để giữ vệ sinh chung cho phòng khám trong lúc chờ bác sĩ.",
      3: "Lịch sự cung cấp khẩu trang sạch, hướng dẫn người nhà đặt đồ đúng vị trí quy định, khử khuẩn ngay bề mặt bị chạm và thực hiện vệ sinh tay chuẩn trước khi chăm sóc.",
      4: "Giải thích nhẹ nhàng lợi ích phòng lây nhiễm chéo cho chính người bệnh và gia đình, xử lý vô khuẩn bề mặt tức thì và kiểm tra lại nguồn cung dung dịch sát khuẩn trong phòng.",
      5: "Kết hợp thực hành phòng ngừa chuẩn nghiêm ngặt với tư vấn kiểm soát nhiễm khuẩn dễ hiểu cho người bệnh và thân nhân, đồng thời đề xuất dán nhãn phân tách rõ vùng sạch trong phòng.",
    },
  },

  // ==================== NHÓM IV: THIẾT BỊ Y TẾ & ĐẠO ĐỨC NHÂN VĂN ====================
  {
    key: "kbcb-d113-medical-device-lifecycle",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["sieu_am", "ecg", "sinh_hieu", "noi_soi_tmh", "khnv"],
    targetTier: 3,
    scenario:
      "Khi kiểm tra đầu tuần tại {position}, bạn nhận thấy tem kiểm định hiệu chuẩn trên một thiết bị y tế dùng hằng ngày sắp hết hạn trong vài ngày tới và nhật ký bảo dưỡng định kỳ tháng trước chưa cập nhật đầy đủ.",
    prompt:
      "Bạn sẽ xử lý việc quản lý, kiểm định và bảo dưỡng thiết bị y tế này như thế nào theo quy định hiện hành?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 113 khoản 3 (lưu ý sửa đổi theo Luật 54/2026/QH16 hiệu lực 01/03/2027)",
    levels: {
      1: "Thấy thiết bị vẫn đo ổn định nên tiếp tục sử dụng hết tuần cho kịp lịch khám, đến cuối tháng sẽ ghi bổ sung vào nhật ký và báo bộ phận vật tư xem xét.",
      2: "Ghi nhắc vào sổ bàn giao ca để đồng nghiệp cùng lưu ý ngày hết hạn tem kiểm định, chờ bộ phận kỹ thuật định kỳ xuống kiểm tra rồi báo trực tiếp.",
      3: "Báo ngay bộ phận quản lý thiết bị y tế và lãnh đạo để lập kế hoạch hiệu chuẩn trước ngày hết hạn, đồng thời rà soát bổ sung đầy đủ nhật ký vận hành, bảo dưỡng.",
      4: "Chủ động gửi cảnh báo hạn kiểm định kèm phương án thiết bị dự phòng để không dùng máy quá hạn, đối chiếu hồ sơ nguồn gốc và nhật ký bảo trì theo đúng hướng dẫn nhà sản xuất.",
      5: "Triển khai xử lý kịp thời không để gián đoạn an toàn chuyên môn, hoàn thiện hồ sơ truy xuất và bảo dưỡng thiết bị, đồng thời đề xuất lịch nhắc tự động trước hạn kiểm định toàn phòng khám.",
    },
  },
  {
    key: "kbcb-d10-d44-humanistic-ethics",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 1,
    scenario:
      "Trong một buổi chia sẻ cộng đồng về chăm sóc sức khỏe, bạn gặp một người lớn tuổi có hoàn cảnh khó khăn tỏ ra rụt rè, ngại đặt câu hỏi vì sợ làm phiền nhân viên y tế và lo bị đánh giá khi không hiểu rõ bệnh tình của mình.",
    prompt:
      "Từ nền tảng đào tạo điều dưỡng và tinh thần tôn trọng quyền người bệnh, bạn sẽ đồng hành cùng họ như thế nào?",
    sourceRef:
      "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (VBHN 214/2026/VBHN-LQ-VPQH) — Điều 10 khoản 1, 3 & Điều 44",
    levels: {
      1: "Đưa cho bác tờ rơi hướng dẫn chăm sóc sức khỏe cơ bản và khuyên bác cứ mang sổ khám đến cơ sở y tế gần nhất để được bác sĩ giải đáp đầy đủ.",
      2: "Hỏi thăm ngắn gọn xem bác đang lo lắng vấn đề gì nhất, trả lời vài ý chính dễ nhớ rồi động viên bác yên tâm theo dõi thêm tại nhà.",
      3: "Chủ động ngồi ngang tầm mắt, lắng nghe kiên nhẫn không phán xét, giải thích bằng từ ngữ đời thường và khuyến khích bác tự tin hỏi rõ mọi băn khoăn khi đi khám.",
      4: "Tạo không gian trò chuyện ấm áp, tôn trọng tuyệt đối hoàn cảnh của bác, giúp bác ghi ra giấy các câu hỏi quan trọng để mang theo khi gặp nhân viên y tế.",
      5: "Thể hiện trọn vẹn sự tôn trọng và thấu cảm nghề điều dưỡng, giúp bác gỡ bỏ tâm lý e ngại, hướng dẫn tự chăm sóc và kết nối kênh hỗ trợ tin cậy.",
    },
  },
];
