/**
 * [QWEN3] RelaxGardenStore — Lưu trữ đồng bộ nhẹ Cây Năng Lực cá nhân & Vườn Chung Tập Thể.
 *
 * Bảo toàn 100% tên tab & thứ tự cột SHEET_HEADERS trên Google Sheets bằng 1 Marker-Row duy nhất
 * (`id: "relax-garden-state"`, `staffId: "__relax_garden__"`) thông qua SheetDocumentStore.
 * Dữ liệu hoàn toàn tách biệt với khảo sát Benner & Radar 6 trục.
 */

import {
  getDefaultSheetDocumentStore,
  type SheetDocumentStore,
} from "@/lib/sheet-document-store";
import {
  applyGardenAction,
  buildCollectiveGardenSummary,
  createEmptyPersonalGarden,
  type CollectiveGardenSummary,
  type GardenActionInput,
  type PersonalGardenState,
} from "@/lib/relax-garden";

export const RELAX_GARDEN_MARKER_ID = "relax-garden-state";
export const RELAX_GARDEN_STAFF_ID = "__relax_garden__";

export interface RelaxGardenDocument {
  version: 1;
  updatedAt: string;
  byStaffId: Record<string, PersonalGardenState>;
}

function createEmptyDocument(nowIso?: string): RelaxGardenDocument {
  return {
    version: 1,
    updatedAt: nowIso || new Date().toISOString(),
    byStaffId: {},
  };
}

export async function loadRelaxGardenDocument(
  store: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<RelaxGardenDocument> {
  const tables = await store.loadRawTables();
  const row = tables.surveys.find(
    (s) => s.id === RELAX_GARDEN_MARKER_ID || s.staffId === RELAX_GARDEN_STAFF_ID,
  );
  if (!row) return createEmptyDocument();
  const payload = store.readSurveyMarkerPayload<RelaxGardenDocument>(row);
  if (!payload || typeof payload !== "object" || !payload.byStaffId) {
    return createEmptyDocument();
  }
  return {
    version: 1,
    updatedAt: payload.updatedAt || row.updatedAt || new Date().toISOString(),
    byStaffId: payload.byStaffId,
  };
}

export async function saveRelaxGardenDocument(
  doc: RelaxGardenDocument,
  store: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const nowIso = new Date().toISOString();
  await store.saveSurveyMarkerDocument<RelaxGardenDocument>({
    id: RELAX_GARDEN_MARKER_ID,
    weekKey: "global",
    staffId: RELAX_GARDEN_STAFF_ID,
    staffName: "Vườn Năng Lực Góc Giải Lao",
    primaryPositionId: "global",
    primaryPositionName: "Góc Giải Lao",
    generatedBy: "relax-garden-v1",
    payload: {
      ...doc,
      version: 1,
      updatedAt: nowIso,
    },
    updatedAt: nowIso,
  });
}

export async function getStaffGardenSnapshot(
  staffId: string,
  store: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<{
  personal: PersonalGardenState;
  collective: CollectiveGardenSummary;
}> {
  const doc = await loadRelaxGardenDocument(store);
  const personal = doc.byStaffId[staffId] || createEmptyPersonalGarden(staffId);
  const collective = buildCollectiveGardenSummary(doc.byStaffId, doc.updatedAt);
  return { personal, collective };
}

export async function recordStaffGardenActions(
  staffId: string,
  actions: GardenActionInput[],
  options?: {
    store?: SheetDocumentStore;
    now?: Date;
  },
): Promise<{
  personal: PersonalGardenState;
  collective: CollectiveGardenSummary;
  totalDropsAdded: number;
}> {
  const store = options?.store || getDefaultSheetDocumentStore();
  const now = options?.now || new Date();
  const safeActions = Array.isArray(actions) ? actions.slice(0, 20) : [];

  const doc = await loadRelaxGardenDocument(store);
  let current = doc.byStaffId[staffId] || createEmptyPersonalGarden(staffId, now.toISOString());
  let totalDropsAdded = 0;

  for (const action of safeActions) {
    const res = applyGardenAction(current, action, now);
    current = res.next;
    totalDropsAdded += res.dropsAdded;
  }

  if (safeActions.length > 0) {
    doc.byStaffId[staffId] = current;
    doc.updatedAt = now.toISOString();
    await saveRelaxGardenDocument(doc, store);
  }

  const collective = buildCollectiveGardenSummary(doc.byStaffId, doc.updatedAt);
  return {
    personal: current,
    collective,
    totalDropsAdded,
  };
}
