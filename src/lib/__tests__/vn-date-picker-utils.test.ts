import { describe, expect, it } from "vitest";
import {
  VN_WEEKDAY_HEADERS,
  buildMondayFirstMonthGrid,
  getTodayVnIso,
  isValidCalendarDate,
  isoToVnDate,
  shiftCalendarMonth,
  vnDateToIso,
} from "@/lib/vn-date-picker-utils";

describe("vn-date-picker-utils", () => {
  it("chuyển đổi ISO yyyy-MM-dd sang dd/mm/yyyy chuẩn Việt Nam", () => {
    expect(isoToVnDate("2026-12-10")).toBe("10/12/2026");
    expect(isoToVnDate("2026-12-15")).toBe("15/12/2026");
    expect(isoToVnDate("2024-02-29")).toBe("29/02/2024");
    expect(isoToVnDate("2026-02-29")).toBe("");
    expect(isoToVnDate("")).toBe("");
    expect(isoToVnDate(null)).toBe("");
  });

  it("phân tích ngày nhập tay dd/mm/yyyy sang ISO yyyy-MM-dd và loại bỏ ngày không hợp lệ", () => {
    expect(vnDateToIso("10/12/2026")).toBe("2026-12-10");
    expect(vnDateToIso("5/1/2026")).toBe("2026-01-05");
    expect(vnDateToIso("15-12-2026")).toBe("2026-12-15");
    expect(vnDateToIso("15.12.2026")).toBe("2026-12-15");
    expect(vnDateToIso("2026-12-15")).toBe("2026-12-15");
    expect(vnDateToIso("31/02/2026")).toBeNull();
    expect(vnDateToIso("12/15/2026")).toBeNull(); // Tháng 15 không hợp lệ theo chuẩn dd/mm/yyyy
    expect(vnDateToIso("abc")).toBeNull();
  });

  it("kiểm tra ngày hợp lệ bao gồm năm nhuận", () => {
    expect(isValidCalendarDate(2024, 2, 29)).toBe(true);
    expect(isValidCalendarDate(2026, 2, 29)).toBe(false);
    expect(isValidCalendarDate(2026, 4, 31)).toBe(false);
  });

  it("dựng lưới lịch 42 ô luôn bắt đầu từ Thứ Hai (T2 -> CN)", () => {
    expect(VN_WEEKDAY_HEADERS).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);

    // Tháng 12/2026: ngày 01/12/2026 là Thứ Ba (index 1 trong tuần T2..CN)
    const dec2026 = buildMondayFirstMonthGrid(2026, 11);
    expect(dec2026).toHaveLength(42);
    expect(dec2026[0]).toMatchObject({ iso: "2026-11-30", day: 30, inCurrentMonth: false, isWeekend: false });
    expect(dec2026[1]).toMatchObject({ iso: "2026-12-01", day: 1, inCurrentMonth: true, isWeekend: false });
    // Cột 5 = T7 (05/12/2026), Cột 6 = CN (06/12/2026)
    expect(dec2026[5]).toMatchObject({ iso: "2026-12-05", day: 5, inCurrentMonth: true, isWeekend: true });
    expect(dec2026[6]).toMatchObject({ iso: "2026-12-06", day: 6, inCurrentMonth: true, isWeekend: true });

    // Tháng 11/2026: ngày 01/11/2026 là Chủ Nhật -> phải nằm ở cột 6 (CN)
    const nov2026 = buildMondayFirstMonthGrid(2026, 10);
    expect(nov2026[6]).toMatchObject({ iso: "2026-11-01", day: 1, inCurrentMonth: true, isWeekend: true });
  });

  it("chuyển tháng qua ranh giới năm chính xác", () => {
    expect(shiftCalendarMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex0: 0 });
    expect(shiftCalendarMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex0: 11 });
  });

  it("lấy ngày hôm nay theo múi giờ Việt Nam (GMT+7)", () => {
    // 2026-12-10T18:30:00Z = 2026-12-11T01:30:00+07:00
    expect(getTodayVnIso(new Date("2026-12-10T18:30:00Z"))).toBe("2026-12-11");
  });
});
