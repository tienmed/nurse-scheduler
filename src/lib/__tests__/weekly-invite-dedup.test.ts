import { describe, expect, it } from "vitest";
import {
  INVITE_LOG_STAFF_ID,
  getWeeklyInviteLogs,
  hasAlreadySentWeeklyInvite,
  loadCompetencySnapshot,
  recordWeeklyInviteSent,
  type WeeklyInviteSentRecord,
} from "@/lib/competency-store";
import { createSheetDocumentStore } from "@/lib/sheet-document-store";
import { createMemorySheetTransport } from "@/lib/sheet-transport";

function createInMemoryDocStore() {
  return createSheetDocumentStore({
    transport: createMemorySheetTransport(),
    localFilePath: null,
  });
}

describe("Weekly invite email deduplication (<= 1 lần/người/tuần)", () => {
  it("chặn gửi trùng theo cả staffId lẫn email (không phân biệt hoa/thường) trong cùng tuần", () => {
    const records: Record<string, WeeklyInviteSentRecord> = {
      "staff-01": {
        staffId: "staff-01",
        email: "dieuduong.a@pnt.edu.vn",
        name: "Nguyễn Thị A",
        sentAt: "2026-12-12T00:05:00.000Z",
        source: "manual_single",
      },
    };

    // Trùng theo staffId
    expect(
      hasAlreadySentWeeklyInvite(records, {
        staffId: "staff-01",
        email: "khac@pnt.edu.vn",
      }),
    ).toEqual(records["staff-01"]);

    // Trùng theo email (khác hoa/thường & khoảng trắng)
    expect(
      hasAlreadySentWeeklyInvite(records, {
        staffId: "staff-khac",
        email: "  DIEUDUONG.A@PNT.EDU.VN ",
      }),
    ).toEqual(records["staff-01"]);

    // Người khác chưa gửi
    expect(
      hasAlreadySentWeeklyInvite(records, {
        staffId: "staff-02",
        email: "dieuduong.b@pnt.edu.vn",
      }),
    ).toBeNull();
  });

  it("lưu & gộp nhật ký gửi theo tuần, tách sạch khỏi surveys thật và giữ mốc gửi đầu tiên", async () => {
    const docStore = createInMemoryDocStore();

    // Lần 1: Gửi thủ công cho ĐD A trong tuần 2026-12-07
    await recordWeeklyInviteSent(
      "2026-12-07",
      [
        {
          staffId: "staff-a",
          email: "A@PNT.EDU.VN",
          name: "ĐD A",
          sentAt: "2026-12-12T00:10:00.000Z",
          source: "manual_single",
        },
      ],
      docStore,
    );

    // Lần 2: Gửi hàng loạt cho ĐD B (kèm thử ghi đè ĐD A) -> phải giữ nguyên ĐD A và thêm ĐD B
    await recordWeeklyInviteSent(
      "2026-12-07",
      [
        {
          staffId: "staff-a",
          email: "a@pnt.edu.vn",
          name: "ĐD A",
          sentAt: "2026-12-12T01:00:00.000Z",
          source: "cron_saturday",
        },
        {
          staffId: "staff-b",
          email: "b@pnt.edu.vn",
          name: "ĐD B",
          sentAt: "2026-12-12T01:00:00.000Z",
          source: "cron_saturday",
        },
      ],
      docStore,
    );

    const snapshot = await loadCompetencySnapshot(docStore);

    // Marker-row __invite_log__ tuyệt đối không được lọt vào danh sách surveys thật
    expect(snapshot.surveys.some((s) => s.staffId === INVITE_LOG_STAFF_ID)).toBe(false);
    expect(snapshot.surveys).toHaveLength(0);

    const week1Logs = snapshot.getWeeklyInviteLogs("2026-12-07");
    expect(Object.keys(week1Logs).sort()).toEqual(["staff-a", "staff-b"]);
    expect(week1Logs["staff-a"].source).toBe("manual_single");
    expect(week1Logs["staff-a"].sentAt).toBe("2026-12-12T00:10:00.000Z");
    expect(week1Logs["staff-a"].email).toBe("a@pnt.edu.vn");
    expect(week1Logs["staff-b"].source).toBe("cron_saturday");

    // Sang tuần mới (2026-12-14): chưa có bản ghi -> được phép gửi lại bình thường
    const week2Logs = await getWeeklyInviteLogs("2026-12-14", docStore);
    expect(hasAlreadySentWeeklyInvite(week2Logs, { staffId: "staff-a", email: "a@pnt.edu.vn" })).toBeNull();
  });
});
