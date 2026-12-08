import { describe, it, expect } from "vitest";
import { TT46_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-tt46-bank";
import {
  COMPETENCY_FALLBACK_TEMPLATES,
  buildFallbackQuestions,
} from "@/lib/competency-fallback-bank";
import { EXPANDED_POSITION_TEMPLATES } from "@/lib/competency-banks";
import { ICN_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-icn-bank";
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

describe("Ngân hàng câu hỏi SJT tích hợp Thông tư 46/2026/TT-BYT", () => {
  it("14 tình huống TT 46/2026/TT-BYT phải đủ 5 bậc Benner, bao phủ 4 nhóm tiêu chuẩn, không trùng key và cân bằng độ dài", () => {
    expect(TT46_2026_COMPETENCY_TEMPLATES).toHaveLength(14);
    const keys = new Set<string>();
    const hasGroupI = TT46_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("tt46-csvc-"));
    const hasGroupII = TT46_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("tt46-ns-"));
    const hasGroupIII = TT46_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("tt46-tb-"));
    const hasGroupIV = TT46_2026_COMPETENCY_TEMPLATES.some((t) => t.key.startsWith("tt46-cm-"));

    expect(hasGroupI).toBe(true);
    expect(hasGroupII).toBe(true);
    expect(hasGroupIII).toBe(true);
    expect(hasGroupIV).toBe(true);

    for (const tpl of TT46_2026_COMPETENCY_TEMPLATES) {
      expect(keys.has(tpl.key)).toBe(false);
      keys.add(tpl.key);
      expect(tpl.sourceRef).toContain("46/2026/TT-BYT");
      for (const lvl of [1, 2, 3, 4, 5] as const) {
        const text = tpl.levels[lvl];
        expect(text).toBeTruthy();
        const words = text.trim().split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(18);
        expect(words).toBeLessThanOrEqual(42);
      }
    }
  });

  it("tuân thủ ranh giới nghiệp vụ 11 nhóm vị trí (KHNV không tư vấn thuốc, Tiếp nhận/Sinh hiệu không thủ thuật, tách riêng Điều dưỡng ngoài PK)", () => {
    const safeMed = TT46_2026_COMPETENCY_TEMPLATES.find((t) => t.key === "tt46-cm-safe-medication");
    expect(safeMed?.onlyGroups).toEqual(["phong_kham", "thu_thuat"]);

    const medRec = TT46_2026_COMPETENCY_TEMPLATES.find((t) => t.key === "tt46-cm-medical-records");
    expect(medRec?.onlyGroups).not.toContain("khnv");

    const calib = TT46_2026_COMPETENCY_TEMPLATES.find((t) => t.key === "tt46-tb-calibration-expiry");
    expect(calib?.onlyGroups).not.toContain("khnv");

    const extOnly = TT46_2026_COMPETENCY_TEMPLATES.filter((tpl) => {
      if (tpl.onlyGroups && !tpl.onlyGroups.includes("dieu_duong_tong_quat")) return false;
      if (tpl.excludeGroups && tpl.excludeGroups.includes("dieu_duong_tong_quat")) return false;
      return true;
    });
    expect(extOnly.map((t) => t.key)).toEqual(["tt46-ext-quality-pride-cme"]);

    const combined = [
      ...COMPETENCY_FALLBACK_TEMPLATES,
      ...EXPANDED_POSITION_TEMPLATES,
      ...ICN_2026_COMPETENCY_TEMPLATES,
      ...TT46_2026_COMPETENCY_TEMPLATES,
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
      weakDomains: ["C3", "P2"],
      countsByDomain: { C1: 2, C2: 2, C3: 3, P1: 2, P2: 2, P3: 1 },
      focusReason: "Kiểm thử tích hợp Thông tư 46/2026/TT-BYT.",
    };

    for (const group of ["khnv", "tiep_nhan", "sieu_am", "dieu_duong_tong_quat"] as PositionGroupKey[]) {
      const profile: StaffPositionMatrix = {
        staffId: `test-tt46-${group}`,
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
        supportPositionNames: ["Chất lượng phòng khám"],
        accumulatedHours: { [`pos-${group}`]: 240 },
        totalHours: 240,
        hasMultiPositionShifts: false,
      };
      const questions = buildFallbackQuestions(profile, plan, "2027-W01", []);
      expect(questions).toHaveLength(12);
      const scenarios = new Set(questions.map((q) => q.scenario));
      expect(scenarios.size).toBe(12);
    }
  });
});
