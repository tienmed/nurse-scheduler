"use client";

import { useState, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { AlertTriangle, Calendar, Loader2, Trash2, X } from "lucide-react";
import type { LeaveRecord } from "@/lib/types";
import { LEAVE_REASON_LABELS, LEAVE_SHIFT_LABELS } from "@/lib/constants";

export interface CancelPendingLeaveModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  staffName?: string;
  items: LeaveRecord[];
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * [QWEN3] Hộp thoại xác nhận hủy phiếu/ca nghỉ phép ở trạng thái Chờ duyệt
 * - Dùng chung cho cả Cá nhân và Người duyệt
 * - Cho phép nhập lý do hủy (tùy chọn)
 */
export function CancelPendingLeaveModal({
  open,
  title = "Xác nhận hủy phiếu nghỉ phép",
  subtitle = "Phiếu đang ở trạng thái chờ duyệt",
  staffName,
  items,
  isSubmitting = false,
  onClose,
  onConfirm,
}: CancelPendingLeaveModalProps) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
    }
  }, [open]);

  if (!open || items.length === 0) return null;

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
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>
          </div>
        </div>

        {/* Nội dung tóm tắt phiếu/ca sắp hủy */}
        <div className="mb-4 space-y-2.5">
          {staffName && (
            <p className="text-xs sm:text-sm text-slate-600">
              Nhân sự: <strong className="text-slate-900">{staffName}</strong> ({items.length} ca nghỉ)
            </p>
          )}

          <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
            {items.map((item) => {
              let dateLabel = item.date;
              try {
                dateLabel = format(parseISO(item.date), "EEEE, dd/MM/yyyy", { locale: vi });
              } catch {}
              const shiftLabel = LEAVE_SHIFT_LABELS[item.shift] || item.shift;
              const reasonLabel = LEAVE_REASON_LABELS[item.reason] || item.reason;

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs border border-slate-100"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                    <span className="font-semibold text-slate-800 capitalize truncate">
                      {dateLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded-md bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                      {shiftLabel}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">{reasonLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              Hành động này sẽ <strong>xóa hẳn dòng phiếu</strong> khỏi hệ thống Google Sheets và không thể hoàn tác.
            </span>
          </div>
        </div>

        {/* Ô nhập lý do hủy (tùy chọn) */}
        <div className="mb-6 space-y-1.5">
          <label
            htmlFor="cancel-leave-reason"
            className="block text-xs font-bold text-slate-700"
          >
            Lý do hủy <span className="font-normal text-slate-400">(không bắt buộc)</span>
          </label>
          <textarea
            id="cancel-leave-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isSubmitting}
            maxLength={300}
            placeholder="Ví dụ: Thay đổi kế hoạch cá nhân, đăng ký nhầm ca..."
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
            onClick={() => onConfirm(reason.trim())}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            {isSubmitting ? "Đang hủy..." : "Xác nhận hủy"}
          </button>
        </div>
      </div>
    </div>
  );
}
