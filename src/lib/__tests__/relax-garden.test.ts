import { describe, expect, it } from "vitest";
import {
  applyGardenAction,
  buildCollectiveGardenSummary,
  computeBranchGrowthStage,
  createEmptyPersonalGarden,
  getMatchPoolForStaff,
  getSwipeDeckForStaff,
  searchQuickLookupCatalog,
} from "@/lib/relax-garden";
import {
  buildQuickLookupCatalog,
  pickDailyLookupSuggestion,
} from "@/lib/relax-garden-catalog";
import { isMarkerSurveyRow } from "@/lib/sheet-document-store";
import { RELAX_GARDEN_MARKER_ID, RELAX_GARDEN_STAFF_ID } from "@/lib/relax-garden-store";

describe("Vườn Năng Lực — Góc Giải Lao (/phat-trien)", () => {
  it("tự lọc sạch thẻ HIS/BHYT nội bộ đối với điều dưỡng Ngoài PK", () => {
    const emptyDrops = createEmptyPersonalGarden("ext-1").dropsByDomain;
    const extSwipe = getSwipeDeckForStaff(true, emptyDrops);
    const intSwipe = getSwipeDeckForStaff(false, emptyDrops);
    expect(extSwipe.length).toBeGreaterThan(10);
    expect(intSwipe.length).toBeGreaterThan(extSwipe.length);
    expect(extSwipe.every((c) => !c.internalOnly)).toBe(true);

    const extMatch = getMatchPoolForStaff(true);
    expect(extMatch.every((p) => !p.internalOnly && p.left !== "HIS")).toBe(true);

    const extLookup = buildQuickLookupCatalog(true);
    expect(extLookup.every((i) => !i.internalOnly && i.href === undefined)).toBe(true);
  });

  it("tưới giọt nước đúng nhánh và giới hạn nhiệm vụ tra cứu 1 lần/ngày theo giờ VN", () => {
    const now = new Date("2026-12-19T02:00:00Z"); // 09:00 giờ VN 2026-12-19
    let state = createEmptyPersonalGarden("nurse-1", now.toISOString());

    const swipeRes = applyGardenAction(state, { kind: "swipe", domainCode: "C1" }, now);
    expect(swipeRes.dropsAdded).toBe(1);
    expect(swipeRes.next.dropsByDomain.C1).toBe(1);
    state = swipeRes.next;

    const matchRes = applyGardenAction(state, { kind: "match", domainCodes: ["P1", "P3"] }, now);
    expect(matchRes.dropsAdded).toBe(2);
    expect(matchRes.next.dropsByDomain.P1).toBe(1);
    expect(matchRes.next.dropsByDomain.P3).toBe(1);
    state = matchRes.next;

    const firstLookup = applyGardenAction(
      state,
      { kind: "daily_lookup", domainCode: "C2", vnDateIso: "2026-12-19" },
      now,
    );
    expect(firstLookup.dropsAdded).toBe(2);
    expect(firstLookup.alreadyClaimedToday).toBe(false);
    state = firstLookup.next;

    // Mở lại trong cùng ngày VN -> không cộng thêm giọt nhưng vẫn tăng lookupCount
    const secondLookup = applyGardenAction(
      state,
      { kind: "daily_lookup", domainCode: "C2", vnDateIso: "2026-12-19" },
      now,
    );
    expect(secondLookup.dropsAdded).toBe(0);
    expect(secondLookup.alreadyClaimedToday).toBe(true);
    expect(secondLookup.next.totalDrops).toBe(5);
    expect(secondLookup.next.lookupCount).toBe(2);
  });

  it("tổng hợp Vườn Chung Tập Thể ẩn danh 100% và tính đúng giai đoạn sinh trưởng", () => {
    const a = createEmptyPersonalGarden("staff-a");
    a.dropsByDomain.C1 = 15;
    a.totalDrops = 15;

    const b = createEmptyPersonalGarden("staff-b");
    b.dropsByDomain.P3 = 20;
    b.totalDrops = 20;

    expect(computeBranchGrowthStage(0).level).toBe(0);
    expect(computeBranchGrowthStage(15).level).toBe(4);

    const collective = buildCollectiveGardenSummary({ "staff-a": a, "staff-b": b });
    expect(collective.totalDrops).toBe(35);
    expect(collective.activeGardeners).toBe(2);
    expect(collective.stage.key).toBe("sprout");
    expect(JSON.stringify(collective)).not.toContain("staff-a");
    expect(JSON.stringify(collective)).not.toContain("staff-b");
  });

  it("tìm kiếm tra cứu nhanh không dấu và chọn gợi ý ngày cố định", () => {
    const catalog = buildQuickLookupCatalog(false);
    const hits = searchQuickLookupCatalog(catalog, "phan ve", 5);
    expect(hits.length).toBeGreaterThan(0);

    const dailyA = pickDailyLookupSuggestion("2026-12-19", false);
    const dailyB = pickDailyLookupSuggestion("2026-12-19", false);
    expect(dailyA.id).toBe(dailyB.id);
  });

  it("đánh dấu Marker-Row của Vườn Năng Lực tách biệt hoàn toàn khỏi khảo sát thật", () => {
    expect(
      isMarkerSurveyRow({
        id: RELAX_GARDEN_MARKER_ID,
        staffId: RELAX_GARDEN_STAFF_ID,
      }),
    ).toBe(true);
  });
});
