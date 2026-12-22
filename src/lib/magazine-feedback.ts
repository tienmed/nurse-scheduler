import fs from "fs";
import path from "path";
import { SHEET_NAMES, SHEET_HEADERS } from "@/lib/constants";
import { createGoogleSheetsClient, ensureSheetTabExists } from "@/lib/sheet-transport";
import type { MagazineFeedback, MagazineIssueAnalytics, ArticleAnalytics } from "@/lib/magazine-types";
import { getAllMagazineIssues } from "@/lib/magazine-data";

const DATA_DIR = path.join(process.cwd(), "data");
const FEEDBACKS_FILE = path.join(DATA_DIR, "magazine-feedbacks.json");

/**
 * Đọc toàn bộ phản hồi từ file JSON cục bộ
 */
export function getLocalFeedbacks(): MagazineFeedback[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(FEEDBACKS_FILE)) {
      fs.writeFileSync(FEEDBACKS_FILE, JSON.stringify([], null, 2), "utf8");
      return [];
    }
    const content = fs.readFileSync(FEEDBACKS_FILE, "utf8");
    const data = JSON.parse(content) as MagazineFeedback[];
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn("⚠️ [MagazineFeedback] Lỗi khi đọc file feedback cục bộ:", err);
    return [];
  }
}

/**
 * Lưu phản hồi vào file JSON cục bộ
 */
function saveLocalFeedback(feedback: MagazineFeedback) {
  try {
    const list = getLocalFeedbacks();
    // Cập nhật nếu đã có cùng id, hoặc thêm mới
    const idx = list.findIndex((f) => f.id === feedback.id);
    if (idx >= 0) {
      list[idx] = feedback;
    } else {
      list.push(feedback);
    }
    fs.writeFileSync(FEEDBACKS_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch (err) {
    console.error("❌ [MagazineFeedback] Lỗi ghi file feedback cục bộ:", err);
  }
}

/**
 * Đảm bảo sheet magazine_feedback đã tồn tại với dòng tiêu đề chuẩn
 */
async function ensureFeedbackSheetExists(client: NonNullable<ReturnType<typeof createGoogleSheetsClient>>) {
  try {
    const created = await ensureSheetTabExists(client, {
      title: SHEET_NAMES.magazineFeedback,
      headers: SHEET_HEADERS.magazineFeedback,
      valueInputOption: "USER_ENTERED",
      gridProperties: { rowCount: 1000, columnCount: 15 },
    });
    if (created) {
      console.log(`✅ [GoogleSheets] Đã khởi tạo tab ${SHEET_NAMES.magazineFeedback} với headers.`);
    }
  } catch (err: unknown) {
    console.warn("⚠️ [GoogleSheets] Không thể kiểm tra/tạo sheet feedback:", err instanceof Error ? err.message : err);
  }
}

/**
 * Ghi nhận một lượt đánh giá bài báo:
 * 1. Lưu ngay vào local JSON để đảm bảo độ trễ < 50ms
 * 2. Ghi bất đồng bộ vào Google Sheet tab magazine_feedback
 */
export async function recordMagazineFeedback(feedback: MagazineFeedback): Promise<{ success: boolean; syncedToSheet: boolean }> {
  // 1. Luôn lưu vào local file
  saveLocalFeedback(feedback);

  // 2. Đồng bộ Google Sheets
  let syncedToSheet = false;
  try {
    const client = createGoogleSheetsClient();
    if (client) {
      const { sheets, spreadsheetId } = client;
      await ensureFeedbackSheetExists(client);

      const row = [
        feedback.id,
        feedback.timestamp,
        feedback.issueId,
        feedback.issueNumber,
        feedback.articleId,
        feedback.articleTitle,
        feedback.rating,
        feedback.feedbackType,
        feedback.staffEmail || "",
        feedback.staffName || "",
        feedback.comment || "",
      ];

      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${SHEET_NAMES.magazineFeedback}!A1`,
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
        requestBody: {
          values: [row],
        },
      });
      syncedToSheet = true;
      console.log(`📊 [GoogleSheets] Đã ghi nhận đánh giá "${feedback.articleTitle}" (${feedback.rating} sao) vào sheet.`);
    }
  } catch (err: any) {
    console.warn("⚠️ [GoogleSheets] Không thể ghi feedback vào Google Sheet, đã lưu local:", err?.message);
  }

  return { success: true, syncedToSheet };
}

/**
 * Đọc toàn bộ feedback từ Google Sheets (với fallback local)
 */
export async function getAllMagazineFeedbacks(): Promise<MagazineFeedback[]> {
  const localList = getLocalFeedbacks();
  const client = createGoogleSheetsClient();

  if (!client) {
    return localList;
  }

  try {
    const { sheets, spreadsheetId } = client;
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${SHEET_NAMES.magazineFeedback}!A2:K`,
    });

    const rows = res.data.values || [];
    if (rows.length === 0) {
      return localList;
    }

    const sheetFeedbacks: MagazineFeedback[] = rows.map((r, idx) => ({
      id: r[0] || `fb-${idx}`,
      timestamp: r[1] || new Date().toISOString(),
      issueId: r[2] || "",
      issueNumber: Number(r[3] || 1),
      articleId: r[4] || "",
      articleTitle: r[5] || "",
      rating: Number(r[6] || 5),
      feedbackType: (r[7] as any) || "quick_star",
      staffEmail: r[8] || undefined,
      staffName: r[9] || undefined,
      comment: r[10] || undefined,
    }));

    // Hợp nhất các bản ghi mới từ local
    const map = new Map<string, MagazineFeedback>();
    sheetFeedbacks.forEach((f) => map.set(f.id, f));
    localList.forEach((f) => {
      if (!map.has(f.id)) {
        map.set(f.id, f);
      }
    });

    return Array.from(map.values());
  } catch (err) {
    console.warn("⚠️ [GoogleSheets] Lỗi đọc feedback từ Sheets, sử dụng local:", err);
    return localList;
  }
}

/**
 * Phân tích và tổng hợp số liệu báo cáo cho một hoặc tất cả các số tạp chí
 */
export async function getMagazineAnalytics(issueId?: string): Promise<MagazineIssueAnalytics[]> {
  const issues = getAllMagazineIssues();
  const allFeedbacks = await getAllMagazineFeedbacks();

  const targetIssues = issueId ? issues.filter((i) => i.id === issueId) : issues;

  return targetIssues.map((issue) => {
    const issueFeedbacks = allFeedbacks.filter((f) => f.issueId === issue.id || f.issueNumber === issue.issueNumber);
    const totalCount = issueFeedbacks.length;
    const avgRating = totalCount > 0 ? issueFeedbacks.reduce((sum, f) => sum + f.rating, 0) / totalCount : 5;

    // Tổng hợp từng bài viết
    const articlesMap = new Map<string, ArticleAnalytics>();

    issue.sections.forEach((sec) => {
      sec.articles.forEach((art) => {
        articlesMap.set(art.id, {
          articleId: art.id,
          articleTitle: art.title,
          sectionTitle: sec.title,
          totalRatings: 0,
          averageRating: 5,
          helpfulCount: 0,
          appliedCount: 0,
          needsMoreCount: 0,
          comments: [],
        });
      });
    });

    issueFeedbacks.forEach((fb) => {
      const art = articlesMap.get(fb.articleId);
      if (art) {
        art.totalRatings++;
        if (fb.feedbackType === "helpful") art.helpfulCount++;
        if (fb.feedbackType === "applied") art.appliedCount++;
        if (fb.feedbackType === "needs_more") art.needsMoreCount++;
        if (fb.comment && fb.comment.trim().length > 0) {
          art.comments.push({
            text: fb.comment,
            staffName: fb.staffName,
            staffEmail: fb.staffEmail,
            timestamp: fb.timestamp,
          });
        }
      }
    });

    // Tính điểm trung bình cho từng bài
    const articles = Array.from(articlesMap.values()).map((art) => {
      const artFeedbacks = issueFeedbacks.filter((f) => f.articleId === art.articleId);
      const artAvg =
        artFeedbacks.length > 0
          ? artFeedbacks.reduce((s, f) => s + f.rating, 0) / artFeedbacks.length
          : 5;
      return {
        ...art,
        averageRating: Number(artAvg.toFixed(1)),
      };
    });

    return {
      issueId: issue.id,
      issueNumber: issue.issueNumber,
      issueTitle: issue.title,
      totalFeedbackCount: totalCount,
      averageRating: Number(avgRating.toFixed(1)),
      articles,
    };
  });
}
