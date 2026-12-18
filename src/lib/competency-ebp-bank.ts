import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 16 tình huống SJT chuẩn 5 bậc Patricia Benner lồng ghép trọn vẹn 4 tầng
 * EBP Education & EBP Mentor cho phòng khám ngoại trú:
 * - Tầng 1: Hiểu và ứng dụng thực hành dựa trên bằng chứng (EBP Education) vào công việc hằng ngày.
 * - Tầng 2: Hình thức chỉ dẫn, kèm cặp người mới vào làm (định hướng phân tầng).
 * - Tầng 3: Hình thức chỉ dẫn người mới luân chuyển vị trí / đào tạo chéo giữa các phòng khám.
 * - Tầng 4: Vai trò EBP Mentor hỗ trợ, giúp đỡ chuyên môn cho đa vị trí (tôn trọng, không áp đặt).
 *
 * Nguồn tham khảo VERIFIED:
 * - Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549
 * - Fritz et al. (2026), Worldviews Evid Based Nurs, DOI: 10.1111/wvn.70116
 * - Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Đúng ranh giới nghiệp vụ 12 nhóm vị trí ngoại trú (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 2. Cân bằng độ dài 5 phương án (~20–32 từ/phương án), giọng trung lập chuyên nghiệp, không lộ đáp án đúng/sai thô thiển.
 * 3. Không nêu tên mô hình lý thuyết hay số hiệu văn bản trong scenario/prompt/levels (chỉ ghi ở sourceRef).
 */
export const EBP_MENTOR_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== TẦNG 1: HIỂU & ỨNG DỤNG EBP EDUCATION HẰNG NGÀY ====================
  {
    key: "ebp-t1-clinical-daily-update",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 2,
    scenario:
      "Phòng khám vừa phổ biến một cập nhật nhỏ về cách chuẩn bị người bệnh tại {position} dựa trên khuyến cáo chuyên môn mới, có một bước khác với thói quen bạn đã làm quen tay suốt nhiều năm qua.",
    prompt: "Bạn sẽ tiếp cận và áp dụng cập nhật dựa trên bằng chứng này vào công việc hằng ngày như thế nào?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549 — EBP Education tại phòng khám ngoại trú",
    levels: {
      1: "Tiếp tục thực hiện theo cách cũ đã quen tay để đảm bảo tốc độ trong giờ đông khách, khi nào quản lý nhắc trực tiếp thì mới điều chỉnh theo hướng dẫn mới.",
      2: "Đọc lướt qua thông báo mới rồi thử áp dụng rải rác ở những ca vắng khách, còn khi phòng khám đông người thì quay lại thao tác cũ cho nhanh.",
      3: "Đọc kỹ lý do chuyên môn của bước thay đổi, đặt tờ nhắc ngắn tại bàn làm việc và thực hiện đúng quy trình mới cho từng người bệnh trong ca trực.",
      4: "Tìm hiểu rõ bằng chứng lợi ích của thao tác mới, áp dụng nhất quán cho người bệnh và trao đổi ngắn với đồng nghiệp cùng phòng để thống nhất cách làm.",
      5: "Chủ động đối chiếu quy trình mới với thực tế tại phòng, áp dụng ổn định, ghi nhận các vướng mắc phát sinh trong tuần đầu để góp ý hoàn thiện cùng nhóm.",
    },
  },
  {
    key: "ebp-t1-vital-signs-evidence",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "cap_cuu", "ksk"],
    targetTier: 2,
    scenario:
      "Buổi sáng tại {position} khá đông, một đồng nghiệp thắc mắc vì sao vẫn cần cho người bệnh ngồi nghỉ đủ năm phút và đổi đúng cỡ băng quấn khi đo huyết áp thay vì đo nhanh cho kịp lượt chờ.",
    prompt: "Bạn sẽ giải thích và vận dụng kiến thức thực hành dựa trên bằng chứng trong tình huống này ra sao?",
    sourceRef: "Fritz et al. (2026), Worldviews Evid Based Nurs, DOI: 10.1111/wvn.70116 — Năng lực EBP của điều dưỡng ngoại trú",
    levels: {
      1: "Nói ngắn gọn rằng đây là quy định chung của phòng khám nên cứ làm đúng theo yêu cầu để tránh bị nhắc nhở khi kiểm tra chất lượng định kỳ.",
      2: "Đồng ý đo nhanh hơn với những người bệnh trông khỏe mạnh để giảm ùn tắc, chỉ để ngồi nghỉ đủ năm phút với người lớn tuổi hoặc có tiền sử tăng huyết áp.",
      3: "Giải thích nhẹ nhàng rằng đo vội hoặc sai cỡ băng quấn dễ làm chỉ số lệch cao giả, ảnh hưởng trực tiếp đến đánh giá và quyết định điều trị của bác sĩ.",
      4: "Chia sẻ ngắn gọn căn cứ chuyên môn về sai số huyết áp, đồng thời sắp xếp người bệnh ngồi nghỉ luân phiên trước bàn đo để vừa đúng chuẩn vừa không kéo dài chờ đợi.",
      5: "Giải thích rõ tác động của bằng chứng đo chuẩn lên an toàn người bệnh, bố trí nhịp nghỉ luân phiên hợp lý và gợi ý cả khu vực cùng thống nhất cách sắp xếp ghế chờ.",
    },
  },
  {
    key: "ebp-t1-reception-triage-evidence",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Khu Tiếp nhận vừa được hướng dẫn bổ sung hai câu hỏi sàng lọc ngắn về dấu hiệu mệt, khó thở hoặc đau ngực ngay khi đón tiếp người bệnh dựa trên bằng chứng giảm chậm trễ ca nguy cơ, dù khâu đăng ký đang khá bận.",
    prompt: "Bạn sẽ lồng ghép thay đổi dựa trên bằng chứng này vào quy trình đón tiếp như thế nào?",
    sourceRef: "Fritz et al. (2026), Worldviews Evid Based Nurs, DOI: 10.1111/wvn.70116 — Ứng dụng bằng chứng trong điều phối ngoại trú",
    levels: {
      1: "Ưu tiên nhập nhanh thông tin đăng ký theo đúng số thứ tự, chỉ hỏi thêm triệu chứng khi thấy người bệnh có biểu hiện mệt mỏi rõ ràng ngay trước quầy.",
      2: "Áp dụng hai câu hỏi sàng lọc trong những khung giờ vắng khách buổi chiều, còn giờ cao điểm sáng thì lược bớt để tránh làm người xếp hàng phía sau sốt ruột.",
      3: "Lồng ghép tự nhiên hai câu hỏi sàng lọc vào lời chào đón ngay lúc nhận giấy tờ, nếu phát hiện dấu hiệu cần lưu ý thì gọi điện thoại nội bộ báo khu chuyên môn ngay.",
      4: "Thực hiện đều đặn câu hỏi sàng lọc bằng giọng ấm áp, giải thích ngắn cho khách sau hiểu về quyền ưu tiên an toàn và phối hợp điện thoại nội bộ đón người bệnh kịp thời.",
      5: "Áp dụng nhất quán sàng lọc đầu vào kèm giao tiếp minh bạch, theo dõi xem câu hỏi nào người bệnh hay hiểu nhầm để trao đổi lại cùng nhóm Tiếp nhận tối ưu cách diễn đạt.",
    },
  },
  {
    key: "ebp-t1-khnv-evidence-sop",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Nhóm điều dưỡng chuyên khoa gửi đề xuất lên Phòng KHNV xin điều chỉnh một bước trong quy trình chuẩn bị người bệnh ngoại trú kèm theo tài liệu hướng dẫn chuyên môn mới được cập nhật.",
    prompt: "Với vai trò Phòng KHNV, bạn sẽ tiếp nhận và xử lý đề xuất dựa trên bằng chứng này như thế nào?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549 — Quản trị quy trình dựa trên bằng chứng tại phòng khám",
    levels: {
      1: "Ghi nhận đề xuất vào sổ theo dõi và trả lời rằng quy trình hiện tại vẫn đang vận hành ổn định, chờ đến kỳ rà soát cuối năm sẽ xem xét điều chỉnh một thể.",
      2: "Chuyển nguyên văn tài liệu nhóm điều dưỡng gửi sang lãnh đạo phòng khám xem trước, khi nào có chỉ đạo bằng văn bản thì mới tiến hành cập nhật biểu mẫu.",
      3: "Đối chiếu tài liệu nhóm gửi với quy định chuyên môn hiện hành của Bộ Y tế, kiểm tra tính phù hợp mặt bằng phòng khám rồi tổng hợp ý kiến trình Ban Giám đốc.",
      4: "Thẩm định nguồn tài liệu cùng bác sĩ chuyên khoa, mời đại diện điều dưỡng trao đổi tính khả thi từng bước và đề xuất chạy thử quy trình cập nhật trong hai tuần trước khi ban hành.",
      5: "Tổ chức rà soát bằng chứng liên chuyên khoa minh bạch, triển khai thí điểm có tiêu chí đánh giá rõ ràng, phản hồi trân trọng nhóm đề xuất để nuôi dưỡng văn hóa cải tiến toàn phòng khám.",
    },
  },

  // ==================== TẦNG 2: CHỈ DẪN, KÈM CẶP NGƯỜI MỚI VÀO LÀM (ONBOARDING PHÂN TẦNG) ====================
  {
    key: "ebp-t2-onboarding-tiered-clinical",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 3,
    scenario:
      "Một điều dưỡng mới vào làm tuần đầu tiên được phân công trực cùng bạn tại {position}. Bạn nhận thấy đồng nghiệp khá căng thẳng, sợ thao tác chậm làm ảnh hưởng tiến độ chung của bác sĩ và người bệnh.",
    prompt: "Bạn sẽ tổ chức cách chỉ dẫn và kèm cặp người mới theo từng bước như thế nào?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Mô hình định hướng phân tầng TSAM® cho điều dưỡng mới",
    levels: {
      1: "Khuyên đồng nghiệp cứ đứng quan sát trọn buổi sáng cho đỡ rối, tự mình xử lý hết các ca chính rồi cuối buổi rảnh mới nói lại tổng quan công việc.",
      2: "Giới thiệu nhanh toàn bộ quy trình phòng khám một lượt ngay đầu giờ rồi chia đôi danh sách người bệnh để đồng nghiệp tự làm dần cho quen tay.",
      3: "Giao trước những phần việc đơn giản, ít rủi ro như đón tiếp và chuẩn bị dụng cụ dưới sự quan sát của bạn, còn khâu chuyên môn chính bạn làm mẫu trước.",
      4: "Thống nhất mục tiêu nhỏ cho buổi trực theo từng nấc độ khó: làm quen chuẩn bị trước, khi đồng nghiệp vững tay mới chuyển sang thực hành bước kế tiếp có bạn đứng cạnh.",
      5: "Xây dựng nhịp kèm cặp phân tầng rõ ràng theo năng lực từng ngày, trấn an tâm lý để người mới thoải mái hỏi, kiểm tra an toàn sát sao và dành vài phút khen ngợi, góp ý nhẹ cuối ca.",
    },
  },
  {
    key: "ebp-t2-onboarding-sinh-hieu",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu"],
    targetTier: 2,
    scenario:
      "Bạn được phân công kèm một điều dưỡng mới vào làm ngày thứ hai tại khu Đo sinh hiệu. Khi lượng khách sáng bắt đầu đông, người mới lúng túng giữa việc đo chỉ số, nhập thông tin lên máy và hướng dẫn khách sang khu tiếp theo.",
    prompt: "Bạn sẽ phân tầng hướng dẫn thế nào để người mới nhanh vững tay mà vẫn giữ an toàn cho người bệnh?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Định hướng phân tầng theo nấc kỹ năng cho nhân sự mới",
    levels: {
      1: "Bảo đồng nghiệp tạm lùi sang bên quan sát bạn làm hết khung giờ cao điểm cho kịp lượt chờ, đến gần trưa vãn khách mới để đồng nghiệp thực hành lại.",
      2: "Để đồng nghiệp tự đo trọn gói từng người bệnh một từ đầu đến cuối như bình thường, bạn chỉ ngồi cạnh nhắc lại khi thấy đồng nghiệp thao tác hơi lâu.",
      3: "Chia nhịp phối hợp rõ: đồng nghiệp tập trung đo dấu hiệu sinh tồn chuẩn kỹ thuật và đọc to chỉ số, còn bạn hỗ trợ nhập máy và hướng dẫn lộ trình cho khách.",
      4: "Phân tầng theo mức độ tự tin: bắt đầu bằng việc đo và đối chiếu chỉ số dưới giám sát, khi thao tác mượt mới chuyển tiếp sang tự nhập liệu và nhận diện dấu hiệu bất thường.",
      5: "Thiết kế lộ trình kèm cặp từng nấc gọn gàng ngay trong ca, giải thích ngắn vì sao từng bước quan trọng, quan sát sát các ca chỉ số bất thường và tổng kết nhanh điểm tiến bộ cuối buổi.",
    },
  },
  {
    key: "ebp-t2-onboarding-tiep-nhan",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Một nhân sự mới vào làm tuần đầu đang được bạn kèm tại khu Tiếp nhận. Đồng nghiệp xử lý ổn các ca đăng ký thông thường nhưng rất dễ rối khi vừa nghe điện thoại đặt hẹn vừa tiếp nhận phiếu chỉ định từ bác sĩ đối tác bên ngoài.",
    prompt: "Bạn sẽ hướng dẫn và chia nấc công việc cho đồng nghiệp mới như thế nào?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Kèm cặp phân tầng giảm quá tải nhận thức cho nhân sự mới",
    levels: {
      1: "Đề nghị đồng nghiệp chỉ ngồi xem bạn xử lý toàn bộ các ca phức tạp trong tuần đầu, còn bản thân chỉ cần phát số thứ tự và hướng dẫn chỗ ngồi chờ.",
      2: "Khuyến khích đồng nghiệp cứ trực tiếp nghe điện thoại và nhận mọi loại hồ sơ ngay từ đầu để va chạm thực tế nhanh quen áp lực quầy Tiếp nhận.",
      3: "Phân công đồng nghiệp tập trung làm thật chắc nhóm ca đăng ký khám thường quy trước, còn điện thoại đặt hẹn và phiếu đối tác bạn trực tiếp xử lý kèm giải thích mẫu.",
      4: "Chia lộ trình rõ từng giai đoạn: vững đăng ký thường quy rồi mới tập nhận điện thoại đặt hẹn khi vắng khách, cuối cùng mới chuyển sang xử lý phiếu chỉ định đối tác dưới giám sát.",
      5: "Áp dụng kèm cặp từng nấc kết hợp ghi chú nhanh các mẫu câu giao tiếp chuẩn, hỗ trợ kịp thời khi khách đông và cuối buổi cùng điểm lại một tình huống hay gặp để đồng nghiệp thêm tự tin.",
    },
  },
  {
    key: "ebp-t2-khnv-onboarding-plan",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Phòng KHNV chuẩn bị tiếp nhận hai điều dưỡng mới vào làm và nhận phản hồi từ các đợt trước rằng người mới dễ choáng ngợp nếu phải học cùng lúc quá nhiều quy trình ngay trong hai tuần đầu.",
    prompt: "Với vai trò Phòng KHNV, bạn sẽ thiết kế khung định hướng cho người mới theo hướng nào?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Thiết kế chương trình định hướng phân tầng TSAM®",
    levels: {
      1: "Gửi toàn bộ bộ tài liệu quy trình của phòng khám cho người mới tự đọc trước trong ba ngày đầu, sau đó phân xuống trực ngay tại các phòng đang thiếu người.",
      2: "Sắp xếp người mới đi xoay vòng qua tất cả các vị trí trong phòng khám ngay tuần đầu tiên để sớm nắm bức tranh tổng thể rồi mới phân về một vị trí cố định.",
      3: "Chia lộ trình bốn tuần theo mức độ tăng dần từ quy trình an toàn cốt lõi đến thao tác vị trí chính, đồng thời phân công rõ một người hướng dẫn cố định cho từng bạn.",
      4: "Xây dựng bảng mục tiêu kỹ năng theo từng tuần kèm tiêu chí đạt rõ ràng trước khi chuyển nấc mới, và bố trí lịch trao đổi ngắn cuối tuần với cả người mới lẫn người kèm.",
      5: "Chuẩn hóa chương trình định hướng phân tầng có bảng kiểm năng lực, giảm tải định mức ca cho người kèm trong hai tuần đầu và thu thập phản hồi để tinh chỉnh liên tục cho các đợt sau.",
    },
  },

  // ==================== TẦNG 3: CHỈ DẪN NGƯỜI MỚI LUÂN CHUYỂN VỊ TRÍ / ĐÀO TẠO CHÉO ====================
  {
    key: "ebp-t3-cross-training-clinical",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 3,
    scenario:
      "Một điều dưỡng đã có kinh nghiệm ở bộ phận khác vừa được luân chuyển sang {position} để đào tạo chéo. Bạn nhận thấy đồng nghiệp vẫn vô tình áp dụng vài thói quen trình tự của vị trí cũ vào quy trình đặc thù tại đây.",
    prompt: "Bạn sẽ hướng dẫn đồng nghiệp luân chuyển vị trí này như thế nào để vừa tôn trọng kinh nghiệm vừa đảm bảo đúng chuẩn?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Đào tạo chéo phân tầng cho điều dưỡng luân chuyển",
    levels: {
      1: "Coi như đồng nghiệp đã có kinh nghiệm lâu năm nên để tự quan sát và tự điều chỉnh dần theo thực tế, tránh góp ý nhiều gây cảm giác mất tự nhiên.",
      2: "Nhắc ngay tại chỗ mỗi khi thấy đồng nghiệp làm khác với thói quen ở phòng mình để đồng nghiệp nhớ và sửa kịp thời trong các lượt khám tiếp theo.",
      3: "Ghi nhận nền tảng sẵn có của đồng nghiệp, sau đó chỉ rõ ba điểm khác biệt cốt lõi nhất giữa vị trí cũ và {position} kèm lý do chuyên môn để dễ ghi nhớ.",
      4: "Trò chuyện riêng ngắn đầu ca để đối chiếu điểm giống và khác giữa hai vị trí, thống nhất các bước bắt buộc giữ đúng chuẩn tại đây và thực hành cùng nhau vài ca đầu.",
      5: "Tôn trọng thế mạnh từ vị trí cũ, hệ thống hóa bảng so sánh ngắn những điểm đặc thù tại {position}, đồng hành kiểm chứng trong hai buổi đầu và cập nhật lại hướng dẫn đào tạo chéo chung.",
    },
  },
  {
    key: "ebp-t3-cross-training-frontline",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "sinh_hieu"],
    targetTier: 3,
    scenario:
      "Một đồng nghiệp quen làm trong phòng khám chuyên khoa được phân công sang đào tạo chéo tại {position} hai buổi sáng để sẵn sàng hỗ trợ khi có người nghỉ phép đột xuất, nhưng đồng nghiệp còn bỡ ngỡ với nhịp xử lý liên tục ở khu vực đầu vào.",
    prompt: "Bạn sẽ đồng hành hướng dẫn đồng nghiệp luân chuyển này theo cách nào?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Chuyển tiếp kỹ năng có cấu trúc khi đào tạo chéo",
    levels: {
      1: "Hướng dẫn nhanh các nút thao tác chính trong mười phút đầu rồi để đồng nghiệp tự đứng xử lý trọn ca nhằm tập phản xạ thực tế với áp lực khách đông.",
      2: "Để đồng nghiệp chủ yếu hỗ trợ những việc phụ như hướng dẫn ghế ngồi và phát giấy tờ, còn toàn bộ khâu thao tác chính mình tự làm cho nhanh và ít sai sót.",
      3: "Giải thích rõ mạch phối hợp đầu vào – đầu ra của {position}, cho đồng nghiệp làm thử từng nhóm tình huống quen thuộc trước khi tăng dần sang các tình huống ngoại lệ.",
      4: "Cùng đặt mục tiêu thực tế cho hai buổi đào tạo chéo, phân rõ phần việc đồng nghiệp làm chính có bạn đứng hỗ trợ phía sau và tổng kết nhanh những lỗi dễ gặp cuối mỗi buổi.",
      5: "Tạo tâm lý thoải mái khi luân chuyển, chia nấc kỹ năng từ ca phổ biến đến giờ cao điểm, đồng thời lắng nghe góc nhìn từ phòng chuyên khoa để hai khâu phối hợp ăn ý hơn.",
    },
  },
  {
    key: "ebp-t3-khnv-cross-training-matrix",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 4,
    scenario:
      "Phòng KHNV triển khai kế hoạch luân chuyển đào tạo chéo giữa các cụm phòng khám để chủ động nhân lực khi có phép đột xuất, nhưng một số điều dưỡng ngại thay đổi vì lo làm chậm hoặc mắc lỗi ở vị trí mới.",
    prompt: "Phòng KHNV sẽ tổ chức cơ chế hướng dẫn luân chuyển như thế nào để đội ngũ yên tâm tham gia?",
    sourceRef: "Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068 — Quản trị đào tạo chéo phân tầng giảm áp lực luân chuyển",
    levels: {
      1: "Thông báo rõ đây là yêu cầu bắt buộc trong kế hoạch phân công nhân sự chung để mọi người sắp xếp tinh thần và tự chủ động học hỏi khi đến lịch luân chuyển.",
      2: "Chỉ chọn luân chuyển những điều dưỡng trẻ mới vào nghề vì các bạn dễ thích nghi hơn, còn nhóm điều dưỡng lâu năm giữ nguyên vị trí cũ để tránh xáo trộn.",
      3: "Công bố trước lịch đào tạo chéo hai tuần kèm tài liệu tóm tắt đặc thù từng vị trí và bố trí điều dưỡng vững tay tại chỗ kèm cặp trong các buổi đầu.",
      4: "Thiết kế lộ trình luân chuyển theo cụm vị trí gần nhau trước, áp dụng bảng kiểm ba nấc (quan sát – làm cùng – tự chủ) và cam kết không đánh giá lỗi học việc trong giai đoạn tập sự.",
      5: "Triển khai đào tạo chéo phân tầng gắn với người hướng dẫn nòng cốt tại mỗi cụm, minh bạch mục tiêu hỗ trợ lẫn nhau, ghi nhận tiến bộ từng nấc và rà soát khối lượng ca để tránh quá tải kép.",
    },
  },

  // ==================== TẦNG 4: EBP MENTOR HỖ TRỢ, GIÚP ĐỠ CHUYÊN MÔN ĐA VỊ TRÍ ====================
  {
    key: "ebp-t4-mentor-multi-unit-support",
    domainCode: "P3",
    defaultScope: "support",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 4,
    scenario:
      "Biết bạn thường cập nhật tài liệu thực hành chính thống, một đồng nghiệp ở phòng khám khác gọi điện thoại nội bộ nhờ bạn tư vấn nhanh về cách xử lý một bước kỹ thuật mới gặp mà đồng nghiệp chưa thật chắc chắn.",
    prompt: "Với tinh thần người cố vấn chuyên môn dựa trên bằng chứng, bạn sẽ hỗ trợ đồng nghiệp đa vị trí này ra sao?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549 — Vai trò EBP Mentor hỗ trợ chuyên môn liên phòng",
    levels: {
      1: "Trả lời nhanh theo kinh nghiệm bản thân đã từng làm trước đây rồi kết thúc cuộc gọi sớm để quay lại tiếp tục xử lý danh sách người bệnh tại phòng mình.",
      2: "Nói đồng nghiệp tạm xử lý theo hướng an toàn nhất trước mắt rồi cuối buổi tự lên mạng hoặc mở sổ quy trình chung của phòng khám tìm đọc kỹ lại sau.",
      3: "Lắng nghe kỹ tình huống, chia sẻ rõ cách làm đúng theo hướng dẫn hiện hành của phòng khám và dặn nếu còn vướng với chỉ định bác sĩ thì xác nhận lại trực tiếp ngay.",
      4: "Hỏi ngắn bối cảnh cụ thể của người bệnh, hướng dẫn từng bước bám sát quy trình chuẩn kèm lý do chuyên môn dễ nhớ, và hẹn cuối buổi gửi lại đoạn tài liệu gốc để đồng nghiệp tự tin hơn.",
      5: "Giải đáp kịp thời bằng căn cứ rõ ràng với giọng điệu đồng hành, kiểm tra lại xem ca đã êm chưa và tóm tắt ngắn tình huống chia sẻ trong giao ban liên phòng.",
    },
  },
  {
    key: "ebp-t4-mentor-gentle-correction",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["phong_kham", "thu_thuat", "sinh_hieu", "tiep_nhan", "sieu_am", "ecg", "noi_soi_tmh", "cap_cuu", "ksk"],
    targetTier: 4,
    scenario:
      "Trong lúc phối hợp giữa các khu vực, bạn nhận thấy một đồng nghiệp lớn tuổi hơn ở bộ phận khác đang thực hiện một bước theo thói quen cũ, chưa khớp với hướng dẫn bằng chứng mới mà phòng khám vừa thống nhất.",
    prompt: "Bạn sẽ góp ý và hỗ trợ đồng nghiệp điều chỉnh như thế nào để giữ trọn sự tôn trọng và tinh thần gắn kết?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549 — Kỹ năng cố vấn EBP đồng hành, không áp đặt",
    levels: {
      1: "Giữ im lặng không nhắc vì đồng nghiệp có thâm niên hơn và tình huống trước mắt chưa gây ra hậu quả rõ rệt nào cho người bệnh trong buổi khám hôm đó.",
      2: "Nhắc thẳng ngay tại khu vực làm việc rằng phòng khám đã đổi quy trình rồi nên anh chị cần làm đúng theo bản mới để khỏi sai lệch giữa các phòng.",
      3: "Chờ lúc không có người bệnh ở cạnh, trao đổi riêng nhẹ nhàng về điểm quy trình vừa cập nhật và chia sẻ rằng phòng mình cũng đang tập làm quen cho đồng bộ.",
      4: "Ghi nhận sự tận tâm của đồng nghiệp, mời trao đổi riêng với thái độ cầu thị về lợi ích an toàn của bước mới kèm tài liệu ngắn dễ xem để hai bên cùng thống nhất thực hiện.",
      5: "Trao đổi riêng tinh tế trên tinh thần bảo vệ người bệnh, lắng nghe xem thao tác mới có điểm nào bất tiện để cùng phản hồi về nhóm chuyên môn hoàn thiện thêm.",
    },
  },
  {
    key: "ebp-t4-khnv-mentor-network",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 4,
    scenario:
      "Phòng KHNV muốn xây dựng mạng lưới điều dưỡng nòng cốt hỗ trợ thực hành dựa trên bằng chứng cho đa vị trí, nhưng lo ngại nếu triển khai thiếu khéo léo sẽ khiến đồng nghiệp cảm thấy bị giám sát hoặc áp đặt từ trên xuống.",
    prompt: "Bạn sẽ tham mưu cơ chế vận hành mạng lưới cố vấn chuyên môn này theo hướng nào?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549 — Xây dựng mạng lưới EBP Mentor tại hệ thống ngoại trú",
    levels: {
      1: "Chọn một vài điều dưỡng có thâm niên cao nhất giao thêm nhiệm vụ kiểm tra định kỳ các phòng khám và báo cáo danh sách người làm chưa đúng quy trình về KHNV.",
      2: "Gửi thông báo khuyến khích ai có thắc mắc chuyên môn thì tự chủ động hỏi những đồng nghiệp giỏi trong phòng khám, không cần thiết lập cơ chế phân công cụ thể.",
      3: "Lựa chọn điều dưỡng có chuyên môn vững và giao tiếp ôn hòa làm đầu mối hỗ trợ từng cụm phòng, định vị rõ vai trò là người giải đáp và chia sẻ tài liệu chứ không chấm điểm.",
      4: "Xây dựng tiêu chí chọn người cố vấn, tổ chức buổi tập huấn ngắn về kỹ năng tra cứu bằng chứng và góp ý đồng hành, đồng thời tạo kênh hỏi đáp nhanh giữa các cụm vị trí.",
      5: "Thiết lập mạng lưới cố vấn liên vị trí theo tinh thần nâng đỡ không đổ lỗi, cân đối thời lượng tránh quá tải và tổng hợp câu hỏi thực tế thành sổ tay chung.",
    },
  },

  // ==================== NHÓM NGOÀI PK: NỮ HỘ SINH / SẢN - PHỤ KHOA (KHÔNG HIS/BHYT NỘI BỘ) ====================
  {
    key: "ebp-san-phu-evidence-mentor",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 3,
    scenario:
      "Tại khu vực khám Sản - Phụ khoa ngoại trú, một nữ hộ sinh trẻ mới nhận việc còn lúng túng khi hướng dẫn thai phụ nhận diện các dấu hiệu cảnh báo cần tái khám ngay và băn khoăn vì ghi chú cũ có vài chi tiết khác tài liệu mới.",
    prompt: "Bạn sẽ hướng dẫn và đồng hành cùng đồng nghiệp trẻ dựa trên thực hành có bằng chứng như thế nào?",
    sourceRef: "Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549; Julson et al. (2024), J Nurses Prof Dev, DOI: 10.1097/nnd.0000000000001068",
    levels: {
      1: "Đưa lại tờ ghi chú kinh nghiệm cũ bạn hay dùng và dặn đồng nghiệp cứ đọc thuộc những ý chính đó để tư vấn nhanh cho thai phụ trong các buổi khám đông.",
      2: "Khuyên đồng nghiệp tự tra cứu lại toàn bộ sách giáo khoa và hướng dẫn Sản khoa mới ở nhà rồi tuần sau đi làm hãy áp dụng vào việc tư vấn thai phụ.",
      3: "Cùng đồng nghiệp đối chiếu nhanh các dấu hiệu cảnh báo theo hướng dẫn chuyên môn cập nhật, làm mẫu một ca tư vấn ngắn gọn rồi để đồng nghiệp thực hành ca kế tiếp.",
      4: "Phân tầng hướng dẫn rõ từng nhóm dấu hiệu nguy hiểm theo tuổi thai, giải thích vì sao tài liệu mới thay đổi cách dặn dò và lắng nghe đồng nghiệp tư vấn thử để góp ý nhẹ nhàng.",
      5: "Đồng hành ôn lại căn cứ chuyên môn mới một cách ấm áp, luyện cách hỏi lại xem thai phụ đã hiểu đúng chưa và cùng soạn bản tóm tắt ngắn cho người mới.",
    },
  },

  // ==================== NHÓM NGOÀI PK: ĐIỀU DƯỠNG TỔNG QUÁT (ẤM ÁP, TRUYỀN CẢM HỨNG, KHÔNG HIS/BHYT) ====================
  {
    key: "ebp-ext-general-learning-mentor",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Dù hiện tại không trực tiếp làm lâm sàng hằng ngày, bạn vừa đọc được chia sẻ về việc các điều dưỡng đi trước sẵn sàng kèm cặp từng bước nhỏ, giúp người học lại kiến thức chăm sóc dựa trên bằng chứng mà không bị áp lực sợ quên nghề.",
    prompt: "Nếu có cơ hội tham gia một nhóm học tập và đồng hành nghề nghiệp như vậy, bạn sẽ chọn cách kết nối nào?",
    sourceRef: "Fritz et al. (2026), Worldviews Evid Based Nurs, DOI: 10.1111/wvn.70116; Miller et al. (2026), J Ambul Care Manage, DOI: 10.1097/jac.0000000000000549",
    levels: {
      1: "Lưu lại bài viết để tham khảo khi rảnh vì nghĩ bản thân đã tạm rời lâm sàng một thời gian nên khó bắt kịp các kiến thức chăm sóc cập nhật hiện nay.",
      2: "Theo dõi lặng lẽ các bài chia sẻ chuyên môn trong nhóm để đọc thêm kiến thức cho gia đình, nhưng ngại đặt câu hỏi vì sợ mọi người thấy mình quên kiến thức cũ.",
      3: "Bắt đầu từ một chủ đề chăm sóc gần gũi như theo dõi huyết áp hay sơ cứu cơ bản, đọc tóm tắt dễ hiểu và mạnh dạn hỏi thêm khi có điểm chưa rõ.",
      4: "Chủ động kết nối với một người hướng dẫn thân thiện để đặt mục tiêu ôn lại từng kỹ năng nhỏ mỗi tháng, kết hợp lắng nghe chia sẻ thực tế từ đồng nghiệp đang làm nghề.",
      5: "Xem mỗi buổi học ngắn là cơ hội nuôi dưỡng lại tình yêu nghề, cởi mở trao đổi góc nhìn hiện tại và động viên đồng nghiệp khác cùng từng bước quay lại.",
    },
  },
];
