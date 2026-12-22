import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { AppData } from "@/lib/types";

function splitCsvEmails(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export const COMPETENCY_SESSION_COOKIE = "nf_comp_session";
export const COMPETENCY_OTP_CHALLENGE_COOKIE = "nf_comp_otp_challenge";

export const OTP_TTL_SECONDS = 10 * 60; // 10 phút
export const OTP_RESEND_COOLDOWN_SECONDS = 60; // 60 giây giữa 2 lần gửi OTP
export const OTP_MAX_ATTEMPTS = 5;
export const COMPETENCY_SESSION_TTL_DAYS = 7;
export const COMPETENCY_SESSION_TTL_SECONDS = COMPETENCY_SESSION_TTL_DAYS * 24 * 60 * 60;

export interface CompetencyOtpChallengePayload {
  email: string;
  staffId: string;
  staffName: string;
  isExternal: boolean;
  otpHash: string;
  nonce: string;
  iat: number; // Unix seconds
  exp: number; // Unix seconds
  attempts: number;
}

export interface CompetencySessionPayload {
  staffId: string;
  staffName: string;
  email: string;
  isExternal: boolean;
  iat: number; // Unix seconds
  exp: number; // Unix seconds
}

export interface ProjectParticipantMatch {
  staffId: string;
  staffName: string;
  email: string;
  isExternal: boolean;
  unit?: string;
}

function getOtpSigningSecret(): string {
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Thiếu AUTH_SECRET / CRON_SECRET / NEXTAUTH_SECRET để ký OTP trong production.");
  }
  return "nurseflow-competency-otp-fallback-secret";
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const fixed = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  return Buffer.from(fixed, "base64").toString("utf8");
}

function signSegment(purpose: string, encodedPayload: string): string {
  return toBase64Url(
    createHmac("sha256", `${getOtpSigningSecret()}:${purpose}`)
      .update(encodedPayload)
      .digest(),
  );
}

function hashOtpCode(email: string, otpCode: string, nonce: string): string {
  return createHash("sha256")
    .update(`${getOtpSigningSecret()}:${email.trim().toLowerCase()}:${nonce}:${otpCode.trim()}`)
    .digest("hex");
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * [QWEN3] Sinh mã OTP 6 chữ số ngẫu nhiên an toàn bằng crypto.randomInt.
 */
export function generateNumericOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

/**
 * [QWEN3] Tạo token challenge OTP stateless ký HMAC-SHA256 (hiệu lực 10 phút).
 */
export function createOtpChallengeToken(params: {
  email: string;
  staffId: string;
  staffName: string;
  isExternal: boolean;
  otpCode: string;
  nowSec?: number;
  attempts?: number;
  nonce?: string;
}): string {
  const now = params.nowSec ?? Math.floor(Date.now() / 1000);
  const email = params.email.trim().toLowerCase();
  const nonce = params.nonce || randomBytes(12).toString("hex");
  const payload: CompetencyOtpChallengePayload = {
    email,
    staffId: params.staffId.trim(),
    staffName: params.staffName.trim(),
    isExternal: Boolean(params.isExternal),
    otpHash: hashOtpCode(email, params.otpCode, nonce),
    nonce,
    iat: now,
    exp: now + OTP_TTL_SECONDS,
    attempts: Math.max(0, params.attempts ?? 0),
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = signSegment("otp-challenge", encoded);
  return `${encoded}.${sig}`;
}

export function decodeOtpChallengeToken(
  token: string | null | undefined,
): CompetencyOtpChallengePayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment("otp-challenge", encoded);
  if (!safeEqualString(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<CompetencyOtpChallengePayload>;
    if (
      !parsed.email ||
      !parsed.staffId ||
      !parsed.otpHash ||
      !parsed.nonce ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    return {
      email: String(parsed.email).toLowerCase(),
      staffId: String(parsed.staffId),
      staffName: String(parsed.staffName || parsed.email),
      isExternal: Boolean(parsed.isExternal),
      otpHash: String(parsed.otpHash),
      nonce: String(parsed.nonce),
      iat: Number(parsed.iat),
      exp: Number(parsed.exp),
      attempts: Number(parsed.attempts || 0),
    };
  } catch {
    return null;
  }
}

/**
 * [QWEN3] Kiểm tra giới hạn gửi lại OTP (chống spam email trong 60 giây).
 */
export function canResendOtpChallenge(
  existingToken: string | null | undefined,
  email: string,
  nowSec?: number,
): { allowed: boolean; waitSeconds: number } {
  const existing = decodeOtpChallengeToken(existingToken);
  if (!existing) return { allowed: true, waitSeconds: 0 };
  if (existing.email !== email.trim().toLowerCase()) return { allowed: true, waitSeconds: 0 };
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  const elapsed = now - existing.iat;
  if (elapsed < OTP_RESEND_COOLDOWN_SECONDS) {
    return {
      allowed: false,
      waitSeconds: Math.max(1, OTP_RESEND_COOLDOWN_SECONDS - elapsed),
    };
  }
  return { allowed: true, waitSeconds: 0 };
}

export type VerifyOtpResult =
  | { ok: true; payload: CompetencyOtpChallengePayload }
  | {
      ok: false;
      reason: "invalid_token" | "email_mismatch" | "expired" | "too_many_attempts" | "wrong_code";
      nextChallengeToken?: string;
      remainingAttempts?: number;
    };

/**
 * [QWEN3] Xác thực mã OTP 6 số với challenge token stateless (chống brute-force 5 lần).
 */
export function verifyOtpChallengeToken(params: {
  challengeToken: string | null | undefined;
  email: string;
  otpCode: string;
  nowSec?: number;
}): VerifyOtpResult {
  const payload = decodeOtpChallengeToken(params.challengeToken);
  if (!payload) {
    return { ok: false, reason: "invalid_token" };
  }
  const normalizedEmail = params.email.trim().toLowerCase();
  if (payload.email !== normalizedEmail) {
    return { ok: false, reason: "email_mismatch" };
  }
  const now = params.nowSec ?? Math.floor(Date.now() / 1000);
  if (payload.exp < now) {
    return { ok: false, reason: "expired" };
  }
  if (payload.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: "too_many_attempts", remainingAttempts: 0 };
  }

  const cleanedCode = params.otpCode.replace(/\s+/g, "");
  const expectedHash = hashOtpCode(payload.email, cleanedCode, payload.nonce);
  if (!safeEqualString(expectedHash, payload.otpHash)) {
    const nextAttempts = payload.attempts + 1;
    const remainingAttempts = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    const updatedPayload: CompetencyOtpChallengePayload = {
      ...payload,
      attempts: nextAttempts,
    };
    const encoded = toBase64Url(JSON.stringify(updatedPayload));
    const sig = signSegment("otp-challenge", encoded);
    return {
      ok: false,
      reason: nextAttempts >= OTP_MAX_ATTEMPTS ? "too_many_attempts" : "wrong_code",
      nextChallengeToken: `${encoded}.${sig}`,
      remainingAttempts,
    };
  }

  return { ok: true, payload };
}

/**
 * [QWEN3] Tạo token phiên đăng nhập Dự án Phát triển hiệu lực 7 ngày.
 */
export function createCompetencySessionToken(params: {
  staffId: string;
  staffName: string;
  email: string;
  isExternal: boolean;
  nowSec?: number;
}): string {
  const now = params.nowSec ?? Math.floor(Date.now() / 1000);
  const payload: CompetencySessionPayload = {
    staffId: params.staffId.trim(),
    staffName: params.staffName.trim(),
    email: params.email.trim().toLowerCase(),
    isExternal: Boolean(params.isExternal),
    iat: now,
    exp: now + COMPETENCY_SESSION_TTL_SECONDS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = signSegment("comp-session", encoded);
  return `${encoded}.${sig}`;
}

/**
 * [QWEN3] Giải mã và xác thực cookie phiên Dự án Phát triển (7 ngày).
 */
export function verifyCompetencySessionToken(
  token: string | null | undefined,
  nowSec?: number,
): CompetencySessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment("comp-session", encoded);
  if (!safeEqualString(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<CompetencySessionPayload>;
    if (!parsed.staffId || !parsed.email || typeof parsed.exp !== "number") return null;
    const now = nowSec ?? Math.floor(Date.now() / 1000);
    if (parsed.exp < now) return null;
    return {
      staffId: String(parsed.staffId),
      staffName: String(parsed.staffName || parsed.email),
      email: String(parsed.email).toLowerCase(),
      isExternal: Boolean(parsed.isExternal),
      iat: Number(parsed.iat || 0),
      exp: Number(parsed.exp),
    };
  } catch {
    return null;
  }
}

/**
 * [QWEN3] Đọc phiên đăng nhập Dự án Phát triển (OTP 7 ngày) từ cookie HttpOnly hiện tại.
 */
export async function readCompetencySessionFromCookies(): Promise<CompetencySessionPayload | null> {
  try {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    const raw = cookieStore.get(COMPETENCY_SESSION_COOKIE)?.value;
    return verifyCompetencySessionToken(raw);
  } catch {
    return null;
  }
}

/**
 * [QWEN3] Đối chiếu email trong danh sách tham gia Dự án Phát triển do Chủ dự án nhập
 * (gồm điều dưỡng nội bộ trong `staff` đang hoạt động và điều dưỡng ngoài PK trong `externalSubscribers`
 * có bật kênh `competency`). Không phụ thuộc trạng thái đã bấm đồng ý tham gia hay chưa.
 */
export function findProjectParticipantByEmail(
  appData: Pick<AppData, "staff" | "externalSubscribers">,
  email: string,
): ProjectParticipantMatch | null {
  const lower = email.trim().toLowerCase();
  if (!lower) return null;

  const matchedStaff = (appData.staff || []).find(
    (s) => s.active !== false && s.email?.trim().toLowerCase() === lower,
  );
  if (matchedStaff) {
    return {
      staffId: matchedStaff.id,
      staffName: matchedStaff.name,
      email: matchedStaff.email.trim().toLowerCase(),
      isExternal: false,
    };
  }

  const matchedExternal = (appData.externalSubscribers || []).find(
    (e) =>
      e.active !== false &&
      e.email.trim().toLowerCase() === lower &&
      Array.isArray(e.channels) &&
      e.channels.map((c) => c.toLowerCase()).includes("competency"),
  );
  if (matchedExternal) {
    return {
      staffId: matchedExternal.id,
      staffName: matchedExternal.name,
      email: matchedExternal.email.trim().toLowerCase(),
      isExternal: true,
      unit: matchedExternal.unit,
    };
  }

  return null;
}

/**
 * [QWEN3] Kiểm tra tài khoản có phải là "Điều dưỡng ngoài PK thuần túy" hay không:
 * - Có trong `externalSubscribers` đang hoạt động
 * - KHÔNG nằm trong `staff` nội bộ đang hoạt động
 * - KHÔNG nằm trong danh sách quản trị/điều phối/người xem nội bộ (`accessControl`, `AUTHORIZED_*_EMAILS`)
 * Nhóm này CHỈ được xem không gian Dự án Phát triển (/phat-trien), không xem lịch làm việc hay nghỉ phép.
 */
export function isExternalOnlyParticipant(
  appData: Pick<AppData, "staff" | "externalSubscribers" | "accessControl">,
  email: string | null | undefined,
): boolean {
  const lower = (email ?? "").trim().toLowerCase();
  if (!lower || lower === "admin@nurseflow.local") return false;

  if (
    splitCsvEmails(process.env.AUTHORIZED_ADMIN_EMAILS).includes(lower) ||
    splitCsvEmails(process.env.AUTHORIZED_COORDINATOR_EMAILS).includes(lower) ||
    splitCsvEmails(process.env.AUTHORIZED_VIEWER_EMAILS).includes(lower)
  ) {
    return false;
  }

  const hasInternalAccess = (appData.accessControl || []).some(
    (a) => a.email?.trim().toLowerCase() === lower,
  );
  if (hasInternalAccess) return false;

  const isInternalStaff = (appData.staff || []).some(
    (s) => s.active !== false && s.email?.trim().toLowerCase() === lower,
  );
  if (isInternalStaff) return false;

  return (appData.externalSubscribers || []).some(
    (e) => e.active !== false && e.email?.trim().toLowerCase() === lower,
  );
}
