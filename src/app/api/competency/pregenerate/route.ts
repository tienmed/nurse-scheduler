import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { isAssignableNursingStaff } from "@/lib/schedule";
import {
  computeAdaptivePlan,
  isWeekendSurveyWindowOpen,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  loadCompetencyStore,
  saveCompetencySurvey,
} from "@/lib/competency-store";
import { generatePersonalizedSurveyQuestions } from "@/lib/competency-ai";
import type { CompetencySurvey } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

async function isAuthorizedRequest(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET || process.env.AI_API_TOKEN || "";
  const authHeader = request.headers.get("authorization") || "";
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const { authEnabled, user } = await getUserContext({ required: false });
  if (!authEnabled) return true;
  if (!user) return false;
  return (
    user.role === "admin" ||
    user.role === "coordinator" ||
    PRIVILEGED_EMAILS.has(user.email.toLowerCase())
  );
}

/**
 * [QWEN3] Endpoint sinh sẵn bộ 24 câu khảo sát cuối tuần vào tối Thứ 6 (21:00 giờ VN)
 * cho toàn bộ điều dưỡng đang hoạt động, hoặc cho 1 nhân sự cụ thể (staffId).
 */
export async function POST(request: Request) {
  try {
    const allowed = await isAuthorizedRequest(request);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Không có quyền kích hoạt sinh bộ câu hỏi." },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => ({} as Record<string, unknown>));
    const targetStaffId = typeof body.staffId === "string" ? body.staffId : null;
    const force = Boolean(body.force);

    const windowInfo = isWeekendSurveyWindowOpen();
    const weekKey = typeof body.weekKey === "string" && body.weekKey ? body.weekKey : windowInfo.weekKey;

    const [appData, store] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
    ]);

    let targetStaff = appData.staff.filter(isAssignableNursingStaff);
    if (targetStaffId) {
      targetStaff = targetStaff.filter((s) => s.id === targetStaffId);
    }

    const results: Array<{
      staffId: string;
      staffName: string;
      status: "created" | "skipped_exists";
      generatedBy?: string;
    }> = [];

    for (const member of targetStaff) {
      const existing = store.surveys.find(
        (s) => s.staffId === member.id && s.weekKey === weekKey,
      );
      if (existing && !force) {
        results.push({
          staffId: member.id,
          staffName: member.name,
          status: "skipped_exists",
          generatedBy: existing.generatedBy,
        });
        continue;
      }

      const historySummaries = store.summaries.filter((sm) => sm.staffId === member.id);
      const profile = resolveStaffPositionMatrix(
        member,
        appData.positions,
        appData.weeklySchedule,
      );
      const plan = computeAdaptivePlan(historySummaries, 24);
      const { questions, generatedBy } = await generatePersonalizedSurveyQuestions(
        profile,
        plan,
        weekKey,
      );

      const nowIso = new Date().toISOString();
      const survey: CompetencySurvey = {
        id: existing?.id || `cs-${weekKey}-${member.id}`,
        weekKey,
        staffId: member.id,
        staffName: member.name,
        primaryPositionId: profile.primaryPositionId,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionIds: profile.adjacentPositionIds,
        accumulatedHours: profile.accumulatedHours,
        focusDomains: plan.weakDomains,
        questions,
        status: "ready",
        generatedBy,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await saveCompetencySurvey(survey);
      results.push({
        staffId: member.id,
        staffName: member.name,
        status: "created",
        generatedBy,
      });
    }

    return NextResponse.json({
      ok: true,
      weekKey,
      totalProcessed: results.length,
      createdCount: results.filter((r) => r.status === "created").length,
      results,
    });
  } catch (error) {
    console.error("❌ [API competency/pregenerate] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể sinh bộ câu hỏi khảo sát lúc này." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  // Hỗ trợ Vercel Cron (GET + Authorization: Bearer CRON_SECRET)
  return POST(request);
}
