"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
  X,
} from "lucide-react";
import type { LeaveRecord } from "@/lib/types";
import { LEAVE_REASON_LABELS, LEAVE_SHIFT_LABELS } from "@/lib/constants";
import { isEffectiveApprovedLeave } from "@/lib/leave-logic";
import { cancelPendingLeaveAction } from "@/app/dang-ky-phep/actions";
import { CancelPendingLeaveModal } from "./cancel-pending-leave-modal";

interface MyPendingLeavesCardProps {
  staffId: string;
  staffName: string;
  allLeaves: LeaveRecord[];
}

/**
 * [QWEN3] Khối hiển thị các phiếu đăng ký nghỉ phép đang ở trạng thái Chờ duyệt của cá nhân
 * - Cho phép cá nhân tự hủy cả phiếu (theo approveToken) hoặc từng ca lẻ
 * - Mở hộp thoại xác nhận kèm lý do hủy tùy chọn
 */
export function MyPendingLeavesCard({
  staffId,
  staffName,
  allLeaves,
}: MyPendingLeavesCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );
  const [cancelTarget, setCancelTarget] = useState<{
    approveToken?: string;
    leaveId?: string;
    items: LeaveRecord[];
  } | null>(null);

  // Chỉ lấy các ca của cá nhân đang thực sự ở trạng thái Chờ duyệt (chưa qua quá khứ)
  const myPendingLeaves = allLeaves.filter(
    (l) => l.staffId === staffId && l.status === "pending" && !isEffectiveApprovedLeave(l),
  );

  // Nhóm theo approveToken hoặc ngày tạo
  const grouped = myPendingLeaves.reduce<
    Record<
      string,
      {
        token: string;
        createdAt: string;
        items: LeaveRecord[];
      }
    >
  >((acc, leave) => {
    const groupKey = leave.approveToken || `${leave.staffId}-${leave.createdAt?.slice(0, 10) || leave.id}`;
    if (!acc[groupKey]) {
      acc[groupKey] = {
        token: leave.approveToken || "",
        createdAt: leave.createdAt || leave.date,
        items: [],
      };
    }
    acc[groupKey].items.push(leave);
    return acc;
  }, {});

  const groupsList = Object.values(grouped).sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || ""),
  );

  const handleConfirmCancel = (reason: string) => {
    if (!cancelTarget) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await cancelPendingLeaveAction({
        approveToken: cancelTarget.approveToken,
        leaveId: cancelTarget.leaveId,
        reason,
      });

      setCancelTarget(null);
      if (res.success) {
        setFeedback({ type: "success", message: res.message });
        router.refresh();
      } else {
        setFeedback({ type: "error", message: res.message });
      }
    });
  };

  if (groupsList.length === 0 && !feedback) {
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

      {groupsList.length > 0 && (
        <div className="rounded-2xl sm:rounded-3xl border border-amber-200/90 bg-gradient-to-b from-amber-50/60 to-white p-4 sm:p-5 shadow-sm space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Phiếu đăng ký nghỉ phép đang chờ duyệt ({myPendingLeaves.length} ca)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Trong thời gian chờ Quản lý phê duyệt, bạn vẫn có thể chủ động hủy từng ca hoặc hủy toàn bộ phiếu.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {groupsList.map((group, idx) => {
              let createdLabel = group.createdAt;
              try {
                createdLabel = format(parseISO(group.createdAt), "HH:mm dd/MM/yyyy", { locale: vi });
              } catch {}

              return (
                <div
                  key={group.token || idx}
                  className="rounded-2xl border border-amber-200/80 bg-white p-3.5 sm:p-4 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        <Clock className="h-3 w-3" />
                        Chờ duyệt
                      </span>
                      <span>Gửi lúc: {createdLabel}</span>
                      <span>· {group.items.length} ca</span>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        setCancelTarget({
                          approveToken: group.token || undefined,
                          leaveId: group.token ? undefined : group.items[0]?.id,
                          items: group.items,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 hover:border-rose-300 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {group.items.length > 1 ? `Hủy cả phiếu (${group.items.length} ca)` : "Hủy phiếu"}
                    </button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.items.map((item) => {
                      let dateLabel = item.date;
                      try {
                        dateLabel = format(parseISO(item.date), "EEEE, dd/MM/yyyy", { locale: vi });
                      } catch {}
                      const shiftLabel = LEAVE_SHIFT_LABELS[item.shift] || item.shift;
                      const reasonLabel = LEAVE_REASON_LABELS[item.reason] || item.reason;

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 capitalize">
                              <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                              <span className="truncate">{dateLabel}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <span className="rounded bg-teal-50 border border-teal-200 px-1.5 py-0.2 font-bold text-teal-800">
                                {shiftLabel}
                              </span>
                              <span>{reasonLabel}</span>
                              {item.note && (
                                <span className="truncate italic text-slate-400">· {item.note}</span>
                              )}
                            </div>
                          </div>

                          {group.items.length > 1 && (
                            <button
                              type="button"
                              disabled={isPending}
                              title="Hủy riêng ca này"
                              onClick={() =>
                                setCancelTarget({
                                  leaveId: item.id,
                                  items: [item],
                                })
                              }
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <CancelPendingLeaveModal
        open={Boolean(cancelTarget)}
        title="Xác nhận hủy phiếu nghỉ phép"
        subtitle="Bạn đang hủy phiếu nghỉ phép chờ duyệt của chính mình"
        staffName={staffName}
        items={cancelTarget?.items || []}
        isSubmitting={isPending}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
