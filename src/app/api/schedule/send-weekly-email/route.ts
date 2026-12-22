import { NextRequest, NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/cron-auth";
import { sendWeeklyScheduleEmail } from "@/lib/email-service";
import { getUserContext, canEdit } from "@/lib/session";

async function isAuthorizedToSendWeeklyEmail(req: NextRequest): Promise<boolean> {
  if (verifyCronRequest(req).authorized) return true;
  const secret = req.headers.get("x-secret-key");
  if (secret && process.env.AUTH_SECRET && secret === process.env.AUTH_SECRET) return true;
  const { authEnabled, user } = await getUserContext({ required: false, allowExternalOnly: true });
  if (!authEnabled) return true;
  return Boolean(user && canEdit(user.role));
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAuthorizedToSendWeeklyEmail(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const weekStart = body.weekStart;

    const result = await sendWeeklyScheduleEmail({ weekStart });
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Đã gửi email Lịch tuần gợi ý thành công tới BS. Tiến và Đặng Nhân Nghĩa!",
      data: result,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Internal error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    if (!(await isAuthorizedToSendWeeklyEmail(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const weekStart = searchParams.get("week") || undefined;
    const result = await sendWeeklyScheduleEmail({ weekStart });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Internal error" }, { status: 500 });
  }
}
