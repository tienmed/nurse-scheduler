import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { getAutoScheduleWeekStart, getWeekStartFromInput } from "@/lib/date";
import { generateWeekIfEmpty, getAppData } from "@/lib/repository";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleGenerateWeekCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryWeek = req.nextUrl.searchParams.get("week");
    let bodyWeek: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as { week?: string; weekStart?: string };
      bodyWeek = body.week || body.weekStart;
    }

    const rawWeek = queryWeek || bodyWeek;
    const weekStart = rawWeek ? getWeekStartFromInput(rawWeek) : getAutoScheduleWeekStart();

    const beforeData = await getAppData();
    const existedCount = beforeData.weeklySchedule.filter(
      (item) => item.weekStart === weekStart,
    ).length;

    if (existedCount > 0) {
      return NextResponse.json({
        success: true,
        task: "generate-week",
        weekStart,
        alreadyExists: true,
        count: existedCount,
        message: `Lịch tuần ${weekStart} đã tồn tại (${existedCount} ca), bỏ qua bước sinh mới.`,
      });
    }

    const generated = await generateWeekIfEmpty(weekStart);

    if (generated.length > 0) {
      revalidatePath("/");
      revalidatePath("/schedule");
    }

    return NextResponse.json({
      success: true,
      task: "generate-week",
      weekStart,
      alreadyExists: false,
      count: generated.length,
      message: `Đã tự động sinh ${generated.length} ca cho tuần ${weekStart}.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi sinh lịch tuần tự động.";
    console.error("🚨 [Cron/generate-week] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "generate-week", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleGenerateWeekCron(req);
}

export async function POST(req: NextRequest) {
  return handleGenerateWeekCron(req);
}
