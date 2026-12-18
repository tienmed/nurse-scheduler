import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Bộ 22 tình huống chuyên môn thực tế theo 11 chuyên khoa ngoại trú
 * (BSGĐ, Sản–Phụ khoa, Ngoại khoa, Nội khoa, Da liễu, Mắt, TMH, RHM, Độc chất,
 * Dị ứng–Miễn dịch lâm sàng, YHCT) gắn phối hợp liên chuyên khoa (IPE).
 *
 * Tuân thủ [P0-OPS-26]: 100% hành động đời thực trong scenario/prompt/options,
 * không nêu tên mô hình lý thuyết hay số hiệu văn bản (chỉ ghi ở sourceRef),
 * cân bằng độ dài 5 phương án theo thang 5 bậc Patricia Benner.
 */
export const CLINIC_SPECIALTY_PRACTICE_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== 1. BÁC SĨ GIA ĐÌNH (BSGĐ) ====================
  {
    key: "clinic-spec-bsgd-polypharmacy",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 2,
    scenario:
      "Tại phòng khám Bác sĩ Gia đình, một người bệnh cao tuổi mang theo ba đơn thuốc từ ba nơi khác nhau kèm thuốc tự mua, than chóng mặt, mệt mỏi và hay quên liều; người nhà đi cùng tỏ ra sốt ruột, yêu cầu cho vào khám sớm.",
    prompt: "Bạn sẽ ưu tiên xử lý chuyên môn và phối hợp liên chuyên khoa như thế nào trong tình huống này?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa BSGĐ (TH 1.1: Đa bệnh lý & đa thuốc, phối hợp Dược sĩ lâm sàng & CTXH)",
    levels: {
      1: "Trấn an người nhà ngồi chờ đúng số thứ tự rồi ghi nhận ngắn gọn lý do chóng mặt vào hồ sơ để bác sĩ trực tiếp hỏi kỹ hơn khi vào phòng khám.",
      2: "Đo nhanh huyết áp ở tư thế ngồi, nhắc người bệnh cầm sẵn cả ba đơn thuốc vào gặp bác sĩ và giải thích với người nhà sẽ sớm tới lượt khám.",
      3: "Mời người bệnh ngồi nghỉ đo sinh hiệu chú ý hạ huyết áp tư thế, lập danh sách các thuốc thực tế đang uống và trấn an người nhà yên tâm chờ khám.",
      4: "Đo sinh hiệu kiểm tra hạ huyết áp tư thế, rà soát toàn bộ vỏ thuốc và đơn mang theo, báo bác sĩ cùng dược sĩ lâm sàng đối chiếu trùng hoạt chất và tương tác thuốc.",
      5: "Đánh giá an toàn tư thế đứng ngồi và lập bảng thuốc thực tế đang dùng, trấn an người nhà, phối hợp dược sĩ lâm sàng cùng bác sĩ hiệu chỉnh đơn và kết nối nhân viên công tác xã hội nếu người bệnh sống một mình.",
    },
  },
  {
    key: "clinic-spec-bsgd-caregiver-burnout",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 3,
    scenario:
      "Một người bệnh tái khám tăng huyết áp tại phòng khám Bác sĩ Gia đình có các chỉ số sinh hiệu ổn định, nhưng khi ngồi tại bàn điều dưỡng bỗng bật khóc vì mất ngủ kéo dài, đau đầu và áp lực chăm sóc gia đình.",
    prompt: "Bạn sẽ ứng đáp với người bệnh và phối hợp chuyển gửi hỗ trợ như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa BSGĐ (TH 1.2: Rối loạn lo âu / kiệt sức người chăm sóc, phối hợp Tâm lý & CTXH)",
    levels: {
      1: "Đưa khăn giấy động viên người bệnh cố gắng giữ tinh thần thoải mái để huyết áp ổn định, sau đó mời người bệnh vào gặp bác sĩ lấy đơn thuốc định kỳ.",
      2: "Lắng nghe ngắn gọn vài câu chia sẻ của người bệnh tại bàn, khuyên nên ngủ sớm và báo lại với bác sĩ rằng bệnh nhân đang hơi căng thẳng tâm lý.",
      3: "Mời người bệnh sang góc kín đáo hơn để bảo đảm riêng tư, lắng nghe không phán xét, hỏi thêm về giấc ngủ và mức độ lo âu rồi báo lại rõ cho bác sĩ.",
      4: "Đảm bảo không gian riêng tư, lắng nghe thấu cảm để sàng lọc nhanh dấu hiệu lo âu hoặc trầm cảm, đồng thời bàn giao ngắn gọn đầy đủ tình trạng cho bác sĩ xem xét hỗ trợ tâm lý.",
      5: "Tạo không gian an toàn và lắng nghe không phán xét, sàng lọc sớm dấu hiệu trầm cảm hoặc kiệt sức người chăm sóc, bàn giao rõ ràng cho bác sĩ và chủ động phối hợp kết nối tâm lý lâm sàng cùng công tác xã hội.",
    },
  },

  // ==================== 2. SẢN – PHỤ KHOA ====================
  {
    key: "clinic-spec-sanphu-preeclampsia",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại khu chờ khám Sản khoa, một thai phụ 32 tuần đo huyết áp 160/105 mmHg, than nhức đầu và hơi hoa mắt nhưng vẫn nói mình thấy bình thường, xin được khám nhanh theo lượt để còn kịp về đi làm.",
    prompt: "Bạn sẽ xử trí ngay tại chỗ và phối hợp liên chuyên khoa như thế nào để bảo đảm an toàn cho thai phụ?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Sản – Phụ khoa (TH 2.1: Nghi tiền sản giật nặng tại khu chờ, phối hợp IPE)",
    levels: {
      1: "Ghi nhận chỉ số huyết áp cao vào sổ khám thai, nhắc thai phụ ngồi chờ gần cửa phòng khám Sản và báo khi thấy mệt hơn để được gọi vào sớm.",
      2: "Mời thai phụ ngồi nghỉ tại ghế chờ thêm mười phút rồi đo lại huyết áp, nếu vẫn cao thì mới đề nghị bác sĩ Sản ưu tiên khám trước lượt.",
      3: "Không để thai phụ tự đi lại hay chờ theo số thứ tự, đỡ nằm nghiêng trái nghỉ yên, đo lại huyết áp, hỏi thêm dấu hiệu cảnh báo và giải thích rõ nguy cơ để thai phụ hợp tác.",
      4: "Cho thai phụ nằm nghiêng trái an toàn, theo dõi sát huyết áp và triệu chứng cảnh báo, giải thích bình tĩnh không gây hoảng loạn và báo ngay bác sĩ Sản ưu tiên đánh giá khẩn.",
      5: "Cố định tư thế nằm nghiêng trái và theo dõi liên tục sinh hiệu, giải thích rõ nguy cơ bằng giọng điềm tĩnh, báo khẩn bác sĩ Sản đồng thời phối hợp xét nghiệm tiền sản giật khẩn và kết nối cấp cứu chuẩn bị chuyển nhập viện an toàn.",
    },
  },
  {
    key: "clinic-spec-sanphu-sensitive-privacy",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "san_phu"],
    targetTier: 3,
    scenario:
      "Một người bệnh nữ đến khám phụ khoa với vẻ mặt lo sợ, xấu hổ, đi cùng một người thân luôn đứng sát kiểm soát từng câu trả lời; khi có dịp nói nhỏ, chị đề nghị đừng ghi thông tin nhạy cảm vào sổ khám.",
    prompt: "Bạn sẽ bảo vệ quyền riêng tư, khai thác an toàn và phối hợp hỗ trợ người bệnh này như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Sản – Phụ khoa (TH 2.2: Khám phụ khoa nhạy cảm / nghi bạo lực giới, phối hợp IPE)",
    levels: {
      1: "Ghi đầy đủ toàn bộ thông tin chuyên môn vào sổ khám theo đúng quy định hồ sơ và giải thích rằng bác sĩ cần nắm rõ mọi chi tiết để chẩn đoán chính xác.",
      2: "Hạ giọng trao đổi nhanh trước mặt người đi cùng để giảm ngại ngùng và hứa sẽ cố gắng viết ngắn gọn nhất có thể vào sổ khám của người bệnh.",
      3: "Tôn trọng cảm xúc không phán xét, khéo léo mời người đi cùng ngồi chờ ngoài khu vực chuẩn bị khám theo quy trình riêng tư để người bệnh yên tâm chia sẻ với nhân viên y tế.",
      4: "Bảo vệ tuyệt đối không gian riêng tư bằng cách khéo léo tách người đi cùng lúc chuẩn bị khám, giữ kín thông tin nhạy cảm và trao đổi riêng ngay với bác sĩ Phụ khoa trước khi khám.",
      5: "Tách khéo người đi cùng một cách tự nhiên để bảo đảm an toàn khai thác, giao tiếp không kỳ thị và bảo mật chặt hồ sơ, đồng thời phối hợp bác sĩ Phụ khoa kết nối công tác xã hội và tâm lý hỗ trợ an toàn lâu dài.",
    },
  },

  // ==================== 3. NGOẠI KHOA ====================
  {
    key: "clinic-spec-ngoai-wound-infection",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 2,
    scenario:
      "Người bệnh tái khám cắt chỉ ngày thứ năm tại phòng khám Ngoại khoa có vết mổ sưng đỏ và rỉ mủ do tự đắp lá và thuốc bột ở nhà, nhưng lại cáu gắt lớn tiếng đổ lỗi cho phòng khám làm nhiễm trùng.",
    prompt: "Bạn sẽ ứng đáp cảm xúc, xử lý vết thương và phối hợp chuyên môn như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Ngoại khoa (TH 3.1: Vết mổ nhiễm trùng do tự đắp thuốc, phối hợp Vi sinh & Dược sĩ)",
    levels: {
      1: "Giải thích thẳng ngay rằng vết mổ nhiễm trùng là do người bệnh tự đắp lá ở nhà chứ không phải lỗi của phòng khám, sau đó mời vào chờ bác sĩ xem lại.",
      2: "Giữ im lặng không tranh cãi để tránh căng thẳng thêm, mở băng rửa nhanh vết mổ bằng nước muối rồi đưa người bệnh sang bác sĩ Ngoại xử lý tiếp.",
      3: "Giữ giọng bình tĩnh đồng cảm với sự lo lắng của người bệnh, đảm bảo vô khuẩn khi quan sát vết mổ và đánh giá nhanh dấu hiệu sốt hay sưng nóng lan rộng để báo bác sĩ Ngoại.",
      4: "Hạ nhiệt cảm xúc bằng thái độ tôn trọng không trách móc, đánh giá toàn diện vết thương cùng dấu hiệu nhiễm trùng toàn thân, giữ nguyên tắc vô khuẩn và báo bác sĩ Ngoại xem xét cắt lọc.",
      5: "Xoa dịu bức xúc bằng sự đồng cảm, đánh giá sát vết thương và toàn trạng trong điều kiện vô khuẩn, phối hợp bác sĩ Ngoại cùng kỹ thuật viên vi sinh lấy dịch cấy đúng chuẩn trước khi dùng kháng sinh và nhờ dược sĩ hướng dẫn tuân thủ thuốc.",
    },
  },
  {
    key: "clinic-spec-ngoai-early-shock",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Giữa lúc khu chờ phòng khám Ngoại khoa rất đông, một người bệnh đau bụng cấp đang ngồi đợi bỗng da lạnh, vã mồ hôi, mạch nhanh và tụt huyết áp; vài người bệnh chờ lâu phía trước tỏ vẻ không hài lòng nếu cho người này vào trước.",
    prompt: "Bạn sẽ xử trí ưu tiên cấp cứu, điều phối khu chờ và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Ngoại khoa (TH 3.2: Đau bụng cấp có dấu hiệu sốc sớm, phối hợp CĐHA & Cấp cứu)",
    levels: {
      1: "Mời người bệnh uống chút nước ấm ngồi nghỉ sát cửa phòng khám và hứa sẽ gọi vào ngay sau khi kết thúc hai lượt bệnh nhân đang khám dở.",
      2: "Đo lại huyết áp và mạch tại ghế chờ, ghi giấy nhắn chuyển vào cho bác sĩ Ngoại biết có ca mệt để bác sĩ chủ động sắp xếp gọi sớm.",
      3: "Ưu tiên cấp cứu ngay lập tức, đỡ người bệnh nằm tư thế an toàn theo dõi sinh hiệu liên tục và giải thích ngắn gọn với người chờ phía trước về tình trạng nguy hiểm cần cứu khẩn.",
      4: "Phân loại ưu tiên khẩn, đặt người bệnh nằm an toàn theo dõi sát mạch với huyết áp, giải thích minh bạch để khu chờ cảm thông và báo khẩn đầy đủ tình trạng cho bác sĩ Ngoại.",
      5: "Kích hoạt ưu tiên cấp cứu ngay, đặt nằm an toàn và theo dõi sinh hiệu liên tục, trấn an khu chờ tránh xung đột, bàn giao khẩn rõ ràng cho bác sĩ Ngoại đồng thời phối hợp chẩn đoán hình ảnh ưu tiên và kết nối chuyển cấp cứu kịp thời.",
    },
  },

  // ==================== 4. NỘI KHOA ====================
  {
    key: "clinic-spec-noi-hypoglycemia",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "sinh_hieu", "cap_cuu"],
    targetTier: 2,
    scenario:
      "Tại hành lang khu khám Nội khoa, một người bệnh đái tháo đường nhịn ăn sáng đi xét nghiệm và chờ khám khá lâu bỗng vã mồ hôi lạnh, run tay và nói hơi lắp bắp.",
    prompt: "Bạn sẽ nhận diện, xử trí ban đầu và phối hợp các bộ phận liên quan như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Nội khoa (TH 4.1: Hạ đường huyết tại hành lang, phối hợp Xét nghiệm & Dinh dưỡng)",
    levels: {
      1: "Đỡ người bệnh ngồi tựa vào ghế hành lang nghỉ ngơi, khuyên uống ngụm nước lọc và chờ thêm vài phút để bác sĩ Nội gọi vào khám sớm.",
      2: "Hỏi xem người bệnh có mang theo kẹo trong túi không để ngậm tạm, đồng thời nhắc người nhà đi mua hộp sữa cho người bệnh uống trước khi vào khám.",
      3: "Nhận diện ngay dấu hiệu hạ đường huyết, đỡ người bệnh ngồi an toàn chống té ngã, bấm đường huyết mao mạch tại chỗ và cho uống nước đường ngay nếu còn tỉnh táo.",
      4: "Đảm bảo an toàn chống té ngã, kiểm tra đường huyết mao mạch ngay, xử trí đường uống khi còn tỉnh hoặc sẵn sàng báo cấp cứu lập đường truyền nếu lơ mơ, đồng thời báo ngay bác sĩ Nội.",
      5: "Xử trí kịp thời hạ đường huyết theo mức độ tri giác kèm theo dõi sát đường huyết mao mạch, báo bác sĩ Nội rà soát lại liều thuốc, phối hợp xét nghiệm ưu tiên trả kết quả và kết nối tư vấn dinh dưỡng quy tắc ăn uống ngày tái khám.",
    },
  },
  {
    key: "clinic-spec-noi-stop-meds-supplement",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "sinh_hieu"],
    targetTier: 2,
    scenario:
      "Một người bệnh suy tim và tăng huyết áp bước vào khu khám Nội khoa với dấu hiệu khó thở nhẹ và phù hai cổ chân; khi hỏi thăm, bác ngập ngừng thừa nhận đã tự ngưng thuốc tây hai tuần nay để uống thực phẩm chức năng theo quảng cáo.",
    prompt: "Bạn sẽ đánh giá lâm sàng, giao tiếp và phối hợp liên chuyên khoa trong trường hợp này như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Nội khoa (TH 4.2: Tự bỏ thuốc nền dùng thực phẩm chức năng, phối hợp Dược sĩ lâm sàng)",
    levels: {
      1: "Nhắc nhở nghiêm khắc rằng tự bỏ thuốc suy tim để uống thực phẩm chức năng là rất nguy hiểm, rồi ghi nhanh lý do vào phiếu cho bác sĩ biết.",
      2: "Đo huyết áp và ghi chú ngắn gọn việc người bệnh đã ngưng thuốc hai tuần, sau đó mời người bệnh ngồi chờ vào khám bác sĩ Nội theo thứ tự.",
      3: "Đo ngay độ bão hòa oxy, nhịp thở, cân nặng và kiểm tra mức độ phù chân; đặt câu hỏi mở nhẹ nhàng không chê trách để hiểu lý do người bệnh ngưng thuốc.",
      4: "Đánh giá đầy đủ độ bão hòa oxy, nhịp thở, cân nặng và tình trạng phù, khai thác không phán xét toàn bộ sản phẩm đang dùng và cung cấp thông tin tuân thủ rõ ràng cho bác sĩ Nội.",
      5: "Đánh giá toàn diện sinh hiệu và dấu hiệu ứ dịch để ưu tiên báo bác sĩ Nội, dùng câu hỏi mở không đổ lỗi nhằm tìm rào cản dùng thuốc, đồng thời kết nối dược sĩ lâm sàng tư vấn tương tác sản phẩm và lộ trình tuân thủ bền vững.",
    },
  },

  // ==================== 5. DA LIỄU ====================
  {
    key: "clinic-spec-dalieu-sjs-ten",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 3,
    scenario:
      "Một người bệnh đến phòng khám Da liễu vì nghĩ mình chỉ bị nổi mẩn dị ứng sau khi tự mua kháng sinh và thuốc giảm đau uống một tuần trước, nhưng bạn quan sát thấy có bọng nước, trợt niêm mạc miệng, đỏ mắt và sốt nhẹ.",
    prompt: "Bạn sẽ nhận diện mức độ nguy hiểm, khai thác thông tin và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Da liễu (TH 5.1: Phản ứng thuốc nặng trên da nghi SJS/TEN, phối hợp Mắt, Dị ứng & Dược sĩ)",
    levels: {
      1: "Đo nhiệt độ rồi mời người bệnh ngồi chờ khám Da liễu theo thứ tự bình thường, dặn không gãi vào các nốt bọng nước để tránh nhiễm trùng da.",
      2: "Ghi nhận tình trạng sốt nhẹ và nổi bọng nước vào phiếu, nhờ người bệnh nhớ lại tên loại kháng sinh vừa uống để lát tự trình bày với bác sĩ.",
      3: "Nhận diện ngay dấu hiệu cờ đỏ phản ứng thuốc nặng, ưu tiên đưa vào khám ngay, giữ vô khuẩn vùng da tổn thương và khai thác kỹ toàn bộ thuốc đã dùng trong bốn đến tám tuần qua.",
      4: "Ưu tiên tiếp nhận khẩn, bảo vệ vô khuẩn tổn thương da và lập danh sách chính xác các thuốc đã dùng, đồng thời báo khẩn bác sĩ Da liễu đánh giá ngay.",
      5: "Kích hoạt ưu tiên khẩn và bảo vệ vô khuẩn vùng da trợt, khai thác chi tiết lịch sử dùng thuốc bốn đến tám tuần, báo khẩn bác sĩ Da liễu đồng thời phối hợp sớm bác sĩ Mắt bảo vệ giác mạc, chuyên khoa Dị ứng và dược sĩ báo cáo phản ứng thuốc cùng cấp thẻ dị ứng.",
    },
  },
  {
    key: "clinic-spec-dalieu-stigma-privacy",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 2,
    scenario:
      "Tại khu chờ phòng khám Da liễu đang đông người, một người bệnh mắc bệnh da mạn tính có mảng tổn thương lộ rõ tỏ ra rất tự ti, cúi mặt né tránh ánh nhìn xung quanh mỗi khi nghe loa gọi tên kèm thông tin khám.",
    prompt: "Bạn sẽ điều chỉnh cách giao tiếp, gọi tên và phối hợp chăm sóc kín đáo như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Da liễu (TH 5.2: Bệnh da mạn tính / STIs bị kỳ thị tại khu chờ, phối hợp Xét nghiệm & Tâm lý)",
    levels: {
      1: "Gọi to rõ họ tên cùng loại bệnh cần khám để người bệnh nghe rõ và nhanh chóng vào phòng, tránh làm chậm tiến độ của những người chờ phía sau.",
      2: "Gọi tên bình thường nhưng nói nhỏ hơn một chút khi người bệnh bước tới cửa phòng khám, sau đó hướng dẫn vào ghế ngồi chờ bác sĩ.",
      3: "Chỉ gọi số thứ tự hoặc họ tên một cách tế nhị tuyệt đối không đọc to chẩn đoán, đón tiếp thân thiện và bố trí góc trao đổi kín đáo cho người bệnh.",
      4: "Gọi tên tế nhị bảo mật hoàn toàn chẩn đoán, trò chuyện trấn an tâm lý ở không gian riêng tư và lưu ý bác sĩ cùng bộ phận xét nghiệm giữ kín thông tin mẫu với kết quả.",
      5: "Thực hành gọi tên bảo mật tuyệt đối và tạo không gian tư vấn kín đáo, trấn an giảm mặc cảm kỳ thị, phối hợp chặt bác sĩ Da liễu với xét nghiệm bảo mật kết quả và chủ động đề xuất hỗ trợ tâm lý nếu thấy dấu hiệu buồn bã kéo dài.",
    },
  },

  // ==================== 6. MẮT (NHÃN KHOA) ====================
  {
    key: "clinic-spec-mat-chemical-burn",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Một người bệnh bị vôi hoặc dung dịch tẩy rửa bắn vào mắt chạy tới khu khám Mắt trong tình trạng ôm mắt đau dữ dội, nằng nặc đòi nhỏ thuốc tê giảm đau trước và từ chối rửa mắt vì sợ rát.",
    prompt: "Bạn sẽ xử trí cấp cứu tại chỗ, giải thích thuyết phục và phối hợp chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Mắt (TH 6.1: Bỏng hóa chất mắt cấp cứu, phối hợp BS Mắt & Độc chất)",
    levels: {
      1: "Mời người bệnh ngồi xuống đo nhanh thị lực trước theo quy trình tiếp nhận phòng khám Mắt rồi mới chuyển vào để bác sĩ quyết định có nhỏ thuốc tê hay không.",
      2: "Động viên người bệnh chịu đau một lát và chờ bác sĩ Mắt khám xong ca đang dở ra kiểm tra trực tiếp trước khi tiến hành rửa mắt.",
      3: "Giải thích rõ hóa chất đang tiếp tục ăn sâu gây hỏng mắt nên ưu tiên số một là rửa mắt ngay bằng nước muối sinh lý lượng lớn liên tục ít nhất mười lăm đến ba mươi phút.",
      4: "Trấn an và giải thích ngắn gọn lý do phải rửa mắt cấp cứu ngay trước khi đo thị lực, tiến hành rửa liên tục bằng nước muối sinh lý lượng lớn đồng thời gọi ngay bác sĩ Mắt đến khám khẩn.",
      5: "Triển khai rửa mắt cấp cứu ngay lập tức bằng nước muối sinh lý lượng lớn đủ thời gian chuẩn kết hợp giải thích rõ ràng để người bệnh hợp tác, vừa rửa vừa báo bác sĩ Mắt khám khẩn và lưu ý hội chẩn Độc chất nếu nghi hóa chất công nghiệp đặc thù.",
    },
  },
  {
    key: "clinic-spec-mat-glaucoma-eyedrops",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 2,
    scenario:
      "Một người bệnh cao tuổi mắc glôcôm có thị lực kém đi khám một mình; khi hỏi chuyện bạn phát hiện bác thường nhỏ liền ba loại thuốc nhỏ mắt nối tiếp nhau không cách quãng và rất hay lấy nhầm lọ.",
    prompt: "Bạn sẽ hỗ trợ an toàn tại phòng khám, hướng dẫn dùng thuốc và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Mắt (TH 6.2: Người cao tuổi thị lực kém nhầm thuốc nhỏ mắt, phối hợp Dược sĩ & CTXH)",
    levels: {
      1: "Dặn bác về nhà chịu khó đọc kỹ nhãn từng lọ thuốc trước khi nhỏ và nhớ nhờ con cháu kiểm tra giùm để khỏi nhỏ nhầm liều.",
      2: "Viết lại số lần nhỏ mỗi ngày lên tờ hướng dẫn đưa bác cầm về và nhắc bác đi cẩn thận khi rời khỏi phòng khám.",
      3: "Hỗ trợ dìu bác di chuyển an toàn chống té ngã, hướng dẫn kỹ thuật nhỏ mắt sạch và dặn rõ giữa hai loại thuốc nhỏ mắt phải cách nhau ít nhất năm phút.",
      4: "Hỗ trợ di chuyển an toàn, dùng nhãn màu hoặc chữ to trực quan phân biệt từng lọ thuốc kèm hướng dẫn nhỏ cách quãng năm phút và báo bác sĩ Mắt tình trạng hay nhầm thuốc.",
      5: "Bảo đảm di chuyển an toàn chống té ngã, hướng dẫn kỹ thuật nhỏ sạch cách nhau tối thiểu năm phút bằng ký hiệu màu dễ nhìn, phối hợp dược sĩ tối giản lịch nhỏ thuốc cùng bác sĩ Mắt cân nhắc chế phẩm phối hợp và kết nối gia đình hoặc công tác xã hội hỗ trợ tại nhà.",
    },
  },

  // ==================== 7. TAI MŨI HỌNG (TMH) ====================
  {
    key: "clinic-spec-tmh-epistaxis-battery",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "noi_soi_tmh", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Tại phòng khám Tai Mũi Họng, một gia đình hốt hoảng bế trẻ nhỏ nghi vừa nhét pin cúc áo vào mũi; cùng lúc người nhà xin bạn dùng nhíp gắp nhanh ra ngoài vì thấy mép dị vật nằm khá nông.",
    prompt: "Bạn sẽ đánh giá an toàn, xử trí ban đầu và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Tai Mũi Họng (TH 7.1: Dị vật pin cúc áo / chảy máu cam ồ ạt, phối hợp CĐHA & Nhi/Nội)",
    levels: {
      1: "Thử dùng nhíp sạch gắp nhẹ dị vật ra ngay tại bàn tiếp nhận để giải quyết sớm và giúp gia đình bớt lo lắng.",
      2: "Nhắc người nhà giữ bé ngồi yên chờ đến lượt vào nội soi, tránh cho bé ngoáy mũi làm dị vật chui sâu thêm vào bên trong.",
      3: "Đánh giá nhanh đường thở và độ bão hòa oxy của trẻ, tuyệt đối không tự móc dị vật, trấn an gia đình và báo ưu tiên ngay cho bác sĩ Tai Mũi Họng.",
      4: "Kiểm tra ngay đường thở cùng độ bão hòa oxy, giải thích rõ nguy cơ làm dị vật tụt sâu hoặc tổn thương niêm mạc nếu tự gắp, đồng thời báo tối khẩn bác sĩ Tai Mũi Họng nội soi lấy pin cúc áo.",
      5: "Đánh giá sát đường thở và trấn an gia đình bình tĩnh giữ tư thế an toàn, tuyệt đối không tự can thiệp, báo tối khẩn bác sĩ Tai Mũi Họng đồng thời phối hợp chẩn đoán hình ảnh ưu tiên và sẵn sàng kết nối bác sĩ Nhi hoặc cấp cứu theo dõi toàn trạng.",
    },
  },
  {
    key: "clinic-spec-tmh-post-procedure-bleed",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Sau khi thực hiện thủ thuật tại phòng Tai Mũi Họng và ra khu ghế chờ theo dõi, một người bệnh đột ngột thấy choáng váng, buồn nôn rồi khạc ra máu đỏ tươi.",
    prompt: "Bạn sẽ xử trí ngay tại chỗ và phối hợp chuyên khoa như thế nào để bảo đảm an toàn đường thở?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Tai Mũi Họng (TH 7.2: Choáng hoặc rỉ máu sau thủ thuật TMH, phối hợp BS TMH & Cấp cứu)",
    levels: {
      1: "Đưa khăn giấy và cốc nước mát cho người bệnh súc miệng, giải thích sau thủ thuật rỉ ít máu là bình thường rồi bảo ngồi nghỉ thêm một lát.",
      2: "Đỡ người bệnh ngồi tựa lưng trên ghế chờ, đo nhanh huyết áp rồi nhắn người nhà vào báo lại cho bác sĩ Tai Mũi Họng khi bác sĩ khám xong ca hiện tại.",
      3: "Đỡ người bệnh nằm ở tư thế an toàn nghiêng đầu tránh sặc, đo ngay mạch, huyết áp, độ bão hòa oxy, quan sát phân biệt máu đỏ tươi hay dịch lẫn máu và theo dõi sát.",
      4: "Bố trí nằm nghiêng đầu bảo vệ đường thở, kiểm tra liên tục sinh hiệu và lượng máu khạc ra, đồng thời báo khẩn đầy đủ tình trạng cho bác sĩ Tai Mũi Họng ra kiểm tra điểm chảy máu.",
      5: "Đặt tư thế nằm nghiêng an toàn tránh sặc, theo dõi liên tục mạch, huyết áp, độ bão hòa oxy và phân biệt rõ tính chất máu tươi, bàn giao khẩn súc tích cho bác sĩ Tai Mũi Họng kiểm tra cầm máu đồng thời sẵn sàng kích hoạt cấp cứu nếu đe dọa đường thở.",
    },
  },

  // ==================== 8. RĂNG HÀM MẶT (RHM) ====================
  {
    key: "clinic-spec-rhm-anesthetic-event",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 3,
    scenario:
      "Ngay sau khi tiêm thuốc tê nha khoa trên ghế răng, người bệnh đột ngột chóng mặt, ù tai, vã mồ hôi và tức ngực, vẻ mặt hoảng sợ rõ rệt.",
    prompt: "Bạn sẽ phối hợp xử trí cấp cứu ban đầu trên ghế nha và kích hoạt hỗ trợ như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Răng Hàm Mặt (TH 8.1: Biến cố sau tiêm thuốc tê nha khoa, phối hợp Cấp cứu & Dược)",
    levels: {
      1: "Cho người bệnh ngồi thẳng dậy uống một cốc nước đường ấm và nghỉ khoảng năm phút vì thường gặp tình trạng mệt nhẹ do sợ đau khi tiêm tê.",
      2: "Ngưng thao tác nhổ răng, giữ người bệnh ngồi nguyên trên ghế để theo dõi mạch và hỏi xem trước đây có hay bị tụt huyết áp hay không.",
      3: "Ngừng ngay thao tác, hạ ghế về tư thế nằm ngửa kê cao chân, đánh giá nhanh đường thở, nhịp thở và sinh hiệu, trấn an người bệnh và chuẩn bị sẵn hộp thuốc cấp cứu.",
      4: "Phối hợp bác sĩ dừng ngay thủ thuật, đặt nằm ngửa kê cao chân, đánh giá toàn diện sinh hiệu và chuẩn bị sẵn hộp chống sốc có thuốc cấp cứu cùng nhũ dịch giải độc thuốc tê theo y lệnh.",
      5: "Ngừng thao tác lập tức, hạ ghế nằm ngửa kê cao chân và đánh giá sinh hiệu liên tục để phân biệt choáng, ngộ độc thuốc tê hay phản vệ, chuẩn bị sẵn hộp chống sốc cùng nhũ dịch đặc hiệu, trấn an người bệnh và phối hợp bác sĩ kích hoạt đội cấp cứu nội viện kịp thời.",
    },
  },
  {
    key: "clinic-spec-rhm-anticoagulant-extraction",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 2,
    scenario:
      "Một người bệnh từng đặt stent mạch vành đang uống thuốc chống đông hằng ngày nhưng quên mang đơn thuốc cũ đến phòng khám Răng Hàm Mặt; vì đau răng nhiều nên bác gây áp lực đòi nhổ răng ngay trong buổi sáng.",
    prompt: "Bạn sẽ sàng lọc, giải thích thuyết phục người bệnh và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Răng Hàm Mặt (TH 8.2: Đòi nhổ răng gấp trên nền dùng thuốc chống đông, phối hợp Tim mạch & Xét nghiệm)",
    levels: {
      1: "Mời người bệnh lên ghế nha chuẩn bị dụng cụ nhổ răng trước để đỡ mất thời gian, rồi dặn bác tự báo lại tên thuốc tim mạch với bác sĩ khi vào khám.",
      2: "Từ chối làm thủ thuật ngay và đề nghị người bệnh về nhà lấy đủ đơn thuốc cũ rồi hôm khác quay lại phòng khám đăng ký nhổ răng sau.",
      3: "Sàng lọc kỹ tiền sử bệnh tim mạch và thuốc đang uống trước khi lên ghế, giải thích dễ hiểu nguy cơ chảy máu khó cầm nếu nhổ ngay khi chưa xác minh thuốc chống đông.",
      4: "Khai thác đầy đủ bệnh nền cùng loại thuốc chống đông trước thủ thuật, giải thích nhẹ nhàng nguy cơ xuất huyết để người bệnh đồng thuận chờ và báo bác sĩ Răng Hàm Mặt hội chẩn Nội Tim mạch.",
      5: "Sàng lọc chặt chẽ tiền sử tim mạch trước khi lên ghế, giải thích rõ nguy cơ chảy máu không cầm bằng ngôn ngữ gần gũi để người bệnh yên tâm hợp tác, phối hợp bác sĩ Răng Hàm Mặt hội chẩn Tim mạch và làm xét nghiệm đông máu trước khi quyết định can thiệp an toàn.",
    },
  },

  // ==================== 9. ĐỘC CHẤT (CHỐNG ĐỘC) ====================
  {
    key: "clinic-spec-docchat-hidden-overdose",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Một người bệnh trẻ đến khám vì buồn nôn và đau bụng; qua quan sát bạn nghi ngờ em đã uống quá liều thuốc giảm đau hoặc thuốc không rõ loại nhưng cố tình giấu thông tin vì sợ gia đình la rầy.",
    prompt: "Bạn sẽ giao tiếp khai thác, xử trí an toàn ban đầu và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Độc chất (TH 9.1: Quá liều thuốc nhưng giấu thông tin, phối hợp Xét nghiệm, Dược & Tâm thần/CTXH)",
    levels: {
      1: "Hỏi thẳng trước mặt người nhà xem em đã uống những thuốc gì để gia đình biết sự thật và nhanh chóng tìm vỏ thuốc mang vào phòng khám.",
      2: "Ghi nhận triệu chứng buồn nôn và đau bụng theo đúng lời kể, đồng thời khuyên em nên uống nhiều nước rồi cố nôn hết ra cho nhẹ bụng.",
      3: "Giao tiếp nhẹ nhàng không phán xét ở không gian riêng tư để em yên tâm nói thật loại thuốc với giờ uống, tuyệt đối không tự ý gây nôn và theo dõi sát tri giác cùng sinh hiệu.",
      4: "Tạo cảm giác an toàn tâm lý, hỏi kỹ thời điểm uống và giữ lại vỏ thuốc hay chất nôn nếu có, theo dõi liên tục sinh hiệu và báo ngay bác sĩ Độc chất đánh giá khẩn.",
      5: "Giao tiếp không phán xét và bảo đảm riêng tư để khai thác đúng thời điểm cùng loại thuốc đã uống, giữ mẫu vỏ thuốc, theo dõi sát tri giác không gây nôn sai chỉ định, đồng thời phối hợp bác sĩ Độc chất, xét nghiệm định lượng, dược lâm sàng tính giải độc và kết nối tâm thần hoặc công tác xã hội đánh giá an toàn tâm lý.",
    },
  },
  {
    key: "clinic-spec-docchat-snakebite-tourniquet",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Một người bệnh bị rắn cắn tự dùng dây buộc garô rất chặt quanh cánh tay suốt hai giờ trước khi đến phòng khám; hiện cánh tay tím lạnh, sưng nề tăng dần và người bệnh xin bạn tháo ngay dây buộc vì quá đau.",
    prompt: "Bạn sẽ xử trí tình huống garô chặt này và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Độc chất (TH 9.2: Rắn cắn đã garô chặt 2 giờ, phối hợp Độc chất, Ngoại & Xét nghiệm)",
    levels: {
      1: "Tháo ngay dây garô ra lập tức tại bàn tiếp nhận để máu lưu thông trở lại cho cánh tay đỡ tím lạnh và giảm đau tức thời cho người bệnh.",
      2: "Để nguyên dây garô và mời người bệnh ngồi chờ tại khu ghế theo số thứ tự vì bác sĩ cần trực tiếp xem vết cắn trước khi xử lý.",
      3: "Tuyệt đối không tự ý tháo garô đột ngột khi chưa có phương án hồi sức vì nguy cơ sốc và rối loạn độc chất tràn vào tuần hoàn; đặt nằm theo dõi sinh hiệu, mạch ngoại biên và báo khẩn bác sĩ.",
      4: "Đánh giá nhanh vết cắn, mạch ngoại biên, độ sưng nề và dấu hiệu xuất huyết, giữ nguyên garô chờ phương án hồi sức an toàn và giải thích trấn an người bệnh trong lúc báo khẩn bác sĩ Độc chất.",
      5: "Nhận diện ngay nguy cơ sốc khi tháo garô đột ngột và nguy cơ chèn ép khoang, không tự tháo khi chưa sẵn sàng hồi sức, theo dõi sát mạch chi cùng dấu hiệu xuất huyết, phối hợp khẩn bác sĩ Độc chất chuẩn bị huyết thanh kháng nọc, bác sĩ Ngoại đánh giá chi và xét nghiệm đông máu toàn bộ.",
    },
  },

  // ==================== 10. DỊ ỨNG – MIỄN DỊCH LÂM SÀNG ====================
  {
    key: "clinic-spec-diung-anaphylaxis",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Trong vòng mười lăm phút theo dõi sau khi làm thử nghiệm lẩy da hoặc tiêm thuốc sinh học tại chuyên khoa Dị ứng – Miễn dịch, người bệnh đột ngột nổi mề đay lan nhanh, ngứa họng và bắt đầu thở khò khè.",
    prompt: "Bạn sẽ xử trí cấp cứu ban đầu và phối hợp ê-kíp như thế nào trong tình huống này?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Dị ứng – Miễn dịch (TH 10.1: Phản vệ sau test/tiêm sinh học; TT 51/2017/TT-BYT)",
    levels: {
      1: "Cho người bệnh uống một viên thuốc chống dị ứng đường uống và ngồi nghỉ thêm mười lăm phút xem tình trạng ngứa họng có dịu bớt hay không.",
      2: "Đưa người bệnh sang giường nghỉ, đo huyết áp và độ bão hòa oxy rồi gọi điện báo bác sĩ Dị ứng ra khám trực tiếp trước khi dùng bất kỳ thuốc nào.",
      3: "Nhận diện ngay phản vệ mức độ nặng, kích hoạt cấp cứu phản vệ chuẩn với tiêm bắp thuốc chống sốc ngay lập tức, đặt tư thế phù hợp, cho thở oxy và gọi hỗ trợ khẩn bác sĩ.",
      4: "Xử trí phản vệ ngay tại chỗ bằng tiêm bắp thuốc chống sốc đúng vị trí, bảo đảm đường thở với thở oxy, theo dõi sát sinh hiệu liên tục và gọi khẩn bác sĩ Dị ứng cùng đội cấp cứu.",
      5: "Nhận diện và tiêm bắp thuốc chống sốc ngay không trì hoãn, đặt tư thế an toàn, hỗ trợ oxy và theo dõi sát nguy cơ phản vệ pha hai, trấn an người bệnh, đồng thời phối hợp bác sĩ Dị ứng, đội cấp cứu và dược sĩ ghi nhận cảnh báo dị ứng trên hệ thống cùng báo cáo phản ứng thuốc.",
    },
  },
  {
    key: "clinic-spec-diung-immunosuppressed-vaccine",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Một người bệnh mắc bệnh tự miễn đang dùng thuốc ức chế miễn dịch đến khám vì ho và sốt nhẹ, hiện đang ngồi giữa khu chờ rất đông người và tiện thể hỏi bạn chiều nay đi tiêm vắc-xin sống giảm độc lực có được không.",
    prompt: "Bạn sẽ xử lý kiểm soát lây nhiễm, bảo vệ người bệnh và phối hợp tư vấn tiêm chủng như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Dị ứng – Miễn dịch (TH 10.2: Bệnh nhân ức chế miễn dịch ho sốt & hỏi tiêm vắc-xin, phối hợp IPE)",
    levels: {
      1: "Nhắc người bệnh cứ ngồi chờ đến lượt khám bình thường và nói rằng nếu chiều nay hết sốt thì có thể ghé phòng tiêm chủng để tiêm vắc-xin như dự định.",
      2: "Đưa cho người bệnh một chiếc khẩu trang đeo tại chỗ và dặn khi vào phòng khám thì tự nhớ hỏi lại bác sĩ về chuyện tiêm vắc-xin.",
      3: "Cấp khẩu trang ngay và bố trí người bệnh sang khu chờ tách biệt hợp lý để vừa giảm nguy cơ lây nhiễm vừa bảo vệ miễn dịch, đồng thời khuyên chưa vội tiêm vắc-xin sống khi chưa có chỉ định bác sĩ.",
      4: "Cấp khẩu trang và tách khu chờ an toàn, giải thích sơ bộ rằng thuốc ức chế miễn dịch cần thận trọng đặc biệt với vắc-xin sống giảm độc lực, đồng thời báo bác sĩ Dị ứng đánh giá sớm.",
      5: "Chủ động cấp khẩu trang và tách luồng chờ an toàn hai chiều, giải thích dễ hiểu lưu ý an toàn tiêm chủng trên nền suy giảm miễn dịch, phối hợp bác sĩ Dị ứng – Miễn dịch cùng chuyên khoa Tiêm chủng và dược sĩ lâm sàng thống nhất lịch tiêm an toàn.",
    },
  },

  // ==================== 11. Y HỌC CỔ TRUYỀN (YHCT) ====================
  {
    key: "clinic-spec-yhct-needle-shock",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 2,
    scenario:
      "Trong lúc đang châm cứu tại phòng thủ thuật Y học Cổ truyền, một người bệnh đột ngột hoa mắt, vã mồ hôi lạnh và mạch chậm; người bệnh hoảng sợ đòi ngừng điều trị ngay và có ý định phản ánh khiếu nại.",
    prompt: "Bạn sẽ xử trí lâm sàng tại chỗ, giao tiếp ứng đáp và phối hợp chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Y học Cổ truyền (TH 11.1: Vựng châm / bỏng cứu ngải tại phòng thủ thuật, phối hợp Nội/Cấp cứu)",
    levels: {
      1: "Động viên người bệnh nhắm mắt thư giãn thêm vài phút cho quen cảm giác châm cứu rồi mới rút kim để tránh gián đoạn buổi trị liệu.",
      2: "Rút nhanh các kim ở vùng tay chân trước, đỡ người bệnh ngồi dậy uống ngụm nước lọc và giải thích đây là phản ứng hay gặp nên không cần lo lắng.",
      3: "Rút toàn bộ kim ngay và kiểm đếm đủ số kim, cho nằm đầu thấp, nới lỏng quần áo, ủ ấm kết hợp uống nước ấm có đường, theo dõi sinh hiệu và giữ thái độ cầu thị lắng nghe.",
      4: "Rút sạch kiểm đếm đủ kim, đặt tư thế nằm đầu thấp, ủ ấm theo dõi sát mạch với huyết áp, giải thích minh bạch không đổ lỗi và báo ngay bác sĩ Y học Cổ truyền đánh giá lại thể trạng.",
      5: "Xử trí chuẩn vựng châm với rút kiểm đếm đủ kim, nằm đầu thấp, ủ ấm và theo dõi sinh hiệu sát sao, giao tiếp cầu thị xoa dịu lo âu không né tránh, đồng thời phối hợp bác sĩ Y học Cổ truyền cùng bác sĩ Nội hoặc cấp cứu loại trừ nguyên nhân tim mạch hay hạ đường huyết.",
    },
  },
  {
    key: "clinic-spec-yhct-herb-drug-interaction",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    targetTier: 3,
    scenario:
      "Một người bệnh đang uống thuốc chống đông và thuốc hạ huyết áp Tây y đồng thời tự sắc thuốc Bắc và dùng thêm thảo dược bổ máu ở nhà; hôm nay đến khám Y học Cổ truyền, bác than xuất hiện nhiều mảng bầm tím lạ dưới da.",
    prompt: "Bạn sẽ khai thác thông tin, nhận diện nguy cơ và phối hợp liên chuyên khoa như thế nào?",
    sourceRef:
      "Tình huống thực tế PK ĐHYK Phạm Ngọc Thạch — Chuyên khoa Y học Cổ truyền (TH 11.2: Tương tác thuốc Đông – Tây y, phối hợp Dược sĩ & BS Nội)",
    levels: {
      1: "Ghi nhận triệu chứng bầm tím vào phiếu khám và khuyên người bệnh tạm giảm bớt liều thuốc sắc ở nhà vài ngày xem vết bầm có tự tan không.",
      2: "Hỏi tên bài thuốc Bắc người bệnh đang uống để báo bác sĩ Y học Cổ truyền điều chỉnh lại vị thuốc cho nhẹ nhàng hơn.",
      3: "Khai thác đầy đủ cả đơn thuốc Tây y lẫn toàn bộ bài thuốc thảo dược và thực phẩm bổ sung đang dùng, kiểm tra thêm các dấu hiệu xuất huyết khác và báo ngay bác sĩ.",
      4: "Lập danh sách chi tiết thuốc chống đông, thuốc hạ áp cùng các thảo dược đang sử dụng, nhận diện sớm nguy cơ xuất huyết do tương tác thuốc và báo bác sĩ Y học Cổ truyền ưu tiên đánh giá.",
      5: "Khai thác toàn diện thuốc Tây y, bài thuốc thảo dược và dấu hiệu chảy máu niêm mạc, báo sớm bác sĩ Y học Cổ truyền đồng thời phối hợp dược sĩ Đông – Tây y và bác sĩ Nội khoa rà soát tương tác thuốc cùng chỉ định xét nghiệm đông máu và chức năng gan thận.",
    },
  },
];
