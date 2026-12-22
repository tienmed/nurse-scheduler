import { createHmac, timingSafeEqual } from "node:crypto";

export type SurveyConsentGroup = "accepted" | "pending" | "declined";
export type SurveyAccessMode = "official" | "trial";

export interface CompetencyAccessTokenPayload {
  staffId: string;
  email: string;
  weekKey: string;
  consentGroup: SurveyConsentGroup;
  mode: SurveyAccessMode;
  exp: number; // Unix timestamp (seconds)
}

function getSigningSecret(): string {
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Thiếu AUTH_SECRET / CRON_SECRET / NEXTAUTH_SECRET để ký token khảo sát trong production.");
  }
  return "nurseflow-competency-link-fallback-secret";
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

function signSegment(encodedPayload: string): string {
  return toBase64Url(
    createHmac("sha256", getSigningSecret()).update(encodedPayload).digest(),
  );
}

/**
 * [QWEN3] Tạo mã token HMAC-SHA256 mã hóa cho đường dẫn bài khảo sát cá nhân không cần đăng nhập.
 * Mặc định có hiệu lực 10 ngày (đủ cho toàn bộ cuối tuần + thời gian trải nghiệm linh hoạt).
 */
export function createCompetencyAccessToken(
  params: Omit<CompetencyAccessTokenPayload, "exp"> & { ttlDays?: number },
): string {
  const ttlSeconds = Math.max(1, params.ttlDays ?? 10) * 24 * 60 * 60;
  const payload: CompetencyAccessTokenPayload = {
    staffId: params.staffId.trim(),
    email: params.email.trim().toLowerCase(),
    weekKey: params.weekKey.trim(),
    consentGroup: params.consentGroup,
    mode: params.mode,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = signSegment(encoded);
  return `${encoded}.${sig}`;
}

/**
 * [QWEN3] Xác thực và giải mã token truy cập bài khảo sát cá nhân hóa không cần đăng nhập.
 */
export function verifyCompetencyAccessToken(
  token: string | null | undefined,
): CompetencyAccessTokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment(encoded);
  const bufA = Buffer.from(providedSig, "utf8");
  const bufB = Buffer.from(expectedSig, "utf8");
  if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<CompetencyAccessTokenPayload>;
    if (!parsed.staffId || !parsed.email || !parsed.weekKey || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    const consentGroup: SurveyConsentGroup =
      parsed.consentGroup === "accepted" ||
      parsed.consentGroup === "declined" ||
      parsed.consentGroup === "pending"
        ? parsed.consentGroup
        : "pending";
    const mode: SurveyAccessMode = parsed.mode === "trial" ? "trial" : "official";
    return {
      staffId: String(parsed.staffId),
      email: String(parsed.email).toLowerCase(),
      weekKey: String(parsed.weekKey),
      consentGroup,
      mode,
      exp: Number(parsed.exp),
    };
  } catch {
    return null;
  }
}
