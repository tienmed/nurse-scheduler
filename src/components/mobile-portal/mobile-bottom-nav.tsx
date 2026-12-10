"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, ClipboardCheck, Compass, Package } from "lucide-react";

interface MobileBottomNavProps {
  surveyOpen?: boolean;
  surveyCompleted?: boolean;
  externalOnly?: boolean;
  showVtyt?: boolean;
}

const NAV_ITEMS = [
  {
    href: "/ca-nhan",
    label: "Tuần này",
    icon: CalendarDays,
    match: (p: string) => p.startsWith("/ca-nhan"),
  },
  {
    href: "/vtyt",
    label: "VTYT",
    icon: Package,
    match: (p: string) => p.startsWith("/vtyt"),
  },
  {
    href: "/dang-ky-phep",
    label: "Nghỉ phép",
    icon: ClipboardCheck,
    match: (p: string) => p.startsWith("/dang-ky-phep"),
  },
  {
    href: "/phat-trien",
    label: "Phát triển",
    icon: Compass,
    match: (p: string) => p.startsWith("/phat-trien"),
  },
  {
    href: "/magazine",
    label: "Tập san",
    icon: BookOpen,
    match: (p: string) => p.startsWith("/magazine"),
  },
];

/**
 * [QWEN3] Thanh điều hướng cố định đáy màn hình cho App Cá nhân hóa Mobile (4 tab).
 * Hỗ trợ thao tác 1 ngón tay, đồng bộ phong cách Teal Glassmorphism của NurseFlow.
 */
export function MobileBottomNav({
  surveyOpen = false,
  surveyCompleted = false,
  externalOnly = false,
  showVtyt = true,
}: MobileBottomNavProps) {
  const pathname = usePathname() || "";

  // [QWEN3] Điều dưỡng ngoài PK chỉ xem không gian Dự án Phát triển, không hiển thị thanh điều hướng nội bộ (Lịch tuần / Nghỉ phép)
  if (externalOnly) {
    return null;
  }

  const visibleItems = showVtyt
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.href !== "/vtyt");

  return (
    <nav
      aria-label="Điều hướng ứng dụng cá nhân điều dưỡng"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-teal-100/90 bg-white/92 backdrop-blur-md shadow-[0_-6px_24px_rgba(15,23,42,0.06)] md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div
        className={`mx-auto grid max-w-lg px-1 py-1.5 ${
          visibleItems.length === 5 ? "grid-cols-5" : "grid-cols-4"
        }`}
      >
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          const showPulse =
            item.href === "/phat-trien" && surveyOpen && !surveyCompleted;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? "bg-teal-50 text-teal-700 font-semibold"
                  : "text-slate-500 hover:text-teal-600"
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                {showPulse && (
                  <span className="absolute -right-1 -top-0.5 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-teal-500 ring-2 ring-white" />
                  </span>
                )}
              </span>
              <span className="leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
