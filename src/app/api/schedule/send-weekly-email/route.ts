import { NextRequest, NextResponse } from "next/server";
import { sendWeeklyScheduleEmail } from "@/lib/email-service";
import { getUserContext, canEdit } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const { authEnabled, user } = await getUserContext({ required: false });
    const secret = req.headers.get("x-secret-key");
    const isAuthorizedBySecret = secret && secret === process.env.AUTH_SECRET;

    if (authEnabled && !isAuthorizedBySecret) {
      if (!user || !canEdit(user.role)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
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
    const { searchParams } = new URL(req.url);
    const weekStart = searchParams.get("week") || undefined;
    const result = await sendWeeklyScheduleEmail({ weekStart });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Internal error" }, { status: 500 });
  }
}
