import { describe, expect, it } from "vitest";
import {
  computeSixExpertConsensusMetrics,
  synthesizeDisagreementReasonsForOwner,
} from "@/lib/competency-ai";
import { INDEPENDENT_6_EXPERT_PANEL } from "@/lib/independent-expert-panel";
import type { IndividualExpertOpinion } from "@/lib/types";

function makeOpinion(
  idx: number,
  level: number,
  overrides?: Partial<IndividualExpertOpinion>,
): IndividualExpertOpinion {
  const expert = INDEPENDENT_6_EXPERT_PANEL[idx];
  return {
    expertId: expert.expertId,
    expertName: expert.expertName,
    modelUsed: expert.preferredModel,
    assessedBennerLevel: level,
    observedEvidence: `Bằng chứng quan sát từ ${expert.expertName}`,
    identifiedRisk: `Rủi ro cần lưu ý từ ${expert.expertName}`,
    strength: `Điểm sáng do ${expert.expertName} ghi nhận`,
    gap: `Khoảng trống do ${expert.expertName} đề xuất`,
    nextWeekAction: `Hành động tuần tới từ ${expert.expertName}`,
    ...overrides,
  };
}

describe("Hội đồng 6 Chuyên gia Độc lập — Tính đồng thuận & Tổng hợp lý do bất đồng", () => {
  it("không báo đồng thuận ảo 100% khi chỉ có < 6/6 chuyên gia phản hồi", () => {
    const oneExpert = [makeOpinion(0, 3.5)];
    const metrics1 = computeSixExpertConsensusMetrics(oneExpert);
    expect(metrics1.respondedCount).toBe(1);
    expect(metrics1.consensusStatus).toBe("pending");
    expect(metrics1.consensusPercent).toBeNull();
    expect(metrics1.medianBenner).toBeNull();
    expect(metrics1.missingExpertIds).toHaveLength(5);

    const fiveExperts = [0, 1, 2, 3, 4].map((i) => makeOpinion(i, 4.0));
    const metrics5 = computeSixExpertConsensusMetrics(fiveExperts);
    expect(metrics5.respondedCount).toBe(5);
    expect(metrics5.consensusStatus).toBe("pending");
    expect(metrics5.consensusPercent).toBeNull();
    expect(metrics5.missingExpertIds).toEqual(["independent_red_team"]);
  });

  it("đạt đồng thuận khi đủ 6/6 chuyên gia, >= 5/6 trong ±0.5 quanh trung vị và biên độ <= 1.0", () => {
    const opinions = [
      makeOpinion(0, 3.5),
      makeOpinion(1, 3.8),
      makeOpinion(2, 4.0),
      makeOpinion(3, 4.0),
      makeOpinion(4, 4.2),
      makeOpinion(5, 3.6),
    ];
    const metrics = computeSixExpertConsensusMetrics(opinions);
    expect(metrics.respondedCount).toBe(6);
    expect(metrics.missingExpertIds).toHaveLength(0);
    expect(metrics.consensusStatus).toBe("reached");
    expect(metrics.medianBenner).toBe(3.9);
    expect(metrics.spread).toBe(0.7);
    expect(metrics.agreedCount).toBe(6);
    expect(metrics.consensusPercent).toBe(100);
    expect(metrics.needsDirectObservation).toBe(false);
    expect(metrics.outlierExperts).toHaveLength(0);
  });

  it("không đạt đồng thuận khi biên độ > 1.0 hoặc < 5/6 nằm trong ±0.5 quanh trung vị", () => {
    const opinions = [
      makeOpinion(0, 4.5),
      makeOpinion(1, 3.2),
      makeOpinion(2, 3.8),
      makeOpinion(3, 3.9),
      makeOpinion(4, 4.4),
      makeOpinion(5, 2.8, { identifiedRisk: "Có dấu hiệu chọn theo khuôn mẫu xã hội ở nhóm giao tiếp." }),
    ];
    const metrics = computeSixExpertConsensusMetrics(opinions);
    expect(metrics.respondedCount).toBe(6);
    expect(metrics.consensusStatus).toBe("not_reached");
    expect(metrics.spread).toBe(1.7);
    expect(metrics.needsDirectObservation).toBe(true);
    expect(metrics.outlierExperts.length).toBeGreaterThanOrEqual(2);
    expect(metrics.outlierExperts[0].expertId).toBe("independent_red_team");
  });

  it("tổng hợp lý do bất đồng khách quan cho Chủ dự án mà không sửa điểm gốc của 6 chuyên gia", async () => {
    const opinions = [
      makeOpinion(0, 4.4),
      makeOpinion(1, 3.0),
      makeOpinion(2, 3.6),
      makeOpinion(3, 3.8),
      makeOpinion(4, 4.2),
      makeOpinion(5, 2.7, { identifiedRisk: "Thiếu nhất quán giữa tình huống quá tải và an toàn người bệnh." }),
    ];
    const originalScores = opinions.map((o) => o.assessedBennerLevel);
    const metrics = computeSixExpertConsensusMetrics(opinions);
    const synthesis = await synthesizeDisagreementReasonsForOwner({
      primaryPositionName: "Nhập liệu KSK",
      opinions,
      metrics,
      skipAI: true,
    });

    expect(synthesis.generatedBy).toBe("deterministic");
    expect(synthesis.summary).toContain("chưa đạt ngưỡng đồng thuận");
    expect(synthesis.summary).toContain("không định hướng chấm lại");
    expect(synthesis.divergencePoints.length).toBeGreaterThanOrEqual(2);
    expect(synthesis.outlierExperts.length).toBeGreaterThanOrEqual(2);
    expect(synthesis.ownerReviewChecklist.length).toBeGreaterThanOrEqual(2);
    // Đảm bảo điểm gốc 6 chuyên gia không bị thay đổi
    expect(opinions.map((o) => o.assessedBennerLevel)).toEqual(originalScores);
  });
});
