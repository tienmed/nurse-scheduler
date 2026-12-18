import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";
import { CLINIC_SPECIALTY_PRACTICE_TEMPLATES } from "@/lib/competency-clinic-specialty-bank";

/**
 * [QWEN3] Kho Tình Huống Chuyên Môn Thực Tế Tại Phòng Khám (Clinic Practice Bank).
 *
 * Chuyển hóa các bảng tra nhanh, hướng dẫn nội bộ vừa ban hành và tình huống thực chiến
 * phát sinh tại Phòng khám Đa khoa Trường ĐHYK Phạm Ngọc Thạch thành tình huống SJT
 * chuẩn 5 bậc Patricia Benner để đánh giá năng lực chuyên môn sát thực tế hằng ngày.
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Chuẩn 100% thực tế phòng khám ([P0-OPS-26]): thân tình huống và 5 phương án chỉ diễn đạt
 *    hành động đời thực, không nêu tên mô hình lý thuyết hay số hiệu văn bản (chỉ ghi ở sourceRef).
 * 2. Cân bằng độ dài 5 phương án (~22–34 từ/phương án), giọng điệu trung lập không lộ đáp án.
 * 3. Đúng ranh giới vị trí nghiệp vụ (.agents/rules/outpatient_competency_and_cron_rules.md).
 */
export const CLINIC_PRACTICE_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== HD-KSK-SH02 (v1.1 — 18/12/2026): BẢNG TRA NHANH ĐO SINH HIỆU TRONG KSK ====================
  {
    key: "clinic-hd-ksk-sh02-4-indicators",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 1,
    scenario:
      "Buổi sáng đông khách đi khám sức khỏe tại bàn đo sinh hiệu, một khách hàng đang vội xin bỏ qua bước đo chiều cao và cân nặng vì nhớ sẵn số đo ở nhà, chỉ muốn đo nhanh huyết áp để vào khám ngay.",
    prompt: "Bạn sẽ xử lý yêu cầu này như thế nào khi thực hiện đo sinh hiệu và nhập dữ liệu lên phần mềm HMEDIC?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Quy tắc bắt buộc đủ 4 chỉ số tại bàn Đo sinh hiệu",
    levels: {
      1: "Tạm ghi số chiều cao và cân nặng theo lời khách đọc rồi đo huyết áp, chọn luôn mức phân loại thể lực để khách kịp vào phòng khám chuyên khoa.",
      2: "Đo huyết áp và mạch trước cho khách, bỏ trống chiều cao với cân nặng trên phần mềm HMEDIC rồi dặn khách lát quay lại bổ sung sau khi khám xong.",
      3: "Giải thích nhẹ nhàng rằng quy trình bắt buộc phải đo đủ cả bốn chỉ số chiều cao, cân nặng, huyết áp và mạch mới được phép chốt phân loại trên hệ thống.",
      4: "Giải thích ngắn gọn lý do cần đo trực tiếp đủ bốn chỉ số để phần mềm HMEDIC mở khóa phân loại chính xác, đồng thời thao tác nhanh gọn giúp khách không phải chờ lâu.",
      5: "Thuyết phục khéo léo để khách hoàn tất đủ bốn chỉ số đúng kỹ thuật trong vòng chưa đầy hai phút, tránh treo hồ sơ chưa phân loại và hướng dẫn luồng di chuyển gọn cho lượt kế tiếp.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-bmi-vs-hmedic",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 2,
    scenario:
      "Tại bàn đo sinh hiệu trong buổi khám sức khỏe, một khách hàng cao 165 cm và nặng 72 kg, huyết áp 118/76 mmHg, mạch 74 lần/phút. Đối chiếu bảng tra nhanh thấy cân nặng nằm ở cột thừa cân, nhưng khách nhờ bạn chọn Thể lực Loại I cho đẹp hồ sơ.",
    prompt: "Bạn sẽ trao đổi với khách hàng và nhập ô Phân loại Thể lực trên phần mềm HMEDIC như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Phân định ô Phân loại Thể lực theo cột BMI trên HMEDIC",
    levels: {
      1: "Chọn tạm Phân loại Thể lực Loại I vì huyết áp và mạch của khách đều bình thường, tránh mất thời gian tranh luận khi bàn đo đang có nhiều người chờ.",
      2: "Từ chối yêu cầu của khách với lý do quy định không cho phép, nhập Thể lực Loại II lên phần mềm HMEDIC rồi mời khách sang phòng khám tiếp theo.",
      3: "Giải thích rõ ô Phân loại Thể lực bắt buộc chốt theo chiều cao và cân nặng trên bảng tra nhanh để khớp kiểm tra tự động của HMEDIC nên phải chọn Loại II.",
      4: "Chỉ nhẹ trên bảng tra nhanh cho khách thấy mốc cân nặng tương ứng với chiều cao 165 cm, giải thích hệ thống HMEDIC tự đối chiếu nên ghi đúng Loại II giúp hồ sơ hợp lệ.",
      5: "Giải thích minh bạch và tôn trọng giúp khách hiểu rõ Thể lực Loại II chỉ phản ánh chỉ số cân nặng hiện tại chứ không đánh giá bệnh lý nặng, nhập chuẩn HMEDIC và động viên khách trao đổi thêm dinh dưỡng với bác sĩ.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-honest-bp-hr-internal-med",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 2,
    scenario:
      "Một khách hàng đi khám sức khỏe có chiều cao và cân nặng nằm gọn trong cột bình thường, nhưng đo huyết áp lần đầu là 148/94 mmHg và mạch 114 lần/phút. Khách nói do hồi hộp nên nhờ bạn ghi thấp xuống một chút cho khỏi rắc rối.",
    prompt: "Bạn sẽ xử lý việc đo lại, ghi nhận số đo và chuyển thông tin sang bác sĩ Nội khoa như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Quy trình xử trí mức Loại III và chuyển bác sĩ Nội chốt Tuần hoàn",
    levels: {
      1: "Ghi ngay kết quả lần đo đầu vào phiếu khám, xếp luôn kết luận chung mức Loại III rồi hướng dẫn khách tự mang phiếu sang phòng khám Nội chờ đến lượt.",
      2: "Cho khách ngồi nghỉ vài phút rồi đo lại, nếu huyết áp giảm xuống dưới mức ban đầu thì chỉ cần ghi số đo thấp hơn vào phần mềm và không cần ghi chú thêm.",
      3: "Mời khách nghỉ yên từ năm đến mười phút rồi đo lại lần hai, ghi trung thực số đo thực tế lên hệ thống và khoanh đỏ huyết áp với mạch để bác sĩ Nội theo dõi.",
      4: "Cho khách nghỉ đủ năm đến mười phút trong tư thế thoải mái rồi đo lại, giữ Thể lực đúng theo cân nặng và ghi trung thực số đo kèm khoanh đỏ chuyển bác sĩ Nội chốt chuyên khoa Tuần hoàn.",
      5: "Trấn an để khách giảm hồi hộp, nghỉ đủ năm đến mười phút đo lại đúng tư thế, nhập trung thực kết quả không hạ thấp số đo, khoanh đỏ chuyển bác sĩ Nội đánh giá Tuần hoàn và dặn khách ngồi chờ nơi thoáng mát.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-technique-and-type4",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 2,
    scenario:
      "Một khách hàng vừa đi nhanh từ bãi xe lên bàn đo sinh hiệu, vẫn mặc áo khoác dày và ngồi bắt chéo chân. Đo lần đầu ghi nhận huyết áp 166/102 mmHg, mạch 96 lần/phút, chưa có triệu chứng đau ngực hay khó thở.",
    prompt: "Bạn sẽ chuẩn hóa kỹ thuật đo lại và điều phối trường hợp này như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Checklist kỹ thuật đo chuẩn và xử trí mức Loại IV",
    levels: {
      1: "Ghi nhận luôn mức huyết áp 166/102 mmHg vào phiếu khám để khỏi ùn tắc hàng chờ, sau đó nhắc khách vào phòng khám Nội nói lại với bác sĩ về việc mới đi bộ lên.",
      2: "Nhờ khách ngồi nghỉ một lúc khoảng hai phút rồi đo lại ngay trên tay áo khoác để kiểm tra xem huyết áp có giảm bớt so với lần đo đầu tiên hay không.",
      3: "Hướng dẫn khách cởi áo khoác dày, ngồi tựa lưng không bắt chéo chân, đặt tay ngang tim, nghỉ mười phút rồi đo lại; nếu vẫn ở mức tăng huyết áp độ hai thì khoanh đỏ chuyển bác sĩ Nội.",
      4: "Chỉnh đúng tư thế nghỉ tối thiểu mười phút, quấn bao đo trực tiếp trên cánh tay ngang tim rồi đo lại; khi kết quả vẫn ở ngưỡng Loại IV thì ghi trung thực và báo ngay bác sĩ Nội khám ưu tiên.",
      5: "Chuẩn hóa trọn vẹn tư thế nghỉ mười phút và kỹ thuật đo trực tiếp, theo dõi sắc mặt trong lúc chờ; nếu kết quả lặp lại vẫn ở mức Loại IV thì báo ngay bác sĩ Nội ưu tiên tiếp nhận và giải thích nhẹ nhàng giúp khách yên tâm.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-red-flag-type5",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 3,
    scenario:
      "Trong lượt đo sinh hiệu cho đoàn khám sức khỏe, bạn đo được một khách hàng có huyết áp 184/112 mmHg, mạch 122 lần/phút; đồng thời khách than chóng mặt, xây xẩm và bắt đầu vã mồ hôi nhẹ.",
    prompt: "Bạn sẽ ưu tiên hành động nào ngay tại bàn đo sinh hiệu trong tình huống cờ đỏ này?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Cờ đỏ an toàn Loại V tại bàn Đo sinh hiệu",
    levels: {
      1: "Cho khách ngồi nghỉ ngay tại ghế chờ phía ngoài bàn đo khoảng mười phút để đo lại lần hai xem huyết áp có hạ xuống không rồi mới tính tiếp.",
      2: "Nhập nhanh chỉ số vào phần mềm HMEDIC, khoanh đỏ phiếu khám sức khỏe rồi nhờ người đi cùng đưa khách sang phòng khám Nội xin khám trước.",
      3: "Dừng ngay quy trình khám sức khỏe, đỡ khách ngồi hoặc nằm nghỉ ở tư thế an toàn và gọi điện nội bộ báo ngay cho bác sĩ trực đến đánh giá.",
      4: "Kích hoạt xử trí khẩn tại chỗ bằng cách dừng khám ngay, bố trí khách nằm nghỉ an toàn có người theo sát, báo ngay bác sĩ trực kèm đầy đủ chỉ số huyết áp, mạch và triệu chứng hiện có.",
      5: "Dừng khám lập tức, đảm bảo tư thế nằm an toàn và không để khách tự di chuyển, gọi báo bác sĩ trực cùng khu cấp cứu tiếp nhận ngay, bàn giao chính xác mốc thời gian với số đo thực tế và trấn an người đi cùng.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-worst-level-rule",
    domainCode: "P2",
    defaultScope: "adjacent",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 3,
    scenario:
      "Khi luân chuyển hỗ trợ bàn đo sinh hiệu, bạn gặp một khách hàng có cân nặng rơi vào cột Thừa cân (Loại II), huyết áp 124/80 mmHg (Loại I), nhưng mạch đo hai lần cách nhau mười phút vẫn là 122 lần/phút và chưa có triệu chứng cấp.",
    prompt: "Bạn sẽ áp dụng quy tắc phân loại và phối hợp liên khâu với bác sĩ Nội khoa như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Quy tắc lấy mức nặng nhất và phối hợp chốt Tuần hoàn",
    levels: {
      1: "Chọn phân loại chung mức Loại II theo chỉ số cân nặng vì huyết áp bình thường và khách hoàn toàn tỉnh táo, không có dấu hiệu mệt hay khó thở.",
      2: "Chọn Thể lực Loại IV theo mức mạch nhanh rồi chuyển khách đi khám lần lượt các phòng chuyên khoa khác trước khi vào phòng khám Nội.",
      3: "Chọn ô Phân loại Thể lực là Loại II đúng theo cột cân nặng, ghi trung thực mạch 122 lần/phút và khoanh đỏ chuyển bác sĩ Nội đánh giá ưu tiên.",
      4: "Chốt Thể lực Loại II đúng theo bảng tra nhanh cân nặng, giữ nguyên số đo mạch thực tế hai lần đo và báo ngay bác sĩ Nội khám ưu tiên để chốt chuyên khoa Tuần hoàn theo mức nặng nhất.",
      5: "Phân tách rạch ròi ô Thể lực Loại II theo cân nặng và ghi trung thực hai lần đo mạch mức Loại IV, liên hệ trực tiếp bác sĩ Nội ưu tiên tiếp nhận để kết luận sức khỏe chung phản ánh đúng mức nặng nhất mà không bỏ sót nguy cơ tim mạch.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-recruitment-threshold",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 3,
    scenario:
      "Trong buổi khám sức khỏe tuyển dụng, một ứng viên nữ tháo giày đứng lên thước đo chiều cao đạt 142 cm và cân nặng 40 kg, huyết áp 110/70 mmHg, mạch 76 lần/phút. Ứng viên hỏi vì sao bạn phải ghi chú riêng dù thấy mình vẫn khỏe mạnh.",
    prompt: "Bạn sẽ đo kiểm tra, ghi nhận và trao đổi với ứng viên này như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026); QĐ 1613/BYT-QĐ: Ngưỡng chiều cao và cân nặng khám tuyển",
    levels: {
      1: "Kiểm tra thấy cân nặng và chiều cao tương đối cân đối theo bảng tra nhanh nên chọn Thể lực Loại I và không cần ghi chú thêm để ứng viên yên tâm.",
      2: "Đo lại chiều cao một lần nữa cho khách mang giày đế thấp xem có đủ 143 cm không rồi mới nhập lên hệ thống HMEDIC.",
      3: "Đảm bảo khách đã tháo giày và mũ, đo lại chiều cao theo đơn vị centimet, nhập trung thực 142 cm cùng cân nặng và ghi chú đúng ngưỡng khám tuyển để bác sĩ kết luận.",
      4: "Kiểm tra lại kỹ thuật đo chiều cao chuẩn không giày mũ, nhập trung thực số đo theo centimet, đối chiếu thêm ngưỡng khám tuyển riêng cho nữ dưới 143 cm và giải thích nhẹ nhàng để bác sĩ xem xét kết luận.",
      5: "Đo xác nhận lại cẩn thận đúng tư thế chuẩn, ghi trung thực số đo cùng lưu ý ngưỡng khám tuyển riêng vào hồ sơ chuyển bác sĩ, đồng thời trao đổi tế nhị và tôn trọng để ứng viên hiểu rõ căn cứ phân loại mà không bị tủi thân.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-quick-table-team-rotation",
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 3,
    scenario:
      "Đầu giờ sáng có đoàn khám sức khỏe đông, một đồng nghiệp điều dưỡng phòng khám được điều sang tăng cường bàn đo sinh hiệu nhưng vẫn bấm máy tính cầm tay tính chỉ số khối cơ thể cho từng người, khiến hàng chờ bắt đầu dồn ứ.",
    prompt: "Bạn sẽ phối hợp hỗ trợ đồng nghiệp như thế nào để đảm bảo đúng quy chuẩn và giải tỏa ùn ứ?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026): Bảng tra nhanh 5 giây tại bàn Đo sinh hiệu và phối hợp luân chuyển",
    levels: {
      1: "Để đồng nghiệp tự làm theo cách quen thuộc nhằm tránh gây áp lực, còn mình cố gắng đo thật nhanh phần khách bên bàn mình để bù lại tốc độ.",
      2: "Nhắc đồng nghiệp tạm bỏ qua việc kiểm tra cột cân nặng mà cứ nhập thẳng số liệu vào máy tính để rút ngắn thời gian từng lượt đo.",
      3: "Chỉ ngay cho đồng nghiệp bảng tra nhanh cân nặng theo chiều cao dán tại bàn đo để đối chiếu cột phân loại trong vài giây mà không cần bấm máy tính từng ca.",
      4: "Hướng dẫn nhanh trong một phút cách tra ngang theo mốc chiều cao trên bảng ép nhựa tại bàn, thống nhất nguyên tắc đủ bốn chỉ số và cách khoanh đỏ ca bất thường gửi phòng khám Nội.",
      5: "Hỗ trợ đồng nghiệp làm quen ngay bảng tra nhanh năm giây và bộ ba lưu ý bắt buộc tại bàn đo, phân chia nhịp đón khách với nhập máy hợp lý giữa hai người; cuối buổi phản hồi tổ trực bổ sung bản hướng dẫn ngắn cho nhân sự luân chuyển.",
    },
  },
  {
    key: "clinic-hd-ksk-sh02-khnv-audit-sync",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv", "ksk"],
    targetTier: 4,
    scenario:
      "Sau tuần đầu áp dụng bảng tra nhanh phân loại tại bàn đo sinh hiệu cho các đoàn khám sức khỏe, khi rà soát dữ liệu trên phần mềm HMEDIC, bạn phát hiện một số phiếu bị treo chưa phân loại do thiếu chỉ số mạch và vài ca huyết áp cao chưa được khoanh đỏ báo sớm cho phòng khám Nội.",
    prompt: "Trong vai trò điều phối chuyên môn tại {position}, bạn sẽ xử lý và chuẩn hóa lại quy trình như thế nào?",
    sourceRef:
      "Hướng dẫn nội bộ PK ĐHYK Phạm Ngọc Thạch HD-KSK-SH02 (v1.1 — 18/12/2026); Thông tư 25/2026/TT-BYT: Giám sát chất lượng hồ sơ KSK",
    levels: {
      1: "Gửi danh sách các phiếu bị thiếu dữ liệu về lại bàn đo sinh hiệu yêu cầu nhân viên tự kiểm tra và chú ý cẩn thận hơn trong các đợt khám tuần sau.",
      2: "Gọi điện nhắc riêng từng điều dưỡng đã trực bàn đo hôm đó rút kinh nghiệm không được để sót mạch và phải nhớ khoanh đỏ khi huyết áp bất thường.",
      3: "Tổng hợp cụ thể các lỗi hay gặp trên HMEDIC, trao đổi trực tiếp với nhóm đo sinh hiệu và điều dưỡng luân chuyển để thống nhất lại ba bước kiểm tra trước khi chuyển phiếu.",
      4: "Phân tích rõ nhóm lỗi rơi nhiều vào ca tăng cường giờ cao điểm, tổ chức nhắc nhanh năm phút đầu tuần về bảng tra nhanh và quy tắc khoanh đỏ chuyển bác sĩ Nội, đồng thời rà soát lại tỷ lệ phiếu treo sau một tuần.",
      5: "Đối chiếu dữ liệu lỗi theo từng khung giờ và vị trí luân chuyển để tìm điểm nghẽn thực sự, phối hợp điều dưỡng trưởng cùng bác sĩ Nội thống nhất quy trình bàn giao gọn rõ, bổ sung nhắc kiểm đủ bốn chỉ số ngay đầu ca và theo dõi chỉ số hoàn thiện hồ sơ định kỳ.",
    },
  },
  ...CLINIC_SPECIALTY_PRACTICE_TEMPLATES,
];
