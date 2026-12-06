import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { runSundaySurveyPushReminders } from "@/lib/push-service";
import { getUserContext } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

/**
 * [QWEN3] Tác vụ tự động 20:00 Chủ Nhật hằng tuần:
 * Chỉ gửi PWA Web Push tới điện thoại cá nhân của điều dưỡng còn bài khảo sát chưa hoàn thành.
 * Tuyệt đối KHÔNG gửi email.
 */
async function handleSundaySurveyPushCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    const { authEnabled, user } = await getUserContext({ required: false });
    const isManager =
      !authEnabled ||
      user?.role === "admin" ||
      user?.role === "coordinator" ||
      PRIVILEGED_EMAILS.has((user?.email || "").toLowerCase());
    if (!isManager) {
      return createCronAuthErrorResponse(auth);
    }
  }

  try {
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    const queryWeek = req.nextUrl.searchParams.get("weekKey") || undefined;
    const queryEmail = req.nextUrl.searchParams.get("email") || undefined;
    let bodyDryRun = false;
    let bodyWeek: string | undefined;
    let bodyEmail: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        weekKey?: string;
        email?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      bodyWeek = body.weekKey;
      bodyEmail = body.email;
    }

    const result = await runSundaySurveyPushReminders({
      weekKey: bodyWeek || queryWeek,
      dryRun: queryDryRun === "true" || queryDryRun === "1" || bodyDryRun,
      targetEmail: bodyEmail || queryEmail,
    });

    return NextResponse.json(
      {
        task: "survey-sunday-push",
        ...result,
      },
      { status: result.success ? 200 : 500 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        task: "survey-sunday-push",
        error: err instanceof Error ? err.message : "Lỗi gửi PWA Web Push nhắc khảo sát.",
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  return handleSundaySurveyPushCron(req);
}

export async function GET(req: NextRequest) {
  return handleSundaySurveyPushCron(req);
}
