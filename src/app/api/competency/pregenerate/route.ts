import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { checkCompetencyManagerAccess } from "@/lib/session";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import {
  loadCompetencySnapshot,
  saveCompetencySurvey,
} from "@/lib/competency-store";
import {
  assembleWeeklySurveyForParticipant,
  listWeeklySurveyParticipants,
} from "@/lib/competency-survey-assembler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function isAuthorizedRequest(request: Request): Promise<boolean> {
  const cronSecret = (
    process.env.CRON_SECRET ||
    process.env.AI_API_TOKEN ||
    process.env.AUTH_SECRET ||
    ""
  ).trim();
  const authHeader = request.headers.get("authorization")?.trim() || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() || "";
  const providedSecret = bearerToken || headerSecret;
  if (cronSecret && providedSecret && providedSecret === cronSecret) {
    return true;
  }

  const { allowed } = await checkCompetencyManagerAccess();
  return allowed;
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

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;
    const weeklyHotspots = snapshot.getWeeklyHotspots(weekKey);
    const crossTrainingTargets = snapshot.crossTrainingTargets;
    const projectDirection = snapshot.projectDirection;

    let targetParticipants = listWeeklySurveyParticipants(appData, crossTrainingTargets);
    if (targetStaffId) {
      targetParticipants = targetParticipants.filter((p) => p.id === targetStaffId);
    }

    const results: Array<{
      staffId: string;
      staffName: string;
      status: "created" | "skipped_exists";
      generatedBy?: string;
    }> = [];

    for (const participant of targetParticipants) {
      const existing = store.surveys.find(
        (s) => s.staffId === participant.id && s.weekKey === weekKey,
      );
      if (existing && !force) {
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          status: "skipped_exists",
          generatedBy: existing.generatedBy,
        });
        continue;
      }

      const survey = await assembleWeeklySurveyForParticipant({
        participant,
        weekKey,
        existingSurvey: existing,
        allSurveys: store.surveys,
        allSummaries: store.summaries,
        weeklyHotspots,
        projectDirection,
      });

      await saveCompetencySurvey(survey);
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        status: "created",
        generatedBy: survey.generatedBy,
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
