import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { getUserContext } from "@/lib/session";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import {
  buildInviteBreakdown,
  computePriorParticipationMap,
  computeProgramWeekNumber,
} from "@/lib/competency-invite-logic";
import { formatVnDateTime } from "@/lib/competency-participation";
import {
  hasAlreadySentWeeklyInvite,
  loadCompetencySnapshot,
  recordWeeklyInviteSent,
  type WeeklyInviteSentRecord,
  type WeeklyInviteSource,
} from "@/lib/competency-store";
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

/**
 * [QWEN3] Khóa tạm trong bộ nhớ nhằm chặn double-click hoặc 2 request song song gửi trùng
 * cho cùng một nhân sự trong cùng tuần trước khi Google Sheets kịp lưu nhật ký.
 */
const IN_FLIGHT_INVITE_KEYS = new Set<string>();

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
    const queryStaffId = req.nextUrl.searchParams.get("staffId");
    let bodyDryRun = false;
    let bodyIncludeDeclined: boolean | undefined;
    let weekKeyOverride: string | undefined;
    let targetStaffId: string | undefined = queryStaffId?.trim() || undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        includeDeclined?: boolean;
        weekKey?: string;
        staffId?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      if (typeof body.includeDeclined === "boolean") {
        bodyIncludeDeclined = body.includeDeclined;
      }
      weekKeyOverride = body.weekKey;
      if (typeof body.staffId === "string" && body.staffId.trim()) {
        targetStaffId = body.staffId.trim();
      }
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

    const [appData, snapshot, consents] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
      listProjectConsents().catch(() => []),
    ]);
    const store = snapshot;
    const weeklyInviteLogs = snapshot.getWeeklyInviteLogs(weekKey);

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
    const surveyByStaffId = new Map(
      store.surveys
        .filter((s) => s.weekKey === weekKey)
        .map((s) => [s.staffId, s]),
    );

    const personalizedRecipients: Array<WeekendSurveyRecipient & { staffId: string }> = [];
    const seenEmails = new Set<string>();
    let skippedAlreadySentCount = 0;

    // [QWEN3] Chế độ gửi thủ công từng người (1-1): bắt buộc kiểm tra chống gửi trùng > 1 lần/tuần
    if (targetStaffId) {
      const internalMember = appData.staff
        .filter(isAssignableNursingStaff)
        .find((m) => m.id === targetStaffId);
      const externalMember = !internalMember
        ? (appData.externalSubscribers || []).find(
            (ext) =>
              ext.id === targetStaffId &&
              ext.active !== false &&
              Array.isArray(ext.channels) &&
              ext.channels.map((c) => c.toLowerCase()).includes("competency"),
          )
        : undefined;

      const person = internalMember
        ? { staffId: internalMember.id, name: internalMember.name, rawEmail: internalMember.email }
        : externalMember
          ? { staffId: externalMember.id, name: externalMember.name, rawEmail: externalMember.email }
          : null;

      if (!person) {
        return NextResponse.json(
          {
            success: false,
            task: "survey-saturday-invite",
            error: "Không tìm thấy điều dưỡng trong danh sách khảo sát năng lực.",
          },
          { status: 404 },
        );
      }

      const email = person.rawEmail?.trim().toLowerCase() || "";
      if (!email || !email.includes("@")) {
        return NextResponse.json(
          {
            success: false,
            task: "survey-saturday-invite",
            error: `Điều dưỡng ${person.name} chưa có địa chỉ email hợp lệ.`,
          },
          { status: 400 },
        );
      }

      if (completedStaffIds.has(person.staffId)) {
        return NextResponse.json(
          {
            success: false,
            alreadyCompleted: true,
            task: "survey-saturday-invite",
            error: `Điều dưỡng ${person.name} đã hoàn thành bài khảo sát tuần ${weekKey}, không cần gửi email mời nữa.`,
          },
          { status: 409 },
        );
      }

      const existingSent = hasAlreadySentWeeklyInvite(weeklyInviteLogs, {
        staffId: person.staffId,
        email,
      });
      if (existingSent) {
        const formattedTime = formatVnDateTime(existingSent.sentAt);
        return NextResponse.json(
          {
            success: false,
            alreadySent: true,
            sentRecord: existingSent,
            task: "survey-saturday-invite",
            error: `Đã gửi email mời khảo sát tuần ${weekKey} cho ${person.name} lúc ${formattedTime}. Hệ thống chặn gửi trùng quá 1 lần mỗi tuần.`,
          },
          { status: 409 },
        );
      }

      const consentGroup: SurveyConsentGroup = consentStatusByEmail.get(email) ?? "pending";
      const priorInfo = priorParticipationMap.get(person.staffId);
      const currentSurvey = surveyByStaffId.get(person.staffId) || null;
      const token = createCompetencyAccessToken({
        staffId: person.staffId,
        email,
        weekKey,
        consentGroup,
        mode: consentGroup === "declined" ? "trial" : "official",
        ttlDays: 10,
      });
      const recipient: WeekendSurveyRecipient = {
        email,
        name: person.name,
        consentGroup,
        surveyUrl: `${baseUrl}/phat-trien?t=${encodeURIComponent(token)}`,
        hasParticipatedBefore: priorInfo?.hasParticipatedBefore ?? false,
        priorWeeksCount: priorInfo?.priorWeeksCount ?? 0,
        priorStatus: priorInfo?.priorStatus ?? "none",
        participatedLastWeek: priorInfo?.participatedLastWeek ?? false,
      };

      if (dryRun) {
        return NextResponse.json({
          success: true,
          task: "survey-saturday-invite",
          mode: "single",
          dryRun: true,
          weekKey,
          programWeekNumber,
          recipientCount: 1,
          recipient: {
            staffId: person.staffId,
            name: person.name,
            email,
            consentGroup,
            hasParticipatedBefore: recipient.hasParticipatedBefore,
            priorStatus: recipient.priorStatus,
            surveyStatus: currentSurvey?.status ?? "missing",
          },
        });
      }

      const lockStaffKey = `${weekKey}:staff:${person.staffId}`;
      const lockEmailKey = `${weekKey}:email:${email}`;
      if (IN_FLIGHT_INVITE_KEYS.has(lockStaffKey) || IN_FLIGHT_INVITE_KEYS.has(lockEmailKey)) {
        return NextResponse.json(
          {
            success: false,
            alreadySent: true,
            task: "survey-saturday-invite",
            error: `Đang xử lý gửi email cho ${person.name} trong tuần ${weekKey}, vui lòng không bấm lặp lại.`,
          },
          { status: 409 },
        );
      }

      IN_FLIGHT_INVITE_KEYS.add(lockStaffKey);
      IN_FLIGHT_INVITE_KEYS.add(lockEmailKey);
      try {
        const result = await sendWeekendSurveyInviteEmail({
          weekKey,
          programWeekNumber,
          personalizedRecipients: [recipient],
          isTest: false,
        });

        if (!result.success || result.sentCount === 0) {
          return NextResponse.json(
            {
              success: false,
              task: "survey-saturday-invite",
              mode: "single",
              weekKey,
              programWeekNumber,
              sentCount: result.sentCount,
              failedCount: result.failedCount,
              errors: result.errors,
              error: result.errors[0] || `Không thể gửi email cho ${person.name}.`,
            },
            { status: 500 },
          );
        }

        const sentRecord: WeeklyInviteSentRecord = {
          staffId: person.staffId,
          email,
          name: person.name,
          sentAt: new Date().toISOString(),
          source: "manual_single",
        };
        await recordWeeklyInviteSent(weekKey, [sentRecord]);

        return NextResponse.json({
          success: true,
          task: "survey-saturday-invite",
          mode: "single",
          weekKey,
          programWeekNumber,
          recipientCount: 1,
          sentCount: 1,
          failedCount: 0,
          sentRecord,
        });
      } finally {
        IN_FLIGHT_INVITE_KEYS.delete(lockStaffKey);
        IN_FLIGHT_INVITE_KEYS.delete(lockEmailKey);
      }
    }

    const addParticipant = (staffId: string, name: string, rawEmail?: string) => {
      const email = rawEmail?.trim().toLowerCase() || "";
      if (!email || !email.includes("@") || seenEmails.has(email)) return;
      if (completedStaffIds.has(staffId)) return;

      // Chống gửi trùng > 1 lần trong cùng tuần (kể cả đã gửi thủ công từng người trước đó)
      if (hasAlreadySentWeeklyInvite(weeklyInviteLogs, { staffId, email })) {
        skippedAlreadySentCount += 1;
        seenEmails.add(email);
        return;
      }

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
        staffId,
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
        skippedAlreadySentCount,
        breakdown,
        reason:
          skippedAlreadySentCount > 0
            ? `Tất cả điều dưỡng cần gửi trong tuần ${weekKey} đã được gửi email trước đó (${skippedAlreadySentCount} người) hoặc đã hoàn thành bài khảo sát.`
            : "Không có điều dưỡng nào cần gửi lời mời khảo sát tuần này (hoặc đã hoàn thành hết).",
      });
    }

    if (dryRun) {
      const skipNote =
        skippedAlreadySentCount > 0
          ? ` (Tự động bỏ qua ${skippedAlreadySentCount} người đã gửi trước đó trong tuần để tránh gửi trùng.)`
          : "";
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        dryRun: true,
        weekKey,
        programWeekNumber,
        recipientCount: personalizedRecipients.length,
        skippedAlreadySentCount,
        breakdown,
        message: `[DRY RUN] Sẵn sàng gửi lời mời cá nhân hóa Tuần ${programWeekNumber} (${weekKey}) tới ${personalizedRecipients.length} điều dưỡng (Đã đồng ý: ${breakdown.accepted} [${breakdown.acceptedReturning} đã làm đợt trước, ${breakdown.acceptedNew} chưa làm], Chưa đăng ký: ${breakdown.pending} [${breakdown.pendingReturning} đã thử, ${breakdown.pendingNew} chưa làm], Không đồng ý - trải nghiệm: ${breakdown.declined}).${skipNote}`,
      });
    }

    // Gắn khóa tạm cho danh sách chuẩn bị gửi để chống race condition song song
    const acquiredLocks: string[] = [];
    const recipientsToSend = personalizedRecipients.filter((r) => {
      const lkStaff = `${weekKey}:staff:${r.staffId}`;
      const lkEmail = `${weekKey}:email:${r.email}`;
      if (IN_FLIGHT_INVITE_KEYS.has(lkStaff) || IN_FLIGHT_INVITE_KEYS.has(lkEmail)) {
        skippedAlreadySentCount += 1;
        return false;
      }
      IN_FLIGHT_INVITE_KEYS.add(lkStaff);
      IN_FLIGHT_INVITE_KEYS.add(lkEmail);
      acquiredLocks.push(lkStaff, lkEmail);
      return true;
    });

    if (recipientsToSend.length === 0) {
      return NextResponse.json({
        success: true,
        task: "survey-saturday-invite",
        skipped: true,
        weekKey,
        programWeekNumber,
        recipientCount: 0,
        skippedAlreadySentCount,
        breakdown,
        reason: "Tất cả người nhận đang được xử lý gửi email trong phiên khác.",
      });
    }

    try {
      const result = await sendWeekendSurveyInviteEmail({
        weekKey,
        programWeekNumber,
        personalizedRecipients: recipientsToSend,
        isTest: false,
        // Vercel Serverless bị giới hạn maxDuration=60s; cron local dùng script trực tiếp với delayMs=10000ms
        delayMs: recipientsToSend.length > 4 ? 1500 : 10_000,
      });

      // Chỉ lưu nhật ký cho những địa chỉ gửi thành công để tránh gửi trùng lần sau
      if (result.sentEmails.length > 0) {
        const sentSet = new Set(result.sentEmails.map((e) => e.toLowerCase()));
        const nowIso = new Date().toISOString();
        const source: WeeklyInviteSource = auth.authorized ? "cron_saturday" : "manual_bulk";
        const recordsToSave: WeeklyInviteSentRecord[] = recipientsToSend
          .filter((r) => sentSet.has(r.email.toLowerCase()))
          .map((r) => ({
            staffId: r.staffId,
            email: r.email.toLowerCase(),
            name: r.name,
            sentAt: nowIso,
            source,
          }));
        if (recordsToSave.length > 0) {
          await recordWeeklyInviteSent(weekKey, recordsToSave);
        }
      }

      if (!result.success) {
        return NextResponse.json(
          {
            success: false,
            task: "survey-saturday-invite",
            weekKey,
            programWeekNumber,
            skippedAlreadySentCount,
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
        recipientCount: recipientsToSend.length,
        skippedAlreadySentCount,
        breakdown,
        sentCount: result.sentCount,
        failedCount: result.failedCount,
        errors: result.errors,
      });
    } finally {
      for (const key of acquiredLocks) {
        IN_FLIGHT_INVITE_KEYS.delete(key);
      }
    }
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
