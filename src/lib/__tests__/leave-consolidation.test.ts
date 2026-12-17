import { describe, expect, it } from "vitest";
import {
  computeEffectiveApprovedLeaves,
  consolidateSameDayLeaveRecords,
  mergeDistinctLeaveNotes,
  planLeaveApprovalTransition,
} from "@/lib/leave-lifecycle";
import { getUpcoming7DaysApprovedLeaves } from "@/lib/email-service";
import type { LeaveRecord, StaffMember } from "@/lib/types";

describe("consolidateSameDayLeaveRecords", () => {
  it("gom Ca Sáng và Ca Chiều cùng người, cùng ngày, cùng lý do thành 1 dòng Cả Ngày và khử trùng ghi chú", () => {
    const records: LeaveRecord[] = [
      {
        id: "leave-1",
        staffId: "staff-lyna",
        date: "2026-12-17",
        shift: "afternoon",
        reason: "phep",
        status: "approved",
        note: "[Tự động duyệt nghỉ phép - Định mức ≤ 2 người/buổi]",
      },
      {
        id: "leave-2",
        staffId: "staff-nga",
        date: "2026-12-17",
        shift: "full-day",
        reason: "phep",
        status: "approved",
        note: "[Tự động duyệt nghỉ phép - Định mức ≤ 2 người/buổi]",
      },
      {
        id: "leave-3",
        staffId: "staff-lyna",
        date: "2026-12-17",
        shift: "morning",
        reason: "phep",
        status: "approved",
        note: "[Tự động duyệt nghỉ phép - Định mức ≤ 2 người/buổi]",
      },
    ];

    const result = consolidateSameDayLeaveRecords(records);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      id: "leave-1",
      staffId: "staff-lyna",
      date: "2026-12-17",
      shift: "full-day",
      reason: "phep",
      note: "[Tự động duyệt nghỉ phép - Định mức ≤ 2 người/buổi]",
    });
    expect(result[1].staffId).toBe("staff-nga");
  });

  it("hợp nhất ghi chú khác nhau khi gom Ca Sáng + Ca Chiều", () => {
    expect(mergeDistinctLeaveNotes(["Ghi chú A", "", "Ghi chú A", "Ghi chú B"])).toBe(
      "Ghi chú A | Ghi chú B",
    );
  });

  it("giữ tách 2 dòng nếu khác lý do (vd: sáng phep, chiều dihoc) để bảo toàn thống kê phép năm", () => {
    const records: LeaveRecord[] = [
      {
        id: "l-1",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "morning",
        reason: "phep",
        status: "approved",
      },
      {
        id: "l-2",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "afternoon",
        reason: "dihoc",
        status: "approved",
      },
    ];

    const result = consolidateSameDayLeaveRecords(records);
    expect(result).toHaveLength(2);
  });

  it("không trộn bản ghi pending với bản ghi approved cho tới khi được duyệt", () => {
    const records: LeaveRecord[] = [
      {
        id: "l-approved",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "morning",
        reason: "phep",
        status: "approved",
      },
      {
        id: "l-pending",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "afternoon",
        reason: "phep",
        status: "pending",
        approveToken: "tok-1",
      },
    ];

    expect(consolidateSameDayLeaveRecords(records)).toHaveLength(2);

    const plan = planLeaveApprovalTransition({
      leaveRequests: records,
      approveToken: "tok-1",
    });
    expect(plan.status).toBe("updated");
    if (plan.status === "updated") {
      expect(plan.nextLeaveRequests).toHaveLength(1);
      expect(plan.nextLeaveRequests[0].shift).toBe("full-day");
      expect(plan.nextLeaveRequests[0].status).toBe("approved");
    }
  });

  it("giữ nguyên bản ghi rejected và không gom với bản ghi approved", () => {
    const records: LeaveRecord[] = [
      {
        id: "l-rej",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "morning",
        reason: "phep",
        status: "rejected",
      },
      {
        id: "l-ok",
        staffId: "staff-a",
        date: "2026-12-18",
        shift: "afternoon",
        reason: "phep",
        status: "approved",
      },
    ];

    const result = consolidateSameDayLeaveRecords(records);
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.id === "l-ok")?.shift).toBe("afternoon");
  });

  it("computeEffectiveApprovedLeaves và getUpcoming7DaysApprovedLeaves tự gom buổi trùng ngày", () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    const todayIso = `${y}-${m}-${d}`;

    const leaves: LeaveRecord[] = [
      {
        id: "l-m",
        staffId: "s-1",
        date: todayIso,
        shift: "morning",
        reason: "phep",
        status: "approved",
      },
      {
        id: "l-a",
        staffId: "s-1",
        date: todayIso,
        shift: "afternoon",
        reason: "phep",
        status: "approved",
      },
    ];
    const staff: StaffMember[] = [
      {
        id: "s-1",
        name: "Lưu Đào Marry Lyna",
        code: "LYNA",
        email: "lyna@example.com",
        role: "viewer",
        positionIds: [],
        active: true,
        prefersOvertime: false,
      },
    ];

    const effective = computeEffectiveApprovedLeaves(leaves, []);
    expect(effective).toHaveLength(1);
    expect(effective[0].shift).toBe("full-day");

    const upcoming = getUpcoming7DaysApprovedLeaves(leaves, staff);
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]).toMatchObject({
      date: todayIso,
      staffName: "Lưu Đào Marry Lyna",
      shift: "full-day",
      reason: "phep",
    });
  });
});
