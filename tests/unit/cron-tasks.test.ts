import { afterEach, describe, expect, it } from "vitest";
import { verifyCronRequest } from "@/lib/cron-auth";
import {
  getAutoScheduleWeekStart,
  getVietnamDateParts,
  getVietnamTomorrowInfo,
} from "@/lib/date";
import { sendDailyLeaveEmail } from "@/lib/email-service";

const originalCronSecret = process.env.CRON_SECRET;

afterEach(() => {
  if (originalCronSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalCronSecret;
  }
});

describe("[QWEN3] Cron Auth & Vietnam Timezone Helpers", () => {
  describe("verifyCronRequest", () => {
    it("trả về lỗi 500 nếu máy chủ chưa cấu hình CRON_SECRET", () => {
      delete process.env.CRON_SECRET;
      const req = new Request("https://example.vercel.app/api/cron/generate-week", {
        method: "POST",
      });
      const result = verifyCronRequest(req);
      expect(result.authorized).toBe(false);
      expect(result.status).toBe(500);
    });

    it("từ chối 401 khi thiếu header hoặc gửi sai secret", () => {
      process.env.CRON_SECRET = "super-secret-token";

      const reqMissing = new Request("https://example.vercel.app/api/cron/generate-week", {
        method: "POST",
      });
      expect(verifyCronRequest(reqMissing)).toMatchObject({
        authorized: false,
        status: 401,
      });

      const reqWrong = new Request("https://example.vercel.app/api/cron/generate-week", {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
      });
      expect(verifyCronRequest(reqWrong)).toMatchObject({
        authorized: false,
        status: 401,
      });
    });

    it("chấp nhận Authorization Bearer và x-cron-secret hợp lệ", () => {
      process.env.CRON_SECRET = "super-secret-token";

      const reqBearer = new Request("https://example.vercel.app/api/cron/generate-week", {
        method: "POST",
        headers: { authorization: "Bearer super-secret-token" },
      });
      expect(verifyCronRequest(reqBearer)).toEqual({ authorized: true });

      const reqHeader = new Request("https://example.vercel.app/api/cron/generate-week", {
        method: "POST",
        headers: { "x-cron-secret": "super-secret-token" },
      });
      expect(verifyCronRequest(reqHeader)).toEqual({ authorized: true });
    });
  });

  describe("Vietnam Timezone Scheduling", () => {
    it("tính đúng ngày Việt Nam khi UTC vẫn ở ngày hôm trước (01:00 sáng Thứ Hai VN = 18:00 UTC Chủ Nhật)", () => {
      // 2026-12-06T18:00:00Z = 2026-12-07 01:00 (Thứ Hai, giờ VN)
      const utcSundayEvening = new Date("2026-12-06T18:00:00Z");
      const vn = getVietnamDateParts(utcSundayEvening);

      expect(vn.isoDate).toBe("2026-12-07");
      expect(vn.weekday).toBe(1);
      expect(vn.hour).toBe(1);
      expect(getAutoScheduleWeekStart(utcSundayEvening)).toBe("2026-12-07");
    });

    it("Chủ Nhật 18:00 VN (11:00 UTC) chọn Thứ Hai của TUẦN TỚI thay vì tuần cũ", () => {
      // 2026-12-06 là Chủ Nhật -> Tuần tới bắt đầu Thứ Hai 2026-12-07
      const sunday1800Vn = new Date("2026-12-06T11:00:00Z");
      expect(getVietnamDateParts(sunday1800Vn).weekday).toBe(0);
      expect(getAutoScheduleWeekStart(sunday1800Vn)).toBe("2026-12-07");
    });

    it("Chủ Nhật 08:00 VN (01:00 UTC) cũng chọn Thứ Hai tuần tới", () => {
      const sunday0800Vn = new Date("2026-12-06T01:00:00Z");
      expect(getAutoScheduleWeekStart(sunday0800Vn)).toBe("2026-12-07");
    });

    it("ngày thường (Thứ Tư 19:00 VN) trả về Thứ Hai cùng tuần và ngày mai chính xác", () => {
      // 2026-12-02 là Thứ Tư, 19:00 VN = 12:00 UTC
      const wednesday1900Vn = new Date("2026-12-02T12:00:00Z");
      expect(getAutoScheduleWeekStart(wednesday1900Vn)).toBe("2026-11-30");

      const tomorrow = getVietnamTomorrowInfo(wednesday1900Vn);
      expect(tomorrow.todayWeekday).toBe(3);
      expect(tomorrow.tomorrowIso).toBe("2026-12-03");
      expect(tomorrow.tomorrowDisplay).toBe("03/12/2026");
      expect(tomorrow.tomorrowDayName).toBe("Thứ Năm");
    });

    it("sendDailyLeaveEmail bỏ qua vào tối Thứ Sáu và tối Thứ Bảy (giờ VN) khi không force", async () => {
      // 2026-12-04 là Thứ Sáu 19:00 VN = 12:00 UTC
      const fridayResult = await sendDailyLeaveEmail({
        referenceDate: new Date("2026-12-04T12:00:00Z"),
      });
      expect(fridayResult.success).toBe(true);
      expect(fridayResult.skipped).toBe(true);
      expect(fridayResult.date).toBe("2026-12-05");

      // 2026-12-05 là Thứ Bảy 19:00 VN = 12:00 UTC
      const saturdayResult = await sendDailyLeaveEmail({
        referenceDate: new Date("2026-12-05T12:00:00Z"),
      });
      expect(saturdayResult.success).toBe(true);
      expect(saturdayResult.skipped).toBe(true);
      expect(saturdayResult.date).toBe("2026-12-06");
    });
  });
});
