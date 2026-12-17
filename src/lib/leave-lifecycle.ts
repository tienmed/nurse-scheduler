/**
 * [QWEN3] LeaveLifecycle — Deep module thuần in-process quản lý toàn bộ quy tắc & chuyển trạng thái vòng đời nghỉ phép.
 *
 * Tập trung tại 1 chỗ duy nhất:
 * - Nguồn sự thật duy nhất tính danh sách phép hiệu lực (computeEffectiveApprovedLeaves)
 * - Kiểm tra hợp lệ đăng ký nghỉ phép (1..30 ca, cấm T7/CN, cấm loại "khac", phân quyền "dihoc"/"om"/"phep")
 * - Chuyển trạng thái duyệt (approved), từ chối (rejected) và hủy phiếu chờ duyệt (cancel pending)
 *
 * Không phụ thuộc FormData, Next.js Server Actions, cookies() hay email -> test trọn vòng đời in-process.
 */

import { format, parseISO } from "date-fns";
import { isEffectiveApprovedLeave } from "@/lib/leave-logic";
import { isIntraWeekDate } from "@/lib/substitution-logic";
import type { LeaveCancellation, LeaveRecord } from "@/lib/types";

export interface LeaveSlotValidationInput {
  date: string;
  shift: string;
  reason: string;
}

export const MAX_LEAVE_SLOTS_PER_SUBMISSION = 30;

/**
 * [QWEN3] Hợp nhất danh sách ghi chú nghỉ phép không trùng lặp, giữ nguyên thứ tự xuất hiện.
 */
export function mergeDistinctLeaveNotes(notes: readonly (string | undefined)[]): string {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const raw of notes) {
    const clean = (raw || "").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    merged.push(clean);
  }
  return merged.join(" | ");
}

/**
 * [QWEN3] Gom các bản ghi nghỉ phép cùng nhân sự, cùng ngày, cùng trạng thái hiệu lực và cùng lý do:
 * - Nếu có cả "morning" và "afternoon" (hoặc đã có "full-day") -> gom thành 1 bản ghi "full-day" duy nhất.
 * - Nếu trùng cùng 1 ca (vd: 2 dòng "morning") -> khử trùng còn 1 bản ghi, hợp nhất ghi chú không lặp.
 * - Giữ nguyên các bản ghi "rejected" hoặc marker hủy ("cancel_requested") để không mất lịch sử đối soát.
 * - Giữ tách riêng nếu khác lý do (vd: sáng "phep", chiều "dihoc") để bảo toàn chính xác thống kê phép năm & quota.
 */
export function consolidateSameDayLeaveRecords(
  records: readonly LeaveRecord[],
): LeaveRecord[] {
  const grouped = new Map<string, { firstIndex: number; items: LeaveRecord[] }>();
  const passthrough: Array<{ index: number; record: LeaveRecord }> = [];

  records.forEach((record, index) => {
    const rawStatus = (record.status || "approved") as string;
    if (
      !record.staffId ||
      !record.date ||
      rawStatus === "rejected" ||
      rawStatus === "cancel_requested"
    ) {
      passthrough.push({ index, record });
      return;
    }

    const key = `${record.staffId}|${record.date}|${rawStatus}|${record.reason || "phep"}`;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.items.push(record);
    } else {
      grouped.set(key, { firstIndex: index, items: [record] });
    }
  });

  const ordered: Array<{ index: number; record: LeaveRecord }> = [...passthrough];

  for (const { firstIndex, items } of grouped.values()) {
    if (items.length === 1) {
      ordered.push({ index: firstIndex, record: items[0] });
      continue;
    }

    const hasFullDay = items.some((i) => i.shift === "full-day");
    const hasMorning = items.some((i) => i.shift === "morning");
    const hasAfternoon = items.some((i) => i.shift === "afternoon");

    if (hasFullDay || (hasMorning && hasAfternoon)) {
      const base = items.find((i) => i.shift === "full-day") || items[0];
      ordered.push({
        index: firstIndex,
        record: {
          ...base,
          shift: "full-day",
          note: mergeDistinctLeaveNotes(items.map((i) => i.note)),
          approveToken: base.approveToken || items.find((i) => i.approveToken)?.approveToken,
          createdAt: base.createdAt || items.find((i) => i.createdAt)?.createdAt,
        },
      });
      continue;
    }

    // Cùng 1 buổi (ví dụ 2 dòng morning hoặc 2 dòng afternoon) -> khử trùng giữ 1 dòng
    const base = items[0];
    ordered.push({
      index: firstIndex,
      record: {
        ...base,
        note: mergeDistinctLeaveNotes(items.map((i) => i.note)),
        approveToken: base.approveToken || items.find((i) => i.approveToken)?.approveToken,
        createdAt: base.createdAt || items.find((i) => i.createdAt)?.createdAt,
      },
    });
  }

  ordered.sort((a, b) => a.index - b.index);
  return ordered.map((item) => item.record);
}

/**
 * Nguồn sự thật duy nhất tính danh sách ca nghỉ đang có hiệu lực sau khi trừ các ca hủy (leaveCancellations).
 * Dùng chung cho repository.ts và mọi logic lập lịch / thống kê.
 */
export function computeEffectiveApprovedLeaves(
  leaveRequests: readonly LeaveRecord[],
  leaveCancellations: readonly LeaveCancellation[],
): LeaveRecord[] {
  const approvedLeaves = leaveRequests.filter(
    (l) => l.status === "approved" || !l.status,
  );

  if (leaveCancellations.length === 0) {
    return consolidateSameDayLeaveRecords(approvedLeaves);
  }

  const fullDayCancelSet = new Set(
    leaveCancellations
      .filter((c) => c.shift === "full-day")
      .map((c) => `${c.staffId}-${c.date}`),
  );
  const shiftCancelSet = new Set(
    leaveCancellations.map((c) => `${c.staffId}-${c.date}-${c.shift}`),
  );

  const effective: LeaveRecord[] = [];
  for (const leave of approvedLeaves) {
    const dayKey = `${leave.staffId}-${leave.date}`;
    if (fullDayCancelSet.has(dayKey)) continue;

    if (leave.shift === "full-day") {
      const cancelMorning = shiftCancelSet.has(`${dayKey}-morning`);
      const cancelAfternoon = shiftCancelSet.has(`${dayKey}-afternoon`);

      if (cancelMorning && cancelAfternoon) continue;
      if (cancelMorning) {
        effective.push({ ...leave, shift: "afternoon" });
        continue;
      }
      if (cancelAfternoon) {
        effective.push({ ...leave, shift: "morning" });
        continue;
      }
      effective.push(leave);
      continue;
    }

    if (shiftCancelSet.has(`${dayKey}-${leave.shift}`)) continue;
    effective.push(leave);
  }

  return consolidateSameDayLeaveRecords(effective);
}

export interface ValidateLeaveSlotsResult {
  ok: boolean;
  error?: string;
}

/**
 * Kiểm tra toàn bộ luật nghiệp vụ đầu vào khi đăng ký nghỉ phép (cấm T7/CN, giới hạn 30 ca, phân quyền loại nghỉ).
 */
export function validateLeaveSubmissionSlots(params: {
  slots: readonly LeaveSlotValidationInput[];
  isEditorOrAdmin: boolean;
  isTargetStaffStudy: boolean;
}): ValidateLeaveSlotsResult {
  const { slots, isEditorOrAdmin, isTargetStaffStudy } = params;

  if (!Array.isArray(slots) || slots.length === 0) {
    return { ok: false, error: "Danh sách ca nghỉ trống. Vui lòng chọn ít nhất một ngày." };
  }

  if (slots.length > MAX_LEAVE_SLOTS_PER_SUBMISSION) {
    return {
      ok: false,
      error: `Mỗi phiếu chỉ được đăng ký tối đa ${MAX_LEAVE_SLOTS_PER_SUBMISSION} ca nghỉ.`,
    };
  }

  for (const slot of slots) {
    if (!isEditorOrAdmin) {
      if (slot.reason === "dihoc" && !isTargetStaffStudy) {
        return {
          ok: false,
          error: "Chỉ nhân sự thuộc diện Đi học hoặc Quản trị viên mới được đăng ký loại Đi học.",
        };
      }
      if (slot.reason !== "phep" && slot.reason !== "om" && slot.reason !== "dihoc") {
        return {
          ok: false,
          error:
            "Điều dưỡng chỉ được đăng ký loại Nghỉ phép, Nghỉ ốm hoặc Đi học (nếu thuộc diện đi học).",
        };
      }
    }
    if (slot.reason === "khac") {
      return {
        ok: false,
        error: "Lý do 'Việc riêng / Khác' không còn được áp dụng. Vui lòng chọn 'Nghỉ phép'.",
      };
    }

    if (!slot.date || !slot.shift) {
      return { ok: false, error: "Thiếu thông tin ngày hoặc ca làm việc." };
    }

    const slotDate = parseISO(slot.date);
    const dayOfWeek = slotDate.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      const formattedDate = format(slotDate, "dd/MM/yyyy");
      const dayName = dayOfWeek === 6 ? "Thứ 7" : "Chủ nhật";
      return {
        ok: false,
        error: `Ngày ${formattedDate} (${dayName}) không áp dụng nghỉ phép. Nghỉ phép chỉ áp dụng từ Thứ 2 đến Thứ 6.`,
      };
    }
  }

  return { ok: true };
}

export function findMatchingLeaveRecords(
  leaveRequests: readonly LeaveRecord[],
  params: { leaveId?: string; approveToken?: string; preferSingleIdWhenNoToken?: boolean },
): LeaveRecord[] {
  const { leaveId, approveToken, preferSingleIdWhenNoToken } = params;
  return leaveRequests.filter((l) => {
    if (approveToken && l.approveToken === approveToken) return true;
    if (preferSingleIdWhenNoToken) {
      if (!approveToken && leaveId && l.id === leaveId) return true;
      if (approveToken && !l.approveToken && leaveId && l.id === leaveId) return true;
      return false;
    }
    if (leaveId && l.id === leaveId) return true;
    return false;
  });
}

export type LeaveApprovalPlanResult =
  | { status: "not_found" }
  | { status: "already_processed"; targetStaffId: string }
  | {
      status: "updated";
      targetStaffId: string;
      pendingSlots: LeaveRecord[];
      nextLeaveRequests: LeaveRecord[];
    };

export function planLeaveApprovalTransition(params: {
  leaveRequests: readonly LeaveRecord[];
  leaveId?: string;
  approveToken?: string;
}): LeaveApprovalPlanResult {
  const matchingLeaves = findMatchingLeaveRecords(params.leaveRequests, params);
  if (matchingLeaves.length === 0) return { status: "not_found" };

  const targetStaffId = matchingLeaves[0].staffId;
  const pendingSlots = matchingLeaves.filter((l) => l.status === "pending");
  if (pendingSlots.length === 0) {
    return { status: "already_processed", targetStaffId };
  }

  const matchingIds = new Set(matchingLeaves.map((l) => l.id));
  const nextLeaveRequests = consolidateSameDayLeaveRecords(
    params.leaveRequests.map((l) =>
      matchingIds.has(l.id) ? { ...l, status: "approved" as const } : l,
    ),
  );

  return {
    status: "updated",
    targetStaffId,
    pendingSlots,
    nextLeaveRequests,
  };
}

export type LeaveRejectionPlanResult =
  | { status: "not_found" }
  | {
      status: "updated";
      targetStaffId: string;
      rejectedCount: number;
      nextLeaveRequests: LeaveRecord[];
    };

export function planLeaveRejectionTransition(params: {
  leaveRequests: readonly LeaveRecord[];
  leaveId?: string;
  approveToken?: string;
}): LeaveRejectionPlanResult {
  const matchingLeaves = findMatchingLeaveRecords(params.leaveRequests, params);
  if (matchingLeaves.length === 0) return { status: "not_found" };

  const targetStaffId = matchingLeaves[0].staffId;
  const matchingIds = new Set(matchingLeaves.map((l) => l.id));
  const nextLeaveRequests = params.leaveRequests.map((l) =>
    matchingIds.has(l.id) ? { ...l, status: "rejected" as const } : l,
  );

  return {
    status: "updated",
    targetStaffId,
    rejectedCount: matchingLeaves.length,
    nextLeaveRequests,
  };
}

export type PendingLeaveCancellationPlanResult =
  | { ok: false; error: string }
  | {
      ok: true;
      targetStaffId: string;
      pendingLeaves: LeaveRecord[];
      nextLeaveRequests: LeaveRecord[];
    };

export function planPendingLeaveCancellation(params: {
  leaveRequests: readonly LeaveRecord[];
  leaveId?: string;
  approveToken?: string;
  actorStaffId?: string | null;
  isManager: boolean;
}): PendingLeaveCancellationPlanResult {
  const matchingLeaves = findMatchingLeaveRecords(params.leaveRequests, {
    leaveId: params.leaveId,
    approveToken: params.approveToken,
    preferSingleIdWhenNoToken: true,
  });

  if (matchingLeaves.length === 0) {
    return { ok: false, error: "Phiếu nghỉ phép không tồn tại hoặc đã bị xóa." };
  }

  const pendingLeaves = matchingLeaves.filter(
    (l) => l.status === "pending" && !isEffectiveApprovedLeave(l),
  );
  if (pendingLeaves.length === 0) {
    return {
      ok: false,
      error: "Chỉ có thể hủy các phiếu đăng ký nghỉ phép đang ở trạng thái Chờ duyệt.",
    };
  }

  if (!params.isManager) {
    const isOwner =
      Boolean(params.actorStaffId) &&
      pendingLeaves.every((l) => l.staffId === params.actorStaffId);
    if (!isOwner) {
      return {
        ok: false,
        error: "Bạn chỉ có quyền hủy phiếu nghỉ phép đang chờ duyệt của chính mình.",
      };
    }
  }

  const pendingIds = new Set(pendingLeaves.map((l) => l.id));
  const nextLeaveRequests = params.leaveRequests.filter((l) => !pendingIds.has(l.id));

  return {
    ok: true,
    targetStaffId: pendingLeaves[0].staffId,
    pendingLeaves,
    nextLeaveRequests,
  };
}

/**
 * [QWEN3] Quy tắc gửi email báo cho Tiến & Nghĩa khi hệ thống TỰ ĐỘNG DUYỆT nghỉ phép:
 * - Nếu toàn bộ các ca tự động duyệt thuộc tuần sau (không có ca nào rơi vào T2–T6 tuần hiện tại) -> bỏ qua gửi/BCC cho Tiến & Nghĩa (chỉ báo cá nhân).
 * - Nếu có ít nhất 1 ca rơi vào tuần hiện tại (T2–T6) -> vẫn gửi email cho Tiến & Nghĩa để nắm và điều phối vị trí.
 */
export function shouldSkipManagerBccForAutoApprovedLeave(
  dates: readonly string[],
  referenceDate: Date = new Date(),
): boolean {
  return !dates.some((date) => isIntraWeekDate(date, referenceDate));
}
