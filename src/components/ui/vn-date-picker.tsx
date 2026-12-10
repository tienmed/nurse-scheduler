"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import {
  VN_WEEKDAY_HEADERS,
  buildMondayFirstMonthGrid,
  getTodayVnIso,
  isoToVnDate,
  parseIsoYearMonth,
  shiftCalendarMonth,
  vnDateToIso,
} from "@/lib/vn-date-picker-utils";

export interface VnDatePickerProps {
  /** Giá trị ISO yyyy-MM-dd (chế độ controlled) */
  value?: string;
  /** Giá trị mặc định ISO yyyy-MM-dd (chế độ uncontrolled cho form HTML) */
  defaultValue?: string;
  /** Callback nhận giá trị ISO yyyy-MM-dd (hoặc "" khi xóa trắng) */
  onChange?: (isoDate: string) => void;
  /** Tên field cho native <form action={...}> */
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** Tông màu nhấn đồng bộ với khu vực giao diện */
  accent?: "teal" | "indigo";
  /** Làm nổi bật Thứ 7, Chủ Nhật bằng sắc thái riêng */
  highlightWeekends?: boolean;
  ariaLabel?: string;
}

export function VnDatePicker({
  value,
  defaultValue = "",
  onChange,
  name,
  id,
  required = false,
  disabled = false,
  placeholder = "dd/mm/yyyy",
  className = "",
  accent = "teal",
  highlightWeekends = true,
  ariaLabel,
}: VnDatePickerProps) {
  const isControlled = value !== undefined;
  const [internalIso, setInternalIso] = useState<string>(defaultValue);
  const currentIso = isControlled ? value : internalIso;

  // Khi người dùng đang gõ tay, giữ chuỗi tạm; khi blur trả về null để hiển thị chuẩn dd/mm/yyyy
  const [draftText, setDraftText] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const todayIso = useMemo(() => getTodayVnIso(), []);
  const initialMonth = useMemo(() => {
    const parsed = parseIsoYearMonth(currentIso) ?? parseIsoYearMonth(todayIso);
    return parsed ?? { year: 2026, monthIndex0: 0 };
  }, [currentIso, todayIso]);

  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex0: number }>(initialMonth);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const displayText = draftText !== null ? draftText : isoToVnDate(currentIso);

  const commitIso = (nextIso: string) => {
    if (!isControlled) {
      setInternalIso(nextIso);
    }
    onChange?.(nextIso);
  };

  const openCalendar = () => {
    if (disabled) return;
    const anchor = parseIsoYearMonth(currentIso) ?? parseIsoYearMonth(todayIso);
    if (anchor) {
      setViewMonth(anchor);
    }
    setIsOpen(true);
  };

  // Đóng popover khi click ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const cells = useMemo(
    () => buildMondayFirstMonthGrid(viewMonth.year, viewMonth.monthIndex0),
    [viewMonth.year, viewMonth.monthIndex0]
  );

  const handleTextChange = (raw: string) => {
    setDraftText(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      commitIso("");
      return;
    }
    const parsedIso = vnDateToIso(trimmed);
    if (parsedIso) {
      commitIso(parsedIso);
      const ym = parseIsoYearMonth(parsedIso);
      if (ym) setViewMonth(ym);
    }
  };

  const handleTextBlur = () => {
    if (draftText === null) return;
    const trimmed = draftText.trim();
    if (!trimmed) {
      commitIso("");
      setDraftText(null);
      return;
    }
    const parsedIso = vnDateToIso(trimmed);
    if (parsedIso) {
      commitIso(parsedIso);
    }
    // Khôi phục lại định dạng chuẩn dd/mm/yyyy của giá trị hợp lệ hiện tại
    setDraftText(null);
  };

  const handleSelectCell = (iso: string) => {
    commitIso(iso);
    setDraftText(null);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    commitIso(todayIso);
    const ym = parseIsoYearMonth(todayIso);
    if (ym) setViewMonth(ym);
    setDraftText(null);
    setIsOpen(false);
  };

  const accentClasses =
    accent === "indigo"
      ? {
          selected: "bg-indigo-600 text-white font-bold shadow-sm hover:bg-indigo-700",
          todayRing: "ring-1 ring-indigo-500 text-indigo-700 font-bold",
          todayBtn: "text-indigo-700 hover:bg-indigo-50",
          iconHover: "hover:text-indigo-600",
        }
      : {
          selected: "bg-teal-600 text-white font-bold shadow-sm hover:bg-teal-700",
          todayRing: "ring-1 ring-teal-500 text-teal-700 font-bold",
          todayBtn: "text-teal-700 hover:bg-teal-50",
          iconHover: "hover:text-teal-600",
        };

  return (
    <div ref={containerRef} className="relative w-full">
      {name ? <input type="hidden" name={name} value={currentIso} /> : null}

      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={displayText}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleTextBlur}
          onFocus={() => {
            if (!disabled && !isOpen) {
              openCalendar();
            }
          }}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-label={ariaLabel}
          className={`${className} pr-10`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => (isOpen ? setIsOpen(false) : openCalendar())}
          aria-label="Mở lịch chọn ngày"
          title="Chọn ngày (Lịch Thứ 2 đầu tuần)"
          className={`absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition ${accentClasses.iconHover} hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-40`}
        >
          <CalendarIcon className="h-4 w-4" />
        </button>
      </div>

      {isOpen && !disabled && (
        <div
          role="dialog"
          aria-label="Lịch chọn ngày chuẩn Việt Nam"
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-[280px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          {/* Thanh điều hướng tháng */}
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setViewMonth((prev) => shiftCalendarMonth(prev.year, prev.monthIndex0, -1))
              }
              aria-label="Tháng trước"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="text-xs font-bold text-slate-800">
              Tháng {String(viewMonth.monthIndex0 + 1).padStart(2, "0")} / {viewMonth.year}
            </span>

            <button
              type="button"
              onClick={() =>
                setViewMonth((prev) => shiftCalendarMonth(prev.year, prev.monthIndex0, 1))
              }
              aria-label="Tháng sau"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Dòng tiêu đề thứ: Bắt buộc T2 -> CN */}
          <div className="mb-1 grid grid-cols-7 gap-1 text-center">
            {VN_WEEKDAY_HEADERS.map((header, idx) => (
              <div
                key={header}
                className={`py-1 text-[11px] font-bold ${
                  highlightWeekends && idx >= 5 ? "text-rose-500" : "text-slate-500"
                }`}
              >
                {header}
              </div>
            ))}
          </div>

          {/* Lưới 42 ô ngày */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isSelected = cell.iso === currentIso;
              const isToday = cell.iso === todayIso;

              let cellStyle = "text-slate-700 hover:bg-slate-100";
              if (!cell.inCurrentMonth) {
                cellStyle = "text-slate-300 hover:bg-slate-50 hover:text-slate-500";
              } else if (highlightWeekends && cell.isWeekend) {
                cellStyle = "text-rose-500/85 hover:bg-rose-50";
              }

              if (isSelected) {
                cellStyle = accentClasses.selected;
              } else if (isToday) {
                cellStyle = `${cellStyle} ${accentClasses.todayRing}`;
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => handleSelectCell(cell.iso)}
                  className={`flex h-8 w-full items-center justify-center rounded-lg text-xs transition ${cellStyle}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Thanh tác vụ dưới */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={handleSelectToday}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${accentClasses.todayBtn}`}
            >
              Hôm nay ({isoToVnDate(todayIso)})
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
