import type {
  BennerLevel,
  CareerTrackCode,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  ExternalSubscriber,
  Position,
  PublicCompetencyQuestion,
  RedTeamQuestionSeverity,
  StaffMember,
  StaffStrategicProfile,
  StrategicQuestionKind,
  SurveyCviSummary,
  TeamStrategicOverview,
  WeeklyAssignment,
} from "@/lib/types";
import { calculatePositionExperienceStats } from "@/lib/schedule";

/**
 * [QWEN3] Khung Năng Lực Điều Dưỡng Phòng Khám Ngoại Trú (6 miền x 5 bậc Benner)
 */
export interface CompetencyDomainMeta {
  code: CompetencyDomainCode;
  group: "communication" | "clinical";
  shortLabel: string;
  fullLabel: string;
  description: string;
}

export const COMPETENCY_DOMAIN_CODES: CompetencyDomainCode[] = [
  "C1",
  "C2",
  "C3",
  "P1",
  "P2",
  "P3",
];

export const COMPETENCY_DOMAINS: Record<CompetencyDomainCode, CompetencyDomainMeta> = {
  C1: {
    code: "C1",
    group: "communication",
    shortLabel: "Giao tiếp KH",
    fullLabel: "Giao tiếp với Khách hàng & Người bệnh",
    description:
      "Lắng nghe thấu cảm, giải thích quy trình rõ ràng, xoa dịu lo âu khi chờ đợi và giáo dục sức khỏe ngắn.",
  },
  C2: {
    code: "C2",
    group: "communication",
    shortLabel: "Đồng nghiệp",
    fullLabel: "Giao tiếp & Phối hợp Đồng nghiệp",
    description:
      "Bàn giao chính xác giữa các khâu, chủ động hỗ trợ chéo khi quá tải và góp ý xây dựng vì an toàn người bệnh.",
  },
  C3: {
    code: "C3",
    group: "communication",
    shortLabel: "Cấp trên/BS",
    fullLabel: "Giao tiếp với Cấp trên & Bác sĩ",
    description:
      "Báo cáo súc tích theo chuẩn SBAR, xác nhận an toàn y lệnh và đề xuất cải tiến quy trình phòng khám.",
  },
  P1: {
    code: "P1",
    group: "clinical",
    shortLabel: "Vị trí chính",
    fullLabel: "Chuyên môn Vị trí đang làm chính",
    description:
      "Thành thạo quy trình kỹ thuật tại vị trí thường trực, nhận diện Red Flags và tuân thủ hồ sơ/pháp lý BHYT.",
  },
  P2: {
    code: "P2",
    group: "clinical",
    shortLabel: "Vị trí lân cận",
    fullLabel: "Năng lực Các vị trí Lân cận",
    description:
      "Hiểu yêu cầu đầu vào – đầu ra khâu liền trước/sau để bàn giao mượt, giảm chờ đợi và sẵn sàng tiếp ứng.",
  },
  P3: {
    code: "P3",
    group: "clinical",
    shortLabel: "An toàn & Hỗ trợ",
    fullLabel: "Lĩnh vực Có liên quan & Hỗ trợ",
    description:
      "An toàn người bệnh, kiểm soát nhiễm khuẩn, khử khuẩn – tiệt khuẩn (QĐ 4079/QĐ-BYT), xử trí cấp cứu/phản vệ ban đầu (TT 51/2017) và hỗ trợ liên khu vực.",
  },
};

export interface BennerLevelMeta {
  level: BennerLevel;
  viName: string;
  enName: string;
  minHoursRef: number;
  description: string;
}

export const BENNER_LEVELS: Record<BennerLevel, BennerLevelMeta> = {
  1: {
    level: 1,
    viName: "Tập sự",
    enName: "Novice",
    minHoursRef: 0,
    description: "Dựa vào quy tắc từng bước, cần hướng dẫn trực tiếp khi ngoại cảnh thay đổi.",
  },
  2: {
    level: 2,
    viName: "Mới vào nghề",
    enName: "Advanced Beginner",
    minHoursRef: 40,
    description: "Xử lý được tình huống thường quy nhưng chưa phân biệt rõ thứ tự ưu tiên khi dồn việc.",
  },
  3: {
    level: 3,
    viName: "Thành thạo",
    enName: "Competent",
    minHoursRef: 120,
    description: "Chủ động lập kế hoạch ca trực, ưu tiên có ý thức và phối hợp nhịp nhàng liên vị trí.",
  },
  4: {
    level: 4,
    viName: "Tinh thông",
    enName: "Proficient",
    minHoursRef: 300,
    description: "Nhìn nhận toàn diện, phát hiện sớm bất thường/nguy cơ nghẽn luồng và linh hoạt điều chỉnh.",
  },
  5: {
    level: 5,
    viName: "Chuyên gia",
    enName: "Expert",
    minHoursRef: 600,
    description: "Tư duy hệ thống, điềm tĩnh trước ca phức tạp, phòng ngừa rủi ro cấp phòng khám và dẫn dắt đồng nghiệp.",
  },
};

export interface StaffPositionMatrix {
  staffId: string;
  staffName: string;
  primaryPositionId: string;
  primaryPositionName: string;
  primaryGroup: PositionGroupKey;
  primaryHours: number;
  anchorBennerLevel: BennerLevel;
  adjacentPositionIds: string[];
  adjacentPositionNames: string[];
  supportPositionNames: string[];
  accumulatedHours: Record<string, number>;
  totalHours: number;
  /** [QWEN3] Danh sách vị trí làm thực tế trong vài tuần gần đây (mặc định 4 tuần = 28 ngày) */
  recentPositionIds?: string[];
  recentPositionNames?: string[];
  recentPositionHours?: Record<string, number>;
  recentWindowWeeks?: number;
  hasMultiPositionShifts?: boolean;
  crossTrainingTargetPositionId?: string;
  crossTrainingTargetPositionName?: string;
  crossTrainingTargetGroup?: PositionGroupKey;
  currentBennerLevel?: number;
  crossTrainingBennerLevel?: number;
  /** [QWEN3] Tương thích ngược: danh sách gộp vị trí mục tiêu */
  orientationTargets?: Array<{
    positionId: string;
    positionName: string;
    group: PositionGroupKey;
    bennerLevel?: number;
  }>;
  orientationMode?: "explore" | "specialize";
  /** [QWEN3] Mảng 1 — Đánh giá đa vị trí: đánh giá tính thích ứng với các vị trí được chọn */
  adaptabilityTargets?: Array<{
    positionId: string;
    positionName: string;
    group: PositionGroupKey;
    bennerLevel?: number;
  }>;
  /** [QWEN3] Mảng 2 — Chuyên sâu: đánh giá khả năng bền vững lâu dài với các vị trí được chọn trong tương lai */
  sustainabilityTargets?: Array<{
    positionId: string;
    positionName: string;
    group: PositionGroupKey;
    bennerLevel?: number;
  }>;
  /** [QWEN3] Vị trí mới màu Tím do Tổ Thẩm định gợi ý tự động thêm (tối đa 2 vị trí/người) */
  autoSuggestedTargets?: Array<{
    positionId: string;
    positionName: string;
    group: PositionGroupKey;
    bennerLevel?: number;
  }>;
  /** [QWEN3] Khi true: 100% câu hỏi khảo sát tuần xoay quanh đúng các vị trí đã chọn (không sinh cho vị trí chính nếu không tích chọn) */
  selectedPositionsStrict?: boolean;
  /** [QWEN3] Kế hoạch phân bổ tỉ trọng câu hỏi động theo màu trạng thái (Xanh/Cam/Đỏ/Tím) */
  dynamicPositionPlan?: Array<{
    positionId: string;
    positionName: string;
    group: PositionGroupKey;
    questionCount: number;
    color: "green" | "orange" | "red" | "purple" | "neutral";
    isLongTermTarget: boolean;
    isAutoSuggested: boolean;
    focusDepth: "deep_sustainability" | "exploratory_verify" | "red_recheck" | "balanced";
    bennerLevel?: number;
  }>;
  /** [QWEN3] Bật định hướng mảng Chăm sóc khách hàng (CSKH trước & trong khám) */
  cskhFocus?: boolean;
  /** [QWEN3] Bật định hướng mảng BHYT (chuyên môn & phối hợp phòng ngừa/xử lý xuất toán) - mặc định bật cho điều dưỡng nội bộ */
  bhytFocus?: boolean;
  isExternal?: boolean;
  externalUnit?: string;
}

/**
 * [QWEN3] Tính mức năng lực hiện tại (thang Benner 1..5) của nhân sự dựa trên lịch sử Radar
 * gần nhất; nếu là tuần đầu tiên chưa có Radar thì dùng mốc anchor theo giờ tích lũy.
 */
export function computeCurrentBennerLevel(
  historySummaries: CompetencySummary[],
  anchorLevel: number,
): number {
  if (!historySummaries || historySummaries.length === 0) {
    return Math.max(1, Math.min(5, anchorLevel || 2));
  }
  const latest = [...historySummaries].sort((a, b) =>
    (b.completedAt || "").localeCompare(a.completedAt || ""),
  )[0];
  if (!latest?.radar) return Math.max(1, Math.min(5, anchorLevel || 2));
  const vals = COMPETENCY_DOMAIN_CODES.map((c) => Number(latest.radar[c] ?? 0)).filter((v) => v > 0);
  if (vals.length === 0) return Math.max(1, Math.min(5, anchorLevel || 2));
  const avg = vals.reduce((acc, v) => acc + v, 0) / vals.length;
  return Math.round(avg * 10) / 10;
}

export type PositionGroupKey =
  | "tiep_nhan"
  | "sinh_hieu"
  | "phong_kham"
  | "thu_thuat"
  | "sieu_am"
  | "ecg"
  | "noi_soi_tmh"
  | "cap_cuu"
  | "ksk"
  | "khnv"
  | "dieu_duong_tong_quat"
  | "san_phu"
  | "thanh_trung";

/**
 * [QWEN3] Các nhóm thành viên ngoài PK không dùng chung hệ thống HIS/BHYT nội bộ phòng khám.
 */
export function isExternalWithoutInternalBhyt(group: PositionGroupKey): boolean {
  return group === "dieu_duong_tong_quat" || group === "san_phu";
}

export function classifyPositionGroup(position?: Position | null): PositionGroupKey {
  const raw = `${position?.name ?? ""} ${position?.area ?? ""} ${position?.id ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (raw.includes("cap cuu") || raw.includes("emergency") || raw.includes("hoi suc")) {
    return "cap_cuu";
  }
  if (raw.includes("khnv") || raw.includes("ke hoach") || raw.includes("dieu phoi")) {
    return "khnv";
  }
  if (raw.includes("sieu am") || raw.includes("ultrasound")) {
    return "sieu_am";
  }
  if (raw.includes("ecg") || raw.includes("dien tim") || raw.includes("dien tam do")) {
    return "ecg";
  }
  if (raw.includes("noi soi") || raw.includes("tmh") || raw.includes("tai mui hong")) {
    return "noi_soi_tmh";
  }
  if (raw.includes("ksk") || raw.includes("suc khoe")) {
    return "ksk";
  }
  if (raw.includes("tiep nhan") || raw.includes("tiep don") || raw.includes("phan luong")) {
    return "tiep_nhan";
  }
  if (raw.includes("sinh hieu") || raw.includes("vitals") || raw.includes("triage")) {
    return "sinh_hieu";
  }
  if (
    raw.includes("thu thuat") ||
    raw.includes("tiem") ||
    raw.includes("truyen") ||
    raw.includes("can lam sang") ||
    raw.includes("lay mau")
  ) {
    return "thu_thuat";
  }
  // [QWEN3] Nhận diện Khu Thanh trùng / Đơn vị Tiệt khuẩn tập trung (TKTT / CSSD)
  if (
    raw.includes("thanh trung") ||
    raw.includes("tiet khuan") ||
    raw.includes("tktt") ||
    raw.includes("cssd")
  ) {
    return "thanh_trung";
  }
  return "phong_kham";
}

function inferClinicCluster(position?: Position | null): string {
  const raw = `${position?.name ?? ""} ${position?.area ?? ""} ${position?.id ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  if (raw.includes("di ung") || raw.includes("mien dich")) {
    return "cluster_doc_lap";
  }
  // [QWEN3] Cụm Khu Thanh trùng / Tiệt khuẩn tập trung
  if (
    raw.includes("thanh trung") ||
    raw.includes("tiet khuan") ||
    raw.includes("tktt") ||
    raw.includes("cssd")
  ) {
    return "cluster_thanh_trung";
  }
  if (
    raw.includes("da lieu") ||
    raw.includes("cham soc da") ||
    raw.includes("mat") ||
    raw.includes("yhct") ||
    raw.includes("y hoc co truyen") ||
    raw.includes("tmh") ||
    raw.includes("tai mui hong") ||
    raw.includes("tam ly") ||
    raw.includes("tam than")
  ) {
    return "cluster_chuyen_khoa_nhom2";
  }
  if (
    (/\bnoi\b/.test(raw) && !raw.includes("noi soi")) ||
    raw.includes("noi 1") ||
    raw.includes("noi 2") ||
    raw.includes("noi than kinh") ||
    raw.includes("ngoai") ||
    raw.includes("ctch") ||
    raw.includes("chan thuong") ||
    raw.includes("phu san") ||
    raw.includes("phu - san") ||
    raw.includes("san phu") ||
    raw.includes("san - phu") ||
    raw.includes("phu khoa") ||
    /\bnhi\b/.test(raw)
  ) {
    return "cluster_noi_ngoai_tret";
  }
  if (
    raw.includes("sinh hieu") ||
    raw.includes("cap cuu") ||
    raw.includes("ecg") ||
    raw.includes("dien tim") ||
    raw.includes("sieu am") ||
    raw.includes("tiep nhan")
  ) {
    return "cluster_sinh_hieu_cls";
  }
  return (position?.area || "").trim().toLowerCase();
}

const ADJACENT_GROUPS: Record<PositionGroupKey, PositionGroupKey[]> = {
  tiep_nhan: ["sinh_hieu", "ksk"],
  sinh_hieu: ["cap_cuu", "ecg", "tiep_nhan", "sieu_am"],
  phong_kham: ["thu_thuat", "noi_soi_tmh", "cap_cuu", "sinh_hieu"],
  thu_thuat: ["phong_kham", "cap_cuu", "sinh_hieu", "thanh_trung"],
  sieu_am: ["sinh_hieu", "ecg", "phong_kham"],
  ecg: ["sinh_hieu", "sieu_am", "cap_cuu"],
  noi_soi_tmh: ["phong_kham", "thu_thuat", "sinh_hieu", "thanh_trung"],
  cap_cuu: ["sinh_hieu", "thu_thuat", "ecg", "phong_kham"],
  ksk: ["tiep_nhan", "sinh_hieu", "phong_kham"],
  khnv: ["tiep_nhan", "sinh_hieu", "phong_kham"],
  dieu_duong_tong_quat: ["dieu_duong_tong_quat"],
  san_phu: ["san_phu"],
  thanh_trung: ["thu_thuat", "noi_soi_tmh", "phong_kham", "khnv"],
};

const SUPPORT_TOPICS_BY_GROUP: Record<PositionGroupKey, string[]> = {
  tiep_nhan: [
    "Nghe điện thoại & tư vấn lịch hẹn (khám lượt, KSK, Âm ngữ trị liệu)",
    "Tiếp nhận đăng ký xét nghiệm theo chỉ định bác sĩ ngoài",
    "Nhận diện sớm Red Flags ban đầu & điều phối luồng chờ sang Đo sinh hiệu",
  ],
  sinh_hieu: [
    "Lấy dấu hiệu sinh tồn chuẩn xác & phát hiện sớm dấu hiệu cảnh báo đỏ",
    "Điều hướng, hướng dẫn khách hàng khu vực khám lầu 1 & khu vực cận lâm sàng",
    "Báo cáo SBAR cho Bác sĩ & hỗ trợ phân luồng (KHÔNG thực hiện lấy máu)",
  ],
  phong_kham: ["Kiểm soát nhiễm khuẩn ngoại trú", "Đối soát y lệnh & thời gian BHYT (QĐ 130)", "Hỗ trợ Đo sinh hiệu khi ùn ứ"],
  thu_thuat: ["Phác đồ xử trí phản vệ TT 51/2017", "An toàn tiêm truyền & quản lý vật tư BHYT", "Phối hợp phòng lưu theo dõi"],
  sieu_am: [
    "Tiền chuẩn bị siêu âm (nhịn đói / nhịn tiểu căng bàng quang) & đối chiếu chỉ định",
    "Tôn trọng riêng tư, không tự ý đọc kết quả & nhập liệu đồng bộ chính xác với Bác sĩ",
    "Kiểm soát nhiễm khuẩn, khử khuẩn – tiệt khuẩn đầu dò đúng chuẩn (TT 16/2018 & QĐ 4079/QĐ-BYT) & tách giờ BHXH (QĐ 130)",
  ],
  ecg: [
    "Gắn chuẩn 12 chuyển đạo, giữ riêng tư vùng ngực & loại trừ nhiễu kỹ thuật",
    "Nhận diện sớm dấu hiệu cảnh báo đỏ (đau ngực, rối loạn nhịp nặng) báo Bác sĩ tức thì",
    "Tách bạch mốc thời gian thực hiện trên HIS đúng chuẩn BHXH (QĐ 130/QĐ-BYT)",
  ],
  noi_soi_tmh: [
    "Tuân thủ tuyệt đối quy trình khử khuẩn mức độ cao/tiệt khuẩn ống nội soi giữa từng ca (QĐ 4079/QĐ-BYT & TT 16/2018)",
    "Chuẩn bị tư thế, trấn an phản xạ buồn nôn/lo âu & theo dõi sau soi",
    "Tuân thủ quy định BHXH cho thủ thuật nội soi TMH (chỉ định, vật tư, mốc giờ QĐ 130)",
  ],
  cap_cuu: [
    "Sẵn sàng tinh thần bình tĩnh, phản ứng nhanh không hoảng loạn trước ca tối khẩn",
    "Kiểm soát 100% cơ số xe cấp cứu, thuốc cấp cứu (hạn dùng, niêm phong) & vật tư/oxy/monitor đầu ca",
    "Thuần thục và kích hoạt tức thì các phác đồ cấp cứu (Phản vệ TT 51/2017, CPR, hạ đường huyết, cơn tăng huyết áp cấp cứu)",
  ],
  ksk: ["Chuẩn hồ sơ KSK định kỳ theo TT 25/2026/TT-BYT", "Bảo mật thông tin y tế", "Hỗ trợ phân luồng khách đoàn KSK"],
  khnv: [
    "Kiểm soát & giám định hồ sơ BHYT ngoại trú (QĐ 130/QĐ-BYT)",
    "Tổ chức & triển khai quy trình Khám sức khỏe định kỳ (TT 25/2026/TT-BYT)",
    "Giám sát hoạt động chuyên môn & tuân thủ quy trình điều dưỡng",
    "Sắp lịch vận hành, cân bằng tải & điều phối thay thế ca trực điều dưỡng",
    "Giám sát toàn diện hoạt động điều dưỡng & tự đánh giá 23 tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM v2.0 (CV 3120/SYT-NVY), NĐ 96/2023, TT 16/2018, TT 20/2021, QĐ 4079/QĐ-BYT",
  ],
  dieu_duong_tong_quat: [
    "Quy trình điều dưỡng 5 bước, nhận định toàn diện & theo dõi diễn tiến người bệnh",
    "6 mục tiêu An toàn người bệnh (WHO), 5 đúng dùng thuốc & Kiểm soát nhiễm khuẩn (5 thời điểm vệ sinh tay)",
    "Xử trí cấp cứu cơ bản, phòng ngừa & xử trí phản vệ (TT 51/2017/TT-BYT), báo cáo sự cố y khoa (TT 43/2018/TT-BYT)",
    "Giao tiếp trị liệu (AIDET, Teach-Back), bàn giao SBAR & phối hợp đa chuyên khoa",
  ],
  san_phu: [
    "Quản lý thai kỳ ngoại trú chuẩn Bộ Y tế (QĐ 4128/QĐ-BYT): khai thác PARA, lịch khám thai, tiêm ngừa VAT, vi chất & sàng lọc trước sinh",
    "Phụ khám & thủ thuật Sản - Phụ khoa ngoại trú an toàn, tôn trọng riêng tư (Pap smear/HPV, soi cổ tử cung, KHHGĐ, NST/Monitoring sản khoa)",
    "Nhận diện sớm dấu hiệu nguy hiểm thai kỳ (tiền sản giật, dọa sẩy/dọa sinh non, giảm cử động thai) & xử trí cấp cứu sản phụ ban đầu, phản vệ (TT 51/2017)",
    "Kiểm soát nhiễm khuẩn, khử khuẩn – tiệt khuẩn dụng cụ sản phụ khoa (TT 16/2018 & QĐ 4079/QĐ-BYT), phân loại chất thải y tế (TT 20/2021) & giao tiếp thấu cảm với thai phụ/sản phụ (AIDET, Teach-Back)",
  ],
  // [QWEN3] Trọng tâm hỗ trợ Khu Thanh trùng (QĐ 4079/QĐ-BYT ngày 28/12/2026)
  thanh_trung: [
    "Phân loại dụng cụ theo Spaulding (thiết yếu, bán thiết yếu, không thiết yếu) & làm sạch – đóng gói luồng 1 chiều chống biofilm",
    "Giám sát cơ học – hóa học – sinh học/PCD khi hấp ướt & ngâm khử khuẩn mức độ cao (MEC), truy xuất đầy đủ mã mẻ",
    "Bảo quản kho vô khuẩn chuẩn (22–26°C, ẩm ≤60%, cách sàn/tường/trần) & kích hoạt thu hồi ngay khi mẻ lỗi hoặc gói ẩm",
    "An toàn phòng hộ cá nhân (PHCN), kiểm soát thông khí hóa chất & vệ sinh môi trường Đơn vị TKTT theo QĐ 4079/QĐ-BYT",
  ],
};

export const POSITION_GROUP_CORE_FOCUS: Partial<Record<PositionGroupKey, string[]>> = {
  tiep_nhan: [
    "Làm thủ tục hành chính, đăng ký khám lượt (BHYT/dịch vụ), đăng ký Khám sức khỏe (cá nhân/đoàn) chính xác thông tin định danh",
    "Nghe điện thoại tổng đài chuyên nghiệp, tiếp nhận thông tin và tư vấn lịch hẹn rõ ràng (khung giờ, chuẩn bị trước khám)",
    "Tư vấn và đặt lịch hẹn dịch vụ Âm ngữ trị liệu (khung giờ chuyên viên, tái hẹn định kỳ, lưu ý cho phụ huynh/người nhà)",
    "Tiếp nhận đăng ký xét nghiệm/chỉ định từ bác sĩ đối tác bên ngoài gửi tới (kiểm tra danh mục thực hiện được tại phòng khám, tư vấn nhịn ăn/lấy mẫu, quy trình thanh toán và hướng dẫn sang khu vực cận lâm sàng)",
    "Phối hợp chuyển luồng sạch thông tin sang bàn Đo sinh hiệu và các khu vực liên quan",
    "RÀNG BUỘC CẤM: Vị trí Tiếp nhận CHỈ làm thủ tục hành chính, đăng ký khám, trả lời điện thoại, nhận chỉ định từ bác sĩ đối tác gửi tới và tư vấn đặt lịch hẹn Âm ngữ trị liệu — KHÔNG tư vấn uống thuốc sau khám, KHÔNG đo sinh hiệu hay thực hiện thủ thuật lâm sàng",
  ],
  sinh_hieu: [
    "Thực hiện lấy dấu hiệu sinh tồn chuẩn xác (mạch, huyết áp, nhiệt độ, nhịp thở, cân nặng/chiều cao, SpO2 khi cần) và nhận diện sớm dấu hiệu cảnh báo đỏ",
    "Điều hướng, hướng dẫn khách hàng rõ ràng, mạch lạc lên khu vực khám lầu 1 và khu vực cận lâm sàng (ưu tiên thứ tự hợp lý cho người nhịn đói, người cao tuổi, thai phụ)",
    "RÀNG BUỘC BẮT BUỘC: Vị trí Đo sinh hiệu CHỈ lấy dấu hiệu sinh tồn và điều hướng, TUYỆT ĐỐI KHÔNG thực hiện lấy máu (mọi yêu cầu lấy máu đều hướng dẫn sang khu vực Cận lâm sàng)",
  ],
  phong_kham: [
    "Hỗ trợ khám chuyên khoa và thực hiện thủ thuật an toàn, kiểm soát nhiễm khuẩn phòng khám",
    "TUÂN THỦ NGHIÊM QUY ĐỊNH BHXH / BHYT KHI LÀM THỦ THUẬT: đúng danh mục kỹ thuật phê duyệt, khớp chẩn đoán ICD-10, không trùng khung giờ kỹ thuật (QĐ 130/QĐ-BYT), đúng người có chứng chỉ hành nghề thực hiện & ký xác nhận trung thực (không ký khống/ký thay), đối soát đúng vật tư tiêu hao được BHXH thanh toán",
    "Tư vấn ngắn gọn sau khám/thủ thuật (Teach-Back) và phối hợp nhịp nhàng với Đo sinh hiệu, Cận lâm sàng",
  ],
  thu_thuat: [
    "Thực hiện thủ thuật, tiêm truyền an toàn, vô khuẩn và sẵn sàng xử trí phản vệ theo Thông tư 51/2017/TT-BYT",
    "TUÂN THỦ NGHIÊM QUY ĐỊNH BHXH / BHYT KHI LÀM THỦ THUẬT: kiểm tra tính hợp lệ của y lệnh điện tử, tách bạch mốc thời gian bắt đầu – kết thúc đúng thực tế theo QĐ 130/QĐ-BYT (tránh trùng giờ xuất toán BHXH), ghi chép đầy đủ phiếu thủ thuật và đối soát chuẩn vật tư tiêu hao/thuốc thuộc phạm vi thanh toán BHXH",
    "Phối hợp chặt chẽ với các phòng khám chuyên khoa lầu 1 và khu vực theo dõi sau thủ thuật",
  ],
  sieu_am: [
    "Kiểm tra điều kiện tiền chuẩn bị siêu âm (nhịn đói cho siêu âm bụng, nhịn tiểu căng bàng quang cho tiểu khung/sản) và định danh 2 yếu tố chính xác",
    "Bảo vệ sự riêng tư kín đáo (kéo rèm, che phủ phần không khảo sát), tuyệt đối KHÔNG tự ý đọc/phỏng đoán kết quả siêu âm",
    "Nhập liệu mô tả đồng bộ chính xác với Bác sĩ siêu âm (đúng kích thước, trái/phải, không nhầm ảnh/phiếu), vệ sinh đầu dò đúng chuẩn KSNK và đúng mốc giờ BHXH",
    "Xử lý tình huống đặc thù Phòng Siêu âm: máy siêu âm hư/treo đột xuất phải ngưng kỹ thuật hoặc chuyển phòng siêu âm khác; rà sớm phiếu chỉ định siêu âm vượt phạm vi năng lực bác sĩ siêu âm trực hôm đó (đã được KHNV thông báo trước); rà đối tượng khi bác sĩ siêu âm hôm đó không thực hiện các ca BHYT để điều hướng kịp thời tránh xuất toán",
  ],
  ecg: [
    "Thực hiện đo điện tim (ECG) 12 chuyển đạo đúng vị trí giải phẫu, loại trừ nhiễu sóng (tháo vật kim loại, tư thế nằm thư giãn) và tôn trọng sự riêng tư vùng ngực",
    "Nhận diện sớm dấu hiệu lâm sàng nguy kịch đi kèm (đau thắt ngực, khó thở, nhịp tim quá nhanh/chậm) để báo Bác sĩ đọc ngay ưu tiên",
    "Ghi nhận chính xác mốc giờ thực hiện trên HIS theo QĐ 130/QĐ-BYT, không để trùng giờ với kỹ thuật khác",
  ],
  noi_soi_tmh: [
    "Tuân thủ nghiêm ngặt quy trình Kiểm soát Nhiễm khuẩn: khử khuẩn mức độ cao/tiệt khuẩn ống nội soi TMH đúng thời gian ngâm và quy chuẩn giữa từng bệnh nhân",
    "Chuẩn bị tâm lý, tư thế ngồi vững và hỗ trợ bệnh nhân trong/sau nội soi (tránh phản xạ buồn nôn, theo dõi chảy máu/choáng nhẹ)",
    "Tuân thủ đầy đủ quy định BHXH cho thủ thuật nội soi TMH (đúng chỉ định, khớp chẩn đoán, vật tư tiêu hao hợp lệ và đúng mốc giờ thực hiện QĐ 130/QĐ-BYT)",
  ],
  cap_cuu: [
    "Sẵn sàng cao độ về tinh thần: bình tĩnh, quyết đoán, làm chủ cảm xúc và phối hợp nhóm nhịp nhàng khi có ca cấp cứu đột ngột tại phòng khám",
    "Sẵn sàng 100% về vật tư y tế & trang thiết bị: kiểm tra đầu ca bình oxy/áp suất, máy monitor/ECG, máy hút đàm, bóng Ambu, đường truyền tĩnh mạch, băng ca và nguồn điện dự phòng",
    "Sẵn sàng 100% về cơ số thuốc cấp cứu & hộp chống sốc: rà soát đủ số lượng, đúng quy định bảo quản, cảnh báo sớm thuốc cận hạn và bổ sung ngay sau mỗi ca sử dụng",
    "Nắm vững và kích hoạt chuẩn xác các phác đồ cấp cứu ngoại trú: Phản vệ (TT 51/2017/TT-BYT), Ngưng tuần hoàn hô hấp (CPR), Hạ đường huyết nặng, Cơn tăng huyết áp/Đau thắt ngực cấp, Chuyển viện an toàn & ghi chép mốc thời gian chuẩn pháp lý",
  ],
  khnv: [
    "Nắm vững vai trò, quy tắc, phân cấp thẩm quyền và trách nhiệm của Phòng KHNV trong quản lý chuyên môn & vận hành toàn phòng khám (không duyệt vượt cấp, không để triển khai kỹ thuật/quy trình trái danh mục SYT phê duyệt & đăng ký BHXH)",
    "Quản lý, rà soát và phòng ngừa xuất toán hồ sơ BHYT ngoại trú (trùng khung giờ kỹ thuật, chữ ký, vật tư tiêu hao theo QĐ 130/QĐ-BYT)",
    "Cải tiến quy trình lập giấy chứng nhận nghỉ việc hưởng BHXH (giảm sai sót hành chính/mã bệnh dẫn tới phải nhập và in lại gây lãng phí và kéo dài thời gian chờ của người bệnh)",
    "Tổ chức, điều phối và triển khai quy trình Khám sức khỏe định kỳ (đoàn doanh nghiệp, cá nhân, áp dụng mới theo TT 25/2026/TT-BYT thay cho TT 32)",
    "Giám sát hoạt động chuyên môn của điều dưỡng tại các vị trí, rà soát chứng chỉ hành nghề/đăng ký nhân lực BHXH và giải quyết phản ánh/khiếu nại",
    "Sắp lịch vận hành cho điều dưỡng (phân bổ theo giờ tích lũy, xoay vòng đào tạo chéo, xử lý phép đột xuất & cân bằng tải các ca) và báo cáo tham mưu Ban Giám đốc",
    "RÀNG BUỘC CẤM TUYỆT ĐỐI: Phòng KHNV KHÔNG can thiệp lâm sàng trực tiếp với người bệnh hằng ngày — TUYỆT ĐỐI KHÔNG tạo tình huống KHNV tư vấn thuốc/kê đơn, đo sinh hiệu, làm thủ thuật/tiêm truyền, tiếp nhận bệnh nhân chờ khám, vãn khách hay 'khu vực chờ quanh KHNV'",
  ],
  dieu_duong_tong_quat: [
    "ĐỐI TƯỢNG & MỤC ĐÍCH ĐẶC THÙ: Người có bằng cấp điều dưỡng nhưng hiện KHÔNG làm chuyên môn điều dưỡng trong phòng khám — khảo sát nhằm khơi lại tình yêu nghề điều dưỡng, kết nối giá trị nhân văn chăm sóc người bệnh và đánh thức/nuôi dưỡng khả năng quay lại đúng lĩnh vực đã được đào tạo trong tương lai",
    "Vận dụng nền tảng Quy trình điều dưỡng, nhận diện dấu hiệu sức khỏe bất thường & phản xạ sơ cứu ban đầu gần gũi trong đời sống/môi trường làm việc",
    "Giữ vững giá trị An toàn người bệnh (định danh, 5 đúng dùng thuốc, vệ sinh tay, phòng ngừa té ngã) với tông giọng ấm áp, khích lệ, không tạo áp lực kiểm tra khắc nghiệt",
    "Giao tiếp trị liệu thấu cảm (AIDET, Teach-Back), kết nối cộng đồng đồng nghiệp điều dưỡng, vượt qua tâm lý e ngại quên tay nghề và cập nhật kiến thức CME mở rộng cánh cửa quay lại chuyên môn",
  ],
  san_phu: [
    "ĐỐI TƯỢNG & MÔI TRƯỜNG THỰC CHIẾN: Nữ hộ sinh / Điều dưỡng có trải nghiệm hằng ngày trong môi trường Sản - Phụ khoa ngoại trú — toàn bộ câu hỏi chuyên môn xoay quanh thực hành ngoại trú Sản - Phụ khoa, KHÔNG hỏi quy trình HIS/BHYT nội bộ phòng khám",
    "Quản lý thai kỳ ngoại trú (QĐ 4128/QĐ-BYT): khai thác PARA/LMP, nhận diện dấu hiệu nguy hiểm thai kỳ (tiền sản giật, ra huyết âm đạo, giảm cử động thai), hướng dẫn OGTT 75g, lấy nước tiểu giữa dòng, tiêm ngừa VAT và chăm sóc hậu sản – nuôi con bằng sữa mẹ",
    "Phụ khám & thủ thuật Phụ khoa ngoại trú: bảo vệ sự kín đáo/riêng tư, chuẩn bị và hỗ trợ lấy mẫu Pap smear/HPV, soi cổ tử cung, đặt/tháo dụng cụ tử cung (IUD), đo Monitoring sản khoa (NST) và theo dõi sau thủ thuật",
    "An toàn người bệnh, KSNK & cấp cứu ban đầu: tiệt khuẩn mỏ vịt/dụng cụ phụ khoa (TT 16/2018), phân loại chất thải lây nhiễm/sắc nhọn (TT 20/2021), định danh mẫu bệnh phẩm (IPSG 1), xử trí phản vệ (TT 51/2017) và báo cáo sự cố y khoa không đổ lỗi (TT 43/2018)",
  ],
  // [QWEN3] Trọng tâm chuyên môn Khu Thanh trùng / Đơn vị TKTT (QĐ 4079/QĐ-BYT ngày 28/12/2026)
  thanh_trung: [
    "Tuân thủ nguyên tắc luồng 1 chiều tại Khu Thanh trùng / TKTT (Khu nhận & làm sạch bẩn -> Khu đóng gói sạch -> Khu tiệt khuẩn -> Kho bảo quản vô khuẩn), tuyệt đối không đi ngược chiều giữa dụng cụ bẩn và vô khuẩn",
    "Áp dụng đúng phân loại Spaulding theo QĐ 4079/QĐ-BYT: dụng cụ thiết yếu tiệt khuẩn bằng hấp ướt (autoclave); dụng cụ bán thiết yếu không chịu nhiệt (ống nội soi TMH, đầu dò tiếp xúc niêm mạc) ngâm khử khuẩn mức độ cao (KKMĐC) kiểm tra nồng độ hiệu lực tối thiểu (MEC) & đủ thời gian tiếp xúc",
    "Làm sạch ban đầu kỹ lưỡng bằng dung dịch enzym/bàn chải mềm chống hình thành biofilm, làm khô và kiểm tra tính toàn vẹn/độ bén của dụng cụ trước khi đóng gói, ghi rõ hạn dùng và mã mẻ",
    "Xếp lò hấp thông thoáng, thực hiện giám sát 3 tầng (cơ học qua biểu đồ nhiệt–áp suất–thời gian, hóa học chỉ thị bên ngoài/trong gói & Bowie-Dick/PCD, sinh học theo lịch) và quy trình thu hồi/xử lý lại khẩn cấp khi mẻ hấp lỗi hoặc phát hiện gói ẩm/rách",
    "Phối hợp chặt chẽ với các Phòng Thủ thuật, RHM, Nội soi TMH, Siêu âm và KHNV trong bàn giao giao–nhận dụng cụ, xử lý phản hồi chất lượng và tuân thủ phòng hộ cá nhân (PHCN) khi tiếp xúc máu dịch, hóa chất khử khuẩn",
    "RÀNG BUỘC THỰC TẾ NGOẠI TRÚ: Nhân sự Khu Thanh trùng chuyên trách tái xử lý dụng cụ, thiết bị y tế và quản lý kho vô khuẩn — KHÔNG trực tiếp khám bệnh, tư vấn thuốc hay đo sinh hiệu cho người bệnh",
  ],
};

export function inferAnchorBennerFromHours(hours: number): BennerLevel {
  if (hours >= 600) return 5;
  if (hours >= 300) return 4;
  if (hours >= 120) return 3;
  if (hours >= 40) return 2;
  return 1;
}

const DEFAULT_RECENT_SURVEY_WINDOW_WEEKS = 4;

function shiftIsoDateDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate.slice(0, 10);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function resolveRecentScheduleWindow(
  memberId: string,
  weeklySchedule: WeeklyAssignment[],
  referenceDate?: string | Date,
  windowWeeks = DEFAULT_RECENT_SURVEY_WINDOW_WEEKS,
): WeeklyAssignment[] {
  let anchorIso = "";
  let upperIso = "";

  if (referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())) {
    anchorIso = referenceDate.toISOString().slice(0, 10);
    upperIso = shiftIsoDateDays(anchorIso, 6);
  } else if (typeof referenceDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(referenceDate.trim())) {
    anchorIso = referenceDate.trim().slice(0, 10);
    upperIso = shiftIsoDateDays(anchorIso, 6);
  } else {
    let latestMemberDate = "";
    let latestAnyDate = "";
    for (const w of weeklySchedule) {
      if (!w.date || !/^\d{4}-\d{2}-\d{2}/.test(w.date)) continue;
      const d = w.date.slice(0, 10);
      if (d > latestAnyDate) latestAnyDate = d;
      if (w.staffId === memberId && d > latestMemberDate) latestMemberDate = d;
    }
    anchorIso = latestMemberDate || latestAnyDate || new Date().toISOString().slice(0, 10);
    upperIso = anchorIso;
  }

  const lowerIso = shiftIsoDateDays(anchorIso, -(windowWeeks * 7));
  return weeklySchedule.filter((w) => {
    if (!w.date) return false;
    const d = w.date.slice(0, 10);
    return d >= lowerIso && d <= upperIso;
  });
}

/**
 * Xác định ma trận vị trí (Chính - Lân cận - Hỗ trợ) và giờ tích lũy từ dữ liệu NurseFlow.
 * [QWEN3] Ưu tiên chọn vị trí chính và vị trí lân cận bám sát lịch làm việc thực tế trong 4 tuần gần đây
 * (tránh bám vị trí cũ nhiều tháng trước khi nhân sự vừa luân chuyển), vẫn giữ tổng giờ tích lũy lịch sử.
 */
export function resolveStaffPositionMatrix(
  member: StaffMember,
  positions: Position[],
  weeklySchedule: WeeklyAssignment[],
  referenceDate?: string | Date,
): StaffPositionMatrix {
  const statsList = calculatePositionExperienceStats(weeklySchedule, [member], positions);
  const stat = statsList[0];
  const recentAssignments = resolveRecentScheduleWindow(
    member.id,
    weeklySchedule,
    referenceDate,
    DEFAULT_RECENT_SURVEY_WINDOW_WEEKS,
  );
  const recentStat = calculatePositionExperienceStats(recentAssignments, [member], positions)[0];
  const posMap = new Map(positions.map((p) => [p.id, p]));

  const accumulatedHours: Record<string, number> = {};
  if (stat) {
    for (const [posId, exp] of Object.entries(stat.positions)) {
      accumulatedHours[posId] = Math.round(exp.hours * 10) / 10;
    }
  }

  const recentPositionHours: Record<string, number> = {};
  const recentSorted: Array<{ id: string; name: string; hours: number }> = [];
  if (recentStat) {
    for (const [posId, exp] of Object.entries(recentStat.positions)) {
      const rounded = Math.round(exp.hours * 10) / 10;
      if (rounded <= 0) continue;
      recentPositionHours[posId] = rounded;
      const posObj = posMap.get(posId);
      recentSorted.push({
        id: posId,
        name: posObj?.name || posId,
        hours: rounded,
      });
    }
  }
  recentSorted.sort((a, b) => b.hours - a.hours);

  let primaryPositionId =
    recentStat?.topPosition?.id ||
    stat?.topPosition?.id ||
    member.positionIds[0] ||
    positions[0]?.id ||
    "general";
  let primaryPos: Position | null = posMap.get(primaryPositionId) || positions[0] || null;
  if (!primaryPos && member.positionIds.length > 0) {
    primaryPos = posMap.get(member.positionIds[0]) || null;
    if (primaryPos) primaryPositionId = primaryPos.id;
  }

  const primaryPositionName = primaryPos?.name || "Phòng khám ngoại trú";
  const primaryGroup = classifyPositionGroup(primaryPos);
  const primaryHours = accumulatedHours[primaryPositionId] ?? 0;

  const primaryArea = (primaryPos?.area || "").trim().toLowerCase();
  const primaryCluster = inferClinicCluster(primaryPos);
  const targetAdjacentList = ADJACENT_GROUPS[primaryGroup];
  const targetAdjacentGroups = new Set(targetAdjacentList);
  const adjacentCandidates = positions
    .filter((p) => {
      if (p.id === primaryPositionId) return false;
      const grp = classifyPositionGroup(p);
      const pCluster = inferClinicCluster(p);
      // Đo sinh hiệu chỉ ghép với Phòng cấp cứu, Đo ECG, Tiếp nhận, Siêu âm (không ghép phòng khám chuyên khoa như Dị ứng - Miễn dịch)
      if (primaryGroup === "sinh_hieu" && !targetAdjacentGroups.has(grp)) {
        return false;
      }
      // Tiếp nhận / KSK không tự động kéo Phòng cấp cứu hay KHNV vào làm khu vực chuyển luồng thường quy
      if ((primaryGroup === "tiep_nhan" || primaryGroup === "ksk") && (grp === "cap_cuu" || grp === "khnv")) {
        return false;
      }
      // Phòng hoạt động độc lập (Dị ứng - Miễn dịch) không tự động kéo vào làm phòng kế bên cho cụm khác
      if (pCluster === "cluster_doc_lap" && primaryCluster !== "cluster_doc_lap") {
        return false;
      }
      return (
        (recentPositionHours[p.id] ?? 0) > 0 ||
        (primaryCluster && pCluster === primaryCluster) ||
        member.positionIds.includes(p.id) ||
        targetAdjacentGroups.has(grp) ||
        (primaryArea && (p.area || "").trim().toLowerCase() === primaryArea)
      );
    })
    .sort((a, b) => {
      // Ưu tiên hàng đầu các vị trí thực tế làm trong 4 tuần gần đây (nhiều giờ hơn xếp trước)
      const aRecent = recentPositionHours[a.id] ?? 0;
      const bRecent = recentPositionHours[b.id] ?? 0;
      if ((aRecent > 0) !== (bRecent > 0)) return aRecent > 0 ? -1 : 1;
      if (aRecent !== bRecent) return bRecent - aRecent;

      if (primaryGroup === "sinh_hieu") {
        const aRank = targetAdjacentList.indexOf(classifyPositionGroup(a));
        const bRank = targetAdjacentList.indexOf(classifyPositionGroup(b));
        if (aRank !== bRank) return (aRank === -1 ? 99 : aRank) - (bRank === -1 ? 99 : bRank);
      }
      const aSameCluster = primaryCluster && inferClinicCluster(a) === primaryCluster ? 0 : 1;
      const bSameCluster = primaryCluster && inferClinicCluster(b) === primaryCluster ? 0 : 1;
      if (aSameCluster !== bSameCluster) return aSameCluster - bSameCluster;
      const aSameArea = primaryArea && (a.area || "").trim().toLowerCase() === primaryArea ? 0 : 1;
      const bSameArea = primaryArea && (b.area || "").trim().toLowerCase() === primaryArea ? 0 : 1;
      if (aSameArea !== bSameArea) return aSameArea - bSameArea;
      const aAssigned = member.positionIds.includes(a.id) ? 0 : 1;
      const bAssigned = member.positionIds.includes(b.id) ? 0 : 1;
      return aAssigned - bAssigned;
    });

  const adjacentSelected = adjacentCandidates.slice(0, 3);

  // Phát hiện điều dưỡng có từng kiêm >= 2 vị trí trong cùng 1 buổi (date + shift) hay không
  const positionsPerShift = new Map<string, Set<string>>();
  for (const w of recentAssignments.length > 0 ? recentAssignments : weeklySchedule) {
    if (w.staffId !== member.id) continue;
    const key = `${w.date}|${w.shift}`;
    if (!positionsPerShift.has(key)) positionsPerShift.set(key, new Set());
    positionsPerShift.get(key)!.add(w.positionId);
  }
  const hasMultiPositionShifts = Array.from(positionsPerShift.values()).some(
    (set) => set.size >= 2,
  );

  return {
    staffId: member.id,
    staffName: member.name,
    primaryPositionId,
    primaryPositionName,
    primaryGroup,
    primaryHours,
    anchorBennerLevel: inferAnchorBennerFromHours(primaryHours),
    adjacentPositionIds: adjacentSelected.map((p) => p.id),
    adjacentPositionNames:
      adjacentSelected.length > 0
        ? adjacentSelected.map((p) => p.name)
        : ["Đo sinh hiệu", "Phòng khám chuyên khoa"],
    supportPositionNames: SUPPORT_TOPICS_BY_GROUP[primaryGroup],
    accumulatedHours,
    totalHours: stat?.totalHours ?? 0,
    recentPositionIds: recentSorted.map((r) => r.id),
    recentPositionNames: recentSorted.map((r) => r.name),
    recentPositionHours,
    recentWindowWeeks: DEFAULT_RECENT_SURVEY_WINDOW_WEEKS,
    hasMultiPositionShifts,
    isExternal: false,
  };
}

function isExternalRhmNurse(subscriber: ExternalSubscriber): boolean {
  const unitNorm = (subscriber.unit || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  if (
    unitNorm.includes("rhm") ||
    unitNorm.includes("rang ham mat") ||
    unitNorm.includes("nha khoa") ||
    unitNorm.includes("ktc")
  ) {
    return true;
  }
  const nameNorm = (subscriber.name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return /\b(han|hien|yen)\b/.test(nameNorm);
}

function isExternalMidwifeObGyn(subscriber: ExternalSubscriber): boolean {
  const combinedNorm = `${subscriber.id || ""} ${subscriber.name || ""} ${subscriber.unit || ""} ${subscriber.title || ""} ${subscriber.notes || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return (
    combinedNorm.includes("kieu trang") ||
    combinedNorm.includes("nu ho sinh") ||
    combinedNorm.includes("nhs.") ||
    combinedNorm.includes("san phu") ||
    combinedNorm.includes("san - phu") ||
    combinedNorm.includes("phu san")
  );
}

function isExternalGeneralManagementNurse(subscriber: ExternalSubscriber): boolean {
  const combinedNorm = `${subscriber.id || ""} ${subscriber.name || ""} ${subscriber.unit || ""} ${subscriber.title || ""} ${subscriber.notes || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return (
    combinedNorm.includes("quan ly") ||
    combinedNorm.includes("dieu duong truong") ||
    combinedNorm.includes("kieu xuan")
  );
}

/**
 * [QWEN3] Xây dựng hồ sơ năng lực cho Điều dưỡng ngoài biên chế lịch phân phòng (ExternalSubscriber):
 * - Nhóm Phòng khám Răng Hàm Mặt (Hân, Hiền, Yến / đơn vị RHM): đang làm chuyên môn RHM, chịu trách nhiệm
 *   chuyên môn với phòng khám và dùng chung hệ thống vận hành (HIS, BHYT/BHXH, KSNK, SYT v2.0) -> nhóm `thu_thuat`.
 * - Nhóm Nữ hộ sinh / Điều dưỡng Sản - Phụ khoa Ngoại trú (Nguyễn Thị Kiều Trang hoặc ghi chú Nữ hộ sinh/Sản - Phụ):
 *   có trải nghiệm thực tế hằng ngày trong môi trường Sản - Phụ khoa -> nhóm `san_phu` (tắt HIS/BHYT nội bộ PK).
 * - Nhóm Điều dưỡng Tổng quát (Ngoài PK): có bằng điều dưỡng nhưng hiện không làm chuyên môn điều dưỡng ->
 *   nhóm `dieu_duong_tong_quat` (tìm lại tình yêu nghề & khả năng quay lại đúng lĩnh vực trong tương lai).
 */
export function resolveExternalNurseProfile(
  subscriber: ExternalSubscriber,
): StaffPositionMatrix {
  if (isExternalRhmNurse(subscriber)) {
    return {
      staffId: subscriber.id,
      staffName: subscriber.name,
      primaryPositionId: "ext-rhm-clinic",
      primaryPositionName: "Phòng khám Răng Hàm Mặt (RHM)",
      primaryGroup: "thu_thuat",
      primaryHours: 0,
      anchorBennerLevel: 3,
      adjacentPositionIds: [],
      adjacentPositionNames: [
        "Phòng khám Tai Mũi Họng",
        "Khu Thanh trùng",
        "Phòng cấp cứu (P1.7)",
      ],
      supportPositionNames: SUPPORT_TOPICS_BY_GROUP.thu_thuat,
      accumulatedHours: {},
      totalHours: 0,
      hasMultiPositionShifts: false,
      isExternal: true,
      externalUnit: subscriber.unit || "Phòng khám RHM",
    };
  }

  if (isExternalMidwifeObGyn(subscriber)) {
    return {
      staffId: subscriber.id,
      staffName: subscriber.name,
      primaryPositionId: "ext-san-phu-ngoai-tru",
      primaryPositionName: "Điều dưỡng Sản - Phụ khoa / Nữ hộ sinh (Ngoại trú)",
      primaryGroup: "san_phu",
      primaryHours: 0,
      anchorBennerLevel: 3,
      adjacentPositionIds: [],
      adjacentPositionNames: [
        "Quản lý thai kỳ & Sàng lọc trước sinh",
        "Phụ khám Phụ khoa & Thủ thuật ngoại trú",
        "An toàn người bệnh & Cấp cứu Sản - Phụ ban đầu",
      ],
      supportPositionNames: SUPPORT_TOPICS_BY_GROUP.san_phu,
      accumulatedHours: {},
      totalHours: 0,
      hasMultiPositionShifts: false,
      isExternal: true,
      externalUnit: subscriber.unit || "Ngoài PK",
    };
  }

  if (isExternalGeneralManagementNurse(subscriber)) {
    return {
      staffId: subscriber.id,
      staffName: subscriber.name,
      primaryPositionId: "ext-general-nursing-mgmt",
      primaryPositionName: "Điều dưỡng Đa khoa có kinh nghiệm Quản lý (Ngoài PK)",
      primaryGroup: "dieu_duong_tong_quat",
      primaryHours: 0,
      anchorBennerLevel: 4,
      adjacentPositionIds: [],
      adjacentPositionNames: [
        "Điều phối nhân lực, phân công ca trực & quản lý chất lượng điều dưỡng",
        "An toàn người bệnh, KSNK & đào tạo kèm cặp đồng nghiệp (Preceptorship)",
        "Thực hành Điều dưỡng Đa khoa & xử trí tình huống lâm sàng phức tạp",
      ],
      supportPositionNames: [
        "Điều phối nhân lực, phân công công việc, cân bằng tải và giữ tinh thần đội ngũ điều dưỡng",
        "Quản lý chất lượng điều dưỡng (PDCA), giám sát tuân thủ an toàn người bệnh (IPSG), KSNK (TT 16/2018) và xử lý sự cố không đổ lỗi (TT 43/2018)",
        "Đào tạo kèm cặp điều dưỡng mới/luân chuyển (Preceptorship), phản hồi xây dựng và phát triển năng lực theo bằng chứng (EBP Mentor)",
        "Thực hành điều dưỡng đa khoa tổng quát, xử trí cấp cứu ban đầu (TT 51/2017) và giải quyết phản ánh/khiếu nại người bệnh chuyên nghiệp",
      ],
      accumulatedHours: {},
      totalHours: 0,
      hasMultiPositionShifts: false,
      isExternal: true,
      externalUnit: subscriber.unit || "Ngoài PK",
    };
  }

  return {
    staffId: subscriber.id,
    staffName: subscriber.name,
    primaryPositionId: "ext-general-nursing",
    primaryPositionName: "Điều dưỡng Tổng quát (Ngoài PK)",
    primaryGroup: "dieu_duong_tong_quat",
    primaryHours: 0,
    anchorBennerLevel: 3,
    adjacentPositionIds: [],
    adjacentPositionNames: [
      "An toàn người bệnh & Dùng thuốc an toàn",
      "Kiểm soát nhiễm khuẩn & Cấp cứu cơ bản",
    ],
    supportPositionNames: SUPPORT_TOPICS_BY_GROUP.dieu_duong_tong_quat,
    accumulatedHours: {},
    totalHours: 0,
    hasMultiPositionShifts: false,
    isExternal: true,
    externalUnit: subscriber.unit || "Ngoài PK",
  };
}

export interface AdaptiveSurveyPlan {
  totalQuestions: number;
  weakDomains: CompetencyDomainCode[];
  countsByDomain: Record<CompetencyDomainCode, number>;
  focusReason: string;
}

/**
 * Thuật toán thích ứng: nhận diện 1-2 miền năng lực còn yếu/chậm phát triển
 * (hoặc miền bị thiếu phủ do bỏ qua ở tuần gần nhất) để tăng tỷ trọng (~40%) ở bài khảo sát tuần sau.
 */
export function computeAdaptivePlan(
  historySummaries: CompetencySummary[],
  totalQuestions = 24,
  options?: {
    priorityMissingDomains?: CompetencyDomainCode[];
  },
): AdaptiveSurveyPlan {
  const safeTotal = Math.max(20, Math.min(30, totalQuestions));
  const missingPriority = Array.from(
    new Set(
      (options?.priorityMissingDomains || []).filter((d): d is CompetencyDomainCode =>
        COMPETENCY_DOMAIN_CODES.includes(d),
      ),
    ),
  );

  if (historySummaries.length === 0 && missingPriority.length === 0) {
    // Khởi điểm tuần đầu: phân bổ đều 6 miền (mỗi miền 4 câu với tổng 24)
    const base = Math.floor(safeTotal / 6);
    const rem = safeTotal % 6;
    const counts: Record<CompetencyDomainCode, number> = {
      C1: base,
      C2: base,
      C3: base,
      P1: base + (rem > 0 ? 1 : 0),
      P2: base + (rem > 1 ? 1 : 0),
      P3: base + (rem > 2 ? 1 : 0),
    };
    return {
      totalQuestions: safeTotal,
      weakDomains: ["P1", "C1"],
      countsByDomain: counts,
      focusReason: "Kỳ khảo sát nền tảng đầu tiên: phân bổ cân bằng 6 miền năng lực ngoại trú.",
    };
  }

  // Lấy tối đa 4 kỳ gần nhất tính trung bình trượt
  const recent = [...historySummaries]
    .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""))
    .slice(0, 4);

  const avgByDomain: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };

  for (const code of COMPETENCY_DOMAIN_CODES) {
    const vals = recent.map((s) => Number(s.radar?.[code] ?? 2.5)).filter((v) => v > 0);
    avgByDomain[code] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 2.5;
  }

  const rankedByScore = [...COMPETENCY_DOMAIN_CODES].sort((a, b) => avgByDomain[a] - avgByDomain[b]);
  // Ưu tiên tối đa 2 miền thiếu phủ từ tuần gần nhất; nếu ít hơn 2 thì bù bằng miền điểm thấp nhất
  const prioritizedPool = [
    ...missingPriority,
    ...rankedByScore.filter((d) => !missingPriority.includes(d)),
  ];
  const weakDomains: CompetencyDomainCode[] = [prioritizedPool[0], prioritizedPool[1]];
  const ranked = prioritizedPool;

  // ~40% cho 2 miền yếu (mỗi miền 5 câu với tổng 24 = 10 câu), phần còn lại chia cho 4 miền kia
  const focusBudget = Math.round(safeTotal * 0.42);
  const weak1Count = Math.ceil(focusBudget / 2);
  const weak2Count = focusBudget - weak1Count;
  const remaining = safeTotal - focusBudget;

  const otherDomains = ranked.slice(2);
  const counts: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  counts[weakDomains[0]] = weak1Count;
  counts[weakDomains[1]] = weak2Count;

  // Ưu tiên nhẹ cho P1 (vị trí chính) trong phần còn lại nếu không thuộc weakDomains
  const orderedOthers = [...otherDomains].sort((a, b) => (a === "P1" ? -1 : b === "P1" ? 1 : 0));
  const otherBase = Math.floor(remaining / orderedOthers.length);
  let otherRem = remaining % orderedOthers.length;
  for (const code of orderedOthers) {
    counts[code] = otherBase + (otherRem > 0 ? 1 : 0);
    if (otherRem > 0) otherRem--;
  }

  return {
    totalQuestions: safeTotal,
    weakDomains,
    countsByDomain: counts,
    focusReason: `Tăng cường thúc đẩy 2 miền ${COMPETENCY_DOMAINS[weakDomains[0]].shortLabel} & ${COMPETENCY_DOMAINS[weakDomains[1]].shortLabel} gắn với vị trí đang làm và vị trí lân cận.`,
  };
}

export interface WeekendWindowStatus {
  isOpen: boolean;
  weekKey: string;
  windowLabel: string;
  nextOpenLabel: string;
  vnDateIso: string;
  vnTimeLabel: string;
}

/**
 * Lấy thời gian hiện tại theo múi giờ Việt Nam (UTC+7) an toàn trên cả server UTC (Vercel) và máy local.
 */
export function getVietnamDateParts(now: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((p) => [p.type, p.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour === "24" ? 0 : parts.hour);
  const minute = Number(parts.minute);
  const dayOfWeek = weekdayMap[parts.weekday] ?? 0;

  // Tính ngày Thứ 2 của tuần hiện tại để làm weekKey nhất quán (yyyy-MM-dd)
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  const mondayIso = utcDate.toISOString().slice(0, 10);

  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek,
    vnDateIso: `${parts.year}-${parts.month}-${parts.day}`,
    vnTimeLabel: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    weekKey: mondayIso,
  };
}

/**
 * [QWEN3] Gia hạn mở lại cổng khảo sát đột xuất theo yêu cầu Chủ dự án.
 * Khi ngày hiện tại (giờ VN) nằm trong khoảng [weekKey, untilDateIso] (tính đến hết 23:59),
 * cổng mở lại đúng `weekKey` của đợt đó và tự động đóng từ 00:00 ngày hôm sau.
 * Hỗ trợ cấu hình nhanh qua env: `COMPETENCY_SURVEY_EXTEND_WEEK_KEY` & `COMPETENCY_SURVEY_EXTEND_UNTIL` (yyyy-MM-dd).
 */
const DEFAULT_SURVEY_WINDOW_EXTENSION: {
  weekKey: string;
  untilDateIso: string;
  windowLabel: string;
} | null = {
  weekKey: "2026-11-30",
  untilDateIso: "2026-12-07",
  windowLabel: "Gia hạn đợt 1 đến 23:59 ngày 07/12/2026 (giờ VN)",
};

function formatIsoDateVn(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

function resolveSurveyWindowExtension(): {
  weekKey: string;
  untilDateIso: string;
  windowLabel: string;
} | null {
  const envWeekKey = (process.env.COMPETENCY_SURVEY_EXTEND_WEEK_KEY || "").trim();
  const envUntil = (process.env.COMPETENCY_SURVEY_EXTEND_UNTIL || "").trim();
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (isoPattern.test(envWeekKey) && isoPattern.test(envUntil)) {
    return {
      weekKey: envWeekKey,
      untilDateIso: envUntil,
      windowLabel: `Gia hạn đến 23:59 ngày ${formatIsoDateVn(envUntil)} (giờ VN)`,
    };
  }
  return DEFAULT_SURVEY_WINDOW_EXTENSION;
}

/**
 * Cổng khảo sát cuối tuần mở chính xác từ 07:00 Thứ 7 đến 23:59 Chủ nhật (giờ Việt Nam),
 * kèm hỗ trợ gia hạn mở lại cổng đột xuất theo cấu hình Chủ dự án.
 */
export function isWeekendSurveyWindowOpen(now: Date = new Date()): WeekendWindowStatus {
  const vn = getVietnamDateParts(now);
  const isSaturdayOpen = vn.dayOfWeek === 6 && vn.hour >= 7;
  const isSundayOpen = vn.dayOfWeek === 0;
  const isWeekendOpen = isSaturdayOpen || isSundayOpen;

  if (!isWeekendOpen) {
    const extension = resolveSurveyWindowExtension();
    if (
      extension &&
      vn.vnDateIso >= extension.weekKey &&
      vn.vnDateIso <= extension.untilDateIso
    ) {
      return {
        isOpen: true,
        weekKey: extension.weekKey,
        windowLabel: extension.windowLabel,
        nextOpenLabel: extension.windowLabel,
        vnDateIso: vn.vnDateIso,
        vnTimeLabel: vn.vnTimeLabel,
      };
    }
  }

  return {
    isOpen: isWeekendOpen,
    weekKey: vn.weekKey,
    windowLabel: "07:00 Thứ 7 – 23:59 Chủ nhật (giờ VN)",
    nextOpenLabel:
      vn.dayOfWeek === 6 && vn.hour < 7
        ? "Mở cổng lúc 07:00 sáng nay"
        : "Mở cổng vào 07:00 sáng Thứ 7 tuần này",
    vnDateIso: vn.vnDateIso,
    vnTimeLabel: vn.vnTimeLabel,
  };
}

/**
 * Xáo trộn cố định 5 nút khối theo seed để không lộ thứ tự bậc Benner,
 * đồng thời giữ nguyên thứ tự khi điều dưỡng mở lại bản nháp.
 */
export function shuffleOptionsDeterministic(
  options: CompetencyOption[],
  seed: string,
): CompetencyOption[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Loại bỏ hoàn toàn `bennerLevel` và mọi nhãn phân loại chiến lược trước khi gửi câu hỏi xuống giao diện điều dưỡng.
 */
export function stripBennerLevels(
  questions: CompetencyQuestion[],
): PublicCompetencyQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    index: q.index,
    domainCode: q.domainCode,
    positionScope: q.positionScope,
    positionName: q.positionName,
    scenario: q.scenario,
    prompt: q.prompt,
    sourceRef: isStrategicQuestion(q)
      ? "Phát triển năng lực thực hành nghề nghiệp điều dưỡng"
      : q.sourceRef,
    options: q.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
    })),
  }));
}

/**
 * [QWEN3] Định hướng phát triển nghề nghiệp (Tuần chẵn) & Mức độ sẵn sàng tham gia Bệnh viện (Tuần lẻ).
 * Lưu tương thích ngược qua `sourceRef` trên tab `competency_responses` — không đổi `SHEET_HEADERS`
 * và tách biệt hoàn toàn khỏi điểm Radar 6 trục Benner.
 */
export const STRATEGIC_CAREER_PREFIX = "STRATEGIC_CAREER::";
export const STRATEGIC_READINESS_PREFIX = "STRATEGIC_READINESS::";

export interface CareerTrackMeta {
  code: CareerTrackCode;
  levelValue: BennerLevel;
  shortLabel: string;
  fullLabel: string;
}

export const CAREER_TRACK_CODES: CareerTrackCode[] = [
  "clinical_specialist",
  "management_coord",
  "education_quality",
  "cross_functional",
  "stable_outpatient",
];

export const CAREER_TRACK_META: Record<CareerTrackCode, CareerTrackMeta> = {
  clinical_specialist: {
    code: "clinical_specialist",
    levelValue: 5,
    shortLabel: "Chuyên sâu lâm sàng",
    fullLabel: "Chuyên sâu lâm sàng & kỹ thuật mũi nhọn",
  },
  management_coord: {
    code: "management_coord",
    levelValue: 4,
    shortLabel: "Quản lý – Điều phối",
    fullLabel: "Quản lý – điều phối – trưởng nhóm",
  },
  education_quality: {
    code: "education_quality",
    levelValue: 3,
    shortLabel: "Đào tạo – QLCL",
    fullLabel: "Đào tạo – chuẩn hóa quy trình & QLCL",
  },
  cross_functional: {
    code: "cross_functional",
    levelValue: 2,
    shortLabel: "Đa năng – Luân chuyển",
    fullLabel: "Đa năng – luân chuyển mở rộng vị trí",
  },
  stable_outpatient: {
    code: "stable_outpatient",
    levelValue: 1,
    shortLabel: "Ổn định ngoại trú",
    fullLabel: "Ổn định chuyên môn ngoại trú hiện tại",
  },
};

export const HOSPITAL_READINESS_META: Record<
  BennerLevel,
  { level: BennerLevel; shortLabel: string; description: string }
> = {
  1: {
    level: 1,
    shortLabel: "Ổn định ngoại trú",
    description: "Ưu tiên ổn định công việc ngoại trú hiện tại, chưa sẵn sàng chuyển đổi mô hình.",
  },
  2: {
    level: 2,
    shortLabel: "Thận trọng",
    description: "Còn e ngại thay đổi cường độ/giờ giấc, cần điều kiện rõ ràng hơn.",
  },
  3: {
    level: 3,
    shortLabel: "Sẵn sàng có đào tạo",
    description: "Sẵn sàng tham gia mở rộng nếu có đào tạo bổ sung và lộ trình chuyển tiếp.",
  },
  4: {
    level: 4,
    shortLabel: "Sẵn sàng tham gia",
    description: "Sẵn sàng đảm nhận nhiệm vụ mới theo phân công khi đơn vị mở rộng quy mô.",
  },
  5: {
    level: 5,
    shortLabel: "Xung phong nòng cốt",
    description: "Chủ động xung phong tham gia sớm vào đội ngũ nòng cốt khi hình thành Bệnh viện.",
  },
};

export function getIsoWeekNumber(weekKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date();
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * Tuần chẵn (ISO): Định hướng phát triển nghề nghiệp (`career_orientation`).
 * Tuần lẻ (ISO): Mức độ sẵn sàng tham gia khi hình thành Bệnh viện (`hospital_readiness`).
 */
export function getWeeklyStrategicQuestionKind(weekKey: string): StrategicQuestionKind {
  return getIsoWeekNumber(weekKey) % 2 === 0 ? "career_orientation" : "hospital_readiness";
}

export function isStrategicQuestion(q?: Pick<CompetencyQuestion, "questionKind" | "sourceRef"> | null): boolean {
  if (!q) return false;
  if (q.questionKind === "career_orientation" || q.questionKind === "hospital_readiness") {
    return true;
  }
  const ref = q.sourceRef || "";
  return ref.startsWith(STRATEGIC_CAREER_PREFIX) || ref.startsWith(STRATEGIC_READINESS_PREFIX);
}

export function isStrategicResponse(r?: Pick<CompetencyResponse, "sourceRef"> | null): boolean {
  const ref = r?.sourceRef || "";
  return ref.startsWith(STRATEGIC_CAREER_PREFIX) || ref.startsWith(STRATEGIC_READINESS_PREFIX);
}

export function encodeStrategicSourceRef(
  question: CompetencyQuestion,
  chosenOption: CompetencyOption,
): string {
  const topic = (question.strategicTopic || "general").replace(/[|\r\n]/g, " ").trim();
  if (question.questionKind === "career_orientation") {
    const track: CareerTrackCode =
      chosenOption.careerTrack ||
      CAREER_TRACK_CODES.find((c) => CAREER_TRACK_META[c].levelValue === chosenOption.bennerLevel) ||
      "stable_outpatient";
    return `${STRATEGIC_CAREER_PREFIX}${track}|${topic}`;
  }
  if (question.questionKind === "hospital_readiness") {
    const level: BennerLevel = chosenOption.readinessLevel || chosenOption.bennerLevel || 3;
    return `${STRATEGIC_READINESS_PREFIX}L${level}|${topic}`;
  }
  return question.sourceRef;
}

export function parseStrategicResponse(r: CompetencyResponse): {
  kind: StrategicQuestionKind;
  careerTrack?: CareerTrackCode;
  readinessLevel?: BennerLevel;
  topic: string;
} | null {
  const ref = r.sourceRef || "";
  if (ref.startsWith(STRATEGIC_CAREER_PREFIX)) {
    const payload = ref.slice(STRATEGIC_CAREER_PREFIX.length);
    const [trackRaw, topic = "general"] = payload.split("|");
    const track = CAREER_TRACK_CODES.includes(trackRaw as CareerTrackCode)
      ? (trackRaw as CareerTrackCode)
      : CAREER_TRACK_CODES.find((c) => CAREER_TRACK_META[c].levelValue === r.bennerLevel) ||
        "stable_outpatient";
    return { kind: "career_orientation", careerTrack: track, topic };
  }
  if (ref.startsWith(STRATEGIC_READINESS_PREFIX)) {
    const payload = ref.slice(STRATEGIC_READINESS_PREFIX.length);
    const [lvlRaw, topic = "general"] = payload.split("|");
    const parsedNum = Number((lvlRaw || "").replace(/^L/i, ""));
    const level = (
      parsedNum >= 1 && parsedNum <= 5 ? parsedNum : r.bennerLevel >= 1 && r.bennerLevel <= 5 ? r.bennerLevel : 3
    ) as BennerLevel;
    return { kind: "hospital_readiness", readinessLevel: level, topic };
  }
  return null;
}

export function aggregateStaffStrategicProfile(
  responses: CompetencyResponse[],
): StaffStrategicProfile {
  const careerCounts: Record<CareerTrackCode, number> = {
    clinical_specialist: 0,
    management_coord: 0,
    education_quality: 0,
    cross_functional: 0,
    stable_outpatient: 0,
  };
  let careerSamples = 0;
  let latestCareerTrack: CareerTrackCode | null = null;
  let latestCareerAt = "";

  const readinessScores: Array<{ level: BennerLevel; at: string }> = [];

  for (const r of responses) {
    const parsed = parseStrategicResponse(r);
    if (!parsed) continue;
    const at = r.answeredAt || r.weekKey || "";
    if (parsed.kind === "career_orientation" && parsed.careerTrack) {
      careerCounts[parsed.careerTrack]++;
      careerSamples++;
      if (!latestCareerAt || at >= latestCareerAt) {
        latestCareerAt = at;
        latestCareerTrack = parsed.careerTrack;
      }
    } else if (parsed.kind === "hospital_readiness" && parsed.readinessLevel) {
      readinessScores.push({ level: parsed.readinessLevel, at });
    }
  }

  let dominantCareerTrack: CareerTrackCode | null = null;
  if (careerSamples > 0) {
    let bestCount = -1;
    for (const code of CAREER_TRACK_CODES) {
      const count = careerCounts[code];
      if (
        count > bestCount ||
        (count === bestCount && count > 0 && code === latestCareerTrack)
      ) {
        bestCount = count;
        dominantCareerTrack = code;
      }
    }
  }

  readinessScores.sort((a, b) => b.at.localeCompare(a.at));
  const readinessSamples = readinessScores.length;
  const avgReadinessScore =
    readinessSamples > 0
      ? Math.round(
          (readinessScores.reduce((sum, item) => sum + item.level, 0) / readinessSamples) * 10,
        ) / 10
      : null;
  const latestReadinessScore = readinessSamples > 0 ? readinessScores[0].level : null;
  const readinessTier: StaffStrategicProfile["readinessTier"] =
    avgReadinessScore === null
      ? "none"
      : avgReadinessScore >= 4.0
        ? "high"
        : avgReadinessScore >= 3.0
          ? "medium"
          : "cautious";

  return {
    dominantCareerTrack,
    dominantCareerLabel: dominantCareerTrack
      ? CAREER_TRACK_META[dominantCareerTrack].shortLabel
      : "Chưa có dữ liệu",
    careerTrackCounts: careerCounts,
    careerSamples,
    avgReadinessScore,
    latestReadinessScore,
    readinessTier,
    readinessSamples,
  };
}

export function aggregateTeamStrategicOverview(
  profiles: StaffStrategicProfile[],
  weekKey: string,
): TeamStrategicOverview {
  const careerDistribution: Record<CareerTrackCode, number> = {
    clinical_specialist: 0,
    management_coord: 0,
    education_quality: 0,
    cross_functional: 0,
    stable_outpatient: 0,
  };
  let careerRespondents = 0;
  let readinessRespondents = 0;
  let readinessSum = 0;
  let highReadinessCount = 0;
  let mediumReadinessCount = 0;
  let cautiousReadinessCount = 0;

  for (const p of profiles) {
    if (p.dominantCareerTrack) {
      careerRespondents++;
      careerDistribution[p.dominantCareerTrack]++;
    }
    if (p.avgReadinessScore !== null) {
      readinessRespondents++;
      readinessSum += p.avgReadinessScore;
      if (p.readinessTier === "high") highReadinessCount++;
      else if (p.readinessTier === "medium") mediumReadinessCount++;
      else if (p.readinessTier === "cautious") cautiousReadinessCount++;
    }
  }

  let dominantTeamCareerTrack: CareerTrackCode | null = null;
  let maxTrackCount = 0;
  for (const code of CAREER_TRACK_CODES) {
    if (careerDistribution[code] > maxTrackCount) {
      maxTrackCount = careerDistribution[code];
      dominantTeamCareerTrack = code;
    }
  }

  return {
    currentWeekKind: getWeeklyStrategicQuestionKind(weekKey),
    currentIsoWeek: getIsoWeekNumber(weekKey),
    careerRespondents,
    readinessRespondents,
    dominantTeamCareerTrack,
    dominantTeamCareerLabel: dominantTeamCareerTrack
      ? CAREER_TRACK_META[dominantTeamCareerTrack].shortLabel
      : "Chưa có dữ liệu",
    careerDistribution,
    avgTeamReadiness:
      readinessRespondents > 0
        ? Math.round((readinessSum / readinessRespondents) * 10) / 10
        : null,
    highReadinessCount,
    mediumReadinessCount,
    cautiousReadinessCount,
  };
}

export interface RadarCoverageResult {
  radar: CompetencyRadarScores;
  coveredDomains: CompetencyDomainCode[];
  missingDomains: CompetencyDomainCode[];
  domainAnswerCounts: Record<CompetencyDomainCode, number>;
  answeredCompetencyCount: number;
  answeredTotalCount: number;
}

/**
 * [QWEN3] Tính giá trị trung bình 6 trục Radar (1.0 .. 5.0) kèm thống kê độ phủ từng miền.
 * - Miền có câu trả lời dùng điểm trung bình thực tế của kỳ này.
 * - Miền chưa có câu trả lời giữ mốc kỳ trước (fallbackRadar) hoặc mốc nền trung tính 2.5 để vẽ trọn hình Radar,
 *   đồng thời liệt kê rõ trong `missingDomains` để UI và báo cáo cá nhân hiển thị minh bạch.
 * - Tự động loại trừ câu hỏi chiến lược khỏi 6 trục Radar nhưng vẫn đếm trong `answeredTotalCount`.
 */
export function computeRadarCoverageFromResponses(
  responses: CompetencyResponse[],
  fallbackRadar?: CompetencyRadarScores | null,
): RadarCoverageResult {
  const buckets: Record<CompetencyDomainCode, number[]> = {
    C1: [],
    C2: [],
    C3: [],
    P1: [],
    P2: [],
    P3: [],
  };

  const uniqueQuestionIndexes = new Set<number>();
  let answeredCompetencyCount = 0;

  for (const r of responses) {
    uniqueQuestionIndexes.add(r.questionIndex);
    if (isStrategicResponse(r)) continue;
    if (buckets[r.domainCode] && r.bennerLevel >= 1 && r.bennerLevel <= 5) {
      buckets[r.domainCode].push(r.bennerLevel);
      answeredCompetencyCount++;
    }
  }

  const radar: CompetencyRadarScores = {
    C1: fallbackRadar?.C1 ?? 2.5,
    C2: fallbackRadar?.C2 ?? 2.5,
    C3: fallbackRadar?.C3 ?? 2.5,
    P1: fallbackRadar?.P1 ?? 2.5,
    P2: fallbackRadar?.P2 ?? 2.5,
    P3: fallbackRadar?.P3 ?? 2.5,
  };

  const domainAnswerCounts: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  const coveredDomains: CompetencyDomainCode[] = [];
  const missingDomains: CompetencyDomainCode[] = [];

  for (const code of COMPETENCY_DOMAIN_CODES) {
    const arr = buckets[code];
    domainAnswerCounts[code] = arr.length;
    if (arr.length > 0) {
      const avg = arr.reduce((sum, v) => sum + v, 0) / arr.length;
      radar[code] = Math.round(avg * 10) / 10;
      coveredDomains.push(code);
    } else {
      missingDomains.push(code);
    }
  }

  return {
    radar,
    coveredDomains,
    missingDomains,
    domainAnswerCounts,
    answeredCompetencyCount,
    answeredTotalCount: uniqueQuestionIndexes.size,
  };
}

/**
 * Tính giá trị trung bình 6 trục Radar (1.0 .. 5.0) từ danh sách câu trả lời.
 * Tự động loại trừ câu hỏi chiến lược (Định hướng nghề nghiệp / Sẵn sàng Bệnh viện).
 */
export function computeRadarFromResponses(
  responses: CompetencyResponse[],
  fallbackRadar?: CompetencyRadarScores | null,
): CompetencyRadarScores {
  return computeRadarCoverageFromResponses(responses, fallbackRadar).radar;
}

/**
 * [QWEN3] Tổng hợp chỉ số I-CVI của một bộ câu hỏi khảo sát tuần.
 * Ngưỡng áp chính thức: tối thiểu > 80% số câu đạt I-CVI >= 0.83 (passRate > 0.8).
 */
/** Định mức số lượng câu hỏi chuẩn mỗi bộ khảo sát tuần (24 câu năng lực + 1 câu chiến lược) */
export const EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT = 25;

/**
 * [QWEN3] Suy luận mức độ cảnh báo thiên kiến của Chuyên gia #6 (Red-Team)
 * với khả năng tương thích ngược 100% cho dữ liệu CVI cũ trên Google Sheets:
 * - "blocking": #6 chấm <= 2 HOẶC redTeamSeverity === "blocking" HOẶC redTeamBlocked === true.
 * - "advisory": #6 chấm >= 3 nhưng có cờ redTeamFlag (hoặc redTeamSeverity === "advisory").
 * - "none": không có cảnh báo thiên kiến.
 */
export function resolveQuestionRedTeamSeverity(
  q: Pick<CompetencyQuestion, "cviAudit" | "redTeamFlag">,
): RedTeamQuestionSeverity {
  const audit = q.cviAudit;
  const rtExpert = audit?.expertScores?.find(
    (es) => es.expertId === "independent_red_team",
  );
  if (
    audit?.redTeamBlocked === true ||
    audit?.redTeamSeverity === "blocking" ||
    (rtExpert && rtExpert.score <= 2)
  ) {
    return "blocking";
  }
  if (
    audit?.redTeamSeverity === "advisory" ||
    Boolean(q.redTeamFlag && q.redTeamFlag.trim())
  ) {
    return "advisory";
  }
  return "none";
}

const VIETNAMESE_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/**
 * [QWEN3] Chuẩn hóa & diễn giải rõ ràng sang tiếng Việt các ghi chú phản biện
 * từ Chuyên gia #6 (Red-Team) hoặc bằng chứng chuyên gia khi model AI trả về
 * cụm từ tiếng Anh ngắn gọn (VD: "Unbalanced length & technical cueing in Option 3/4").
 * - Nếu chuỗi đã là tiếng Việt (có dấu tiếng Việt): giữ nguyên hoàn toàn.
 * - Nếu chuỗi là tiếng Anh: tự động chuyển thành câu giải thích tiếng Việt rõ nghĩa,
 *   nêu cụ thể Phương án bị ảnh hưởng và nguyên nhân để Quản lý dễ đọc hiểu.
 */
export function formatRedTeamFlagVietnamese(rawText?: string | null): string {
  const cleaned = String(rawText ?? "").trim();
  if (!cleaned) return "";
  if (VIETNAMESE_DIACRITIC_RE.test(cleaned)) {
    return cleaned;
  }

  const lower = cleaned.toLowerCase();

  // Trích xuất số phương án được nhắc tới (VD: "Option 3/4", "Options 3 and 4", "Option 5", "B4/B5")
  const optionNums = new Set<string>();
  const optGroupMatches = cleaned.matchAll(
    /\b(?:options?|opt\.?|choices?|bậc|b)\s*([1-5](?:\s*(?:\/|&|,|and|-)\s*[1-5])*)/gi,
  );
  for (const m of optGroupMatches) {
    const digits = m[1].match(/[1-5]/g);
    if (digits) {
      for (const d of digits) optionNums.add(d);
    }
  }
  const sortedOpts = Array.from(optionNums).sort();
  const optionScopeText =
    sortedOpts.length === 1
      ? ` ở Phương án ${sortedOpts[0]}`
      : sortedOpts.length > 1
        ? ` ở Phương án ${sortedOpts.slice(0, -1).join(", ")} và ${sortedOpts[sortedOpts.length - 1]}`
        : "";

  const reasons: string[] = [];

  if (
    /\b(unbalanced\s+length|length\s+imbalance|length\s+bias|uneven\s+length|too\s+long|too\s+short|longer\s+than|shorter\s+than|word\s+count)\b/i.test(
      lower,
    )
  ) {
    reasons.push(
      "độ dài giữa các phương án chưa cân đối (có phương án dài hoặc ngắn nổi bật hơn hẳn, dễ khiến người làm đoán đáp án theo cảm giác)",
    );
  }

  if (/\b(technical|jargon|terminology)\s+cueing\b/i.test(lower)) {
    reasons.push(
      "có dấu hiệu lộ manh mối qua thuật ngữ chuyên môn hoặc cách diễn đạt quá bài bản, khiến người làm dễ đoán ý người ra đề",
    );
  } else if (
    /\b(cueing|clue|giveaway|obvious\s+answer|leading\s+language|leading\s+option|leading|wording\s+bias)\b/i.test(
      lower,
    )
  ) {
    reasons.push(
      "có dấu hiệu dẫn dắt hoặc lộ manh mối đáp án qua cách dùng từ nổi bật hơn các phương án còn lại",
    );
  }

  if (/\b(social\s+desirability)\b/i.test(lower)) {
    reasons.push(
      "thiên kiến mong muốn xã hội (cách viết quá lý tưởng hoặc khuôn mẫu khiến người làm chọn theo kỳ vọng thay vì phản xạ thực tế)",
    );
  }

  if (/\b(halo\s+effect)\b/i.test(lower)) {
    reasons.push(
      "hiệu ứng hào quang (một phương án quá nổi trội so với các phương án khác)",
    );
  }

  if (/\b(groupthink)\b/i.test(lower)) {
    reasons.push("dấu hiệu đồng thuận giả giữa các nhận định chuyên gia");
  }

  if (/\b(confirmation\s+bias)\b/i.test(lower)) {
    reasons.push("thiên kiến xác nhận nghiêng về kết luận có sẵn");
  }

  if (/\b(overlap|redundant|duplicate|too\s+similar)\b/i.test(lower)) {
    reasons.push(
      "các phương án còn gần nghĩa hoặc trùng lặp nhau, khó phân biệt rõ mức độ xử trí",
    );
  }

  if (/\b(unrealistic|out\s+of\s+scope|scope\s+mismatch)\b/i.test(lower)) {
    reasons.push(
      "tình huống hoặc phương án chưa thật sát thực tế hoặc phạm vi công việc ngoại trú",
    );
  }

  if (/\b(ambiguous|unclear|vague)\b/i.test(lower)) {
    reasons.push("cách diễn đạt còn mơ hồ, cần viết rõ ý hơn");
  }

  if (reasons.length > 0) {
    const joined =
      reasons.length === 1
        ? reasons[0]
        : `${reasons.slice(0, -1).join("; ")} và ${reasons[reasons.length - 1]}`;
    const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
    return `${capitalized}${optionScopeText}.`;
  }

  // Fallback nhẹ cho chuỗi tiếng Anh tự do chưa thuộc nhóm từ khóa trên
  const softTranslated = cleaned
    .replace(/\bOptions?\s*([1-5])\s*\/\s*([1-5])\b/gi, "Phương án $1 và $2")
    .replace(/\bOptions?\s*([1-5])\b/gi, "Phương án $1");
  return `Lưu ý đo lường (diễn giải từ nhận xét gốc): ${softTranslated}`;
}

/**
 * True khi câu hỏi đang bị chặn CVI do thiên kiến nghiêm trọng từ Chuyên gia #6
 * và chưa được Quản lý chấp nhận thủ công.
 */
export function isQuestionRedTeamBlocked(
  q: Pick<CompetencyQuestion, "cviAudit" | "redTeamFlag">,
): boolean {
  const audit = q.cviAudit;
  if (audit?.manualDecision === "accepted") return false;
  if (audit?.redTeamResolution === "rewritten_cleared") return false;
  return resolveQuestionRedTeamSeverity(q) === "blocking";
}

/**
 * [QWEN3] True khi câu hỏi đã ĐẠT CVI nhưng đang có góp ý nhẹ (`advisory`) từ Chuyên gia #6
 * chưa được xử lý (chưa tinh chỉnh sạch và chưa được Quản lý bấm "Chấp nhận giữ nguyên").
 * Nếu truyền `maxAutoAttempts`, chỉ trả về true khi số lần tinh chỉnh tự động < `maxAutoAttempts`
 * để chống lặp vô hạn.
 */
export function isQuestionRedTeamAdvisoryOpen(
  q: Pick<CompetencyQuestion, "cviAudit" | "redTeamFlag">,
  maxAutoAttempts?: number,
): boolean {
  const audit = q.cviAudit;
  if (!audit) return false;
  if (audit.manualDecision === "accepted") return false;
  if (
    audit.redTeamResolution === "acknowledged" ||
    audit.redTeamResolution === "rewritten_cleared"
  ) {
    return false;
  }
  if (!isQuestionCviPassed(q) || isQuestionRedTeamBlocked(q)) return false;
  if (resolveQuestionRedTeamSeverity(q) !== "advisory") return false;
  if (
    typeof maxAutoAttempts === "number" &&
    maxAutoAttempts > 0 &&
    (audit.rewriteCount ?? 0) >= maxAutoAttempts
  ) {
    return false;
  }
  return true;
}

/**
 * Một câu hỏi được xem là ĐẠT CVI khi:
 * - Hội đồng 6 chuyên gia chấm đạt (`passed === true && status === "passed"` và không bị `redTeamBlocked`), HOẶC
 * - Câu chưa đạt CVI nhưng đã được Quản lý duyệt thủ công (`manualDecision === "accepted"`).
 */
export function isQuestionCviPassed(
  q: Pick<CompetencyQuestion, "cviAudit" | "redTeamFlag">,
): boolean {
  const audit = q.cviAudit;
  if (!audit) return false;
  if (audit.manualDecision === "accepted") return true;
  if (audit.redTeamBlocked === true) return false;
  return audit.passed === true && audit.status === "passed";
}

/**
 * Tổng hợp thống kê I-CVI 6 chuyên gia độc lập cho một bộ câu hỏi tuần.
 * Quy tắc:
 * - Câu đã được Quản lý duyệt (`manualDecision === "accepted"`) được tính như CVI đạt.
 * - Ngưỡng áp chính thức: > 80% số câu hỏi đạt I-CVI >= 0.83 (passRate > 0.8).
 */
export function computeSurveyCviSummary(
  questions: CompetencyQuestion[],
): SurveyCviSummary {
  const totalQuestions = questions.length;
  let passedCount = 0;
  let failedCount = 0;
  let pendingCount = 0;
  let borrowedCount = 0;
  let rewrittenCount = 0;
  let manualReviewCount = 0;
  let manualAcceptedCount = 0;
  let redTeamBlockedCount = 0;
  let redTeamAdvisoryCount = 0;
  let cviSum = 0;
  let cviEvaluatedCount = 0;

  for (const q of questions) {
    const audit = q.cviAudit;
    if (audit?.borrowedFromGroup) {
      borrowedCount++;
    }
    if ((audit?.rewriteCount ?? 0) > 0) {
      rewrittenCount++;
    }
    const rtSeverity = resolveQuestionRedTeamSeverity(q);
    const isRtResolved =
      audit?.manualDecision === "accepted" ||
      audit?.redTeamResolution === "acknowledged" ||
      audit?.redTeamResolution === "rewritten_cleared";
    if (rtSeverity === "blocking" && !isRtResolved) {
      redTeamBlockedCount++;
    } else if (rtSeverity === "advisory" && !isRtResolved) {
      redTeamAdvisoryCount++;
    }
    if (audit?.manualDecision === "accepted") {
      manualAcceptedCount++;
      passedCount++;
      cviSum += audit.iCvi;
      cviEvaluatedCount++;
      continue;
    }
    if (audit?.manualReviewRequired && audit.manualDecision !== "rejected") {
      manualReviewCount++;
    }
    if (!audit || audit.status === "pending_review") {
      pendingCount++;
      continue;
    }
    cviSum += audit.iCvi;
    cviEvaluatedCount++;
    if (isQuestionCviPassed(q)) {
      passedCount++;
    } else {
      failedCount++;
    }
  }

  const passRate = totalQuestions > 0 ? Math.round((passedCount / totalQuestions) * 1000) / 1000 : 0;
  const avgICvi =
    cviEvaluatedCount > 0 ? Math.round((cviSum / cviEvaluatedCount) * 100) / 100 : null;

  return {
    totalQuestions,
    passedCount,
    failedCount,
    pendingCount,
    borrowedCount,
    rewrittenCount,
    manualReviewCount,
    manualAcceptedCount,
    redTeamBlockedCount,
    redTeamAdvisoryCount,
    passRate,
    avgICvi,
    meetsOfficialThreshold: totalQuestions > 0 && passRate > 0.8,
  };
}
