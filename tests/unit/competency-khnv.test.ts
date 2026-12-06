import { describe, expect, it } from "vitest";
import {
  buildFallbackQuestions,
  COMPETENCY_FALLBACK_TEMPLATES,
} from "@/lib/competency-fallback-bank";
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
    const postVisitTpl = COMPETENCY_FALLBACK_TEMPLATES.find((t) => t.key === "c1-post-visit-edu");
    expect(postVisitTpl).toBeDefined();
    expect(postVisitTpl?.scenario).toContain("3 loại thuốc");
    expect(postVisitTpl?.onlyGroups).toContain("phong_kham");
    expect(postVisitTpl?.onlyGroups).not.toContain("khnv");

    const questions = buildFallbackQuestions(clinicalProfile, balancedPlan, "2026-11-30");
    expect(questions.length).toBe(24);
    expect(new Set(questions.map((q) => q.scenario)).size).toBe(24);
    for (const q of questions) {
      if (q.scenario.includes("làm thủ thuật/lấy máu")) {
        expect(q.scenario).not.toContain("Đo sinh hiệu");
      }
    }
  });

  it("lồng ghép câu hỏi mảng BHYT (chuyên môn & phối hợp xuất toán) khi bật bhytFocus và không lặp câu hỏi", () => {
    const weeklyPlan: AdaptiveSurveyPlan = {
      totalQuestions: 8,
      weakDomains: ["P1", "P2"],
      countsByDomain: { C1: 1, C2: 1, C3: 1, P1: 2, P2: 2, P3: 1 },
      focusReason: "Test mảng BHYT",
    };

    const clinicalWithBhyt = buildFallbackQuestions(
      { ...clinicalProfile, bhytFocus: true },
      weeklyPlan,
      "2026-12-07",
    );
    expect(clinicalWithBhyt.length).toBe(8);
    expect(new Set(clinicalWithBhyt.map((q) => q.scenario)).size).toBe(8);
    const hasBhytClinical = clinicalWithBhyt.some(
      (q) => q.scenario.includes("BHYT") || q.sourceRef.includes("BHYT") || q.sourceRef.includes("130/QĐ-BYT"),
    );
    expect(hasBhytClinical).toBe(true);

    const khnvWithBhyt = buildFallbackQuestions(
      { ...khnvProfile, bhytFocus: true },
      weeklyPlan,
      "2026-12-07",
    );
    expect(khnvWithBhyt.length).toBe(8);
    expect(new Set(khnvWithBhyt.map((q) => q.scenario)).size).toBe(8);
    const hasBhytKhnv = khnvWithBhyt.some(
      (q) => q.scenario.includes("xuất toán") || q.scenario.includes("tổ BHYT"),
    );
    expect(hasBhytKhnv).toBe(true);
  });

  it("không gán tình huống BHYT nội bộ cho nhóm Điều dưỡng Tổng quát ngoài phòng khám", () => {
    const externalProfile: StaffPositionMatrix = {
      staffId: "EXT_01",
      staffName: "Điều dưỡng Ngoài PK",
      primaryPositionId: "EXT_GEN",
      primaryPositionName: "Điều dưỡng Tổng quát",
      primaryGroup: "dieu_duong_tong_quat",
      adjacentPositionIds: [],
      adjacentPositionNames: [],
      supportPositionNames: [],
      accumulatedHours: {},
      primaryHours: 0,
      totalHours: 0,
      anchorBennerLevel: 2,
      bhytFocus: false,
      isExternal: true,
    };
    const weeklyPlan: AdaptiveSurveyPlan = {
      totalQuestions: 8,
      weakDomains: ["C1", "P1"],
      countsByDomain: { C1: 2, C2: 1, C3: 1, P1: 2, P2: 1, P3: 1 },
      focusReason: "Test nhóm ngoài PK",
    };
    const questions = buildFallbackQuestions(externalProfile, weeklyPlan, "2026-12-07");
    expect(questions.length).toBe(8);
    for (const q of questions) {
      expect(q.scenario).not.toContain("xuất toán");
      expect(q.scenario).not.toContain("XML");
    }
  });
});
