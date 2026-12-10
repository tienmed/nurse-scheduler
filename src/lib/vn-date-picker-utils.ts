export const VN_WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

export interface CalendarDayCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  isWeekend: boolean;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const VN_DATE_RE = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Kiểm tra bộ (year, month 1..12, day 1..31) có tồn tại thực tế trong lịch Dương hay không */
export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** Chuyển chuỗi ISO (yyyy-MM-dd) sang định dạng hiển thị Việt Nam (dd/mm/yyyy) */
export function isoToVnDate(iso?: string | null): string {
  if (!iso) return "";
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return "";
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** Chuyển chuỗi ngày Việt Nam (dd/mm/yyyy, d/m/yyyy, dd-mm-yyyy, dd.mm.yyyy) sang ISO (yyyy-MM-dd) */
export function vnDateToIso(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const vnMatch = VN_DATE_RE.exec(trimmed);
  if (vnMatch) {
    const day = Number(vnMatch[1]);
    const month = Number(vnMatch[2]);
    const year = Number(vnMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  // Hỗ trợ trường hợp dán thẳng ISO yyyy-MM-dd
  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  return null;
}

/** Lấy ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) ở dạng ISO yyyy-MM-dd */
export function getTodayVnIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/** Tách year và monthIndex0 (0..11) từ chuỗi ISO hợp lệ */
export function parseIsoYearMonth(iso?: string | null): { year: number; monthIndex0: number } | null {
  if (!iso) return null;
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return { year, monthIndex0: month - 1 };
}

/**
 * Xây dựng lưới lịch 6 tuần (42 ô) theo chuẩn Thứ Hai đầu tuần (T2 -> CN).
 * monthIndex0: 0 = Tháng 1, ..., 11 = Tháng 12.
 */
export function buildMondayFirstMonthGrid(year: number, monthIndex0: number): CalendarDayCell[] {
  const firstOfMonthUtc = new Date(Date.UTC(year, monthIndex0, 1));
  // getUTCDay(): 0 = CN, 1 = T2, ..., 6 = T7 -> chuyển sang offset tính từ T2 (0..6)
  const mondayOffset = (firstOfMonthUtc.getUTCDay() + 6) % 7;
  const startUtc = new Date(Date.UTC(year, monthIndex0, 1 - mondayOffset));

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(startUtc.getTime() + i * 86_400_000);
    const cYear = cellDate.getUTCFullYear();
    const cMonth0 = cellDate.getUTCMonth();
    const cDay = cellDate.getUTCDate();
    const colIndex = i % 7; // 0=T2 ... 5=T7, 6=CN

    cells.push({
      iso: `${cYear}-${pad2(cMonth0 + 1)}-${pad2(cDay)}`,
      day: cDay,
      inCurrentMonth: cYear === year && cMonth0 === monthIndex0,
      isWeekend: colIndex >= 5,
    });
  }

  return cells;
}

/** Dịch chuyển tháng (+1 hoặc -1) */
export function shiftCalendarMonth(
  year: number,
  monthIndex0: number,
  delta: number
): { year: number; monthIndex0: number } {
  const d = new Date(Date.UTC(year, monthIndex0 + delta, 1));
  return { year: d.getUTCFullYear(), monthIndex0: d.getUTCMonth() };
}
