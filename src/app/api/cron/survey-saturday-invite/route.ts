import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import { loadCompetencyStore } from "@/lib/competency-store";
import { sendWeekendSurveyInviteEmail } from "@/lib/email-service";
import { listProjectConsents } from "@/lib/project-consent-store";
import { getAppData } from "@/lib/repository";
import { isAssignableNursingStaff } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * [QWEN3] Tác vụ tự động 07:00 sáng Thứ Bảy hằng tuần:
 * Gửi email mời làm Khảo sát Phát triển Năng lực cuối tuần tới toàn bộ điều dưỡng tham gia
 * (tự động bỏ qua người đã hoàn thành tuần này hoặc đã rút khỏi danh sách project_consents).
 */
async function handleSurveySaturdayInviteCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    let bodyDryRun = false;
    let weekKeyOverride: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        weekKey?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      weekKeyOverride = body.weekKey;
    }

    const dryRun = queryDryRun === "true" || queryDryRun === "1" || bodyDryRun;
    const windowInfo = isWeekendSurveyWindowOpen();
    const weekKey = weekKeyOverride?.trim() || windowInfo.weekKey;

    const [appData, store, consents] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
      listProjectConsents().catch(() => []),
    ]);

    const withdrawnEmails = new Set(
      consents
        .filter((item) => item.status === "withdrawn")
        .map((item) => item.email.trim().toLowerCase()),
    );

    const completedStaffIds = new Set(
      store.surveys
        .filter((s) => s.weekKey === weekKey && s.status === "completed")
        .map((s) => s.staffId),
    );

    const recipientEmails: string[] = [];

    for (const member of appData.staff.filter(isAssignableNursingStaff)) {
      const email = member.email?.trim().toLowerCase() || "";
      if (!email || !email.includes("@")) continue;
      if (withdrawnEmails.has(email) || completedStaffIds.has(member.id)) continue;
      recipientEmails.push(email);
    }

    for (const ext of appData.externalSubscribers || []) {
      const email = ext.email?.trim().toLowerCase() || "";
      const hasCompetency =
        Array.isArray(ext.channels) &&
        ext.channels.map((c) => c.toLowerCase()).includes("competency");
      if (ext.active === false || !hasCompetency || !email || !email.includes("@")) continue;
      if (withdrawnEmails.has(email) || completedStaffIds.has(ext.id)) continue;
      recipientEmails.push(email);
    }

    const uniqueRecipients = Array.from(new Set(recipientEmails));

    if (uniqueRecipients.length === 0) {
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        skipped: true,
        weekKey,
        recipientCount: 0,
        reason: "Không có điều dưỡng nào cần gửi lời mời khảo sát tuần này (hoặc đã hoàn thành hết).",
      });
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        dryRun: true,
        weekKey,
        recipientCount: uniqueRecipients.length,
        message: `[DRY RUN] Sẵn sàng gửi lời mời khảo sát cuối tuần ${weekKey} tới ${uniqueRecipients.length} điều dưỡng.`,
      });
    }

    const result = await sendWeekendSurveyInviteEmail({
      weekKey,
      recipients: uniqueRecipients,
      isTest: false,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          task: "survey-saturday-invite",
          weekKey,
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
      recipientCount: uniqueRecipients.length,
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
