import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";
import type { PositionGroupKey } from "@/lib/competency-framework";

/**
 * [QWEN3] Ngân hàng tình huống SJT chuẩn 5 bậc Patricia Benner tích hợp Quyết định 4079/QĐ-BYT
 * ngày 28/12/2026 của Bộ Y tế — Hướng dẫn khử khuẩn, tiệt khuẩn dụng cụ, thiết bị y tế trong các cơ sở KBCB
 * (thay thế Quyết định 3671/QĐ-BYT).
 *
 * Quy chuẩn bắt buộc:
 * 1. Đúng ranh giới nghiệp vụ 13 nhóm vị trí ngoại trú (bao gồm nhóm Thanh trùng & nhóm Ngoài PK).
 * 2. Cân bằng độ dài 5 phương án (~20–32 từ/phương án), giọng điệu trung lập chuyên nghiệp, không lộ đáp án đúng nhất.
 * 3. Tuyệt đối KHÔNG nêu số hiệu văn bản hay tên mô hình lý thuyết trong scenario/prompt/levels (chỉ ghi ở sourceRef).
 */
export const QD4079_SOURCE_REF_REGEX = /4079\/QĐ-BYT/i;

export function buildQd4079PromptBlock(primaryGroup: PositionGroupKey): string {
  const group = String(primaryGroup);

  if (group === "dieu_duong_tong_quat" || group === "tiep_nhan") {
    return "";
  }

  let focusDetail = "";

  switch (group) {
    case "thanh_trung":
      focusDetail =
        "Phòng Thanh trùng tập trung: phân luồng một chiều bẩn → rửa → kiểm tra/đóng gói → tiệt khuẩn → kho sạch → cấp phát; tách riêng bồn rửa dụng cụ ≥ 3 ngăn với bồn vệ sinh tay; làm sạch ngay bằng chất tẩy rửa enzyme và không ngâm qua đêm; làm khô kỹ bằng khí nén lọc không dầu/bụi; đóng gói túi ép ≤ 75% dung tích, chừa mép ≥ 3 cm, chỉ thị hóa học trong gói ở vị trí khó tiếp xúc, dán đủ 5 thông tin nhãn; xếp đứng giấy áp giấy hoặc giấy áp nhựa không chạm thành buồng; giám sát 3 tầng (cơ học mỗi mẻ, thử nghiệm loại bỏ không khí đầu ngày, chỉ thị sinh học hằng tuần & mỗi mẻ cấy ghép kèm ống chứng); kho 22–26°C, ẩm ≤ 60%, hấp trước dùng trước; thu hồi toàn bộ mẻ từ lần sinh học âm tính gần nhất nếu dương tính.";
      break;
    case "noi_soi_tmh":
      focusDetail =
        "Nội soi Tai Mũi Họng: (1) Làm sạch cơ học ngay dịch nhầy/máu bằng dung dịch tẩy rửa enzyme trước khi ngâm; kiểm tra nồng độ hiệu lực tối thiểu dung dịch KKMĐC hằng ngày bằng que thử, loại bỏ ngay khi dưới ngưỡng hoặc hết hạn sử dụng (dù que thử vẫn đổi màu đạt); chổi cọ rửa ưu tiên dùng một lần hoặc xử lý lại đúng chuẩn; (2) Ngâm ngập hoàn toàn ống soi đủ thời gian theo hướng dẫn hóa chất (không rút ngắn khi đông khách), tráng xả bằng nước vô khuẩn (tuyệt đối không dùng nước máy), làm khô hoàn toàn bề mặt & lòng kênh, bảo quản tủ sạch (xử lý lại nếu quá 24 giờ hoặc nghi tái nhiễm) và ghi nhận truy xuất người bệnh – ống soi; (3) Phân biệt rõ ống soi với kìm sinh thiết/dụng cụ xuyên niêm mạc có nguy cơ chảy máu (bắt buộc làm sạch và tiệt khuẩn sau mỗi người bệnh), không tái sử dụng phụ kiện dùng một lần.";
      break;
    case "thu_thuat":
      focusDetail =
        "Khu vực Thủ thuật, RHM & Da liễu – Thẩm mỹ: (1) Tại Răng Hàm Mặt (RHM): tay khoan nha khoa và phụ kiện tháo rời tái sử dụng bắt buộc làm sạch và tiệt khuẩn giữa từng người bệnh (tuyệt đối không chỉ lau cồn bề mặt rồi dùng tiếp khi đông khách); dụng cụ đi vào mô mềm hoặc xương (kìm nhổ răng, nạo xương, dao rạch) làm sạch sơ bộ loại bỏ máu/mô ngay, giữ ẩm chống đông khô, không ngâm qua đêm và chuyển tiệt khuẩn sau mỗi ca; dụng cụ tiếp xúc niêm mạc miệng chịu nhiệt ưu tiên tiệt khuẩn (tối thiểu KKMĐC nếu không chịu nhiệt) và lau khử khuẩn bề mặt ghế nha, tay cầm đèn, ống nhổ, bàn đặt dụng cụ đủ thời gian tiếp xúc giữa các ca; (2) Tại Da liễu – Thẩm mỹ: dụng cụ xâm lấn (cây lấy nhân mụn, đầu hút mụn, dụng cụ tiểu phẫu da liễu, đầu vi kim/lăn kim, máy siêu mài da) bắt buộc tiệt khuẩn bằng hấp ướt hoặc nhiệt độ thấp, tuyệt đối KHÔNG ngâm hóa chất thay thế tiệt khuẩn; kim/ống tiêm dùng một lần bỏ ngay hộp sắc nhọn; thiết bị laser/IPL và đầu hút/que chăm sóc da ngoài da lau sạch gel, khử khuẩn bề mặt đúng dung dịch tương thích (cồn isopropyl 70%), tráng nước vô khuẩn, làm khô và bảo quản kín sạch.";
      break;
    case "sieu_am":
      focusDetail =
        "Phòng Siêu âm: (1) Đầu dò siêu âm qua âm đạo / trực tràng (nhóm bán thiết yếu): bắt buộc làm sạch gel/chất hữu cơ rồi khử khuẩn mức độ cao sau mỗi người bệnh kể cả khi đã dùng bao che một lần (vì bao che có thể rách hoặc thủng vi thể), đồng thời bảo vệ cáp điện không ngâm ngập theo hướng dẫn nhà sản xuất; (2) Đầu dò siêu âm ngoài da (nhóm không thiết yếu): lau sạch hoàn toàn gel ngay sau mỗi ca trước khi lau khử khuẩn mức độ thấp/trung bình bằng hóa chất tương thích bề mặt đầu dò (tránh hóa chất làm hỏng mặt kính/cao su) và vệ sinh giường khám; (3) Đầu dò tiếp xúc vùng da không nguyên vẹn, vết thương hở rỉ dịch hoặc hỗ trợ chọc hút: nhận diện nguy cơ tăng cao để nâng mức lên khử khuẩn mức độ cao hoặc xử lý vô khuẩn phù hợp và làm sạch bề mặt/khăn phủ ngay sau ca.";
      break;
    case "phong_kham":
      focusDetail =
        "Phòng khám chuyên khoa (gồm Da liễu – Thẩm mỹ & YHCT): (1) Khử khuẩn ống nghe (màng loa/dây nghe) và băng quấn huyết áp dùng lặp lại giữa các người bệnh bằng cồn 60–70% hoặc hóa chất tương thích chờ đủ thời gian tiếp xúc và khô ráo (tránh làm thoái hóa dây cao su/nhựa; thay và xử lý sạch chất hữu cơ khi băng quấn dính mồ hôi nhiều, rỉ dịch hoặc nghi nhiễm khuẩn); (2) Da liễu – Thẩm mỹ: dụng cụ xâm lấn (cây nặn mụn, đầu hút mụn, tiểu phẫu, lăn kim/vi kim) bắt buộc tiệt khuẩn, tuyệt đối không ngâm hóa chất thay thế; bề mặt máy laser/IPL và dụng cụ chăm sóc da dùng ngoài lau khử khuẩn tương thích/tráng nước vô khuẩn và làm khô; (3) YHCT: kim châm cứu/kim tam lăng dùng một lần (không đốt lửa/ngâm hóa chất), cốc giác hơi phân biệt da lành vs da tổn thương/dính máu; (4) Kiểm tra hạn dùng, bao gói khô ráo nguyên vẹn và chỉ thị ngoài gói trước khi mở dụng cụ vô khuẩn.";
      break;
    case "san_phu":
      focusDetail =
        "Nữ hộ sinh / Sản – Phụ khoa ngoài PK: (1) Xử lý mỏ vịt khám phụ khoa và dụng cụ tiếp xúc niêm mạc đúng quy trình làm sạch sơ bộ, giữ ẩm kín chuyển tiệt khuẩn/KKMĐC sau mỗi người bệnh; (2) Đầu dò siêu âm phụ khoa qua ngả âm đạo bắt buộc làm sạch gel và khử khuẩn mức độ cao sau mỗi người bệnh bất kể đã dùng bao che một lần. TUYỆT ĐỐI KHÔNG gắn quy trình HIS hay BHYT nội bộ phòng khám.";
      break;
    case "cap_cuu":
      focusDetail =
        "Phòng Cấp cứu: (1) Khử khuẩn màng loa/ống nghe giữa các người bệnh (lau sạch rồi lau cồn 60–70% hoặc hóa chất tương thích, chờ đủ thời gian tiếp xúc và khô ráo, không làm thoái hóa dây cao su/nhựa); (2) Xử lý băng quấn huyết áp khi tiếp xúc vùng da rỉ dịch, vết thương hở, mồ hôi nhiều hoặc nghi vấy máu/nhiễm khuẩn (thay băng quấn sạch, làm sạch chất hữu cơ trước khi khử khuẩn tương thích, không nhúng ướt hỏng đầu nối khí); (3) Dụng cụ hô hấp (mặt nạ, dây thở, lưỡi đèn soi thanh quản) xử lý tiệt khuẩn hoặc KKMĐC đúng nhóm nguy cơ, tráng bằng nước vô khuẩn (không dùng nước máy từ vòi) và làm khô kỹ bằng khí nén lọc sạch.";
      break;
    case "sinh_hieu":
    case "ksk":
      focusDetail =
        "Đo sinh hiệu / Khám sức khỏe định kỳ: (1) Khử khuẩn màng loa/ống nghe giữa các người bệnh (lau sạch rồi lau cồn 60–70% hoặc hóa chất tương thích, chờ đủ thời gian tiếp xúc và khô ráo; không dùng hóa chất làm thoái hóa dây cao su/nhựa); (2) Khử khuẩn băng quấn huyết áp dùng lặp lại: khi tiếp xúc vùng da có tổn thương rỉ dịch, vết thương hở, mồ hôi nhiều hoặc nghi vấy máu/người bệnh nhiễm khuẩn phải tách riêng thay băng quấn sạch, làm sạch chất hữu cơ trước khi khử khuẩn mức độ thấp/trung bình bằng hóa chất tương thích, không để nguyên băng bẩn đo tiếp hay nhúng ướt hỏng đầu nối khí.";
      break;
    case "khnv":
      focusDetail =
        "Phòng KHNV (chỉ giám sát, tham mưu & kiểm tra hồ sơ — KHÔNG gán thao tác lâm sàng trực tiếp): (1) Kiểm tra 16 tiêu chí bảng kiểm tuân thủ khử khuẩn, tiệt khuẩn tại các khu vực (sổ kiểm tra dung dịch hằng ngày, tách nơi lưu giữ dụng cụ hết hạn khỏi tủ sạch); (2) Tham mưu bảo đảm nhân sự phụ trách thanh trùng được đào tạo tối thiểu 3 tháng có chứng chỉ và phê duyệt quy trình tương đương nếu có xử lý ngoài đơn vị tập trung; (3) Kiểm soát cơ số dụng cụ tối thiểu cơ số 3 và thẩm định hồ sơ pháp lý, hồ sơ mẻ hấp, kết quả giám sát khi tiếp nhận dụng cụ từ đơn vị tiệt khuẩn ngoài.";
      break;
    case "ecg":
      focusDetail =
        "Đo ECG: lau sạch gel và khử khuẩn bề mặt điện cực/dây đo tiếp xúc da nguyên vẹn giữa các người bệnh bằng hóa chất tương thích tránh ăn mòn hoặc làm thoái hóa dây cao su/nhựa.";
      break;
    default:
      focusDetail =
        "Tuân thủ phân loại mức độ nguy cơ dụng cụ (tiếp xúc mô vô khuẩn, niêm mạc hoặc da nguyên vẹn) và vệ sinh khử khuẩn dụng cụ sau mỗi người bệnh đúng quy trình.";
      break;
  }

  return (
    `\n- TRỌNG TÂM KIỂM SOÁT NHIỄM KHUẨN & XỬ LÝ DỤNG CỤ NGOẠI TRÚ:\n` +
    `  + ${focusDetail}\n` +
    `  + BẮT BUỘC 100% tình huống thực chiến đúng ranh giới vị trí — TUYỆT ĐỐI KHÔNG nêu số hiệu văn bản (như 4079/QĐ-BYT, TT 16/2018, 3671, CDC) hay tên mô hình lý thuyết (Spaulding, Bowie-Dick, PDCA, IPSG, SBAR, AIDET...) trong scenario/prompt/options; chỉ ghi dẫn chiếu 'QĐ 4079/QĐ-BYT (28/12/2026)' và mục/phụ lục vào riêng trường sourceRef.`
  );
}

export const QD4079_2026_COMPETENCY_TEMPLATES: FallbackScenarioTemplate[] = [
  // ==================== NỘI SOI TAI MŨI HỌNG (4 tình huống) ====================
  {
    key: "qd4079-nst-enzyme-mec",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["noi_soi_tmh"],
    targetTier: 1,
    scenario:
      "Đầu ca sáng tại Phòng Nội soi Tai Mũi Họng, bạn kiểm tra thùng dung dịch khử khuẩn mức độ cao pha từ đầu tháng thấy nhãn ghi đã đến hạn loại bỏ theo chu kỳ ngày sử dụng, nhưng khi nhúng que thử nhanh thì màu que vẫn báo đạt ngưỡng nồng độ.",
    prompt: "Bạn sẽ xử lý thùng dung dịch và chuẩn bị quy trình làm sạch ống soi đầu ca như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.2.1 Kiểm tra MEC hằng ngày & Mục VII.1 Dụng cụ nội soi",
    levels: {
      1: "Tiếp tục dùng nốt thùng dung dịch đó trong buổi sáng vì que thử nhanh vẫn đổi màu đạt ngưỡng, rồi trưa vãn khách mới pha thay thùng mới hoàn toàn.",
      2: "Châm thêm một ít dung dịch mới vào thùng hiện tại cho đủ thể tích ngập ống soi rồi theo dõi bằng que thử lại vào đầu giờ chiều.",
      3: "Loại bỏ ngay dung dịch đã hết hạn sử dụng dù que thử vẫn đạt màu, pha thùng mới dán nhãn hạn dùng và dùng chổi dùng một lần làm sạch bằng enzyme trước khi ngâm.",
      4: "Thay toàn bộ dung dịch hết hạn, kiểm tra lại nồng độ hiệu lực tối thiểu ở thùng mới trước ca đầu, thực hiện cọ rửa enzyme kỹ từng ca bằng chổi dùng một lần.",
      5: "Kiên quyết loại bỏ dung dịch hết hạn không phụ thuộc que thử, ghi sổ kiểm tra nồng độ hằng ngày và nhắc nhóm xử lý sạch chổi cọ hoặc dùng loại một lần.",
    },
  },
  {
    key: "qd4079-nst-hld-sterile-rinse",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Giờ cao điểm tại Phòng Nội soi Tai Mũi Họng, bình nước vô khuẩn dùng tráng ống soi vừa cạn và phía ngoài vẫn còn nhiều người bệnh đợi, nên có gợi ý xả tạm ống soi dưới vòi nước máy lọc sạch và rút ngắn bớt vài phút ngâm hóa chất.",
    prompt: "Bạn sẽ xử lý bước ngâm khử khuẩn và tráng xả ống soi trong tình huống này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.2.1 Thời gian tiếp xúc & Tráng nước vô khuẩn, Mục VII.1",
    levels: {
      1: "Rút ngắn thời gian ngâm khoảng hai phút và xả nhanh dưới vòi nước máy rồi lau khô kỹ bằng cồn 70% để kịp quay vòng ống soi cho người bệnh.",
      2: "Giữ đủ thời gian ngâm dung dịch khử khuẩn theo đồng hồ hẹn giờ, nhưng tạm dùng nước uống đóng chai hoặc nước lọc qua máy để tráng sạch hóa chất cho kịp ca.",
      3: "Giữ nguyên đủ thời gian ngâm tiêu chuẩn và tuyệt đối không dùng nước máy tráng ống soi; lấy ngay bình nước vô khuẩn dự phòng để tráng xả sạch hóa chất.",
      4: "Tuân thủ nghiêm thời gian tiếp xúc hóa chất, lấy bổ sung bình nước vô khuẩn dự trữ tại phòng để tráng xả và báo điều phối cập nhật nhẹ nhàng thời gian chờ cho khách.",
      5: "Bảo vệ tuyệt đối chuẩn ngâm đủ giờ và tráng bằng nước vô khuẩn không ngoại lệ, bổ sung cơ số bình nước vô khuẩn đầu ca và nhắc lịch quay vòng hợp lý.",
    },
  },
  {
    key: "qd4079-nst-drying-24h-trace",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Sáng thứ Hai khi mở tủ bảo quản ống soi tại Phòng Nội soi Tai Mũi Họng, bạn thấy một ống soi mềm còn hơi đọng giọt ẩm nhỏ ở đầu ống và phiếu ghi nhận lần xử lý gần nhất đã quá thời gian lưu giữ 24 giờ từ cuối tuần trước.",
    prompt: "Bạn sẽ xử lý ống soi này và việc ghi nhận hồ sơ truy xuất như thế nào trước khi đón người bệnh đầu tiên?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.2.1 Thời gian lưu giữ 24 giờ & Truy xuất người bệnh, Mục VII.1",
    levels: {
      1: "Dùng gạc vô khuẩn lau khô giọt ẩm ở đầu ống soi rồi đưa vào sử dụng luôn cho ca đầu tiên vì tủ bảo quản vẫn đóng kín cửa từ cuối tuần.",
      2: "Thổi khí nén cho khô hẳn đầu ống rồi giữ lại sử dụng trong buổi sáng, chỉ cần ghi chú thêm vào sổ theo dõi để ca sau chú ý lau khô kỹ hơn.",
      3: "Không sử dụng ống soi quá hạn lưu giữ 24 giờ và có dấu hiệu ẩm; đưa đi xử lý lại đầy đủ quy trình làm sạch, khử khuẩn mức độ cao và làm khô hoàn toàn.",
      4: "Tách riêng ống soi quá 24 giờ để tái xử lý trọn vẹn, kiểm tra lại hệ thống thổi khô của tủ bảo quản và đối chiếu sổ truy xuất mã ống soi theo từng người bệnh.",
      5: "Thực hiện tái xử lý đầy đủ trước ca đầu, kiểm tra độ khô sạch tủ lưu giữ chuyên dụng, ghi nhận chính xác mã ống soi vào hồ sơ từng người bệnh để bảo đảm truy xuất.",
    },
  },
  {
    key: "qd4079-nst-biopsy-critical",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Sau một ca lấy dị vật và bấm sinh thiết vùng mũi họng có chảy máu ít, bạn chuẩn bị thu dọn bộ dụng cụ gồm ống soi, kìm gắp dị vật đi qua niêm mạc và một đầu ống hút nhựa có ghi nhãn dùng một lần.",
    prompt: "Bạn sẽ phân loại và chuyển xử lý từng nhóm dụng cụ, phụ kiện sau ca này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Lưu ý kìm sinh thiết & Mục VII.1 Bảng 10 Dụng cụ nội soi",
    levels: {
      1: "Ngâm chung cả ống soi lẫn kìm sinh thiết vào bồn khử khuẩn mức độ cao cho đồng bộ, còn đầu ống hút nhựa rửa sạch để tái sử dụng cho lần sau.",
      2: "Hủy đầu ống hút dùng một lần vào thùng rác, còn kìm sinh thiết sau khi rửa sạch thì ngâm dung dịch khử khuẩn mức độ cao cùng đợt với ống soi để kịp dùng.",
      3: "Thải bỏ ngay phụ kiện dùng một lần đúng quy định; ống soi đưa vào quy trình làm sạch và khử khuẩn mức độ cao, riêng kìm xuyên niêm mạc bắt buộc chuyển tiệt khuẩn.",
      4: "Phân loại dứt khoát tại nguồn: hủy phụ kiện một lần, làm sạch và ngâm ống soi đúng chuẩn, làm sạch sơ bộ giữ ẩm kìm sinh thiết chuyển đơn vị thanh trùng tiệt khuẩn.",
      5: "Tuân thủ nghiêm ranh giới từng món không gộp chung, loại bỏ hoàn toàn phụ kiện dùng một lần và đảm bảo kìm sinh thiết xuyên niêm mạc luôn được tiệt khuẩn giữa các ca.",
    },
  },

  // ==================== THỦ THUẬT, RHM & DA LIỄU - THẨM MỸ (5 tình huống) ====================
  {
    key: "qd4079-rhm-handpiece-sterilize",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 2,
    scenario:
      "Buổi sáng khu vực Răng Hàm Mặt có lịch hẹn điều trị răng liên tiếp, một đồng nghiệp đề nghị chỉ lau kỹ bề mặt tay khoan nha khoa bằng gạc tẩm cồn 70% giữa hai người bệnh để kịp giờ hẹn vì số tay khoan dự phòng đang ít.",
    prompt: "Bạn sẽ xử lý yêu cầu sử dụng tay khoan nha khoa này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Tay khoan nha khoa & Mục VII.2 Xử lý dụng cụ nha khoa",
    levels: {
      1: "Lau thật kỹ toàn bộ vỏ tay khoan hai lượt bằng cồn 70% và xả nước đầu khoan vài giây rồi dùng tiếp cho người bệnh kế tiếp trong khung giờ cao điểm.",
      2: "Chấp nhận lau bề mặt bằng dung dịch khử khuẩn mức độ trung bình khi lịch hẹn quá sát, rồi cuối buổi trưa mới gom toàn bộ tay khoan xuống hấp tiệt khuẩn.",
      3: "Từ chối dùng lại tay khoan chỉ lau cồn; yêu cầu tháo rời làm sạch và chuyển tiệt khuẩn bắt buộc giữa từng người bệnh theo đúng hướng dẫn nhà sản xuất.",
      4: "Giữ vững quy định tiệt khuẩn tay khoan sau mỗi người bệnh, báo ngay điều dưỡng phụ trách và bác sĩ điều chỉnh giãn nhẹ nhịp gọi ca trong lúc chờ bổ sung bộ dự phòng.",
      5: "Bảo đảm 100% tay khoan và phụ kiện tháo rời được làm sạch, tra dầu và tiệt khuẩn giữa mỗi ca, đồng thời tham mưu trang bị đủ cơ số tay khoan dự phòng.",
    },
  },
  {
    key: "qd4079-rhm-critical-moist",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 2,
    scenario:
      "Sau ca nhổ răng và tiểu phẫu nướu tại khu vực Răng Hàm Mặt, khay dụng cụ gồm kìm nhổ răng, cây nạo xương và lưỡi dao rạch dính nhiều máu mô, nhưng lúc đó chưa thể chuyển ngay xuống khu rửa tập trung.",
    prompt: "Bạn sẽ thực hiện xử lý ban đầu bộ dụng cụ nha khoa này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.1 Làm sạch giữ ẩm & Mục VII.2 Dụng cụ đưa vào mô mềm/xương",
    levels: {
      1: "Để nguyên khay dụng cụ dính máu trên bàn góc phòng đến cuối buổi chiều gom lại một thể, hoặc ngâm ngập luôn trong nước tẩy rửa để qua đêm cho sạch máu.",
      2: "Chỉ tháo bỏ lưỡi dao dùng một lần rồi ngâm kìm nhổ răng và cây nạo vào chậu nước muối sinh lý hoặc cồn sát khuẩn chờ đến cuối ca mang đi rửa.",
      3: "Thải bỏ lưỡi dao vào hộp kháng thủng, loại bỏ chất bẩn thô và giữ ẩm dụng cụ bằng dung dịch enzyme tương thích trong thùng kín, không ngâm qua đêm và chuyển tiệt khuẩn.",
      4: "Xử lý an toàn lưỡi dao sắc nhọn, giữ ẩm ngay kìm và cây nạo bằng chế phẩm enzyme chống đông khô, đậy nắp thùng kín vận chuyển sớm đến đơn vị tiệt khuẩn.",
      5: "Thực hiện trọn vẹn bước xử lý tại điểm sử dụng, tránh hình thành màng sinh học hay gỉ sét do ngâm lâu và đảm bảo chuyển tiệt khuẩn sau mỗi người bệnh.",
    },
  },
  {
    key: "qd4079-rhm-mucosal-chair-surface",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 3,
    scenario:
      "Giữa hai lượt khách khám và trám răng tại khu vực Răng Hàm Mặt, bạn phụ trách thu dọn gương khám, cây nhồi vật liệu trám, đầu hút tái sử dụng và vệ sinh khu vực ghế nha trước khi mời khách mới vào.",
    prompt: "Bạn sẽ phối hợp xử lý dụng cụ tiếp xúc niêm mạc và bề mặt ghế nha giữa các ca như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.2.2 Khử khuẩn bề mặt & Mục VII.2 Xử lý dụng cụ nha khoa",
    levels: {
      1: "Chuyển gương khám đi tiệt khuẩn, riêng tay cầm đèn ghế nha và mặt bàn khay chỉ cần lau qua bằng khăn giấy khô nếu nhìn bằng mắt thấy không dính vệt máu.",
      2: "Lau nhanh bề mặt ghế nha và ống nhổ bằng khăn ướt tẩm xà phòng rồi mời người bệnh tiếp theo vào ngồi ngay cho tiết kiệm thời gian chờ ở sảnh.",
      3: "Thu gom gương, cây nhồi, đầu hút chịu nhiệt chuyển tiệt khuẩn; lau làm sạch rồi khử khuẩn bề mặt ghế nha, tay cầm đèn, ống nhổ đủ thời gian tiếp xúc hóa chất.",
      4: "Đảm bảo dụng cụ tiếp xúc niêm mạc miệng được tiệt khuẩn hoặc tối thiểu khử khuẩn mức độ cao nếu nhạy nhiệt, lau khử khuẩn đủ thời gian tiếp xúc toàn bộ vùng chạm ghế nha.",
      5: "Chuẩn hóa quy trình chuyển giao ghế nha sạch giữa mỗi ca, phối hợp ăn ý cùng bác sĩ không rút ngắn thời gian chờ hóa chất khô và thay màng bọc vùng chạm.",
    },
  },
  {
    key: "qd4079-dl-invasive-no-soak",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 2,
    scenario:
      "Tại phòng thủ thuật Da liễu – Thẩm mỹ, sau khi thực hiện lấy nhân mụn và lăn kim điều trị sẹo cho khách hàng, một nhân sự mới định mang cây lấy nhân mụn và đầu hút mụn ngâm dung dịch sát khuẩn mạnh trong 30 phút rồi dùng lại ngay.",
    prompt: "Bạn sẽ can thiệp và hướng dẫn xử lý đúng các dụng cụ xâm lấn da liễu – thẩm mỹ này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục V Nguyên tắc tiệt khuẩn & Mục VII.4 Xử lý dụng cụ tại cơ sở thẩm mỹ",
    levels: {
      1: "Hướng dẫn đồng nghiệp ngâm đủ thời gian khuyến cáo của hóa chất công bố tiệt khuẩn rồi tráng lại bằng nước vô khuẩn là có thể dùng tiếp trong buổi.",
      2: "Cho phép ngâm cây lấy nhân mụn trong hóa chất khử khuẩn mức độ cao khoảng hai mươi phút, còn đầu vi kim thì bỏ hộp sắc nhọn hoặc gửi đi hấp lại.",
      3: "Ngăn việc ngâm hóa chất thay thế tiệt khuẩn; yêu cầu bỏ ngay kim/đầu vi kim một lần vào hộp sắc nhọn, còn cây nặn mụn và đầu hút phải làm sạch chuyển tiệt khuẩn.",
      4: "Giải thích rõ dụng cụ xâm lấn thẩm mỹ tuyệt đối không ngâm hóa chất thay tiệt khuẩn; thu gom phân loại ngay sau ca gửi hấp hơi nước hoặc tiệt khuẩn nhiệt độ thấp.",
      5: "Giữ nghiêm chuẩn tiệt khuẩn cho mọi dụng cụ xâm lấn da liễu – thẩm mỹ, hủy đúng quy định vật tư một lần và kiểm tra lại cơ số bộ dụng cụ dự phòng.",
    },
  },
  {
    key: "qd4079-dl-laser-skincare",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat"],
    targetTier: 3,
    scenario:
      "Sau một ca trị liệu bằng máy laser trẻ hóa da có sử dụng gel tiếp xúc và đầu hút chăm sóc da không xâm lấn tại phòng Da liễu – Thẩm mỹ, bạn chuẩn bị bàn giao máy và dụng cụ cho lượt khách kế tiếp.",
    prompt: "Bạn sẽ làm sạch, khử khuẩn và bảo quản đầu chiếu laser cùng dụng cụ chăm sóc da dùng ngoài như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục VII.4 Xử lý thiết bị laser/IPL & dụng cụ chăm sóc da dùng ngoài",
    levels: {
      1: "Lau sạch phần gel thừa trên đầu chiếu laser và đầu hút chăm sóc da bằng khăn giấy khô rồi bật máy chờ sẵn để tiết kiệm thời gian cho khách kế.",
      2: "Dùng khăn tẩm nước sạch lau hết gel trên tay cầm laser và rửa qua đầu hút chăm sóc da dưới vòi nước rồi lau khô bằng khăn sạch trước khi dùng lại.",
      3: "Lau sạch gel rồi khử khuẩn bề mặt đầu chiếu laser bằng dung dịch tương thích như cồn isopropyl 70%; đầu hút dùng ngoài làm sạch, khử khuẩn, tráng nước vô khuẩn và làm khô.",
      4: "Tuân thủ đúng hóa chất tương thích bề mặt quang học của máy laser, đồng thời xử lý trọn vẹn que/đầu hút chăm sóc da qua bước tráng nước vô khuẩn, sấy khô và cất kín.",
      5: "Chuẩn hóa checklist xử lý thiết bị laser và dụng cụ chăm sóc da giữa từng khách hàng, tránh tuyệt đối dùng chung dụng cụ chưa tráng khô và bảo vệ kính đầu chiếu.",
    },
  },

  // ==================== SIÊU ÂM (3 tình huống) ====================
  {
    key: "qd4079-sa-vaginal-probe-hld",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    targetTier: 2,
    scenario:
      "Sau khi hoàn tất siêu âm đầu dò qua ngả âm đạo có sử dụng bao che bảo vệ một lần tại Phòng Siêu âm, bạn thấy bao che vẫn còn nguyên vẹn không rách rõ rệt và bên ngoài còn vài người bệnh đang đợi lượt.",
    prompt: "Bạn sẽ xử lý đầu dò siêu âm qua ngả âm đạo này như thế nào sau mỗi người bệnh?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Lưu ý đầu dò âm đạo/trực tràng & Mục VII.7 Xử lý đầu dò",
    levels: {
      1: "Tháo bỏ bao che cẩn thận, dùng khăn giấy mềm lau sạch phần gel siêu âm còn sót lại rồi lau sơ bằng khăn tẩm cồn trước khi bọc bao che mới cho ca sau.",
      2: "Rửa nhẹ phần đầu dò dưới vòi nước sạch để hết gel, lau khô bằng khăn không xơ rồi bọc bao che một lần mới vì bao che trước đó hoàn toàn không bị rách.",
      3: "Tháo bỏ bao che, lau rửa sạch hoàn toàn gel và chất hữu cơ rồi thực hiện khử khuẩn mức độ cao sau mỗi người bệnh bất kể có dùng bao che, tránh ngâm ngập cáp điện.",
      4: "Làm sạch hết gel trước khi khử khuẩn mức độ cao đúng thời gian tiếp xúc, bảo vệ phần dây cáp không ngâm dung dịch theo hướng dẫn nhà sản xuất rồi tráng khô bảo quản.",
      5: "Thực hiện nghiêm quy trình khử khuẩn mức độ cao bắt buộc sau mỗi ca vì bao che có thể có lỗ thủng vi thể, đảm bảo an toàn cáp điện và ghi nhận truy xuất.",
    },
  },
  {
    key: "qd4079-sa-skin-probe-compat",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    targetTier: 1,
    scenario:
      "Giữa hai ca siêu âm bụng tổng quát trên da nguyên vẹn tại Phòng Siêu âm, do muốn vệ sinh thật mạnh cho yên tâm nên một cộng sự định dùng dung dịch chứa cồn đậm đặc hoặc chất tẩy mạnh phun trực tiếp lên mặt kính và vỏ cao su đầu dò.",
    prompt: "Bạn sẽ hướng dẫn cách làm sạch và khử khuẩn đầu dò siêu âm ngoài da như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.2.2, Mục VII.7 & Phụ lục 2 Tương thích vật liệu đầu dò",
    levels: {
      1: "Đồng ý xịt thẳng dung dịch sát khuẩn có sẵn lên đầu dò rồi lấy khăn giấy lau luôn cả gel lẫn dung dịch cùng một lúc để vừa sạch vừa tiết kiệm thời gian.",
      2: "Chỉ dùng khăn giấy khô lau thật sạch lớp gel trên đầu dò giữa các ca ban ngày, còn việc lau bằng dung dịch khử khuẩn để cuối buổi chiều thực hiện một lần.",
      3: "Lau sạch hoàn toàn gel siêu âm ngay sau mỗi ca trước, sau đó lau khử khuẩn mức độ thấp hoặc trung bình bằng khăn/hóa chất tương thích với mặt kính và cao su đầu dò.",
      4: "Loại bỏ sạch gel để không cản trở hóa chất, chọn đúng dung dịch khử khuẩn được nhà sản xuất đầu dò cho phép nhằm tránh rạn nứt bề mặt và lau sạch giường khám.",
      5: "Duy trì quy trình lau sạch gel rồi khử khuẩn đúng hóa chất tương thích sau mỗi lượt, kết hợp vệ sinh giường khám và chuẩn hóa bảng hướng dẫn hóa chất treo tại phòng.",
    },
  },
  {
    key: "qd4079-sa-broken-skin-upgrade",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am"],
    targetTier: 3,
    scenario:
      "Trong buổi khám tại Phòng Siêu âm, bác sĩ tiến hành siêu âm đánh giá một vùng da cổ bị trầy xước rỉ dịch hoặc hỗ trợ định hướng vị trí chọc hút dịch khớp, khiến đầu dò và mặt giường tiếp xúc vùng da không còn nguyên vẹn.",
    prompt: "Bạn sẽ điều chỉnh mức độ xử lý đầu dò và khu vực khám sau ca này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Bảng 1 Phân loại nguy cơ & Mục VII.7 Xử lý đầu dò",
    levels: {
      1: "Lau sạch gel và vết dịch bằng khăn giấy ướt rồi lau lại bằng dung dịch lau đầu dò ngoài da thông thường giống như các ca siêu âm bụng trên da lành lặn.",
      2: "Lau đầu dò hai lần liên tiếp bằng khăn lau khử khuẩn mức độ thấp rồi thay ga trải giường nếu nhìn thấy có vết dịch thấm ra mặt nệm giường khám.",
      3: "Nhận diện ngay nguy cơ đã chuyển từ da lành sang da không nguyên vẹn hoặc thủ thuật xâm lấn; nâng mức xử lý đầu dò lên khử khuẩn mức độ cao và thay ga, lau bề mặt ngay.",
      4: "Dừng sử dụng tiếp đầu dò trên ca khác, làm sạch kỹ chất hữu cơ rồi khử khuẩn mức độ cao hoặc xử lý vô khuẩn đúng chuẩn và khử khuẩn toàn bộ vùng giường chạm dịch.",
      5: "Chủ động chuẩn bị bọc vô khuẩn chuyên biệt trước khi chọc hút, nâng cấp quy trình xử lý đầu dò và bề mặt ngay sau ca, đồng thời nhắc nhóm nhận diện sớm nguy cơ này.",
    },
  },

  // ==================== PHÒNG KHÁM CHUYÊN KHOA (4 tình huống) ====================
  {
    key: "qd4079-pk-yhct-needles-cups",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 2,
    scenario:
      "Tại Phòng khám Y học cổ truyền, sau khi thực hiện châm cứu và giác hơi cho người bệnh có vài nốt sẩn trầy da nhẹ, một đồng nghiệp đề nghị hơ qua lửa hoặc ngâm cồn các kim châm dài và rửa sơ bộ cốc giác hơi để dùng tiếp.",
    prompt: "Bạn sẽ xử lý kim châm cứu và bộ cốc giác hơi trong tình huống này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục VII.5 Dụng cụ trong Y học cổ truyền",
    levels: {
      1: "Chấp nhận ngâm kim châm cứu dài trong cồn 70% hai mươi phút rồi tráng nước muối, còn cốc giác hơi lau lại bằng khăn tẩm dung dịch sát khuẩn nhẹ.",
      2: "Hủy bỏ các kim châm bị cong đầu, những kim còn thẳng thì đem hơ nóng qua đèn cồn hoặc luộc sôi mười lăm phút cùng với cốc giác hơi cho an toàn.",
      3: "Tuyệt đối không đốt lửa hay ngâm hóa chất thay tiệt khuẩn; dùng kim vô khuẩn một lần rồi bỏ hộp sắc nhọn, cốc giác hơi chạm da tổn thương phải khử khuẩn mức độ cao.",
      4: "Phân loại rõ: kim châm cứu và kim chích nặn máu dùng một lần bỏ ngay hộp sắc nhọn; cốc giác hơi phân biệt da lành với da tổn thương hoặc dính máu để xử lý đúng mức.",
      5: "Áp dụng chuẩn vật tư dùng một lần cho kim châm cứu, loại bỏ thói quen đốt lửa hay ngâm cồn thay tiệt khuẩn và phân luồng xử lý cốc giác hơi theo tình trạng da.",
    },
  },
  {
    key: "qd4079-pk-derma-laser-tools",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 3,
    scenario:
      "Tại Phòng khám Da liễu – Thẩm mỹ, trong cùng một buổi sáng có khách làm tiểu phẫu da liễu, nặn mụn và khách khác chiếu laser trị liệu sắc tố da. Bạn cần kiểm soát việc xử lý lại hai nhóm dụng cụ, thiết bị này.",
    prompt: "Bạn sẽ phân tách phương pháp xử lý giữa dụng cụ tiểu phẫu/nặn mụn và máy laser tại phòng khám như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục VII.4 Xử lý dụng cụ, thiết bị y tế tại cơ sở thẩm mỹ",
    levels: {
      1: "Ngâm chung cây lấy nhân mụn và đầu hút mụn vào dung dịch khử khuẩn mạnh tại phòng trong khi tay cầm laser được lau lại bằng khăn ẩm sạch sau mỗi khách.",
      2: "Đem dụng cụ tiểu phẫu đi tiệt khuẩn tập trung, còn cây lấy nhân mụn và đầu vi kim chỉ tiếp xúc nông ngoài da nên có thể ngâm hóa chất khử khuẩn mức độ cao tại phòng.",
      3: "Tất cả dụng cụ xâm lấn gồm tiểu phẫu, cây nặn mụn, đầu hút mụn, lăn kim bắt buộc gửi tiệt khuẩn tuyệt đối không ngâm hóa chất; đầu laser lau khử khuẩn tương thích.",
      4: "Phân rõ hai luồng: dụng cụ xuyên mô/nặn mụn làm sạch sơ bộ chuyển tiệt khuẩn tập trung; máy laser/IPL lau sạch chất bẩn rồi khử khuẩn bề mặt đúng dung dịch nhà sản xuất.",
      5: "Giữ chặt nguyên tắc không ngâm hóa chất thay tiệt khuẩn cho dụng cụ xâm lấn da liễu, bảo vệ bề mặt máy laser đúng cách và kiểm tra tủ bảo quản dụng cụ sạch đạt chuẩn.",
    },
  },
  {
    key: "qd4079-pk-sterile-pack-check",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 1,
    scenario:
      "Chuẩn bị mở một gói dụng cụ vô khuẩn tại {position} để phục vụ khám chuyên khoa, bạn nhận thấy túi ép có một góc giấy bị thấm vết ẩm nhẹ nghi do va quẹt nước từ trước và phần nhãn ghi ngày hết hạn hơi bị nhòe khó đọc.",
    prompt: "Bạn sẽ quyết định xử lý gói dụng cụ này như thế nào trước khi thực hiện cho người bệnh?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục IV.4 Lưu giữ bảo quản & Mục IX.3 Trách nhiệm khoa lâm sàng",
    levels: {
      1: "Kiểm tra nhanh thấy dụng cụ kim loại bên trong túi vẫn sáng sạch và chỉ thị màu đã chuyển đổi nên cứ mở ra sử dụng cho kịp lịch khám của bác sĩ.",
      2: "Cẩn thận cắt tránh phần góc giấy bị ẩm đó ra khi mở gói để dụng cụ không chạm vào mép ẩm, rồi ghi chú nhắc bộ phận kho lần sau kiểm tra kỹ hơn.",
      3: "Không được mở sử dụng gói bị ẩm và mất rõ thông tin hạn dùng; tách riêng gói đó ra ngoài tủ sạch, lấy gói khác còn nguyên vẹn và hoàn trả đơn vị thanh trùng.",
      4: "Loại bỏ ngay gói nghi ngờ mất tính toàn vẹn hàng rào vô khuẩn, kiểm tra nhanh các gói lân cận trong cùng ngăn tủ xem có bị ẩm lây không và báo đơn vị thanh trùng.",
      5: "Thực hiện kiểm tra ba yếu tố hạn dùng, toàn vẹn bao gói và chỉ thị trước mọi lần mở; cách ly trả lại gói lỗi kèm kiểm soát độ khô sạch của tủ đựng tại phòng.",
    },
  },
  {
    key: "qd4079-pk-stethoscope-disinfect",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham"],
    targetTier: 2,
    scenario:
      "Tại {position}, bác sĩ vừa dùng ống nghe khám phổi cho một người bệnh ho nhiều có mồ hôi vùng ngực xong và chuẩn bị chuyển sang khám cho một trẻ nhỏ kế tiếp, trên bàn hiện có cồn 70% và khăn lau khử khuẩn chuyên dụng.",
    prompt: "Bạn sẽ phối hợp khử khuẩn ống nghe giữa hai người bệnh này như thế nào cho đúng kỹ thuật và bền thiết bị?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Bảng 1 Dụng cụ không thiết yếu & Phụ lục 2 Alcohol / Amoni bậc 4",
    levels: {
      1: "Dùng khăn giấy khô lau nhanh mặt màng loa ống nghe cho hết mồ hôi rồi trao lại cho bác sĩ khám ngay vì ống nghe chỉ tiếp xúc qua vùng da nguyên vẹn.",
      2: "Xịt trực tiếp thật nhiều cồn 90% lên cả màng loa lẫn phần dây ống nghe rồi dùng khăn lau qua một lượt là có thể đặt ngay lên ngực trẻ nhỏ.",
      3: "Lau sạch mồ hôi trước rồi lau khử khuẩn mặt màng loa và phần tiếp xúc bằng cồn 60–70% hoặc hóa chất tương thích, chờ đủ thời gian tiếp xúc và khô ráo hoàn toàn.",
      4: "Làm sạch chất hữu cơ rồi lau khử khuẩn đúng thời gian tiếp xúc và đợi khô hẳn tránh kích ứng da trẻ; hạn chế thấm cồn đậm đặc làm thoái hóa dây cao su.",
      5: "Duy trì thói quen khử khuẩn ống nghe đạt chuẩn giữa từng người bệnh với hóa chất tương thích, bố trí sẵn khăn lau phù hợp trong tầm tay bác sĩ và kiểm tra định kỳ.",
    },
  },

  // ==================== SẢN - PHỤ KHOA NGOÀI PK (2 tình huống — KHÔNG HIS/BHYT) ====================
  {
    key: "qd4079-sp-speculum-moist",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 2,
    scenario:
      "Trong buổi khám phụ khoa đông khách, sau khi bác sĩ tháo mỏ vịt kim loại và kẹp sát khuẩn cổ tử cung xong, bạn chưa kịp mang rửa ngay vì đang tiếp tục hỗ trợ người bệnh đứng dậy và mặc lại trang phục.",
    prompt: "Bạn sẽ xử lý bước ban đầu cho bộ dụng cụ khám phụ khoa này như thế nào để bảo đảm an toàn vô khuẩn?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Phân loại dụng cụ & Mục IV.1 Làm sạch giữ ẩm sau sử dụng",
    levels: {
      1: "Đặt tạm mỏ vịt và kẹp vào khay inox để góc bồn rửa đến cuối buổi khám trưa mới ngâm nước rửa một lượt cho đỡ mất thời gian di chuyển nhiều lần.",
      2: "Xối sơ qua nước máy vào mỏ vịt rồi bỏ vào khay nhựa để chờ mang đi hấp hoặc ngâm dung dịch khử khuẩn khi lượng người bệnh bên ngoài vãn bớt.",
      3: "Hỗ trợ người bệnh chu đáo xong lập tức loại bỏ chất bẩn thô, xịt giữ ẩm bằng dung dịch enzyme tương thích trong thùng có nắp đậy và chuyển xử lý tiệt khuẩn sớm.",
      4: "Đeo đầy đủ găng bảo hộ xử lý ngay tại khu bẩn riêng biệt, tránh để dịch tiết khô đóng bám trên khe khớp mỏ vịt và đảm bảo không bỏ sót bước làm sạch trước tiệt khuẩn.",
      5: "Tổ chức nhịp hỗ trợ người bệnh và thu gom giữ ẩm khép kín ngay sau từng ca khám, giữ đủ cơ số mỏ vịt vô khuẩn xoay vòng và không bao giờ ngâm qua đêm.",
    },
  },
  {
    key: "qd4079-sp-gyne-probe-sheath",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 3,
    scenario:
      "Khi phụ giúp ca siêu âm phụ khoa qua ngả âm đạo có bọc bao che bảo vệ một lần cho đầu dò, một đồng nghiệp nhận xét rằng vì đã dùng bao che kín nên giữa các người bệnh chỉ cần thay bao che mới và lau cồn nhanh đầu dò là đủ.",
    prompt: "Bạn sẽ trao đổi và thực hiện quy trình xử lý đầu dò siêu âm phụ khoa này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Đầu dò âm đạo & Mục VII.7 Xử lý đầu dò tiếp xúc niêm mạc",
    levels: {
      1: "Đồng ý thay bao che mới và lau cồn nhanh đầu dò giữa các ca để kịp phục vụ, cuối buổi chiều mới đưa đầu dò đi ngâm khử khuẩn mức độ cao một lần.",
      2: "Kiểm tra kỹ xem bao che vừa tháo ra có bị thủng hay dính dịch bên trong không; nếu khô sạch thì chỉ lau dung dịch khử khuẩn thông thường rồi bọc bao mới.",
      3: "Giải thích bao che vẫn có nguy cơ lỗ thủng vi thể nên bắt buộc tháo bao che cẩn thận, lau sạch hết gel và thực hiện khử khuẩn mức độ cao sau mỗi người bệnh.",
      4: "Thực hiện đầy đủ làm sạch gel trước khi khử khuẩn mức độ cao cho đầu dò sau từng ca bất kể có bao che, đồng thời giữ khô ráo an toàn phần cáp nối.",
      5: "Giữ nghiêm chuẩn khử khuẩn mức độ cao sau mỗi người bệnh đối với đầu dò qua ngả âm đạo, hướng dẫn đồng nghiệp quy trình tháo bao che tránh văng bắn dịch.",
    },
  },

  // ==================== ĐO SINH HIỆU / KSK / CẤP CỨU — ỐNG NGHE, BĂNG QUẤN HA & HÔ HẤP (3 tình huống) ====================
  {
    key: "qd4079-sh-bp-cuff-soiled",
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "phong_kham"],
    targetTier: 2,
    scenario:
      "Tại bàn Đo sinh hiệu, sau khi đo huyết áp cho một người bệnh ra nhiều mồ hôi và vùng cánh tay có vết trầy da nhỏ rỉ dịch ẩm, bạn phát hiện mặt trong băng quấn huyết áp có vết ẩm và nghi dính dịch tiết, trong khi người sau đã ngồi vào ghế.",
    prompt: "Bạn sẽ xử lý băng quấn huyết áp này như thế nào trước khi đo cho người bệnh tiếp theo?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Bảng 1 & Mục IV.2.2 Khử khuẩn băng quấn huyết áp khi có chất hữu cơ",
    levels: {
      1: "Lấy khăn giấy lau thấm khô mặt trong băng quấn rồi xoay nhẹ mặt vải sạch hơn đo cho người kế tiếp để kịp giải tỏa hàng chờ buổi sáng.",
      2: "Phun xịt cồn trực tiếp lên mặt vải băng quấn cho ướt đẫm rồi dùng máy sấy hoặc quạt thổi vài chục giây cho bay hơi trước khi quấn cho khách sau.",
      3: "Ngừng dùng ngay băng quấn bẩn, đổi ngay băng quấn sạch dự phòng để đo tiếp; băng bẩn được làm sạch chất hữu cơ rồi lau khử khuẩn tương thích, không nhúng ướt đầu nối khí.",
      4: "Thay ngay băng quấn dự phòng cho người bệnh kế, tách riêng băng quấn dính dịch để xử lý sạch chất hữu cơ trước khi khử khuẩn đúng thời gian tiếp xúc và phơi khô hẳn.",
      5: "Chủ động đánh giá vùng da cánh tay trước khi quấn để lót bảo vệ hoặc chọn vị trí lành lặn, thay và khử khuẩn chuẩn băng quấn nhiễm bẩn và giữ sẵn cơ số dự phòng.",
    },
  },
  {
    key: "qd4079-ksk-stethoscope-cuff-rhythm",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["ksk", "sinh_hieu", "cap_cuu"],
    targetTier: 2,
    scenario:
      "Trong đợt khám sức khỏe định kỳ có rất đông khách ngồi nối tiếp tại bàn đo huyết áp và tim mạch, một đồng nghiệp nói nếu mỗi khách đều lau khử khuẩn màng loa ống nghe và kiểm tra vệ sinh băng quấn huyết áp thì sẽ rất chậm tiến độ.",
    prompt: "Bạn sẽ phối hợp cùng đồng nghiệp tổ chức quy trình đo sinh hiệu, khám nhanh sao cho vừa giữ tiến độ vừa bảo đảm kiểm soát nhiễm khuẩn?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.2 Bảng 1 & Phụ lục 2 Khử khuẩn ống nghe, huyết áp kế",
    levels: {
      1: "Chỉ cần lau khử khuẩn ống nghe và băng quấn huyết áp sau mỗi năm đến mười lượt khách, hoặc khi nhìn bằng mắt thường thấy có mồ hôi bám rõ trên bề mặt.",
      2: "Lau nhanh ống nghe bằng khăn ẩm thường giữa các lượt khách cho đỡ mất thời gian đợi hóa chất khô, cuối buổi sáng mới lau lại bằng cồn 70% một lượt.",
      3: "Giữ đúng thao tác lau sạch và khử khuẩn màng loa ống nghe bằng cồn 60–70% hoặc hóa chất tương thích chờ khô ráo, đồng thời chuẩn bị hai bộ luân phiên để không chậm nhịp.",
      4: "Phối hợp luân phiên hai bộ ống nghe và băng quấn huyết áp sạch để bảo đảm đủ thời gian hóa chất tiếp xúc và khô hẳn mà không làm thoái hóa dây cao su hay chậm hàng.",
      5: "Thiết kế quy trình luân phiên đa bộ dụng cụ ngay tại bàn khám đoàn, vừa giữ vững thời gian tiếp xúc khử khuẩn từng lượt vừa điều phối hàng chờ mượt mà.",
    },
  },
  {
    key: "qd4079-cc-respiratory-sterile-rinse",
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["cap_cuu", "sinh_hieu"],
    targetTier: 3,
    scenario:
      "Sau khi xử trí hỗ trợ hô hấp bằng mặt nạ thở và lưỡi đèn soi thanh quản tại Phòng Cấp cứu, bạn chuẩn bị thực hiện làm sạch, khử khuẩn mức độ cao cho bộ dụng cụ hô hấp này (hoặc gửi tiệt khuẩn lưỡi đèn theo phân loại).",
    prompt: "Bạn cần chú ý bước tráng xả và làm khô nào sau khi ngâm hóa chất khử khuẩn mức độ cao đối với dụng cụ hô hấp?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục VII.6 Dụng cụ hô hấp (Tráng nước vô khuẩn & Làm khô khí nén lọc)",
    levels: {
      1: "Sau khi ngâm đủ thời gian hóa chất, mở vòi nước máy sạch xả mạnh nhiều lần cho hết mùi hóa chất rồi để úp trên khay tự khô ngoài không khí phòng.",
      2: "Tráng dụng cụ hô hấp bằng nước đun sôi để nguội trong bình sạch rồi dùng khăn vải khô lau sơ bên ngoài để kịp cất lại vào ngăn tủ dụng cụ cấp cứu.",
      3: "Tráng xả hoàn toàn bằng nước vô khuẩn tuyệt đối không dùng nước máy từ vòi, sau đó làm khô kỹ bề mặt và lòng ống bằng khí nén lọc sạch hoặc tủ làm khô.",
      4: "Chuyển lưỡi đèn soi thanh quản đi tiệt khuẩn hoặc ngâm KKMĐC đúng chuẩn, tráng bằng nước vô khuẩn tránh nhiễm khuẩn từ nguồn nước và sấy khô triệt để trước khi lưu.",
      5: "Tuân thủ nghiêm tráng nước vô khuẩn và thổi khô khí nén qua phin lọc cho toàn bộ dụng cụ hô hấp, ghi nhận kiểm tra sẵn sàng và tách biệt đồ dùng một lần.",
    },
  },

  // ==================== PHÒNG KHNV — GIÁM SÁT, ĐÀO TẠO & CƠ SỐ (3 tình huống) ====================
  {
    key: "qd4079-khnv-checklist-16",
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 2,
    scenario:
      "Khi đi kiểm tra định kỳ công tác kiểm soát nhiễm khuẩn tại một số phòng chuyên khoa, Phòng KHNV ghi nhận tủ đựng dụng cụ vô khuẩn còn để chung vài gói đã quá hạn với gói mới và sổ theo dõi nồng độ dung dịch ngâm hôm nay chưa có chữ ký.",
    prompt: "Dưới vai trò Phòng KHNV, bạn sẽ thực hiện đánh giá và đôn đốc khắc phục những điểm không phù hợp này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Phụ lục 5 Bảng kiểm tra đánh giá tuân thủ 16 tiêu chí",
    levels: {
      1: "Nhắc miệng điều dưỡng tại phòng tự bỏ các gói hết hạn vào sọt rác và nhớ ký bù sổ theo dõi nồng độ dung dịch trước khi kết thúc ngày làm việc.",
      2: "Ghi nhận điểm chưa đạt vào phiếu kiểm tra cá nhân của mình để cuối quý tổng hợp báo cáo chung lên Ban Giám đốc xem xét nhắc nhở toàn phòng khám.",
      3: "Lập biên bản theo bảng kiểm 16 tiêu chí, yêu cầu tách ngay dụng cụ hết hạn khỏi tủ sạch sang khu lưu giữ riêng để tái xử lý và thực hiện test dung dịch ngay.",
      4: "Hướng dẫn phòng chuyên khoa tách riêng khu giữ gói hết hạn, kiểm tra sổ theo dõi dung dịch mức độ cao hằng ngày có kèm giấy thử và đặt mốc hậu kiểm lại sau 48 giờ.",
      5: "Áp dụng đầy đủ bảng kiểm 16 tiêu chí toàn diện từ tủ kệ sạch không bụi, phân tách đồ hết hạn đến hồ sơ test dung dịch hằng ngày, báo cáo cải tiến trong giao ban.",
    },
  },
  {
    key: "qd4079-khnv-training-3m-approval",
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Một phòng thủ thuật đề xuất tự tổ chức ngâm khử khuẩn và đóng gói tiệt khuẩn riêng tại phòng với một nhân sự mới tuyển chưa qua lớp đào tạo chuyên ngành khử khuẩn, tiệt khuẩn để giảm thời gian gửi xuống đơn vị tập trung.",
    prompt: "Phòng KHNV sẽ tham mưu và kiểm soát yêu cầu pháp lý, nhân sự cho đề xuất này như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục III.1, Mục VIII & Mục IX Tổ chức thực hiện (Đào tạo 3 tháng & Phê duyệt)",
    levels: {
      1: "Đồng ý cho phòng tự xử lý tạm thời nếu điều dưỡng trưởng tại phòng đứng ra hướng dẫn thực hành trực tiếp trong một tuần đầu cho nhân sự mới quen thao tác.",
      2: "Cho phép tự xử lý các dụng cụ đơn giản tại phòng nhưng yêu cầu nhân sự mới tự đọc tài liệu quy trình của phòng khám rồi ký cam kết thực hiện đúng.",
      3: "Tham mưu giữ xử lý tập trung tối đa; mọi xử lý ngoài đơn vị tập trung phải được hội đồng chuyên môn phê duyệt, đạt chuẩn tương đương và nhân sự phải đào tạo tối thiểu 3 tháng.",
      4: "Rà soát hồ sơ chứng chỉ đào tạo tối thiểu ba tháng về khử khuẩn tiệt khuẩn, không cho nhân sự chưa đạt đánh giá làm độc lập và yêu cầu phê duyệt chính thức nếu có khu riêng.",
      5: "Tham mưu Ban Giám đốc chuẩn hóa xử lý tập trung, xây dựng kế hoạch đào tạo ba tháng kèm cập nhật hằng năm cho nhân sự phụ trách và giám sát chặt khu vực xử lý.",
    },
  },
  {
    key: "qd4079-khnv-stock3-outsourced",
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 4,
    scenario:
      "Phòng khám thường xuyên bị trễ giờ làm thủ thuật do thiếu dụng cụ xoay vòng, đồng thời đang cân nhắc hợp đồng tiệt khuẩn bổ sung với một đơn vị cung ứng dịch vụ bên ngoài cho một số bộ dụng cụ đặc thù.",
    prompt: "Phòng KHNV cần tham mưu giải pháp chuẩn hóa cơ số dụng cụ và kiểm soát đơn vị tiệt khuẩn bên ngoài như thế nào?",
    sourceRef: "QĐ 4079/QĐ-BYT (28/12/2026) — Mục VII.11 Dịch vụ tiệt khuẩn cơ sở khác & Mục VIII.8 Cơ số tối thiểu cơ số 3",
    levels: {
      1: "Đề xuất mua thêm một bộ dụng cụ dự phòng cho những nhóm hay thiếu và tìm đơn vị tiệt khuẩn bên ngoài có mức giá hợp lý, giao nhận nhanh trong ngày.",
      2: "Giao bộ phận mua sắm liên hệ đơn vị bên ngoài ký hợp đồng dịch vụ, khi nhận gói về chỉ cần điều dưỡng kiểm tra bao gói nguyên vẹn và chỉ thị màu là dùng được.",
      3: "Tham mưu nâng chuẩn lên cơ số tối thiểu ba bộ cho mỗi loại dùng lặp lại và chỉ hợp tác đơn vị có đủ tư cách pháp nhân, bàn giao kèm hồ sơ mẻ đạt chuẩn.",
      4: "Phối hợp các phòng thống kê để bảo đảm cơ số 3 (một dự trữ, một đang dùng, một đang xử lý), đồng thời đưa điều khoản kiểm tra hồ sơ giám sát từng mẻ vào hợp đồng.",
      5: "Chuẩn hóa danh mục cơ số 3 gắn số hóa quản lý vòng đời dụng cụ, kiểm tra chặt pháp lý, điều kiện vận chuyển và hồ sơ xuất xưởng của đối tác tiệt khuẩn ngoài.",
    },
  },
];
