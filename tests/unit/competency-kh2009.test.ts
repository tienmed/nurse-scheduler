import { describe, it, expect } from "vitest";
import { KH2009_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-kh2009-bank";
import {
  COMPETENCY_FALLBACK_TEMPLATES,
  buildFallbackQuestions,
} from "@/lib/competency-fallback-bank";
import { EXPANDED_POSITION_TEMPLATES } from "@/lib/competency-banks";
import { ICN_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-icn-bank";
import { TT46_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-tt46-bank";
import type { AdaptiveSurveyPlan, PositionGroupKey, StaffPositionMatrix } from "@/lib/competency-framework";

const ALL_11_GROUPS: PositionGroupKey[] = [
  "tiep_nhan",
  "sinh_hieu",
  "phong_kham",
  "thu_thuat",
  "sieu_am",
  "ecg",
  "noi_soi_tmh",
  "cap_cuu",
  "ksk",
  "khnv",
  "dieu_duong_tong_quat",
];

describe("Ngân hàng câu hỏi SJT tích hợp Kế hoạch 2009/KH-BYT (28/10/2026)", () => {
  it("10 tình huống KH 2009/KH-BYT phải đủ 5 bậc Benner, bao phủ 4 trục, không trùng key và cân bằng độ dài", () => {
    expect(KH2009_2026_COMPETENCY_TEMPLATES).toHaveLength(10);
    const keys = new Set<string>();

    expect(KH2009_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("kh2009-vh-"))).toBe(true);
    expect(KH2009_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("kh2009-cds-"))).toBe(true);
    expect(KH2009_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("kh2009-mt-"))).toBe(true);
    expect(KH2009_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("kh2009-ext-"))).toBe(true);

    for (const tpl of KH2009_2026_COMPETENCY_TEMPLATES) {
      expect(keys.has(tpl.key)).toBe(false);
      keys.add(tpl.key);
      expect(tpl.sourceRef).toContain("2009/KH-BYT");
      // Không hỏi thuộc lòng số hiệu văn bản trong scenario/prompt
      expect(tpl.scenario).not.toContain("2009/KH-BYT");
      expect(tpl.prompt).not.toContain("2009/KH-BYT");
      for (const lvl of [1, 2, 3, 4, 5] as const) {
        const text = tpl.levels[lvl];
        expect(text).toBeTruthy();
        const words = text.trim().split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(18);
        expect(words).toBeLessThanOrEqual(42);
      }
    }
  });

  it("tuân thủ ranh giới nghiệp vụ 11 nhóm vị trí và tách riêng Điều dưỡng Tổng quát ngoài PK", () => {
    const extOnly = KH2009_2026_COMPETENCY_TEMPLATES.filter((tpl) => {
      if (tpl.onlyGroups && !tpl.onlyGroups.includes("dieu_duong_tong_quat")) return false;
      if (tpl.excludeGroups && tpl.excludeGroups.includes("dieu_duong_tong_quat")) return false;
      return true;
    });
    expect(extOnly.map((t) => t.key)).toEqual(["kh2009-ext-humanistic-calling"]);

    const vitalsPrivacy = KH2009_2026_COMPETENCY_TEMPLATES.find((t) => t.key === "kh2009-vh-vitals-privacy-respect");
    expect(vitalsPrivacy?.onlyGroups).not.toContain("khnv");

    const culturalClinic = KH2009_2026_COMPETENCY_TEMPLATES.find((t) => t.key === "kh2009-vh-clinic-cultural-sensitivity");
    expect(culturalClinic?.onlyGroups).not.toContain("khnv");
    expect(culturalClinic?.onlyGroups).not.toContain("tiep_nhan");

    const combined = [
      ...COMPETENCY_FALLBACK_TEMPLATES,
      ...EXPANDED_POSITION_TEMPLATES,
      ...ICN_2026_COMPETENCY_TEMPLATES,
      ...TT46_2026_COMPETENCY_TEMPLATES,
      ...KH2009_2026_COMPETENCY_TEMPLATES,
    ];
    for (const group of ALL_11_GROUPS) {
      const eligible = combined.filter((tpl) => {
        if (tpl.onlyGroups && !tpl.onlyGroups.includes(group)) return false;
        if (tpl.excludeGroups && tpl.excludeGroups.includes(group)) return false;
        return true;
      });
      const uniqueKeys = new Set(eligible.map((t) => t.key));
      expect(uniqueKeys.size).toBeGreaterThanOrEqual(24);
    }
  });

  it("buildFallbackQuestions sinh đủ 12 câu không lặp cho khnv, tiep_nhan, sieu_am, dieu_duong_tong_quat", () => {
    const plan: AdaptiveSurveyPlan = {
      totalQuestions: 12,
      weakDomains: ["C1", "C3"],
      countsByDomain: { C1: 3, C2: 2, C3: 2, P1: 2, P2: 2, P3: 1 },
      focusReason: "Kiểm thử tích hợp Kế hoạch 2009/KH-BYT.",
    };

    for (const group of ["khnv", "tiep_nhan", "sieu_am", "dieu_duong_tong_quat"] as PositionGroupKey[]) {
      const profile: StaffPositionMatrix = {
        staffId: `test-kh2009-${group}`,
        staffName: `Test ${group}`,
        primaryPositionId: `pos-${group}`,
        primaryPositionName:
          group === "khnv"
            ? "Phòng KHNV"
            : group === "tiep_nhan"
              ? "Khu Tiếp nhận"
              : group === "sieu_am"
                ? "Phòng Siêu âm"
                : "Điều dưỡng Tổng quát",
        primaryGroup: group,
        primaryHours: 240,
        anchorBennerLevel: 3,
        currentBennerLevel: 3,
        adjacentPositionIds: ["pos-pk"],
        adjacentPositionNames: ["Phòng khám Nội"],
        supportPositionNames: ["Văn hóa ứng xử y tế"],
        accumulatedHours: { [`pos-${group}`]: 240 },
        totalHours: 240,
        hasMultiPositionShifts: false,
      };
      const questions = buildFallbackQuestions(profile, plan, "2027-W05", []);
      expect(questions).toHaveLength(12);
      const uniqueScenarios = new Set(questions.map((q) => q.scenario));
      expect(uniqueScenarios.size).toBe(12);
    }
  });
});
