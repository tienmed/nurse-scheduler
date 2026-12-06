import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  COMPETENCY_OTP_CHALLENGE_COOKIE,
  COMPETENCY_SESSION_COOKIE,
  COMPETENCY_SESSION_TTL_DAYS,
  COMPETENCY_SESSION_TTL_SECONDS,
  OTP_TTL_SECONDS,
  createCompetencySessionToken,
  verifyOtpChallengeToken,
} from "@/lib/competency-otp";

export const dynamic = "force-dynamic";

/**
 * [QWEN3] POST /api/competency/otp/verify
 * Xác thực mã OTP 6 số và cấp phiên đăng nhập cá nhân HttpOnly hiệu lực 7 ngày.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      otp?: string;
    };
    const email = String(body.email || "").trim().toLowerCase();
    const otp = String(body.otp || "").replace(/\s+/g, "");

    if (!email || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập đầy đủ email và mã OTP gồm 6 chữ số." },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const challengeToken = cookieStore.get(COMPETENCY_OTP_CHALLENGE_COOKIE)?.value;

    const result = verifyOtpChallengeToken({
      challengeToken,
      email,
      otpCode: otp,
    });

    if (!result.ok) {
      let errorMsg = "Mã OTP không đúng. Vui lòng kiểm tra lại hộp thư.";
      let status = 400;
      if (result.reason === "invalid_token" || result.reason === "email_mismatch") {
        errorMsg = "Phiên mã OTP không hợp lệ hoặc chưa gửi mã cho email này. Vui lòng bấm gửi lại mã OTP.";
      } else if (result.reason === "expired") {
        errorMsg = "Mã OTP đã hết hạn (10 phút). Vui lòng yêu cầu mã mới.";
      } else if (result.reason === "too_many_attempts") {
        errorMsg = "Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu gửi mã OTP mới.";
        status = 429;
      } else if (result.reason === "wrong_code") {
        errorMsg = `Mã OTP chưa đúng. Bạn còn ${result.remainingAttempts ?? 0} lần thử.`;
      }

      const failRes = NextResponse.json(
        {
          ok: false,
          error: errorMsg,
          reason: result.reason,
          remainingAttempts: result.remainingAttempts,
        },
        { status },
      );

      if (result.nextChallengeToken) {
        failRes.cookies.set(COMPETENCY_OTP_CHALLENGE_COOKIE, result.nextChallengeToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: OTP_TTL_SECONDS,
        });
      } else if (result.reason === "expired" || result.reason === "too_many_attempts") {
        failRes.cookies.delete(COMPETENCY_OTP_CHALLENGE_COOKIE);
      }

      return failRes;
    }

    const sessionToken = createCompetencySessionToken({
      staffId: result.payload.staffId,
      staffName: result.payload.staffName,
      email: result.payload.email,
      isExternal: result.payload.isExternal,
    });

    const response = NextResponse.json({
      ok: true,
      staffId: result.payload.staffId,
      staffName: result.payload.staffName,
      email: result.payload.email,
      isExternal: result.payload.isExternal,
      sessionDays: COMPETENCY_SESSION_TTL_DAYS,
      message: `Xác thực thành công! Phiên đăng nhập của bạn được giữ trong ${COMPETENCY_SESSION_TTL_DAYS} ngày trên thiết bị này.`,
    });

    response.cookies.delete(COMPETENCY_OTP_CHALLENGE_COOKIE);
    response.cookies.set(COMPETENCY_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: COMPETENCY_SESSION_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("❌ [API competency/otp/verify] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể xác thực mã OTP lúc này." },
      { status: 500 },
    );
  }
}
