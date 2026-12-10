import { describe, expect, it } from "vitest";
import {
  MAX_SHEET_CELL_CHARS,
  SheetCellOverflowError,
  createMemorySheetTransport,
  withSheetsRetry,
} from "@/lib/sheet-transport";
import {
  createSheetDocumentStore,
  isMarkerSurveyRow,
  isRealCompetencySummaryRow,
} from "@/lib/sheet-document-store";
import {
  addAnonymousFeedback,
  appendExpertPanelActivityLog,
  loadCompetencySnapshot,
  saveCompetencyResponse,
  saveCompetencySummary,
  saveCompetencySurvey,
  saveProjectDirection,
  saveStaffOrientation,
  saveWeeklyHotspots,
} from "@/lib/competency-store";
import {
  listWebPushSubscriptions,
  pruneWebPushSubscriptions,
  removeWebPushSubscription,
  upsertWebPushSubscription,
} from "@/lib/push-subscription-store";
import {
  VTYT_MONTHLY_STAFF_ID,
  loadVtytMonthlyStore,
  saveVtytMonthlyRooms,
} from "@/lib/vtyt-store";
import type {
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  ExpertPanelActivityLogEntry,
} from "@/lib/types";
import type { VtytRoomMonthlyReport } from "@/lib/vtyt-assignments";

describe("SheetTransport — retry, 50KB cell guard & MemorySheetAdapter", () => {
  it("tự động retry khi gặp lỗi 429/503 và không retry lỗi 400", async () => {
    let attempts = 0;
    const result = await withSheetsRetry(
      "test-retry",
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error("Rate limit exceeded"), { status: 429 });
        }
        return "ok";
      },
      { sleep: async () => {}, initialDelayMs: 1 },
    );
    expect(result).toBe("ok");
    expect(attempts).toBe(3);

    let badAttempts = 0;
    await expect(
      withSheetsRetry(
        "test-no-retry-400",
        async () => {
          badAttempts += 1;
          throw Object.assign(new Error("Invalid argument"), { status: 400 });
        },
        { sleep: async () => {}, initialDelayMs: 1 },
      ),
    ).rejects.toThrow("Invalid argument");
    expect(badAttempts).toBe(1);
  });

  it("chặn ghi khi có ô vượt giới hạn 49.000 ký tự Google Sheets", async () => {
    const transport = createMemorySheetTransport();
    const oversized = "x".repeat(MAX_SHEET_CELL_CHARS + 1);
    await expect(
      transport.upsertRowById("competency_surveys", 13, "row-overflow", ["row-overflow", oversized]),
    ).rejects.toBeInstanceOf(SheetCellOverflowError);
  });
});

describe("SheetDocumentStore & CompetencySnapshot — 1 batchGet & đóng kín Marker-Row", () => {
  it("đọc toàn bộ dữ liệu thật và metadata trong ĐÚNG 1 lượt batchGet, 0% rò rỉ marker-row", async () => {
    const transport = createMemorySheetTransport();
    const docStore = createSheetDocumentStore({ transport, localFilePath: null });

    const realSurvey: CompetencySurvey = {
      id: "cs-2026-12-07-staff-01",
      weekKey: "2026-12-07",
      staffId: "staff-01",
      staffName: "Nguyễn Thị A",
      primaryPositionId: "pos-noi",
      primaryPositionName: "Phòng khám Nội",
      adjacentPositionIds: ["pos-ngoai"],
      accumulatedHours: { "pos-noi": 120 },
      focusDomains: ["P1", "C1"],
      questions: [],
      status: "ready",
      generatedBy: "fallback",
      createdAt: "2026-12-07T08:00:00.000Z",
      updatedAt: "2026-12-07T08:00:00.000Z",
    };

    const realResponse: CompetencyResponse = {
      id: "cr-1",
      surveyId: realSurvey.id,
      weekKey: "2026-12-07",
      staffId: "staff-01",
      questionIndex: 0,
      domainCode: "P1",
      positionScope: "primary",
      selectedOptionId: "opt-1",
      bennerLevel: 3,
      sourceRef: "SYT v2.0",
      answeredAt: "2026-12-07T09:00:00.000Z",
    };

    const realSummary: CompetencySummary = {
      id: "sum-2026-12-07-staff-01",
      weekKey: "2026-12-07",
      staffId: "staff-01",
      radar: { C1: 3, C2: 3, C3: 3, P1: 3, P2: 3, P3: 3 },
      prevRadar: null,
      weakDomains: [],
      aiNarrativeNurse: "Tốt",
      aiInsightManager: "Ổn định",
      completedAt: "2026-12-07T09:30:00.000Z",
    };

    const auditEntry: ExpertPanelActivityLogEntry = {
      id: "log-1",
      timestamp: "2026-12-07T10:00:00.000Z",
      timestampVn: "07/12/2026, 17:00:00",
      weekKey: "2026-12-07",
      stage: "question_audit",
      subjectCode: "HS-01",
      status: "approved",
      respondedExperts: 6,
      totalExperts: 6,
      phase1Responded: 6,
      phase2Responded: 6,
      modelsUsed: { qwen3: 3, gemma4: 3 },
      blindingVerified: true,
      cviScore: 0.92,
    };

    const vtytRoom: VtytRoomMonthlyReport = {
      roomCode: "PK_NOI_1",
      roomName: "Phòng khám Nội 1",
      monthKey: "2026-12",
      staffId: "staff-01",
      staffShortName: "A",
      staffFullName: "Nguyễn Thị A",
      staffEmail: "a@pnt.edu.vn",
      suspended: false,
      syncedAtIso: "2026-12-10T09:30:00.000Z",
      syncedAtVn: "10/12/2026, 16:30:00",
      summary: {
        totalItems: 2,
        itemsUsedInMonth: 1,
        totalUsageEntries: 3,
        expiredCount: 0,
        nearExpiryCount: 0,
        lowStockCount: 0,
      },
      items: [],
    };

    // Ghi dữ liệu thật + hàng loạt marker-row thuộc 3 domain khác nhau
    await saveCompetencySurvey(realSurvey, docStore);
    await saveCompetencyResponse(realResponse, docStore);
    await saveCompetencySummary(realSummary, docStore);
    await saveWeeklyHotspots("2026-12-07", ["Quá tải tiếp nhận đầu giờ"], docStore);
    await saveStaffOrientation(
      "staff-01",
      {
        adaptabilityTargets: [{ positionId: "pos-ngoai", positionName: "Phòng khám Ngoại" }],
        cskhFocus: true,
        bhytFocus: true,
      },
      docStore,
    );
    await saveProjectDirection(
      { endGoal: "Chuẩn hóa đội ngũ", phaseFocus: "Tăng cường CSKH" },
      docStore,
    );
    await addAnonymousFeedback("2026-12-07", "Câu hỏi rất thực tế", docStore);
    await appendExpertPanelActivityLog(auditEntry, docStore);
    await saveVtytMonthlyRooms("2026-12", [vtytRoom], docStore);
    await upsertWebPushSubscription(
      {
        endpoint: "https://fcm.googleapis.com/fcm/send/test-1",
        keys: { p256dh: "key-p256", auth: "key-auth" },
        staffId: "staff-01",
        staffName: "Nguyễn Thị A",
        email: "a@pnt.edu.vn",
      },
      docStore,
    );

    // Reset bộ đếm để kiểm chứng chính xác số lượt đọc của loadCompetencySnapshot
    transport.resetStats();
    const snapshot = await loadCompetencySnapshot(docStore);

    expect(transport.stats.batchGetCount).toBe(1);
    expect(snapshot.surveys).toHaveLength(1);
    expect(snapshot.surveys[0]?.id).toBe(realSurvey.id);
    expect(snapshot.surveys.every((s) => !isMarkerSurveyRow(s))).toBe(true);

    expect(snapshot.responses).toHaveLength(1);
    expect(snapshot.summaries).toHaveLength(1);
    expect(snapshot.summaries[0]?.id).toBe(realSummary.id);
    expect(snapshot.summaries.every((sm) => isRealCompetencySummaryRow(sm))).toBe(true);

    expect(snapshot.getWeeklyHotspots("2026-12-07")).toEqual(["Quá tải tiếp nhận đầu giờ"]);
    expect(snapshot.crossTrainingTargets["staff-01"]?.cskhFocus).toBe(true);
    expect(snapshot.projectDirection.endGoal).toBe("Chuẩn hóa đội ngũ");
    expect(snapshot.getAnonymousFeedbacks("2026-12-07")).toHaveLength(1);
    expect(snapshot.expertPanelAuditLogs).toHaveLength(1);
    expect(snapshot.expertPanelAuditLogs[0]?.id).toBe("log-1");
    expect(snapshot.webPushSubscriptions).toHaveLength(1);
  });
});

describe("VtytStore & PushSubscriptionStore — hoạt động độc lập qua SheetDocumentStore", () => {
  it("VtytStore lưu và đọc báo cáo theo tháng với đúng format vật lý Google Sheets", async () => {
    const transport = createMemorySheetTransport();
    const docStore = createSheetDocumentStore({ transport, localFilePath: null });

    const room: VtytRoomMonthlyReport = {
      roomCode: "PK_TMH",
      roomName: "Phòng khám TMH",
      monthKey: "2026-12",
      staffId: "staff-02",
      staffShortName: "B",
      staffFullName: "Trần Thị B",
      staffEmail: "b@pnt.edu.vn",
      suspended: false,
      syncedAtIso: "2026-12-10T04:30:00.000Z",
      syncedAtVn: "10/12/2026, 11:30:00",
      summary: {
        totalItems: 5,
        itemsUsedInMonth: 2,
        totalUsageEntries: 4,
        expiredCount: 0,
        nearExpiryCount: 1,
        lowStockCount: 1,
      },
      items: [],
    };

    const { savedCount } = await saveVtytMonthlyRooms("2026-12", [room], docStore);
    expect(savedCount).toBe(1);

    // Xác minh format vật lý cột A (id) & cột C (staffId) giữ nguyên 100% SHEET_HEADERS
    const rawRows = transport.getRows("competency_surveys");
    expect(rawRows).toHaveLength(1);
    expect(rawRows[0]?.[0]).toBe("vtyt-room-2026-12-PK_TMH");
    expect(rawRows[0]?.[2]).toBe(VTYT_MONTHLY_STAFF_ID);

    const loaded = await loadVtytMonthlyStore("2026-12", docStore);
    expect(loaded.availableMonths).toContain("2026-12");
    expect(loaded.reportsByRoomCode.get("PK_TMH")?.roomName).toBe("Phòng khám TMH");
    expect(loaded.latestSyncedAtVn).toBe("10/12/2026, 11:30:00");
  });

  it("PushSubscriptionStore hỗ trợ upsert, remove và prune mà không rò rỉ sang khảo sát", async () => {
    const transport = createMemorySheetTransport();
    const docStore = createSheetDocumentStore({ transport, localFilePath: null });

    await upsertWebPushSubscription(
      {
        endpoint: "https://push.example/sub-1",
        keys: { p256dh: "p1", auth: "a1" },
        staffId: "staff-1",
        staffName: "Điều dưỡng 1",
        email: "dd1@pnt.edu.vn",
      },
      docStore,
    );
    await upsertWebPushSubscription(
      {
        endpoint: "https://push.example/sub-2",
        keys: { p256dh: "p2", auth: "a2" },
        staffId: "staff-2",
        staffName: "Điều dưỡng 2",
        email: "dd2@pnt.edu.vn",
      },
      docStore,
    );

    expect(await listWebPushSubscriptions(docStore)).toHaveLength(2);
    expect(await removeWebPushSubscription("https://push.example/sub-1", docStore)).toBe(true);
    expect(await listWebPushSubscriptions(docStore)).toHaveLength(1);

    const pruned = await pruneWebPushSubscriptions(["https://push.example/sub-2"], docStore);
    expect(pruned).toBe(1);
    expect(await listWebPushSubscriptions(docStore)).toHaveLength(0);

    const snapshot = await loadCompetencySnapshot(docStore);
    expect(snapshot.surveys).toHaveLength(0);
  });
});
