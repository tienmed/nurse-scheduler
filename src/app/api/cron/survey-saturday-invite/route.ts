import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { getUserContext } from "@/lib/session";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import {
  buildInviteBreakdown,
  computePriorParticipationMap,
  computeProgramWeekNumber,
} from "@/lib/competency-invite-logic";
import { loadCompetencyStore } from "@/lib/competency-store";
import {
  createCompetencyAccessToken,
  type SurveyConsentGroup,
} from "@/lib/competency-token";
import {
  sendWeekendSurveyInviteEmail,
  type WeekendSurveyRecipient,
} from "@/lib/email-service";
import { listProjectConsents } from "@/lib/project-consent-store";
import { getAppData } from "@/lib/repository";
import { isAssignableNursingStaff } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

function resolvePublicBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    "https://nurse-scheduler-flax.vercel.app";
  return raw.replace(/\/+$/, "");
}

/**
 * [QWEN3] Tác vụ tự động 07:00 sáng Thứ Bảy hằng tuần:
 * Gửi email cá nhân hóa theo 3 nhóm đồng thuận (accepted / pending / declined)
 * kèm đường dẫn bài khảo sát mã hóa không cần đăng nhập (?t=<HMAC-SHA256 token>).
 */
async function handleSurveySaturdayInviteCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    // [QWEN3] Cho phép Quản lý đã đăng nhập kích hoạt gửi trực tiếp từ Dashboard /phat-trien?view=quan-ly
    const { authEnabled, user } = await getUserContext({ required: false });
    const isManager =
      !authEnabled ||
      user?.role === "admin" ||
      user?.role === "coordinator" ||
      PRIVILEGED_EMAILS.has((user?.email || "").toLowerCase());
    if (!isManager) {
      return createCronAuthErrorResponse(auth);
    }
  }

  try {
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    const queryIncludeDeclined = req.nextUrl.searchParams.get("includeDeclined");
    let bodyDryRun = false;
    let bodyIncludeDeclined: boolean | undefined;
    let weekKeyOverride: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        includeDeclined?: boolean;
        weekKey?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      if (typeof body.includeDeclined === "boolean") {
        bodyIncludeDeclined = body.includeDeclined;
      }
      weekKeyOverride = body.weekKey;
    }

    const dryRun = queryDryRun === "true" || queryDryRun === "1" || bodyDryRun;
    // Mặc định true cho buổi đầu tiên để gửi đủ 3 mẫu (nhóm Không đồng ý nhận link chế độ trial không ghi nhận dữ liệu)
    const includeDeclined =
      bodyIncludeDeclined !== undefined
        ? bodyIncludeDeclined
        : queryIncludeDeclined !== "false" && queryIncludeDeclined !== "0";

    const windowInfo = isWeekendSurveyWindowOpen();
    const weekKey = weekKeyOverride?.trim() || windowInfo.weekKey;
    const programWeekNumber = computeProgramWeekNumber(weekKey);
    const baseUrl = resolvePublicBaseUrl();

    const [appData, store, consents] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
      listProjectConsents().catch(() => []),
    ]);

    const priorParticipationMap = computePriorParticipationMap({
      currentWeekKey: weekKey,
      surveys: store.surveys,
      responses: store.responses,
      summaries: store.summaries,
    });

    const consentStatusByEmail = new Map<string, SurveyConsentGroup>();
    for (const item of consents) {
      const email = item.email.trim().toLowerCase();
      if (!email) continue;
      if (item.status === "confirmed") {
        consentStatusByEmail.set(email, "accepted");
      } else if (item.status === "withdrawn") {
        consentStatusByEmail.set(email, "declined");
      } else {
        consentStatusByEmail.set(email, "pending");
      }
    }

    const completedStaffIds = new Set(
      store.surveys
        .filter((s) => s.weekKey === weekKey && s.status === "completed")
        .map((s) => s.staffId),
    );

    const personalizedRecipients: WeekendSurveyRecipient[] = [];
    const seenEmails = new Set<string>();

    const addParticipant = (staffId: string, name: string, rawEmail?: string) => {
      const email = rawEmail?.trim().toLowerCase() || "";
      if (!email || !email.includes("@") || seenEmails.has(email)) return;
      if (completedStaffIds.has(staffId)) return;

      const consentGroup: SurveyConsentGroup = consentStatusByEmail.get(email) ?? "pending";
      if (consentGroup === "declined" && !includeDeclined) return;

      seenEmails.add(email);
      const priorInfo = priorParticipationMap.get(staffId);
      const token = createCompetencyAccessToken({
        staffId,
        email,
        weekKey,
        consentGroup,
        mode: consentGroup === "declined" ? "trial" : "official",
        ttlDays: 10,
      });
      personalizedRecipients.push({
        email,
        name,
        consentGroup,
        surveyUrl: `${baseUrl}/phat-trien?t=${encodeURIComponent(token)}`,
        hasParticipatedBefore: priorInfo?.hasParticipatedBefore ?? false,
        priorWeeksCount: priorInfo?.priorWeeksCount ?? 0,
        priorStatus: priorInfo?.priorStatus ?? "none",
        participatedLastWeek: priorInfo?.participatedLastWeek ?? false,
      });
    };

    for (const member of appData.staff.filter(isAssignableNursingStaff)) {
      addParticipant(member.id, member.name, member.email);
    }

    for (const ext of appData.externalSubscribers || []) {
      const hasCompetency =
        Array.isArray(ext.channels) &&
        ext.channels.map((c) => c.toLowerCase()).includes("competency");
      if (ext.active === false || !hasCompetency) continue;
      addParticipant(ext.id, ext.name, ext.email);
    }

    const breakdown = buildInviteBreakdown(personalizedRecipients);

    if (personalizedRecipients.length === 0) {
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        skipped: true,
        weekKey,
        programWeekNumber,
        recipientCount: 0,
        breakdown,
        reason: "Không có điều dưỡng nào cần gửi lời mời khảo sát tuần này (hoặc đã hoàn thành hết).",
      });
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        dryRun: true,
        weekKey,
        programWeekNumber,
        recipientCount: personalizedRecipients.length,
        breakdown,
        message: `[DRY RUN] Sẵn sàng gửi lời mời cá nhân hóa Tuần ${programWeekNumber} (${weekKey}) tới ${personalizedRecipients.length} điều dưỡng (Đã đồng ý: ${breakdown.accepted} [${breakdown.acceptedReturning} đã làm đợt trước, ${breakdown.acceptedNew} chưa làm], Chưa đăng ký: ${breakdown.pending} [${breakdown.pendingReturning} đã thử, ${breakdown.pendingNew} chưa làm], Không đồng ý - trải nghiệm: ${breakdown.declined}).`,
      });
    }

    const result = await sendWeekendSurveyInviteEmail({
      weekKey,
      programWeekNumber,
      personalizedRecipients,
      isTest: false,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          task: "survey-saturday-invite",
          weekKey,
          programWeekNumber,
          breakdown,
          sentCount: result.sentCount,
          failedCount: result.failedCount,
          errors: result.errors,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "survey-saturday-invite",
      weekKey,
      programWeekNumber,
      recipientCount: personalizedRecipients.length,
      breakdown,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      errors: result.errors,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Lỗi gửi email mời khảo sát sáng Thứ 7.";
    console.error("🚨 [Cron/survey-saturday-invite] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "survey-saturday-invite", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleSurveySaturdayInviteCron(req);
}

export async function POST(req: NextRequest) {
  return handleSurveySaturdayInviteCron(req);
}
