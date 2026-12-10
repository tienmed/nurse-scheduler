/**
 * [QWEN3] PushSubscriptionStore — Domain store quản lý đăng ký PWA Web Push cá nhân.
 * Sử dụng trực tiếp seam của SheetDocumentStore (không phụ thuộc chéo vào competency-store).
 */

import {
  getDefaultSheetDocumentStore,
  type SheetDocumentStore,
} from "@/lib/sheet-document-store";
import type { CompetencySurvey, WebPushSubscriptionRecord } from "@/lib/types";

export const PUSH_SUBSCRIPTIONS_MARKER_ID = "push-subscriptions-global";
export const PUSH_SUBSCRIPTIONS_STAFF_ID = "__push_subscriptions__";

export function extractWebPushSubscriptions(
  rawSurveys: readonly CompetencySurvey[],
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): WebPushSubscriptionRecord[] {
  const rec = rawSurveys.find(
    (s) =>
      s.id === PUSH_SUBSCRIPTIONS_MARKER_ID ||
      s.staffId === PUSH_SUBSCRIPTIONS_STAFF_ID,
  );
  if (!rec) return [];
  const raw = docStore.readSurveyMarkerArray<Partial<WebPushSubscriptionRecord>>(rec);
  return raw.filter(
    (item): item is WebPushSubscriptionRecord =>
      Boolean(
        item &&
          typeof item.endpoint === "string" &&
          item.endpoint.startsWith("http") &&
          item.keys &&
          typeof item.keys.p256dh === "string" &&
          typeof item.keys.auth === "string" &&
          typeof item.staffId === "string",
      ),
  );
}

async function savePushSubscriptions(
  records: WebPushSubscriptionRecord[],
  docStore: SheetDocumentStore,
): Promise<void> {
  await docStore.saveSurveyMarkerDocument({
    id: PUSH_SUBSCRIPTIONS_MARKER_ID,
    weekKey: "__global__",
    staffId: PUSH_SUBSCRIPTIONS_STAFF_ID,
    staffName: "PWA Web Push Subscriptions",
    primaryPositionId: "web-push",
    primaryPositionName: "PWA Web Push",
    generatedBy: "web-push-registry",
    payload: records,
  });
}

export async function listWebPushSubscriptions(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WebPushSubscriptionRecord[]> {
  const raw = await docStore.loadRawTables();
  return extractWebPushSubscriptions(raw.surveys, docStore);
}

export async function upsertWebPushSubscription(
  input: Omit<WebPushSubscriptionRecord, "createdAt" | "updatedAt">,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WebPushSubscriptionRecord> {
  const current = await listWebPushSubscriptions(docStore);
  const nowIso = new Date().toISOString();
  const normalizedEndpoint = input.endpoint.trim();
  const existing = current.find((item) => item.endpoint === normalizedEndpoint);
  const record: WebPushSubscriptionRecord = {
    endpoint: normalizedEndpoint,
    keys: {
      p256dh: input.keys.p256dh.trim(),
      auth: input.keys.auth.trim(),
    },
    staffId: input.staffId.trim(),
    staffName: input.staffName.trim(),
    email: input.email.trim().toLowerCase(),
    userAgent: input.userAgent?.slice(0, 180),
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
  const next = [
    ...current.filter((item) => item.endpoint !== normalizedEndpoint),
    record,
  ];
  await savePushSubscriptions(next, docStore);
  return record;
}

export async function removeWebPushSubscription(
  endpoint: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<boolean> {
  const normalized = endpoint.trim();
  if (!normalized) return false;
  const current = await listWebPushSubscriptions(docStore);
  const next = current.filter((item) => item.endpoint !== normalized);
  if (next.length === current.length) return false;
  await savePushSubscriptions(next, docStore);
  return true;
}

export async function pruneWebPushSubscriptions(
  endpoints: string[],
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<number> {
  if (!endpoints.length) return 0;
  const toRemove = new Set(endpoints.map((e) => e.trim()).filter(Boolean));
  if (toRemove.size === 0) return 0;
  const current = await listWebPushSubscriptions(docStore);
  const next = current.filter((item) => !toRemove.has(item.endpoint));
  const removed = current.length - next.length;
  if (removed > 0) {
    await savePushSubscriptions(next, docStore);
  }
  return removed;
}
