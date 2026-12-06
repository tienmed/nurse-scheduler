import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAppData } from "@/lib/repository";
import {
  COMPETENCY_OTP_CHALLENGE_COOKIE,
  OTP_TTL_SECONDS,
  canResendOtpChallenge,
  createOtpChallengeToken,
  findProjectParticipantByEmail,
  generateNumericOtpCode,
} from "@/lib/competency-otp";
import { sendCompetencyOtpEmail } from "@/lib/email-service";

export const dynamic = "force-dynamic";

/**
 * [QWEN3] POST /api/competency/otp/request
 * Kiểm tra email trong danh sách tham gia dự án (do Chủ dự án nhập: staff + externalSubscribers kênh competency)
 * và gửi mã OTP 6 số (hiệu lực 10 phút) về email đó.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { email?: string };
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập địa chỉ email hợp lệ." },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const existingChallenge = cookieStore.get(COMPETENCY_OTP_CHALLENGE_COOKIE)?.value;
    const resendCheck = canResendOtpChallenge(existingChallenge, email);
    if (!resendCheck.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Mã OTP vừa được gửi. Vui lòng đợi ${resendCheck.waitSeconds} giây trước khi yêu cầu mã mới.`,
          waitSeconds: resendCheck.waitSeconds,
        },
        { status: 429 },
      );
    }

    const appData = await getAppData({ ignoreHorizon: true });
    const participant = findProjectParticipantByEmail(appData, email);
    if (!participant) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Email này chưa có trong danh sách tham gia Dự án Phát triển do Chủ dự án thiết lập. Vui lòng kiểm tra lại đúng địa chỉ email hoặc liên hệ Chủ dự án.",
        },
        { status: 404 },
      );
    }

    const otpCode = generateNumericOtpCode();
    const sendResult = await sendCompetencyOtpEmail({
      to: participant.email,
      staffName: participant.staffName,
      otpCode,
      expiresMinutes: Math.round(OTP_TTL_SECONDS / 60),
    });

    if (!sendResult.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            sendResult.error ||
            "Không thể gửi mã OTP qua email lúc này. Vui lòng thử lại sau ít phút.",
        },
        { status: 502 },
      );
    }

    const challengeToken = createOtpChallengeToken({
      email: participant.email,
      staffId: participant.staffId,
      staffName: participant.staffName,
      isExternal: participant.isExternal,
      otpCode,
    });

    const response = NextResponse.json({
      ok: true,
      email: participant.email,
      staffName: participant.staffName,
      expiresInSeconds: OTP_TTL_SECONDS,
      message: `Đã gửi mã xác thực 6 số về hộp thư ${participant.email}. Mã có hiệu lực trong 10 phút.`,
    });

    response.cookies.set(COMPETENCY_OTP_CHALLENGE_COOKIE, challengeToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: OTP_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("❌ [API competency/otp/request] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Có lỗi khi gửi mã OTP. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}
