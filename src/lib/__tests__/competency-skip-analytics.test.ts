import { describe, expect, it } from "vitest";
import {
  aggregateFlaggedSkippedQuestions,
  buildSkipSummaryForExpertPrompt,
  classifySurveySkips,
  normalizeScenarioKey,
} from "@/lib/competency-skip-analytics";
import { computeAdaptivePlan } from "@/lib/competency-framework";
import { getStaffPreviousScenarios } from "@/lib/competency-store";
import { buildWeeklyEvaluationReportsData } from "@/lib/competency-weekly-report";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

const DOMAINS: CompetencyDomainCode[] = ["C1", "C2", "C3", "P1", "P2", "P3"];

function makeQuestion(index: number, domainCode: CompetencyDomainCode, scenario?: string): CompetencyQuestion {
  return {
    id: `q-${index}`,
    index,
    domainCode,
    positionScope: "primary",
    positionName: "Tiếp nhận",
    scenario: scenario || `Tình huống thực tế số ${index} tại quầy Tiếp nhận (${domainCode})`,
    prompt: "Bạn ưu tiên xử lý thế nào?",
    sourceRef: "SYT v2.0",
    options: [
      { id: "opt1", text: "Phương án 1", bennerLevel: 1 },
      { id: "opt2", text: "Phương án 2", bennerLevel: 2 },
      { id: "opt3", text: "Phương án 3", bennerLevel: 3 },
      { id: "opt4", text: "Phương án 4", bennerLevel: 4 },
      { id: "opt5", text: "Phương án 5", bennerLevel: 5 },
    ],
  };
}

function makeSurvey(
  id: string,
  staffId: string,
  weekKey: string,
  count = 10,
  customScenarios?: Record<number, string>,
): CompetencySurvey {
  const questions: CompetencyQuestion[] = [];
  for (let i = 1; i <= count; i++) {
    const dom = DOMAINS[(i - 1) % DOMAINS.length];
    questions.push(makeQuestion(i, dom, customScenarios?.[i]));
  }
  return {
    id,
    weekKey,
    staffId,
    staffName: `Điều dưỡng ${staffId}`,
    primaryPositionId: "pos-tn",
    primaryPositionName: "Tiếp nhận",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: ["P1", "C1"],
    questions,
    status: "in_progress",
    generatedBy: "fallback",
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
  };
}

function makeResponse(
  survey: CompetencySurvey,
  questionIndex: number,
  bennerLevel: 1 | 2 | 3 | 4 | 5 = 4,
): CompetencyResponse {
  const q = survey.questions.find((item) => item.index === questionIndex)!;
  return {
    id: `cr-${survey.id}-q${questionIndex}`,
    surveyId: survey.id,
    weekKey: survey.weekKey,
    staffId: survey.staffId,
    questionIndex,
    domainCode: q.domainCode,
    positionScope: q.positionScope,
    selectedOptionId: `opt${bennerLevel}`,
    bennerLevel,
    sourceRef: q.sourceRef,
    answeredAt: "2026-12-12T10:00:00.000Z",
  };
}

describe("competency-skip-analytics", () => {
  it("phân loại đúng drop_off (đoạn cuối) vs selective (xen kẽ giữa bài) và chip lý do", () => {
    const sv = makeSurvey("sv-1", "st-1", "2026-12-07", 10);
    // Trả lời câu 1, 2, 4, 5, 6 (bỏ câu 3 xen kẽ = selective; bỏ 7, 8, 9, 10 đoạn cuối = drop_off)
    // Riêng câu 9 có chọn chip "wrong_position" -> nâng thành selective
    const responses = [1, 2, 4, 5, 6].map((idx) => makeResponse(sv, idx, 4));
    const skipMeta = {
      3: { questionIndex: 3, reason: "never_encountered" as const, skippedAt: "2026-12-12T10:01:00Z" },
      9: { questionIndex: 9, reason: "wrong_position" as const, skippedAt: "2026-12-12T10:02:00Z" },
    };

    const profile = classifySurveySkips(sv, responses, skipMeta);
    expect(profile.answeredCount).toBe(5);
    expect(profile.skippedCount).toBe(5);
    expect(profile.completionRatio).toBe(0.5);
    expect(profile.eligibleForTeamAverage).toBe(true);
    expect(profile.confidenceLevel).toBe("medium");
    expect(profile.selectiveSkipCount).toBe(2); // câu 3 + câu 9
    expect(profile.dropOffCount).toBe(3); // câu 7, 8, 10
    expect(profile.reasonCounts.never_encountered).toBe(1);
    expect(profile.reasonCounts.wrong_position).toBe(1);
  });

  it("xác định đúng 3 mức độ tin cậy (high / medium / low) và ngưỡng 50% lọc tập thể", () => {
    const sv = makeSurvey("sv-2", "st-2", "2026-12-07", 10);

    // 4/10 câu = 40% -> low, không đưa vào trung bình tập thể
    const low = classifySurveySkips(sv, [1, 2, 3, 4].map((i) => makeResponse(sv, i)));
    expect(low.confidenceLevel).toBe("low");
    expect(low.eligibleForTeamAverage).toBe(false);

    // 8/10 câu (đủ 6 miền) = 80% -> high
    const high = classifySurveySkips(sv, [1, 2, 3, 4, 5, 6, 7, 8].map((i) => makeResponse(sv, i)));
    expect(high.confidenceLevel).toBe("high");
    expect(high.eligibleForTeamAverage).toBe(true);
  });

  it("gắn cờ cảnh báo chất lượng đề khi >=30% bỏ qua chọn lọc (>=3 người gặp) và không tính oan drop_off", () => {
    const sharedScenario = "Tình huống dài khó hiểu tại quầy Tiếp nhận về thủ tục phức tạp";
    const sv1 = makeSurvey("sv-a", "st-a", "2026-12-07", 6, { 3: sharedScenario });
    const sv2 = makeSurvey("sv-b", "st-b", "2026-12-07", 6, { 3: sharedScenario });
    const sv3 = makeSurvey("sv-c", "st-c", "2026-12-07", 6, { 3: sharedScenario });
    // sv4 dừng sớm ở câu 1 (drop_off ở câu 3) -> KHÔNG được tính vào encounteredCount
    const sv4 = makeSurvey("sv-d", "st-d", "2026-12-07", 6, { 3: sharedScenario });

    const responses = [
      // st-a trả lời đầy đủ kể cả câu 3
      ...[1, 2, 3, 4, 5, 6].map((i) => makeResponse(sv1, i)),
      // st-b trả lời 1, 2, 4, 5, 6 (bỏ qua chọn lọc câu 3)
      ...[1, 2, 4, 5, 6].map((i) => makeResponse(sv2, i)),
      // st-c trả lời 1, 2, 4, 5, 6 (bỏ qua chọn lọc câu 3)
      ...[1, 2, 4, 5, 6].map((i) => makeResponse(sv3, i)),
      // st-d chỉ trả lời câu 1 -> câu 3 là drop_off
      makeResponse(sv4, 1),
    ];

    const alerts = aggregateFlaggedSkippedQuestions({
      surveys: [sv1, sv2, sv3, sv4],
      responses,
      skipMetaBySurveyKey: {
        "2026-12-07::st-b": {
          3: { questionIndex: 3, reason: "unclear_question", skippedAt: "2026-12-12T10:00:00Z" },
        },
        "2026-12-07::st-c": {
          3: { questionIndex: 3, reason: "wrong_position", skippedAt: "2026-12-12T10:00:00Z" },
        },
      },
    });

    expect(alerts.length).toBe(1);
    expect(alerts[0].scenarioKey).toBe(normalizeScenarioKey(sharedScenario));
    expect(alerts[0].encounteredCount).toBe(3); // không tính sv4 drop_off
    expect(alerts[0].selectiveSkipCount).toBe(2);
    expect(alerts[0].mismatchFeedbackCount).toBe(2);
    expect(alerts[0].triggerReasons.length).toBe(2);
  });

  it("sinh prompt Hội đồng 6 CG có rào chắn cấm trừ điểm Benner", () => {
    const sv = makeSurvey("sv-p", "st-p", "2026-12-07", 6);
    const profile = classifySurveySkips(sv, [1, 2, 4].map((i) => makeResponse(sv, i)), {
      3: { questionIndex: 3, reason: "never_encountered", skippedAt: "2026-12-12T10:00:00Z" },
    });
    const text = buildSkipSummaryForExpertPrompt(profile);
    expect(text).toContain("RÀO CHẮN CHỐNG QUY CHỤP");
    expect(text).toContain("TUYỆT ĐỐI KHÔNG trừ điểm assessedBennerLevel");
    expect(text).toContain("Chưa từng gặp");
  });

  it("vòng đời tuần sau: chặn lặp tuyệt đối mọi câu đã xuất hiện trên cùng nhân sự (gồm cả drop_off) và excludedBank", () => {
    const sv = makeSurvey("sv-prev", "st-1", "2026-12-07", 6);
    // Trả lời 1, 2, 4 -> mọi câu trong bộ đề trước (kể cả selective câu 3 và drop_off câu 5 & 6) đều bị chặn lặp trên chính nhân sự này
    const responses = [1, 2, 4].map((i) => makeResponse(sv, i));
    const prev = getStaffPreviousScenarios([sv], "st-1", "2026-12-14", {
      responses,
      excludedBankScenarios: [
        {
          scenarioKey: "blocked-bank",
          scenario: "Tình huống đã bị Chủ dự án loại khỏi ngân hàng",
          excludedAt: "2026-12-12T10:00:00Z",
          excludedBy: "Chủ dự án",
        },
      ],
    });

    expect(prev).toContain(sv.questions[0].scenario); // câu 1 đã trả lời
    expect(prev).toContain(sv.questions[2].scenario); // câu 3 selective
    expect(prev).toContain("Tình huống đã bị Chủ dự án loại khỏi ngân hàng");
    expect(prev).toContain(sv.questions[4].scenario); // câu 5 drop_off -> vẫn chặn lặp trên cùng nhân sự
    expect(prev).toContain(sv.questions[5].scenario); // câu 6 drop_off -> vẫn chặn lặp trên cùng nhân sự
  });

  it("computeAdaptivePlan ưu tiên miền thiếu phủ tuần trước mà vẫn đủ 6 miền", () => {
    const plan = computeAdaptivePlan([], 24, { priorityMissingDomains: ["P3", "C3"] });
    expect(plan.weakDomains).toEqual(["P3", "C3"]);
    expect(plan.countsByDomain.P3).toBeGreaterThanOrEqual(5);
    expect(plan.countsByDomain.C3).toBeGreaterThanOrEqual(5);
    const total = Object.values(plan.countsByDomain).reduce((a, b) => a + b, 0);
    expect(total).toBe(24);
  });

  it("buildWeeklyEvaluationReportsData lọc bài <50% khỏi trung bình tập thể nhưng vẫn đếm tham gia", () => {
    const svFull = makeSurvey("sv-full", "st-full", "2026-12-07", 6);
    svFull.status = "completed";
    const svLow = makeSurvey("sv-low", "st-low", "2026-12-07", 6);
    svLow.status = "completed";

    // st-full trả lời 6/6 câu ở bậc 3 -> trung bình 3.0
    const resFull = [1, 2, 3, 4, 5, 6].map((i) => makeResponse(svFull, i, 3));
    // st-low chỉ trả lời 2/6 câu (33% < 50%) ở bậc 5 -> KHÔNG được kéo trung bình tập thể lên 4.0
    const resLow = [1, 2].map((i) => makeResponse(svLow, i, 5));

    const sumFull: CompetencySummary = {
      id: "sum-full",
      weekKey: "2026-12-07",
      staffId: "st-full",
      radar: { C1: 3, C2: 3, C3: 3, P1: 3, P2: 3, P3: 3 },
      prevRadar: null,
      weakDomains: ["C1", "P1"],
      aiNarrativeNurse: "Tốt",
      aiInsightManager: "Tốt",
      completedAt: "2026-12-12T10:00:00Z",
    };
    const sumLow: CompetencySummary = {
      id: "sum-low",
      weekKey: "2026-12-07",
      staffId: "st-low",
      radar: { C1: 5, C2: 5, C3: 5, P1: 5, P2: 5, P3: 5 },
      prevRadar: null,
      weakDomains: ["C1", "P1"],
      aiNarrativeNurse: "Bán phần",
      aiInsightManager: "Bán phần",
      completedAt: "2026-12-12T10:00:00Z",
    };

    const { ownerReport } = buildWeeklyEvaluationReportsData({
      targetWeekKey: "2026-12-07",
      staff: [
        {
          id: "st-full",
          name: "Nguyễn Thị A",
          code: "DD01",
          email: "a@clinic.vn",
          role: "viewer",
          positionIds: ["pos-tn"],
          active: true,
          prefersOvertime: false,
          notes: "",
        },
        {
          id: "st-low",
          name: "Trần Thị B",
          code: "DD02",
          email: "b@clinic.vn",
          role: "viewer",
          positionIds: ["pos-tn"],
          active: true,
          prefersOvertime: false,
          notes: "",
        },
      ],
      externalSubscribers: [],
      positions: [{ id: "pos-tn", name: "Tiếp nhận", area: "Sảnh", description: "", quota: 2, staffOrder: [] }],
      weeklySchedule: [],
      surveys: [svFull, svLow],
      responses: [...resFull, ...resLow],
      summaries: [sumFull, sumLow],
      projectDirection: { endGoal: "Mục tiêu", phaseFocus: "Trọng tâm" },
      crossTrainingTargets: {},
      anonymousFeedbacks: [],
    });

    // Vẫn đếm đủ 2/2 người tham gia
    expect(ownerReport.kpiOverview.completedCount).toBe(2);
    expect(ownerReport.kpiOverview.participationRate).toBe(100);
    // Nhưng medianBennerLevel chỉ tính từ st-full (3.0), không bị st-low (5.0, <50%) kéo lên 4.0
    expect(ownerReport.kpiOverview.medianBennerLevel).toBe(3);
    expect(ownerReport.skipOverview?.lowConfidenceStaffCount).toBe(1);
    expect(ownerReport.skipOverview?.excludedFromTeamAvgCount).toBe(1);
  });
});
