"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  ChevronDown,
  ChevronUp,
  UserRoundCheck,
  Briefcase,
  UserX,
  Search,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { Pill } from "@/components/pill";
import { EmptyState } from "@/components/empty-state";
import { StaffUpcomingLookup } from "@/components/staff-upcoming-lookup";
import { WEEKDAY_LABELS, SHIFT_LABELS } from "@/lib/constants";
import type { Position, ShiftType, StaffMember } from "@/lib/types";

interface UnassignedSlotEntry {
  staffId: string;
  staffName: string;
  slots: {
    date: string;
    shift: ShiftType;
    dayOfWeek: number;
  }[];
}

interface RotationWarningEntry {
  staffId: string;
  staffName: string;
  positionId: string;
  positionName: string;
  durationDays: number;
  months: number;
  firstDate: string;
}

interface StaffUpcomingItem {
  staff: StaffMember;
  combined: {
    date: string;
    shift: ShiftType;
    positionName: string;
  }[];
}

interface DashboardDeepAnalysisProps {
  rotationWarnings: RotationWarningEntry[];
  unassignedStaffList: UnassignedSlotEntry[];
  staffUpcomingAssignments: StaffUpcomingItem[];
}

export function DashboardDeepAnalysis({
  rotationWarnings,
  unassignedStaffList,
  staffUpcomingAssignments,
}: DashboardDeepAnalysisProps) {
  // Mặc định mở tab tra cứu nhanh, các tab phân tích sâu có thể click xem
  const [activeTab, setActiveTab] = useState<"lookup" | "rotation" | "unassigned">("lookup");
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="mt-8 rounded-[28px] border border-slate-200/80 bg-white/70 p-4 sm:p-6 backdrop-blur-md shadow-sm">
      {/* HEADER CỦA KHỐI PHÂN TÍCH */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full ring-1 ring-teal-200/50">
              <Sparkles className="h-3 w-3" />
              Phân tích chuyên sâu & Tra cứu
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">•</span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              Dự báo luân chuyển, nhân sự trống việc & lịch cá nhân
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            Trung tâm Điều hành Bổ trợ
          </h3>
        </div>

        {/* Nút thu nhỏ/mở rộng trên di động */}
        <div className="flex items-center gap-2">
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 transition px-2.5 py-1.5 rounded-xl hover:bg-teal-50"
          >
            Mở Báo cáo đầy đủ
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-xs"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="h-4 w-4" />
                <span className="hidden sm:inline">Thu gọn</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                <span className="hidden sm:inline">Mở rộng ({rotationWarnings.length + unassignedStaffList.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="pt-4 space-y-5 animate-in fade-in-50 duration-200">
          {/* TAB CHUYỂN ĐỔI CHẾ ĐỘ XEM */}
          <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("lookup")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "lookup"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              Tra cứu lịch nhân sự (14 ngày)
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("rotation")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "rotation"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <UserRoundCheck className="h-3.5 w-3.5" />
              Luân chuyển vị trí (&gt;6 tháng)
              {rotationWarnings.length > 0 && (
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  activeTab === "rotation" ? "bg-white text-teal-800" : "bg-rose-100 text-rose-700"
                }`}>
                  {rotationWarnings.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("unassigned")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "unassigned"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <UserX className="h-3.5 w-3.5" />
              Nhân sự trống việc (7 ngày)
              {unassignedStaffList.length > 0 && (
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  activeTab === "unassigned" ? "bg-white text-teal-800" : "bg-amber-100 text-amber-700"
                }`}>
                  {unassignedStaffList.length}
                </span>
              )}
            </button>
          </div>

          {/* NỘI DUNG TỪNG TAB */}
          {activeTab === "lookup" && (
            <div className="space-y-2">
              <StaffUpcomingLookup items={staffUpcomingAssignments} />
            </div>
          )}

          {activeTab === "rotation" && (
            <div>
              {rotationWarnings.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rotationWarnings.map((warning) => (
                    <div
                      key={`${warning.staffId}-${warning.positionId}`}
                      className="group relative overflow-hidden rounded-[20px] border border-slate-200 bg-white p-4 transition-all hover:border-teal-500/30 hover:shadow-md"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
                            <UserRoundCheck className="h-4 w-4" />
                          </div>
                          <Pill tone="rose" className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            {warning.months} Tháng
                          </Pill>
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                            {warning.staffName}
                          </h4>
                          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                            <Briefcase className="h-3 w-3 text-slate-400" />
                            Vị trí: {warning.positionName}
                          </p>
                        </div>
                        <div className="pt-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full bg-teal-500"
                              style={{ width: `${Math.min(100, (warning.durationDays / 180) * 100)}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                            <span>Bắt đầu: {format(parseISO(warning.firstDate), "dd/MM/yyyy")}</span>
                            <span className="text-teal-600 font-bold">{warning.durationDays} ngày</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={UserRoundCheck}
                  title="Nhân sự xoay tua an toàn"
                  description="Hiện không có điều dưỡng nào đảm nhiệm cố định một vị trí quá 6 tháng liên tục."
                  tone="teal"
                />
              )}
            </div>
          )}

          {activeTab === "unassigned" && (
            <div>
              {unassignedStaffList.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {unassignedStaffList.map(({ staffId, staffName, slots }) => (
                    <div
                      key={staffId}
                      className="rounded-[20px] border border-amber-200/80 bg-amber-50/50 p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 border border-amber-200 text-amber-600">
                            <UserX className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 text-sm">{staffName}</p>
                            <p className="text-xs text-slate-500">
                              Trống {slots.length} ca trong 7 ngày tới
                            </p>
                          </div>
                        </div>
                        <Pill tone="amber" className="text-[10px] py-0.5 px-2 font-bold">{slots.length} ca trống</Pill>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1">
                        {slots.slice(0, 6).map((s) => (
                          <span
                            key={`${s.date}-${s.shift}`}
                            className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200 shadow-2xs"
                          >
                            {WEEKDAY_LABELS[s.dayOfWeek]} · {SHIFT_LABELS[s.shift]}
                          </span>
                        ))}
                        {slots.length > 6 && (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            +{slots.length - 6} ca khác
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Briefcase}
                  title="Không có nhân sự trống việc"
                  description="Toàn bộ điều dưỡng đều đã được bố trí vị trí hoặc đang nghỉ phép hợp lệ trong 7 ngày tới."
                  tone="teal"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
