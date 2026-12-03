import {
  addDays,
  compareAsc,
  endOfMonth,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfToday,
  startOfWeek,
} from "date-fns";

export function getWeekStart(date = new Date()) {
  return format(startOfWeek(date, { weekStartsOn: 1 }), "yyyy-MM-dd");
}

export function getNextWeekStart(date = new Date()) {
  return format(
    addDays(startOfWeek(date, { weekStartsOn: 1 }), 7),
    "yyyy-MM-dd",
  );
}

export function getWeekStartFromInput(value?: string | null) {
  if (!value) {
    const today = new Date();
    // Chủ nhật (getDay()===0) → hiển thị tuần kế tiếp
    return today.getDay() === 0 ? getNextWeekStart(today) : getWeekStart(today);
  }

  const parsed = parseISO(value);
  if (!isValid(parsed)) {
    const today = new Date();
    return today.getDay() === 0 ? getNextWeekStart(today) : getWeekStart(today);
  }

  return format(startOfWeek(parsed, { weekStartsOn: 1 }), "yyyy-MM-dd");
}

export function getMonthKey(value?: string | null) {
  if (!value) {
    return format(new Date(), "yyyy-MM");
  }

  const parsed = parseISO(`${value}-01`);
  if (!isValid(parsed)) {
    return format(new Date(), "yyyy-MM");
  }

  return format(parsed, "yyyy-MM");
}

export function getMonthBounds(monthKey: string) {
  const parsed = parseISO(`${monthKey}-01`);
  return {
    start: format(startOfMonth(parsed), "yyyy-MM-dd"),
    end: format(endOfMonth(parsed), "yyyy-MM-dd"),
  };
}

export function getWeekDates(weekStart: string) {
  const parsed = parseISO(weekStart);
  return Array.from({ length: 6 }, (_, index) => {
    const date = addDays(parsed, index);
    return {
      date: format(date, "yyyy-MM-dd"),
      weekday: date.getDay(),
      label: format(date, "dd/MM"),
    };
  });
}

export function formatDate(isoDate: string, pattern = "dd/MM/yyyy") {
  return format(parseISO(isoDate), pattern);
}

/** Kiểm tra weekStart có phải tuần hiện tại hoặc tuần kế tiếp */
export function isCurrentOrNextWeek(weekStart: string): boolean {
  const current = getWeekStart();
  const next = getNextWeekStart();
  return weekStart === current || weekStart === next;
}

/** Tương tự như kiểm tra khóa ca làm, nhận biết ca đã qua so với hiện tại (theo giờ) */
export function isPastShift(dateStr: string, shift: string): boolean {
  if (!dateStr) return false;
  const parsedDate = parseISO(dateStr);
  const today = startOfToday();
  const dateDiff = compareAsc(parsedDate, today);

  if (dateDiff < 0) {
    return true; // Ngày ở trong quá khứ
  }
  if (dateDiff > 0) {
    return false; // Ngày ở tương lai
  }

  // Ngày hiện tại (hôm nay) - Dùng múi giờ Việt Nam (UTC+7) để đảm bảo đồng nhất
  const vnTime = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const currentHour = vnTime.getHours();
  
  if (shift === "morning") {
    return currentHour >= 12; // Quá 12h trưa -> khóa ca sáng
  }
  if (shift === "afternoon") {
    return currentHour >= 18; // Quá 18h -> khóa ca chiều
  }
  return false;
}

/** Kiểm tra xem một ngày có phải là ngày lễ đã định nghĩa không */
export function isHoliday(dateStr: string, holidays: { date: string }[]): boolean {
  return holidays.some((h) => h.date === dateStr);
}

/**
 * Kiểm tra xem một ca cụ thể có phải là ca nghỉ mặc định không.
 * Bao gồm:
 * - Chủ Nhật (cả ngày)
 * - Thứ 7 (chiều)
 * - Các ngày lễ được định nghĩa
 */
export function isOffDay(
  dateStr: string,
  shift: "morning" | "afternoon",
  holidays: { date: string }[]
): boolean {
  if (isHoliday(dateStr, holidays)) return true;

  const date = parseISO(dateStr);
  const dayOfWeek = date.getDay();

  if (dayOfWeek === 0) return true; // Chủ Nhật
  if (dayOfWeek === 6 && shift === "afternoon") return true; // Chiều Thứ 7

  return false;
}

const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";
const VIETNAM_WEEKDAY_NAMES = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
] as const;

export interface VietnamDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = Chủ Nhật, 1 = Thứ Hai, ..., 6 = Thứ Bảy */
  weekday: number;
  isoDate: string;
}

/**
 * [QWEN3] Trích xuất ngày/giờ chuẩn theo múi giờ Việt Nam (Asia/Ho_Chi_Minh / UTC+7),
 * độc lập hoàn toàn với múi giờ hệ điều hành của server (UTC trên Vercel/GitHub Actions).
 */
export function getVietnamDateParts(referenceDate: Date = new Date()): VietnamDateParts {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(referenceDate);
  const getNum = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  const year = getNum("year");
  const month = getNum("month");
  const day = getNum("day");
  const hour = getNum("hour");
  const minute = getNum("minute");
  const isoDate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const weekday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();

  return { year, month, day, hour, minute, weekday, isoDate };
}

/**
 * [QWEN3] Trả về ngày Thứ Hai (yyyy-MM-dd) cần sinh/chốt lịch tự động theo giờ Việt Nam:
 * - Nếu hôm nay là Chủ Nhật (weekday === 0): trả về Thứ Hai tuần TỚI (ngày mai).
 * - Các ngày khác (T2–T7): trả về Thứ Hai tuần HIỆN TẠI.
 */
export function getAutoScheduleWeekStart(referenceDate: Date = new Date()): string {
  const vn = getVietnamDateParts(referenceDate);
  const baseUtc = new Date(Date.UTC(vn.year, vn.month - 1, vn.day, 12, 0, 0));
  const diffToTargetMonday = vn.weekday === 0 ? 1 : -(vn.weekday - 1);
  baseUtc.setUTCDate(baseUtc.getUTCDate() + diffToTargetMonday);

  const y = baseUtc.getUTCFullYear();
  const m = String(baseUtc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(baseUtc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * [QWEN3] Lấy thông tin ngày mai theo múi giờ Việt Nam (dùng cho email báo cáo nghỉ phép 19:00).
 */
export function getVietnamTomorrowInfo(referenceDate: Date = new Date()) {
  const vn = getVietnamDateParts(referenceDate);
  const tomorrowUtc = new Date(Date.UTC(vn.year, vn.month - 1, vn.day + 1, 12, 0, 0));

  const y = tomorrowUtc.getUTCFullYear();
  const m = String(tomorrowUtc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tomorrowUtc.getUTCDate()).padStart(2, "0");
  const tomorrowWeekday = tomorrowUtc.getUTCDay();
  const tomorrowDayName = VIETNAM_WEEKDAY_NAMES[tomorrowWeekday];
  const tomorrowDisplay = `${d}/${m}/${y}`;

  return {
    todayIso: vn.isoDate,
    todayWeekday: vn.weekday,
    tomorrowIso: `${y}-${m}-${d}`,
    tomorrowDisplay,
    tomorrowWeekday,
    tomorrowDayName,
    fullDateLabel: `${tomorrowDayName}, ngày ${tomorrowDisplay}`,
  };
}


