import { describe, it, expect } from "vitest";
import { ICN_2026_COMPETENCY_TEMPLATES } from "@/lib/competency-icn-bank";
import {
  COMPETENCY_FALLBACK_TEMPLATES,
  buildFallbackQuestions,
} from "@/lib/competency-fallback-bank";
import { EXPANDED_POSITION_TEMPLATES } from "@/lib/competency-banks";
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

describe("Ngân hàng câu hỏi SJT lồng ghép ICN Policy Brief 2026", () => {
  it("12 tình huống ICN 2026 phải có đủ 5 bậc Benner, không trùng key và cân bằng độ dài", () => {
    expect(ICN_2026_COMPETENCY_TEMPLATES).toHaveLength(12);
    const keys = new Set<string>();
    for (const tpl of ICN_2026_COMPETENCY_TEMPLATES) {
      expect(keys.has(tpl.key)).toBe(false);
      keys.add(tpl.key);
      expect(tpl.sourceRef).toContain("ICN Policy Brief");
      for (const lvl of [1, 2, 3, 4, 5] as const) {
        const text = tpl.levels[lvl];
        expect(text).toBeTruthy();
        const words = text.trim().split(/\s+/).length;
        expect(words).toBeGreaterThanOrEqual(18);
        expect(words).toBeLessThanOrEqual(42);
      }
    }
  });

  it("11/11 nhóm vị trí đều đạt >= 24 tình huống duy nhất và không lộ tình huống sai ranh giới", () => {
    const combined = [
      ...COMPETENCY_FALLBACK_TEMPLATES,
      ...EXPANDED_POSITION_TEMPLATES,
      ...ICN_2026_COMPETENCY_TEMPLATES,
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

    // Kiểm tra nhóm Điều dưỡng Tổng quát (Ngoài PK) có đúng 2 câu ICN riêng ấm áp, không dính câu nội bộ
    const extIcn = ICN_2026_COMPETENCY_TEMPLATES.filter((tpl) => {
      if (tpl.onlyGroups && !tpl.onlyGroups.includes("dieu_duong_tong_quat")) return false;
      if (tpl.excludeGroups && tpl.excludeGroups.includes("dieu_duong_tong_quat")) return false;
      return true;
    });
    expect(extIcn.map((t) => t.key)).toEqual([
      "icn-ext-cbe-self-paced",
      "icn-ext-mentorship-bridge",
    ]);
  });

  it("buildFallbackQuestions sinh đủ câu hỏi không lặp cho từng nhóm tiêu biểu (khnv, phong_kham, dieu_duong_tong_quat)", () => {
    const plan: AdaptiveSurveyPlan = {
      totalQuestions: 12,
      weakDomains: ["C2", "P1"],
      countsByDomain: { C1: 2, C2: 3, C3: 2, P1: 3, P2: 1, P3: 1 },
      focusReason: "Kiểm thử sinh bộ câu hỏi ICN 2026 không lặp.",
    };

    for (const group of ["khnv", "phong_kham", "dieu_duong_tong_quat"] as PositionGroupKey[]) {
      const profile: StaffPositionMatrix = {
        staffId: `test-${group}`,
        staffName: `Test ${group}`,
        primaryPositionId: `pos-${group}`,
        primaryPositionName: group === "khnv" ? "Phòng KHNV" : group === "phong_kham" ? "Phòng khám Nội" : "Điều dưỡng Tổng quát",
        primaryGroup: group,
        primaryHours: 240,
        anchorBennerLevel: 3,
        currentBennerLevel: 3,
        adjacentPositionIds: ["pos-ngoai"],
        adjacentPositionNames: ["Phòng khám Ngoại"],
        supportPositionNames: ["An toàn người bệnh"],
        accumulatedHours: { [`pos-${group}`]: 240 },
        totalHours: 240,
        hasMultiPositionShifts: false,
      };
      const questions = buildFallbackQuestions(profile, plan, "2026-W50", []);
      expect(questions).toHaveLength(12);
      const scenarios = new Set(questions.map((q) => q.scenario));
      expect(scenarios.size).toBe(12);
    }
  });
});
