import Link from "next/link";
import { LogOut, CalendarCheck, ShieldAlert, HeartPulse, CalendarDays, BarChart3, Compass, CheckSquare, LayoutDashboard } from "lucide-react";
import { signIn, signOut } from "@/auth";
import { getAppData, calculateYearlyApprovedLeaveStats } from "@/lib/repository";
import { getUserContext, redirectIfExternalOnly } from "@/lib/session";
import { getWeekStartFromInput } from "@/lib/date";
import { FlexibleLeaveForm } from "@/components/leave-portal/flexible-leave-form";
import { PortalLeaveCalendar } from "@/components/leave-portal/portal-leave-calendar";
import { LeaveStatsTabContainer } from "@/components/leave-portal/leave-stats-tab-container";
import { MyPersonalScheduleView } from "@/components/leave-portal/my-personal-schedule-view";
import { SmartAdjustTriggerButton } from "@/components/leave-portal/smart-adjust-trigger-button";
import { ManagerPendingApprovals, type PendingCancelApprovalItem } from "@/components/leave-portal/manager-pending-approvals";
import { MyPendingLeavesCard } from "@/components/leave-portal/my-pending-leaves-card";
import { MyUpcomingLeavesCard } from "@/components/leave-portal/my-upcoming-leaves-card";
import { MobileNav } from "@/components/mobile-nav";
import { isStudyStaff } from "@/lib/study-staff";
import {
  generateReturnToWorkPlan,
  parsePendingCancelRequests,
  resolveCancelledShift,
} from "@/lib/leave-cancel-logic";

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    week?: string;
    message?: string;
    error?: string;
  }>;
}

export const dynamic = "force-dynamic";

export default async function LeavePortalPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  const { tab = "my-schedule", week, message, error } = resolvedSearchParams;
  const activeTab = tab || "my-schedule";
  const weekStart = getWeekStartFromInput(week);

  // [QWEN3] Xây dựng URL đích bảo toàn toàn bộ query parameters để trả lại đúng vị trí sau khi đăng nhập
  const queryParams = new URLSearchParams();
  if (tab) queryParams.set("tab", tab);
  if (week) queryParams.set("week", week);
  const queryString = queryParams.toString();
  const currentPathWithQuery = `/dang-ky-phep${queryString ? `?${queryString}` : ""}`;

  const { authEnabled, user } = await getUserContext({ required: false });

  if (user?.email) {
    await redirectIfExternalOnly(user.email);
  }

  // 1. KIỂM TRA ĐĂNG NHẬP
  if (authEnabled && !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-3 sm:p-4">
        <div className="w-full max-w-md rounded-2xl sm:rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-slate-200/80 text-center space-y-5 sm:space-y-6">
          <div className="mx-auto flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <HeartPulse className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Cổng Nhân Sự Cá Nhân</h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Vui lòng đăng nhập bằng tài khoản Google cơ quan của bạn để theo dõi lịch phân vị trí và đăng ký nghỉ phép.
            </p>
          </div>
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: currentPathWithQuery });
            }}
          >
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center rounded-xl sm:rounded-2xl bg-teal-600 px-5 sm:px-6 py-3 sm:py-3.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 transition"
            >
              Đăng nhập với Google
            </button>
          </form>
          <div className="pt-1">
            <Link
              href={`/sign-in?returnTo=${encodeURIComponent(currentPathWithQuery)}&callbackUrl=${encodeURIComponent(currentPathWithQuery)}`}
              className="text-[11px] sm:text-xs text-slate-400 hover:text-slate-600 underline"
            >
              Hoặc mở trang đăng nhập hệ thống
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. KIỂM TRA EMAIL TRONG DANH SÁCH NHÂN SỰ CHÍNH THỨC
  // [QWEN3] Bỏ qua bộ lọc horizon khi vào tab stats hoặc calendar (để tra cứu được mọi ngày cụ thể)
  const data = await getAppData({ ignoreHorizon: activeTab === "stats" || activeTab === "calendar" });
  let currentStaff = data.staff.find(
    (s) => s.email.toLowerCase() === (user?.email || "").toLowerCase() && s.active !== false,
  );

  // [QWEN3] Cho phép tài khoản admin@nurseflow.local (demo/preview) được quyền truy cập và chạy
  if (!currentStaff && user?.email?.toLowerCase() === "admin@nurseflow.local") {
    currentStaff = {
      id: "staff-admin-demo",
      name: user.name || "Quản trị viên (Demo)",
      code: "ADMIN",
      email: "admin@nurseflow.local",
      role: "admin",
      positionIds: [],
      active: true,
      prefersOvertime: false,
    };
  }

  if (!currentStaff) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-3 sm:p-4">
        <div className="w-full max-w-lg rounded-2xl sm:rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-rose-100 text-center space-y-5 sm:space-y-6">
          <div className="mx-auto flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <ShieldAlert className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Từ chối truy cập</h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Tài khoản <strong>{user?.email}</strong> không thuộc danh sách nhân sự chính thức của đơn vị.
            </p>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Yêu cầu đăng nhập đúng email đã được cấp quyền trong hệ thống điều dưỡng.
            </p>
          </div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}
          >
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-slate-200 bg-white px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất & Đổi tài khoản khác
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 3. NHÂN SỰ HỢP LỆ -> RENDER GIAO DIỆN CỔNG ĐỘC LẬP
  const yearlyStats = calculateYearlyApprovedLeaveStats(currentStaff.id, data.leaveRequests);
  const activeStaffList = data.staff.filter((s) => s.active !== false);

  const userEmail = (user?.email || "").trim().toLowerCase();
  const staffEmail = (currentStaff?.email || "").trim().toLowerCase();
  const privilegedEmails = [
    "tienmed@gmail.com",
    "nghiadn.pk@pnt.edu.vn",
    "bstien@pnt.edu.vn",
    "admin@nurseflow.local",
  ];

  const isManager =
    user?.role === "admin" ||
    user?.role === "coordinator" ||
    currentStaff?.role === "admin" ||
    currentStaff?.role === "coordinator" ||
    currentStaff?.code === "BS" ||
    currentStaff?.code === "ADMIN" ||
    privilegedEmails.includes(userEmail) ||
    privilegedEmails.includes(staffEmail);

  const allPendingLeaves = data.leaveRequests.filter((l) => l.status === "pending");

  const pendingCancelRequests: PendingCancelApprovalItem[] = isManager
    ? parsePendingCancelRequests(data.leaveRequests)
        .map((req): PendingCancelApprovalItem | null => {
          const targetStaff = data.staff.find((s) => s.id === req.payload.staffId);
          if (!targetStaff) return null;
          const cancelledShift = resolveCancelledShift(
            req.payload.originalShift,
            req.payload.cancelType,
          );
          const returnPlan = generateReturnToWorkPlan({
            date: req.payload.originalDate,
            cancelledShift,
            targetStaff,
            staff: data.staff,
            positions: data.positions,
            weeklySchedule: data.weeklySchedule,
          });
          return {
            cancelToken: req.cancelToken,
            staffCode: targetStaff.code || "",
            payload: req.payload,
            returnPlan,
          };
        })
        .filter((x): x is PendingCancelApprovalItem => x !== null)
    : [];

  const totalPendingApprovalsBadge = allPendingLeaves.length + pendingCancelRequests.length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 sm:pb-20 selection:bg-teal-100 selection:text-teal-900">
      {/* HEADER ĐỘC LẬP CHO CỔNG NGHỈ PHÉP (RESPONSIVE) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-3 sm:px-6 lg:px-8">
          <div className="flex h-14 sm:h-16 items-center justify-between gap-3">
            {/* Logo & Thương hiệu */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white font-bold shadow-md shadow-teal-600/20">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                  NurseFlow Portal
                </h1>
                <p className="text-[10px] sm:text-[11px] font-medium text-teal-600 uppercase tracking-wider truncate">
                  Cổng Nhân Sự Cá Nhân
                </p>
              </div>
            </div>

            {/* Thông tin nhân sự & Nút đăng xuất */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Nút chuyển nhanh về Bảng điều phối dành cho Quản lý / Bác sĩ */}
              {isManager && (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-100 transition shadow-sm"
                  title="Chuyển đến Bảng điều phối vận hành"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Về Bảng điều phối</span>
                  <span className="sm:hidden">Điều phối</span>
                </Link>
              )}

              {/* [QWEN3] Nút điều chỉnh lịch thông minh theo phân quyền cho tienmed và Nghĩa */}
              <SmartAdjustTriggerButton
                userEmail={user?.email}
                userRole={user?.role}
              />

              <div className="text-right">
                <span className="block text-xs sm:text-sm font-bold text-slate-900">
                  {currentStaff.name}
                </span>
              </div>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/dang-ky-phep" });
                }}
              >
                <button
                  type="submit"
                  title="Đăng xuất"
                  className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition shadow-sm"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* NỘI DUNG CHÍNH (RESPONSIVE CONTAINER) */}
      <main className="mx-auto max-w-5xl px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        {/* BANNER THÔNG BÁO / LỖI */}
        {message && (
          <div className="rounded-xl sm:rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3 sm:p-4 text-xs sm:text-sm font-semibold text-emerald-900 shadow-sm flex items-center gap-2.5 sm:gap-3">
            <span className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-emerald-800 text-xs">
              ✓
            </span>
            <span className="flex-1">{message}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl sm:rounded-2xl border border-rose-200 bg-rose-50/90 p-3 sm:p-4 text-xs sm:text-sm font-semibold text-rose-900 shadow-sm flex items-center gap-2.5 sm:gap-3">
            <span className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-rose-200 text-rose-800 text-xs font-bold">
              !
            </span>
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* ĐIỀU HƯỚNG TABS (RESPONSIVE GRID) */}
        <div className={`grid border-b border-slate-200 gap-1 sm:gap-2 ${
          isManager ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-4"
        }`}>
          {/* Tab 1: Lịch trực của tôi (MỚI - MẶC ĐỊNH) */}
          <Link
            href="/dang-ky-phep?tab=my-schedule"
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition text-center ${
              activeTab === "my-schedule"
                ? "border-teal-600 text-teal-700 bg-teal-50/40 rounded-t-xl"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span className="truncate">Lịch của tôi</span>
          </Link>

          {/* Tab 2: Đăng ký nghỉ phép */}
          <Link
            href="/dang-ky-phep?tab=register"
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition text-center ${
              activeTab === "register"
                ? "border-teal-600 text-teal-700 bg-teal-50/40 rounded-t-xl"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <CalendarCheck className="h-4 w-4 shrink-0" />
            <span className="truncate">Đăng ký phép</span>
          </Link>

          {/* Tab 3: Thống kê phép của tôi */}
          <Link
            href="/dang-ky-phep?tab=stats"
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition text-center ${
              activeTab === "stats"
                ? "border-teal-600 text-teal-700 bg-teal-50/40 rounded-t-xl"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span className="truncate">Thống kê phép</span>
          </Link>

          {/* Tab 4: Lịch các thành viên */}
          <Link
            href="/dang-ky-phep?tab=calendar"
            className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition text-center ${
              activeTab === "calendar"
                ? "border-teal-600 text-teal-700 bg-teal-50/40 rounded-t-xl"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <CalendarDays className="h-4 w-4 shrink-0" />
            <span className="truncate">Lịch thành viên</span>
          </Link>

          {/* Tab 5: Duyệt phép (DÀNH RIÊNG CHO QUẢN LÝ / ADMIN) */}
          {isManager && (
            <Link
              href="/dang-ky-phep?tab=approvals"
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition text-center col-span-2 sm:col-span-1 ${
                activeTab === "approvals"
                  ? "border-amber-500 text-amber-800 bg-amber-50/50 rounded-t-xl"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              <CheckSquare className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="truncate">Duyệt phép</span>
              {totalPendingApprovalsBadge > 0 && (
                <span className="ml-1 inline-flex items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-black text-white shadow-sm">
                  {totalPendingApprovalsBadge}
                </span>
              )}
            </Link>
          )}
        </div>

        {/* NỘI DUNG TƯƠNG ỨNG TỪNG TAB */}
        {activeTab === "approvals" && isManager ? (
          <ManagerPendingApprovals
            pendingLeaves={allPendingLeaves}
            allStaff={data.staff}
            pendingCancelRequests={pendingCancelRequests}
          />
        ) : activeTab === "calendar" ? (
          <PortalLeaveCalendar
            currentStaff={currentStaff}
            allStaff={data.staff.some((s) => s.id === currentStaff.id) ? data.staff : [currentStaff, ...data.staff]}
            allLeaves={data.leaveRequests}
          />
        ) : activeTab === "stats" ? (
          <LeaveStatsTabContainer
            currentStaff={currentStaff}
            allStaff={data.staff}
            allLeaves={data.leaveRequests}
            yearlyStats={yearlyStats}
            isManager={isManager}
          />
        ) : activeTab === "register" ? (
          <div className="space-y-5">
            <MyPendingLeavesCard
              staffId={currentStaff.id}
              staffName={currentStaff.name}
              allLeaves={data.leaveRequests}
            />
            <MyUpcomingLeavesCard
              staffId={currentStaff.id}
              staffName={currentStaff.name}
              allLeaves={data.leaveRequests}
            />
            <FlexibleLeaveForm
              currentStaff={currentStaff}
              allStaff={activeStaffList}
              existingLeaves={data.leaveRequests}
              yearlyStats={yearlyStats}
              isAdmin={user?.role === "admin" || user?.role === "coordinator" || user?.email?.toLowerCase() === "admin@nurseflow.local"}
              isStudyStaff={isStudyStaff(currentStaff)}
            />
          </div>
        ) : (
          <MyPersonalScheduleView
            currentStaff={currentStaff}
            weeklySchedule={data.weeklySchedule}
            positions={data.positions}
            leaveRequests={data.leaveRequests}
            weekStart={weekStart}
            holidays={data.holidays}
          />
        )}
      </main>

      {/* Điều hướng di động đồng bộ */}
      <MobileNav
        currentPath="/dang-ky-phep"
        editable={isManager}
        user={user}
        authEnabled={authEnabled}
      />
    </div>
  );
}
