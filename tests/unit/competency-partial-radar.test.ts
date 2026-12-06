import { describe, expect, it } from "vitest";
import {
  computeRadarCoverageFromResponses,
  computeRadarFromResponses,
} from "@/lib/competency-framework";
import { buildPersonalReportInsights } from "@/lib/competency-ai";
import type { CompetencyResponse } from "@/lib/types";

function makeResponse(
  questionIndex: number,
  domainCode: CompetencyResponse["domainCode"],
  bennerLevel: CompetencyResponse["bennerLevel"],
  sourceRef = "SYT v2.0",
): CompetencyResponse {
  return {
    id: `cr-test-q${questionIndex}`,
    surveyId: "cs-2026-12-07-staff-1",
    weekKey: "2026-12-07",
    staffId: "staff-1",
    questionIndex,
    domainCode,
    positionScope: "primary",
    selectedOptionId: "opt-1",
    bennerLevel,
    sourceRef,
    answeredAt: "2026-12-06T09:00:00.000Z",
  };
}

describe("Khảo sát bán phần: Radar theo độ phủ & Báo cáo cá nhân", () => {
  it("vẫn dựng được Radar 6 trục từ chỉ 1-3 câu trả lời và tách rõ coveredDomains vs missingDomains", () => {
    const responses: CompetencyResponse[] = [
      makeResponse(1, "C1", 4),
      makeResponse(2, "C1", 5),
      makeResponse(3, "P1", 3),
    ];

    const cov = computeRadarCoverageFromResponses(responses, null);
    expect(cov.radar.C1).toBe(4.5);
    expect(cov.radar.P1).toBe(3);
    // Miền chưa trả lời ở kỳ đầu giữ mốc nền 2.5 để vẽ trọn Radar nhưng được đánh dấu trong missingDomains
    expect(cov.radar.C2).toBe(2.5);
    expect(cov.coveredDomains).toEqual(["C1", "P1"]);
    expect(cov.missingDomains).toEqual(["C2", "C3", "P2", "P3"]);
    expect(cov.answeredTotalCount).toBe(3);
    expect(cov.answeredCompetencyCount).toBe(3);

    // Tương thích ngược 100% với computeRadarFromResponses
    expect(computeRadarFromResponses(responses, null)).toEqual(cov.radar);
  });

  it("giữ nguyên mốc kỳ trước (fallbackRadar) cho miền chưa trả lời và tính trung bình mới cho miền đã trả lời", () => {
    const prevRadar = { C1: 3.2, C2: 3.8, C3: 2.9, P1: 4.0, P2: 3.1, P3: 3.5 };
    const responses: CompetencyResponse[] = [
      makeResponse(1, "C1", 4),
      makeResponse(2, "P3", 5),
    ];

    const cov = computeRadarCoverageFromResponses(responses, prevRadar);
    expect(cov.radar.C1).toBe(4);
    expect(cov.radar.P3).toBe(5);
    expect(cov.radar.C2).toBe(3.8);
    expect(cov.radar.P1).toBe(4.0);
    expect(cov.coveredDomains).toEqual(["C1", "P3"]);
    expect(cov.missingDomains).toEqual(["C2", "C3", "P1", "P2"]);
  });

  it("sinh báo cáo cá nhân cho điều dưỡng làm dở có thông điệp khích lệ hoàn thiện và không lộ điểm Benner", () => {
    const responses: CompetencyResponse[] = [
      makeResponse(1, "C1", 4),
      makeResponse(2, "P1", 3),
    ];
    const cov = computeRadarCoverageFromResponses(responses, null);
    const insights = buildPersonalReportInsights({
      staffName: "Nguyễn Thị Lan",
      primaryPositionName: "Phòng khám Nội",
      currentRadar: cov.radar,
      prevRadar: null,
      coveredDomains: cov.coveredDomains,
      missingDomains: cov.missingDomains,
      answeredCount: 2,
      totalQuestions: 25,
      isDraft: true,
    });

    expect(insights.highlights.length).toBeGreaterThanOrEqual(2);
    expect(insights.completionBenefitNote).not.toBeNull();
    expect(insights.completionBenefitNote).toContain("2/25");
    expect(insights.completionBenefitNote).toContain("2/6 miền");
    expect(insights.instantNarrativeNurse).toContain("Nguyễn Thị Lan");
    // Tuyệt đối không lộ điểm số hay bậc Benner 1-5 cho điều dưỡng
    const nurseText = `${insights.instantNarrativeNurse} ${insights.highlights.join(" ")} ${insights.completionBenefitNote}`;
    expect(nurseText).not.toMatch(/Benner|B[1-5]\b|\b\d\.\d\/5\b/i);
  });

  it("không hiện hộp nhắc thiếu câu khi đã hoàn thành đầy đủ 25/25 câu và 6/6 miền", () => {
    const responses: CompetencyResponse[] = [
      makeResponse(1, "C1", 4),
      makeResponse(2, "C2", 4),
      makeResponse(3, "C3", 4),
      makeResponse(4, "P1", 4),
      makeResponse(5, "P2", 4),
      makeResponse(6, "P3", 4),
    ];
    const cov = computeRadarCoverageFromResponses(responses, null);
    const insights = buildPersonalReportInsights({
      staffName: "Trần Minh Anh",
      primaryPositionName: "Đo sinh hiệu",
      currentRadar: cov.radar,
      prevRadar: null,
      coveredDomains: cov.coveredDomains,
      missingDomains: cov.missingDomains,
      answeredCount: 6,
      totalQuestions: 6,
      isDraft: false,
    });

    expect(cov.missingDomains).toEqual([]);
    expect(insights.completionBenefitNote).toBeNull();
    expect(insights.instantNarrativeNurse).toContain("hoàn thành trọn vẹn");
  });
});
