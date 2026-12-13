import { describe, expect, it } from "vitest";
import {
  applyApprovedLeaveCancellation,
  applyReturnToWorkAssignments,
  buildCancelRequestRecord,
  classifyLeaveCancelScope,
  createLeaveCancelApproveToken,
  generateReturnToWorkPlan,
  isCancelRequestRecord,
  parsePendingCancelRequests,
  verifyLeaveCancelApproveToken,
} from "@/lib/leave-cancel-logic";
import { computeEffectiveApprovedLeaves } from "@/lib/leave-lifecycle";
import { isEffectiveApprovedLeave } from "@/lib/leave-logic";
import type { LeaveRecord, Position, StaffMember, WeeklyAssignment } from "@/lib/types";

const staffA: StaffMember = {
  id: "staff-a",
  name: "Nguyễn Thị Hoa",
  code: "HOA",
  email: "hoa@pnt.edu.vn",
  role: "viewer",
  positionIds: ["pos-pk-noi", "pos-sinh-hieu"],
  active: true,
  prefersOvertime: false,
};

const staffB: StaffMember = {
  id: "staff-b",
  name: "Trần Thị Minh",
  code: "MINH",
  email: "minh@pnt.edu.vn",
  role: "viewer",
  positionIds: ["pos-pk-noi", "pos-sinh-hieu"],
  active: true,
  prefersOvertime: false,
};

const positions: Position[] = [
  {
    id: "pos-pk-noi",
    name: "Phòng khám Nội",
    area: "Lầu 1",
    quota: 1,
    staffOrder: ["staff-a", "staff-b"],
  },
  {
    id: "pos-sinh-hieu",
    name: "Đo sinh hiệu",
    area: "Tầng trệt",
    quota: 2,
    staffOrder: ["staff-b", "staff-a"],
  },
];

describe("Leave Self-Cancellation Logic (Tuần sau tự động & Trong tuần chờ ĐD Nghĩa duyệt)", () => {
  it("phân loại đúng past / intra_week / future_week theo giờ Việt Nam", () => {
    // Thứ Tư 2026-12-09 lúc 10:00 giờ VN (03:00 UTC)
    const wedVn = new Date("2026-12-09T03:00:00.000Z");

    expect(classifyLeaveCancelScope("2026-12-08", wedVn)).toBe("past");
    expect(classifyLeaveCancelScope("2026-12-09", wedVn)).toBe("intra_week");
    expect(classifyLeaveCancelScope("2026-12-11", wedVn)).toBe("intra_week");
    expect(classifyLeaveCancelScope("2026-12-14", wedVn)).toBe("future_week");
    expect(classifyLeaveCancelScope("2026-12-21", wedVn)).toBe("future_week");

    // Chủ Nhật 2026-12-13 giờ VN -> Thứ 2 tuần sau (2026-12-14) là future_week
    const sunVn = new Date("2026-12-13T11:00:00.000Z");
    expect(classifyLeaveCancelScope("2026-12-14", sunVn)).toBe("future_week");
  });

  it("tự động hủy phép tuần sau: hỗ trợ hủy cả ngày và hủy nửa buổi Sáng/Chiều", () => {
    const baseLeaves: LeaveRecord[] = [
      {
        id: "leave-1",
        staffId: "staff-a",
        date: "2026-12-16",
        shift: "full-day",
        reason: "phep",
        status: "approved",
      },
      {
        id: "leave-2",
        staffId: "staff-a",
        date: "2026-12-17",
        shift: "full-day",
        reason: "dihoc",
        status: "approved",
      },
    ];

    // Hủy nửa buổi Sáng của leave-1 -> còn lại buổi Chiều
    const halfRes = applyApprovedLeaveCancellation({
      leaveRequests: baseLeaves,
      leaveCancellations: [],
      leaveId: "leave-1",
      cancelType: "morning",
      cancelledAt: "2026-12-13T10:00:00.000Z",
    });

    expect(halfRes.ok).toBe(true);
    if (!halfRes.ok) return;
    expect(halfRes.cancelledShift).toBe("morning");
    expect(halfRes.remainingShift).toBe("afternoon");
    expect(halfRes.nextLeaveRequests.find((l) => l.id === "leave-1")?.shift).toBe("afternoon");
    expect(halfRes.nextLeaveCancellations).toHaveLength(1);
    expect(halfRes.nextLeaveCancellations[0].shift).toBe("morning");

    // Hủy cả ngày leave-2 -> xóa hẳn dòng khỏi leaveRequests
    const fullRes = applyApprovedLeaveCancellation({
      leaveRequests: halfRes.nextLeaveRequests,
      leaveCancellations: halfRes.nextLeaveCancellations,
      leaveId: "leave-2",
      cancelType: "all",
      cancelledAt: "2026-12-13T10:05:00.000Z",
    });

    expect(fullRes.ok).toBe(true);
    if (!fullRes.ok) return;
    expect(fullRes.nextLeaveRequests.find((l) => l.id === "leave-2")).toBeUndefined();
    expect(fullRes.nextLeaveCancellations).toHaveLength(2);
  });

  it("marker yêu cầu hủy trong tuần không làm ảnh hưởng computeEffectiveApprovedLeaves hay isEffectiveApprovedLeave", () => {
    const leaveRecord: LeaveRecord = {
      id: "leave-intra-1",
      staffId: "staff-a",
      date: "2026-12-10",
      shift: "full-day",
      reason: "phep",
      status: "approved",
    };

    const marker = buildCancelRequestRecord({
      leaveRecord,
      staffName: staffA.name,
      cancelType: "all",
      cancelReason: "Đã sắp xếp xong việc gia đình",
      cancelToken: "tok-123",
      requestedAt: "2026-12-09T04:00:00.000Z",
    });

    expect(isCancelRequestRecord(marker)).toBe(true);
    expect(isEffectiveApprovedLeave(marker)).toBe(false);

    const allLeaves = [leaveRecord, marker];
    // Trong lúc chờ ĐD Nghĩa duyệt: ca nghỉ gốc vẫn hiệu lực, marker bị bỏ qua
    const effective = computeEffectiveApprovedLeaves(allLeaves, []);
    expect(effective).toHaveLength(1);
    expect(effective[0].id).toBe("leave-intra-1");

    const parsed = parsePendingCancelRequests(allLeaves);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].cancelToken).toBe("tok-123");
    expect(parsed[0].payload.leaveId).toBe("leave-intra-1");

    // Khi ĐD Nghĩa duyệt -> xóa cả leave gốc lẫn marker
    const approved = applyApprovedLeaveCancellation({
      leaveRequests: allLeaves,
      leaveCancellations: [],
      leaveId: "leave-intra-1",
      cancelType: "all",
      cancelledAt: "2026-12-09T05:00:00.000Z",
      cancelTokenToRemove: "tok-123",
    });

    expect(approved.ok).toBe(true);
    if (!approved.ok) return;
    expect(approved.nextLeaveRequests).toHaveLength(0);
    expect(parsePendingCancelRequests(approved.nextLeaveRequests)).toHaveLength(0);
  });

  it("gợi ý vị trí bố trí khi quay lại làm việc ưu tiên vị trí thiếu định mức và giảm tải người trực thay", () => {
    const weeklySchedule: WeeklyAssignment[] = [
      // Sáng 2026-12-10: PK Nội đang có Minh trực thay (1/1), Đo sinh hiệu đang trống (0/2)
      {
        id: "w-1",
        weekStart: "2026-12-07",
        date: "2026-12-10",
        shift: "morning",
        positionId: "pos-pk-noi",
        staffId: "staff-b",
        source: "manual",
        status: "published",
      },
    ];

    const plan = generateReturnToWorkPlan({
      date: "2026-12-10",
      cancelledShift: "morning",
      targetStaff: staffA,
      staff: [staffA, staffB],
      positions,
      weeklySchedule,
      referenceDate: new Date("2026-12-09T03:00:00.000Z"),
    });

    expect(plan.shifts).toHaveLength(1);
    const morning = plan.shifts[0];
    expect(morning.topSuggestion?.positionId).toBe("pos-sinh-hieu");
    expect(morning.topSuggestion?.isUnderQuota).toBe(true);

    const pkNoiSug = morning.suggestions.find((s) => s.positionId === "pos-pk-noi");
    expect(pkNoiSug?.relievableStaff?.staffId).toBe("staff-b");

    // Áp dụng thay thế người trực thay tại PK Nội
    const replaced = applyReturnToWorkAssignments({
      weeklySchedule,
      date: "2026-12-10",
      weekStart: "2026-12-07",
      staffId: "staff-a",
      assignments: [
        { shift: "morning", positionId: "pos-pk-noi", replaceStaffId: "staff-b" },
      ],
    });
    expect(replaced.appliedCount).toBe(1);
    expect(replaced.nextWeeklySchedule[0].staffId).toBe("staff-a");
    expect(replaced.nextWeeklySchedule[0].status).toBe("adjusted");
  });

  it("ký và xác thực HMAC token duyệt 1 chạm cho ĐD Nghĩa", () => {
    const token = createLeaveCancelApproveToken({
      cancelToken: "req-abc",
      mode: "apply_suggestion",
      assignments: [{ shift: "morning", positionId: "pos-pk-noi" }],
      createdAt: Date.now(),
    });

    const verified = verifyLeaveCancelApproveToken(token);
    expect(verified?.cancelToken).toBe("req-abc");
    expect(verified?.mode).toBe("apply_suggestion");

    // Token bị sửa chữ ký -> null
    expect(verifyLeaveCancelApproveToken(`${token}tampered`)).toBeNull();

    // Token hết hạn (> 14 ngày) -> null
    const expiredToken = createLeaveCancelApproveToken({
      cancelToken: "req-old",
      mode: "cancel_only",
      createdAt: Date.now() - 15 * 24 * 3600 * 1000,
    });
    expect(verifyLeaveCancelApproveToken(expiredToken)).toBeNull();
  });
});
