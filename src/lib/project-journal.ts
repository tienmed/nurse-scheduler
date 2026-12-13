/**
 * [QWEN3] Lõi tổng hợp & kiểm toán ẩn danh cho Nhật ký Đề án Phát triển Đội ngũ Điều dưỡng theo tuần.
 *
 * Nguyên tắc bắt buộc:
 * 1. 100% ngôn ngữ quản trị Đề án Y tế (phi kỹ thuật — không nêu mã nguồn, API, bảng tính, thuật toán).
 * 2. 100% ẩn danh nhân sự (chỉ dùng số liệu tổng hợp theo Tập thể Nội bộ / Tập thể Ngoài PK, nhóm vị trí).
 * 3. Cấu trúc 6 mục chuẩn PDCA & Quản trị Đề án Y tế dùng làm minh chứng nộp Ban Giám đốc / Hội đồng / Sở Y tế.
 */

import type {
  CompetencySurvey,
  PracticalLessonsRegistry,
  ProjectJournalActivityGroup,
  ProjectJournalMetrics,
  ProjectJournalPrivacyAudit,
  ProjectJournalSource,
  WeeklyOwnerEvaluationReport,
  WeeklyProjectJournal,
  WeeklyTeamEvaluationReport,
} from "@/lib/types";
import type { ProjectOwnerDirection } from "@/lib/competency-store";

export const PROJECT_START_WEEK_KEY = "2026-11-30";

export interface ProjectConsentStatsInput {
  totalInvited: number;
  confirmedCount: number;
}

export interface MagazineIssueSummaryInput {
  issueNumber: number;
  title: string;
  publishDate: string;
  status?: string;
}

export interface ProtectedIdentityList {
  names: string[];
  staffIds: string[];
  emails: string[];
}

export interface BuildProjectJournalInput {
  weekKey: string;
  ownerReport: WeeklyOwnerEvaluationReport | null;
  teamReport: WeeklyTeamEvaluationReport | null;
  teamExternalReport?: WeeklyTeamEvaluationReport | null;
  surveysInWeek: CompetencySurvey[];
  consentStats: ProjectConsentStatsInput;
  practicalLessonsRegistry: PracticalLessonsRegistry;
  projectDirection: ProjectOwnerDirection;
  weeklyHotspots: string[];
  magazineIssues: MagazineIssueSummaryInput[];
  protectedIdentifiers: ProtectedIdentityList;
  existingJournal?: WeeklyProjectJournal | null;
  generatedBy: ProjectJournalSource;
  preserveOwnerEdits?: boolean;
}

interface HistoricalMilestoneTemplate {
  projectPhase: string;
  title: string;
  objectives: string[];
  activities: ProjectJournalActivityGroup[];
  challengesAndAdjustments: string[];
  lessonsAndNextWeekPlan: string[];
}

/**
 * Cột mốc triển khai thực tế (đã chuẩn hóa 100% sang ngôn ngữ quản trị Đề án, phi kỹ thuật)
 * dành riêng cho 2 tuần khởi động lịch sử để truy hồi chuỗi minh chứng liên tục.
 */
const HISTORICAL_PROJECT_MILESTONES: Record<string, HistoricalMilestoneTemplate> = {
  "2026-11-30": {
    projectPhase: "Giai đoạn 1 — Khởi động, Tạo đồng thuận & Khảo sát Năng lực Đợt 1",
    title: "Khởi động chính thức Đề án 2027–2030, tạo đồng thuận tự nguyện và triển khai khảo sát đợt đầu",
    objectives: [
      "Truyền thông mục tiêu nhân văn của Đề án Phát triển Đội ngũ Điều dưỡng hướng tới mô hình Bệnh viện 2030, tạo sự yên tâm và đồng thuận tự nguyện trong toàn đội ngũ.",
      "Thiết lập hệ thống khảo sát năng lực cuối tuần theo khung Patricia Benner (5 bậc, 6 miền năng lực) sát với thực tế từng vị trí phòng khám ngoại trú.",
      "Khởi động kênh học thuật nội bộ (Tập san Điều dưỡng Ngoại trú) và thiết lập cơ chế tiếp nhận góp ý ẩn danh từ đội ngũ.",
    ],
    activities: [
      {
        category: "Tổ chức Đề án & Truyền thông đồng thuận",
        items: [
          "Ban hành bộ hồ sơ Đề án, Kế hoạch triển khai năm 2027 và bản tóm tắt giới thiệu Đề án lưu hành nội bộ; gửi thư mời tham gia tự nguyện tới toàn thể điều dưỡng nội bộ và nhóm điều dưỡng cộng tác ngoài phòng khám.",
          "Áp dụng nguyên tắc hoàn toàn tự nguyện, không chấm điểm thi đua và bảo mật kết quả cá nhân; mở cơ chế trải nghiệm thử cho các thành viên chưa sẵn sàng đăng ký chính thức.",
        ],
      },
      {
        category: "Thiết kế Khung Năng lực & Hội đồng Thẩm định 6 Chuyên gia",
        items: [
          "Chuẩn hóa bộ tình huống thực tế ngoại trú cho 11 nhóm vị trí công tác, phân định rạch ròi phạm vi hành nghề giữa Tiếp nhận, Đo sinh hiệu, Phòng khám chuyên khoa, Siêu âm, Phòng Cấp cứu, Răng Hàm Mặt và Phòng Kế hoạch Nghiệp vụ.",
          "Cập nhật các tiêu chuẩn pháp lý và chất lượng y tế hiện hành vào bộ tình huống: Thông tư 46/2026/TT-BYT, Bộ 23 tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM v2.0, Thông tư 25/2026/TT-BYT (khám sức khỏe định kỳ), an toàn người bệnh, KSNK và phòng ngừa xuất toán BHYT.",
          "Thiết lập Hội đồng 6 Chuyên gia độc lập thẩm định chất lượng nội dung câu hỏi và đánh giá năng lực theo chuẩn đồng thuận liên giám khảo.",
          "Mở rộng định hướng hai mảng trọng tâm: Chăm sóc khách hàng (CSKH) trước – trong khám do điều dưỡng thực hiện và định hướng kép (Đánh giá tính thích ứng đa vị trí song song với Chuyên sâu bền vững).",
        ],
      },
      {
        category: "Triển khai Khảo sát Đợt 1 & Tập san Điều dưỡng",
        items: [
          "Phát động kỳ khảo sát năng lực Đợt 1 cuối tuần với trải nghiệm thân thiện trên điện thoại cá nhân, cho phép bỏ qua câu hỏi tự do và không gây áp lực bài thi.",
          "Lồng ghép nhóm câu hỏi lắng nghe định hướng nghề nghiệp, tinh thần gắn bó và mức độ sẵn sàng đồng hành cùng lộ trình phát triển Bệnh viện.",
          "Thiết lập kênh nhắc lịch nhẹ nhàng tối Chủ Nhật qua thông báo điện thoại (không làm phiền qua email) và tổng hợp 2 bảng đánh giá tuần (Bản Chủ dự án & Bản Thành quả Tập thể ẩn danh).",
        ],
      },
    ],
    challengesAndAdjustments: [
      "Tâm lý ban đầu của một số điều dưỡng còn e ngại khảo sát năng lực giống kỳ thi kiểm tra; Đề án đã điều chỉnh thông điệp truyền thông theo hướng đồng hành phát triển, ẩn toàn bộ điểm số/bậc đánh giá ở giao diện cá nhân và cho phép bỏ qua câu hỏi tự do.",
      "Một số tình huống đầu kỳ còn mang tính lý thuyết hoặc chưa tách bạch rõ khoảng cách mặt bằng giữa khu Tiếp nhận và Đo sinh hiệu; Chủ dự án đã rà soát toàn diện ranh giới 11 nhóm vị trí để bảo đảm 100% sát thực tế phòng khám.",
      "Nhóm Điều dưỡng Tổng quát ngoài phòng khám hiện không làm chuyên môn trực tiếp nên cần cách tiếp cận riêng; Đề án đã điều chỉnh giọng điệu ấm áp, nhân văn, không hỏi quy trình nội bộ để khơi lại tình yêu nghề.",
      "Gia hạn cổng khảo sát Đợt 1 đến hết ngày 07/12/2026 để tạo điều kiện cho các nhân sự bận lịch cuối tuần hoàn tất trọn vẹn.",
    ],
    lessonsAndNextWeekPlan: [
      "Bài học trọng tâm: Tính nhân văn, sự minh bạch về bảo mật và trải nghiệm thuận tiện trên điện thoại là yếu tố quyết định để điều dưỡng cởi mở tham gia khảo sát tự nguyện.",
      "Kế hoạch tuần kế tiếp: Siết chặt quy trình kiểm định chất lượng bộ câu hỏi qua Hội đồng 6 Chuyên gia trước khi phát hành; tách biệt hoàn toàn không gian thành quả giữa Tập thể Nội bộ và Tập thể Ngoài phòng khám; mở rộng nhóm chuyên môn Sản - Phụ khoa ngoại trú.",
    ],
  },
  "2026-12-07": {
    projectPhase: "Giai đoạn 2 — Chuẩn hóa Kiểm định Chuyên môn & Khép vòng Cải tiến PDCA",
    title: "Nâng chuẩn kiểm định 6 Chuyên gia, khép vòng bài học thực tiễn PDCA và chuẩn hóa 100% tình huống đời thực",
    objectives: [
      "Bảo đảm 100% câu hỏi khảo sát trước khi đến tay điều dưỡng đều vượt qua thẩm định độc lập của Hội đồng 6 Chuyên gia, loại bỏ hoàn toàn câu hỏi mơ hồ hoặc mang tính thiên kiến.",
      "Tách biệt tuyệt đối báo cáo thành quả tập thể giữa Tập thể Nội bộ phòng khám và Tập thể Ngoài phòng khám để bảo đảm sự phù hợp văn hóa và bảo mật nhóm.",
      "Thiết lập vòng phản hồi kinh nghiệm thực tiễn 3 tầng (PDCA) giúp các khoảng trống và điểm bất đồng chuyên gia ở tuần trước tự động chuyển hóa thành tình huống rèn luyện sát thực tế cho tuần sau.",
    ],
    activities: [
      {
        category: "Nâng chuẩn Kiểm định Chất lượng Bộ Câu hỏi & Bảo lưu Minh chứng",
        items: [
          "Áp dụng quy trình tự rà soát – tinh chỉnh tối đa 3 vòng đối với câu hỏi chưa đạt chuẩn thẩm định 6 chuyên gia; tự động loại bỏ và cấp bù câu hỏi mới đến khi đạt đủ định mức 25 câu chất lượng cho từng nhân sự.",
          "Phân tầng xử lý cảnh báo thiên kiến từ Chuyên gia Phản biện độc lập, chuyển toàn bộ nhận xét sang tiếng Việt rõ nghĩa để Chủ dự án dễ theo dõi và lưu trữ nguyên vẹn hồ sơ minh chứng phục vụ trích xuất Word/PDF.",
          "Bổ sung nhóm chuyên môn Nữ hộ sinh / Điều dưỡng Sản - Phụ khoa Ngoại trú với 30 tình huống thực hành lâm sàng đặc thù (quản lý thai kỳ, phụ khám kín đáo, an toàn sản phụ khoa).",
        ],
      },
      {
        category: "Chuẩn hóa 100% Tình huống Đời thực & Khép vòng PDCA",
        items: [
          "Rà soát và chuẩn hóa toàn bộ 376 tình huống ở 12 nhóm vị trí theo tiêu chuẩn 100% hành động đời thực tại phòng khám; loại bỏ hoàn toàn cách diễn đạt kiểu mô hình lý thuyết hàn lâm hoặc giả định tính năng không tồn tại ngoài thực tế.",
          "Vận hành vòng phản hồi Kinh nghiệm Thực tiễn 3 tầng (Toàn Đề án – Nhóm vị trí – Cá nhân hóa) kết hợp các điểm nóng vận hành trong tuần, tự động tổng hợp các điểm bất đồng của 6 chuyên gia thành khuyến nghị khắc phục chung cho toàn Đề án.",
          "Thiết lập Tổ Tư vấn 3 Chuyên gia chiến lược nhân sự hỗ trợ riêng cho Chủ dự án theo dõi sự phù hợp đa vị trí qua chuỗi nhiều đợt khảo sát (phân loại rõ vị trí phù hợp, cần theo dõi, chưa phù hợp và vị trí gợi ý mở rộng).",
        ],
      },
      {
        category: "Phân tích Hành vi Bỏ qua & Bảo vệ Độ tin cậy Số liệu",
        items: [
          "Tách bạch báo cáo thành quả giữa Tập thể Nội bộ và Tập thể Ngoài phòng khám, đồng thời tăng cường kiểm toán chống rò rỉ thông tin chéo nhóm.",
          "Bổ sung cơ chế phân tích câu hỏi bị bỏ qua (phân biệt bỏ dở cuối bài với bỏ qua chọn lọc), bảo đảm tuyệt đối không trừ điểm năng lực khi điều dưỡng bỏ qua câu hỏi, đồng thời loại các bài trả lời dưới 50% khỏi trung bình tập thể để giữ độ tin cậy số liệu.",
          "Bổ sung cảnh báo sớm chất lượng câu hỏi khi có nhiều nhân sự bỏ qua chọn lọc hoặc phản hồi câu chưa rõ để Chủ dự án chủ động tinh chỉnh.",
        ],
      },
    ],
    challengesAndAdjustments: [
      "Ghi nhận hiện tượng một số tình huống cũ vẫn nhắc tên mô hình lý thuyết hoặc giả định thiết bị tự động chưa có tại phòng khám; đã tổ chức rà soát chuẩn hóa sạch 100% ngân hàng tình huống sang thao tác giao tiếp và phối hợp thực tế.",
      "Các bài khảo sát chỉ trả lời vài câu nếu gộp chung vào trung bình tập thể sẽ làm nhiễu bức tranh chung; đã áp dụng phân tầng 3 mức độ tin cậy (Cao / Trung bình / Thấp) và chỉ tổng hợp trung bình từ các bài đạt độ phủ tối thiểu 50%.",
      "Tối ưu hóa quy trình tổng hợp đánh giá sáng Thứ Hai sớm hơn (00:15 Thứ Hai) và tự động chấm bù đầy đủ 6/6 chuyên gia trong suốt cuối tuần để Chủ dự án luôn có dữ liệu trọn vẹn ngay đầu tuần mới.",
    ],
    lessonsAndNextWeekPlan: [
      "Bài học trọng tâm: Khi các điểm bất đồng giữa chuyên gia và lý do bỏ qua câu hỏi của điều dưỡng được lắng nghe một cách hệ thống, chất lượng bộ tình huống tăng lên rõ rệt và sát thực tiễn phòng khám hơn qua từng tuần.",
      "Kế hoạch tuần kế tiếp: Duy trì nhịp khảo sát cuối tuần ổn định, theo dõi hiệu quả các bài học PDCA đã đưa vào thực hành, đánh giá chuyển biến mức độ tham gia ở cả hai tập thể và tiếp tục ghi nhận nhật ký Đề án hằng tuần làm minh chứng liên tục.",
    ],
  },
};

function parseIsoDateUtc(isoDate: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function formatVnDateShort(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!m) return isoDate || "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatWeekDateRangeVn(weekKey: string): string {
  const start = parseIsoDateUtc(weekKey);
  if (!start) return weekKey;
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const startStr = `${pad(start.getUTCDate())}/${pad(start.getUTCMonth() + 1)}/${start.getUTCFullYear()}`;
  const endStr = `${pad(end.getUTCDate())}/${pad(end.getUTCMonth() + 1)}/${end.getUTCFullYear()}`;
  return `${startStr} – ${endStr}`;
}

export function getIsoWeekNumber(weekKey: string): number {
  const dt = parseIsoDateUtc(weekKey);
  if (!dt) return 1;
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function computeProjectWeekNumber(weekKey: string): number {
  const start = parseIsoDateUtc(PROJECT_START_WEEK_KEY);
  const target = parseIsoDateUtc(weekKey);
  if (!start || !target) return 1;
  const diffDays = Math.floor((target.getTime() - start.getTime()) / 86400000);
  return Math.max(1, Math.floor(diffDays / 7) + 1);
}

export function formatVnDateTime(input?: string | Date | null): string {
  if (!input) return "";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return String(input);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}`;
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function redactProtectedText(text: string, protectedIdentifiers: ProtectedIdentityList): string {
  let clean = text;
  const names = [...protectedIdentifiers.names]
    .map((n) => n.trim())
    .filter((n) => n.length >= 4)
    .sort((a, b) => b.length - a.length);
  for (const name of names) {
    clean = clean.replace(new RegExp(escapeRegExp(name), "gi"), "[Nhân sự ẩn danh]");
  }
  const emails = [...protectedIdentifiers.emails]
    .map((e) => e.trim())
    .filter((e) => e.length >= 5);
  for (const email of emails) {
    clean = clean.replace(new RegExp(escapeRegExp(email), "gi"), "[Email ẩn danh]");
  }
  const staffIds = [...protectedIdentifiers.staffIds]
    .map((id) => id.trim())
    .filter((id) => id.length >= 4 && !id.startsWith("__"));
  for (const id of staffIds) {
    clean = clean.replace(new RegExp(`\\b${escapeRegExp(id)}\\b`, "gi"), "[Mã ẩn danh]");
  }
  return clean;
}

/**
 * [QWEN3] Cổng kiểm toán ẩn danh tuyệt đối cho Nhật ký Đề án tuần:
 * Bảo đảm 0% họ tên nhân sự, địa chỉ email cá nhân hoặc mã nhân sự xuất hiện trong nhật ký minh chứng.
 */
export function auditProjectJournalPrivacy(
  journal: Omit<WeeklyProjectJournal, "privacyAudit"> | WeeklyProjectJournal,
  protectedIdentifiers: ProtectedIdentityList,
): ProjectJournalPrivacyAudit {
  const searchable = JSON.stringify({
    title: journal.title,
    projectPhase: journal.projectPhase,
    objectives: journal.objectives,
    activities: journal.activities,
    quantitativeHighlights: journal.quantitativeHighlights,
    challengesAndAdjustments: journal.challengesAndAdjustments,
    lessonsAndNextWeekPlan: journal.lessonsAndNextWeekPlan,
    ownerFieldNotes: journal.ownerFieldNotes,
  }).toLowerCase();

  const violations: string[] = [];

  for (const name of protectedIdentifiers.names) {
    const clean = name.trim().toLowerCase();
    if (clean.length >= 4 && searchable.includes(clean)) {
      violations.push("Phát hiện họ tên nhân sự trong nội dung Nhật ký Đề án.");
      break;
    }
  }

  for (const email of protectedIdentifiers.emails) {
    const clean = email.trim().toLowerCase();
    if (clean && searchable.includes(clean)) {
      violations.push("Phát hiện địa chỉ email cá nhân trong nội dung Nhật ký Đề án.");
      break;
    }
  }

  for (const id of protectedIdentifiers.staffIds) {
    const clean = id.trim().toLowerCase();
    if (clean.length >= 5 && !clean.startsWith("__") && searchable.includes(clean)) {
      violations.push("Phát hiện mã định danh nhân sự trong nội dung Nhật ký Đề án.");
      break;
    }
  }

  return {
    passed: violations.length === 0,
    violations,
    auditedAt: new Date().toISOString(),
  };
}

export function sanitizeProjectJournalForPrivacy(
  journal: WeeklyProjectJournal,
  protectedIdentifiers: ProtectedIdentityList,
): WeeklyProjectJournal {
  const cleanStr = (s: string) => redactProtectedText(s, protectedIdentifiers);
  const sanitized: WeeklyProjectJournal = {
    ...journal,
    title: cleanStr(journal.title),
    projectPhase: cleanStr(journal.projectPhase),
    objectives: journal.objectives.map(cleanStr),
    activities: journal.activities.map((g) => ({
      category: cleanStr(g.category),
      items: g.items.map(cleanStr),
    })),
    quantitativeHighlights: journal.quantitativeHighlights.map(cleanStr),
    challengesAndAdjustments: journal.challengesAndAdjustments.map(cleanStr),
    lessonsAndNextWeekPlan: journal.lessonsAndNextWeekPlan.map(cleanStr),
    ownerFieldNotes: cleanStr(journal.ownerFieldNotes),
  };
  sanitized.privacyAudit = auditProjectJournalPrivacy(sanitized, protectedIdentifiers);
  return sanitized;
}

function isDateWithinWeek(isoDate: string, weekKey: string): boolean {
  const start = parseIsoDateUtc(weekKey);
  const target = parseIsoDateUtc(isoDate);
  if (!start || !target) return false;
  const diffDays = Math.floor((target.getTime() - start.getTime()) / 86400000);
  return diffDays >= 0 && diffDays <= 6;
}

function computeCviStatsFromSurveys(surveys: CompetencySurvey[]): {
  passed: number;
  total: number;
  ratePercent: number | null;
} {
  let total = 0;
  let passed = 0;
  for (const sv of surveys) {
    if (!Array.isArray(sv.questions)) continue;
    for (const q of sv.questions) {
      if (!q?.cviAudit) continue;
      total += 1;
      if (q.cviAudit.passed || q.cviAudit.status === "passed" || q.cviAudit.manualDecision === "accepted") {
        passed += 1;
      }
    }
  }
  return {
    passed,
    total,
    ratePercent: total > 0 ? Math.round((passed / total) * 100) : null,
  };
}

function inferProjectPhase(projectWeekNumber: number): string {
  if (projectWeekNumber <= 1) {
    return "Giai đoạn 1 — Khởi động, Tạo đồng thuận & Khảo sát Năng lực Đợt 1";
  }
  if (projectWeekNumber <= 4) {
    return "Giai đoạn 2 — Chuẩn hóa Kiểm định Chuyên môn & Khép vòng Cải tiến PDCA";
  }
  if (projectWeekNumber <= 12) {
    return "Giai đoạn 3 — Đào tạo Chéo Đa vị trí, CSKH & Phát triển Bền vững";
  }
  return "Giai đoạn 4 — Chuẩn hóa Đội ngũ Điều dưỡng Hướng tới Mô hình Bệnh viện 2030";
}

function dedupeNonEmpty(items: string[], maxItems = 8): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

/**
 * [QWEN3] Tổng hợp tự động bản nháp Nhật ký Đề án cho tuần `weekKey` từ dữ liệu thực tế
 * (100% phi kỹ thuật, 100% ẩn danh nhân sự).
 */
export function buildWeeklyProjectJournalDraft(input: BuildProjectJournalInput): WeeklyProjectJournal {
  const {
    weekKey,
    ownerReport,
    teamReport,
    teamExternalReport,
    surveysInWeek,
    consentStats,
    practicalLessonsRegistry,
    projectDirection,
    weeklyHotspots,
    magazineIssues,
    protectedIdentifiers,
    existingJournal,
    generatedBy,
    preserveOwnerEdits = true,
  } = input;

  const nowIso = new Date().toISOString();
  const weekNumber = getIsoWeekNumber(weekKey);
  const projectWeekNumber =
    ownerReport?.phaseSnapshot?.projectWeekNumber || computeProjectWeekNumber(weekKey);
  const dateRangeLabel = formatWeekDateRangeVn(weekKey);
  const milestone = HISTORICAL_PROJECT_MILESTONES[weekKey] || null;

  // 1. Tính số liệu định lượng ẩn danh từ nguồn sự thật
  // Ưu tiên cohortBreakdown -> fallback tính trực tiếp từ ownerReport.staffProgress -> fallback từ surveysInWeek (khi tuần đang diễn ra)
  const internalCohort = ownerReport?.cohortBreakdown?.internal;
  const externalCohort = ownerReport?.cohortBreakdown?.external;

  const progressInternal = ownerReport?.staffProgress?.filter((sp) => !sp.isExternal) || [];
  const progressExternal = ownerReport?.staffProgress?.filter((sp) => sp.isExternal) || [];

  const surveysInternal = surveysInWeek.filter((sv) => !sv.staffId.startsWith("ext-"));
  const surveysExternal = surveysInWeek.filter((sv) => sv.staffId.startsWith("ext-"));

  const internalTotal =
    internalCohort?.totalTargetStaff ??
    (progressInternal.length > 0
      ? progressInternal.length
      : surveysInternal.length > 0
        ? surveysInternal.length
        : teamReport?.participationHeadline.totalTargetStaff ?? 0);
  const internalCompleted =
    internalCohort?.completedCount ??
    (progressInternal.length > 0
      ? progressInternal.filter((sp) => sp.statusThisWeek === "completed").length
      : surveysInternal.length > 0
        ? surveysInternal.filter((sv) => sv.status === "completed").length
        : teamReport?.collectiveMetrics?.completedCount ?? 0);
  const internalInProgress =
    internalCohort?.inProgressCount ??
    (progressInternal.length > 0
      ? progressInternal.filter((sp) => sp.statusThisWeek === "in_progress").length
      : surveysInternal.length > 0
        ? surveysInternal.filter((sv) => sv.status === "in_progress").length
        : teamReport?.collectiveMetrics?.inProgressCount ?? 0);
  const internalParticipated = internalCompleted + internalInProgress;
  const internalRatePercent =
    internalTotal > 0 ? Math.round((internalParticipated / internalTotal) * 100) : 0;

  const externalTotal =
    externalCohort?.totalTargetStaff ??
    (progressExternal.length > 0
      ? progressExternal.length
      : surveysExternal.length > 0
        ? surveysExternal.length
        : teamExternalReport?.participationHeadline.totalTargetStaff ?? 0);
  const externalCompleted =
    externalCohort?.completedCount ??
    (progressExternal.length > 0
      ? progressExternal.filter((sp) => sp.statusThisWeek === "completed").length
      : surveysExternal.length > 0
        ? surveysExternal.filter((sv) => sv.status === "completed").length
        : teamExternalReport?.collectiveMetrics?.completedCount ?? 0);
  const externalInProgress =
    externalCohort?.inProgressCount ??
    (progressExternal.length > 0
      ? progressExternal.filter((sp) => sp.statusThisWeek === "in_progress").length
      : surveysExternal.length > 0
        ? surveysExternal.filter((sv) => sv.status === "in_progress").length
        : teamExternalReport?.collectiveMetrics?.inProgressCount ?? 0);
  const externalParticipated = externalCompleted + externalInProgress;
  const externalRatePercent =
    externalTotal > 0 ? Math.round((externalParticipated / externalTotal) * 100) : 0;

  let highConfidenceCount = 0;
  let mediumConfidenceCount = 0;
  let lowConfidenceCount = 0;
  let expertEvaluatedCount = 0;
  let expertConsensusCount = 0;

  if (ownerReport?.staffProgress) {
    for (const sp of ownerReport.staffProgress) {
      if (sp.statusThisWeek === "not_started") continue;
      if (sp.confidenceLevel === "high") highConfidenceCount += 1;
      else if (sp.confidenceLevel === "medium") mediumConfidenceCount += 1;
      else if (sp.confidenceLevel === "low") lowConfidenceCount += 1;

      if (sp.consensusPercent !== null && sp.consensusPercent !== undefined) {
        expertEvaluatedCount += 1;
        if (sp.consensusPercent >= 80) {
          expertConsensusCount += 1;
        }
      }
    }
  }

  const cviStats = computeCviStatsFromSurveys(surveysInWeek);

  const lessons = practicalLessonsRegistry?.items || [];
  const practicalLessonsNewCount = lessons.filter(
    (item) => item.weekKey === weekKey || item.lastReinforcedWeekKey === weekKey,
  ).length;
  const practicalLessonsActiveCount = lessons.filter(
    (item) => item.status === "active" || item.status === "pinned",
  ).length;
  const practicalLessonsResolvedCount = lessons.filter(
    (item) => item.status === "resolved",
  ).length;

  const magazineIssuesInWeek = magazineIssues
    .filter((issue) => isDateWithinWeek(issue.publishDate, weekKey))
    .map((issue) => `Tập san Số ${String(issue.issueNumber).padStart(2, "0")}: ${issue.title}`);

  const consentRatePercent =
    consentStats.totalInvited > 0
      ? Math.round((consentStats.confirmedCount / consentStats.totalInvited) * 100)
      : null;

  const metrics: ProjectJournalMetrics = {
    consentConfirmedCount: consentStats.confirmedCount,
    consentTotalInvited: consentStats.totalInvited,
    consentRatePercent,
    internalParticipated,
    internalCompleted,
    internalTotal,
    internalRatePercent,
    externalParticipated,
    externalCompleted,
    externalTotal,
    externalRatePercent,
    highConfidenceCount,
    mediumConfidenceCount,
    lowConfidenceCount,
    cviPassedQuestions: cviStats.passed,
    cviTotalQuestions: cviStats.total,
    cviPassRatePercent: cviStats.ratePercent,
    expertConsensusCount,
    expertEvaluatedCount,
    expertConsensusRatePercent:
      expertEvaluatedCount > 0
        ? Math.round((expertConsensusCount / expertEvaluatedCount) * 100)
        : null,
    practicalLessonsNewCount,
    practicalLessonsActiveCount,
    practicalLessonsResolvedCount,
    magazineIssuesInWeek,
  };

  // 2. Xây dựng 6 mục nội dung phi kỹ thuật
  const projectPhase = milestone?.projectPhase || inferProjectPhase(projectWeekNumber);
  const title =
    milestone?.title ||
    `Nhật ký triển khai Tuần ${projectWeekNumber} Đề án (Tuần ${weekNumber} — ${dateRangeLabel})`;

  const objectives = milestone?.objectives
    ? [...milestone.objectives]
    : dedupeNonEmpty([
        `Triển khai đúng trọng tâm giai đoạn hiện tại: ${projectDirection.phaseFocus}`,
        "Duy trì nhịp khảo sát năng lực cuối tuần an toàn tâm lý, sát thực tiễn từng vị trí phòng khám ngoại trú.",
        "Chuyển hóa kết quả đánh giá từ Hội đồng 6 Chuyên gia và các vấn đề thực tế trong tuần thành bài học cải tiến PDCA cho kỳ kế tiếp.",
      ]);

  const activities: ProjectJournalActivityGroup[] = milestone?.activities
    ? milestone.activities.map((g) => ({ category: g.category, items: [...g.items] }))
    : [];

  if (!milestone) {
    const surveyItems: string[] = [];
    if (surveysInWeek.length > 0) {
      surveyItems.push(
        `Chuẩn bị và thẩm định bộ tình huống thực tế cho ${surveysInWeek.length} lượt khảo sát năng lực cuối tuần qua Hội đồng 6 Chuyên gia độc lập.`,
      );
    }
    if (internalParticipated > 0 || externalParticipated > 0) {
      surveyItems.push(
        `Tổ chức kỳ khảo sát cuối tuần cho Tập thể Điều dưỡng Nội bộ (${internalParticipated}/${internalTotal} tham gia) và Tập thể Ngoài phòng khám (${externalParticipated}/${externalTotal} tham gia).`,
      );
    }
    if (ownerReport) {
      surveyItems.push(
        "Tổng hợp 2 bảng đánh giá tuần (Bản quản trị Chủ dự án & Bản Thành quả Tập thể ẩn danh) qua Tổ Thẩm định 6 Chuyên gia.",
      );
    }
    if (surveyItems.length > 0) {
      activities.push({
        category: "Triển khai Khảo sát Năng lực & Thẩm định Chuyên môn",
        items: surveyItems,
      });
    }

    const pdcaItems: string[] = [];
    if (weeklyHotspots.length > 0) {
      pdcaItems.push(
        `Ghi nhận ${weeklyHotspots.length} tình huống thực tế phát sinh trong tuần tại phòng khám để chuyển hóa thành bài học rèn luyện nghiệp vụ.`,
      );
    }
    if (practicalLessonsNewCount > 0) {
      pdcaItems.push(
        `Tổng hợp và cập nhật ${practicalLessonsNewCount} bài học thực tiễn PDCA từ nhận định Hội đồng Chuyên gia vào kho tri thức của Đề án.`,
      );
    }
    if (magazineIssuesInWeek.length > 0) {
      pdcaItems.push(`Phát hành ấn phẩm học thuật định kỳ: ${magazineIssuesInWeek.join("; ")}.`);
    }
    if (pdcaItems.length > 0) {
      activities.push({
        category: "Cải tiến Thực tiễn (PDCA) & Đào tạo Liên tục",
        items: pdcaItems,
      });
    }

    if (activities.length === 0) {
      activities.push({
        category: "Duy trì Vận hành & Theo dõi Đề án",
        items: [
          "Duy trì theo dõi tiến độ triển khai Đề án, rà soát kế hoạch nhân sự và chuẩn bị nội dung chuyên môn cho kỳ khảo sát kế tiếp.",
        ],
      });
    }
  } else if (magazineIssuesInWeek.length > 0) {
    const alreadyMentioned = activities.some((g) =>
      g.items.some((it) => it.includes(magazineIssuesInWeek[0])),
    );
    if (!alreadyMentioned) {
      activities.push({
        category: "Ấn phẩm Học thuật Tập san Điều dưỡng",
        items: magazineIssuesInWeek.map((m) => `Phát hành và truyền thông ${m}.`),
      });
    }
  }

  // 3b. Điểm nhấn kết quả định lượng (100% ẩn danh)
  const quantitativeHighlights: string[] = [];
  if (consentStats.totalInvited > 0) {
    quantitativeHighlights.push(
      `Đồng thuận tham gia tự nguyện: ${consentStats.confirmedCount}/${consentStats.totalInvited} điều dưỡng xác nhận đồng thuận (${consentRatePercent}%).`,
    );
  }
  if (internalTotal > 0) {
    quantitativeHighlights.push(
      `Tập thể Điều dưỡng Nội bộ phòng khám: ${internalParticipated}/${internalTotal} tham gia (${internalRatePercent}%), trong đó ${internalCompleted} hoàn tất trọn vẹn.`,
    );
  }
  if (externalTotal > 0) {
    quantitativeHighlights.push(
      `Tập thể Điều dưỡng Ngoài phòng khám: ${externalParticipated}/${externalTotal} tham gia (${externalRatePercent}%), trong đó ${externalCompleted} hoàn tất trọn vẹn.`,
    );
  }
  if (cviStats.total > 0) {
    quantitativeHighlights.push(
      `Chất lượng bộ tình huống qua Hội đồng 6 Chuyên gia: ${cviStats.passed}/${cviStats.total} câu đạt chuẩn I-CVI (${cviStats.ratePercent}%).`,
    );
  }
  if (expertEvaluatedCount > 0) {
    quantitativeHighlights.push(
      `Đánh giá độc lập 6/6 Chuyên gia: ${expertConsensusCount}/${expertEvaluatedCount} hồ sơ đạt mức đồng thuận cao (${metrics.expertConsensusRatePercent}%).`,
    );
  }
  if (highConfidenceCount + mediumConfidenceCount + lowConfidenceCount > 0) {
    quantitativeHighlights.push(
      `Phân tầng độ tin cậy dữ liệu khảo sát: ${highConfidenceCount} bài độ tin cậy Cao, ${mediumConfidenceCount} bài Trung bình, ${lowConfidenceCount} bài Thấp (tự động lọc khỏi trung bình tập thể để chống nhiễu).`,
    );
  }
  if (practicalLessonsActiveCount > 0 || practicalLessonsResolvedCount > 0) {
    quantitativeHighlights.push(
      `Kho bài học thực tiễn PDCA: ${practicalLessonsActiveCount} bài học đang áp dụng (${practicalLessonsNewCount} bài cập nhật trong tuần), ${practicalLessonsResolvedCount} bài đã khép vòng cải thiện.`,
    );
  }
  if (teamReport?.collectiveStrengths?.length) {
    quantitativeHighlights.push(
      `Điểm sáng nổi bật của tập thể nội bộ: ${teamReport.collectiveStrengths.slice(0, 2).join("; ")}.`,
    );
  }

  // 4. Khó khăn, vướng mắc & Điều chỉnh (PDCA)
  const dynamicChallenges: string[] = [];
  if (ownerReport?.projectWideDisagreementInsights?.length) {
    for (const insight of ownerReport.projectWideDisagreementInsights.slice(0, 2)) {
      dynamicChallenges.push(
        `Ghi nhận vùng xám chuyên môn cần thống nhất quy trình (${insight.topic}): ${insight.remediationDirective}`,
      );
    }
  }
  if (ownerReport?.flaggedSkippedQuestions?.length) {
    dynamicChallenges.push(
      `Phát hiện ${ownerReport.flaggedSkippedQuestions.length} tình huống có tỷ lệ bỏ qua chọn lọc cao; đã đưa vào danh sách rà soát biên tập lại cho phù hợp thực tế.`,
    );
  }
  if (ownerReport?.anonymousFeedbacks?.length) {
    dynamicChallenges.push(
      `Tiếp nhận ${ownerReport.anonymousFeedbacks.length} góp ý ẩn danh từ đội ngũ điều dưỡng trong tuần để làm cơ sở điều chỉnh trải nghiệm Đề án.`,
    );
  }
  if (weeklyHotspots.length > 0) {
    dynamicChallenges.push(
      `Phản ánh thực tế vận hành trong tuần được đưa vào phân tích: ${weeklyHotspots.slice(0, 2).join("; ")}.`,
    );
  }

  const challengesAndAdjustments = dedupeNonEmpty([
    ...(milestone?.challengesAndAdjustments || []),
    ...dynamicChallenges,
  ]);
  if (challengesAndAdjustments.length === 0) {
    challengesAndAdjustments.push(
      "Chưa ghi nhận vướng mắc lớn phát sinh trong tuần; tiếp tục duy trì lắng nghe phản hồi ẩn danh từ đội ngũ điều dưỡng.",
    );
  }

  // 5. Bài học kinh nghiệm & Kế hoạch tuần tới
  const dynamicLessons: string[] = [];
  if (teamReport?.upcomingSupportFocus?.length) {
    dynamicLessons.push(
      `Trọng tâm bồi dưỡng chung tuần tới của tập thể nội bộ: ${teamReport.upcomingSupportFocus.slice(0, 2).join("; ")}.`,
    );
  }
  if (ownerReport?.nextWeekPriorities?.length) {
    for (const act of ownerReport.nextWeekPriorities.slice(0, 2)) {
      dynamicLessons.push(act);
    }
  }

  const lessonsAndNextWeekPlan = dedupeNonEmpty([
    ...(milestone?.lessonsAndNextWeekPlan || []),
    ...dynamicLessons,
  ]);
  if (lessonsAndNextWeekPlan.length === 0) {
    lessonsAndNextWeekPlan.push(
      "Tiếp tục duy trì chu trình khảo sát cuối tuần, cập nhật bài học thực tiễn PDCA và theo dõi sự tiến bộ bền vững của từng nhóm vị trí.",
    );
  }

  // Bảo toàn Ghi nhận Chủ dự án nếu tuần này đã có ghi chú tay
  const preservedOwnerNotes =
    preserveOwnerEdits && existingJournal?.ownerFieldNotes
      ? existingJournal.ownerFieldNotes
      : "";

  const draft: WeeklyProjectJournal = {
    id: `project-journal-${weekKey}`,
    weekKey,
    weekNumber,
    projectWeekNumber,
    dateRangeLabel,
    projectPhase,
    title,
    status: preserveOwnerEdits && existingJournal?.status === "finalized" ? "finalized" : "draft",
    objectives,
    activities,
    metrics,
    quantitativeHighlights: dedupeNonEmpty(quantitativeHighlights, 10),
    challengesAndAdjustments,
    lessonsAndNextWeekPlan,
    ownerFieldNotes: preservedOwnerNotes,
    privacyAudit: { passed: true, violations: [], auditedAt: nowIso },
    createdAt: existingJournal?.createdAt || nowIso,
    updatedAt: nowIso,
    finalizedAt: preserveOwnerEdits ? existingJournal?.finalizedAt ?? null : null,
    finalizedBy: preserveOwnerEdits ? existingJournal?.finalizedBy ?? null : null,
    generatedBy,
  };

  return sanitizeProjectJournalForPrivacy(draft, protectedIdentifiers);
}
