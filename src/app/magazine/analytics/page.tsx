import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  HeartHandshake,
  MessageSquare,
  Sparkles,
  Star,
  ThumbsUp,
  TrendingUp,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SurfaceSection } from "@/components/surface-section";
import { Pill } from "@/components/pill";
import { getMagazineAnalytics, getAllMagazineFeedbacks } from "@/lib/magazine-feedback";
import { getUserContext } from "@/lib/session";

interface AnalyticsPageProps {
  searchParams: Promise<{
    issueId?: string;
    message?: string;
    error?: string;
  }>;
}

export default async function MagazineAnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const { issueId, message, error } = await searchParams;
  const { authEnabled, user } = await getUserContext({ required: false });

  const analyticsList = await getMagazineAnalytics(issueId);
  const currentAnalytics = analyticsList[0];
  const allFeedbacks = await getAllMagazineFeedbacks();

  const totalFeedbacks = allFeedbacks.length;
  const avgTotalRating =
    totalFeedbacks > 0
      ? (allFeedbacks.reduce((sum, f) => sum + f.rating, 0) / totalFeedbacks).toFixed(1)
      : "5.0";
  const appliedCount = allFeedbacks.filter((f) => f.feedbackType === "applied").length;
  const helpfulCount = allFeedbacks.filter((f) => f.feedbackType === "helpful").length;
  const feedbacksWithComment = allFeedbacks.filter((f) => f.comment && f.comment.trim().length > 0);

  return (
    <AppShell
      currentPath="/magazine"
      title="Báo cáo Tổng hợp Đánh giá & Tương tác Tạp chí"
      description="Thống kê số lượt đánh giá 1-chạm từ email, điểm chất lượng trung bình bài báo và tổng hợp phản hồi lâm sàng lưu trữ trên Google Sheet."
      authEnabled={authEnabled}
      user={user}
      message={message}
      error={error}
    >
      <div className="space-y-6">
        {/* Header navigation bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/magazine"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-teal-600" />
                Báo Cáo Tương Tác & Chất Lượng Bản Tin
              </h1>
              <p className="text-xs text-slate-500">
                Đồng bộ hai chiều với Google Sheets tab <code className="font-mono text-teal-600">magazine_feedback</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/magazine/${currentAnalytics?.issueId || "issue-01-2026"}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 shadow-sm"
            >
              Xem Số Báo Hiện Tại
            </Link>
          </div>
        </div>

        {/* 4 Thẻ chỉ số tổng hợp */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Tổng lượt đánh giá</span>
              <Users className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{totalFeedbacks}</div>
            <div className="text-xs text-teal-600 mt-1 font-medium">Tương tác 1-chạm từ Email</div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Điểm hài lòng TB</span>
              <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-1">
              {avgTotalRating} <span className="text-sm font-normal text-slate-400">/ 5.0</span>
            </div>
            <div className="text-xs text-amber-600 mt-1 font-medium">Đánh giá chất lượng bài báo</div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Đã áp dụng lâm sàng</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{appliedCount}</div>
            <div className="text-xs text-emerald-600 mt-1 font-medium">Lượt xác nhận áp dụng thực tế</div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Đóng góp ý kiến</span>
              <MessageSquare className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{feedbacksWithComment.length}</div>
            <div className="text-xs text-indigo-600 mt-1 font-medium">Góp ý chuyên môn chi tiết</div>
          </div>
        </div>

        {/* Danh sách Bảng đánh giá chi tiết theo từng bài báo */}
        {currentAnalytics && (
          <SurfaceSection
            title={`Bảng Điểm Chất Lượng Từng Bài Báo - Số ${currentAnalytics.issueNumber}`}
            description="Phân tích mức độ hữu ích, số lượt xác nhận đã áp dụng lâm sàng và điểm trung bình cho từng bài viết trong số báo."
          >
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentAnalytics.articles.map((art) => (
                <div key={art.articleId} className="py-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-semibold text-teal-600 uppercase tracking-wider">
                        {art.sectionTitle}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {art.articleTitle}
                      </h4>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-center">
                      <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded text-xs font-bold text-amber-800 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {art.averageRating} / 5
                      </div>
                      <span className="text-xs text-slate-500 font-medium">
                        {art.totalRatings} lượt đánh giá
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      👍 Rất hữu ích: <strong>{art.helpfulCount}</strong>
                    </span>
                    <span className="flex items-center gap-1 text-teal-600 font-medium">
                      💡 Đã áp dụng lâm sàng: <strong>{art.appliedCount}</strong>
                    </span>
                    <span className="flex items-center gap-1 text-amber-600 font-medium">
                      📝 Cần bổ sung thêm: <strong>{art.needsMoreCount}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceSection>
        )}

        {/* Danh sách Ý kiến Đóng góp & Phản hồi Chi tiết */}
        <SurfaceSection
          title="Ý Kiến Đóng Góp & Phản Hồi Lâm Sàng Từ Điều Dưỡng"
          description="Các câu hỏi, chia sẻ kinh nghiệm xử trí ca bệnh ngoại trú và đóng góp xây dựng chuyên môn của điều dưỡng viên gửi về qua bản tin."
        >
          {feedbacksWithComment.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Chưa có ý kiến đóng góp dạng văn bản nào. Khi điều dưỡng viên gửi nhận xét từ bản tin email, nội dung sẽ tự động xuất hiện tại đây và ghi nhận vào Google Sheet.
            </div>
          ) : (
            <div className="space-y-3">
              {feedbacksWithComment.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {fb.staffName || fb.staffEmail || "Điều dưỡng viên (Ẩn danh)"}
                    </span>
                    <span className="text-slate-400">{new Date(fb.timestamp).toLocaleString("vi-VN")}</span>
                  </div>
                  <div className="text-xs text-teal-600 font-semibold">
                    Đánh giá bài: {fb.articleTitle} ({fb.rating} sao)
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 italic bg-white dark:bg-slate-900 p-2.5 rounded border border-slate-100 dark:border-slate-800">
                    &ldquo;{fb.comment}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          )}
        </SurfaceSection>
      </div>
    </AppShell>
  );
}
