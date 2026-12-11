import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 12 tình huống SJT chuẩn 5 bậc Patricia Benner lồng ghép 2 tài liệu ICN Policy Brief 2026:
 * - Advancing Competency-Based Education in Nursing (ICN, Nov 2026)
 * - Nursing Education Faculty Shortage (ICN, Jul 2026)
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Ranh giới nghiệp vụ 11 nhóm vị trí ngoại trú (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 2. Cân bằng độ dài 5 phương án (~20–32 từ/lựa chọn), giọng điệu trung lập chuyên nghiệp, không lộ đáp án đúng nhất.
 * 3. Riêng nhóm dieu_duong_tong_quat giữ tông giọng ấm áp, nhân văn, truyền cảm hứng, không hỏi quy trình nội bộ phòng khám.
 */
export const ICN_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // 1. CBE: Tư duy phản biện & ra quyết định lâm sàng (from knowing to doing)
  {
    key: "icn-cbe-clinical-reasoning",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 2,
    scenario:
      "Trong ca làm việc tại {position}, bạn tiếp nhận người bệnh có biểu hiện hơi khác thường so với các ca quen thuộc hằng ngày dù các thông số ban đầu trên phiếu chưa vượt ngưỡng cảnh báo đỏ rõ rệt.",
    prompt: "Bạn sẽ vận dụng tư duy phản biện lâm sàng theo tinh thần năng lực thực hành (CBE) như thế nào?",
    sourceRef: "ICN Policy Brief (11/2026) — Advancing CBE: Tư duy phản biện & ra quyết định lâm sàng (from knowing to doing)",
    levels: {
      1: "Thực hiện đầy đủ các bước quy trình cơ bản theo đúng phiếu chỉ định ban đầu rồi chuyển tiếp lượt khám để giữ đúng tiến độ chung của ca trực.",
      2: "Ghi nhận lại biểu hiện bất thường vào phiếu theo dõi, dặn người bệnh nếu thấy khó chịu hơn thì báo lại nhân viên y tế gần nhất kiểm tra.",
      3: "Dừng lại vài giây quan sát kỹ sắc mặt, hỏi thêm triệu chứng đi kèm và tiền sử bệnh để kiểm chứng lại nhận định trước khi tiếp tục bước kế tiếp.",
      4: "Đối chiếu biểu hiện thực tế với tiền sử và chỉ số nền, chủ động trao đổi ngắn gọn theo SBAR với bác sĩ phụ trách để cùng đánh giá nguy cơ sớm.",
      5: "Tổng hợp nhanh dấu hiệu lâm sàng tinh tế với bối cảnh nguy cơ của người bệnh, ưu tiên phương án theo dõi an toàn và chia sẻ lại bài học nhận diện sớm cùng nhóm.",
    },
  },

  // 2. CBE: Đánh giá định hình (Formative Assessment) & tự đánh giá năng lực
  {
    key: "icn-cbe-formative-feedback",
    domainCode: "C2",
    defaultScope: "primary",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Sau một tuần làm việc có nhiều tình huống mới tại {position}, bạn xem lại phản hồi chuyên môn từ đồng nghiệp và kết quả tự đánh giá trên biểu đồ năng lực cá nhân, nhận thấy có một mảng kỹ năng mình xử lý chưa thật trôi chảy.",
    prompt: "Bạn sẽ đón nhận và chuyển hóa thông tin đánh giá định hình này theo hướng nào?",
    sourceRef: "ICN Policy Brief (11/2026) — Formative Evaluation & Self-Assessment (Lockyer et al., 2017)",
    levels: {
      1: "Ghi nhớ nhanh nhận xét đó trong đầu để lần sau chú ý hơn, còn hiện tại vẫn ưu tiên tập trung hoàn thành tốt khối lượng công việc hằng ngày.",
      2: "Xem lại điểm được góp ý xem có phù hợp với bối cảnh ca trực hôm đó không, rồi tự điều chỉnh dần khi gặp lại tình huống tương tự.",
      3: "Dành ít phút đối chiếu lại quy trình chuẩn của mảng kỹ năng đó và ghi chú 1–2 bước cụ thể mình muốn làm chắc tay hơn trong tuần tới.",
      4: "Chủ động trao đổi ngắn với đồng nghiệp có kinh nghiệm hoặc quản lý để xin góc nhìn thực tế, đồng thời áp dụng ngay vào các ca phù hợp để tự kiểm chứng.",
      5: "Biến phản hồi định hình thành mục tiêu rèn luyện cụ thể theo từng tuần, chủ động theo dõi tiến bộ qua các ca thực tế và cởi mở chia sẻ kinh nghiệm rút ra với nhóm.",
    },
  },

  // 3. CBE: Mô phỏng lâm sàng ngắn (Mini-simulation / OSCE)
  {
    key: "icn-cbe-mini-simulation",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 3,
    scenario:
      "Phòng khám dự kiến tổ chức buổi diễn tập mô phỏng ngắn 15 phút cuối giờ cho một tình huống ít gặp nhưng rủi ro cao (như xử trí phản vệ hoặc sự cố thiết bị đột xuất) liên quan trực tiếp đến {position}.",
    prompt: "Bạn sẽ tham gia và tận dụng hoạt động diễn tập mô phỏng này như thế nào?",
    sourceRef: "ICN Policy Brief (11/2026) — Simulation-Based Competency Assessment (Buléon et al., 2022; Leong, 2023)",
    levels: {
      1: "Tham dự đầy đủ theo lịch phân công, quan sát các anh chị có kinh nghiệm thao tác mẫu để nắm lại trình tự các bước cơ bản theo quy trình.",
      2: "Lắng nghe phần hướng dẫn, ghi chép lại các mốc quan trọng cần nhớ và đặt câu hỏi nếu có chi tiết nào chưa rõ trong tài liệu chuẩn.",
      3: "Chủ động xung phong thực hành thử vai trò của vị trí mình phụ trách để kiểm chứng phản xạ thực tế và nhận góp ý trực tiếp ngay tại chỗ.",
      4: "Tham gia nhập vai sát thực tế mặt bằng phòng khám, chú ý các điểm dễ vướng khi phối hợp liên vị trí để cùng nhóm chỉnh lại thao tác mượt mà hơn.",
      5: "Chủ động đề xuất các tình huống sát thực tế phát sinh gần đây, cùng đồng nghiệp rút gọn bảng kiểm thao tác nhanh và lan tỏa tinh thần luyện tập định kỳ không áp lực.",
    },
  },

  // 4. CBE: Chăm sóc phối hợp đa chuyên ngành (Collaborative & Team-based Care)
  {
    key: "icn-cbe-team-based-care",
    domainCode: "C2",
    defaultScope: "adjacent",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Một người bệnh lớn tuổi có nhiều vấn đề phối hợp cần đi qua nhiều bộ phận khác nhau trong cùng buổi khám, khiến thông tin giữa {position} và các bộ phận liên quan có nguy cơ bị hiểu lệch hoặc lặp thao tác.",
    prompt: "Bạn sẽ phối hợp đa chuyên ngành như thế nào để hành trình người bệnh liền mạch nhất?",
    sourceRef: "ICN Policy Brief (11/2026) — Policy Consideration #8: Collaborative & Team-Based Care",
    levels: {
      1: "Hoàn thành chính xác phần nhiệm vụ thuộc phạm vi của mình tại {position}, rồi hướng dẫn người bệnh cầm đầy đủ giấy tờ sang bộ phận tiếp theo.",
      2: "Ghi chú ngắn gọn các thông tin cần lưu ý vào phiếu chuyển để bộ phận kế tiếp khi tiếp nhận sẽ tự đọc và nắm bắt tình trạng người bệnh.",
      3: "Chủ động gọi điện thoại nội bộ hoặc trao đổi ngắn theo SBAR với bộ phận kế tiếp để thống nhất thông tin trước khi hướng dẫn người bệnh di chuyển.",
      4: "Làm rõ vai trò từng bộ phận trong chuỗi chăm sóc ca bệnh này, xác nhận hai chiều điểm cần ưu tiên và thông báo rõ lộ trình giúp người bệnh an tâm.",
      5: "Kết nối nhịp nhàng đa chuyên ngành bằng xác nhận hai chiều minh bạch, theo dõi khép kín để không bỏ sót khâu nào và đề xuất cải tiến điểm giao tiếp hay vướng giữa các bộ phận.",
    },
  },

  // 5. ICN Faculty Shortage: Vai trò Preceptor hướng dẫn đào tạo chéo an toàn trong ca đông
  {
    key: "icn-preceptor-cross-training",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk", "tiep_nhan"],
    targetTier: 3,
    scenario:
      "Vào buổi khám khá đông tại {position}, bạn được phân công vừa đảm bảo tiến độ công việc vừa kèm cặp một đồng nghiệp mới đang tham gia đào tạo chéo ngày đầu tiên tại vị trí này.",
    prompt: "Bạn sẽ tổ chức việc hướng dẫn và phân bổ công việc trong ca trực ra sao?",
    sourceRef: "ICN Policy Brief (07/2026) — Clinical Preceptorship & Safe Supervision Standards",
    levels: {
      1: "Tự mình xử lý hết toàn bộ các khâu chính cho kịp tiến độ đông khách, để đồng nghiệp mới đứng bên cạnh quan sát trước rồi cuối buổi giải thích sau.",
      2: "Hướng dẫn nhanh quy trình một lượt đầu giờ rồi chia đều các công đoạn để cả hai cùng làm song song giúp giải tỏa nhanh hàng chờ đang đông.",
      3: "Thống nhất rõ phần việc an toàn đồng nghiệp mới có thể phụ trách ngay trong giờ đông, còn các thao tác trọng yếu bạn trực tiếp thực hiện và giải thích ngắn.",
      4: "Phân tầng nhiệm vụ rõ theo mức độ rủi ro: giao khâu chuẩn bị/hướng dẫn trong tầm giám sát khi đông khách và dành thời gian cho đồng nghiệp thực hành chính khi vãn hơn.",
      5: "Thiết kế nhanh mục tiêu học tập cho buổi trực, phân tầng giám sát an toàn tuyệt đối cho người bệnh, khuyến khích đồng nghiệp đặt câu hỏi và dành 3 phút tổng kết động viên cuối ca.",
    },
  },

  // 6. ICN Faculty Shortage: Kèm cặp có cấu trúc & nghệ thuật góp ý 1-1 tinh tế
  {
    key: "icn-preceptor-1on1-feedback",
    domainCode: "C2",
    defaultScope: "primary",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Khi đang đồng hành cùng một đồng nghiệp mới làm quen công việc tại {position}, bạn nhận thấy bạn ấy hơi lúng túng và chuẩn bị bỏ qua một bước kiểm tra an toàn ngay trước mặt người bệnh/đối tác.",
    prompt: "Bạn sẽ can thiệp và phản hồi theo cách nào để vừa an toàn vừa giữ sự tự tin cho đồng nghiệp?",
    sourceRef: "ICN Policy Brief (07/2026) — Structured Mentoring & WHO Nurse Educator Core Competencies",
    levels: {
      1: "Nhắc ngay lập tức tại chỗ điểm bạn ấy làm chưa đúng để sửa kịp thời, giúp đồng nghiệp nhớ kỹ lỗi đó và tránh lặp lại ở các lượt sau.",
      2: "Chủ động bước lên tiếp quản nhanh phần việc đang dở dang để hoàn tất gọn gàng cho người bệnh, sau đó khi có thời gian sẽ trao đổi lại.",
      3: "Can thiệp nhẹ nhàng bằng cách phối hợp cùng hoàn tất bước kiểm tra trước mặt người bệnh, sau khi xong ca mới nhắc riêng điểm cần bổ sung.",
      4: "Hỗ trợ tự nhiên như hai đồng nghiệp phối hợp ăn ý để giữ sự tin tưởng của người bệnh; sau đó góp ý riêng 1-1 bằng cách ghi nhận điểm tốt trước rồi hướng dẫn bước chỉnh sửa.",
      5: "Phối hợp khéo léo trước mặt người bệnh để giữ trọn an toàn lẫn thể diện đồng nghiệp; sau ca cùng bạn ấy phân tích nguyên nhân và thống nhất cách làm chắc tay hơn.",
    },
  },

  // 7. ICN Faculty Shortage: Phòng ngừa kiệt sức (Burnout) & chống thái độ thiếu tôn trọng (Incivility)
  {
    key: "icn-preceptor-burnout-incivility",
    domainCode: "C3",
    defaultScope: "support",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Sau nhiều ngày liên tiếp lượng khách tăng cao và phải kiêm nhiệm hỗ trợ, không khí trao đổi giữa vài đồng nghiệp tại bộ phận {position} trở nên căng thẳng, xuất hiện lời nói cộc lốc khiến một đồng nghiệp trẻ có dấu hiệu mệt mỏi, thu mình.",
    prompt: "Bạn sẽ ứng xử thế nào để giảm căng thẳng và giữ gìn môi trường làm việc tôn trọng?",
    sourceRef: "ICN Policy Brief (07/2026) — Burnout Prevention & Combating Workplace Incivility (Tower et al., 2024)",
    levels: {
      1: "Tập trung hoàn thành thật tốt phần việc của mình và giữ im lặng để tránh cuốn vào tranh cãi không cần thiết trong lúc mọi người đang bận rộn.",
      2: "Nhắc nhẹ mọi người cố gắng kiềm chế vì đang đông khách, đợi hết giờ làm ai cũng nghỉ ngơi thì không khí sẽ tự dịu xuống thôi.",
      3: "Chủ động giữ giọng điệu lịch sự, hỏi thăm ngắn đồng nghiệp trẻ đang mệt và san sẻ một phần công việc nhỏ trong khả năng để giảm áp lực tức thời.",
      4: "Góp phần hạ nhiệt bằng lời trao đổi tôn trọng, động viên đồng nghiệp trẻ ngoài giờ đông khách và phản ánh khách quan điểm quá tải để quản lý điều phối kịp thời.",
      5: "Làm gương giao tiếp văn minh giữa áp lực cao, chủ động kết nối chia tải hợp lý trong nhóm và đề xuất giải pháp cải thiện nhịp phân công để bảo vệ sức khỏe tinh thần tập thể.",
    },
  },

  // 8. ICN Policy Briefs: Công nghệ số & AI là công cụ hỗ trợ an toàn, không thay thế giám sát chuyên môn
  {
    key: "icn-digital-ai-support",
    domainCode: "P2",
    defaultScope: "support",
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Phòng khám triển khai thêm các tiện ích số hóa (hồ sơ HIS, nhắc lịch, tài liệu điện tử và công cụ hỗ trợ tra cứu) giúp giảm bớt thao tác giấy tờ tại {position}, nhưng đôi lúc phần mềm hiển thị chậm hoặc đồng nghiệp muốn chụp nhanh màn hình bệnh án gửi nhóm chat hỏi việc.",
    prompt: "Bạn sẽ sử dụng công cụ số theo nguyên tắc nào để vừa hiệu quả vừa an toàn bảo mật?",
    sourceRef: "ICN Policy Brief (07/2026 & 11/2026) — Digital Innovation, Cybersecurity & Safe Use of Emerging Technologies",
    levels: {
      1: "Tận dụng tối đa các nhóm chat nhanh và chia sẻ ảnh màn hình khi cần xử lý gấp cho kịp tiến độ, xong việc thì chủ động xóa ảnh đi.",
      2: "Chỉ sử dụng đúng các chức năng quen thuộc trên phần mềm HIS hằng ngày, còn các tiện ích số mới thì đợi có hướng dẫn chi tiết mới thử.",
      3: "Tuân thủ bảo mật tài khoản cá nhân, không chia sẻ thông tin định danh người bệnh ra ngoài hệ thống và áp dụng quy trình dự phòng khi HIS chậm.",
      4: "Sử dụng công cụ số để ghi nhận thời gian thực và giảm tải hành chính, luôn đối chiếu lại với thực tế người bệnh thay vì phụ thuộc hoàn toàn vào máy.",
      5: "Khai thác hiệu quả công cụ số đi kèm kỷ luật an toàn thông tin (NĐ 13/2023), giữ vững vai trò kiểm chứng chuyên môn của con người và hỗ trợ đồng nghiệp làm quen công nghệ mới.",
    },
  },

  // 9. Riêng Phòng KHNV: Quy hoạch đào tạo chéo theo CBE, bảo vệ tải cho người hướng dẫn & dữ liệu năng lực
  {
    key: "icn-khnv-cbe-workforce",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Phòng KHNV cần tham mưu kế hoạch đào tạo chéo quý tới để đảm bảo dự phòng nhân lực khi có nghỉ phép đột xuất, nhưng nhận thấy vài điều dưỡng lành nghề đang phải kiêm hướng dẫn liên tục dễ quá tải và mệt mỏi.",
    prompt: "Dưới vai trò Phòng KHNV, bạn sẽ tham mưu tổ chức lộ trình đào tạo chéo này như thế nào?",
    sourceRef: "ICN Policy Brief (07/2026 & 11/2026) — Workforce Planning, Preceptor Workload & Data Systems",
    levels: {
      1: "Phân bổ danh sách điều dưỡng đi đào tạo chéo đều cho các phòng có nhân sự kinh nghiệm để đảm bảo tiến độ phủ đủ vị trí trong thời gian sớm nhất.",
      2: "Lập lịch đào tạo chéo theo số buổi cố định cho từng người và yêu cầu các phòng ký xác nhận đã đủ thời lượng tham gia vào cuối tháng.",
      3: "Dựa trên dữ liệu năng lực hiện có để ưu tiên các vị trí đang thiếu dự phòng, đồng thời luân phiên người hướng dẫn nhằm tránh dồn tải vào một vài cá nhân.",
      4: "Thiết kế lộ trình đào tạo chéo gắn mục tiêu năng lực đầu ra rõ ràng (CBE), đề xuất cơ chế giảm tải hợp lý và ghi nhận đóng góp cho người hướng dẫn lâm sàng.",
      5: "Theo dõi dữ liệu năng lực và tỷ lệ kèm cặp an toàn (ICN 2026), kết hợp phản hồi định hình sau từng đợt để phát triển nguồn lực bền vững và ngừa kiệt sức.",
    },
  },

  // 10. Riêng Tiếp nhận: Tự đánh giá năng lực giao tiếp CBE & phối hợp khi tiếp nhận chỉ định đối tác / lịch Âm ngữ trị liệu
  {
    key: "icn-tiepnhan-cbe-communication",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Cuối tuần bạn đọc Tập san Điều dưỡng về năng lực giao tiếp và phối hợp đa chuyên ngành (CBE). Sáng đầu tuần tại quầy Tiếp nhận, bạn gặp phụ huynh mang giấy chỉ định từ bác sĩ đối tác bên ngoài đến hỏi đặt lịch Âm ngữ trị liệu với nhiều câu hỏi lo lắng về quy trình.",
    prompt: "Bạn sẽ vận dụng năng lực giao tiếp và phối hợp liên bộ phận tại quầy Tiếp nhận như thế nào?",
    sourceRef: "ICN Policy Brief (11/2026) — Competency-Based Communication & Role Clarity tại Tiếp nhận Ngoại trú",
    levels: {
      1: "Kiểm tra giấy chỉ định, báo ngắn gọn các khung giờ còn trống của lịch Âm ngữ trị liệu và hướng dẫn phụ huynh chọn giờ để hoàn tất thủ tục đăng ký.",
      2: "Tiếp nhận giấy chỉ định, giải thích thủ tục hành chính cần chuẩn bị rồi mời phụ huynh ngồi chờ nhân sự phụ trách lịch hẹn xác nhận thêm.",
      3: "Chào đón thân thiện theo AIDET, rà soát kỹ thông tin trên giấy chỉ định đối tác, giải thích rõ quy trình đặt lịch Âm ngữ trị liệu và xác nhận lại giờ hẹn cụ thể.",
      4: "Lắng nghe thấu cảm băn khoăn của phụ huynh, đối chiếu đầy đủ giấy chỉ định bác sĩ đối tác, chủ động liên hệ nội bộ xác nhận khung giờ phù hợp và thông báo minh bạch các bước chuẩn bị.",
      5: "Áp dụng AIDET kết hợp xác nhận hai chiều với bộ phận chuyên môn để đặt lịch chính xác ngay lần đầu, đồng thời ghi nhận thắc mắc phổ biến để cập nhật hướng dẫn chung.",
    },
  },

  // 11. Riêng Điều dưỡng Tổng quát (Ngoài PK): CBE học theo tốc độ cá nhân, xóa rào cản ngại quay lại nghề
  {
    key: "icn-ext-cbe-self-paced",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Bạn đọc bài điểm tin ICN (11/2026) trên Tập san chia sẻ về mô hình Giáo dục dựa trên Năng lực (CBE): người học được củng cố từng kỹ năng thiết thực theo nhịp độ phù hợp với bản thân thay vì chạy đua theo thời gian hay áp lực thi cử.",
    prompt: "Thông điệp này gợi mở cho bạn suy nghĩ và bước đi nhỏ nào trên hành trình kết nối lại với ngành điều dưỡng?",
    sourceRef: "ICN Policy Brief (11/2026) — Non-Traditional / Self-Paced CBE & Nuôi dưỡng bản sắc Điều dưỡng",
    levels: {
      1: "Thấy mô hình này khá nhân văn cho sinh viên mới ra trường, còn bản thân hiện đang ổn định ở vị trí khác nên chỉ đọc tham khảo cho biết xu hướng mới.",
      2: "Cảm thấy nhẹ lòng hơn khi biết nghề điều dưỡng hiện đại chú trọng năng lực thực chất, nhưng vẫn muốn quan sát thêm một thời gian trước khi tính chuyện ôn lại.",
      3: "Bớt tâm lý e ngại 'lâu không làm lâm sàng sợ quên hết', chọn 1 kỹ năng nền tảng mình yêu thích nhất (như giao tiếp chăm sóc hay sơ cứu) để tự ôn nhẹ nhàng mỗi tuần.",
      4: "Xem mô hình học theo từng năng lực nhỏ là cơ hội rất hợp với mình, chủ động kết hợp đọc Tập san và làm khảo sát tình huống để đo lường sự tự tin tăng lên dần.",
      5: "Cảm nhận rõ nguồn cảm hứng với nghề điều dưỡng đã được đào tạo, chủ động phác thảo từng cột mốc nhỏ theo tốc độ riêng để sẵn sàng quay lại đóng góp chuyên môn khi có dịp phù hợp.",
    },
  },

  // 12. Riêng Điều dưỡng Tổng quát (Ngoài PK): Giá trị của Mentorship đồng hành không phán xét
  {
    key: "icn-ext-mentorship-bridge",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Trong số Tập san về tinh thần kèm cặp (Mentorship — ICN 07/2026), đơn vị chia sẻ mong muốn xây dựng mạng lưới điều dưỡng kinh nghiệm sẵn sàng đồng hành, trò chuyện và hướng dẫn không áp lực cho những anh chị có bằng điều dưỡng muốn tìm hiểu cơ hội quay lại chuyên môn.",
    prompt: "Nếu có cơ hội kết nối với một người đồng hành (Mentor) như vậy, bạn sẽ đón nhận như thế nào?",
    sourceRef: "ICN Policy Brief (07/2026) — Structured Mentorship & Kết nối cộng đồng nghề nghiệp Điều dưỡng",
    levels: {
      1: "Trân trọng thiện chí của đơn vị nhưng vẫn ngại kết nối vì sợ làm phiền thời gian của các anh chị điều dưỡng đang bận rộn công tác lâm sàng.",
      2: "Lắng nghe thông tin để biết mình có thêm một kênh hỗ trợ khi cần, còn trước mắt cứ duy trì tốt công việc hiện tại chưa cần trao đổi sớm.",
      3: "Mở lòng trò chuyện thân mật với một đồng nghiệp điều dưỡng tin cậy để hỏi thăm nhịp làm việc hiện đại và lắng nghe câu chuyện nghề truyền cảm hứng.",
      4: "Chủ động kết nối để chia sẻ chân thành cả niềm yêu nghề lẫn những băn khoăn của bản thân, cùng người đồng hành tìm ra vài hoạt động trải nghiệm nhẹ nhàng phù hợp.",
      5: "Đón nhận sự đồng hành như một cầu nối ấm áp để tìm lại cảm giác thuộc về cộng đồng điều dưỡng, chủ động học hỏi từng bước và lan tỏa tinh thần chăm sóc tích cực trong công việc hằng ngày.",
    },
  },
];
