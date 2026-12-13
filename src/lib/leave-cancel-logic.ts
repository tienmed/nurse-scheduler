/**
 * [QWEN3] LeaveCancelLogic — Module thuần quản lý luồng cá nhân tự hủy phép đã duyệt:
 * - Tuần sau (>= Thứ 2 tuần kế tiếp theo giờ VN): Tự động hủy ngay, chỉ báo cá nhân (không báo Tiến & Nghĩa).
 * - Trong tuần hiện tại (T2–T6 tuần hiện tại theo giờ VN): Lưu yêu cầu chờ duyệt (__cancel_req__, giữ nguyên SHEET_HEADERS),
 *   sinh bảng gợi ý vị trí bố trí khi quay lại làm việc để ĐD Nghĩa duyệt (1 chạm qua Email hoặc Web),
 *   khi duyệt mới chính thức hủy phép, cập nhật lịch (nếu chọn) và báo cho cá nhân + Tiến.
 */

import crypto from "crypto";
import { addDays, format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { SATURDAY_OT_POSITION_ID, SHIFT_LABELS } from "@/lib/constants";
import { getVietnamTodayDateString } from "@/lib/leave-logic";
import { getVietnamCurrentWeekStart, isIntraWeekDate } from "@/lib/substitution-logic";
import type {
  LeaveCancellation,
  LeaveReason,
  LeaveRecord,
  LeaveShift,
  Position,
  ShiftType,
  StaffMember,
  WeeklyAssignment,
} from "@/lib/types";

export const CANCEL_REQ_STAFF_PREFIX = "__cancel_req__:";

export type LeaveCancelScope = "past" | "intra_week" | "future_week";
export type CancelShiftChoice = "all" | "morning" | "afternoon";

export interface PendingLeaveCancelPayload {
  leaveId: string;
  staffId: string;
  staffName: string;
  originalDate: string;
  originalShift: LeaveShift;
  originalReason: LeaveReason;
  cancelType: CancelShiftChoice;
  cancelReason?: string;
  requestedAt: string;
}

export interface ParsedPendingCancelRequest {
  record: LeaveRecord;
  cancelToken: string;
  payload: PendingLeaveCancelPayload;
}

export interface ReturnToWorkRelievableStaff {
  staffId: string;
  staffName: string;
  staffCode: string;
  weeklyLoad: number;
}

export interface ReturnToWorkPositionSuggestion {
  positionId: string;
  positionName: string;
  area: string;
  score: number;
  isUnderQuota: boolean;
  currentAssignedCount: number;
  quota: number;
  currentStaffNames: string[];
  relievableStaff?: ReturnToWorkRelievableStaff | null;
  reasons: string[];
}

export interface ReturnToWorkShiftPlan {
  date: string;
  dateLabel: string;
  shift: ShiftType;
  shiftLabel: string;
  suggestions: ReturnToWorkPositionSuggestion[];
  topSuggestion: ReturnToWorkPositionSuggestion | null;
}

export interface ReturnToWorkPlan {
  date: string;
  weekStart: string;
  staffId: string;
  staffName: string;
  staffCode: string;
  shifts: ReturnToWorkShiftPlan[];
}

export interface LeaveCancelApproveTokenPayload {
  cancelToken: string;
  mode: "apply_suggestion" | "cancel_only";
  assignments?: Array<{
    shift: ShiftType;
    positionId: string;
    replaceStaffId?: string;
  }>;
  createdAt: number;
}

export function isCancelRequestRecord(
  leave: Pick<LeaveRecord, "staffId" | "status">,
): boolean {
  return (
    leave.status === "cancel_pending" ||
    (typeof leave.staffId === "string" && leave.staffId.startsWith(CANCEL_REQ_STAFF_PREFIX))
  );
}

/**
 * Phân loại phạm vi ngày hủy phép theo múi giờ Việt Nam (Asia/Ho_Chi_Minh):
 * - "past": ngày < hôm nay -> không cho phép tự hủy
 * - "intra_week": rơi vào tuần hiện tại (T2–T6) từ hôm nay trở đi -> cần ĐD Nghĩa duyệt + gợi ý bố trí
 * - "future_week": từ Thứ 2 tuần sau trở đi -> tự động hủy ngay
 */
export function classifyLeaveCancelScope(
  dateStr: string,
  referenceDate: Date = new Date(),
): LeaveCancelScope {
  const vnToday = getVietnamTodayDateString(referenceDate);
  if (!dateStr || dateStr < vnToday) {
    return "past";
  }

  if (isIntraWeekDate(dateStr, referenceDate)) {
    return "intra_week";
  }

  const currentWeekStart = getVietnamCurrentWeekStart(referenceDate);
  const nextWeekStart = format(addDays(parseISO(currentWeekStart), 7), "yyyy-MM-dd");

  if (dateStr >= nextWeekStart) {
    return "future_week";
  }

  return "intra_week";
}

export function resolveCancelledShift(
  originalShift: LeaveShift,
  cancelType: CancelShiftChoice,
): LeaveShift {
  if (cancelType === "all" || originalShift !== "full-day") {
    return originalShift;
  }
  return cancelType;
}

export function expandLeaveShiftToShiftTypes(shift: LeaveShift): ShiftType[] {
  if (shift === "full-day") return ["morning", "afternoon"];
  return [shift];
}

export function buildCancelRequestRecord(params: {
  leaveRecord: LeaveRecord;
  staffName: string;
  cancelType: CancelShiftChoice;
  cancelReason?: string;
  cancelToken: string;
  requestedAt: string;
}): LeaveRecord {
  const { leaveRecord, staffName, cancelType, cancelReason, cancelToken, requestedAt } = params;
  const cancelledShift = resolveCancelledShift(leaveRecord.shift, cancelType);

  const payload: PendingLeaveCancelPayload = {
    leaveId: leaveRecord.id,
    staffId: leaveRecord.staffId,
    staffName,
    originalDate: leaveRecord.date,
    originalShift: leaveRecord.shift,
    originalReason: leaveRecord.reason,
    cancelType,
    cancelReason: cancelReason?.trim() || undefined,
    requestedAt,
  };

  return {
    id: `cancel-req-${cancelToken}`,
    staffId: `${CANCEL_REQ_STAFF_PREFIX}${leaveRecord.staffId}`,
    date: leaveRecord.date,
    shift: cancelledShift,
    reason: leaveRecord.reason,
    note: JSON.stringify(payload),
    status: "cancel_pending",
    approveToken: cancelToken,
    createdAt: requestedAt,
  };
}

export function parsePendingCancelRequests(
  leaveRequests: readonly LeaveRecord[],
): ParsedPendingCancelRequest[] {
  const results: ParsedPendingCancelRequest[] = [];

  for (const record of leaveRequests) {
    if (!isCancelRequestRecord(record)) continue;
    if (!record.note) continue;

    try {
      const parsed = JSON.parse(record.note) as PendingLeaveCancelPayload;
      if (!parsed?.leaveId || !parsed?.staffId || !parsed?.originalDate) continue;
      results.push({
        record,
        cancelToken: record.approveToken || record.id.replace(/^cancel-req-/, ""),
        payload: parsed,
      });
    } catch {
      // Bỏ qua bản ghi hỏng định dạng JSON
    }
  }

  return results.sort((a, b) =>
    (b.payload.requestedAt || "").localeCompare(a.payload.requestedAt || ""),
  );
}

/**
 * Sinh bảng gợi ý vị trí bố trí khi nhân sự hủy phép trong tuần (quay lại đi làm).
 * Ưu tiên:
 * 1. Vị trí đúng chuyên môn đang thiếu định mức (currentAssignedCount < quota)
 * 2. Vị trí đúng chuyên môn có thứ tự ưu tiên cao của nhân sự và/hoặc có người đang trực thay/tải cao để giảm tải
 * 3. Vị trí chuyên môn tăng cường phù hợp
 */
export function generateReturnToWorkPlan(params: {
  date: string;
  cancelledShift: LeaveShift;
  targetStaff: StaffMember;
  staff: readonly StaffMember[];
  positions: readonly Position[];
  weeklySchedule: readonly WeeklyAssignment[];
  referenceDate?: Date;
}): ReturnToWorkPlan {
  const {
    date,
    cancelledShift,
    targetStaff,
    staff,
    positions,
    weeklySchedule,
    referenceDate = new Date(),
  } = params;

  const weekStart = getVietnamCurrentWeekStart(referenceDate);
  const staffMap = new Map(staff.map((s) => [s.id, s]));

  // Đếm tổng tải tuần hiện tại của từng nhân sự
  const weeklyLoadByStaff = new Map<string, number>();
  for (const a of weeklySchedule) {
    if (a.weekStart === weekStart) {
      weeklyLoadByStaff.set(a.staffId, (weeklyLoadByStaff.get(a.staffId) || 0) + 1);
    }
  }

  // Lọc các vị trí ứng viên cho nhân sự
  const ownPositionSet = new Set(targetStaff.positionIds || []);
  const eligiblePositions = positions.filter((pos) => {
    if (pos.id === SATURDAY_OT_POSITION_ID) return false;
    if (ownPositionSet.size > 0) {
      return ownPositionSet.has(pos.id);
    }
    return pos.id !== "position-khnv";
  });

  const candidatePositions =
    eligiblePositions.length > 0
      ? eligiblePositions
      : positions.filter((p) => p.id !== SATURDAY_OT_POSITION_ID && p.id !== "position-khnv");

  let dateLabel = date;
  try {
    dateLabel = format(parseISO(date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const shiftsToPlan = expandLeaveShiftToShiftTypes(cancelledShift);
  const shifts: ReturnToWorkShiftPlan[] = shiftsToPlan.map((shift) => {
    const slotAssignments = weeklySchedule.filter(
      (a) => a.date === date && a.shift === shift,
    );

    const byPosition = new Map<string, WeeklyAssignment[]>();
    for (const a of slotAssignments) {
      const list = byPosition.get(a.positionId) || [];
      list.push(a);
      byPosition.set(a.positionId, list);
    }

    const suggestions: ReturnToWorkPositionSuggestion[] = candidatePositions.map((pos) => {
      const currentAssigns = byPosition.get(pos.id) || [];
      const quota = pos.quota && pos.quota > 0 ? pos.quota : 1;
      const isUnderQuota = currentAssigns.length < quota;

      let score = 0;
      const reasons: string[] = [];

      // 1. Vị trí đang thiếu định mức
      if (isUnderQuota) {
        score += 100;
        reasons.push(
          currentAssigns.length === 0
            ? `Vị trí đang trống (0/${quota} người)`
            : `Đang thiếu định mức (${currentAssigns.length}/${quota} người)`,
        );
      }

      // 2. Độ ưu tiên chuyên môn của nhân sự tại vị trí này
      const staffOrder = pos.staffOrder || [];
      const targetOrderIndex = staffOrder.indexOf(targetStaff.id);
      if (targetOrderIndex >= 0) {
        const orderBonus = Math.max(10, 45 - targetOrderIndex * 8);
        score += orderBonus;
        reasons.push(
          targetOrderIndex === 0
            ? "Vị trí ưu tiên số 1 của nhân sự"
            : `Vị trí đúng chuyên môn (ưu tiên #${targetOrderIndex + 1})`,
        );
      } else if (ownPositionSet.has(pos.id)) {
        score += 20;
        reasons.push("Thuộc nhóm vị trí chuyên môn của nhân sự");
      }

      // 3. Tìm người đang trực thay / tải cao nhất tại vị trí này để giảm tải
      let relievableStaff: ReturnToWorkRelievableStaff | null = null;
      const currentStaffNames: string[] = [];

      for (const assign of currentAssigns) {
        const person = staffMap.get(assign.staffId);
        const name = person?.name || assign.staffId;
        currentStaffNames.push(name);

        if (assign.staffId === targetStaff.id) continue;

        const personOrderIndex = staffOrder.indexOf(assign.staffId);
        const personLoad = weeklyLoadByStaff.get(assign.staffId) || 0;
        const isLowerPriorityThanTarget =
          targetOrderIndex >= 0 &&
          (personOrderIndex === -1 || personOrderIndex > targetOrderIndex);

        if (isLowerPriorityThanTarget || personLoad >= 8) {
          if (!relievableStaff || personLoad > relievableStaff.weeklyLoad) {
            relievableStaff = {
              staffId: assign.staffId,
              staffName: name,
              staffCode: person?.code || "",
              weeklyLoad: personLoad,
            };
          }
        }
      }

      if (relievableStaff) {
        score += 35;
        reasons.push(
          `Giảm tải / trả vị trí từ ĐD ${relievableStaff.staffName} (${relievableStaff.weeklyLoad} ca/tuần)`,
        );
      } else if (!isUnderQuota && currentAssigns.length > 0) {
        score += 5;
        reasons.push(`Tăng cường hỗ trợ cùng ${currentStaffNames.join(", ")}`);
      }

      return {
        positionId: pos.id,
        positionName: pos.name,
        area: pos.area || "",
        score,
        isUnderQuota,
        currentAssignedCount: currentAssigns.length,
        quota,
        currentStaffNames,
        relievableStaff,
        reasons,
      };
    });

    suggestions.sort((a, b) => b.score - a.score || a.positionName.localeCompare(b.positionName));
    const topFive = suggestions.slice(0, 5);

    return {
      date,
      dateLabel,
      shift,
      shiftLabel: SHIFT_LABELS[shift] || shift,
      suggestions: topFive,
      topSuggestion: topFive[0] || null,
    };
  });

  return {
    date,
    weekStart,
    staffId: targetStaff.id,
    staffName: targetStaff.name,
    staffCode: targetStaff.code,
    shifts,
  };
}

export type ApplyLeaveCancellationResult =
  | { ok: false; error: string }
  | {
      ok: true;
      cancelledShift: LeaveShift;
      remainingShift: LeaveShift | null;
      nextLeaveRequests: LeaveRecord[];
      nextLeaveCancellations: LeaveCancellation[];
      cancellationEntry: LeaveCancellation;
    };

/**
 * Thực thi hủy phép đã duyệt (xóa toàn bộ hoặc tách nửa buổi còn lại + ghi log leaveCancellations + dọn marker cancel_pending).
 */
export function applyApprovedLeaveCancellation(params: {
  leaveRequests: readonly LeaveRecord[];
  leaveCancellations: readonly LeaveCancellation[];
  leaveId: string;
  cancelType: CancelShiftChoice;
  cancelledAt: string;
  cancelTokenToRemove?: string;
}): ApplyLeaveCancellationResult {
  const {
    leaveRequests,
    leaveCancellations,
    leaveId,
    cancelType,
    cancelledAt,
    cancelTokenToRemove,
  } = params;

  const leaveRecord = leaveRequests.find(
    (l) => l.id === leaveId && !isCancelRequestRecord(l),
  );
  if (!leaveRecord) {
    return { ok: false, error: "Ca nghỉ phép không tồn tại hoặc đã được hủy trước đó." };
  }

  const cancelledShift = resolveCancelledShift(leaveRecord.shift, cancelType);
  let remainingShift: LeaveShift | null = null;

  const nextLeaveRequests: LeaveRecord[] = [];
  for (const item of leaveRequests) {
    // Dọn marker yêu cầu hủy đang chờ duyệt của cùng leaveId hoặc cùng cancelToken
    if (isCancelRequestRecord(item)) {
      if (cancelTokenToRemove && item.approveToken === cancelTokenToRemove) {
        continue;
      }
      if (item.note) {
        try {
          const parsed = JSON.parse(item.note) as PendingLeaveCancelPayload;
          if (parsed.leaveId === leaveId) continue;
        } catch {}
      }
      nextLeaveRequests.push(item);
      continue;
    }

    if (item.id !== leaveId) {
      nextLeaveRequests.push(item);
      continue;
    }

    if (cancelType === "all" || leaveRecord.shift !== "full-day") {
      // Xóa hẳn dòng nghỉ phép gốc
      continue;
    }

    // Hủy nửa buổi: giữ lại nửa buổi còn lại
    remainingShift = cancelType === "morning" ? "afternoon" : "morning";
    nextLeaveRequests.push({
      ...item,
      shift: remainingShift,
    });
  }

  const cancellationEntry: LeaveCancellation = {
    id: `cancel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    leaveRequestId: leaveRecord.id,
    staffId: leaveRecord.staffId,
    date: leaveRecord.date,
    shift: cancelledShift,
    cancelledAt,
  };

  return {
    ok: true,
    cancelledShift,
    remainingShift,
    nextLeaveRequests,
    nextLeaveCancellations: [...leaveCancellations, cancellationEntry],
    cancellationEntry,
  };
}

/**
 * Cập nhật phân công trên weeklySchedule khi ĐD Nghĩa duyệt hủy phép trong tuần và chọn vị trí bố trí.
 */
export function applyReturnToWorkAssignments(params: {
  weeklySchedule: readonly WeeklyAssignment[];
  date: string;
  weekStart: string;
  staffId: string;
  assignments: Array<{
    shift: ShiftType;
    positionId: string;
    replaceStaffId?: string;
  }>;
}): {
  nextWeeklySchedule: WeeklyAssignment[];
  appliedCount: number;
} {
  const { weeklySchedule, date, weekStart, staffId, assignments } = params;
  const nextSchedule = weeklySchedule.map((a) => ({ ...a }));
  let appliedCount = 0;

  for (const item of assignments) {
    if (!item.positionId) continue;

    // Tránh trùng nếu nhân sự đã có mặt tại đúng (date, shift, positionId)
    const alreadyExists = nextSchedule.some(
      (a) =>
        a.date === date &&
        a.shift === item.shift &&
        a.positionId === item.positionId &&
        a.staffId === staffId,
    );
    if (alreadyExists) continue;

    // Nếu chọn thay thế người đang trực thay tại vị trí đó -> đổi staffId trực tiếp
    if (item.replaceStaffId) {
      const targetIndex = nextSchedule.findIndex(
        (a) =>
          a.date === date &&
          a.shift === item.shift &&
          a.positionId === item.positionId &&
          a.staffId === item.replaceStaffId,
      );
      if (targetIndex >= 0) {
        nextSchedule[targetIndex] = {
          ...nextSchedule[targetIndex],
          staffId,
          source: "manual",
          status: "adjusted",
          note: "Quay lại làm việc sau khi duyệt hủy phép",
        };
        appliedCount += 1;
        continue;
      }
    }

    // Ngược lại: thêm phân công mới cho nhân sự quay lại làm việc
    const existingSlotCount = nextSchedule.filter(
      (a) => a.date === date && a.shift === item.shift && a.positionId === item.positionId,
    ).length;

    nextSchedule.push({
      id: `return-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      weekStart,
      date,
      shift: item.shift,
      positionId: item.positionId,
      staffId,
      slotIndex: existingSlotCount + 1,
      source: "manual",
      status: "published",
      note: "Quay lại làm việc sau khi duyệt hủy phép",
    });
    appliedCount += 1;
  }

  return {
    nextWeeklySchedule: nextSchedule,
    appliedCount,
  };
}

function getCancelApproveSecret(): string {
  return process.env.AUTH_SECRET || "nurseflow-leave-cancel-secret-key-2026";
}

export function createLeaveCancelApproveToken(
  payload: LeaveCancelApproveTokenPayload,
): string {
  const b64Payload = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const hmac = crypto
    .createHmac("sha256", getCancelApproveSecret())
    .update(b64Payload)
    .digest("base64url");
  return `${b64Payload}.${hmac}`;
}

export function verifyLeaveCancelApproveToken(
  token: string,
): LeaveCancelApproveTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [b64Payload, hmac] = parts;
    const expected = crypto
      .createHmac("sha256", getCancelApproveSecret())
      .update(b64Payload)
      .digest("base64url");
    if (hmac !== expected) return null;

    const parsed = JSON.parse(
      Buffer.from(b64Payload, "base64url").toString("utf-8"),
    ) as LeaveCancelApproveTokenPayload;

    if (!parsed?.cancelToken || typeof parsed.createdAt !== "number") return null;
    // Hạn sử dụng 14 ngày
    if (Date.now() - parsed.createdAt > 14 * 24 * 3600 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
