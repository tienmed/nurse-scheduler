import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { sendWeeklyScheduleEmail } from "@/lib/email-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleWeeklyScheduleEmailCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryWeek = req.nextUrl.searchParams.get("week") || undefined;
    let bodyWeek: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as { week?: string; weekStart?: string };
      bodyWeek = body.week || body.weekStart;
    }

    const weekStart = queryWeek || bodyWeek;
    const result = await sendWeeklyScheduleEmail({ weekStart });

    if (!result.success) {
      return NextResponse.json(
        { success: false, task: "weekly-schedule-email", error: result.error },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "weekly-schedule-email",
      message: "Đã gửi email Lịch tuần gợi ý thành công.",
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi gửi email lịch tuần tự động.";
    console.error("🚨 [Cron/weekly-schedule-email] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "weekly-schedule-email", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleWeeklyScheduleEmailCron(req);
}

export async function POST(req: NextRequest) {
  return handleWeeklyScheduleEmailCron(req);
}
