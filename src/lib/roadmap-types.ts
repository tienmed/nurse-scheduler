/**
 * [QWEN3] Kiểu dữ liệu cho Module Quản trị Lộ trình Kín & Email Cá nhân hóa AI (chỉ Chủ trì dự án truy cập).
 */

export type RoadmapTrackGroup =
  | "senior-advisor"      // ĐD thâm niên sắp nghỉ hưu (ĐD Tú Trang)
  | "management-bhyt"     // Định hướng quản lý từ mảng BHYT (ĐD Nghĩa)
  | "management-vtyt"     // Định hướng quản lý 2027 từ mảng VTYT thủ thuật (ĐD Hạnh)
  | "floor2-multiskill"   // Nhóm đa vị trí Lầu 2 / KSK (6 vị trí chuẩn)
  | "custom";             // Nhân sự khác Chủ trì muốn theo dõi riêng

export type RoadmapReadinessLevel = "thap" | "trung_binh" | "cao";

export type RoadmapEmailMode = "initial-survey" | "followup-guidance";

export type RoadmapEmailLogStatus = "draft" | "sent" | "failed";

export interface RoadmapProfile {
  id: string;
  staffId: string;
  staffName: string;
  staffEmail: string;
  trackGroup: RoadmapTrackGroup;
  trackLabel: string;
  /** Mục tiêu lộ trình ẩn (TUYỆT ĐỐI không tiết lộ cho điều dưỡng) */
  hiddenGoal: string;
  /** Giai đoạn hiện tại trên lộ trình (< 90 ngày / Chặng 1-2-3 / 2027) */
  currentStage: string;
  /** Bước đệm kế tiếp Chủ trì muốn dẫn dắt khéo qua email */
  nextStepHint: string;
  /** Danh sách từ khóa cấm xuất hiện trong email gửi đi */
  forbiddenKeywords: string[];
  /** Ghi chú nội dung trả lời khảo sát / email phản hồi mới nhất của điều dưỡng */
  latestSurveyNotes: string;
  /** Ghi chú tiến trình theo dõi thực tế của Chủ trì */
  progressNotes: string;
  updatedAt: string;
}

export interface RoadmapAdvisorAnalysis {
  readiness: RoadmapReadinessLevel;
  signalsDetected: string[];
  psychologicalRisks: string[];
  recommendedNextStep: string;
  toneGuidance: string;
  generatedBy: "qwen3-local" | "gemma4-local" | "fallback-template";
  analyzedAt: string;
}

export interface RoadmapEmailLog {
  id: string;
  profileId: string;
  staffId: string;
  staffName: string;
  staffEmail: string;
  mode: RoadmapEmailMode;
  status: RoadmapEmailLogStatus;
  subject: string;
  bodyText: string;
  advisorAnalysis: RoadmapAdvisorAnalysis | null;
  leakWarnings: string[];
  sentBy: string;
  messageId: string;
  sentDeletedFromMailbox: boolean;
  mailboxPurgeNote: string;
  createdAt: string;
  sentAt: string;
}

export interface StaffSurveyDigest {
  completedSurveysCount: number;
  latestWeekKey: string | null;
  latestCompletedAt: string | null;
  weakDomains: string[];
  aiInsightManager: string;
  recentAnswersSummary: string;
}

export interface RoadmapProfileView extends RoadmapProfile {
  surveyDigest: StaffSurveyDigest;
  recentLogs: RoadmapEmailLog[];
}
