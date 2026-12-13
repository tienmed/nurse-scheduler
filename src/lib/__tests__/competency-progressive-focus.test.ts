import { describe, expect, it } from "vitest";
import {
  computeDynamicPositionQuestionPlan,
  resolveProgressiveFocusStage,
  type PositionFitStatus,
} from "@/lib/competency-orientation";
import { applyOrientationToStaffProfile } from "@/lib/competency-survey-assembler";
import type { StaffCompetencyProfile } from "@/lib/competency-survey-assembler";
import type { Position } from "@/lib/types";

const TARGETS = [
  { positionId: "pos-eye", positionName: "Phòng khám Mắt" },
  { positionId: "pos-ent", positionName: "Phòng khám TMH" },
  { positionId: "pos-vital", positionName: "Đo sinh hiệu" },
  { positionId: "pos-rec", positionName: "Tiếp nhận" },
];

function makeFitStatus(
  positionId: string,
  positionName: string,
  color: PositionFitStatus["color"],
  surveyRounds: number,
  avgScore: number,
): PositionFitStatus {
  return {
    positionId,
    positionName,
    color,
    avgScore,
    sampleCount: surveyRounds * 5,
    surveyRounds,
    trendDelta: color === "green" ? 0.4 : -0.1,
    isLongTermTarget: false,
    isAdaptabilityTarget: true,
    isAutoSuggested: false,
    retainedDespiteRed: color === "red",
    suggestUnselect: color === "red",
    reason: "",
  };
}

describe("Progressive multi-position focus (không chốt vị trí chính)", () => {
  it("Tuần 1-2: phân bổ cân bằng để thăm dò đa vị trí", () => {
    const plan = computeDynamicPositionQuestionPlan({
      selectedTargets: TARGETS,
      sustainabilityIds: new Set(),
      autoSuggestedIds: new Set(),
      fitStatuses: [],
      completedSurveyWeeks: 1,
      totalQuestions: 24,
    });

    const total = plan.reduce((s, p) => s + p.questionCount, 0);
    expect(total).toBe(24);
    for (const item of plan) {
      expect(item.questionCount).toBe(6);
    }
    const stage = resolveProgressiveFocusStage({
      completedSurveyWeeks: 1,
      fitStatuses: [],
      focusPositionNames: [],
    });
    expect(stage.stage).toBe("exploration");
  });

  it("Tuần 3-4: dồn ~65-70% câu hỏi vào các vị trí phù hợp (Xanh / gợi ý)", () => {
    const fitStatuses = [
      makeFitStatus("pos-eye", "Phòng khám Mắt", "green", 3, 3.8),
      makeFitStatus("pos-ent", "Phòng khám TMH", "green", 3, 3.6),
      makeFitStatus("pos-vital", "Đo sinh hiệu", "orange", 3, 3.0),
      makeFitStatus("pos-rec", "Tiếp nhận", "red", 3, 2.5),
    ];

    const plan = computeDynamicPositionQuestionPlan({
      selectedTargets: TARGETS,
      sustainabilityIds: new Set(),
      autoSuggestedIds: new Set(),
      fitStatuses,
      completedSurveyWeeks: 3,
      totalQuestions: 24,
    });

    const total = plan.reduce((s, p) => s + p.questionCount, 0);
    expect(total).toBe(24);

    const focusTotal = plan
      .filter((p) => p.isFocusSuitable)
      .reduce((s, p) => s + p.questionCount, 0);
    expect(focusTotal).toBeGreaterThanOrEqual(16);
    expect(focusTotal).toBeLessThanOrEqual(18);
  });

  it("Tuần 5+: dồn sâu ~75-85% câu hỏi vào vị trí phù hợp, vị trí Cam/Đỏ chỉ còn tối đa 2 câu", () => {
    const fitStatuses = [
      makeFitStatus("pos-eye", "Phòng khám Mắt", "green", 5, 4.1),
      makeFitStatus("pos-ent", "Phòng khám TMH", "orange", 5, 3.0),
      makeFitStatus("pos-vital", "Đo sinh hiệu", "orange", 5, 2.9),
      makeFitStatus("pos-rec", "Tiếp nhận", "red", 5, 2.4),
    ];

    const plan = computeDynamicPositionQuestionPlan({
      selectedTargets: TARGETS,
      sustainabilityIds: new Set(["pos-eye"]),
      autoSuggestedIds: new Set(),
      fitStatuses,
      recommendedPositionIds: new Set(["pos-eye"]),
      completedSurveyWeeks: 5,
      totalQuestions: 24,
    });

    const total = plan.reduce((s, p) => s + p.questionCount, 0);
    expect(total).toBe(24);

    const eyePlan = plan.find((p) => p.positionId === "pos-eye");
    expect(eyePlan?.questionCount).toBeGreaterThanOrEqual(18);
    expect(eyePlan?.focusDepth).toBe("deep_sustainability");

    for (const other of plan.filter((p) => p.positionId !== "pos-eye")) {
      expect(other.questionCount).toBeLessThanOrEqual(2);
    }
  });

  it("Khi chưa chọn vị trí nào: tự động dùng tập đa vị trí thực tế 4 tuần gần đây thay vì chốt cứng 1 vị trí chính", () => {
    const positions: Position[] = [
      { id: "pos-eye", name: "Phòng khám Mắt", area: "Lầu 2", quota: 1 },
      { id: "pos-ent", name: "Phòng khám TMH", area: "Lầu 2", quota: 1 },
      { id: "pos-vital", name: "Đo sinh hiệu", area: "Tầng trệt", quota: 1 },
    ];
    const profile = {
      staffId: "staff-1",
      staffName: "Nguyễn Thị Kim Chuyền",
      primaryPositionId: "pos-eye",
      primaryPositionName: "Phòng khám Mắt",
      primaryGroup: "phong_kham",
      primaryHours: 204,
      totalHours: 204,
      accumulatedHours: { "pos-eye": 120, "pos-ent": 56, "pos-vital": 28 },
      recentPositionIds: ["pos-eye", "pos-ent", "pos-vital"],
      recentPositionNames: ["Phòng khám Mắt", "Phòng khám TMH", "Đo sinh hiệu"],
      adjacentPositionNames: ["Phòng khám TMH"],
      supportPositionNames: ["Kiểm soát nhiễm khuẩn"],
      anchorBennerLevel: 3,
      bhytFocus: true,
    } as unknown as StaffCompetencyProfile;

    applyOrientationToStaffProfile(profile, undefined, positions, [], 24, {
      completedSurveyWeeks: 1,
    });

    expect(profile.selectedPositionsStrict).toBe(true);
    expect(profile.dynamicPositionPlan?.length).toBe(3);
    expect(profile.dynamicPositionPlan?.map((p) => p.positionId)).toEqual([
      "pos-eye",
      "pos-ent",
      "pos-vital",
    ]);
    const total = (profile.dynamicPositionPlan || []).reduce((s, p) => s + p.questionCount, 0);
    expect(total).toBe(24);
  });
});
