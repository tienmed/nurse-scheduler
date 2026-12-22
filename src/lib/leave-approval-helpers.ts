import { revalidatePath } from "next/cache";
import { parseISO } from "date-fns";
import { SHIFT_LABELS } from "@/lib/constants";
import {
  getUpcoming7DaysApprovedLeaves,
  sendLeaveApprovedNotificationEmail,
} from "@/lib/email-service";
import {
  applyApprovedLeaveCancellation,
  applyReturnToWorkAssignments,
  isCancelRequestRecord,
  type PendingLeaveCancelPayload,
} from "@/lib/leave-cancel-logic";
import { invalidateAppDataCache, writeAppDataKeysToSheets } from "@/lib/repository";
import {
  generateLeaveSubstitutionPlan,
  getVietnamCurrentWeekStart,
} from "@/lib/substitution-logic";
import type { AppData, LeaveRecord, LeaveShift, ShiftType, StaffMember } from "@/lib/types";

/**
 * [QWEN3] Gửi email thông báo các ca nghỉ đã được duyệt kèm lịch nghỉ 7 ngày tới và gợi ý thay thế.
 * Chạy bất đồng bộ (fire-and-forget) và log lỗi nếu gửi thất bại để không chặn luồng phản hồi.
 */
export function notifyApprovedLeaveSlots(params: {
  data: AppData;
  staff: StaffMember | undefined;
  slots: LeaveRecord[];
  logPrefix: string;
}): void {
  const { data, staff, slots, logPrefix } = params;
  if (!staff?.email || slots.length === 0) return;

  const emailItems = slots.map((l) => ({
    date: l.date,
    shift: l.shift,
    reason: l.reason,
    note: l.note,
  }));

  const upcoming7DaysLeaves = getUpcoming7DaysApprovedLeaves(data.leaveRequests, data.staff);
  const substitutionPlan = generateLeaveSubstitutionPlan({
    slots: emailItems,
    targetStaff: staff,
    staff: data.staff,
    positions: data.positions,
    weeklySchedule: data.weeklySchedule,
    templateSchedule: data.templateSchedule,
    leaveRequests: data.leaveRequests,
  });

  sendLeaveApprovedNotificationEmail({
    staff,
    leaveItems: emailItems,
    upcoming7DaysLeaves,
    substitutionPlan,
  }).catch((err) => {
    console.error(`🚨 [${logPrefix}] Lỗi gửi email thông báo đã duyệt:`, err);
  });
}

export type ExecuteApprovedLeaveCancellationResult =
  | { ok: false; error: string }
  | {
      ok: true;
      cancelledShift: LeaveShift;
      remainingShift: LeaveShift | null;
      assignedPositionsSummary: string[];
    };

/**
 * [QWEN3] Thực thi phê duyệt yêu cầu hủy phép trong tuần (dùng chung cho API 1-chạm và Server Action Web):
 * - Áp dụng hủy ca nghỉ (hoặc dọn marker mồ côi nếu ca gốc đã bị xóa).
 * - Cập nhật lịch phân phòng quay lại làm việc nếu có danh sách bố trí hợp lệ.
 * - Ghi Google Sheets, xóa cache và revalidate các trang liên quan.
 */
export async function executeApprovedLeaveCancellation(params: {
  data: AppData;
  cancelToken: string;
  payload: PendingLeaveCancelPayload;
  assignments?: Array<{
    shift: ShiftType;
    positionId: string;
    replaceStaffId?: string;
  }>;
}): Promise<ExecuteApprovedLeaveCancellationResult> {
  const { data, cancelToken, payload, assignments } = params;

  const cancelResult = applyApprovedLeaveCancellation({
    leaveRequests: data.leaveRequests,
    leaveCancellations: data.leaveCancellations,
    leaveId: payload.leaveId,
    cancelType: payload.cancelType,
    cancelledAt: new Date().toISOString(),
    cancelTokenToRemove: cancelToken,
  });

  if (!cancelResult.ok) {
    // Dọn marker mồ côi nếu ca nghỉ gốc đã bị xóa trước đó
    data.leaveRequests = data.leaveRequests.filter(
      (l) => !(isCancelRequestRecord(l) && l.approveToken === cancelToken),
    );
    await writeAppDataKeysToSheets(data, ["leaveRequests"]);
    invalidateAppDataCache();
    return { ok: false, error: cancelResult.error };
  }

  data.leaveRequests = cancelResult.nextLeaveRequests;
  data.leaveCancellations = cancelResult.nextLeaveCancellations;

  const validAssignments = (assignments || []).filter((a) => a.positionId);
  const keysToWrite: Array<"leaveRequests" | "leaveCancellations" | "weeklySchedule"> = [
    "leaveRequests",
    "leaveCancellations",
  ];
  const assignedPositionsSummary: string[] = [];

  if (validAssignments.length > 0) {
    const weekStart = getVietnamCurrentWeekStart(parseISO(payload.originalDate));
    const posMap = new Map(data.positions.map((p) => [p.id, p]));
    const scheduleRes = applyReturnToWorkAssignments({
      weeklySchedule: data.weeklySchedule,
      date: payload.originalDate,
      weekStart,
      staffId: payload.staffId,
      assignments: validAssignments,
    });

    if (scheduleRes.appliedCount > 0) {
      data.weeklySchedule = scheduleRes.nextWeeklySchedule;
      keysToWrite.push("weeklySchedule");
    }

    for (const a of validAssignments) {
      const posName = posMap.get(a.positionId)?.name || a.positionId;
      assignedPositionsSummary.push(`Ca ${SHIFT_LABELS[a.shift]}: ${posName}`);
    }
  }

  await writeAppDataKeysToSheets(data, keysToWrite);
  invalidateAppDataCache();

  ["/", "/schedule", "/leave", "/dang-ky-phep", "/room-assignment", "/reports"].forEach((p) => {
    revalidatePath(p);
  });

  return {
    ok: true,
    cancelledShift: cancelResult.cancelledShift,
    remainingShift: cancelResult.remainingShift,
    assignedPositionsSummary,
  };
}
