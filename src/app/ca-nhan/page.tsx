import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Compass,
  HeartPulse,
  Package,
  Sparkles,
} from "lucide-react";
import { getTrackedVtytRoomsForStaff } from "@/lib/vtyt-assignments";
import { signIn } from "@/auth";
import { getAppData } from "@/lib/repository";
import { getUserContext, redirectIfExternalOnly } from "@/lib/session";
import { getWeekStartFromInput } from "@/lib/date";
import {
  isWeekendSurveyWindowOpen,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import { MyPersonalScheduleView } from "@/components/leave-portal/my-personal-schedule-view";
import { MobileBottomNav } from "@/components/mobile-portal/mobile-bottom-nav";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ week?: string }>;
}

/**
 * [QWEN3] App Cá nhân hóa Mobile (All-in-One Nurse Portal - /ca-nhan)
 * Gộp chung: Lịch vị trí việc làm tuần này + Giờ tích lũy vị trí + Lối tắt Đăng ký nghỉ phép + Khảo sát cuối tuần + Tập san.
 */
export default async function PersonalMobileHubPage({ searchParams }: PageProps) {
  const { week } = await searchParams;
  const weekStart = getWeekStartFromInput(week);
  const { authEnabled, user } = await getUserContext({ required: false });

  if (user?.email) {
    await redirectIfExternalOnly(user.email);
  }

  if (authEnabled && !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl border border-slate-200/80 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <HeartPulse className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">Ứng dụng Điều dưỡng Cá nhân</h1>
            <p className="text-sm text-slate-500">
              Đăng nhập bằng tài khoản cơ quan để theo dõi vị trí việc làm tuần, đăng ký nghỉ phép
              và tham gia phát triển năng lực cuối tuần.
            </p>
          </div>
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/ca-nhan" });
            }}
          >
            <button
              type="submit"
              className="w-full rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700"
            >
              Đăng nhập bằng Google cơ quan
            </button>
          </form>
        </div>
      </div>
    );
  }

  const [data, windowStatus] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    Promise.resolve(isWeekendSurveyWindowOpen()),
  ]);

  const userEmail = (user?.email || "").toLowerCase();
  const currentStaff =
    data.staff.find((s) => s.email?.toLowerCase() === userEmail) ||
    data.staff.find((s) => s.active && s.positionIds.length > 0) ||
    data.staff[0];

  const profile = currentStaff
    ? resolveStaffPositionMatrix(currentStaff, data.positions, data.weeklySchedule)
    : null;

  const posMap = new Map(data.positions.map((p) => [p.id, p.name]));
  const topHoursList = profile
    ? Object.entries(profile.accumulatedHours)
        .filter(([, h]) => h > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
    : [];

  const assignedVtytRooms = currentStaff
    ? getTrackedVtytRoomsForStaff(currentStaff.id, currentStaff.email)
    : [];
  const canAccessVtyt =
    !authEnabled ||
    user?.role === "admin" ||
    user?.role === "coordinator" ||
    currentStaff?.role === "admin" ||
    currentStaff?.role === "coordinator" ||
    assignedVtytRooms.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-slate-50 to-white pb-24 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-teal-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                {currentStaff ? currentStaff.name : "Ứng dụng Điều dưỡng"}
              </h1>
              <p className="text-[11px] text-slate-500">
                {profile
                  ? `${profile.primaryPositionName} • ${profile.totalHours} giờ tích lũy`
                  : "NurseFlow Cá nhân hóa"}
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {canAccessVtyt && (
              <Link
                href="/vtyt"
                className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100/70"
              >
                VTYT tiêu hao
              </Link>
            )}
            <Link
              href="/dang-ky-phep"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Nghỉ phép
            </Link>
            <Link
              href="/phat-trien"
              className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Phát triển & Radar
            </Link>
            <Link
              href="/magazine"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tập san
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 space-y-5">
        {/* Banner thông báo nhanh khảo sát cuối tuần */}
        <Link
          href="/phat-trien"
          className={`block rounded-3xl p-4 sm:p-5 border transition active:scale-[0.99] ${
            windowStatus.isOpen
              ? "bg-gradient-to-r from-teal-600 to-teal-700 text-white border-teal-500 shadow-lg shadow-teal-600/20"
              : "glass-card text-slate-800 border-teal-100 hover:border-teal-300"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  windowStatus.isOpen
                    ? "bg-white/20 text-white"
                    : "bg-teal-50 text-teal-700"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {windowStatus.isOpen
                  ? "Cổng khảo sát cuối tuần đang mở"
                  : "Phát triển Năng lực & Biểu đồ Radar"}
              </span>
              <p className="text-sm sm:text-base font-bold">
                {windowStatus.isOpen
                  ? "Khảo sát phát triển cuối tuần đã sẵn sàng (24 câu nút khối)"
                  : "Xem Biểu đồ Radar diễn tiến & nhận xét phát triển của bạn"}
              </p>
              <p
                className={`text-xs ${
                  windowStatus.isOpen ? "text-teal-100" : "text-slate-500"
                }`}
              >
                {windowStatus.isOpen
                  ? `Không tính điểm đúng/sai • ${windowStatus.windowLabel}`
                  : windowStatus.nextOpenLabel}
              </p>
            </div>
            <Compass
              className={`h-8 w-8 shrink-0 ${
                windowStatus.isOpen ? "text-teal-100" : "text-teal-600"
              }`}
            />
          </div>
        </Link>

        {/* Lối tắt nhanh trên Mobile (ẩn VTYT nếu cá nhân chỉ phụ trách phòng không có VTYT) */}
        <div
          className={`grid gap-2.5 ${
            canAccessVtyt ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
          }`}
        >
          {canAccessVtyt && (
            <Link
              href="/vtyt"
              className="glass-card rounded-2xl p-3.5 text-center border-teal-200/80 hover:border-teal-400 transition"
            >
              <Package className="mx-auto h-5 w-5 text-teal-600" />
              <p className="mt-1.5 text-xs font-bold text-slate-800">
                VTYT phòng tôi
              </p>
              {assignedVtytRooms.length > 0 && (
                <p className="mt-0.5 text-[10px] text-teal-700 truncate">
                  {assignedVtytRooms.map((r) => r.roomName).join(", ")}
                </p>
              )}
            </Link>
          )}
          <Link
            href="/dang-ky-phep?tab=register"
            className="glass-card rounded-2xl p-3.5 text-center hover:border-teal-300 transition"
          >
            <ClipboardCheck className="mx-auto h-5 w-5 text-teal-600" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">Đăng ký phép</p>
          </Link>
          <Link
            href="/phat-trien"
            className="glass-card rounded-2xl p-3.5 text-center hover:border-teal-300 transition"
          >
            <Compass className="mx-auto h-5 w-5 text-teal-600" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">Biểu đồ Radar</p>
          </Link>
          <Link
            href="/magazine"
            className="glass-card rounded-2xl p-3.5 text-center hover:border-teal-300 transition"
          >
            <BookOpen className="mx-auto h-5 w-5 text-teal-600" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">Tập san CME</p>
          </Link>
        </div>

        {/* Giờ tích lũy chuyên môn theo vị trí */}
        {topHoursList.length > 0 && (
          <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Giờ tích lũy chuyên môn tại các vị trí
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {topHoursList.map(([posId, hours]) => (
                <div
                  key={posId}
                  className="rounded-2xl bg-white/80 border border-slate-200/70 p-3"
                >
                  <p className="text-xs font-semibold text-slate-700 leading-snug break-words">
                    {posMap.get(posId) || posId}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold text-teal-700">
                    {hours} <span className="text-[11px] font-normal text-slate-500">giờ</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lịch vị trí việc làm tuần này */}
        {currentStaff && (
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

      <MobileBottomNav surveyOpen={windowStatus.isOpen} showVtyt={canAccessVtyt} />
    </div>
  );
}
