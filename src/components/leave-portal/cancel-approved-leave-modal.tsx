"use client";

import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  X,
} from "lucide-react";
import type { LeaveRecord } from "@/lib/types";
import { LEAVE_REASON_LABELS, LEAVE_SHIFT_LABELS } from "@/lib/constants";
import {
  classifyLeaveCancelScope,
  type CancelShiftChoice,
} from "@/lib/leave-cancel-logic";

export interface CancelApprovedLeaveModalProps {
  open: boolean;
  leave: LeaveRecord | null;
  staffName: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (payload: { cancelType: CancelShiftChoice; reason: string }) => void;
}

/**
 * [QWEN3] Hộp thoại xác nhận cá nhân tự hủy ca nghỉ đã duyệt:
 * - Tự nhận diện Tuần sau (tự động hủy, chỉ báo cá nhân) vs Trong tuần (gửi ĐD Nghĩa duyệt kèm gợi ý vị trí).
 * - Hỗ trợ hủy cả ngày hoặc nửa buổi Sáng/Chiều nếu ca gốc là full-day.
 */
export function CancelApprovedLeaveModal({
  open,
  leave,
  staffName,
  isSubmitting = false,
  onClose,
  onConfirm,
}: CancelApprovedLeaveModalProps) {
  const [cancelType, setCancelType] = useState<CancelShiftChoice>("all");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setCancelType("all");
      setReason("");
    }
  }, [open, leave?.id]);

  if (!open || !leave) return null;

  const scope = classifyLeaveCancelScope(leave.date);
  const isFutureWeek = scope === "future_week";

  let dateLabel = leave.date;
  try {
    dateLabel = format(parseISO(leave.date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const shiftLabel = LEAVE_SHIFT_LABELS[leave.shift] || leave.shift;
  const reasonLabel = LEAVE_REASON_LABELS[leave.reason] || leave.reason;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md animate-in fade-in zoom-in-95 duration-200 rounded-[28px] border border-white/80 bg-white p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          title="Đóng"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Tiêu đề */}
        <div className="mb-4 flex items-center gap-3 pr-6">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
              isFutureWeek
                ? "border-teal-200 bg-teal-50 text-teal-600"
                : "border-amber-200 bg-amber-50 text-amber-600"
            }`}
          >
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              {isFutureWeek ? "Hủy phép tự động (Tuần sau)" : "Gửi yêu cầu hủy phép (Trong tuần)"}
            </h2>
            <p className="text-xs text-slate-500">
              Nhân sự: <strong className="text-slate-700">{staffName}</strong>
            </p>
          </div>
        </div>

        {/* Tóm tắt ca nghỉ */}
        <div className="mb-4 space-y-2.5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 capitalize">
              <Calendar className="h-4 w-4 text-teal-600 shrink-0" />
              <span>{dateLabel}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 font-bold text-teal-800">
                {shiftLabel}
              </span>
              <span className="font-semibold text-slate-700">{reasonLabel}</span>
            </div>
          </div>

          {/* Ghi chú quy trình theo phạm vi tuần */}
          {isFutureWeek ? (
            <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5 text-xs text-teal-900 leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
              <span>
                Ngày nghỉ thuộc <strong>tuần sau</strong> nên sẽ được{" "}
                <strong>tự động hủy ngay</strong>. Hệ thống chỉ gửi email xác nhận riêng cho bạn (không thông báo cho Tiến và Nghĩa).
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900 leading-relaxed">
              <Clock className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                Do rơi vào <strong>tuần làm việc hiện tại</strong>, yêu cầu sẽ được gửi kèm{" "}
                <strong>gợi ý bố trí vị trí</strong> tới <strong>ĐD Nghĩa</strong> phê duyệt. Khi được duyệt, hệ thống sẽ báo tới bạn và <strong>Quản lý Tiến</strong>.
              </span>
            </div>
          )}
        </div>

        {/* Chọn hủy cả ngày / nửa buổi nếu ca gốc là full-day */}
        {leave.shift === "full-day" && (
          <div className="mb-4 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div className="text-xs font-bold text-slate-700">Chọn phạm vi muốn hủy phép:</div>
            <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700">
              <input
                type="radio"
                name="approved-cancel-type"
                value="all"
                checked={cancelType === "all"}
                onChange={() => setCancelType("all")}
                disabled={isSubmitting}
                className="text-teal-600 focus:ring-teal-500"
              />
              <span className="font-medium">Hủy cả ngày (Đi làm cả ngày)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700">
              <input
                type="radio"
                name="approved-cancel-type"
                value="morning"
                checked={cancelType === "morning"}
                onChange={() => setCancelType("morning")}
                disabled={isSubmitting}
                className="text-teal-600 focus:ring-teal-500"
              />
              <span className="font-medium">Chỉ hủy ca Sáng (Giữ phép Chiều)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700">
              <input
                type="radio"
                name="approved-cancel-type"
                value="afternoon"
                checked={cancelType === "afternoon"}
                onChange={() => setCancelType("afternoon")}
                disabled={isSubmitting}
                className="text-teal-600 focus:ring-teal-500"
              />
              <span className="font-medium">Chỉ hủy ca Chiều (Giữ phép Sáng)</span>
            </label>
          </div>
        )}

        {/* Lý do hủy (tùy chọn) */}
        <div className="mb-5 space-y-1.5">
          <label
            htmlFor="cancel-approved-leave-reason"
            className="block text-xs font-bold text-slate-700"
          >
            Lý do hủy phép <span className="font-normal text-slate-400">(không bắt buộc)</span>
          </label>
          <textarea
            id="cancel-approved-leave-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isSubmitting}
            maxLength={300}
            placeholder="Ví dụ: Đã sắp xếp xong việc gia đình, có thể đi làm bình thường..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
          />
        </div>

        {/* Nút thao tác */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            Quay lại
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm({ cancelType, reason: reason.trim() })}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md transition disabled:opacity-60 ${
              isFutureWeek
                ? "bg-teal-600 shadow-teal-600/20 hover:bg-teal-700"
                : "bg-amber-600 shadow-amber-600/20 hover:bg-amber-700"
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Briefcase className="h-4 w-4" />
            )}
            {isSubmitting
              ? "Đang xử lý..."
              : isFutureWeek
                ? "Xác nhận hủy ngay"
                : "Gửi ĐD Nghĩa duyệt"}
          </button>
        </div>
      </div>
    </div>
  );
}
