import { describe, expect, it } from "vitest";
import { buildFallbackQuestions } from "@/lib/competency-fallback-bank";
import type { AdaptiveSurveyPlan, StaffPositionMatrix } from "@/lib/competency-framework";

describe("[QWEN3] Competency Fallback Bank - Phân tách nghiệp vụ KHNV vs Lâm sàng", () => {
  const khnvProfile: StaffPositionMatrix = {
    staffId: "DD01",
    staffName: "Đặng Lê Tú Trang",
    primaryPositionId: "POS_KHNV",
    primaryPositionName: "KHNV",
    primaryGroup: "khnv",
    adjacentPositionIds: ["POS_TN"],
    adjacentPositionNames: ["Tiếp nhận"],
    supportPositionNames: ["Hỗ trợ điều phối"],
    accumulatedHours: { POS_KHNV: 120 },
    primaryHours: 120,
    totalHours: 120,
    anchorBennerLevel: 3,
  };

  const clinicalProfile: StaffPositionMatrix = {
    staffId: "DD04",
    staffName: "Nhữ Thị Phương Nga",
    primaryPositionId: "POS_NOI1",
    primaryPositionName: "Phòng khám Nội 1",
    primaryGroup: "phong_kham",
    adjacentPositionIds: ["POS_SH"],
    adjacentPositionNames: ["Đo sinh hiệu"],
    supportPositionNames: ["Hỗ trợ lâm sàng"],
    accumulatedHours: { POS_NOI1: 200 },
    primaryHours: 200,
    totalHours: 200,
    anchorBennerLevel: 4,
  };

  const balancedPlan: AdaptiveSurveyPlan = {
    totalQuestions: 24,
    weakDomains: ["C1", "P1"],
    countsByDomain: { C1: 4, C2: 4, C3: 4, P1: 4, P2: 4, P3: 4 },
    focusReason: "Test phân tách nghiệp vụ",
  };

  it("không bao giờ gán tình huống tư vấn thuốc tăng huyết áp hoặc lâm sàng cho phòng KHNV và không lặp câu hỏi", () => {
    const questions = buildFallbackQuestions(khnvProfile, balancedPlan, "2026-11-30");
    expect(questions.length).toBe(24);
    const uniqueScenarios = new Set(questions.map((q) => q.scenario));
    expect(uniqueScenarios.size).toBe(24);
    for (const q of questions) {
      expect(q.scenario).not.toContain("3 loại thuốc");
      expect(q.scenario).not.toContain("đau thượng vị âm ỉ");
      expect(q.scenario).not.toContain("sau tiêm 7 phút");
      expect(q.scenario).not.toContain("liều thuốc/chỉ định có điểm bất thường");
      expect(q.scenario).not.toContain("quanh KHNV");
      expect(q.scenario).not.toContain("đổ về khu vực KHNV");
    }
  });

  it("vẫn giữ câu hỏi tư vấn thuốc tăng huyết áp cho điều dưỡng phòng khám chuyên môn và không ghép Đo sinh hiệu với làm thủ thuật/lấy máu", () => {
    const questions = buildFallbackQuestions(clinicalProfile, balancedPlan, "2026-11-30");
    expect(questions.length).toBe(24);
    const c1Questions = questions.filter((q) => q.domainCode === "C1");
    expect(c1Questions.some((q) => q.scenario.includes("3 loại thuốc"))).toBe(true);
    for (const q of questions) {
      if (q.scenario.includes("làm thủ thuật/lấy máu")) {
        expect(q.scenario).not.toContain("Đo sinh hiệu");
      }
    }
  });
});
