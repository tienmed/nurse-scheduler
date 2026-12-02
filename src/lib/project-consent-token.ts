import { createHmac, timingSafeEqual } from "node:crypto";

function resolveConsentSecret(explicitSecret?: string): string {
  const secret = (explicitSecret ?? process.env.AUTH_SECRET ?? "").trim();
  if (!secret) {
    throw new Error("Thiếu biến môi trường AUTH_SECRET để tạo/xác thực token xác nhận tham gia dự án.");
  }
  return secret;
}

export function normalizeConsentEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Tạo token định danh HMAC-SHA256 gắn 1-1 với email công vụ của người tham gia.
 */
export function createProjectConsentToken(email: string, explicitSecret?: string): string {
  const normalized = normalizeConsentEmail(email);
  if (!normalized || !normalized.includes("@")) {
    throw new Error("Email không hợp lệ để tạo token xác thực.");
  }
  const secret = resolveConsentSecret(explicitSecret);
  return createHmac("sha256", secret)
    .update(`nurseflow:project-consent-2027:${normalized}`)
    .digest("hex");
}

/**
 * Xác thực token định danh bằng so sánh hằng thời gian (timing-safe).
 */
export function verifyProjectConsentToken(
  email: string,
  token: string,
  explicitSecret?: string,
): boolean {
  const normalizedEmail = normalizeConsentEmail(email);
  if (!normalizedEmail || !normalizedEmail.includes("@") || !token) {
    return false;
  }

  const normalizedToken = token.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedToken)) {
    return false;
  }

  const expected = createProjectConsentToken(normalizedEmail, explicitSecret);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(normalizedToken, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
