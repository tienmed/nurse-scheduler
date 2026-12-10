import { NextRequest, NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import {
  formatMonthKeyVn,
  getCurrentVnMonthKey,
  getDistinctVtytManagers,
} from "@/lib/vtyt-assignments";
import {
  loadVtytMonthlyStore,
  mergeAssignedRoomsWithSyncedData,
} from "@/lib/vtyt-store";

export const dynamic = "force-dynamic";

/**
 * [QWEN3] GET /api/vtyt/monthly?month=yyyy-MM&staffId=...
 * Trả về thống kê VTYT theo tháng gắn đúng theo cá nhân điều dưỡng đang đăng nhập
 * (Quản trị/Điều phối được xem toàn bộ 14 điều dưỡng & 23 phòng).
 */
export async function GET(req: NextRequest) {
  const { authEnabled, user } = await getUserContext({ required: false });
  if (authEnabled && !user) {
    return NextResponse.json({ ok: false, error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const monthParam = req.nextUrl.searchParams.get("month")?.trim() || "";
    const monthKey = /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : getCurrentVnMonthKey();
    const requestedStaffId = req.nextUrl.searchParams.get("staffId")?.trim() || "";

    const [appData, vtytStore] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadVtytMonthlyStore(monthKey),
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

    let filter: { staffId?: string; staffEmail?: string } | undefined;
    if (canViewAll) {
      if (requestedStaffId && requestedStaffId !== "all") {
        filter = { staffId: requestedStaffId };
      } else {
        filter = undefined;
      }
    } else {
      filter = {
        staffId: currentStaff?.id,
        staffEmail: userEmail,
      };
    }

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

    return NextResponse.json({
      ok: true,
      monthKey,
      monthLabel: formatMonthKeyVn(monthKey),
      availableMonths: vtytStore.availableMonths,
      syncedAtVn: vtytStore.latestSyncedAtVn,
      canViewAll,
      selectedStaffId: canViewAll ? requestedStaffId || "all" : currentStaff?.id || "",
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
    });
  } catch (err) {
    console.error("[api/vtyt/monthly] error:", err);
    return NextResponse.json(
      { ok: false, error: "Không thể tải dữ liệu VTYT theo tháng" },
      { status: 500 },
    );
  }
}
