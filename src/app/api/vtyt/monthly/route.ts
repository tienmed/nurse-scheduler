import { NextRequest, NextResponse } from "next/server";
import { resolveRequestActor } from "@/lib/session";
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
  try {
    const monthParam = req.nextUrl.searchParams.get("month")?.trim() || "";
    const monthKey = /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : getCurrentVnMonthKey();
    const requestedStaffId = req.nextUrl.searchParams.get("staffId")?.trim() || "";

    const [{ actor }, vtytStore] = await Promise.all([
      resolveRequestActor({ request: req }),
      loadVtytMonthlyStore(monthKey),
    ]);

    if (!actor || actor.capabilities.isExternalOnly) {
      return NextResponse.json({ ok: false, error: "Chưa đăng nhập" }, { status: 401 });
    }

    const currentStaff = actor.staffMember;
    const canViewAll = actor.capabilities.canViewAllVtyt;

    let filter: { staffId?: string; staffEmail?: string } | undefined;
    if (canViewAll) {
      if (requestedStaffId && requestedStaffId !== "all") {
        filter = { staffId: requestedStaffId };
      } else {
        filter = undefined;
      }
    } else {
      filter = {
        staffId: actor.staffMember?.id,
        staffEmail: actor.email,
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
