import { NextResponse } from "next/server";
import {
  COMPETENCY_OTP_CHALLENGE_COOKIE,
  COMPETENCY_SESSION_COOKIE,
} from "@/lib/competency-otp";

export const dynamic = "force-dynamic";

/**
 * [QWEN3] POST /api/competency/otp/logout
 * Đăng xuất phiên Email OTP cá nhân khỏi thiết bị hiện tại.
 */
export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(COMPETENCY_SESSION_COOKIE);
  response.cookies.delete(COMPETENCY_OTP_CHALLENGE_COOKIE);
  return response;
}
