import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { sendMonthlyTimesheetEmail } from "@/lib/email-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleMonthlyTimesheetCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryMonth = req.nextUrl.searchParams.get("month") || undefined;
    let bodyMonth: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as { month?: string; monthKey?: string };
      bodyMonth = body.month || body.monthKey;
    }

    const monthKey = queryMonth || bodyMonth;
    const result = await sendMonthlyTimesheetEmail({ monthKey });

    if (!result.success) {
      return NextResponse.json(
        { success: false, task: "monthly-timesheet", error: result.error },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "monthly-timesheet",
      message: `Đã gửi email bảng chấm công tháng ${result.monthKey} thành công.`,
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi gửi email chấm công tháng.";
    console.error("🚨 [Cron/monthly-timesheet] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "monthly-timesheet", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleMonthlyTimesheetCron(req);
}

export async function POST(req: NextRequest) {
  return handleMonthlyTimesheetCron(req);
}
