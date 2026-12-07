import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  MailCheck,
  PlusCircle,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Pill } from "@/components/pill";
import { SurfaceSection } from "@/components/surface-section";
import {
  formatVietnamDateShort,
  getAllMagazineIssues,
  getLatestPublishedMagazineIssue,
} from "@/lib/magazine-data";
import { getUserContext } from "@/lib/session";
import { canEdit } from "@/lib/session";

interface MagazinePageProps {
  searchParams: Promise<{
    message?: string;
    error?: string;
  }>;
}

export default async function MagazinePage({ searchParams }: MagazinePageProps) {
  const { message, error } = await searchParams;
  const { authEnabled, user } = await getUserContext({ required: false });
  const editable = user ? canEdit(user.role) : true;
  const allIssues = getAllMagazineIssues();
  const visibleIssues = editable
    ? [...allIssues].sort((a, b) => {
        if (a.status === "published" && b.status !== "published") return -1;
        if (a.status !== "published" && b.status === "published") return 1;
        return a.status === "published"
          ? b.issueNumber - a.issueNumber
          : a.issueNumber - b.issueNumber;
      })
    : allIssues.filter((i) => i.status === "published");
  const latestPublished = getLatestPublishedMagazineIssue(allIssues) || visibleIssues[0];

  const totalIssues = visibleIssues.length;
  const publishedIssues = visibleIssues.filter((i) => i.status === "published").length;
  const draftIssues = visibleIssues.filter((i) => i.status === "draft").length;
  const totalArticles = visibleIssues.reduce(
    (acc, issue) => acc + issue.sections.reduce((sAcc, sec) => sAcc + sec.articles.length, 0),
    0
  );

  return (
    <AppShell
      currentPath="/magazine"
      title="Tạp chí Chuyên ngành Điều dưỡng Ngoại trú"
      description="Bản tin chuyên ngành phát hành định kỳ 2 tuần/lần qua email HTML chuẩn hóa: Cập nhật văn bản BYT, quy định BHYT, y học chứng cứ PubMed và thực hành lâm sàng ngoại trú."
      authEnabled={authEnabled}
      user={user}
      message={message}
      error={error}
    >
      <div className="space-y-6">
        {/* Banner Giới thiệu Nổi bật */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-950 p-6 md:p-8 text-white shadow-xl border border-teal-800/50">
          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-300 border border-teal-500/30">
              <Sparkles className="h-3.5 w-3.5 text-teal-400" />
              NurseFlow Nursing Bi-Weekly E-Bulletin &bull; Phát hành 2 tuần/lần
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white leading-tight">
              Bản Tin Y Khoa & Thực Hành Điều Dưỡng Ngoại Trú
            </h1>

            <p className="text-sm md:text-base text-teal-100/90 leading-relaxed">
              Kênh thông tin chính thống dành riêng cho đội ngũ Điều dưỡng hoạt động tại phòng khám ngoại trú. Mọi bài viết, hướng dẫn thực hành và quy trình chuyên môn đều được đối soát và trích dẫn trực tiếp từ Cổng thông tin Bộ Y tế, quy định BHYT và các tạp chí y khoa quốc tế có chỉ số DOI (PubMed, AJN).
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/magazine/${latestPublished?.id || "issue-01-2026"}`}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2.5 text-sm font-bold text-teal-950 shadow-lg shadow-teal-500/25 transition-all hover:bg-teal-400 hover:scale-[1.02]"
              >
                <Eye className="h-4 w-4" />
                Xem Số Mới Nhất (Issue #{latestPublished?.issueNumber || 1})
              </Link>

              <Link
                href="/magazine/analytics"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-800/80 px-4 py-2.5 text-sm font-semibold text-teal-100 border border-teal-700/60 transition-all hover:bg-teal-700 hover:scale-[1.02]"
              >
                <BarChart3 className="h-4 w-4 text-teal-300" />
                Báo Cáo Tương Tác &amp; Đánh Giá
              </Link>

              {editable && (
                <Link
                  href="/magazine/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm border border-white/20 transition-all hover:bg-white/20 hover:scale-[1.02]"
                >
                  <PlusCircle className="h-4 w-4 text-teal-300" />
                  Soạn Số Mới
                </Link>
              )}
            </div>
          </div>

          <div className="absolute -right-8 -bottom-8 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
        </div>

        {/* Thống kê Tổng quan */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>Tổng số kỳ</span>
              <BookOpen className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{totalIssues}</div>
            <div className="text-xs text-teal-600 dark:text-teal-400 mt-1 font-medium">
              {publishedIssues} số đã phát hành{editable && draftIssues > 0 ? ` • ${draftIssues} số dự thảo` : ""}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>Chu kỳ phát hành</span>
              <Clock className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">2 tuần/lần</div>
            <div className="text-xs text-slate-500 mt-1">Gửi định kỳ qua Email HTML</div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>Chuyên mục chuẩn</span>
              <FileText className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">5 Chuyên mục</div>
            <div className="text-xs text-slate-500 mt-1">{totalArticles} bài viết chuyên khảo</div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>Chuẩn Trích dẫn</span>
              <ShieldCheck className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">100% Chính thống</div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">BYT, BHYT & PubMed DOI</div>
          </div>
        </div>

        {/* Danh sách các Số Tạp chí (Archive) */}
        <SurfaceSection
          title="Lịch sử Ấn phẩm & Các Số Phát hành"
          description="Danh mục các số bản tin chuyên ngành điều dưỡng 2 tuần/lần đã phát hành hoặc đang ở chế độ bản nháp."
          action={
            editable ? (
              <Link
                href="/magazine/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-500 transition-colors"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Tạo Số Mới
              </Link>
            ) : undefined
          }
        >
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleIssues.map((issue) => {
              const isPublished = issue.status === "published";
              const articleCount = issue.sections.reduce((acc, sec) => acc + sec.articles.length, 0);

              return (
                <div
                  key={issue.id}
                  className="group flex flex-col md:flex-row md:items-center justify-between gap-4 py-5 transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30 px-2 rounded-xl"
                >
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded border border-teal-200 dark:border-teal-900">
                        Số {issue.issueNumber} &bull; Vol.{issue.volume}
                      </span>

                      <Pill tone={isPublished ? "emerald" : "amber"}>
                        {isPublished ? "Đã phát hành" : "Bản nháp"}
                      </Pill>

                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatVietnamDateShort(issue.publishDate)}
                      </span>

                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {issue.cycle}
                      </span>
                    </div>

                    <h2 className="text-base md:text-lg font-bold text-slate-900 dark:text-white group-hover:text-teal-600 transition-colors">
                      <Link href={`/magazine/${issue.id}`}>{issue.title}</Link>
                    </h2>

                    <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {issue.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>🏛️ Chủ đề: <strong className="text-slate-700 dark:text-slate-200">{issue.theme}</strong></span>
                      <span>&bull;</span>
                      <span>📑 {articleCount} bài viết / 5 chuyên mục</span>
                      {issue.recipientCount && (
                        <>
                          <span>&bull;</span>
                          <span className="flex items-center gap-1 text-teal-600 dark:text-teal-400 font-medium">
                            <MailCheck className="h-3.5 w-3.5" />
                            Đã gửi {issue.recipientCount} người
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                    <Link
                      href={`/magazine/${issue.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5 text-teal-600" />
                      Live Preview & Gửi
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceSection>
      </div>
    </AppShell>
  );
}
