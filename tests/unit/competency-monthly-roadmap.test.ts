import { describe, expect, it } from "vitest";
import {
  buildMonthlyStrategyRoadmap,
  listAvailableRoadmapMonths,
} from "@/lib/competency-monthly-roadmap";
import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

function makeSurvey(
  weekKey: string,
  staffId: string,
  staffName: string,
  primaryPositionName: string,
  status: CompetencySurvey["status"] = "completed",
): CompetencySurvey {
  return {
    id: `survey-${weekKey}-${staffId}`,
    weekKey,
    staffId,
    staffName,
    primaryPositionId: `pos-${staffId}`,
    primaryPositionName,
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: ["C1", "P1"],
    questions: [],
    status,
    generatedBy: "test",
    createdAt: `${weekKey}T00:00:00Z`,
    updatedAt: `${weekKey}T00:00:00Z`,
  };
}

function makeWeekResponses(
  weekKey: string,
  staffId: string,
  scores: Record<CompetencyDomainCode, BennerLevel>,
  crossScore?: BennerLevel,
): CompetencyResponse[] {
  const domains: CompetencyDomainCode[] = ["C1", "C2", "C3", "P1", "P2", "P3"];
  return domains.map((domainCode, idx) => {
    const isCross = domainCode === "P2" || domainCode === "P3";
    return {
      id: `resp-${weekKey}-${staffId}-${idx}`,
      surveyId: `survey-${weekKey}-${staffId}`,
      weekKey,
      staffId,
      questionIndex: idx,
      domainCode,
      positionScope: isCross ? "adjacent" : "primary",
      selectedOptionId: "opt-1",
      bennerLevel: isCross && crossScore ? crossScore : scores[domainCode],
      sourceRef: "test-ref",
      answeredAt: `${weekKey}T08:00:00Z`,
    };
  });
}

describe("competency-monthly-roadmap", () => {
  it("gom đủ 4 đợt trong tháng, phân đúng 3 nhóm chiến lược và sinh kế hoạch 4 đợt tháng sau", () => {
    const weeks = ["2026-03-30", "2026-04-06", "2026-04-13", "2026-04-20"];

    const surveys: CompetencySurvey[] = [];
    const responses: CompetencyResponse[] = [];
    const summaries: CompetencySummary[] = [];

    weeks.forEach((wk, wIdx) => {
      // 1. Nhân sự nòng cốt (EBP Mentor): điểm 4 đều, ổn định 4 đợt
      surveys.push(makeSurvey(wk, "st-mentor", "Nguyễn Thị An", "Phòng khám Nội"));
      responses.push(
        ...makeWeekResponses(wk, "st-mentor", {
          C1: 4,
          C2: 4,
          C3: 4,
          P1: wIdx >= 2 ? 5 : 4,
          P2: 4,
          P3: 4,
        }),
      );

      // 2. Nhân sự sẵn sàng mở rộng chéo: vững vị trí chính (3–4), thích ứng chéo tốt (3)
      surveys.push(makeSurvey(wk, "st-cross", "Trần Thị Bình", "Đo sinh hiệu"));
      responses.push(
        ...makeWeekResponses(
          wk,
          "st-cross",
          { C1: 3, C2: 3, C3: 3, P1: 4, P2: 3, P3: 3 },
          3,
        ),
      );

      // 3. Nhân sự cần bồi đắp nền tảng: còn miền yếu (< 3.0)
      surveys.push(makeSurvey(wk, "st-found", "Lê Văn Cường", "Tiếp nhận"));
      responses.push(
        ...makeWeekResponses(wk, "st-found", {
          C1: 2,
          C2: 2,
          C3: 2,
          P1: 2,
          P2: 2,
          P3: 2,
        }),
      );
    });

    const roadmap = buildMonthlyStrategyRoadmap({
      monthKey: "2026-04",
      surveys,
      responses,
      summaries,
    });

    expect(roadmap.monthKey).toBe("2026-04");
    expect(roadmap.monthLabelVn).toBe("Tháng 04/2026");
    expect(roadmap.nextMonthKey).toBe("2026-05");
    expect(roadmap.nextMonthLabelVn).toBe("Tháng 05/2026");
    expect(roadmap.completedCycles).toBe(4);
    expect(roadmap.cycles).toHaveLength(4);
    expect(roadmap.cycles.every((c) => c.status === "completed")).toBe(true);
    expect(roadmap.overallParticipationRate).toBe(100);
    expect(roadmap.domainCoverageRate).toBe(100);
    expect(roadmap.strongestDomains).toHaveLength(2);
    expect(roadmap.priorityDomains).toHaveLength(2);

    // Kiểm tra phân 3 nhóm chiến lược
    expect(roadmap.groups.ebp_mentor_ready.map((s) => s.staffId)).toEqual(["st-mentor"]);
    expect(roadmap.groups.cross_expansion_ready.map((s) => s.staffId)).toEqual(["st-cross"]);
    expect(roadmap.groups.foundation_support.map((s) => s.staffId)).toEqual(["st-found"]);

    // Kiểm tra đề xuất nâng tầng targetTier
    const mentor = roadmap.groups.ebp_mentor_ready[0];
    expect(mentor.recommendedNextTier).toBe(4);

    const cross = roadmap.groups.cross_expansion_ready[0];
    expect(cross.suggestedExpansionPositions).toContain("Phòng cấp cứu");
    expect(cross.suggestedExpansionPositions).toContain("Đo ECG");

    const found = roadmap.groups.foundation_support[0];
    expect(found.recommendedNextTier).toBeLessThanOrEqual(2);
    expect(found.weakDomains.length).toBeGreaterThan(0);

    // Kiểm tra kế hoạch 4 đợt tháng tiếp theo (Tháng 05/2026 theo Thứ 7 mở cổng: 02/05, 09/05, 16/05, 23/05)
    expect(roadmap.nextMonthPlan).toHaveLength(4);
    expect(roadmap.nextMonthPlan.map((p) => p.weekKey)).toEqual([
      "2026-04-27",
      "2026-05-04",
      "2026-05-11",
      "2026-05-18",
    ]);
  });

  it("xử lý đẹp khi tháng mới có 0–2 đợt và vẫn đủ 4 slot tiến độ + 4 đợt kế hoạch tháng sau", () => {
    const emptyRoadmap = buildMonthlyStrategyRoadmap({
      monthKey: "2026-06",
      surveys: [],
      responses: [],
      summaries: [],
    });

    expect(emptyRoadmap.completedCycles).toBe(0);
    expect(emptyRoadmap.cycles).toHaveLength(4);
    expect(emptyRoadmap.cycles.every((c) => c.status === "planned" && c.weekKey === null)).toBe(
      true,
    );
    expect(emptyRoadmap.nextMonthPlan).toHaveLength(4);

    // Tháng đang dở có 2 đợt (Đợt 1 hoàn tất, Đợt 2 đang triển khai)
    const partialRoadmap = buildMonthlyStrategyRoadmap({
      monthKey: "2026-07",
      surveys: [
        makeSurvey("2026-07-06", "st-1", "Phạm Thị Dung", "Phòng khám Nhi", "completed"),
        makeSurvey("2026-07-13", "st-1", "Phạm Thị Dung", "Phòng khám Nhi", "in_progress"),
      ],
      responses: makeWeekResponses("2026-07-06", "st-1", {
        C1: 3,
        C2: 3,
        C3: 3,
        P1: 4,
        P2: 3,
        P3: 3,
      }),
      summaries: [],
    });

    expect(partialRoadmap.completedCycles).toBe(1);
    expect(partialRoadmap.cycles[0].status).toBe("completed");
    expect(partialRoadmap.cycles[1].status).toBe("in_progress");
    expect(partialRoadmap.cycles[2].status).toBe("planned");
    expect(partialRoadmap.cycles[3].status).toBe("planned");
  });

  it("liệt kê danh sách tháng khả dụng giảm dần và luôn gồm tháng hiện tại", () => {
    const months = listAvailableRoadmapMonths({
      surveys: [
        makeSurvey("2026-02-02", "st-1", "A", "Tiếp nhận"),
        makeSurvey("2026-04-06", "st-1", "A", "Tiếp nhận"),
      ],
      responses: [],
      summaries: [],
      now: new Date("2026-05-10T03:00:00Z"),
    });

    expect(months).toEqual(["2026-05", "2026-04", "2026-02"]);
  });
});
