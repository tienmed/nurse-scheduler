import { NextRequest, NextResponse } from "next/server";
import { generateWeekIfEmpty } from "@/lib/repository";
import { getWeekStart } from "@/lib/date";
import { revalidatePath } from "next/cache";
import { verifyCronRequest } from "@/lib/cron-auth";
import { checkCompetencyManagerAccess } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const cronAuth = verifyCronRequest(req);
    if (!cronAuth.authorized) {
        const { allowed } = await checkCompetencyManagerAccess();
        if (!allowed) {
            return NextResponse.json(
                { success: false, error: "Chỉ quản trị viên, điều phối viên hoặc cron hợp lệ mới được sinh lịch tuần." },
                { status: 403 },
            );
        }
    }

    try {
        const url = new URL(req.url);
        const forceWeek = url.searchParams.get("week");
        const weekStart = forceWeek || getWeekStart();
        
        console.log(`🚀 [API] Yêu cầu tự động sinh lịch tuần cho: ${weekStart}`);
        const generated = await generateWeekIfEmpty(weekStart);

        if (generated.length > 0) {
            revalidatePath("/");
            revalidatePath("/schedule");
        }

        return NextResponse.json({ success: true, count: generated.length, weekStart });
    } catch (error: any) {
        console.error("🚨 [API] Lỗi sinh lịch tự động:", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
