import { describe, it, expect } from "vitest";
import { EBP_MENTOR_COMPETENCY_TEMPLATES } from "@/lib/competency-ebp-bank";
import {
  COMPETENCY_FALLBACK_TEMPLATES,
  buildFallbackQuestions,
} from "@/lib/competency-fallback-bank";
import { EXPANDED_POSITION_TEMPLATES } from "@/lib/competency-banks";
import { detectTheoreticalOrFictionalOptionFlags } from "@/lib/competency-ai";
import type {
  AdaptiveSurveyPlan,
  PositionGroupKey,
  StaffPositionMatrix,
} from "@/lib/competency-framework";

const ALL_12_GROUPS: PositionGroupKey[] = [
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
  "san_phu",
];

const VERIFIED_DOIS = [
  "10.1097/jac.0000000000000549",
  "10.1111/wvn.70116",
  "10.1097/nnd.0000000000001068",
];

describe("Ngân hàng câu hỏi SJT lồng ghép EBP Education & EBP Mentor (4 tầng)", () => {
  it("16 tình huống EBP có đủ 5 bậc Benner, không trùng key/scenario, nguồn DOI VERIFIED, cân bằng độ dài và không dính cờ lý thuyết/ảo", () => {
    expect(EBP_MENTOR_COMPETENCY_TEMPLATES).toHaveLength(16);

    const keys = new Set<string>();
    const scenarios = new Set<string>();

    for (const tpl of EBP_MENTOR_COMPETENCY_TEMPLATES) {
      expect(keys.has(tpl.key)).toBe(false);
      keys.add(tpl.key);

      expect(scenarios.has(tpl.scenario)).toBe(false);
      scenarios.add(tpl.scenario);

      expect(VERIFIED_DOIS.some((doi) => tpl.sourceRef.includes(doi))).toBe(true);

      const options = ([1, 2, 3, 4, 5] as const).map((lvl) => ({
        text: tpl.levels[lvl],
      }));
      const flags = detectTheoreticalOrFictionalOptionFlags({
        scenario: tpl.scenario,
        prompt: tpl.prompt,
        options,
      });
      expect(flags, `Template ${tpl.key} dính cờ: ${flags.join("; ")}`).toEqual([]);

      for (const lvl of [1, 2, 3, 4, 5] as const) {
        const text = tpl.levels[lvl];
        expect(text).toBeTruthy();
        const words = text.trim().split(/\s+/).length;
        expect(words, `${tpl.key} B${lvl} có ${words} từ`).toBeGreaterThanOrEqual(18);
        expect(words, `${tpl.key} B${lvl} có ${words} từ`).toBeLessThanOrEqual(42);
      }
    }

    // Kiểm tra phủ đủ 4 tầng lộ trình EBP Education & EBP Mentor
    expect(EBP_MENTOR_COMPETENCY_TEMPLATES.filter((t) => t.key.startsWith("ebp-t1-")).length).toBeGreaterThanOrEqual(4);
    expect(EBP_MENTOR_COMPETENCY_TEMPLATES.filter((t) => t.key.startsWith("ebp-t2-")).length).toBeGreaterThanOrEqual(4);
    expect(EBP_MENTOR_COMPETENCY_TEMPLATES.filter((t) => t.key.startsWith("ebp-t3-")).length).toBeGreaterThanOrEqual(3);
    expect(EBP_MENTOR_COMPETENCY_TEMPLATES.filter((t) => t.key.startsWith("ebp-t4-")).length).toBeGreaterThanOrEqual(3);
  });

  it("12/12 nhóm vị trí đều đạt >= 24 tình huống duy nhất và tuân thủ ranh giới nghiệp vụ", () => {
    const combined = [
      ...COMPETENCY_FALLBACK_TEMPLATES,
      ...EXPANDED_POSITION_TEMPLATES,
      ...EBP_MENTOR_COMPETENCY_TEMPLATES,
    ];

    for (const group of ALL_12_GROUPS) {
      const eligible = combined.filter((tpl) => {
        if (group === "san_phu" && !tpl.onlyGroups?.includes("san_phu")) return false;
        if (tpl.onlyGroups && !tpl.onlyGroups.includes(group)) return false;
        if (tpl.excludeGroups && tpl.excludeGroups.includes(group)) return false;
        return true;
      });
      const uniqueKeys = new Set(eligible.map((t) => t.key));
      expect(uniqueKeys.size, `Nhóm ${group} chỉ có ${uniqueKeys.size} câu`).toBeGreaterThanOrEqual(24);
    }

    // Nhóm Ngoài PK (san_phu và dieu_duong_tong_quat) không được dính HIS/BHYT nội bộ
    for (const extGroup of ["san_phu", "dieu_duong_tong_quat"] as const) {
      const extTemplates = EBP_MENTOR_COMPETENCY_TEMPLATES.filter((t) =>
        t.onlyGroups?.includes(extGroup),
      );
      expect(extTemplates.length).toBeGreaterThanOrEqual(1);
      for (const tpl of extTemplates) {
        const joined = `${tpl.scenario} ${tpl.prompt} ${Object.values(tpl.levels).join(" ")}`;
        expect(joined).not.toMatch(/\b(HIS|BHYT|BHXH)\b/i);
      }
    }
  });

  it("buildFallbackQuestions sinh đủ câu hỏi không lặp cho các nhóm tiêu biểu", () => {
    const plan: AdaptiveSurveyPlan = {
      totalQuestions: 12,
      weakDomains: ["C2", "P2"],
      countsByDomain: { C1: 2, C2: 3, C3: 2, P1: 2, P2: 2, P3: 1 },
      focusReason: "Kiểm thử sinh bộ câu hỏi EBP Education & EBP Mentor.",
    };

    for (const group of ["khnv", "phong_kham", "tiep_nhan", "san_phu", "dieu_duong_tong_quat"] as PositionGroupKey[]) {
      const profile: StaffPositionMatrix = {
        staffId: `test-ebp-${group}`,
        staffName: `Test ${group}`,
        primaryPositionId: `pos-${group}`,
        primaryPositionName:
          group === "khnv"
            ? "Phòng KHNV"
            : group === "phong_kham"
              ? "Phòng khám Nội"
              : group === "tiep_nhan"
                ? "Khu Tiếp nhận"
                : group === "san_phu"
                  ? "Điều dưỡng Sản - Phụ khoa"
                  : "Điều dưỡng Tổng quát",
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
      const questions = buildFallbackQuestions(profile, plan, "2026-W51", []);
      expect(questions).toHaveLength(12);
      const scenarios = new Set(questions.map((q) => q.scenario));
      expect(scenarios.size).toBe(12);
    }
  });
});
