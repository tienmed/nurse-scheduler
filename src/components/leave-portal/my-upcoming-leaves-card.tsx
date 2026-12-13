"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import type { LeaveRecord } from "@/lib/types";
import { LEAVE_REASON_LABELS, LEAVE_SHIFT_LABELS } from "@/lib/constants";
import { isEffectiveApprovedLeave } from "@/lib/leave-logic";
import {
  classifyLeaveCancelScope,
  isCancelRequestRecord,
  parsePendingCancelRequests,
  type CancelShiftChoice,
} from "@/lib/leave-cancel-logic";
import { requestCancelApprovedLeaveAction } from "@/app/dang-ky-phep/actions";
import { CancelApprovedLeaveModal } from "./cancel-approved-leave-modal";

interface MyUpcomingLeavesCardProps {
  staffId: string;
  staffName: string;
  allLeaves: LeaveRecord[];
}

/**
 * [QWEN3] Khối hiển thị các ngày nghỉ đã duyệt sắp tới của cá nhân để tự hủy phép:
 * - Tuần sau: tự động hủy ngay (chỉ báo cá nhân)
 * - Trong tuần hiện tại: gửi yêu cầu chờ ĐD Nghĩa duyệt kèm gợi ý bố trí vị trí
 */
export function MyUpcomingLeavesCard({
  staffId,
  staffName,
  allLeaves,
}: MyUpcomingLeavesCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedLeave, setSelectedLeave] = useState<LeaveRecord | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );

  // Tập các leaveId đang có yêu cầu hủy trong tuần chờ ĐD Nghĩa duyệt
  const pendingCancelLeaveIds = new Set(
    parsePendingCancelRequests(allLeaves)
      .filter((r) => r.payload.staffId === staffId)
      .map((r) => r.payload.leaveId),
  );

  // Các ca nghỉ đã duyệt của cá nhân từ hôm nay trở đi
  const upcomingApprovedLeaves = allLeaves
    .filter((l) => {
      if (isCancelRequestRecord(l)) return false;
      if (l.staffId !== staffId) return false;
      if (!isEffectiveApprovedLeave(l)) return false;
      return classifyLeaveCancelScope(l.date) !== "past";
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const handleConfirmCancel = (payload: { cancelType: CancelShiftChoice; reason: string }) => {
    if (!selectedLeave) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await requestCancelApprovedLeaveAction({
        leaveId: selectedLeave.id,
        cancelType: payload.cancelType,
        reason: payload.reason,
      });

      setSelectedLeave(null);
      if (res.success) {
        setFeedback({ type: "success", message: res.message });
        router.refresh();
      } else {
        setFeedback({ type: "error", message: res.message });
      }
    });
  };

  if (upcomingApprovedLeaves.length === 0 && !feedback) {
    return null;
  }

  return (
    <div className="space-y-3">
      {feedback && (
        <div
          className={`rounded-2xl p-3.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-sm border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold underline opacity-70 hover:opacity-100 shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {upcomingApprovedLeaves.length > 0 && (
        <div className="rounded-2xl sm:rounded-3xl border border-teal-200/90 bg-gradient-to-b from-teal-50/50 to-white p-4 sm:p-5 shadow-sm space-y-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Lịch nghỉ đã duyệt sắp tới của bạn ({upcomingApprovedLeaves.length} ca)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Các ngày nghỉ ở <strong>tuần sau</strong> có thể tự hủy ngay (chỉ báo email cho bạn). Các ngày nghỉ <strong>trong tuần hiện tại</strong> sẽ gửi ĐD Nghĩa duyệt kèm gợi ý bố trí vị trí.
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {upcomingApprovedLeaves.map((leave) => {
              const scope = classifyLeaveCancelScope(leave.date);
              const isFutureWeek = scope === "future_week";
              const isWaitingApproval = pendingCancelLeaveIds.has(leave.id);

              let dateLabel = leave.date;
              try {
                dateLabel = format(parseISO(leave.date), "EEEE, dd/MM/yyyy", { locale: vi });
              } catch {}

              const shiftLabel = LEAVE_SHIFT_LABELS[leave.shift] || leave.shift;
              const reasonLabel = LEAVE_REASON_LABELS[leave.reason] || leave.reason;

              return (
                <div
                  key={leave.id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 capitalize">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      <span className="truncate">{dateLabel}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                      <span className="rounded bg-teal-50 border border-teal-200 px-1.5 py-0.2 font-bold text-teal-800">
                        {shiftLabel}
                      </span>
                      <span className="font-medium">{reasonLabel}</span>
                      <span
                        className={`rounded-full px-2 py-0.2 text-[10px] font-bold ${
                          isFutureWeek
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {isFutureWeek ? "Tuần sau · Tự hủy" : "Trong tuần · Nghĩa duyệt"}
                      </span>
                    </div>
                  </div>

                  {isWaitingApproval ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                      <Clock className="h-3 w-3" />
                      Chờ duyệt hủy
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setSelectedLeave(leave)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 transition hover:bg-teal-100 hover:border-teal-300 disabled:opacity-50"
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      Hủy phép
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <CancelApprovedLeaveModal
        open={Boolean(selectedLeave)}
        leave={selectedLeave}
        staffName={staffName}
        isSubmitting={isPending}
        onClose={() => setSelectedLeave(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
