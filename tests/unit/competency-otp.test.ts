import { describe, expect, it } from "vitest";
import { createCompetencyAccessToken } from "@/lib/competency-token";
import {
  COMPETENCY_SESSION_TTL_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_SECONDS,
  canResendOtpChallenge,
  createCompetencySessionToken,
  createOtpChallengeToken,
  findProjectParticipantByEmail,
  generateNumericOtpCode,
  isExternalOnlyParticipant,
  verifyCompetencySessionToken,
  verifyOtpChallengeToken,
} from "@/lib/competency-otp";

describe("competency-otp", () => {
  it("sinh mã OTP 6 chữ số hợp lệ", () => {
    for (let i = 0; i < 10; i++) {
      const code = generateNumericOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("xác thực OTP đúng, sai, giới hạn 5 lần và hết hạn sau 10 phút", () => {
    const baseSec = 1_750_000_000;
    const otp = "482913";
    const challenge = createOtpChallengeToken({
      email: "ngoai.pk@example.com",
      staffId: "ext-1",
      staffName: "Điều dưỡng Ngoài PK",
      isExternal: true,
      otpCode: otp,
      nowSec: baseSec,
    });

    // Chặn gửi lại trong 60 giây
    expect(canResendOtpChallenge(challenge, "ngoai.pk@example.com", baseSec + 20)).toEqual({
      allowed: false,
      waitSeconds: 40,
    });
    expect(
      canResendOtpChallenge(challenge, "ngoai.pk@example.com", baseSec + OTP_RESEND_COOLDOWN_SECONDS),
    ).toEqual({
      allowed: true,
      waitSeconds: 0,
    });

    // Nhập sai mã -> trừ số lần thử
    const wrong1 = verifyOtpChallengeToken({
      challengeToken: challenge,
      email: "ngoai.pk@example.com",
      otpCode: "000000",
      nowSec: baseSec + 30,
    });
    expect(wrong1.ok).toBe(false);
    if (!wrong1.ok) {
      expect(wrong1.reason).toBe("wrong_code");
      expect(wrong1.remainingAttempts).toBe(4);
      expect(wrong1.nextChallengeToken).toBeTruthy();
    }

    // Nhập đúng mã trong hạn 10 phút
    const valid = verifyOtpChallengeToken({
      challengeToken: wrong1.ok ? challenge : wrong1.nextChallengeToken,
      email: "NGOAI.PK@EXAMPLE.COM",
      otpCode: otp,
      nowSec: baseSec + 120,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.payload.staffId).toBe("ext-1");
      expect(valid.payload.isExternal).toBe(true);
    }

    // Quá 10 phút -> expired
    const expired = verifyOtpChallengeToken({
      challengeToken: challenge,
      email: "ngoai.pk@example.com",
      otpCode: otp,
      nowSec: baseSec + OTP_TTL_SECONDS + 1,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.reason).toBe("expired");
    }
  });

  it("khóa OTP khi nhập sai đủ 5 lần", () => {
    const baseSec = 1_750_000_000;
    let currentToken: string | undefined = createOtpChallengeToken({
      email: "test@example.com",
      staffId: "ext-2",
      staffName: "Tester",
      isExternal: true,
      otpCode: "123456",
      nowSec: baseSec,
    });

    for (let attempt = 1; attempt <= 4; attempt++) {
      const res = verifyOtpChallengeToken({
        challengeToken: currentToken,
        email: "test@example.com",
        otpCode: "999999",
        nowSec: baseSec + attempt,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.reason).toBe("wrong_code");
        currentToken = res.nextChallengeToken;
      }
    }

    const fifth = verifyOtpChallengeToken({
      challengeToken: currentToken,
      email: "test@example.com",
      otpCode: "999999",
      nowSec: baseSec + 10,
    });
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.reason).toBe("too_many_attempts");
      expect(fifth.remainingAttempts).toBe(0);
    }
  });

  it("tạo và xác thực phiên đăng nhập hiệu lực đúng 7 ngày", () => {
    const baseSec = 1_750_000_000;
    const sessionToken = createCompetencySessionToken({
      staffId: "ext-9",
      staffName: "Nguyễn Văn A",
      email: "a@external.vn",
      isExternal: true,
      nowSec: baseSec,
    });

    const stillValid = verifyCompetencySessionToken(
      sessionToken,
      baseSec + COMPETENCY_SESSION_TTL_SECONDS - 10,
    );
    expect(stillValid).not.toBeNull();
    expect(stillValid?.staffId).toBe("ext-9");
    expect(stillValid?.isExternal).toBe(true);

    const expired = verifyCompetencySessionToken(
      sessionToken,
      baseSec + COMPETENCY_SESSION_TTL_SECONDS + 1,
    );
    expect(expired).toBeNull();
  });

  it("đối chiếu danh sách tham gia dự án (không phụ thuộc đồng ý) và cách ly điều dưỡng ngoài PK", () => {
    const mockAppData = {
      staff: [
        {
          id: "st-1",
          name: "ĐD Nội bộ",
          code: "DD01",
          email: "noibo@pnt.edu.vn",
          role: "viewer" as const,
          positionIds: ["pos-1"],
          prefersOvertime: false,
          active: true,
        },
      ],
      externalSubscribers: [
        {
          id: "ext-comp",
          name: "ĐD Ngoài PK",
          email: "ngoaipk@yahoo.com",
          unit: "Ngoài PK",
          channels: ["competency" as const],
          active: true,
        },
        {
          id: "ext-mag-only",
          name: "Độc giả Tập san",
          email: "reader@example.com",
          unit: "Đơn vị bạn",
          channels: ["magazine" as const],
          active: true,
        },
      ],
      accessControl: [],
    };

    const matchedExt = findProjectParticipantByEmail(mockAppData, "NGOAIPK@yahoo.com");
    expect(matchedExt).toEqual({
      staffId: "ext-comp",
      staffName: "ĐD Ngoài PK",
      email: "ngoaipk@yahoo.com",
      isExternal: true,
      unit: "Ngoài PK",
    });

    const matchedInternal = findProjectParticipantByEmail(mockAppData, "noibo@pnt.edu.vn");
    expect(matchedInternal?.isExternal).toBe(false);

    // Người chỉ đăng ký magazine không thuộc danh sách tham gia dự án competency
    expect(findProjectParticipantByEmail(mockAppData, "reader@example.com")).toBeNull();

    // Cách ly điều dưỡng ngoài PK thuần túy
    expect(isExternalOnlyParticipant(mockAppData, "ngoaipk@yahoo.com")).toBe(true);
    expect(isExternalOnlyParticipant(mockAppData, "noibo@pnt.edu.vn")).toBe(false);
    expect(isExternalOnlyParticipant(mockAppData, "admin@nurseflow.local")).toBe(false);
  });

  it("chặn fallback secret cứng khi NODE_ENV=production mà thiếu biến bí mật", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAuth = process.env.AUTH_SECRET;
    const prevCron = process.env.CRON_SECRET;
    const prevNextAuth = process.env.NEXTAUTH_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.AUTH_SECRET;
      delete process.env.CRON_SECRET;
      delete process.env.NEXTAUTH_SECRET;

      expect(() =>
        createOtpChallengeToken({
          email: "test@example.com",
          staffId: "s1",
          staffName: "Tester",
          isExternal: false,
          otpCode: "123456",
        }),
      ).toThrow(/production/);

      expect(() =>
        createCompetencyAccessToken({
          staffId: "s1",
          email: "test@example.com",
          weekKey: "2026-12-21",
          consentGroup: "accepted",
          mode: "official",
        }),
      ).toThrow(/production/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevAuth !== undefined) process.env.AUTH_SECRET = prevAuth;
      if (prevCron !== undefined) process.env.CRON_SECRET = prevCron;
      if (prevNextAuth !== undefined) process.env.NEXTAUTH_SECRET = prevNextAuth;
    }
  });
});
