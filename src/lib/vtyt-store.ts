/**
 * [QWEN3] VtytStore — Kho lưu trữ dữ liệu theo dõi VTYT theo tháng & từng phòng chuyên khoa.
 *
 * Dùng trực tiếp seam của SheetDocumentStore (không còn import competency-store.ts,
 * không còn ép kiểu sang CompetencyQuestion[]).
 * Bảo toàn 100% format vật lý trên Google Sheets (`staffId = "__vtyt_monthly__"`,
 * `id = "vtyt-room-${monthKey}-${roomCode}"`, giữ nguyên SHEET_HEADERS).
 */

import {
  getDefaultSheetDocumentStore,
  type SheetDocumentStore,
} from "@/lib/sheet-document-store";
import type { CompetencySurvey } from "@/lib/types";
import {
  VTYT_ROOM_ASSIGNMENTS,
  buildEmptyRoomReport,
  type VtytRoomMonthlyReport,
} from "@/lib/vtyt-assignments";

export const VTYT_MONTHLY_STAFF_ID = "__vtyt_monthly__";
export const VTYT_ROOM_MARKER_PREFIX = "vtyt-room-";

export function buildVtytRoomMarkerId(monthKey: string, roomCode: string): string {
  return `${VTYT_ROOM_MARKER_PREFIX}${monthKey}-${roomCode}`;
}

function parseRoomReportFromSurvey(
  survey: CompetencySurvey,
  docStore: SheetDocumentStore,
): VtytRoomMonthlyReport | null {
  if (
    survey.staffId !== VTYT_MONTHLY_STAFF_ID &&
    !survey.id.startsWith(VTYT_ROOM_MARKER_PREFIX)
  ) {
    return null;
  }
  const payload = docStore.readSurveyMarkerPayload<Partial<VtytRoomMonthlyReport>>(survey);
  if (!payload || typeof payload.roomCode !== "string" || typeof payload.monthKey !== "string") {
    return null;
  }
  return {
    roomCode: payload.roomCode,
    roomName: payload.roomName || survey.primaryPositionName || payload.roomCode,
    monthKey: payload.monthKey,
    staffId: payload.staffId || "",
    staffShortName: payload.staffShortName || "",
    staffFullName: payload.staffFullName || "",
    staffEmail: payload.staffEmail || "",
    suspended: Boolean(payload.suspended),
    note: payload.note,
    syncedAtIso: payload.syncedAtIso || survey.updatedAt || "",
    syncedAtVn: payload.syncedAtVn || "",
    summary: payload.summary || {
      totalItems: Array.isArray(payload.items) ? payload.items.length : 0,
      itemsUsedInMonth: 0,
      totalUsageEntries: 0,
      expiredCount: 0,
      nearExpiryCount: 0,
      lowStockCount: 0,
    },
    items: Array.isArray(payload.items) ? payload.items : [],
  };
}

export async function loadVtytMonthlyStore(
  monthKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<{
  availableMonths: string[];
  reportsByRoomCode: Map<string, VtytRoomMonthlyReport>;
  latestSyncedAtVn: string;
}> {
  const raw = await docStore.loadRawTables();
  const monthsSet = new Set<string>();
  const reportsByRoomCode = new Map<string, VtytRoomMonthlyReport>();
  let latestSyncedAtIso = "";
  let latestSyncedAtVn = "";

  for (const survey of raw.surveys) {
    const parsed = parseRoomReportFromSurvey(survey, docStore);
    if (!parsed) continue;
    monthsSet.add(parsed.monthKey);
    if (parsed.monthKey === monthKey) {
      reportsByRoomCode.set(parsed.roomCode, parsed);
      if (parsed.syncedAtIso && parsed.syncedAtIso > latestSyncedAtIso) {
        latestSyncedAtIso = parsed.syncedAtIso;
        latestSyncedAtVn = parsed.syncedAtVn;
      }
    }
  }

  monthsSet.add(monthKey);
  const availableMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  return {
    availableMonths,
    reportsByRoomCode,
    latestSyncedAtVn,
  };
}

export async function saveVtytMonthlyRooms(
  monthKey: string,
  rooms: VtytRoomMonthlyReport[],
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<{ savedCount: number }> {
  const nowIso = new Date().toISOString();
  let savedCount = 0;

  for (const room of rooms) {
    const markerId = buildVtytRoomMarkerId(monthKey, room.roomCode);
    await docStore.saveSurveyMarkerDocument({
      id: markerId,
      weekKey: monthKey,
      staffId: VTYT_MONTHLY_STAFF_ID,
      staffName: `VTYT ${room.roomName} (${room.staffShortName})`,
      primaryPositionId: room.roomCode,
      primaryPositionName: room.roomName,
      generatedBy: "vtyt-his-sync",
      payload: room,
      createdAt: room.syncedAtIso || nowIso,
      updatedAt: nowIso,
    });
    savedCount += 1;
  }

  return { savedCount };
}

/**
 * Hợp nhất dữ liệu HIS đã đồng bộ với danh sách 23 phòng chuẩn Phương án 2
 * (đảm bảo mọi phòng được giao luôn xuất hiện, kể cả phòng chưa phát sinh lượt nhập trong tháng).
 */
export function mergeAssignedRoomsWithSyncedData(
  monthKey: string,
  reportsByRoomCode: Map<string, VtytRoomMonthlyReport>,
  filter?: { staffId?: string; staffEmail?: string },
): VtytRoomMonthlyReport[] {
  const normId = (filter?.staffId || "").trim().toLowerCase();
  const normEmail = (filter?.staffEmail || "").trim().toLowerCase();

  const targetAssignments = VTYT_ROOM_ASSIGNMENTS.filter((a) => {
    if (a.noVtyt) {
      // Chỉ hiện nếu thực tế đã phát sinh dữ liệu HIS mới
      const syncedCheck = reportsByRoomCode.get(a.roomCode);
      if (!syncedCheck || syncedCheck.summary.totalItems === 0) return false;
    }
    if (!normId && !normEmail) return true;
    if (normId && a.staffId.toLowerCase() === normId) return true;
    if (normEmail && a.staffEmail.toLowerCase() === normEmail) return true;
    return false;
  });

  return targetAssignments.map((assignment) => {
    const synced = reportsByRoomCode.get(assignment.roomCode);
    if (!synced) {
      return buildEmptyRoomReport(assignment, monthKey);
    }
    return {
      ...synced,
      // Luôn giữ đúng phân công Phương án 2 mới nhất
      roomName: assignment.roomName,
      staffId: assignment.staffId,
      staffShortName: assignment.staffShortName,
      staffFullName: assignment.staffFullName,
      staffEmail: assignment.staffEmail,
      suspended: assignment.suspended,
      noVtyt: assignment.noVtyt,
      note: assignment.note || synced.note,
    };
  });
}
