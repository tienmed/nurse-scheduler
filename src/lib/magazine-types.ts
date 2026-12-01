/**
 * Định nghĩa kiểu dữ liệu cho phân hệ Tạp chí Chuyên ngành Điều dưỡng Ngoại trú
 * Chu kỳ phát hành: 2 tuần/lần (Bi-weekly E-Bulletin)
 */

export interface Citation {
  title: string;
  source: string; // VD: Bộ Y tế, PubMed, Cục Quản lý Khám chữa bệnh
  docNumberOrDoi: string; // VD: Thông tư 32/2023/TT-BYT, DOI: 10.1097/NCQ.0000000000000720
  issueDate?: string;
  url?: string;
  summaryNote?: string;
}

export interface CommunicationScript {
  situation: string; // Bối cảnh tình huống cụ thể (VD: Khách hàng bức xúc chờ lâu / Bàn giao ca liên khoa)
  avoidPhrase?: string; // Cách nói hoặc phản ứng nên tránh (tùy chọn)
  suggestedScript: string; // Mẫu câu giao tiếp / Kịch bản ứng xử gợi ý áp dụng ngay
  note?: string; // Lưu ý thái độ, ngôn ngữ cơ thể hoặc nguyên tắc phối hợp (VD: AIDET, SBAR)
}

export interface MagazineArticle {
  id: string;
  title: string;
  subtitle?: string;
  authorOrCurator?: string;
  summary: string;
  content: string[]; // Các đoạn văn nội dung
  communicationScripts?: CommunicationScript[]; // Hộp "Mẫu câu & Kịch bản ứng xử gợi ý" (Kỹ năng mềm / Giao tiếp)
  keyTakeaways: string[]; // Hộp "Điểm cốt lõi cho Điều dưỡng Ngoại trú"
  citations: Citation[]; // Danh sách trích dẫn chính thống
  badge?: string; // Nhãn nổi bật (VD: "Quy định mới", "Thực hành chuẩn", "Kỹ năng mềm / Giao tiếp", "Phối hợp Liên đơn vị")
}

export type SectionCategory =
  | "policy"      // 1. Tiêu điểm Chính sách & Pháp lý (BYT, BHYT)
  | "clinical"    // 2. Thực hành Lâm sàng & Kỹ thuật Điều dưỡng Ngoại trú
  | "evidence"    // 3. Điểm tin Nghiên cứu & Y học chứng cứ (EBN)
  | "casestudy"   // 4. Tình huống lâm sàng & Bài học thực tế
  | "qa_survey";  // 5. Góc Hỏi - Đáp & Khảo sát nhanh chuyên môn

export interface MagazineSection {
  id: string;
  category: SectionCategory;
  order: number;
  title: string;
  subtitle: string;
  iconName: string;
  articles: MagazineArticle[];
}

export type IssueStatus = "draft" | "published" | "archived";

export interface MagazineIssue {
  id: string;
  issueNumber: number; // Số kỳ: 1, 2, 3...
  volume: number; // Năm phát hành: 1 (2026)
  cycle: string; // "Kỳ 1 - Tháng 12/2026", "2 tuần/lần"
  title: string;
  theme: string; // Chủ đề trọng tâm của số này
  publishDate: string; // Định dạng YYYY-MM-DD
  editorInChief: string; // Trưởng ban biên tập (VD: Điều dưỡng Trưởng)
  summary: string;
  sections: MagazineSection[];
  status: IssueStatus;
  sentAt?: string;
  recipientCount?: number;
  testSentAt?: string;
}

export interface SendMagazinePayload {
  issueId: string;
  isTest: boolean;
  testEmail?: string;
  additionalEmails?: string[];
  includeStaffSheet?: boolean;
  customNote?: string;
}

export interface SendResult {
  success: boolean;
  message: string;
  recipientCount: number;
  sentAt: string;
  errors?: string[];
}

export type FeedbackType = "helpful" | "applied" | "needs_more" | "quick_star";

export interface MagazineFeedback {
  id: string;
  timestamp: string; // ISO string
  issueId: string;
  issueNumber: number;
  articleId: string;
  articleTitle: string;
  rating: number; // 1 đến 5 sao
  feedbackType: FeedbackType;
  staffEmail?: string;
  staffName?: string;
  comment?: string;
}

export interface ArticleAnalytics {
  articleId: string;
  articleTitle: string;
  sectionTitle: string;
  totalRatings: number;
  averageRating: number;
  helpfulCount: number;
  appliedCount: number;
  needsMoreCount: number;
  comments: { text: string; staffName?: string; staffEmail?: string; timestamp: string }[];
}

export interface MagazineIssueAnalytics {
  issueId: string;
  issueNumber: number;
  issueTitle: string;
  totalFeedbackCount: number;
  averageRating: number;
  articles: ArticleAnalytics[];
}

