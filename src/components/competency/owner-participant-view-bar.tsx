"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, LockOpen, ShieldAlert, ShieldCheck } from "lucide-react";
import type { OwnerPreviewParticipantOption } from "@/lib/competency-owner-preview";

interface OwnerParticipantViewBarProps {
  participants: OwnerPreviewParticipantOption[];
  selectedStaffId: string;
  simulateOpen: boolean;
  realWindowIsOpen: boolean;
  activeView: "ca-nhan" | "tap-the" | "giai-lao";
  selfIsParticipant: boolean;
}

/**
 * [QWEN3] Thanh điều khiển góc nhìn Người tham gia dành riêng cho Chủ dự án.
 * - Chọn bất kỳ điều dưỡng nào (nội bộ & ngoài PK) để nhìn đúng giao diện người đó thấy.
 * - Bật/tắt mô phỏng cổng mở ngay cả ngày thường (T2–T6) để bấm thử bài khảo sát.
 * - Luôn vận hành ở chế độ chỉ đọc an toàn — tuyệt đối không ghi dữ liệu vào Google Sheets.
 */
export function OwnerParticipantViewBar({
  participants,
  selectedStaffId,
  simulateOpen,
  realWindowIsOpen,
  activeView,
  selfIsParticipant,
}: OwnerParticipantViewBarProps) {
  const router = useRouter();

  const internalList = participants.filter((p) => !p.isExternal);
  const externalList = participants.filter((p) => p.isExternal);
  const activeParticipant = participants.find((p) => p.staffId === selectedStaffId) || null;

  function buildUrl(nextStaffId: string, nextSim: boolean) {
    const params = new URLSearchParams();
    if (activeView === "tap-the") {
      params.set("tab", "tap-the");
    } else if (activeView === "giai-lao") {
      params.set("tab", "giai-lao");
    }
    if (nextStaffId) {
      params.set("as", nextStaffId);
    }
    if (nextSim && !realWindowIsOpen) {
      params.set("sim", "1");
    }
    const qs = params.toString();
    return qs ? `/phat-trien?${qs}` : "/phat-trien";
  }

  function handleChangeParticipant(nextStaffId: string) {
    router.replace(buildUrl(nextStaffId, simulateOpen));
  }

  function handleToggleSimulateOpen() {
    const targetId = selectedStaffId || participants[0]?.staffId || "";
    router.replace(buildUrl(targetId, !simulateOpen));
  }

  return (
    <div className="rounded-3xl border border-amber-300/90 bg-gradient-to-r from-amber-50/95 via-teal-50/70 to-white p-3.5 sm:p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
            <Eye className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              Góc nhìn Người tham gia (Chủ dự án)
            </p>
            <p className="text-[11px] text-slate-600 leading-snug">
              {activeParticipant
                ? `Đang xem giao diện thật của ${activeParticipant.name} (${activeParticipant.primaryPositionName})`
                : "Chọn 1 điều dưỡng để xem đúng giao diện người tham gia"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100/80 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            Chế độ thử nghiệm an toàn • Không lưu Sheets
          </span>
          <Link
            href="/phat-trien?view=quan-ly"
            className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50 transition"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Về Quản lý
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="owner-preview-participant-select" className="sr-only">
          Chọn điều dưỡng để xem góc nhìn người tham gia
        </label>
        <select
          id="owner-preview-participant-select"
          value={selectedStaffId}
          onChange={(e) => handleChangeParticipant(e.target.value)}
          className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xs focus:border-teal-500 focus:outline-none"
        >
          {selfIsParticipant && (
            <option value="">Tài khoản của chính tôi (chế độ thường)</option>
          )}
          {internalList.length > 0 && (
            <optgroup label={`Điều dưỡng Nội bộ (${internalList.length})`}>
              {internalList.map((p) => (
                <option key={p.staffId} value={p.staffId}>
                  {p.name} — {p.primaryPositionName}
                </option>
              ))}
            </optgroup>
          )}
          {externalList.length > 0 && (
            <optgroup label={`Điều dưỡng Ngoài PK (${externalList.length})`}>
              {externalList.map((p) => (
                <option key={p.staffId} value={p.staffId}>
                  {p.name} — {p.primaryPositionName} (Ngoài PK)
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {!realWindowIsOpen ? (
          <button
            type="button"
            onClick={handleToggleSimulateOpen}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              simulateOpen
                ? "border-teal-600 bg-teal-600 text-white shadow-sm hover:bg-teal-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <LockOpen className="h-3.5 w-3.5" />
            {simulateOpen ? "Đang mô phỏng cổng mở" : "Mô phỏng cổng mở (T2–T6)"}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800">
            Cổng thực tế đang mở (T7–CN)
          </span>
        )}
      </div>
    </div>
  );
}
