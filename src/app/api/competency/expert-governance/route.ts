import { NextRequest, NextResponse } from "next/server";
import { getUserContext } from "@/lib/session";
import { listExpertPanelActivityLogs } from "@/lib/competency-store";
import { buildPeriodicExpertGovernanceReport } from "@/lib/independent-expert-panel";
import type { ExpertPanelStage } from "@/lib/types";

export const dynamic = "force-dynamic";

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

const VALID_STAGES = new Set<ExpertPanelStage>([
  "question_audit",
  "individual_eval",
  "orientation_consult",
  "weekly_report_review",
]);

/**
 * [QWEN3] GET /api/competency/expert-governance?fromWeek=YYYY-MM-DD&toWeek=YYYY-MM-DD&scope=week|phase|all&stage=...
 * Trả về Báo cáo Hoạt động Định kỳ & Hồ sơ Minh chứng Nghiệm thu của Hội đồng 6 Chuyên gia Độc lập Ngoại viện.
 * - Chỉ dành cho Quản lý / Chủ dự án.
 * - Chỉ đọc (read-only), tuyệt đối không biến đổi dữ liệu trên GET.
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

    const rawScope = (req.nextUrl.searchParams.get("scope") || "all").trim().toLowerCase();
    const scope: "week" | "phase" | "all" =
      rawScope === "week" || rawScope === "phase" || rawScope === "all"
        ? rawScope
        : "all";

    const rawFrom = (req.nextUrl.searchParams.get("fromWeek") || "").trim();
    const rawTo = (req.nextUrl.searchParams.get("toWeek") || "").trim();
    const rawStage = (req.nextUrl.searchParams.get("stage") || "").trim() as ExpertPanelStage;
    const stageFilter = VALID_STAGES.has(rawStage) ? rawStage : undefined;

    const allLogs = await listExpertPanelActivityLogs();
    const allAvailableWeeks = Array.from(
      new Set(allLogs.map((l) => l.weekKey).filter(Boolean)),
    ).sort((a, b) => b.localeCompare(a));

    let effectiveFrom: string | null = rawFrom || null;
    let effectiveTo: string | null = rawTo || null;

    if (scope === "week") {
      const targetWeek = rawFrom || rawTo || allAvailableWeeks[0] || null;
      effectiveFrom = targetWeek;
      effectiveTo = targetWeek;
    } else if (scope === "all") {
      effectiveFrom = null;
      effectiveTo = null;
    }

    const filteredLogs = allLogs.filter((entry) => {
      if (effectiveFrom && entry.weekKey < effectiveFrom) return false;
      if (effectiveTo && entry.weekKey > effectiveTo) return false;
      if (stageFilter && entry.stage !== stageFilter) return false;
      return true;
    });

    const report = buildPeriodicExpertGovernanceReport(filteredLogs, {
      scope,
      fromWeekKey: effectiveFrom,
      toWeekKey: effectiveTo,
      allAvailableWeeks,
    });

    return NextResponse.json({
      ok: true,
      report,
    });
  } catch (err) {
    console.error("[API expert-governance GET] error:", err);
    return NextResponse.json(
      { ok: false, error: "Không thể tải báo cáo quản trị Hội đồng Chuyên gia." },
      { status: 500 },
    );
  }
}
