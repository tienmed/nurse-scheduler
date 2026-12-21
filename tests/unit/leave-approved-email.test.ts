import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { sendMailMock, createTransportMock } = vi.hoisted(() => {
  const sendMailMock = vi.fn(async (_opts: Record<string, unknown>) => ({
    messageId: "msg-approved-001",
  }));
  const createTransportMock = vi.fn(() => ({
    sendMail: sendMailMock,
  }));
  return { sendMailMock, createTransportMock };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
  createTransport: createTransportMock,
}));

import {
  sendLeaveApprovedNotificationEmail,
  ADMIN_APPROVER_EMAIL,
  NOTIFY_BCC_EMAIL,
} from "@/lib/email-service";
import type { StaffMember } from "@/lib/types";
import type { LeaveSubstitutionPlan } from "@/lib/substitution-logic";

describe("sendLeaveApprovedNotificationEmail — chỉ gửi riêng cho người nghỉ phép", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SMTP_HOST_NV = "smtp.test.local";
    process.env.SMTP_PORT_NV = "587";
    process.env.SMTP_USER_NV = "nurseflow@test.local";
    process.env.SMTP_PASS_NV = "secret-test";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  const sampleStaff: StaffMember = {
    id: "staff-dd21",
    code: "DD21",
    name: "Lưu Đào Marry Lyna",
    email: "lyna.dd21@pnt.edu.vn",
    role: "viewer",
    positionIds: ["pos-1"],
    active: true,
    prefersOvertime: false,
  };

  const sampleSubstitutionPlan: LeaveSubstitutionPlan = {
    hasIntraWeekSlots: true,
    weekStart: "2026-12-21",
    items: [
      {
        date: "2026-12-22",
        dateLabel: "22/12/2026 (Thứ Ba)",
        shift: "morning",
        shiftLabel: "Sáng",
        positionId: "pos-1",
        positionName: "Phòng khám Nội",
        vacatedStaffId: "staff-dd21",
        vacatedStaffName: "Lưu Đào Marry Lyna",
        vacatedStaffCode: "DD21",
        candidates: [
          {
            staffId: "staff-2",
            staffName: "Nguyễn Văn A",
            staffCode: "DD02",
            reasons: ["Đang trống ca sáng"],
            score: 90,
            isFree: true,
          },
        ],
      },
    ],
  };

  it("chỉ gửi đúng 1 email tới staff.email, không BCC và không gửi thêm cho Tiến hay Nghĩa", async () => {
    const res = await sendLeaveApprovedNotificationEmail({
      staff: sampleStaff,
      leaveItems: [
        {
          date: "2026-12-22",
          shift: "full-day",
          reason: "phep",
        },
      ],
      approvedAt: "07:56 21/12/2026",
      skipBcc: false,
      substitutionPlan: sampleSubstitutionPlan,
    });

    expect(res.success).toBe(true);
    expect(sendMailMock).toHaveBeenCalledTimes(1);

    const mailOptions = sendMailMock.mock.calls[0]?.[0] ?? {};
    expect(mailOptions.to).toBe(sampleStaff.email);
    expect(mailOptions.bcc).toBeUndefined();
    expect(mailOptions.cc).toBeUndefined();

    const html = String(mailOptions.html || "");
    expect(html).not.toContain(NOTIFY_BCC_EMAIL);
    expect(html).toContain("riêng tới cá nhân người đăng ký");
    expect(html).not.toContain("được đồng gửi (BCC)");
  });

  it("trả lỗi an toàn nếu nhân sự chưa có email (không gửi nhầm cho Tiến/Nghĩa)", async () => {
    const res = await sendLeaveApprovedNotificationEmail({
      staff: { ...sampleStaff, email: "" },
      leaveItems: [{ date: "2026-12-22", shift: "morning", reason: "phep" }],
    });

    expect(res.success).toBe(false);
    expect(sendMailMock).not.toHaveBeenCalled();
    expect(ADMIN_APPROVER_EMAIL).toBe("tienmed@gmail.com");
  });
});
