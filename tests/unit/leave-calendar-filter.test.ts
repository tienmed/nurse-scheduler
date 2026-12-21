import { describe, expect, it } from "vitest";
import {
  MEMBER_LEAVE_HORIZON_OPTIONS,
  filterAndGroupMemberLeaves,
} from "@/lib/leave-logic";
import type { LeaveRecord } from "@/lib/types";

const makeLeave = (overrides: Partial<LeaveRecord>): LeaveRecord => ({
  id: overrides.id ?? "lv-1",
  staffId: overrides.staffId ?? "staff-1",
  date: overrides.date ?? "2026-12-21",
  shift: overrides.shift ?? "full-day",
  reason: overrides.reason ?? "phep",
  status: overrides.status ?? "approved",
  ...overrides,
});

describe("filterAndGroupMemberLeaves", () => {
  it("bao gồm tùy chọn 60 ngày tới trong MEMBER_LEAVE_HORIZON_OPTIONS", () => {
    expect(MEMBER_LEAVE_HORIZON_OPTIONS).toContain(60);
    expect([...MEMBER_LEAVE_HORIZON_OPTIONS]).toEqual([7, 14, 30, 60]);
  });

  it("lọc đúng khoảng 60 ngày tới (bao gồm hôm nay và ngày thứ 60, loại ngày thứ 61 và quá khứ)", () => {
    const leaves: LeaveRecord[] = [
      makeLeave({ id: "past", date: "2026-12-20" }),
      makeLeave({ id: "today", date: "2026-12-21" }),
      makeLeave({ id: "day-45", date: "2027-02-04" }),
      makeLeave({ id: "day-60", date: "2027-02-19" }),
      makeLeave({ id: "day-61", date: "2027-02-20" }),
      makeLeave({ id: "pending", date: "2027-01-10", status: "pending" }),
      makeLeave({ id: "cancel", date: "2027-01-11", status: "cancel_pending" }),
    ];

    const groups = filterAndGroupMemberLeaves(leaves, {
      todayIso: "2026-12-21",
      horizonDays: 60,
    });

    expect(groups.map((g) => g.date)).toEqual(["2026-12-21", "2027-02-04", "2027-02-19"]);
  });

  it("tra cứu đúng một ngày cụ thể (kể cả quá khứ hoặc xa hơn 60 ngày) và gom S+C thành CN", () => {
    const leaves: LeaveRecord[] = [
      makeLeave({ id: "s1-m", staffId: "staff-1", date: "2027-03-15", shift: "morning" }),
      makeLeave({ id: "s1-a", staffId: "staff-1", date: "2027-03-15", shift: "afternoon" }),
      makeLeave({ id: "s1-dup", staffId: "staff-1", date: "2027-03-15", shift: "morning" }),
      makeLeave({ id: "s2-m", staffId: "staff-2", date: "2027-03-15", shift: "morning" }),
      makeLeave({ id: "other-day", staffId: "staff-3", date: "2027-03-16", shift: "full-day" }),
    ];

    const groups = filterAndGroupMemberLeaves(leaves, {
      todayIso: "2026-12-21",
      horizonDays: 14,
      selectedDate: "2027-03-15",
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].date).toBe("2027-03-15");
    expect(groups[0].uniqueStaffCount).toBe(2);
    expect(groups[0].displayLeaves).toHaveLength(2);
    expect(groups[0].displayLeaves.find((l) => l.staffId === "staff-1")?.shift).toBe("full-day");
    expect(groups[0].rawLeavesForOverload).toHaveLength(3);
  });

  it("trả về rỗng khi ngày cụ thể không có lịch nghỉ phép đã duyệt", () => {
    const leaves: LeaveRecord[] = [
      makeLeave({ id: "lv-1", date: "2026-12-22", status: "approved" }),
      makeLeave({ id: "lv-pending", date: "2026-12-25", status: "pending" }),
    ];

    const groups = filterAndGroupMemberLeaves(leaves, {
      todayIso: "2026-12-21",
      horizonDays: 60,
      selectedDate: "2026-12-25",
    });

    expect(groups).toEqual([]);
  });
});
