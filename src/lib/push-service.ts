import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import { loadCompetencySnapshot } from "@/lib/competency-store";
import { pruneWebPushSubscriptions } from "@/lib/push-subscription-store";
import {
  createCompetencyAccessToken,
  type SurveyConsentGroup,
} from "@/lib/competency-token";
import { listProjectConsents } from "@/lib/project-consent-store";
import {
  buildSurveyReminderPayload,
  getVapidConfig,
  getVapidPublicKey,
  isWebPushConfigured,
  selectPendingPushTargets,
  type PendingPushTarget,
  type VapidConfig,
} from "@/lib/push-logic";
import { getAppData } from "@/lib/repository";
import { isAssignableNursingStaff } from "@/lib/schedule";
import type {
  SundayPushReminderResult,
  WebPushNotificationPayload,
  WebPushSubscriptionRecord,
} from "@/lib/types";

export {
  buildSurveyReminderPayload,
  getVapidConfig,
  getVapidPublicKey,
  isWebPushConfigured,
  selectPendingPushTargets,
  type PendingPushTarget,
  type VapidConfig,
};

export interface SendSinglePushOutcome {
  ok: boolean;
  gone: boolean;
  statusCode?: number;
  error?: string;
}

export async function sendWebPushToSubscription(
  sub: Pick<WebPushSubscriptionRecord, "endpoint" | "keys">,
  payload: WebPushNotificationPayload,
): Promise<SendSinglePushOutcome> {
  const vapid = getVapidConfig();
  if (!vapid) {
    return {
      ok: false,
      gone: false,
      error: "Thiếu biến môi trường VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).",
    };
  }

  const webpushModule = await import("web-push");
  const webpush =
    (webpushModule as unknown as { default?: typeof webpushModule }).default ||
    webpushModule;

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
        },
      },
      JSON.stringify(payload),
      {
        TTL: 60 * 60 * 4, // 4 giờ
        urgency: "normal",
      },
    );
    return { ok: true, gone: false };
  } catch (err: unknown) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    const message =
      err instanceof Error ? err.message : "Lỗi gửi Web Push không xác định.";
    const gone = statusCode === 404 || statusCode === 410;
    return {
      ok: false,
      gone,
      statusCode,
      error: message,
    };
  }
}

/**
 * [QWEN3] Chạy tác vụ nhắc nhở PWA Web Push lúc 20:00 Chủ Nhật hàng tuần:
 * - CHỈ gửi thông báo đẩy tới điện thoại cá nhân đã bật Web Push của điều dưỡng
 *   CÒN bài khảo sát tuần hiện tại chưa hoàn thành.
 * - KHÔNG gửi email.
 * - Tự động dọn các PushSubscription đã hết hạn (HTTP 404/410).
 */
export async function runSundaySurveyPushReminders(options?: {
  weekKey?: string;
  dryRun?: boolean;
  targetEmail?: string;
  sender?: typeof sendWebPushToSubscription;
}): Promise<SundayPushReminderResult> {
  const dryRun = Boolean(options?.dryRun);
  const configured = isWebPushConfigured();
  const windowInfo = isWeekendSurveyWindowOpen();
  const weekKey = options?.weekKey?.trim() || windowInfo.weekKey;

  const [appData, snapshot, consents] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
    listProjectConsents().catch(() => []),
  ]);
  const store = snapshot;
  const subscriptions = snapshot.webPushSubscriptions;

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

  const participants: Array<{ staffId: string; staffName: string; email: string }> = [];
  for (const member of appData.staff.filter(isAssignableNursingStaff)) {
    participants.push({
      staffId: member.id,
      staffName: member.name,
      email: member.email?.trim().toLowerCase() || "",
    });
  }
  for (const ext of appData.externalSubscribers || []) {
    const hasCompetency =
      Array.isArray(ext.channels) &&
      ext.channels.map((c) => c.toLowerCase()).includes("competency");
    if (ext.active === false || !hasCompetency) continue;
    participants.push({
      staffId: ext.id,
      staffName: ext.name,
      email: ext.email.trim().toLowerCase(),
    });
  }

  const { targets, skippedCompletedCount } = selectPendingPushTargets({
    participants,
    completedStaffIds,
    subscriptions,
    consentStatusByEmail,
    targetEmail: options?.targetEmail,
  });

  const targetedDeviceCount = targets.reduce((sum, t) => sum + t.subscriptions.length, 0);

  if (!configured && !dryRun) {
    return {
      success: false,
      weekKey,
      dryRun,
      configured: false,
      totalSubscriptions: subscriptions.length,
      eligiblePendingStaffCount: targets.length,
      targetedDeviceCount,
      sentCount: 0,
      failedCount: 0,
      prunedGoneCount: 0,
      skippedCompletedCount,
      errors: [
        "Thiếu cấu hình VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).",
      ],
      message: "Chưa cấu hình VAPID keys nên không thể gửi PWA Web Push.",
    };
  }

  if (targets.length === 0) {
    return {
      success: true,
      weekKey,
      dryRun,
      configured,
      totalSubscriptions: subscriptions.length,
      eligiblePendingStaffCount: 0,
      targetedDeviceCount: 0,
      sentCount: 0,
      failedCount: 0,
      prunedGoneCount: 0,
      skippedCompletedCount,
      errors: [],
      message:
        skippedCompletedCount > 0
          ? `Tất cả ${skippedCompletedCount} điều dưỡng đã bật thông báo đều đã hoàn thành khảo sát tuần ${weekKey}.`
          : `Không có thiết bị nào cần nhắc khảo sát tuần ${weekKey}.`,
    };
  }

  if (dryRun) {
    return {
      success: true,
      weekKey,
      dryRun: true,
      configured,
      totalSubscriptions: subscriptions.length,
      eligiblePendingStaffCount: targets.length,
      targetedDeviceCount,
      sentCount: 0,
      failedCount: 0,
      prunedGoneCount: 0,
      skippedCompletedCount,
      errors: [],
      message: `[DRY RUN] Sẵn sàng gửi PWA Web Push tuần ${weekKey} tới ${targets.length} điều dưỡng chưa hoàn thành (${targetedDeviceCount} thiết bị; đã bỏ qua ${skippedCompletedCount} người đã hoàn thành).`,
    };
  }

  const sendFn = options?.sender || sendWebPushToSubscription;
  const goneEndpoints: string[] = [];
  const errors: string[] = [];
  let sentCount = 0;
  let failedCount = 0;

  for (const target of targets) {
    const token = createCompetencyAccessToken({
      staffId: target.staffId,
      email: target.email || `${target.staffId}@nurseflow.local`,
      weekKey,
      consentGroup: target.consentGroup,
      mode: target.mode,
      ttlDays: 7,
    });
    const surveyUrl = `/phat-trien?t=${encodeURIComponent(token)}`;
    const payload = buildSurveyReminderPayload({
      staffName: target.staffName,
      weekKey,
      surveyUrl,
      mode: target.mode,
    });

    const outcomes = await Promise.all(
      target.subscriptions.map(async (sub) => ({
        endpoint: sub.endpoint,
        outcome: await sendFn(sub, payload),
      })),
    );

    for (const { endpoint, outcome } of outcomes) {
      if (outcome.ok) {
        sentCount += 1;
      } else {
        failedCount += 1;
        if (outcome.gone) {
          goneEndpoints.push(endpoint);
        } else if (outcome.error) {
          errors.push(`${target.staffName}: ${outcome.error}`);
        }
      }
    }
  }

  const prunedGoneCount =
    goneEndpoints.length > 0 ? await pruneWebPushSubscriptions(goneEndpoints) : 0;

  return {
    success: sentCount > 0 || failedCount === 0,
    weekKey,
    dryRun: false,
    configured: true,
    totalSubscriptions: subscriptions.length,
    eligiblePendingStaffCount: targets.length,
    targetedDeviceCount,
    sentCount,
    failedCount,
    prunedGoneCount,
    skippedCompletedCount,
    errors,
    message: `Đã gửi PWA Web Push nhắc khảo sát tuần ${weekKey}: thành công ${sentCount}/${targetedDeviceCount} thiết bị (bỏ qua ${skippedCompletedCount} người đã hoàn thành${prunedGoneCount > 0 ? `, tự dọn ${prunedGoneCount} thiết bị hết hạn` : ""}).`,
  };
}
