import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";

/**
 * [QWEN3] Ngân hàng 12 tình huống SJT chuẩn 5 bậc Patricia Benner tích hợp
 * lĩnh vực Y tế & BHYT trong Luật Bảo hiểm xã hội số 41/2024/QH15
 * (Văn bản hợp nhất số 19/VBHN-VPQH, xác thực ngày 12/02/2026 — hợp nhất
 * Luật Thanh tra 84/2025/QH15 hiệu lực 01/07/2025 và Luật Dân số 113/2025/QH15
 * hiệu lực 01/07/2026).
 *
 * Tuân thủ nghiêm ngặt:
 * 1. Chỉ áp dụng cho điều dưỡng nội bộ & RHM (loại trừ hoàn toàn dieu_duong_tong_quat và san_phu).
 * 2. Đúng ranh giới nghiệp vụ từng vị trí ngoại trú (.agents/rules/outpatient_competency_and_cron_rules.md).
 * 3. Cân bằng độ dài 5 phương án (24–34 từ/lựa chọn, chênh lệch max-min <= 6 từ), giọng điệu trung lập chuyên nghiệp.
 */
export const LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== CỤM A: HỢP ĐỒNG KCB BHYT & KIỂM TRA THỰC HIỆN HỢP ĐỒNG ====================
  {
    key: "bhxh-d16-d17-bhyt-contract-check",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, bạn tiếp nhận thông báo đoàn cơ quan bảo hiểm xã hội sẽ đến kiểm tra việc thực hiện hợp đồng khám bệnh, chữa bệnh bảo hiểm y tế theo quy định mới và nhận thấy một số hồ sơ ngoại trú còn thiếu đồng bộ thời điểm ghi nhận kỹ thuật.",
    prompt:
      "Bạn sẽ chuẩn bị hồ sơ và phối hợp làm việc với đoàn kiểm tra hợp đồng khám bệnh, chữa bệnh bảo hiểm y tế như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 16 khoản 1 & Điều 17 khoản 5 (Luật Thanh tra 84/2025/QH15, hiệu lực 01/07/2025)",
    levels: {
      1: "Tập hợp sẵn bảng kê chi phí ngoại trú trên phần mềm để xuất trình khi đoàn đến, các hồ sơ thiếu đồng bộ chờ đoàn hỏi cụ thể mới bổ sung.",
      2: "Rà soát nhanh nhóm hồ sơ nổi bật trong quý gần nhất để chuẩn bị trước, đồng thời nhắn các phòng tự kiểm tra ghi chép trước ngày làm việc.",
      3: "Đối chiếu các nhóm hồ sơ sai lệch theo phạm vi kiểm tra hợp đồng bảo hiểm y tế, tổng hợp nguyên nhân rõ ràng và báo lãnh đạo phân công.",
      4: "Phân loại điểm chưa đồng bộ giữa dữ liệu điện tử và sổ sách, trao đổi trước cùng các phòng để chuẩn hóa giải trình theo quy định kiểm tra mới.",
      5: "Chủ trì đối chiếu hồ sơ theo hợp đồng bảo hiểm y tế, lập phương án khắc phục nguyên nhân gốc cùng các bộ phận và xây dựng bảng kiểm nội bộ.",
    },
  },
  {
    key: "bhxh-d17-bhyt-rejection-coordination",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Tại {position}, tổ bảo hiểm y tế và Kế hoạch Nghiệp vụ gửi thông báo có một số ca ngoại trú bị cơ quan bảo hiểm xã hội cảnh báo nguy cơ từ chối chi trả do thiếu ghi nhận khớp thời điểm thực hiện dịch vụ kỹ thuật.",
    prompt:
      "Bạn sẽ phối hợp rà soát và xử lý thông báo cảnh báo nguy cơ từ chối thanh toán bảo hiểm y tế này như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 17 khoản 4, khoản 5; QĐ 130/QĐ-BYT",
    levels: {
      1: "Ghi nhận thông báo từ tổ bảo hiểm y tế để lưu ý cho các ca sắp tới, còn hồ sơ kỳ trước để bộ phận kế toán tự xử lý.",
      2: "Kiểm tra sơ bộ các ca thuộc phiên làm việc của mình xem thiếu thông tin nào không, rồi nhắn lại ngắn gọn cho tổ bảo hiểm y tế.",
      3: "Đối chiếu sổ theo dõi, phần mềm và thời điểm thực hiện kỹ thuật từng ca bị cảnh báo, gửi thông tin khách quan kịp thời cho tổ bảo hiểm.",
      4: "Phối hợp bác sĩ và tổ bảo hiểm y tế xác minh nguyên nhân lệch thời điểm, hoàn thiện giải trình đúng thực tế và điều chỉnh thao tác ghi nhận.",
      5: "Đối chiếu minh bạch từng hồ sơ bị cảnh báo cùng tổ bảo hiểm y tế, thống nhất bước kiểm tra chéo tại phòng để ngăn tái diễn sai sót.",
    },
  },
  {
    key: "bhxh-d18-bhyt-6month-reporting",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, khi tổng hợp số liệu đối chiếu định kỳ 06 tháng về tình hình thực hiện chính sách khám bệnh, chữa bệnh bảo hiểm y tế với cơ quan bảo hiểm xã hội, bạn nhận thấy tỷ lệ hồ sơ phải điều chỉnh chứng từ tăng nhẹ ở vài phòng.",
    prompt:
      "Bạn sẽ phân tích dữ liệu và tham mưu cải tiến quy trình phối hợp bảo hiểm y tế định kỳ như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 18 khoản 12 điểm b & Điều 17 khoản 5",
    levels: {
      1: "Hoàn thiện bảng số liệu tổng hợp đúng hạn đối chiếu định kỳ 06 tháng theo mẫu, đồng thời lưu danh sách hồ sơ điều chỉnh vào thư mục chung.",
      2: "Tổng hợp số liệu báo cáo đúng hạn và gửi danh sách hồ sơ bị điều chỉnh về từng phòng tương ứng để các bộ phận tự rút kinh nghiệm.",
      3: "Phân nhóm các lỗi chứng từ phổ biến trong 06 tháng qua, trình bày rõ xu hướng gửi Ban Giám đốc và đề xuất nhắc lại quy định liên quan.",
      4: "Đối chiếu dữ liệu lỗi theo từng khâu từ tiếp nhận đến hoàn tất hồ sơ, phối hợp các phòng thống nhất giải pháp sửa lỗi và theo dõi hằng tháng.",
      5: "Phân tích nguyên nhân gốc phục vụ đối chiếu 06 tháng, tham mưu chuẩn hóa cảnh báo sớm trên phần mềm và thiết lập phản hồi hai chiều liên phòng.",
    },
  },

  // ==================== CỤM B: CHỨNG TỪ Y TẾ NGOẠI TRÚ HƯỞNG CHẾ ĐỘ ỐM ĐAU ====================
  {
    key: "bhxh-d47-sick-leave-cert-accuracy",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "khnv"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Tại {position}, một người bệnh ngoại trú quay lại với vẻ lo lắng vì phát hiện Giấy chứng nhận nghỉ việc hưởng bảo hiểm xã hội vừa nhận bị sai thông tin hành chính và ngày nghỉ chưa khớp chỉ định của bác sĩ trên hệ thống.",
    prompt:
      "Bạn sẽ xử lý yêu cầu điều chỉnh Giấy chứng nhận nghỉ việc hưởng bảo hiểm xã hội này như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 47 khoản 2, khoản 4; TT 18/2022/TT-BYT",
    levels: {
      1: "Giải thích rằng giấy đã ký đóng dấu khó sửa ngay, hướng dẫn người bệnh mang nộp cơ quan xem bảo hiểm xã hội có yêu cầu chỉnh không.",
      2: "Thu lại tờ giấy cũ và ghi chú lỗi sai lên góc giấy, hẹn người bệnh để lại số điện thoại vài hôm sau quay lại nhận bản mới.",
      3: "Xin lỗi về sự bất tiện, đối chiếu thông tin hành chính và chỉ định trên phần mềm, liên hệ bác sĩ và bộ phận có thẩm quyền cấp lại.",
      4: "Tiếp nhận cầu thị, xác minh sai lệch bản giấy và dữ liệu điện tử, ưu tiên thu hồi bản sai và cấp lại đồng bộ cổng trong buổi.",
      5: "Xử lý thu hồi và cấp lại chứng từ đúng thẩm quyền kịp thời cho người bệnh, đồng thời ghi nhận lỗi nhập liệu để đề xuất bước kiểm chéo.",
    },
  },
  {
    key: "bhxh-d42-d43-longterm-disease-precursor",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, một người bệnh mắc bệnh thuộc danh mục bệnh cần chữa trị dài ngày của Bộ Y tế bày tỏ lo ngại rằng đơn thuốc bác sĩ kê có hoạt chất tiền chất sẽ khiến họ mất quyền hưởng chế độ ốm đau và quyền đóng bảo hiểm y tế khi nghỉ dài ngày.",
    prompt:
      "Bạn sẽ giải thích và hướng dẫn người bệnh theo đúng phạm vi điều dưỡng như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 4 khoản 1 điểm c, Điều 42 khoản 2 điểm b & Điều 43 khoản 2",
    levels: {
      1: "Động viên người bệnh cứ yên tâm dùng thuốc theo đơn bác sĩ đã kê, còn chế độ ốm đau hay bảo hiểm y tế nên tự hỏi cơ quan bảo hiểm.",
      2: "Trấn an người bệnh rằng thuốc kê tại phòng khám đều hợp lệ, nhắc giữ lại vỏ thuốc và đơn giấy để khi cơ quan bảo hiểm hỏi có căn cứ.",
      3: "Giải thích thuốc tiền chất dùng theo chỉ định người hành nghề tại cơ sở y tế không bị loại trừ chế độ ốm đau, nhắc lưu đủ chứng từ.",
      4: "Trấn an bằng ngoại lệ thuốc tiền chất theo chỉ định y khoa và quyền lợi bệnh chữa trị dài ngày, hướng dẫn lưu hồ sơ và mời hỏi bác sĩ.",
      5: "Giải đáp chuẩn xác quyền lợi ốm đau và bảo hiểm y tế khi điều trị dài ngày đúng ranh giới chuyên môn, rà soát chứng từ cùng người bệnh.",
    },
  },
  {
    key: "bhxh-d47-outpatient-after-inpatient",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "phong_kham"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Một người bệnh vừa xuất viện tuyến trên đến tái khám tại {position}, mang theo Giấy ra viện đã ghi rõ chỉ định nghỉ điều trị ngoại trú 10 ngày tiếp theo nhưng vẫn đề nghị phòng khám cấp thêm Giấy chứng nhận nghỉ việc hưởng bảo hiểm xã hội cho trùng 10 ngày đó.",
    prompt:
      "Bạn sẽ giải thích và phối hợp xử lý yêu cầu cấp trùng chứng từ ngoại trú này như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 47 khoản 2 điểm a, b, c",
    levels: {
      1: "Từ chối nhanh yêu cầu vì phòng khám không cấp giấy nghỉ cho người mới xuất viện nơi khác, đề nghị người bệnh quay lại bệnh viện cũ xin giấy.",
      2: "Nhận Giấy ra viện chuyển thẳng vào cho bác sĩ tự giải thích và quyết định, đồng thời mời người bệnh ngồi chờ đến lượt khám để hỏi trực tiếp.",
      3: "Giải thích lịch sự rằng Giấy ra viện có ghi thời gian điều trị ngoại trú sau nội trú đã là hồ sơ hợp lệ hưởng ốm đau, không cấp trùng.",
      4: "Kiểm tra thời hạn trên Giấy ra viện, giải thích quy định chứng từ ngoại trú để người bệnh yên tâm và báo bác sĩ chỉ cấp nối tiếp khi hết hạn.",
      5: "Tư vấn rõ giá trị pháp lý Giấy ra viện có chỉ định ngoại trú giúp tránh xin trùng, phối hợp bác sĩ đánh giá nhu cầu nghỉ kế tiếp.",
    },
  },

  // ==================== CỤM C: HỒ SƠ Y TẾ THAI SẢN NGOẠI TRÚ ====================
  {
    key: "bhxh-d50-d61-pregnancy-rest-cert",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "tiep_nhan"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 2,
    scenario:
      "Tại {position}, một thai phụ tham gia bảo hiểm xã hội bắt buộc được bác sĩ chỉ định nghỉ việc để dưỡng thai bày tỏ băn khoăn không rõ cần loại giấy xác nhận nào của cơ sở khám chữa bệnh và số lần được nghỉ đi khám thai theo quy định mới.",
    prompt:
      "Bạn sẽ hướng dẫn thai phụ về hồ sơ y tế hưởng chế độ thai sản ngoại trú như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 50 khoản 3, Điều 51 & Điều 61 khoản 1 điểm d, khoản 3, khoản 9",
    levels: {
      1: "Hướng dẫn thai phụ cầm sổ khám thai có chữ ký bác sĩ nộp nhân sự công ty làm thủ tục dưỡng thai, khi cần thêm giấy thì quay lại sau.",
      2: "Nhắc thai phụ nghỉ dưỡng thai cần giấy xác nhận của bác sĩ nên sang quầy hỏi mẫu, còn số ngày khám thai khuyên tự tra trên cổng bảo hiểm.",
      3: "Giải thích hồ sơ dưỡng thai cần giấy xác nhận của cơ sở y tế đúng mẫu Bộ Y tế, còn khám thai dùng Giấy chứng nhận nghỉ hưởng bảo hiểm.",
      4: "Hướng dẫn quyền nghỉ khám thai tối đa 05 lần mỗi lần tối đa 02 ngày làm việc, hỗ trợ giấy xác nhận dưỡng thai đúng mẫu và nhắc hạn nộp.",
      5: "Tư vấn rõ giấy xác nhận dưỡng thai và chứng từ khám thai đúng mẫu Bộ Y tế, kiểm tra khớp thông tin trước khi trao cho thai phụ.",
    },
  },
  {
    key: "bhxh-d50-d57-d61-infertility-contraception",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, một người lao động đến thực hiện biện pháp tránh thai tại cơ sở khám chữa bệnh hoặc đang theo dõi điều trị vô sinh tỏ ra e ngại khi hỏi về chứng từ nghỉ hưởng chế độ thai sản vì sợ lộ thông tin nhạy cảm với đồng nghiệp.",
    prompt:
      "Bạn sẽ trao đổi và hỗ trợ người bệnh hoàn thiện chứng từ y tế đúng quy định đồng thời giữ kín thông tin riêng tư như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 50 khoản 1 điểm e, khoản 5, Điều 57 & Điều 61 khoản 1 điểm a, khoản 3",
    levels: {
      1: "Trả lời ngắn tại khu chung rằng mọi giấy nghỉ hưởng bảo hiểm xã hội đều ghi nội dung theo mẫu chung, nên người bệnh cân nhắc có lấy không.",
      2: "Khuyên người bệnh yên tâm làm thủ thuật trước rồi cuối buổi ra quầy lấy giấy nghỉ như các ca khác, hạn chế trao đổi lâu để tránh chú ý.",
      3: "Mời trao đổi ở góc kín đáo, giải thích quyền hưởng chế độ khi tránh thai hoặc điều trị vô sinh và hướng dẫn nhận chứng từ trong phong bì kín.",
      4: "Bảo đảm không gian riêng tư, giải thích loại chứng từ hợp lệ cho điều trị vô sinh hoặc biện pháp tránh thai theo chỉ định và kiểm tra trước khi trao.",
      5: "Ứng xử kín đáo bảo vệ quyền riêng tư người bệnh, hỗ trợ hoàn thiện chứng từ thai sản đúng mẫu Bộ Y tế và thống nhất cách trao nhận riêng tư.",
    },
  },
  {
    key: "bhxh-d52-d53-d61-maternity-records",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv", "tiep_nhan"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, thân nhân của một người bệnh đến hỏi thủ tục trích sao bản tóm tắt hồ sơ bệnh án hoặc văn bản xác nhận của cơ sở khám chữa bệnh để hoàn thiện hồ sơ hưởng chế độ thai sản cho các tình huống đặc thù (sinh phẫu thuật, sinh con dưới 32 tuần hoặc thai sản theo quy định mới).",
    prompt:
      "Bạn sẽ hướng dẫn trình tự xác minh và cung cấp giấy tờ y tế phục vụ hồ sơ chế độ thai sản này như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 52, Điều 53 khoản 2 (Luật Dân số 113/2025/QH15, hiệu lực 01/07/2026) & Điều 61 khoản 2, 5, 9",
    levels: {
      1: "Hướng dẫn thân nhân photo tạm sổ khám bệnh đang giữ nộp cơ quan bảo hiểm trước, nếu họ yêu cầu bản tóm tắt có dấu thì quay lại làm đơn.",
      2: "Nhận họ tên người bệnh từ thân nhân rồi hẹn cuối tuần sau quay lại lấy hồ sơ, chưa kiểm tra giấy tờ chứng minh quyền đại diện hay ủy quyền.",
      3: "Giải thích rõ các giấy tờ hợp lệ trong hồ sơ thai sản, kiểm tra tư cách nhận thay hoặc văn bản ủy quyền và hướng dẫn nộp đơn trích sao.",
      4: "Tiếp nhận chu đáo, xác minh đầy đủ giấy ủy quyền hợp lệ, đối chiếu đúng nội dung cần xác nhận trên bản tóm tắt hồ sơ và hẹn rõ ngày trả.",
      5: "Hướng dẫn minh bạch căn cứ pháp lý mới về hồ sơ thai sản, xác minh chặt người đại diện và phối hợp lưu trữ trả chứng từ kịp hạn 45 ngày.",
    },
  },

  // ==================== CỤM D: BỆNH LÝ ĐẶC BIỆT, GIÁM ĐỊNH Y KHOA & HIV NGHỀ NGHIỆP ====================
  {
    key: "bhxh-d70-d102-d106-severe-illness-summary",
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["khnv", "tiep_nhan"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, một người bệnh đang điều trị bệnh nặng thuộc nhóm bệnh được hưởng bảo hiểm xã hội một lần (như ung thư, xơ gan mất bù, lao nặng, bại liệt hoặc AIDS) đến đề nghị cấp Bản tóm tắt hồ sơ bệnh án nhưng thể trạng mệt mỏi và chưa rõ giấy tờ cần mang theo.",
    prompt:
      "Bạn sẽ tiếp nhận, hỗ trợ và hoàn thiện thủ tục cấp Bản tóm tắt hồ sơ bệnh án cho người bệnh như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 70 khoản 1 điểm c, Điều 102 khoản 1 điểm c & Điều 106 khoản 3",
    levels: {
      1: "Đưa cho người bệnh mẫu đơn đề nghị trích sao hồ sơ bệnh án để tự điền thông tin tại bàn chờ, sau đó xếp xử lý hành chính theo thứ tự.",
      2: "Kiểm tra nhanh mã người bệnh trên phần mềm rồi giải thích họ cần tự photo căn cước công dân và sổ khám cũ bên ngoài trước khi quay lại nộp.",
      3: "Mời người bệnh ngồi nghỉ vị trí thuận tiện, hỗ trợ ghi đề nghị cấp Bản tóm tắt hồ sơ bệnh án đúng bảo mật và báo rõ quy trình trình ký.",
      4: "Ưu tiên hỗ trợ người bệnh suy yếu hoàn thiện yêu cầu trích sao, đối chiếu chẩn đoán theo đúng biểu mẫu và phối hợp rút ngắn thời gian chờ trả.",
      5: "Hỗ trợ người bệnh nặng làm thủ tục cấp Bản tóm tắt hồ sơ bệnh án đúng chuẩn pháp lý, kiểm tra kỹ thông tin trước trao và đề xuất luồng ưu tiên.",
    },
  },
  {
    key: "bhxh-d83-medical-assessment-dossier",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["khnv", "phong_kham", "ksk"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Tại {position}, một người bệnh chuẩn bị làm hồ sơ khám giám định mức suy giảm khả năng lao động tại Hội đồng Giám định Y khoa để giải quyết chế độ bảo hiểm xã hội đến hỏi liệu phòng khám có thể ký xác nhận tỷ lệ suy giảm lao động thay Hội đồng hay không.",
    prompt:
      "Bạn sẽ giải thích đúng thẩm quyền và hướng dẫn chuẩn bị giấy tờ chuyên môn cho người bệnh như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 83 khoản 1, khoản 2",
    levels: {
      1: "Trả lời ngắn rằng phòng khám ngoại trú không có chức năng giám định y khoa nên đề nghị người bệnh tự liên hệ cơ quan bảo hiểm hoặc bệnh viện lớn.",
      2: "Nhận sổ khám của người bệnh chuyển sang bác sĩ xem có thể viết vài dòng nhận xét mức ảnh hưởng sức khỏe vào giấy khám để họ mang nộp thử.",
      3: "Giải thích chỉ Hội đồng Giám định Y khoa có thẩm quyền kết luận tỷ lệ suy giảm lao động theo Bộ Y tế, còn phòng khám cấp bản tóm tắt hồ sơ.",
      4: "Tư vấn rõ thẩm quyền Hội đồng Giám định Y khoa theo Điều 83, hướng dẫn người bệnh kiểm tra đủ bản tóm tắt hồ sơ và kết quả cận lâm sàng.",
      5: "Giải thích minh bạch ranh giới thẩm quyền giám định y khoa và trách nhiệm cấp hồ sơ y tế chính xác, rà soát đủ chứng từ gốc giúp giảm đi lại.",
    },
  },
  {
    key: "bhxh-d64-occupational-hiv-exposure",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu", "thu_thuat", "sinh_hieu", "phong_kham", "sieu_am", "noi_soi_tmh", "ecg"],
    excludeGroups: ["dieu_duong_tong_quat", "san_phu"],
    targetTier: 3,
    scenario:
      "Trong ca làm việc tại {position}, một đồng nghiệp không may bị phơi nhiễm máu hoặc dịch cơ thể nghi nhiễm HIV khi đang thực hiện nhiệm vụ nhưng lại lo lắng muốn giấu kín, không lập biên bản tai nạn rủi ro nghề nghiệp vì ngại ảnh hưởng công việc.",
    prompt:
      "Bạn sẽ hỗ trợ đồng nghiệp xử trí phơi nhiễm và bảo vệ quyền lợi pháp lý theo Luật Bảo hiểm xã hội như thế nào?",
    sourceRef:
      "Luật Bảo hiểm xã hội số 41/2024/QH15 (VBHN 19/VBHN-VPQH) — Điều 64 khoản 1 điểm d, khoản 2 điểm c; TT 16/2018/TT-BYT",
    levels: {
      1: "Tôn trọng mong muốn giữ kín của đồng nghiệp, chỉ hỗ trợ rửa sát khuẩn vết thương tại chỗ rồi nhắc tự đi xét nghiệm bên ngoài để tránh gây lo lắng.",
      2: "Khuyên đồng nghiệp sơ cứu tại chỗ và theo dõi sức khỏe vài tuần tới, nếu sau này có kết quả bất thường mới báo lãnh đạo lập biên bản bổ sung.",
      3: "Hỗ trợ xử trí phơi nhiễm theo quy trình kiểm soát nhiễm khuẩn, giải thích lập biên bản tai nạn rủi ro nghề nghiệp giúp bảo vệ quyền lợi bảo hiểm xã hội.",
      4: "Đồng hành sơ cứu và đánh giá nguy cơ trong giờ vàng, hỗ trợ báo cáo bảo mật đúng quy định để lập biên bản rủi ro nghề nghiệp bảo đảm chế độ.",
      5: "Hỗ trợ sơ cứu, tiếp cận dự phòng sau phơi nhiễm và hoàn thiện biên bản tai nạn rủi ro nghề nghiệp đúng luật, giữ kín thông tin bảo vệ quyền lợi đồng nghiệp.",
    },
  },
];
