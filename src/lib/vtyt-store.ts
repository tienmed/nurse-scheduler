/**
 * [QWEN3] Kho lưu trữ dữ liệu theo dõi VTYT theo tháng & từng phòng chuyên khoa.
 * Lưu dưới dạng marker rows (`staffId = "__vtyt_monthly__"`, `id = "vtyt-room-${monthKey}-${roomCode}"`)
 * trên tab `competency_surveys` — GIỮ NGUYÊN 100% SHEET_HEADERS, mỗi phòng 1 dòng (< 10KB/ô),
 * hoàn toàn không xung đột với dữ liệu khảo sát năng lực (`staffId.startsWith("__")` tự động bị bỏ qua).
 */

import { loadCompetencyStore, saveCompetencySurvey } from "@/lib/competency-store";
import type { CompetencyQuestion, CompetencySurvey } from "@/lib/types";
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

function parseRoomReportFromSurvey(survey: CompetencySurvey): VtytRoomMonthlyReport | null {
  if (
    survey.staffId !== VTYT_MONTHLY_STAFF_ID &&
    !survey.id.startsWith(VTYT_ROOM_MARKER_PREFIX)
  ) {
    return null;
  }
  const raw = survey.questions as unknown;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const payload = raw[0] as Partial<VtytRoomMonthlyReport> | null;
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

export async function loadVtytMonthlyStore(monthKey: string): Promise<{
  availableMonths: string[];
  reportsByRoomCode: Map<string, VtytRoomMonthlyReport>;
  latestSyncedAtVn: string;
}> {
  const store = await loadCompetencyStore();
  const monthsSet = new Set<string>();
  const reportsByRoomCode = new Map<string, VtytRoomMonthlyReport>();
  let latestSyncedAtIso = "";
  let latestSyncedAtVn = "";

  for (const survey of store.surveys) {
    const parsed = parseRoomReportFromSurvey(survey);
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
): Promise<{ savedCount: number }> {
  const nowIso = new Date().toISOString();
  let savedCount = 0;

  for (const room of rooms) {
    const markerId = buildVtytRoomMarkerId(monthKey, room.roomCode);
    const marker: CompetencySurvey = {
      id: markerId,
      weekKey: monthKey,
      staffId: VTYT_MONTHLY_STAFF_ID,
      staffName: `VTYT ${room.roomName} (${room.staffShortName})`,
      primaryPositionId: room.roomCode,
      primaryPositionName: room.roomName,
      adjacentPositionIds: [],
      accumulatedHours: {},
      focusDomains: [],
      questions: [room] as unknown as CompetencyQuestion[],
      status: "ready",
      generatedBy: "vtyt-his-sync",
      createdAt: room.syncedAtIso || nowIso,
      updatedAt: nowIso,
    };
    await saveCompetencySurvey(marker);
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
