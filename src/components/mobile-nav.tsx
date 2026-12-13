"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  CalendarDays,
  Grid3X3,
  HeartPulse,
  MoreHorizontal,
  X,
  LayoutTemplate,
  MapPin,
  Users,
  FileSpreadsheet,
  LogOut,
  UserCheck,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Pill } from "@/components/pill";
import { ROLE_LABELS } from "@/lib/constants";
import type { SessionUser } from "@/lib/types";

interface MobileNavProps {
  currentPath: string;
  editable: boolean;
  user: SessionUser | null;
  authEnabled: boolean;
  onSignOutAction?: () => Promise<void>;
}

export function MobileNav({
  currentPath,
  editable,
  user,
  authEnabled,
}: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);

  // 4 Tab chính trên màn hình điện thoại
  const primaryTabs = [
    { href: "/", label: "Tổng quan", icon: ClipboardList },
    { href: "/schedule", label: "Lịch tuần", icon: CalendarDays },
    ...(editable
      ? [{ href: "/room-assignment", label: "Phân phòng", icon: Grid3X3 }]
      : []),
    { href: "/dang-ky-phep", label: "Cổng ĐK", icon: HeartPulse },
  ];

  // Các mục mở rộng trong menu "Thêm..."
  const secondaryTabs = [
    ...(editable
      ? [
          { href: "/template", label: "Cấu hình lịch", icon: LayoutTemplate, desc: "Đóng/mở phòng, bật/tắt ca & ngày lễ" },
          { href: "/areas", label: "Khu vực & Vị trí", icon: MapPin, desc: "Quản lý sảnh, tầng và định mức" },
          { href: "/staff", label: "Danh sách nhân sự", icon: Users, desc: "Quản lý điều dưỡng và phân quyền" },
        ]
      : []),
    { href: "/ca-nhan", label: "App Cá nhân", icon: HeartPulse, desc: "Lịch tuần, giờ tích lũy & phát triển cá nhân" },
    { href: "/phat-trien", label: "Phát triển Năng lực", icon: UserCheck, desc: "Khảo sát cuối tuần & Biểu đồ Radar 6 trục" },
    { href: "/reports", label: "Báo cáo & Thống kê", icon: FileSpreadsheet, desc: "Xuất bảng chấm công & ma trận Excel" },
    { href: "/magazine", label: "Tạp chí Điều dưỡng", icon: BookOpen, desc: "Bản tin y khoa ngoại trú 2 tuần/lần" },
  ];

  return (
    <>
      {/* BOTTOM NAVIGATION BAR */}
      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-[28px] border border-slate-200/80 bg-white/95 px-2 py-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.12)] backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-5 items-center gap-1">
          {primaryTabs.map(({ href, label, icon: Icon }) => {
            const active = currentPath === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1 text-[10px] font-semibold transition-all duration-200",
                  active
                    ? "bg-teal-600 text-white shadow-md shadow-teal-600/30 scale-[1.02]"
                    : "text-slate-600 hover:text-slate-900 active:scale-95"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-slate-500")} />
                <span className="truncate max-w-[60px] text-center leading-none tracking-tight">{label}</span>
              </Link>
            );
          })}

          {/* Nút THÊM... */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1 text-[10px] font-semibold transition-all duration-200",
              isOpen || secondaryTabs.some((t) => t.href === currentPath)
                ? "bg-slate-900 text-white shadow-md shadow-slate-900/20"
                : "text-slate-600 hover:text-slate-900 active:scale-95"
            )}
            aria-label="Mở menu quản trị mở rộng"
          >
            {isOpen ? (
              <X className="h-4 w-4 shrink-0 text-white" />
            ) : (
              <MoreHorizontal className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate max-w-[60px] text-center leading-none tracking-tight">Thêm</span>
          </button>
        </div>
      </nav>

      {/* BOTTOM SHEET / MODAL MENU MỞ RỘNG */}
      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          {/* Backdrop mờ */}
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm transition-opacity"
            onClick={() => setIsOpen(false)}
          />

          {/* Sheet trượt lên từ dưới */}
          <div className="fixed inset-x-3 bottom-20 z-50 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl animate-in slide-in-from-bottom-4 duration-200 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">{user?.name ?? "Khách"}</p>
                  <p className="text-[10px] text-slate-500">{ROLE_LABELS[user?.role ?? "viewer"]}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Danh sách mục mở rộng */}
            <div className="py-3 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
                Quản lý & Báo cáo
              </p>
              {secondaryTabs.map(({ href, label, icon: Icon, desc }) => {
                const active = currentPath === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl p-3 transition-colors",
                      active
                        ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <div className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      active ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600"
                    )}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold leading-tight">{label}</p>
                      <p className="text-[10px] text-slate-400 truncate">{desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Trạng thái & Đăng xuất */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <div className="flex gap-1.5">
                <Pill tone={!authEnabled ? "amber" : user ? "teal" : "rose"} className="text-[10px] py-0 px-2">
                  {!authEnabled ? "Dữ liệu mẫu" : user ? "Trực tuyến" : "Ngoại tuyến"}
                </Pill>
              </div>
              {authEnabled && user ? (
                <Link
                  href="/api/auth/signout"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
