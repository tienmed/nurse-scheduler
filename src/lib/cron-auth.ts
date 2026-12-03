import { timingSafeEqual } from "node:crypto";

export interface CronAuthResult {
  authorized: boolean;
  status?: number;
  error?: string;
}

export interface CronRequestLike {
  headers: Pick<Headers, "get">;
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * [QWEN3] Xác thực yêu cầu Cron API từ GitHub Actions hoặc Vercel Cron.
 * Hỗ trợ header chuẩn `Authorization: Bearer <CRON_SECRET>` hoặc `x-cron-secret: <CRON_SECRET>`.
 */
export function verifyCronRequest(req: CronRequestLike): CronAuthResult {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return {
      authorized: false,
      status: 500,
      error: "Thiếu biến môi trường CRON_SECRET trên máy chủ Vercel.",
    };
  }

  const authHeader = req.headers.get("authorization")?.trim() ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = req.headers.get("x-cron-secret")?.trim() ?? "";
  const providedSecret = bearerToken || headerSecret;

  if (!providedSecret || !safeCompareStrings(providedSecret, expectedSecret)) {
    return {
      authorized: false,
      status: 401,
      error: "Unauthorized: CRON_SECRET không hợp lệ hoặc bị thiếu.",
    };
  }

  return { authorized: true };
}

export function createCronAuthErrorResponse(authResult: CronAuthResult): Response {
  return Response.json(
    {
      success: false,
      error: authResult.error || "Unauthorized",
    },
    { status: authResult.status || 401 },
  );
}
