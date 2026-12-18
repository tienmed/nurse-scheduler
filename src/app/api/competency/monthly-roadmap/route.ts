import { NextRequest, NextResponse } from "next/server";
import { getUserContext } from "@/lib/session";
import { getAppData } from "@/lib/repository";
import { loadCompetencySnapshot } from "@/lib/competency-store";
import {
  buildMonthlyStrategyRoadmap,
  getCurrentVietnamMonthKey,
  isValidMonthKey,
  listAvailableRoadmapMonths,
} from "@/lib/competency-monthly-roadmap";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

async function checkManagerAccess() {
  const { authEnabled, user } = await getUserContext({ required: false });
  if (!authEnabled) return { allowed: true, user };
  if (!user) return { allowed: false, user: null };
  const allowed =
    user.role === "admin" ||
    user.role === "coordinator" ||
    PRIVILEGED_EMAILS.has(user.email.toLowerCase());
  return { allowed, user };
}

/**
 * [QWEN3] GET /api/competency/monthly-roadmap?month=YYYY-MM
 * Chỉ dành cho Chủ dự án / Quản lý. Tuyệt đối không lộ cho điều dưỡng thường.
 * Chỉ đọc (không ghi/biến đổi dữ liệu trên GET).
 */
export async function GET(req: NextRequest) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Chỉ dành cho Chủ dự án / Quản lý." },
        { status: 403 },
      );
    }

    const requestedMonth = (req.nextUrl.searchParams.get("month") || "").trim();
    const [snapshot, appData] = await Promise.all([
      loadCompetencySnapshot(),
      getAppData().catch(() => null),
    ]);

    const availableMonths = listAvailableRoadmapMonths({
      surveys: snapshot.surveys,
      responses: snapshot.responses,
      summaries: snapshot.summaries,
    });

    const selectedMonth =
      requestedMonth && isValidMonthKey(requestedMonth)
        ? requestedMonth
        : availableMonths[0] || getCurrentVietnamMonthKey();

    const staffList = (appData?.staff || []).map((st) => ({
      id: st.id,
      name: st.name,
    }));

    const roadmap = buildMonthlyStrategyRoadmap({
      monthKey: selectedMonth,
      surveys: snapshot.surveys,
      responses: snapshot.responses,
      summaries: snapshot.summaries,
      staffList,
    });

    return NextResponse.json({
      ok: true,
      selectedMonth,
      availableMonths,
      roadmap,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Không thể tải Lộ trình Chiến lược Tháng.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
