import { describe, expect, it } from "vitest";
import {
  buildMonthlyStrategyRoadmap,
  getSurveyMonthKeyForWeek,
  listAvailableRoadmapMonths,
} from "@/lib/competency-monthly-roadmap";
import type { CompetencyResponse, CompetencySummary, CompetencySurvey } from "@/lib/types";

function makeSurvey(weekKey: string, staffId: string, status: CompetencySurvey["status"]): CompetencySurvey {
  return {
    id: `survey-${weekKey}-${staffId}`,
    weekKey,
    staffId,
    staffName: `Điều dưỡng ${staffId}`,
    primaryPositionId: "pos-tn",
    primaryPositionName: "Tiếp nhận",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    status,
    questions: [],
    generatedBy: "test",
    createdAt: `${weekKey}T00:00:00.000Z`,
    updatedAt: `${weekKey}T00:00:00.000Z`,
  };
}

function makeSummary(weekKey: string, staffId: string, score: number): CompetencySummary {
  return {
    id: `sum-${weekKey}-${staffId}`,
    weekKey,
    staffId,
    staffName: `Điều dưỡng ${staffId}`,
    radar: { C1: score, C2: score, C3: score, P1: score, P2: score, P3: score },
    prevRadar: null,
    weakDomains: [],
    aiNarrativeNurse: "",
    aiInsightManager: "",
    completedAt: `${weekKey}T12:00:00.000Z`,
  };
}

describe("competency-monthly-roadmap — gom đợt theo Thứ Bảy mở cổng khảo sát", () => {
  it("gán tuần giao tháng (2026-11-30 → T7 05/12/2026) vào tháng 2026-12 và loại ngày không hợp lệ", () => {
    expect(getSurveyMonthKeyForWeek("2026-11-30")).toBe("2026-12");
    expect(getSurveyMonthKeyForWeek("2026-12-07")).toBe("2026-12");
    expect(getSurveyMonthKeyForWeek("2026-12-14")).toBe("2026-12");
    expect(getSurveyMonthKeyForWeek("2026-12-21")).toBe("2026-12");
    expect(getSurveyMonthKeyForWeek("2026-12-28")).toBe("2027-01");
    expect(getSurveyMonthKeyForWeek("2026-12-99")).toBeNull();
    expect(getSurveyMonthKeyForWeek("global")).toBeNull();
  });

  it("gom đủ 3 đợt (30/11, 07/12, 14/12) vào Tháng 12/2026 và không tạo tháng ảo 2026-11", () => {
    const surveys: CompetencySurvey[] = [
      makeSurvey("2026-11-30", "s1", "completed"),
      makeSurvey("2026-12-07", "s1", "completed"),
      makeSurvey("2026-12-14", "s1", "ready"),
    ];
    const responses: CompetencyResponse[] = [];
    const summaries: CompetencySummary[] = [
      makeSummary("2026-11-30", "s1", 3.4),
      makeSummary("2026-12-07", "s1", 3.7),
    ];

    const months = listAvailableRoadmapMonths({
      surveys,
      responses,
      summaries,
      now: new Date("2026-12-19T01:00:00Z"),
    });
    expect(months).toEqual(["2026-12"]);

    const roadmap = buildMonthlyStrategyRoadmap({
      monthKey: "2026-12",
      surveys,
      responses,
      summaries,
      now: new Date("2026-12-19T01:00:00Z"),
    });

    expect(roadmap.completedCycles).toBe(2);
    expect(roadmap.cycles.map((c) => c.weekKey)).toEqual([
      "2026-11-30",
      "2026-12-07",
      "2026-12-14",
      null,
    ]);
    expect(roadmap.cycles.map((c) => c.status)).toEqual([
      "completed",
      "completed",
      "in_progress",
      "planned",
    ]);
    // Kế hoạch tháng kế tiếp (2027-01) có 4 Thứ Hai đều mở cổng T7 trong tháng 01/2027
    expect(roadmap.nextMonthPlan.map((p) => getSurveyMonthKeyForWeek(p.weekKey))).toEqual([
      "2027-01",
      "2027-01",
      "2027-01",
      "2027-01",
    ]);
  });
});
