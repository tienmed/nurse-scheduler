import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { IssueDetailViewer } from "@/components/magazine/issue-detail-viewer";
import { getMagazineIssueById } from "@/lib/magazine-data";
import { renderMagazineEmailHtml } from "@/lib/magazine-template";
import { getUserContext, canEdit } from "@/lib/session";

interface IssueDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    message?: string;
    error?: string;
  }>;
}

export default async function MagazineIssueDetailPage({
  params,
  searchParams,
}: IssueDetailPageProps) {
  const { id } = await params;
  const { message, error } = await searchParams;
  const { authEnabled, user } = await getUserContext({ required: false });
  const editable = user ? canEdit(user.role) : true;

  const issue = getMagazineIssueById(id);

  if (!issue || (!editable && issue.status !== "published")) {
    notFound();
  }

  const rawHtml = renderMagazineEmailHtml(issue);

  return (
    <AppShell
      currentPath="/magazine"
      title={`Tạp chí Số ${issue.issueNumber} - ${issue.title}`}
      description="Xem trước Live Preview, kiểm tra trích dẫn khoa học chính thống và phát hành bản tin tới đội ngũ điều dưỡng ngoại trú."
      authEnabled={authEnabled}
      user={user}
      message={message}
      error={error}
    >
      <IssueDetailViewer issue={issue} rawHtml={rawHtml} canEdit={editable} />
    </AppShell>
  );
}
