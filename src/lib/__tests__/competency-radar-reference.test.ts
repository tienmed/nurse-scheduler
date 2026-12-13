import { describe, expect, it } from "vitest";
import { computeStaffMedianReferenceRadar } from "@/lib/competency-radar-reference";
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
  status: CompetencySurvey["status"] = "completed",
  totalQuestions = 12,
): CompetencySurvey {
  return {
    id: `sv-${weekKey}-${staffId}`,
    weekKey,
    staffId,
    staffName: "Điều dưỡng A",
    primaryPositionId: "pos-noi",
    primaryPositionName: "Phòng khám Nội",
    adjacentPositionIds: [],
    accumulatedHours: { "pos-noi": 120 },
    status,
    generatedBy: "fallback",
    focusDomains: ["C1", "P1"],
    questions: Array.from({ length: totalQuestions }, (_, idx) => ({
      id: `q-${weekKey}-${idx}`,
      index: idx,
      domainCode: (["C1", "C2", "C3", "P1", "P2", "P3"][idx % 6] as CompetencyDomainCode),
      positionScope: "primary",
      positionName: "Phòng khám Nội",
      scenario: `Tình huống ${idx}`,
      prompt: "Bạn xử lý thế nào?",
      sourceRef: "Nguồn chuẩn",
      options: [],
    })),
    createdAt: `${weekKey}T08:00:00Z`,
    updatedAt: `${weekKey}T09:00:00Z`,
  };
}

function makeFullWeekResponses(
  weekKey: string,
  staffId: string,
  scores: Record<CompetencyDomainCode, BennerLevel>,
): CompetencyResponse[] {
  const domains: CompetencyDomainCode[] = ["C1", "C2", "C3", "P1", "P2", "P3"];
  const list: CompetencyResponse[] = [];
  domains.forEach((d, dIdx) => {
    list.push({
      id: `resp-${weekKey}-${dIdx * 2}`,
      surveyId: `sv-${weekKey}-${staffId}`,
      weekKey,
      staffId,
      questionIndex: dIdx * 2,
      domainCode: d,
      positionScope: "primary",
      sourceRef: "Nguồn chuẩn",
      selectedOptionId: "A",
      bennerLevel: scores[d],
      answeredAt: `${weekKey}T09:00:00Z`,
    });
    list.push({
      id: `resp-${weekKey}-${dIdx * 2 + 1}`,
      surveyId: `sv-${weekKey}-${staffId}`,
      weekKey,
      staffId,
      questionIndex: dIdx * 2 + 1,
      domainCode: d,
      positionScope: "primary",
      sourceRef: "Nguồn chuẩn",
      selectedOptionId: "B",
      bennerLevel: scores[d],
      answeredAt: `${weekKey}T09:01:00Z`,
    });
  });
  return list;
}

function makeSummary(
  weekKey: string,
  staffId: string,
  radar: Record<CompetencyDomainCode, number>,
): CompetencySummary {
  return {
    id: `sum-${weekKey}-${staffId}`,
    weekKey,
    staffId,
    staffName: "Điều dưỡng A",
    radar,
    prevRadar: null,
    weakDomains: ["C1", "P1"],
    aiNarrativeNurse: "Nhận xét",
    aiInsightManager: "Nhận xét QL",
    completedAt: `${weekKey}T10:00:00Z`,
  };
}

describe("computeStaffMedianReferenceRadar", () => {
  it("trả về null khi nhân sự mới chỉ có 1 tuần hợp lệ", () => {
    const staffId = "staff-1";
    const s1 = makeSurvey("2026-12-01", staffId, "completed");
    const r1 = makeFullWeekResponses("2026-12-01", staffId, {
      C1: 3,
      C2: 3,
      C3: 3,
      P1: 4,
      P2: 3,
      P3: 3,
    });
    const res = computeStaffMedianReferenceRadar({
      staffId,
      surveys: [s1],
      summaries: [],
      responses: r1,
    });
    expect(res.referenceWeeksCount).toBe(1);
    expect(res.medianRadar).toBeNull();
  });

  it("tính đúng trung vị tích lũy bao gồm tuần hiện tại (khử nhiễu ngoại lai)", () => {
    const staffId = "staff-1";
    const s1 = makeSurvey("2026-11-23", staffId, "completed");
    const s2 = makeSurvey("2026-11-30", staffId, "completed");
    const s3 = makeSurvey("2026-12-07", staffId, "completed");
    const responses = [
      ...makeFullWeekResponses("2026-11-23", staffId, {
        C1: 2,
        C2: 3,
        C3: 3,
        P1: 3,
        P2: 2,
        P3: 3,
      }),
      ...makeFullWeekResponses("2026-11-30", staffId, {
        C1: 5, // ngoại lai cao bất thường
        C2: 3,
        C3: 4,
        P1: 4,
        P2: 3,
        P3: 4,
      }),
      ...makeFullWeekResponses("2026-12-07", staffId, {
        C1: 3,
        C2: 4,
        C3: 3,
        P1: 5,
        P2: 4,
        P3: 3,
      }),
    ];

    const res = computeStaffMedianReferenceRadar({
      staffId,
      surveys: [s1, s2, s3],
      summaries: [],
      responses,
    });

    expect(res.referenceWeeksCount).toBe(3);
    expect(res.medianRadar).toEqual({
      C1: 3, // median(2, 5, 3) = 3 (không bị kéo lệch bởi ngoại lai 5)
      C2: 3, // median(3, 3, 4) = 3
      C3: 3, // median(3, 4, 3) = 3
      P1: 4, // median(3, 4, 5) = 4
      P2: 3, // median(2, 3, 4) = 3
      P3: 3, // median(3, 4, 3) = 3
    });
  });

  it("loại bỏ tuần làm dở < 50% nhưng vẫn tính tuần >= 50% và không lấy fallback cho miền bỏ trống", () => {
    const staffId = "staff-1";
    const s1 = makeSurvey("2026-11-23", staffId, "completed", 12);
    const s2 = makeSurvey("2026-11-30", staffId, "in_progress", 12); // chỉ làm 3/12 (< 50%) -> phải bị loại
    const s3 = makeSurvey("2026-12-07", staffId, "in_progress", 12); // làm 6/12 (50%) chỉ ở C1, C2, P1 -> hợp lệ, chỉ tính 3 trục có thật

    const r1 = makeFullWeekResponses("2026-11-23", staffId, {
      C1: 2,
      C2: 2,
      C3: 4,
      P1: 2,
      P2: 4,
      P3: 4,
    });
    const r2LowDraft: CompetencyResponse[] = [0, 1, 2].map((qIdx) => ({
      id: `resp-r2-${qIdx}`,
      surveyId: s2.id,
      weekKey: s2.weekKey,
      staffId,
      questionIndex: qIdx,
      domainCode: "C1",
      positionScope: "primary",
      sourceRef: "Nguồn chuẩn",
      selectedOptionId: "E",
      bennerLevel: 5 as BennerLevel,
      answeredAt: "2026-11-30T09:00:00Z",
    }));
    const r3HalfDraft: CompetencyResponse[] = [
      { idx: 0, d: "C1" as const, lvl: 4 as BennerLevel },
      { idx: 1, d: "C1" as const, lvl: 4 as BennerLevel },
      { idx: 2, d: "C2" as const, lvl: 4 as BennerLevel },
      { idx: 3, d: "C2" as const, lvl: 4 as BennerLevel },
      { idx: 4, d: "P1" as const, lvl: 4 as BennerLevel },
      { idx: 5, d: "P1" as const, lvl: 4 as BennerLevel },
    ].map((x) => ({
      id: `resp-r3-${x.idx}`,
      surveyId: s3.id,
      weekKey: s3.weekKey,
      staffId,
      questionIndex: x.idx,
      domainCode: x.d,
      positionScope: "primary",
      sourceRef: "Nguồn chuẩn",
      selectedOptionId: "D",
      bennerLevel: x.lvl,
      answeredAt: "2026-12-07T09:00:00Z",
    }));

    const res = computeStaffMedianReferenceRadar({
      staffId,
      surveys: [s1, s2, s3],
      summaries: [],
      responses: [...r1, ...r2LowDraft, ...r3HalfDraft],
    });

    expect(res.referenceWeeksCount).toBe(2); // chỉ tính tuần 1 và tuần 3 (loại tuần 2 < 50%)
    expect(res.domainWeekCounts.C1).toBe(2);
    expect(res.domainWeekCounts.C3).toBe(1); // tuần 3 không có C3 -> không bị cộng fallback
    expect(res.medianRadar).toEqual({
      C1: 3, // median(2, 4) = 3
      C2: 3, // median(2, 4) = 3
      C3: 4, // chỉ có tuần 1 = 4
      P1: 3, // median(2, 4) = 3
      P2: 4, // chỉ có tuần 1 = 4
      P3: 4, // chỉ có tuần 1 = 4
    });
  });

  it("tôn trọng upToWeekKey khi xem lại tuần lịch sử và hỗ trợ summary cũ không có responses chi tiết", () => {
    const staffId = "staff-1";
    const sm1 = makeSummary("2026-11-16", staffId, { C1: 2, C2: 2, C3: 2, P1: 2, P2: 2, P3: 2 });
    const sm2 = makeSummary("2026-11-23", staffId, { C1: 4, C2: 4, C3: 4, P1: 4, P2: 4, P3: 4 });
    const sm3 = makeSummary("2026-11-30", staffId, { C1: 5, C2: 5, C3: 5, P1: 5, P2: 5, P3: 5 });

    const res = computeStaffMedianReferenceRadar({
      staffId,
      surveys: [],
      summaries: [sm1, sm2, sm3],
      responses: [],
      upToWeekKey: "2026-11-23",
    });

    expect(res.referenceWeeksCount).toBe(2);
    expect(res.medianRadar?.C1).toBe(3); // median(2, 4) = 3, không tính tuần 2026-11-30
  });
});
