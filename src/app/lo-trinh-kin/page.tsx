import { redirect } from "next/navigation";
import { getProjectOwnerContext } from "@/lib/session";
import { getRoadmapDashboardData } from "@/lib/roadmap-store";
import { RoadmapAdvisorConsole } from "@/components/roadmap-advisor/roadmap-advisor-console";

export const dynamic = "force-dynamic";

/**
 * [QWEN3] Trang Quản trị Lộ trình Kín & Email Cá nhân hóa AI (/lo-trinh-kin)
 * Chỉ duy nhất Chủ trì dự án được phép truy cập; mọi tài khoản khác tự động chuyển về trang chủ.
 */
export default async function HiddenRoadmapPage() {
  const ctx = await getProjectOwnerContext();
  if (!ctx.allowed) {
    redirect("/");
  }

  const data = await getRoadmapDashboardData();
  const senderEmail = process.env.SMTP_USER_NV || "nghiepvupk@pnt.edu.vn";

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-slate-100 py-6 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <RoadmapAdvisorConsole
          initialProfiles={data.profiles}
          staffList={data.staffList}
          ownerEmail={ctx.user.email}
          senderEmail={senderEmail}
        />
      </div>
    </main>
  );
}
