import Link from "next/link";
import { ArrowLeft, HeartPulse, Package } from "lucide-react";
import { signIn } from "@/auth";
import { getAppData } from "@/lib/repository";
import { getUserContext, redirectIfExternalOnly } from "@/lib/session";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import {
  formatMonthKeyVn,
  getCurrentVnMonthKey,
  getDistinctVtytManagers,
} from "@/lib/vtyt-assignments";
import {
  loadVtytMonthlyStore,
  mergeAssignedRoomsWithSyncedData,
} from "@/lib/vtyt-store";
import {
  PersonalVtytDashboard,
  type VtytMonthlyApiResponse,
} from "@/components/vtyt/personal-vtyt-dashboard";
import { MobileBottomNav } from "@/components/mobile-portal/mobile-bottom-nav";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ month?: string; staffId?: string }>;
}

/**
 * [QWEN3] Trang Theo dõi VTYT Tiêu hao cá nhân (/vtyt)
 * Gắn trực tiếp với App cá nhân điều dưỡng (/ca-nhan):
 * - Thống kê theo tháng (mm/yyyy) từng loại VTYT theo phòng phụ trách (Phương án 2)
 * - Tồn đầu kỳ, Đã nhập trong tháng, Tồn còn lại & Cảnh báo sớm (Cận hạn / Sắp hết)
 * - Ấn vào từng mặt hàng để xem chi tiết Ngày nhập, Mã Y tế, Số lượng & Số lô/Hạn dùng
 */
export default async function PersonalVtytPage({ searchParams }: PageProps) {
  const { month, staffId: requestedStaffId } = await searchParams;
  const monthKey =
    month && /^\d{4}-\d{2}$/.test(month.trim())
      ? month.trim()
      : getCurrentVnMonthKey();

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
            <h1 className="text-xl font-bold text-slate-900">
              Theo dõi VTYT Phòng Phụ Trách
            </h1>
            <p className="text-sm text-slate-500">
              Đăng nhập bằng tài khoản cơ quan để xem tồn đầu kỳ, lượng tiêu hao
              trong tháng và cảnh báo sớm VTYT tại phòng bạn phụ trách.
            </p>
          </div>
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/vtyt" });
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

  const [appData, vtytStore, windowStatus] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadVtytMonthlyStore(monthKey),
    Promise.resolve(isWeekendSurveyWindowOpen()),
  ]);

  const userEmail = (user?.email || "").toLowerCase();
  const currentStaff = appData.staff.find(
    (s) => s.email?.toLowerCase() === userEmail,
  );
  const canViewAll =
    !authEnabled ||
    user?.role === "admin" ||
    user?.role === "coordinator" ||
    currentStaff?.role === "admin" ||
    currentStaff?.role === "coordinator";

  const selectedStaffId = canViewAll
    ? requestedStaffId?.trim() || "all"
    : currentStaff?.id || "";

  const filter = canViewAll
    ? selectedStaffId !== "all"
      ? { staffId: selectedStaffId }
      : undefined
    : { staffId: currentStaff?.id, staffEmail: userEmail };

  const rooms = mergeAssignedRoomsWithSyncedData(
    monthKey,
    vtytStore.reportsByRoomCode,
    filter,
  );

  const totals = rooms.reduce(
    (acc, room) => {
      acc.totalItems += room.summary.totalItems;
      acc.itemsUsedInMonth += room.summary.itemsUsedInMonth;
      acc.totalUsageEntries += room.summary.totalUsageEntries;
      acc.expiredCount += room.summary.expiredCount;
      acc.nearExpiryCount += room.summary.nearExpiryCount;
      acc.lowStockCount += room.summary.lowStockCount;
      return acc;
    },
    {
      totalItems: 0,
      itemsUsedInMonth: 0,
      totalUsageEntries: 0,
      expiredCount: 0,
      nearExpiryCount: 0,
      lowStockCount: 0,
    },
  );

  const initialData: VtytMonthlyApiResponse = {
    ok: true,
    monthKey,
    monthLabel: formatMonthKeyVn(monthKey),
    availableMonths: vtytStore.availableMonths,
    syncedAtVn: vtytStore.latestSyncedAtVn,
    canViewAll,
    selectedStaffId,
    currentStaff: currentStaff
      ? {
          id: currentStaff.id,
          name: currentStaff.name,
          email: currentStaff.email,
          role: currentStaff.role,
        }
      : null,
    managers: canViewAll ? getDistinctVtytManagers() : [],
    totals,
    rooms,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-slate-50 to-white pb-24 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-teal-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/ca-nhan"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Quay lại trang cá nhân"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  Quản lý VTYT Tiêu hao
                </h1>
                <p className="text-[11px] text-slate-500">
                  {currentStaff ? currentStaff.name : "Phòng KHNV – ĐT – ĐD"} •
                  Phương án 2
                </p>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/ca-nhan"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Lịch tuần của tôi
            </Link>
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
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        <PersonalVtytDashboard initialData={initialData} />
      </main>

      <MobileBottomNav surveyOpen={windowStatus.isOpen} />
    </div>
  );
}
