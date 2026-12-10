import { describe, expect, it } from "vitest";
import {
  VTYT_ROOM_ASSIGNMENTS,
  evaluateVtytEarlyAlerts,
  formatMonthKeyVn,
  getDistinctVtytManagers,
  getRoomsForStaff,
} from "@/lib/vtyt-assignments";

describe("vtyt-assignments (Phương án 2 – 23 phòng / 14 điều dưỡng)", () => {
  it("phủ kín đúng 23 phòng và 14 điều dưỡng lâm sàng (12 điều dưỡng / 15 phòng có VTYT theo dõi)", () => {
    expect(VTYT_ROOM_ASSIGNMENTS).toHaveLength(23);
    const allManagers = getDistinctVtytManagers({ onlyWithVtyt: false });
    expect(allManagers).toHaveLength(14);
    for (const m of allManagers) {
      expect(m.roomNames.length).toBeGreaterThanOrEqual(1);
      expect(m.roomNames.length).toBeLessThanOrEqual(2);
    }
    const vtytManagers = getDistinctVtytManagers({ onlyWithVtyt: true });
    expect(vtytManagers).toHaveLength(12);
  });

  it("gắn đúng các điều chỉnh Phương án 2 (Phúc Anh, Thịnh, Lyna, Liên, Nhiên)", () => {
    expect(getRoomsForStaff("staff-1774922284323").map((r) => r.roomCode)).toEqual([
      "tiep-nhan",
    ]);
    expect(getRoomsForStaff("staff-1774712084428").map((r) => r.roomCode)).toEqual([
      "do-sinh-hieu",
      "noi-soi",
    ]);
    expect(getRoomsForStaff("staff-1774924267325").map((r) => r.roomCode)).toEqual([
      "noi-than-kinh",
    ]);
    expect(getRoomsForStaff("staff-1774712183681").map((r) => r.roomCode)).toEqual([
      "noi-1",
      "noi-2",
    ]);
    expect(getRoomsForStaff("staff-dd6-gmail-com").map((r) => r.roomCode)).toEqual([
      "da-lieu",
      "cham-soc-da",
    ]);
  });

  it("phát hiện chính xác cảnh báo sớm: quá hạn, cận hạn <= 60 ngày và sắp hết <= 25%", () => {
    const alerts = evaluateVtytEarlyAlerts({
      tonDauKy: 100,
      nhapBuThang: 0,
      daNhapThang: 85,
      tonCon: 15,
      elapsedWorkdays: 10,
      lots: [
        { lotNo: "L01", expiryVn: "01/12/2026", daysLeft: -9, qty: 5 },
        { lotNo: "L02", expiryVn: "20/01/2027", daysLeft: 41, qty: 10 },
      ],
    });
    const types = alerts.map((a) => a.type);
    expect(types).toContain("expired");
    expect(types).toContain("near_expiry");
    expect(types).toContain("low_stock");
  });

  it("không cảnh báo sai khi tồn kho dồi dào và hạn dùng còn dài", () => {
    const alerts = evaluateVtytEarlyAlerts({
      tonDauKy: 100,
      nhapBuThang: 0,
      daNhapThang: 20,
      tonCon: 80,
      elapsedWorkdays: 10,
      lots: [{ lotNo: "L99", expiryVn: "30/12/2027", daysLeft: 385, qty: 80 }],
    });
    expect(alerts).toHaveLength(0);
  });

  it("định dạng tháng chuẩn Việt Nam mm/yyyy", () => {
    expect(formatMonthKeyVn("2026-12")).toBe("12/2026");
    expect(formatMonthKeyVn("2026-01")).toBe("01/2026");
  });
});
