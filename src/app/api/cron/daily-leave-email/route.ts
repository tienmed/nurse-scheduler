import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { sendDailyLeaveEmail } from "@/lib/email-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleDailyLeaveEmailCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryForce = req.nextUrl.searchParams.get("force");
    let bodyForce = false;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as { force?: boolean };
      bodyForce = Boolean(body.force);
    }

    const force = queryForce === "true" || queryForce === "1" || bodyForce;
    const result = await sendDailyLeaveEmail({ force });

    if (!result.success) {
      return NextResponse.json(
        { success: false, task: "daily-leave-email", error: result.error },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "daily-leave-email",
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi gửi email nghỉ phép hằng ngày.";
    console.error("🚨 [Cron/daily-leave-email] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "daily-leave-email", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleDailyLeaveEmailCron(req);
}

export async function POST(req: NextRequest) {
  return handleDailyLeaveEmailCron(req);
}
