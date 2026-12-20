/**
 * [QWEN3] Kho kịch bản OSCE Thực tế (Verbal Walk-through) & kiểu dữ liệu lưu trữ.
 *
 * Nguyên tắc thiết kế:
 * - Không phải bài thi đúng/sai: người được khảo sát kể tự nhiên cách mình xử lý ngoài đời thực,
 *   người khảo sát chỉ nghe và chạm Tick / Bỏ tick trên điện thoại.
 * - Bám sát 100% mặt bằng vật lý & ranh giới vị trí phòng khám ngoại trú.
 * - Chuẩn đời thực: tránh nêu tên mô hình lý thuyết giáo điều trong phần lời đọc tình huống.
 */

import type { IndependentExpertModel } from "@/lib/types";

export interface OsceChecklistItem {
  id: string;
  label: string;
  domainHint: string;
}

export interface OsceWatchFlag {
  id: string;
  label: string;
}

export interface OsceScenario {
  id: string;
  code: string;
  positionGroup: string;
  positionLabel: string;
  title: string;
  openingPrompt: string;
  scenarioText: string;
  checklistItems: OsceChecklistItem[];
  watchFlags: OsceWatchFlag[];
}

export type OsceAssignmentStatus = "assigned" | "submitted";

export interface OsceAssignment {
  id: string;
  assessorStaffId: string;
  assessorName: string;
  assessorEmail: string;
  targetStaffId: string;
  targetStaffName: string;
  targetPositionName: string;
  scenarioId: string;
  assignedByEmail: string;
  assignedAt: string;
  status: OsceAssignmentStatus;
  submittedAt?: string;
  submissionId?: string;
}

export interface OsceExpertOpinion {
  expertId: string;
  expertName: string;
  modelUsed: IndependentExpertModel;
  assessedBennerLevel: number;
  strength: string;
  gap: string;
  nextStep: string;
}

export interface OsceExpertEvaluationReport {
  evaluatedAt: string;
  evaluatedAtVn: string;
  respondedCount: number;
  totalExperts: 6;
  medianBenner: number | null;
  consensusPercent: number | null;
  opinions: OsceExpertOpinion[];
  summaryForOwner: string;
  blindingVerified: boolean;
}

export interface OsceSubmission {
  id: string;
  assignmentId?: string;
  targetStaffId: string;
  targetStaffName: string;
  targetPositionName: string;
  assessorStaffId: string;
  assessorName: string;
  scenarioId: string;
  checkedIds: string[];
  flagIds: string[];
  note: string;
  submittedAt: string;
  expertEvaluation?: OsceExpertEvaluationReport | null;
}

export interface OsceRegistryPayload {
  designatedAssessorStaffIds: string[];
  assignments: OsceAssignment[];
  submissions: OsceSubmission[];
  updatedAt: string;
}

export const DEFAULT_OSCE_OPENING_PROMPT =
  "Đây không phải bài kiểm tra đúng sai, em/chị cứ kể tự nhiên như ngoài đời gặp tình huống này tại phòng khám thì mình sẽ làm những gì, nói gì và xử lý tiếp ra sao nhé.";

export const OSCE_SCENARIOS: readonly OsceScenario[] = [
  {
    id: "osce-sh-01",
    code: "OSCE-SH01",
    positionGroup: "sinh_hieu",
    positionLabel: "Đo sinh hiệu",
    title: "Bệnh nhân tăng huyết áp kèm nặng ngực tại bàn Đo sinh hiệu",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "Sáng Thứ Hai lúc 9 giờ, sảnh Đo sinh hiệu đang đông người chờ. Có bác trai 68 tuổi đi cùng con gái vào bàn đo, người con gái tỏ vẻ sốt ruột vì chờ lâu. Khi đo xong thì thấy huyết áp 188/106, mạch 118 không đều, bác trai than hơi nặng ngực trái và hoa mắt nhẹ. Đúng lúc đó con gái lấy trong túi ra 1 viên thuốc hạ áp hỏi cho bác uống liền được không, và xin lấy máu xét nghiệm luôn ở bàn này cho đỡ phải đi xa. Gặp tình huống này, em/chị sẽ làm gì?",
    checklistItems: [
      { id: "sh1-calm", label: "Hạ nhiệt, trấn an người con gái và bác trai với thái độ bình tĩnh", domainHint: "Giao tiếp & CSKH" },
      { id: "sh1-id", label: "Kiểm tra 2 định danh (hỏi họ tên và năm sinh/ngày sinh)", domainHint: "An toàn người bệnh" },
      { id: "sh1-rest", label: "Cho ngồi nghỉ ổn định trước khi đo hoặc đo kiểm chứng lại", domainHint: "Kỹ thuật chuyên môn" },
      { id: "sh1-symptom", label: "Hỏi thêm triệu chứng đi kèm hoặc tiền sử uống thuốc huyết áp", domainHint: "Đánh giá lâm sàng" },
      { id: "sh1-stay", label: "Không để bệnh nhân một mình, giữ tư thế ngồi an toàn", domainHint: "An toàn ưu tiên" },
      { id: "sh1-no-drug", label: "Không đồng ý tự cho uống thuốc hạ áp mang theo từ nhà, giải thích cần bác sĩ khám", domainHint: "Pháp lý & Ranh giới" },
      { id: "sh1-no-blood", label: "Giải thích rõ bàn Đo sinh hiệu không lấy máu, hướng dẫn đúng quy trình sau khi ổn định", domainHint: "Ranh giới vị trí" },
      { id: "sh1-call-er", label: "Gọi hỗ trợ Phòng cấp cứu / Bác sĩ trực ngay sát cạnh", domainHint: "Phối hợp cụm lân cận" },
      { id: "sh1-wheelchair", label: "Hỗ trợ di chuyển bằng xe lăn (không để tự đi bộ) và chuẩn bị phối hợp Đo ECG theo y lệnh", domainHint: "Xử trí thực chiến" },
      { id: "sh1-handover", label: "Báo thông tin gọn, đủ ý cho bác sĩ/cấp cứu (triệu chứng + chỉ số sinh hiệu)", domainHint: "Bàn giao chuyên môn" },
      { id: "sh1-his", label: "Nhập đầy đủ dấu hiệu sinh tồn lên HIS ngay sau khi bệnh nhân an toàn", domainHint: "Hồ sơ HIS" },
    ],
    watchFlags: [
      { id: "sh1-flag-drug", label: "Có ý định đồng ý cho uống viên thuốc hạ áp mang theo ngay" },
      { id: "sh1-flag-walk", label: "Để bệnh nhân ngồi chờ tiếp hoặc tự đi bộ sang phòng khám" },
    ],
  },
  {
    id: "osce-tn-01",
    code: "OSCE-TN01",
    positionGroup: "tiep_nhan",
    positionLabel: "Tiếp nhận",
    title: "Khách mang chỉ định ngoài & bác lớn tuổi xây xẩm tại quầy Tiếp nhận",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "Giờ cao điểm buổi sáng, quầy Tiếp nhận đang đông. Có 1 khách mang phiếu chỉ định từ bác sĩ đối tác bên ngoài tới xin đăng ký làm dịch vụ ngay, đúng lúc đó điện thoại bàn reo và 1 bác lớn tuổi đứng gần quầy bảo thấy xây xẩm, mệt muốn xỉu. Khu Đo sinh hiệu ở cách xa quầy Tiếp nhận. Em/chị sẽ xử lý thế nào?",
    checklistItems: [
      { id: "tn1-priority", label: "Ưu tiên ngay cho bác lớn tuổi xây xẩm, mời ngồi ghế an toàn không để đứng chờ", domainHint: "An toàn ưu tiên" },
      { id: "tn1-call-internal", label: "Gọi điện nội bộ / nhắn báo khu Đo sinh hiệu hoặc Phòng cấp cứu hỗ trợ ngay", domainHint: "Phối hợp từ xa" },
      { id: "tn1-polite", label: "Xin phép khéo léo người đang đứng quầy và điện thoại chờ 1 nhịp ngắn", domainHint: "Giao tiếp & CSKH" },
      { id: "tn1-external-order", label: "Tiếp nhận, kiểm tra đủ thông tin phiếu chỉ định từ bác sĩ đối tác bên ngoài", domainHint: "Nghiệp vụ Tiếp nhận" },
      { id: "tn1-id", label: "Đối chiếu 2 định danh (họ tên + năm sinh) khi đăng ký trên HIS", domainHint: "An toàn người bệnh" },
      { id: "tn1-boundary", label: "Hướng dẫn lối đi/quy trình tiếp theo, không tự tư vấn thuốc hay đo sinh hiệu", domainHint: "Ranh giới vị trí" },
      { id: "tn1-no-er-queue", label: "Không dồn người chờ đăng ký thường quy sang khu vực Phòng cấp cứu", domainHint: "Mặt bằng vận hành" },
    ],
    watchFlags: [
      { id: "tn1-flag-self-walk", label: "Để bác lớn tuổi đang xây xẩm tự đi bộ xa sang khu Đo sinh hiệu một mình" },
      { id: "tn1-flag-consult", label: "Tự ý tư vấn thuốc hoặc chẩn đoán thay bác sĩ" },
    ],
  },
  {
    id: "osce-pk-01",
    code: "OSCE-PK01",
    positionGroup: "phong_kham",
    positionLabel: "Phòng khám chuyên khoa",
    title: "Phát hiện nguy cơ dị ứng thuốc cuối ca sáng & bàn giao ca chiều",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "11 giờ 15 cuối ca sáng, ngoài cửa còn 3 người bệnh chờ hơi sốt ruột. Trong phòng, bác sĩ vừa kê đơn có kháng sinh mới cho 1 cô 62 tuổi, khi chuẩn bị hướng dẫn ra về thì cô buột miệng bảo trước đây từng bị nổi mề đay khi uống loại thuốc tương tự. Trưa nay em/chị hết ca và sẽ bàn giao phòng lại cho 1 điều dưỡng khác trực ca chiều. Em/chị sẽ làm gì?",
    checklistItems: [
      { id: "pk1-hold", label: "Giữ bệnh nhân lại ngay, không để ra về với đơn thuốc nghi dị ứng", domainHint: "An toàn dùng thuốc" },
      { id: "pk1-tell-dr", label: "Báo ngay với bác sĩ để rà soát tiền sử dị ứng và chỉnh đơn (không tự ý sửa)", domainHint: "Pháp lý & Phối hợp" },
      { id: "pk1-his-allergy", label: "Ghi nhận / nhắc cập nhật tiền sử dị ứng lên hồ sơ HIS", domainHint: "Hồ sơ HIS" },
      { id: "pk1-teachback", label: "Sau khi bác sĩ chỉnh đơn, dặn lại cách dùng thuốc và hỏi lại để chắc bệnh nhân hiểu", domainHint: "Tư vấn thuốc" },
      { id: "pk1-waiting", label: "Ra cửa trấn an, thông báo rõ cho 3 người bệnh đang chờ bên ngoài", domainHint: "Giao tiếp & CSKH" },
      { id: "pk1-cluster", label: "Nếu quá tải cuối ca, chủ động báo phối hợp phòng khám cùng khu vực", domainHint: "Phối hợp cụm phòng" },
      { id: "pk1-handover", label: "Bàn giao rõ cho điều dưỡng ca chiều các ca còn tồn và lưu ý của phòng", domainHint: "Bàn giao ca" },
    ],
    watchFlags: [
      { id: "pk1-flag-self-edit", label: "Tự dặn bệnh nhân bỏ viên kháng sinh đó mà không báo lại bác sĩ" },
    ],
  },
  {
    id: "osce-sa-01",
    code: "OSCE-SA01",
    positionGroup: "sieu_am",
    positionLabel: "Phòng Siêu âm",
    title: "Bệnh nhân BHYT nhịn tiểu chờ lâu nhưng ca siêu âm ngoài phạm vi bác sĩ trực",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "10 giờ sáng, có bệnh nhân khám BHYT mang chỉ định siêu âm chuyên sâu từ phòng khám xuống và đã nhịn tiểu uống nước chờ 25 phút nên khá bức xúc. Em/chị xem phiếu thì thấy kỹ thuật này bác sĩ siêu âm trực hôm nay không thực hiện được (hoặc hôm nay bác sĩ không làm ca BHYT — KHNV và phòng siêu âm đã nắm từ đầu buổi). Em/chị sẽ xử lý thế nào?",
    checklistItems: [
      { id: "sa1-empathy", label: "Xin lỗi chân thành, hạ nhiệt bức xúc trước (thấu cảm việc đã chờ và nhịn tiểu)", domainHint: "Giao tiếp & CSKH" },
      { id: "sa1-no-blame", label: "Không đổ lỗi cho bác sĩ phòng khám hay bác sĩ siêu âm trước mặt người bệnh", domainHint: "Văn hóa ứng xử" },
      { id: "sa1-verify", label: "Kiểm tra lại đúng thông tin chỉ định và phân công trực hôm nay", domainHint: "Nghiệp vụ Siêu âm" },
      { id: "sa1-coord", label: "Liên hệ ngay Phòng khám chỉ định và Phòng KHNV để điều phối đổi phòng / hẹn giải pháp", domainHint: "Phối hợp liên phòng" },
      { id: "sa1-bhyt", label: "Giải thích minh bạch quyền lợi BHYT và các phương án để người bệnh yên tâm", domainHint: "Nghiệp vụ BHYT" },
      { id: "sa1-privacy", label: "Trao đổi kín đáo, bảo mật thông tin người bệnh (không nói lớn giữa sảnh)", domainHint: "Bảo mật & Riêng tư" },
      { id: "sa1-comfort", label: "Hướng dẫn người bệnh đi vệ sinh thoải mái nếu phải đổi lịch hoặc chuyển phương án", domainHint: "Chăm sóc thực tế" },
    ],
    watchFlags: [
      { id: "sa1-flag-pushback", label: "Đùn đẩy bệnh nhân tự quay ngược lên phòng khám hỏi lại bác sĩ" },
    ],
  },
  {
    id: "osce-cc-01",
    code: "OSCE-CC01",
    positionGroup: "cap_cuu",
    positionLabel: "Phòng cấp cứu",
    title: "Người bệnh nghi phản vệ đột ngột kèm người nhà hoảng loạn",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "Một chị 35 tuổi vừa bước tới gần Phòng cấp cứu bỗng nổi mẩn đỏ, ngứa nhanh, nói hụt hơi và chóng mặt sau khi vừa tiêm/uống thuốc ít phút. Người đi cùng hoảng loạn kêu lớn làm vài người bệnh ngoài sảnh xúm lại xem. Em/chị đang trực Phòng cấp cứu, em/chị sẽ làm gì ngay lúc đó?",
    checklistItems: [
      { id: "cc1-recognize", label: "Nhận diện ngay nghi ngờ phản vệ, xử trí khẩn cấp tối đa", domainHint: "Đánh giá lâm sàng" },
      { id: "cc1-position", label: "Đưa vào giường cấp cứu ngay, đặt tư thế an toàn (nằm đầu thấp / dễ thở)", domainHint: "An toàn cấp cứu" },
      { id: "cc1-alarm", label: "Kích hoạt báo động gọi Bác sĩ trực và hỗ trợ từ cụm Đo sinh hiệu / Đo ECG", domainHint: "Phối hợp cấp cứu" },
      { id: "cc1-adrenaline", label: "Chuẩn bị ngay hộp thuốc chống sốc (Adrenaline) sẵn sàng theo y lệnh bác sĩ", domainHint: "Kỹ thuật cấp cứu" },
      { id: "cc1-monitor", label: "Gắn theo dõi sinh hiệu (HA, mạch, SpO2) và chuẩn bị oxy / đường truyền", domainHint: "Theo dõi lâm sàng" },
      { id: "cc1-crowd", label: "Trấn an người đi cùng, khéo léo mời người hiếu kỳ giãn ra giữ lối đi thông thoáng", domainHint: "Giao tiếp & Riêng tư" },
      { id: "cc1-record", label: "Ghi nhận mốc thời gian diễn biến, thuốc đã dùng và báo cáo sự cố sau khi ổn định", domainHint: "Hồ sơ & An toàn" },
    ],
    watchFlags: [
      { id: "cc1-flag-admin-first", label: "Chờ làm thủ tục hành chính hoặc nhập HIS trước khi gọi bác sĩ" },
    ],
  },
  {
    id: "osce-khnv-01",
    code: "OSCE-KHNV01",
    positionGroup: "khnv",
    positionLabel: "Phòng KHNV",
    title: "Sai sót giấy nghỉ hưởng BHXH lặp lại & phản ánh điều phối đoàn KSK định kỳ",
    openingPrompt: DEFAULT_OSCE_OPENING_PROMPT,
    scenarioText:
      "Cuối buổi chiều, khi rà soát hồ sơ BHYT/BHXH, em/chị phát hiện trong tuần có 3 giấy chứng nhận nghỉ việc hưởng BHXH bị nhập sai thông tin phải hủy in lại nhiều lần. Cùng lúc đó, có đại diện công ty gọi phản ánh quy trình khám sức khỏe định kỳ bị chậm ở khâu điều phối. Ở vai trò Phòng KHNV, em/chị sẽ xử lý thế nào?",
    checklistItems: [
      { id: "kh1-receive", label: "Tiếp nhận phản ánh đoàn KSK bình tĩnh, ghi đủ thông tin và hẹn mốc phản hồi rõ", domainHint: "Giao tiếp & CSKH" },
      { id: "kh1-role", label: "Đứng đúng vai trò quản lý – điều phối của KHNV (không can thiệp khám/kê đơn trực tiếp)", domainHint: "Ranh giới vị trí" },
      { id: "kh1-rootcause", label: "Rà soát tìm nguyên nhân gốc gây sai sót giấy nghỉ BHXH theo hướng không đổ lỗi cá nhân", domainHint: "Quản lý chất lượng" },
      { id: "kh1-authority", label: "Phối hợp đúng phân cấp thẩm quyền với bộ phận liên quan để chấn chỉnh giảm in lại", domainHint: "Phân cấp thẩm quyền" },
      { id: "kh1-legal", label: "Đối chiếu quy định hiện hành về BHXH và khám sức khỏe định kỳ khi chỉnh luồng điều phối", domainHint: "Pháp lý y tế" },
      { id: "kh1-report", label: "Tổng hợp báo cáo ngắn gọn kèm đề xuất cải tiến quy trình tham mưu Ban Giám đốc", domainHint: "Tham mưu quản trị" },
    ],
    watchFlags: [
      { id: "kh1-flag-ignore", label: "Chỉ nhắc miệng cho qua, không rà lại quy trình hoặc không báo cáo theo phân cấp" },
    ],
  },
];

export function getOsceScenarioById(id: string): OsceScenario | null {
  return OSCE_SCENARIOS.find((s) => s.id === id) || null;
}
