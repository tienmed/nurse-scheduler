import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { isAssignableNursingStaff } from "@/lib/schedule";
import {
  classifyPositionGroup,
  computeAdaptivePlan,
  computeCurrentBennerLevel,
  isWeekendSurveyWindowOpen,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  getCrossTrainingTargets,
  getProjectDirection,
  getStaffPreviousScenarios,
  getWeeklyHotspots,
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

    const [appData, store, weeklyHotspots, crossTrainingTargets, projectDirection] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
      getWeeklyHotspots(weekKey),
      getCrossTrainingTargets(),
      getProjectDirection(),
    ]);

    const internalTargets = appData.staff
      .filter(isAssignableNursingStaff)
      .map((member) => {
        const profile = resolveStaffPositionMatrix(
          member,
          appData.positions,
          appData.weeklySchedule,
        );
        const ct = crossTrainingTargets[member.id];
        // Mặc định bật mảng BHYT cho toàn bộ điều dưỡng nội bộ trừ khi Chủ dự án chủ động tắt
        profile.bhytFocus = ct ? ct.bhytFocus : true;
        if (ct) {
          const mapTargetItems = (items?: Array<{ positionId: string; positionName: string }>) =>
            (items || [])
              .map((t) => {
                const targetPos = appData.positions.find((p) => p.id === t.positionId);
                if (!targetPos) return null;
                const targetHours = profile.accumulatedHours[targetPos.id] ?? 0;
                return {
                  positionId: targetPos.id,
                  positionName: targetPos.name,
                  group: classifyPositionGroup(targetPos),
                  bennerLevel:
                    targetHours >= 120 ? 3.5 : targetHours >= 40 ? 2.5 : targetHours > 0 ? 2 : 1.5,
                };
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x));

          profile.crossTrainingTargetPositionId = ct.positionId;
          profile.crossTrainingTargetPositionName = ct.positionName;
          profile.orientationMode = ct.mode;
          profile.cskhFocus = ct.cskhFocus;
          profile.adaptabilityTargets = mapTargetItems(ct.adaptabilityTargets);
          profile.sustainabilityTargets = mapTargetItems(ct.sustainabilityTargets);
          profile.orientationTargets = mapTargetItems(ct.targets);

          const firstTarget =
            profile.adaptabilityTargets[0] ||
            profile.sustainabilityTargets[0] ||
            profile.orientationTargets[0];
          if (firstTarget) {
            profile.crossTrainingTargetGroup = firstTarget.group;
            profile.crossTrainingBennerLevel = firstTarget.bennerLevel;
          }
        }
        return { id: member.id, name: member.name, profile, isExternal: false };
      });

    const externalTargets = (appData.externalSubscribers || [])
      .filter(
        (ext) =>
          ext.active !== false &&
          Array.isArray(ext.channels) &&
          ext.channels.map((c) => c.toLowerCase()).includes("competency"),
      )
      .map((ext) => {
        const profile = resolveExternalNurseProfile(ext);
        // RHM dùng chung hệ thống BHYT/BHXH nên bật mặc định; Tổng quát ngoài PK không hỏi BHYT nội bộ
        profile.bhytFocus = profile.primaryGroup !== "dieu_duong_tong_quat";
        return {
          id: ext.id,
          name: ext.name,
          profile,
          isExternal: true,
        };
      });

    let targetParticipants = [...internalTargets, ...externalTargets];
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

      const historySummaries = store.summaries.filter((sm) => sm.staffId === participant.id);
      const profile = participant.profile;
      profile.currentBennerLevel = computeCurrentBennerLevel(
        historySummaries,
        profile.anchorBennerLevel,
      );
      const previousScenarios = getStaffPreviousScenarios(
        store.surveys,
        participant.id,
        weekKey,
      );
      const plan = computeAdaptivePlan(historySummaries, 24);
      const { questions, generatedBy } = await generatePersonalizedSurveyQuestions(
        profile,
        plan,
        weekKey,
        participant.isExternal ? [] : weeklyHotspots,
        {
          previousScenarios,
          projectDirection,
        },
      );

      const nowIso = new Date().toISOString();
      const survey: CompetencySurvey = {
        id: existing?.id || `cs-${weekKey}-${participant.id}`,
        weekKey,
        staffId: participant.id,
        staffName: participant.name,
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
        staffId: participant.id,
        staffName: participant.name,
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
