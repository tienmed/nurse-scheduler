import type { SurveyConsentGroup } from "@/lib/competency-token";
import type {
  WebPushNotificationPayload,
  WebPushSubscriptionRecord,
} from "@/lib/types";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export function getVapidPublicKey(): string {
  return (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
}

export function getVapidConfig(): VapidConfig | null {
  const publicKey = getVapidPublicKey();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (
    process.env.VAPID_SUBJECT ||
    process.env.SMTP_FROM ||
    "mailto:admin@nurseflow.local"
  ).trim();

  if (!publicKey || !privateKey) {
    return null;
  }

  return {
    publicKey,
    privateKey,
    subject:
      subject.startsWith("mailto:") || subject.startsWith("https://")
        ? subject
        : `mailto:${subject}`,
  };
}

export function isWebPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

export function buildSurveyReminderPayload(params: {
  staffName: string;
  weekKey: string;
  surveyUrl: string;
  mode: "official" | "trial";
}): WebPushNotificationPayload {
  const shortName = params.staffName.trim().split(/\s+/).slice(-2).join(" ") || "bạn";
  const body =
    params.mode === "trial"
      ? `Chào ${shortName}, bạn vẫn có thể trải nghiệm nhanh bộ tình huống cuối tuần (không lưu dữ liệu) trước khi cổng đóng tối nay.`
      : `Chào ${shortName}, bạn còn bài khảo sát phát triển cuối tuần chưa hoàn thành. Chạm để làm nhanh (~5 phút) trước khi cổng đóng tối nay nhé.`;

  return {
    title: "NurseFlow • Nhắc khảo sát cuối tuần (20:00 CN)",
    body,
    url: params.surveyUrl,
    tag: `nurseflow-survey-${params.weekKey}`,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  };
}

export interface PendingPushTarget {
  staffId: string;
  staffName: string;
  email: string;
  consentGroup: SurveyConsentGroup;
  mode: "official" | "trial";
  subscriptions: WebPushSubscriptionRecord[];
}

export function selectPendingPushTargets(params: {
  participants: Array<{ staffId: string; staffName: string; email: string }>;
  completedStaffIds: Set<string>;
  subscriptions: WebPushSubscriptionRecord[];
  consentStatusByEmail: Map<string, SurveyConsentGroup>;
  targetEmail?: string;
}): {
  targets: PendingPushTarget[];
  skippedCompletedCount: number;
} {
  const normalizedTargetEmail = params.targetEmail?.trim().toLowerCase() || "";
  const targets: PendingPushTarget[] = [];
  let skippedCompletedCount = 0;
  const seenStaffIds = new Set<string>();

  for (const participant of params.participants) {
    const staffId = participant.staffId.trim();
    const email = participant.email.trim().toLowerCase();
    if (!staffId || seenStaffIds.has(staffId)) continue;
    seenStaffIds.add(staffId);

    if (normalizedTargetEmail && email !== normalizedTargetEmail) {
      continue;
    }

    const matchedSubs = params.subscriptions.filter(
      (sub) =>
        sub.staffId === staffId ||
        (email && sub.email.trim().toLowerCase() === email),
    );
    if (matchedSubs.length === 0) continue;

    if (params.completedStaffIds.has(staffId)) {
      skippedCompletedCount += 1;
      continue;
    }

    const consentGroup: SurveyConsentGroup =
      (email && params.consentStatusByEmail.get(email)) || "pending";
    targets.push({
      staffId,
      staffName: participant.staffName,
      email,
      consentGroup,
      mode: consentGroup === "declined" ? "trial" : "official",
      subscriptions: matchedSubs,
    });
  }

  return { targets, skippedCompletedCount };
}
