import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";
import type {
  BennerLevel,
  CompetencyQuestion,
} from "@/lib/types";
import {
  shuffleOptionsDeterministic,
  type PositionGroupKey,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";

/**
 * [QWEN3] Lộ trình 4 tuần áp dụng thí điểm QĐ 4036/QĐ-BYT ngày 25/12/2026 vào khảo sát năng lực:
 * - Tuần 1 (2026-12-28): Nhận định thực tế & Nguyên tắc "An toàn trước, lập nhận định sau"
 * - Tuần 2 (2027-01-04): Phân tích & Chuyển đổi Nguy cơ (NC) <-> Vấn đề hiện tại (HT)
 * - Tuần 3 (2027-01-11): Phân tích chuyên sâu & Chọn trọng tâm chuyên biệt (không rập khuôn tên bệnh)
 * - Tuần 4 (2027-01-18): Ứng dụng thực thi, Tôn trọng ranh giới chuyên môn ([ĐT]) & Tăng cường sức khỏe (TC)
 *
 * Nguồn chuẩn: QĐ 4036/QĐ-BYT ngày 25/12/2026 của Bộ Y tế (áp dụng thí điểm; Danh mục 178 chẩn đoán
 * điều dưỡng DD001-DD178 đính kèm ghi nhãn Dự thảo, chưa có văn bản Hướng dẫn chẩn đoán điều dưỡng đi kèm).
 *
 * Quy chuẩn bắt buộc:
 * 1. 100% tình huống thực tế phòng khám ngoại trú, không hỏi lý thuyết hay thuộc lòng mã DD001-DD178.
 * 2. Không nêu mã DDxxx, số hiệu QĐ 4036/QĐ-BYT hay tên mô hình trong scenario/prompt/levels (chỉ ghi ở sourceRef).
 * 3. Đúng ranh giới 12 nhóm vị trí; cân bằng 5 phương án (~20-32 từ), giọng điệu trung lập chuyên nghiệp.
 */
export const QD4036_CAMPAIGN_WEEKS = [
  "2026-12-28",
  "2027-01-04",
  "2027-01-11",
  "2027-01-18",
] as const;

export const QD4036_WEEKLY_QUOTA = 3;

export const QD4036_SOURCE_REF_REGEX = /4036\/QĐ-BYT/i;

export type Qd4036WeekStage = 1 | 2 | 3 | 4;

export interface Qd4036ScenarioTemplate extends FallbackScenarioTemplate {
  stage: Qd4036WeekStage;
}

export function isQd4036CampaignWeek(weekKey: string): boolean {
  return (QD4036_CAMPAIGN_WEEKS as readonly string[]).includes(
    String(weekKey || "").trim(),
  );
}

export function getQd4036WeekStage(weekKey: string): Qd4036WeekStage | null {
  const idx = (QD4036_CAMPAIGN_WEEKS as readonly string[]).indexOf(
    String(weekKey || "").trim(),
  );
  if (idx < 0) return null;
  return (idx + 1) as Qd4036WeekStage;
}

const STAGE_PROMPT_FOCUS: Record<Qd4036WeekStage, string> = {
  1: "Tuần 1/4 — NHẬN ĐỊNH & AN TOÀN TRƯỚC: Khai thác đúng dấu hiệu chủ quan/khách quan thực tế tại vị trí trực, ưu tiên xử trí/báo bác sĩ khi có dấu hiệu bất ổn trước khi hoàn tất ghi chép nhận định.",
  2: "Tuần 2/4 — PHÂN TÍCH NGUY CƠ <-> VẤN ĐỀ HIỆN TẠI: Khi người bệnh từ trạng thái có nguy cơ (té ngã, hạ đường huyết, phản ứng dị ứng, chảy máu, nhiễm khuẩn...) chuyển sang xuất hiện dấu hiệu thực tế ngay tại phòng khám, biết cập nhật nhận định kịp thời, đóng theo dõi nguy cơ cũ và chuyển trọng tâm xử trí/bàn giao.",
  3: "Tuần 3/4 — PHÂN TÍCH CHUYÊN BIỆT & KHÔNG RẬP KHUÔN THEO TÊN BỆNH: Hai người bệnh cùng tên chẩn đoán y khoa nhưng biểu hiện và nhu cầu hoàn toàn khác nhau; biết chọn trọng tâm chăm sóc chuyên biệt sát dữ kiện thực tế thay vì ghi chung chung hay chọn máy móc theo tên bệnh.",
  4: "Tuần 4/4 — ỨNG DỤNG THỰC THI, RANH GIỚI CHUYÊN MÔN & TĂNG CƯỜNG SỨC KHỎE: Tôn trọng tuyệt đối ranh giới phạm vi hành nghề ở tình huống cần điều kiện chuyên môn đặc thù (báo bác sĩ/phối hợp đúng thẩm quyền), đồng thời hướng dẫn nâng cao khả năng tự quản lý sức khỏe cho người bệnh sẵn sàng thay đổi.",
};

export function buildQd4036PromptBlock(
  weekKey: string,
  primaryGroup: PositionGroupKey,
): string {
  const stage = getQd4036WeekStage(weekKey);
  if (!stage) return "";

  const groupNote =
    primaryGroup === "khnv"
      ? "Riêng Phòng KHNV: CHỈ hỏi tình huống giám sát hồ sơ chăm sóc, chuẩn hóa danh mục chỉ đọc, góp ý mẫu phiếu nhận định và tập huấn nội bộ (KHÔNG gán can thiệp lâm sàng trực tiếp)."
      : primaryGroup === "tiep_nhan"
        ? "Riêng Khu Tiếp nhận: CHỈ hỏi tình huống nhận diện sớm dấu hiệu bất ổn tại quầy/sảnh chờ, ưu tiên điều phối qua điện thoại nội bộ và giao tiếp trấn an (KHÔNG đo sinh hiệu hay tư vấn thuốc)."
        : primaryGroup === "dieu_duong_tong_quat" || primaryGroup === "san_phu"
          ? "Nhóm Ngoài PK: Tình huống đời thực sát chuyên môn chăm sóc/Sản - Phụ khoa, TUYỆT ĐỐI KHÔNG gắn quy trình HIS hay BHYT nội bộ phòng khám."
          : "Bám sát đúng ranh giới thao tác thực tế của vị trí đang trực.";

  return (
    `\n- TRỌNG TÂM THÍ ĐIỂM 4 TUẦN (28/12/2026–18/01/2027) — CHUYỂN HÓA NĂNG LỰC NHẬN ĐỊNH, PHÂN TÍCH, ỨNG DỤNG & THỰC THI (2–3 câu/tuần):\n` +
    `  + ${STAGE_PROMPT_FOCUS[stage]}\n` +
    `  + ${groupNote}\n` +
    `  + BẮT BUỘC 100% tình huống đời thực — TUYỆT ĐỐI KHÔNG hỏi lý thuyết, KHÔNG ghi mã DD001–DD178 hay số hiệu QĐ 4036/QĐ-BYT trong scenario/prompt/options (chỉ ghi dẫn chiếu 'QĐ 4036/QĐ-BYT ngày 25/12/2026 (áp dụng thí điểm)' kèm mã DDxxx tương ứng vào trường sourceRef).`
  );
}

const QD4036_REF_SUFFIX =
  " — QĐ 4036/QĐ-BYT ngày 25/12/2026 (áp dụng thí điểm)";

export const QD4036_2026_COMPETENCY_TEMPLATES: Qd4036ScenarioTemplate[] = [
  // ==================== TUẦN 1: NHẬN ĐỊNH & AN TOÀN TRƯỚC ====================
  {
    key: "qd4036-w1-sinh-hieu-safety-first",
    stage: 1,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "cap_cuu", "ksk"],
    targetTier: 2,
    scenario:
      "Tại {position} buổi sáng khá đông, một người bệnh nam 64 tuổi đến đo kiểm tra trước khám với biểu hiện thở nhanh, nói ngắt quãng, SpO2 đo được 90% và huyết áp 178/104 mmHg trong khi màn hình nhập phiếu nhận định còn nhiều mục trống.",
    prompt: "Bạn sẽ ưu tiên bước thực hiện nào ngay lúc này?",
    sourceRef: `DD002 (Kiểu thở không hiệu quả), DD014 [ĐT] (Nguy cơ huyết áp không ổn định); Nguyên tắc an toàn trước, lập nhận định sau${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Hoàn tất nhập đầy đủ các mục chỉ số vào hệ thống trước để tránh sót dữ liệu hồ sơ, sau đó mới mời người bệnh vào phòng khám theo thứ tự.",
      2: "Nhập nhanh kết quả sinh hiệu vào máy, dặn người bệnh ngồi nghỉ tại ghế sảnh năm phút rồi gọi đo kiểm tra lại trước khi báo bác sĩ.",
      3: "Dừng việc nhập chi tiết các mục phụ, cho người bệnh ngồi tựa lưng dễ thở, báo ngay bác sĩ trực hoặc gọi nội bộ Phòng cấp cứu đánh giá sớm.",
      4: "Ưu tiên giữ người bệnh ở tư thế đầu cao an toàn, đo nhanh lại nhịp thở cùng SpO2 và báo trực tiếp bác sĩ đánh giá ngay rồi mới hoàn thiện ghi chép.",
      5: "Đặt an toàn đường thở và tuần hoàn lên trước, phối hợp ngay Phòng cấp cứu tiếp nhận người bệnh, bàn giao đầy đủ chỉ số đo và ghi chép trung thực mốc giờ xử trí.",
    },
  },
  {
    key: "qd4036-w1-phong-kham-assess-breath",
    stage: 1,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Người bệnh nữ 58 tuổi ngồi chờ trước {position} để tái khám định kỳ, bạn quan sát thấy bà hơi tím môi, thở gắng sức nhẹ và người nhà nói bà mới mệt tăng lên từ lúc đi bộ vào phòng khám.",
    prompt: "Bạn sẽ nhận định và xử trí tình huống này theo hướng nào?",
    sourceRef: `DD003 (Suy giảm trao đổi khí), DD079 (Khó thở); Nhận định dấu hiệu bất ổn ngoại trú${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Mời người bệnh tiếp tục ngồi nghỉ tại ghế chờ thêm vài phút cho đỡ mệt sau quãng đường đi bộ rồi mới gọi vào khám theo đúng số thứ tự.",
      2: "Hỏi nhanh người nhà xem ở nhà bà có hay mệt như vậy không, ghi chú ngắn vào sổ theo dõi rồi chờ bác sĩ khám xong ca hiện tại.",
      3: "Đưa người bệnh vào ghế gần cửa phòng, hỏi nhanh triệu chứng khó thở kèm đau ngực và báo ngay bác sĩ đang trực trong phòng biết để ưu tiên đánh giá.",
      4: "Đánh giá nhanh nhịp thở, mức độ tỉnh táo, cho người bệnh ngồi tư thế thoải mái và báo ngay bác sĩ ưu tiên kiểm tra trước khi tiếp tục thủ tục hành chính.",
      5: "Chủ động nhận định ngay dấu hiệu suy hô hấp, phối hợp bác sĩ cùng Phòng cấp cứu tiếp nhận an toàn, đồng thời giải thích nhẹ nhàng để người chờ phía sau thông cảm.",
    },
  },
  {
    key: "qd4036-w1-tiep-nhan-early-screen",
    stage: 1,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "ksk"],
    targetTier: 2,
    scenario:
      "Giờ cao điểm tại {position}, một người bệnh nam 67 tuổi đang đứng xếp hàng làm thủ tục đăng ký bỗng vịn chặt thành quầy, sắc mặt nhợt nhạt, trán lấm tấm mồ hôi và nói thấy xây xẩm.",
    prompt: "Bạn sẽ ưu tiên xử lý bước nào trong tình huống này?",
    sourceRef: `DD013 [ĐT] (Nguy cơ suy giảm tưới máu não), DD091 (Nguy cơ té ngã); Sàng lọc dấu hiệu bất ổn đầu vào${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Nhanh chóng nhập nốt thông tin giấy tờ bảo hiểm đang dở tay để in phiếu khám sớm, rồi chỉ hướng cho người bệnh tự đi sang khu chuyên môn.",
      2: "Đề nghị người bệnh ngồi tạm xuống hàng ghế chờ gần quầy cho đỡ chóng mặt, chờ đến khi hoàn tất đăng ký cho lượt khách kế tiếp mới hỗ trợ.",
      3: "Tạm dừng nhập thủ tục, đỡ người bệnh ngồi vững xuống ghế sát quầy và gọi điện thoại nội bộ ngay cho khu chuyên môn sang hỗ trợ đưa vào kiểm tra.",
      4: "Nhờ đồng nghiệp bên cạnh hỗ trợ đỡ người bệnh ngồi an toàn, gọi điện thoại nội bộ báo ngay Phòng cấp cứu và trấn an người bệnh trong lúc chờ nhân viên chuyên môn.",
      5: "Ưu tiên giữ an toàn tránh té ngã ngay tại quầy, gọi nội bộ Phòng cấp cứu tiếp nhận tức thì, giữ giấy tờ để hoàn tất thủ tục sau và giải thích ngắn cho khách đang chờ.",
    },
  },
  {
    key: "qd4036-w1-sieu-am-ecg-safety",
    stage: 1,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sieu_am", "ecg"],
    targetTier: 2,
    scenario:
      "Khi chuẩn bị cho người bệnh nam 61 tuổi nằm lên bàn thực hiện kỹ thuật tại {position}, bạn thấy ông ôm ngực trái, thở gấp và nói cơn tức ngực vừa tăng mạnh hơn lúc mới bước vào cửa.",
    prompt: "Bạn sẽ xử trí như thế nào ngay tại thời điểm đó?",
    sourceRef: `DD071 (Đau cấp tính), DD015 (Nguy cơ giảm cung lượng tim); Nguyên tắc an toàn trước kỹ thuật${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Tiếp tục thao tác chuẩn bị nhanh và hoàn tất kỹ thuật theo đúng phiếu chỉ định trước để có kết quả sớm gửi lại bác sĩ phòng khám.",
      2: "Dặn người bệnh hít thở sâu thả lỏng trong lúc nằm chờ, hoàn tất nhập thông tin ca lên máy rồi mới hỏi kỹ thêm về cơn đau ngực.",
      3: "Tạm ngừng các thao tác hành chính, giữ người bệnh nằm đầu cao thoải mái, hỏi ngắn tính chất cơn đau và gọi điện thoại nội bộ báo bác sĩ đánh giá ngay.",
      4: "Đặt an toàn người bệnh lên trước, không để người bệnh tự đi lại, báo ngay bác sĩ trực tại phòng hoặc gọi nội bộ Phòng cấp cứu phối hợp kiểm tra tức thì.",
      5: "Ngừng ngay khâu ghi chép chưa cần thiết, hỗ trợ tư thế an toàn, phối hợp bác sĩ và Phòng cấp cứu xử trí kịp thời rồi mới bổ sung đầy đủ diễn biến vào hồ sơ.",
    },
  },
  {
    key: "qd4036-w1-khnv-no-auto-bind",
    stage: 1,
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Trong buổi rà soát mẫu phiếu nhận định chăm sóc thí điểm tại {position}, bộ phận kỹ thuật đề xuất để phần mềm tự động gắn sẵn nhận định chăm sóc cố định ngay khi bác sĩ chọn tên bệnh nhằm giảm thao tác gõ cho điều dưỡng.",
    prompt: "Bạn sẽ tham mưu và phản hồi đề xuất này như thế nào?",
    sourceRef: `Nguyên tắc không tự động gán nhận định theo tên bệnh, phần mềm chỉ gợi ý theo dữ liệu nhận định${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Đồng ý thử áp dụng gắn sẵn theo tên bệnh vì giúp rút ngắn thời gian nhập liệu cho điều dưỡng trong những khung giờ đông người bệnh.",
      2: "Đề nghị cho áp dụng gắn sẵn trước với một vài bệnh mạn tính phổ biến, nếu phòng nào phản ánh bất hợp lý thì mới điều chỉnh lại sau.",
      3: "Góp ý rằng phần mềm chỉ nên hiển thị danh sách gợi ý để điều dưỡng tự chọn sau khi hỏi và quan sát người bệnh, không gắn cứng tự động.",
      4: "Phân tích rõ hai người cùng tên bệnh có thể mang vấn đề chăm sóc khác nhau, đề xuất thiết kế cơ chế gợi ý theo dấu hiệu nhận định và để điều dưỡng quyết định.",
      5: "Tham mưu Ban Giám đốc giữ nguyên tắc danh mục chuẩn chỉ đọc, chỉ gợi ý theo dữ liệu nhận định thực tế và tổ chức thử nghiệm nhỏ cùng đại diện các phòng trước khi mở rộng.",
    },
  },
  {
    key: "qd4036-w1-san-phu-preeclampsia-alert",
    stage: 1,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 2,
    scenario:
      "Thai phụ 34 tuần đến khám thai định kỳ báo bị đau đầu âm ỉ từ tối qua, sáng nay hơi hoa mắt; khi kiểm tra bạn ghi nhận huyết áp 156/100 mmHg và bàn chân phù rõ hai bên.",
    prompt: "Bạn sẽ ưu tiên thực hiện bước nào trước tiên?",
    sourceRef: `DD014 [ĐT] (Nguy cơ huyết áp không ổn định), DD166 (Nguy cơ chăm sóc thai sản không hiệu quả); Nhận định dấu hiệu nguy hiểm thai kỳ${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Ghi đầy đủ chỉ số vào sổ khám thai rồi hướng dẫn thai phụ ra ghế chờ theo số thứ tự để bác sĩ sản khoa khám theo lượt.",
      2: "Mời thai phụ ngồi nghỉ mười phút rồi đo lại huyết áp lần hai, nếu vẫn cao mới báo bác sĩ khi kết thúc ca đang khám.",
      3: "Cho thai phụ ngồi nghỉ yên tĩnh, hỏi thêm dấu hiệu đau thượng vị và cử động thai, sau đó báo ngay bác sĩ sản khoa ưu tiên thăm khám.",
      4: "Đánh giá nhanh dấu hiệu thần kinh, cử động thai và mức độ phù, giữ thai phụ trong tầm quan sát an toàn rồi báo trực tiếp bác sĩ đánh giá khẩn.",
      5: "Ưu tiên an toàn mẹ và thai lên trước mọi thủ tục, báo ngay bác sĩ sản khoa đánh giá sớm, giải thích trấn an nhẹ nhàng cho thai phụ và ghi nhận đầy đủ diễn biến.",
    },
  },
  {
    key: "qd4036-w1-tong-quat-safety-first",
    stage: 1,
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Trong một buổi sinh hoạt cộng đồng, một người lớn tuổi ngồi cạnh bạn bỗng kêu chóng mặt, mệt lả, da lạnh ẩm và nói sáng nay uống thuốc hạ đường huyết nhưng ăn rất ít.",
    prompt: "Với nền tảng điều dưỡng, bạn sẽ ưu tiên hành động nào ngay lúc đó?",
    sourceRef: `DD024 (Nguy cơ rối loạn đường huyết), DD091 (Nguy cơ té ngã); An toàn trước khi khai thác chi tiết${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Hỏi kỹ lịch sử bệnh lý và danh sách thuốc đang dùng của bác trước để xác định rõ nguyên nhân rồi mới tính bước hỗ trợ tiếp theo.",
      2: "Khuyên bác ngồi tựa lưng nghỉ một lát cho đỡ mệt và dặn người xung quanh mở cửa thoáng khí trước khi theo dõi thêm.",
      3: "Đỡ bác ngồi vững ở vị trí an toàn tránh té ngã, kiểm tra nhanh mức độ tỉnh táo và hỗ trợ đồ uống có đường nếu bác còn nuốt an toàn.",
      4: "Giữ bác ngồi hoặc nằm an toàn, đánh giá nhanh tỉnh táo và đường thở, hỗ trợ đường nhanh nếu còn tỉnh táo đồng thời nhờ người liên hệ hỗ trợ y tế.",
      5: "Đảm bảo an toàn tư thế và đường thở ngay lập tức, xử trí bước đầu phù hợp mức độ tỉnh táo, theo dõi sát đáp ứng sau vài phút và hướng dẫn đi kiểm tra y tế kịp thời.",
    },
  },

  // ==================== TUẦN 2: CHUYỂN ĐỔI NGUY CƠ (NC) <-> VẤN ĐỀ HIỆN TẠI (HT) ====================
  {
    key: "qd4036-w2-sinh-hieu-hypoglycemia-shift",
    stage: 2,
    domainCode: "P2",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ksk", "cap_cuu"],
    targetTier: 2,
    scenario:
      "Người bệnh đái tháo đường 62 tuổi nhịn đói làm xét nghiệm vừa được ghi nhận có nguy cơ hạ đường huyết lúc mới tới; mười phút sau tại {position}, ông bắt đầu run tay, vã mồ hôi lạnh và nói hoa mắt.",
    prompt: "Bạn sẽ cập nhật đánh giá và xử trí chuyển biến này ra sao?",
    sourceRef: `Chuyển đổi cặp NC -> HT: DD024 (Nguy cơ rối loạn đường huyết) sang vấn đề hiện tại cấp tính & bàn giao an toàn${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Giữ nguyên ghi chú theo dõi nguy cơ ban đầu và nhắc người bệnh cố gắng ngồi yên chờ đến lượt vào phòng lấy máu xét nghiệm.",
      2: "Ghi thêm một dòng biểu hiện run tay vào sổ theo dõi, mời người bệnh ngồi gần bàn làm việc và chờ bác sĩ rảnh để hỏi ý kiến.",
      3: "Nhận định tình trạng đã chuyển từ nguy cơ sang biểu hiện thực tế, cho người bệnh ngồi an toàn và báo ngay bác sĩ hoặc Phòng cấp cứu kiểm tra đường huyết mao mạch.",
      4: "Đỡ người bệnh ngồi an toàn, báo ngay Phòng cấp cứu kiểm tra đường huyết tại chỗ, cập nhật rõ diễn biến mới thay cho trạng thái chỉ theo dõi nguy cơ ban đầu.",
      5: "Xử trí kịp thời cùng Phòng cấp cứu khi dấu hiệu đã xuất hiện thực tế, cập nhật lại nhận định theo đúng mốc giờ mới và bàn giao rõ cho phòng khám tiếp theo.",
    },
  },
  {
    key: "qd4036-w2-phong-kham-allergy-shift",
    stage: 2,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Người bệnh nữ 39 tuổi có tiền sử dị ứng nhẹ nên ban đầu được lưu ý theo dõi nguy cơ; mười lăm phút sau khi thực hiện chỉ định tại {position}, chị xuất hiện nổi mẩn đỏ rải rác ở cẳng tay và cảm giác ngứa họng.",
    prompt: "Bạn sẽ cập nhật nhận định và phối hợp xử trí như thế nào?",
    sourceRef: `DD097 (Nguy cơ phản ứng dị ứng) diễn tiến cấp tính -> ưu tiên an toàn & báo động kịp thời${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Ghi chú thêm dấu hiệu mẩn ngứa vào mục theo dõi nguy cơ cũ và dặn người bệnh ngồi chờ thêm mười phút xem có tự giảm không.",
      2: "Khuyên người bệnh uống thêm nước lọc cho dịu họng, giữ phiếu theo dõi tại bàn và báo lại bác sĩ khi kết thúc lượt khám kế tiếp.",
      3: "Nhận định đây là biểu hiện dị ứng đang tiến triển chứ không còn là nguy cơ tiềm ẩn, cho người bệnh nằm nghỉ và báo ngay bác sĩ đánh giá.",
      4: "Ngừng mọi thao tác tiếp theo, kiểm tra ngay mạch, huyết áp, nhịp thở, báo khẩn bác sĩ trực tại phòng và chuẩn bị sẵn sàng hỗ trợ theo y lệnh.",
      5: "Chuyển ngay sang xử trí phản ứng cấp cùng bác sĩ và Phòng cấp cứu, ghi nhận chính xác mốc giờ khởi phát dấu hiệu mới và giữ nguyên lịch sử theo dõi trước đó.",
    },
  },
  {
    key: "qd4036-w2-thu-thuat-bleeding-shift",
    stage: 2,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat", "noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Sau thủ thuật nhỏ tại {position}, người bệnh đang ngồi theo dõi vì có nguy cơ chảy máu; hai mươi phút sau, bạn kiểm tra thấy băng thấm máu đỏ tươi lan rộng và người bệnh bắt đầu thấy hơi choáng.",
    prompt: "Bạn sẽ xử trí và cập nhật ghi nhận tình huống này ra sao?",
    sourceRef: `Chuyển đổi NC -> HT: DD010 (Nguy cơ chảy máu quá mức) & DD061/DD064 cập nhật vấn đề hiện tại${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Thay thêm một lớp gạc bên ngoài cho sạch sẽ, giữ nguyên ghi nhận theo dõi sau thủ thuật và hẹn người bệnh ngồi chờ thêm.",
      2: "Dặn người bệnh ép nhẹ tay lên vùng băng, kiểm tra lại sau mười phút nếu máu vẫn thấm thêm thì mới gọi báo bác sĩ.",
      3: "Cho người bệnh nằm nghỉ an toàn, kiểm tra nhanh mạch và huyết áp, đồng thời báo ngay bác sĩ thủ thuật kiểm tra lại vị trí chảy máu.",
      4: "Đặt người bệnh nằm đầu thấp nhẹ an toàn, đánh giá dấu hiệu sinh tồn, báo ngay bác sĩ xử trí cầm máu và cập nhật rõ chuyển biến mới vào hồ sơ.",
      5: "Phối hợp ngay bác sĩ kiểm soát chảy máu và theo dõi sát huyết động, chuyển hồ sơ từ theo dõi nguy cơ sang xử trí biến chứng hiện tại và bàn giao kỹ trước khi về.",
    },
  },
  {
    key: "qd4036-w2-tiep-nhan-fall-shift",
    stage: 2,
    domainCode: "C2",
    defaultScope: "adjacent",
    onlyGroups: ["tiep_nhan", "sieu_am", "ecg"],
    targetTier: 2,
    scenario:
      "Một cụ bà 76 tuổi đi lại hơi chậm vừa được lưu ý cần hỗ trợ tránh trượt ngã gần {position}; lúc đứng dậy bước vội theo tiếng gọi, cụ bị khuỵu chân, mất thăng bằng và ngồi bệt xuống sàn.",
    prompt: "Bạn sẽ xử lý và phối hợp với các bộ phận liên quan như thế nào?",
    sourceRef: `Chuyển đổi cặp NC -> HT: DD091 (Nguy cơ té ngã) sang DD054 (Suy giảm khả năng giữ thăng bằng) / đánh giá chấn thương${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Nhanh chóng đỡ cụ đứng dậy ngay để tránh cản lối đi chung, hỏi cụ có đau không rồi mời cụ tiếp tục vào lượt chờ.",
      2: "Dìu cụ ngồi lên ghế gần nhất, lấy nước cho cụ uống cho bình tĩnh rồi chờ người nhà tự đưa sang phòng khám kiểm tra.",
      3: "Giữ cụ ngồi yên tại chỗ một lát để hỏi vùng đau và quan sát xây xát, đồng thời gọi điện thoại nội bộ báo nhân viên chuyên môn sang hỗ trợ kiểm tra.",
      4: "Trấn an cụ không đứng dậy vội, kiểm tra nhanh xem cụ có đau khớp hay va đầu không và gọi điện thoại nội bộ báo Phòng cấp cứu sang đánh giá an toàn.",
      5: "Bảo vệ khu vực xung quanh, phối hợp ngay Phòng cấp cứu đánh giá chấn thương trước khi di chuyển, báo người nhà và ghi nhận sự việc để nhóm rà soát lại lối đi.",
    },
  },
  {
    key: "qd4036-w2-khnv-pair-dedup",
    stage: 2,
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Khi kiểm tra định kỳ hồ sơ chăm sóc thí điểm tại {position}, bạn thấy ở cùng một người bệnh và cùng thời điểm, một số hồ sơ vừa ghi mục 'nguy cơ nhiễm khuẩn' vừa ghi thêm mục 'nhiễm khuẩn đang tiến triển' cho cùng một vết thương.",
    prompt: "Bạn sẽ xử lý và hướng dẫn chuẩn hóa vấn đề này như thế nào?",
    sourceRef: `Nguyên tắc không ghi trùng cặp Nguy cơ (NC) và Vấn đề hiện tại (HT) cùng vị trí/thời điểm; đóng NC, mở HT, giữ lịch sử${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Để nguyên cả hai dòng trong hồ sơ vì đều liên quan đến cùng một vết thương, tránh yêu cầu chỉnh sửa gây thêm áp lực cho điều dưỡng.",
      2: "Đề nghị điều dưỡng xóa hẳn dòng ghi nguy cơ cũ khỏi hệ thống để hồ sơ chỉ còn lại duy nhất một dòng cho gọn gàng.",
      3: "Hướng dẫn các phòng khi vấn đề đã xảy ra thực tế thì đóng theo dõi nguy cơ cũ và mở ghi nhận vấn đề hiện tại, không ghi song song.",
      4: "Trao đổi cụ thể với đại diện các phòng về cách đóng mục nguy cơ, mở mục hiện tại nhưng vẫn giữ lịch sử diễn biến theo mốc thời gian thay vì xóa.",
      5: "Tổng hợp các lỗi ghi trùng phổ biến thành ví dụ minh họa ngắn gọn trong giao ban chuyên môn, đồng thời phối hợp kỹ thuật thêm cảnh báo nhắc nhẹ khi nhập trùng cặp.",
    },
  },
  {
    key: "qd4036-w2-san-phu-breastfeeding-shift",
    stage: 2,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 2,
    scenario:
      "Sản phụ sau sinh ngày thứ 5 đến tái khám, trước đó chỉ được lưu ý nguy cơ khó cho con bú do đầu ti phẳng; hôm nay chị báo ngực căng tức đau, bé ngậm bắt vú kém và quấy khóc nhiều.",
    prompt: "Bạn sẽ cập nhật nhận định và hỗ trợ sản phụ như thế nào?",
    sourceRef: `Chuyển đổi cặp NC -> HT: DD160 (Nguy cơ cho con bú không hiệu quả) sang DD159 (Cho con bú không hiệu quả)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Động viên chị cứ kiên trì tập cho bé bú như đã dặn lúc xuất viện, đồng thời khuyên có thể pha thêm sữa công thức cho bé đỡ quấy.",
      2: "Giải thích nhanh bằng lời cách chỉnh tư thế bế bé rồi hẹn chị về nhà tự tập thêm vài ngày, nếu vẫn đau ngực thì quay lại.",
      3: "Nhận định vấn đề khó cho con bú đã xảy ra thực tế, kiểm tra nhẹ tình trạng bầu ngực và hướng dẫn trực tiếp tư thế bế cùng khớp ngậm đúng.",
      4: "Cập nhật nhận định từ theo dõi nguy cơ sang hỗ trợ xử trí trực tiếp, kiểm tra dấu hiệu tắc tia hay sốt để báo bác sĩ nếu cần và tập khớp ngậm ngay tại phòng.",
      5: "Đánh giá toàn diện cả mẹ và bé, trực tiếp cầm tay chỉ việc giúp bé ngậm bắt vú hiệu quả, loại trừ sớm viêm tuyến vú cùng bác sĩ và hẹn mốc theo dõi sát sau hai ngày.",
    },
  },
  {
    key: "qd4036-w2-tong-quat-fall-injury",
    stage: 2,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Người bác lớn tuổi ở khu phố vốn hay đi đứng loạng choạng vừa bị trượt chân ngã nhẹ ở bậc thềm, hiện ngồi ôm cổ chân sưng đau nhẹ và lo lắng không biết có bị gãy xương không.",
    prompt: "Bạn sẽ vận dụng tư duy nhận định điều dưỡng để hỗ trợ bác ra sao?",
    sourceRef: `Chuyển đổi NC -> HT: DD091 (Nguy cơ té ngã) sang DD071 (Đau cấp tính) & DD043 (Suy giảm khả năng đi bộ)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Khuyên bác cố đứng dậy bước thử vài bước xem có chịu được lực không để biết cổ chân chỉ bị bong gân nhẹ hay nặng.",
      2: "Lấy dầu nóng xoa bóp nhẹ quanh cổ chân cho bác đỡ đau rồi dặn bác nằm nghỉ tại nhà theo dõi thêm đến ngày mai.",
      3: "Giữ bác ngồi yên tránh tì đè lên chân đau, quan sát mức độ sưng biến dạng, chườm mát nhẹ đúng cách và khuyên người nhà đưa bác đi khám kiểm tra.",
      4: "Hỏi kỹ cơ chế ngã xem có đập đầu hay chóng mặt trước ngã không, cố định tạm cổ chân ở tư thế thoải mái, chườm lạnh an toàn và hỗ trợ liên hệ cơ sở y tế.",
      5: "Đánh giá toàn diện từ nguy cơ chấn thương đầu đến mức độ đau và vận động cổ chân, xử trí ban đầu an toàn rồi góp ý cùng gia đình chỉnh lại bậc thềm tránh tái ngã.",
    },
  },

  // ==================== TUẦN 3: PHÂN TÍCH CHUYÊN BIỆT & KHÔNG RẬP KHUÔN TÊN BỆNH ====================
  {
    key: "qd4036-w3-phong-kham-same-dx-diff-need",
    stage: 3,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "ksk"],
    targetTier: 3,
    scenario:
      "Trong cùng buổi sáng tại {position}, có hai người bệnh cùng tái khám tăng huyết áp: người thứ nhất thường xuyên quên uống thuốc buổi tối vì lịch làm việc thất thường, còn người thứ hai uống thuốc rất đều nhưng luôn lo âu quá mức sợ đột quỵ mỗi khi thấy hơi mệt.",
    prompt: "Bạn sẽ nhận định và điều chỉnh trọng tâm hỗ trợ cho hai người bệnh này như thế nào?",
    sourceRef: `Phân biệt DD140 (Tự quản lý sức khỏe không hiệu quả) vs DD110 (Lo âu quá mức) — không gán rập khuôn theo tên bệnh${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Tư vấn chung một nội dung giống nhau về chế độ ăn nhạt và uống thuốc đều cho cả hai người bệnh để đảm bảo đầy đủ thông tin chuẩn.",
      2: "Nhắc người thứ nhất cố gắng đặt đồng hồ nhớ uống thuốc, còn người thứ hai thì khuyên cứ yên tâm vì huyết áp hiện tại đã khá ổn.",
      3: "Tách riêng trọng tâm cho từng người: cùng người thứ nhất tìm mốc giờ dễ nhớ uống thuốc, còn với người thứ hai lắng nghe nỗi lo và giải thích rõ dấu hiệu cần chú ý.",
      4: "Nhận định rõ vấn đề cốt lõi khác nhau dù cùng tên bệnh: hỗ trợ giải pháp quản lý thuốc thực tế cho người đầu và trấn an, hướng dẫn cách theo dõi huyết áp đúng cho người sau.",
      5: "Cá thể hóa hoàn toàn kế hoạch tư vấn theo dữ kiện nhận định từng người, mời họ nhắc lại điểm chính bằng lời của mình và ghi chú ngắn để bác sĩ cùng phối hợp ở lần tái khám sau.",
    },
  },
  {
    key: "qd4036-w3-thu-thuat-pain-vs-anxiety",
    stage: 3,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["thu_thuat", "noi_soi_tmh", "sieu_am"],
    targetTier: 2,
    scenario:
      "Tại {position}, một người bệnh trẻ chưa thực hiện thao tác nào nhưng đã thở gấp, nắm chặt tay ghế và nói rất sợ đau; trong khi người bệnh trước đó vừa làm xong thủ thuật lại nhăn mặt ôm vùng can thiệp vì đau nhói rõ rệt.",
    prompt: "Bạn sẽ phân biệt trọng tâm nhận định và chăm sóc giữa hai tình huống này ra sao?",
    sourceRef: `Phân biệt DD110 (Lo âu quá mức) vs DD071 (Đau cấp tính) — chọn trọng tâm chuyên biệt sát dữ kiện${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Xử lý tương tự nhau bằng cách trấn an nhẹ nhàng rằng thủ thuật ở đây rất nhanh và ít đau để cả hai người bệnh cùng yên tâm hơn.",
      2: "Tập trung hoàn tất nhanh cho người bệnh đang sợ để giảm thời gian căng thẳng, còn người vừa làm xong thì dặn ngồi nghỉ một lát sẽ đỡ.",
      3: "Với người sắp làm, giải thích rõ từng bước sắp diễn ra để giảm lo âu; với người vừa làm xong, đánh giá mức độ đau thực tế và báo bác sĩ kiểm tra.",
      4: "Phân tách rõ một bên là lo âu trước thủ thuật cần hướng dẫn thở chậm và minh bạch bước làm, bên kia là đau cấp thực thể cần đánh giá vị trí, mức độ đau và xử trí cùng bác sĩ.",
      5: "Nhận định chính xác bản chất từng vấn đề để chọn can thiệp chuyên biệt phù hợp, theo dõi đáp ứng sau hỗ trợ ở cả hai ca và điều phối nhịp phòng để không gây áp lực dây chuyền.",
    },
  },
  {
    key: "qd4036-w3-sinh-hieu-ecg-bp-context",
    stage: 3,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["sinh_hieu", "ecg", "cap_cuu"],
    targetTier: 3,
    scenario:
      "Tại {position}, hai người bệnh đều có chỉ số huyết áp 162/96 mmHg: người đầu tiên đang đau đầu dữ dội kèm nhìn mờ, còn người thứ hai vừa leo cầu thang vội và hoàn toàn không có triệu chứng khó chịu nào.",
    prompt: "Bạn sẽ phân tích và xử lý khác biệt giữa hai trường hợp này như thế nào?",
    sourceRef: `Phân tích bối cảnh dữ kiện thực tế: DD014 [ĐT] (Nguy cơ huyết áp không ổn định) & DD071 (Đau cấp tính)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Ghi nhận cùng mức huyết áp cao cho cả hai người bệnh vào hệ thống và hướng dẫn cả hai ra khu chờ khám theo đúng thứ tự ban đầu.",
      2: "Cho cả hai người bệnh cùng ngồi nghỉ mười phút rồi đo lại lần hai để chắc chắn con số ổn định trước khi chuyển vào phòng khám.",
      3: "Ưu tiên báo ngay bác sĩ đánh giá trường hợp kèm đau đầu nhìn mờ, còn trường hợp vừa đi vội thì cho ngồi nghỉ đủ năm phút rồi đo kiểm tra lại.",
      4: "Phân tầng ngay theo dấu hiệu đi kèm chứ không chỉ nhìn con số: kích hoạt ưu tiên đánh giá sớm cho ca có triệu chứng thần kinh và đo chuẩn hóa lại sau nghỉ ngơi cho ca còn lại.",
      5: "Nhận định sắc bén sự khác biệt giữa tăng huyết áp có dấu hiệu tổn thương cấp và tăng thoáng qua do gắng sức, phối hợp bác sĩ xử trí kịp thời ca nguy cơ cao và ghi rõ bối cảnh đo.",
    },
  },
  {
    key: "qd4036-w3-tiep-nhan-specific-triage",
    stage: 3,
    domainCode: "C2",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan"],
    targetTier: 2,
    scenario:
      "Cùng lúc tại {position} có hai khách đến hỏi đổi giờ khám: một người lớn tuổi bị nặng tai lúng túng không nghe rõ hướng dẫn quầy, còn một khách khác đang rất lo lắng vì vừa nhận tin kết quả xét nghiệm trước đó có chỉ số bất thường.",
    prompt: "Bạn sẽ nhận định nhu cầu riêng và điều phối hỗ trợ hai khách này như thế nào?",
    sourceRef: `Phân biệt DD087 (Nguy cơ suy giảm giao tiếp bằng lời nói) vs DD110 (Lo âu quá mức) trong điều phối tiếp nhận${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Giải thích nhanh cùng một cách nói to rõ về quy trình đổi lượt khám để xử lý gọn cả hai yêu cầu trong giờ cao điểm.",
      2: "Ưu tiên làm thủ tục xong cho người đến trước rồi mới quay sang giải thích kỹ hơn cho người còn lại để giữ công bằng thứ tự.",
      3: "Nói chậm, rõ chữ và viết mốc giờ ra giấy cho cụ lớn tuổi; đồng thời giữ giọng ấm áp, trấn an và hướng dẫn rõ bước gặp bác sĩ cho khách đang lo âu.",
      4: "Nhận diện rõ rào cản nghe ở người lớn tuổi cần hỗ trợ trực quan ngắn gọn, còn khách lo âu cần lắng nghe và gọi nội bộ kiểm tra khung giờ khám sớm phù hợp.",
      5: "Cá thể hóa cách giao tiếp theo đúng vấn đề của từng khách, phân công nhịp nhàng với đồng nghiệp cùng quầy để cả hai đều thấy được tôn trọng và không ùn ứ hàng chờ.",
    },
  },
  {
    key: "qd4036-w3-khnv-specific-vs-general",
    stage: 3,
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 3,
    scenario:
      "Khi tổng hợp dữ liệu thí điểm tại {position}, bạn phát hiện một số biểu mẫu vừa ghi chung chung 'tổn thương da' vừa ghi thêm 'tổn thương tỳ đè', lại có nơi ghi trộn lẫn hai hệ thống phân loại khác nhau trên cùng một dòng.",
    prompt: "Bạn sẽ đề xuất cách rà soát và hiệu chỉnh quy ước ghi chép như thế nào?",
    sourceRef: `Nguyên tắc ưu tiên mã chuyên biệt (DD064 thay vì ghi trùng DD061) & không trộn hệ thống mã trên cùng dòng${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Chấp nhận cách ghi song song trong giai đoạn đầu thí điểm để tránh làm chậm tốc độ làm quen của điều dưỡng ở các phòng.",
      2: "Gửi thông báo nhắc chung yêu cầu mọi người tự kiểm tra lại hồ sơ và chọn lại một mục gọn hơn trước khi gửi báo cáo tháng.",
      3: "Hướng dẫn rõ nguyên tắc chỉ chọn mục chuyên biệt sát nhất thay vì ghi lặp mục chung, và thống nhất dùng một hệ thống phân loại duy nhất trên mỗi dòng.",
      4: "Lập bảng đối chiếu 3–5 ví dụ hay ghi trùng giữa mục chung và mục chuyên biệt, gửi các phòng áp dụng thống nhất và khóa danh mục chuẩn chỉ đọc trên hệ thống.",
      5: "Phối hợp các nhóm chuyên môn rà soát nguyên nhân hay ghi trùng, biên soạn hướng dẫn tra cứu nhanh một trang và theo dõi tỷ lệ chuẩn hóa hồ sơ qua từng tuần thí điểm.",
    },
  },
  {
    key: "qd4036-w3-san-phu-labor-vs-anxiety",
    stage: 3,
    domainCode: "P1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 3,
    scenario:
      "Hai thai phụ 38 tuần cùng đến phòng khám trong buổi sáng: thai phụ thứ nhất có cơn gò đều tăng dần kèm đau vùng hạ vị và ra nhớt hồng, còn thai phụ thứ hai chỉ thấy bụng gò thưa không đều nhưng rất hoang mang sợ sinh non.",
    prompt: "Bạn sẽ phân tích dữ kiện và xử lý khác biệt giữa hai thai phụ này ra sao?",
    sourceRef: `Phân biệt DD158 (Đau chuyển dạ — ưu tiên mã chuyên biệt thay cho DD071) vs DD110 (Lo âu quá mức)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Hướng dẫn cả hai thai phụ cùng ngồi chờ theo thứ tự vì ở tuần thai 38 xuất hiện cơn gò là hiện tượng khá thường gặp.",
      2: "Ghi nhận chung biểu hiện đau bụng cho cả hai trường hợp rồi chờ bác sĩ lần lượt thăm khám và tư vấn cụ thể.",
      3: "Báo ngay bác sĩ ưu tiên thăm khám thai phụ có cơn gò đều kèm ra nhớt hồng, còn thai phụ còn lại thì giải thích nhẹ nhàng cách theo dõi cơn gò trong lúc chờ.",
      4: "Nhận định rõ dấu hiệu chuyển dạ thực sự cần đánh giá sản khoa khẩn ở thai phụ đầu, đồng thời lắng nghe trấn an và hướng dẫn đếm cử động thai cho thai phụ thứ hai.",
      5: "Phân loại chính xác trọng tâm từng ca: ưu tiên bác sĩ đánh giá chuyển dạ và chuẩn bị phương án chuyển viện an toàn cho ca đầu, đồng thời củng cố kiến thức dấu hiệu chuyển dạ thật cho ca sau.",
    },
  },
  {
    key: "qd4036-w3-tong-quat-same-dx-diff-need",
    stage: 3,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Hai người quen cùng mới được chẩn đoán đái tháo đường nhờ bạn chia sẻ kinh nghiệm chăm sóc tại nhà: người thứ nhất ăn uống kiêng khem quá mức đến mức hay mệt lả vì sợ tăng đường, còn người thứ hai chưa hiểu rõ cách đọc thực phẩm nên ăn theo thói quen cũ.",
    prompt: "Bạn sẽ nhận định và chọn cách trò chuyện phù hợp với từng người như thế nào?",
    sourceRef: `Phân biệt DD138 (Kiến thức sức khỏe chưa đầy đủ) vs DD110 (Lo âu quá mức) & DD024 (Nguy cơ rối loạn đường huyết)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Gửi chung một bài hướng dẫn chế độ ăn tiêu chuẩn cho cả hai người đọc rồi dặn ai có thắc mắc thêm thì hỏi lại sau.",
      2: "Khuyên người thứ nhất nên ăn thêm cho đỡ mệt, còn người thứ hai thì nhắc bớt ăn ngọt và tinh bột lại cho an toàn.",
      3: "Lắng nghe riêng từng người để giúp người đầu hiểu rủi ro kiêng quá mức dễ tụt đường huyết, còn người sau được hướng dẫn cách chia khẩu phần dễ áp dụng.",
      4: "Nhận định đúng nút thắt riêng từng người: giải tỏa nỗi sợ cực đoan cho người đầu, bổ sung kiến thức thực hành dễ nhớ cho người sau và khuyên cả hai trao đổi thêm với bác sĩ.",
      5: "Đồng hành ấm áp theo đúng nhu cầu từng người, giúp họ tự nhận ra dấu hiệu cơ thể khi ăn chưa cân đối và khuyến khích ghi nhật ký ăn uống mang theo trong lần tái khám.",
    },
  },

  // ==================== TUẦN 4: ỨNG DỤNG THỰC THI, RANH GIỚI [ĐT] & TĂNG CƯỜNG SỨC KHỎE (TC) ====================
  {
    key: "qd4036-w4-clinical-boundary-dt",
    stage: 4,
    domainCode: "P3",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "cap_cuu", "sinh_hieu", "thu_thuat", "sieu_am", "ecg", "noi_soi_tmh"],
    targetTier: 3,
    scenario:
      "Tại {position}, một người bệnh nam có dấu hiệu kích động, lời nói mất kiểm soát và đòi tự ý rời khỏi phòng khám khi vừa đo thấy huyết áp rất cao chưa được bác sĩ đánh giá an toàn.",
    prompt: "Bạn sẽ ứng xử và phối hợp như thế nào để vừa giữ an toàn vừa đúng ranh giới chuyên môn?",
    sourceRef: `DD104 [ĐT] (Nguy cơ rời cơ sở điều trị trong tình trạng không an toàn), DD124 [ĐT] (Suy giảm kiểm soát xung động); Ranh giới [ĐT] không mở rộng phạm vi hành nghề${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Tôn trọng quyết định cá nhân của người bệnh để tránh tranh cãi to tiếng tại khu chờ, chỉ ghi chú lại là người bệnh tự ý ra về.",
      2: "Đứng chặn ngay cửa phòng để giữ người bệnh ở lại bằng mọi cách và yêu cầu người bệnh phải ngồi chờ bác sĩ khám xong.",
      3: "Giữ khoảng cách an toàn, nói giọng điềm tĩnh giải thích ngắn nguy cơ sức khỏe hiện tại, đồng thời gọi nội bộ báo ngay bác sĩ trực và người nhà cùng phối hợp.",
      4: "Không tự ý xử trí vượt thẩm quyền hay đôi co, ưu tiên hạ nhiệt bằng lời nói tôn trọng, báo khẩn bác sĩ cùng bộ phận hỗ trợ an ninh khi cần để đảm bảo an toàn chung.",
      5: "Phối hợp chặt bác sĩ trực, người nhà và bộ phận liên quan xử lý êm dịu đúng thẩm quyền, ghi nhận đầy đủ diễn biến khách quan và trao đổi nhóm cách nhận diện sớm tình huống tương tự.",
    },
  },
  {
    key: "qd4036-w4-health-promotion-tc",
    stage: 4,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["phong_kham", "thu_thuat", "ksk", "sinh_hieu"],
    targetTier: 2,
    scenario:
      "Sau khi kiểm tra định kỳ tại {position}, một người bệnh 46 tuổi có các chỉ số khá ổn định chủ động hỏi bạn cách theo dõi huyết áp, sắp xếp bữa ăn và tập thể dục đều đặn hơn để giữ sức khỏe lâu dài.",
    prompt: "Bạn sẽ tận dụng sự chủ động này để hỗ trợ người bệnh như thế nào?",
    sourceRef: `DD144 [TC] (Sẵn sàng nâng cao khả năng tự quản lý sức khỏe), DD055 [TC] (Sẵn sàng tăng cường tập luyện thể lực)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Khen người bệnh có ý thức tốt rồi khuyên cứ duy trì ăn uống lành mạnh, tập thể dục thường xuyên và tái khám đúng hẹn.",
      2: "Đưa nhanh một tờ thông tin sức khỏe chung của phòng khám và dặn người bệnh về nhà đọc thêm nếu có thời gian.",
      3: "Ghi nhận tinh thần chủ động của người bệnh, gợi ý 2–3 thói quen cụ thể dễ làm ngay trong tuần và dặn cách ghi lại chỉ số khi đo tại nhà.",
      4: "Cùng người bệnh chọn một mục tiêu nhỏ phù hợp nhịp sinh hoạt hằng ngày, hướng dẫn cách đo huyết áp chuẩn tại nhà và mời họ tóm tắt lại điểm chính trước khi ra về.",
      5: "Khơi dậy động lực tự quản lý sức khỏe bằng kế hoạch bước nhỏ khả thi, hướng dẫn dấu hiệu cần đi khám sớm và ghi chú ngắn để lần sau đồng nghiệp tiếp tục đồng hành khích lệ.",
    },
  },
  {
    key: "qd4036-w4-tiep-nhan-sieu-am-boundary",
    stage: 4,
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["tiep_nhan", "sieu_am", "ecg", "noi_soi_tmh"],
    targetTier: 2,
    scenario:
      "Sau khi hoàn tất lượt hỗ trợ tại {position}, người nhà bệnh nhân đưa kết quả vừa in và nài nỉ bạn kết luận giúp xem bệnh có nguy hiểm không và có cần đổi liều thuốc đang uống tại nhà không.",
    prompt: "Bạn sẽ trao đổi như thế nào để vừa giữ đúng ranh giới chuyên môn vừa giúp người nhà yên tâm?",
    sourceRef: `Nguyên tắc giữ đúng phạm vi hành nghề & DD142 [TC] (Sẵn sàng nâng cao kiến thức sức khỏe)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Nói ngắn gọn rằng mình không được phép đọc kết quả hay tư vấn thuốc, đề nghị người nhà cầm giấy quay lại chờ bác sĩ giải thích.",
      2: "Nhìn lướt qua dòng kết luận trên phiếu để trấn an sơ bộ rằng chưa thấy gì đáng lo lắm rồi khuyên vẫn nên hỏi lại bác sĩ cho chắc.",
      3: "Giải thích nhẹ nhàng rằng bác sĩ khám chính sẽ đối chiếu đầy đủ hồ sơ để kết luận chính xác và chỉnh thuốc an toàn, đồng thời chỉ rõ hướng quay lại phòng khám.",
      4: "Công nhận sự lo lắng của người nhà, giữ đúng ranh giới không tự kết luận thay bác sĩ, hướng dẫn cụ thể bước gặp lại bác sĩ và gợi ý ghi sẵn 1–2 câu hỏi chính cần hỏi.",
      5: "Giao tiếp thấu cảm giúp người nhà hiểu rõ vai trò phối hợp giữa các khâu vì an toàn dùng thuốc, kiểm tra nhanh tiến độ phòng khám qua điện thoại nội bộ và hỗ trợ họ gặp bác sĩ thuận lợi.",
    },
  },
  {
    key: "qd4036-w4-khnv-scope-governance",
    stage: 4,
    domainCode: "C3",
    defaultScope: "primary",
    onlyGroups: ["khnv"],
    targetTier: 4,
    scenario:
      "Trong quá trình triển khai thí điểm danh mục nhận định chăm sóc mới, một số nhân sự ở khu chuyên môn trao đổi với {position} rằng họ lo ngại các hạng mục có yêu cầu điều kiện chuyên môn đặc thù sẽ làm tăng trách nhiệm pháp lý hoặc cho phép tự làm thêm kỹ thuật mới.",
    prompt: "Bạn sẽ tham mưu và truyền thông giải tỏa vướng mắc này ra sao?",
    sourceRef: `Nguyên tắc 15 mã [ĐT] không mở rộng phạm vi hành nghề & minh bạch tình trạng áp dụng thí điểm${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Thông báo ngắn gọn rằng mọi người cứ thực hiện đúng theo danh mục đã ban hành, những mục nào chưa quen thì tạm thời không cần chọn.",
      2: "Giải thích miệng trong nhóm rằng đây chỉ là giai đoạn thí điểm nên phòng khám chưa áp dụng chế tài nếu có nhầm lẫn nhỏ.",
      3: "Làm rõ bằng văn bản ngắn rằng các hạng mục đặc thù chỉ nhằm nhắc cần đủ điều kiện chuyên môn và phối hợp bác sĩ, tuyệt đối không mở rộng phạm vi hành nghề.",
      4: "Tổ chức trao đổi ngắn với các nhóm để giải thích ranh giới thực hành an toàn của các hạng mục đặc thù, nêu rõ bản chất áp dụng thí điểm và kênh tiếp nhận vướng mắc.",
      5: "Tham mưu Ban Giám đốc ban hành hướng dẫn phạm vi thực hành rõ ràng theo từng vị trí, lồng ghép ca thực tế trong tập huấn và tổng hợp phản hồi định kỳ để cập nhật khi có hướng dẫn chính thức.",
    },
  },
  {
    key: "qd4036-w4-san-phu-tc-pregnancy",
    stage: 4,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["san_phu"],
    targetTier: 2,
    scenario:
      "Một thai phụ mang thai con so 28 tuần, thai kỳ hiện diễn tiến ổn định, chủ động hỏi bạn cách chuẩn bị kiến thức nuôi con bằng sữa mẹ, dinh dưỡng tam cá nguyệt cuối và những dấu hiệu cần đi khám ngay.",
    prompt: "Bạn sẽ đồng hành và hướng dẫn thai phụ trong tình huống này như thế nào?",
    sourceRef: `DD165 [TC] (Sẵn sàng nâng cao chăm sóc thai kỳ, sinh con và sau sinh), DD163 [TC] (Sẵn sàng cải thiện nuôi con bằng sữa mẹ)${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Khen thai phụ chuẩn bị sớm rồi hẹn đến khoảng tuần 36 hãy bắt đầu tìm hiểu kỹ hơn để đỡ quên kiến thức khi gần sinh.",
      2: "Chia sẻ nhanh một số kinh nghiệm chung về ăn uống và cho con bú rồi khuyên chị tìm đọc thêm tài liệu trên mạng khi rảnh.",
      3: "Ghi nhận sự chủ động của thai phụ, hướng dẫn cụ thể các dấu hiệu nguy hiểm cần đi khám ngay, cách đếm cử động thai và nguyên tắc chuẩn bị nuôi con bằng sữa mẹ.",
      4: "Sắp xếp nội dung tư vấn theo ưu tiên từng giai đoạn từ tuần 28 đến lúc sinh, kiểm tra xem chị đã nắm rõ dấu hiệu cảnh báo chưa và khuyến khích ghi sẵn câu hỏi cho bác sĩ.",
      5: "Đồng hành ấm áp giúp thai phụ tự tin lập kế hoạch chăm sóc tam cá nguyệt cuối và nuôi con bằng sữa mẹ, hướng dẫn rõ ranh giới dấu hiệu cần đến cơ sở y tế ngay và mời người thân cùng tham gia.",
    },
  },
  {
    key: "qd4036-w4-tong-quat-tc-boundary",
    stage: 4,
    domainCode: "C1",
    defaultScope: "primary",
    onlyGroups: ["dieu_duong_tong_quat"],
    targetTier: 2,
    scenario:
      "Một người thân mắc tăng huyết áp lâu năm hào hứng muốn cải thiện sức khỏe bằng cách tập đi bộ mỗi sáng và hỏi bạn liệu có thể tự giảm bớt một nửa liều thuốc huyết áp khi thấy người khỏe hơn không.",
    prompt: "Bạn sẽ tư vấn và giữ đúng ranh giới chuyên môn như thế nào?",
    sourceRef: `DD144 [TC] (Sẵn sàng nâng cao khả năng tự quản lý sức khỏe) & ranh giới không tự ý thay đổi y lệnh thuốc${QD4036_REF_SUFFIX}`,
    levels: {
      1: "Khuyên người thân cứ tập thể dục đều đặn, nếu thấy huyết áp buổi sáng đẹp thì có thể giảm nhẹ thuốc vài ngày rồi theo dõi thử.",
      2: "Trả lời dứt khoát rằng tuyệt đối không được tự ý giảm thuốc và nên hỏi trực tiếp bác sĩ điều trị trong lần khám tới.",
      3: "Khích lệ thói quen đi bộ buổi sáng rất tốt cho tim mạch, giải thích nhẹ nhàng vì sao không tự chỉnh liều thuốc và khuyên ghi nhật ký huyết áp mang đi hỏi bác sĩ.",
      4: "Ghi nhận động lực sống khỏe của người thân, hướng dẫn cách tập tăng dần vừa sức và đo huyết áp đúng cách tại nhà, đồng thời nhấn mạnh việc chỉnh thuốc cần do bác sĩ quyết định.",
      5: "Ủng hộ tinh thần chủ động chăm sóc bản thân, cùng người thân lập bảng theo dõi huyết áp và lịch vận động hai tuần để mang trao đổi cùng bác sĩ điều trị cho quyết định an toàn nhất.",
    },
  },
];

/**
 * [QWEN3] Xây dựng 2-3 ứng viên tình huống QĐ 4036/QĐ-BYT cho nhân sự trong 4 tuần chiến dịch,
 * ưu tiên đúng giai đoạn tuần hiện tại (stage 1..4), chống lặp `previousScenarios`.
 */
export function buildQd4036QuestionsForStaff(
  profile: StaffPositionMatrix,
  weekKey: string,
  previousScenarios: string[] = [],
  maxCount = QD4036_WEEKLY_QUOTA,
): CompetencyQuestion[] {
  const stage = getQd4036WeekStage(weekKey);
  if (!stage || maxCount <= 0) return [];

  const normalizeKey = (s: string) =>
    String(s || "")
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  const excludedSet = new Set(previousScenarios.map(normalizeKey).filter(Boolean));
  const adjacentName = profile.adjacentPositionNames[0] || "khu vực lân cận";
  const posLabel = profile.isExternal
    ? `${profile.primaryPositionName}${profile.externalUnit ? ` (${profile.externalUnit})` : ""}`
    : profile.primaryPositionName;

  const hydrate = (text: string) =>
    text
      .replaceAll("{position}", posLabel)
      .replaceAll("{adjacent}", adjacentName);

  const eligible = QD4036_2026_COMPETENCY_TEMPLATES.filter((tpl) => {
    if (tpl.onlyGroups && !tpl.onlyGroups.includes(profile.primaryGroup)) {
      return false;
    }
    if (tpl.excludeGroups && tpl.excludeGroups.includes(profile.primaryGroup)) {
      return false;
    }
    return true;
  }).sort((a, b) => {
    const aStageDist = a.stage === stage ? 0 : Math.abs(a.stage - stage);
    const bStageDist = b.stage === stage ? 0 : Math.abs(b.stage - stage);
    if (aStageDist !== bStageDist) return aStageDist - bStageDist;
    return a.key.localeCompare(b.key);
  });

  const picked: CompetencyQuestion[] = [];
  for (const tpl of eligible) {
    if (picked.length >= maxCount) break;
    const scenario = hydrate(tpl.scenario);
    const norm = normalizeKey(scenario);
    if (!norm || excludedSet.has(norm)) continue;
    excludedSet.add(norm);

    const rawOptions = ([1, 2, 3, 4, 5] as BennerLevel[]).map((lvl) => ({
      id: `${tpl.key}-opt-${lvl}`,
      text: hydrate(tpl.levels[lvl]),
      bennerLevel: lvl,
    }));

    picked.push({
      id: `qd4036-${weekKey}-${profile.staffId}-${picked.length + 1}`,
      index: picked.length,
      domainCode: tpl.domainCode,
      positionScope: tpl.defaultScope,
      positionName: profile.primaryPositionName,
      scenario,
      prompt: hydrate(tpl.prompt),
      sourceRef: tpl.sourceRef,
      targetTier: tpl.targetTier ?? 2,
      options: shuffleOptionsDeterministic(
        rawOptions,
        `${weekKey}:${profile.staffId}:${tpl.key}`,
      ),
    });
  }

  return picked;
}
