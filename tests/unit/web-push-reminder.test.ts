import { describe, expect, it, afterEach } from "vitest";
import {
  buildSurveyReminderPayload,
  getVapidConfig,
  selectPendingPushTargets,
} from "@/lib/push-logic";
import type { WebPushSubscriptionRecord } from "@/lib/types";

const SAMPLE_SUBS: WebPushSubscriptionRecord[] = [
  {
    endpoint: "https://fcm.googleapis.com/fcm/send/device-a-1",
    keys: { p256dh: "key-a1", auth: "auth-a1" },
    staffId: "staff-a",
    staffName: "Nguyễn Thị Lan",
    email: "lan@clinic.vn",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
  },
  {
    endpoint: "https://web.push.apple.com/device-a-2",
    keys: { p256dh: "key-a2", auth: "auth-a2" },
    staffId: "staff-a",
    staffName: "Nguyễn Thị Lan",
    email: "lan@clinic.vn",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
  },
  {
    endpoint: "https://fcm.googleapis.com/fcm/send/device-b",
    keys: { p256dh: "key-b", auth: "auth-b" },
    staffId: "staff-b",
    staffName: "Trần Văn Minh",
    email: "minh@clinic.vn",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
  },
  {
    endpoint: "https://fcm.googleapis.com/fcm/send/device-c",
    keys: { p256dh: "key-c", auth: "auth-c" },
    staffId: "staff-c",
    staffName: "Lê Thị Hoa",
    email: "hoa@clinic.vn",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
  },
];

describe("PWA Web Push nhắc khảo sát lúc 20:00 Chủ Nhật", () => {
  const originalPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const originalPriv = process.env.VAPID_PRIVATE_KEY;
  const originalSubj = process.env.VAPID_SUBJECT;

  afterEach(() => {
    if (originalPub === undefined) delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    else process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = originalPub;
    if (originalPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = originalPriv;
    if (originalSubj === undefined) delete process.env.VAPID_SUBJECT;
    else process.env.VAPID_SUBJECT = originalSubj;
  });

  it("chỉ chọn điều dưỡng chưa hoàn thành đã bật Push và bỏ qua người đã hoàn thành", () => {
    const { targets, skippedCompletedCount } = selectPendingPushTargets({
      participants: [
        { staffId: "staff-a", staffName: "Nguyễn Thị Lan", email: "lan@clinic.vn" },
        { staffId: "staff-b", staffName: "Trần Văn Minh", email: "minh@clinic.vn" },
        { staffId: "staff-c", staffName: "Lê Thị Hoa", email: "hoa@clinic.vn" },
        { staffId: "staff-d", staffName: "Phạm Thu Hà", email: "ha@clinic.vn" }, // chưa bật Push
      ],
      completedStaffIds: new Set(["staff-b"]),
      subscriptions: SAMPLE_SUBS,
      consentStatusByEmail: new Map([
        ["lan@clinic.vn", "accepted"],
        ["minh@clinic.vn", "accepted"],
        ["hoa@clinic.vn", "declined"],
      ]),
    });

    expect(skippedCompletedCount).toBe(1);
    expect(targets).toHaveLength(2);

    const lan = targets.find((t) => t.staffId === "staff-a");
    expect(lan?.mode).toBe("official");
    expect(lan?.subscriptions).toHaveLength(2);

    const hoa = targets.find((t) => t.staffId === "staff-c");
    expect(hoa?.mode).toBe("trial");
    expect(hoa?.subscriptions).toHaveLength(1);
  });

  it("tạo payload thông báo tiếng Việt có link cá nhân hóa và tag theo tuần", () => {
    const officialPayload = buildSurveyReminderPayload({
      staffName: "Nguyễn Thị Lan",
      weekKey: "2026-12-07",
      surveyUrl: "/phat-trien?t=abc123",
      mode: "official",
    });

    expect(officialPayload.title).toContain("20:00 CN");
    expect(officialPayload.body).toContain("Thị Lan");
    expect(officialPayload.url).toBe("/phat-trien?t=abc123");
    expect(officialPayload.tag).toBe("nurseflow-survey-2026-12-07");

    const trialPayload = buildSurveyReminderPayload({
      staffName: "Lê Thị Hoa",
      weekKey: "2026-12-07",
      surveyUrl: "/phat-trien?t=xyz789",
      mode: "trial",
    });
    expect(trialPayload.body).toContain("không lưu dữ liệu");
  });

  it("xác thực và chuẩn hóa cấu hình VAPID từ biến môi trường", () => {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    expect(getVapidConfig()).toBeNull();

    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public-key";
    process.env.VAPID_PRIVATE_KEY = "test-private-key";
    process.env.VAPID_SUBJECT = "admin@clinic.vn";

    const cfg = getVapidConfig();
    expect(cfg).not.toBeNull();
    expect(cfg?.subject).toBe("mailto:admin@clinic.vn");
  });
});
