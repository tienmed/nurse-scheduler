import { AppShell } from "@/components/app-shell";
import { IssueEditor } from "@/components/magazine/issue-editor";
import { getAllMagazineIssues, createEmptyIssueTemplate } from "@/lib/magazine-data";
import { getUserContext, canEdit } from "@/lib/session";
import { AuthRequiredState } from "@/components/auth-required-state";

interface NewIssuePageProps {
  searchParams: Promise<{
    message?: string;
    error?: string;
  }>;
}

export default async function NewMagazineIssuePage({ searchParams }: NewIssuePageProps) {
  const { message, error } = await searchParams;
  const { authEnabled, user } = await getUserContext({ required: false });
  const editable = user ? canEdit(user.role) : true;

  if (authEnabled && !user) {
    return (
      <AppShell
        currentPath="/magazine"
        title="Soạn Số Tạp chí Mới"
        description="Khởi tạo số phát hành bản tin điều dưỡng ngoại trú mới với 5 chuyên mục chuẩn hóa."
        authEnabled={authEnabled}
        user={user}
        message={message}
        error={error}
      >
        <AuthRequiredState returnTo="/magazine/new" />
      </AppShell>
    );
  }

  const issues = getAllMagazineIssues();
  const nextNumber = issues.length > 0 ? Math.max(...issues.map((i) => i.issueNumber)) + 1 : 1;
  const newTemplate = createEmptyIssueTemplate(nextNumber);

  return (
    <AppShell
      currentPath="/magazine"
      title={`Soạn Số Tạp chí Mới #${nextNumber}`}
      description="Biên tập bản tin chuyên ngành điều dưỡng định kỳ 2 tuần/lần, kiểm tra trích dẫn pháp lý và bài báo khoa học."
      authEnabled={authEnabled}
      user={user}
      message={message}
      error={error}
    >
      <IssueEditor initialIssue={newTemplate} />
    </AppShell>
  );
}
