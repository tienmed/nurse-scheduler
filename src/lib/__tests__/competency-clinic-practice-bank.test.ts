import { describe, expect, it } from "vitest";
import { CLINIC_PRACTICE_COMPETENCY_TEMPLATES } from "@/lib/competency-clinic-practice-bank";
import { CLINIC_SPECIALTY_PRACTICE_TEMPLATES } from "@/lib/competency-clinic-specialty-bank";
import { normalizeScenarioFingerprint } from "@/lib/competency-fallback-bank";
import { NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET } from "@/lib/independent-expert-panel";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeVn(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

describe("Kho Tình huống Chuyên môn Thực tế Phòng khám (HD-KSK-SH02 & 11 chuyên khoa)", () => {
  it("có đủ 31 tình huống duy nhất (9 câu HD-KSK-SH02 + 22 câu 11 chuyên khoa)", () => {
    const hdTemplates = CLINIC_PRACTICE_COMPETENCY_TEMPLATES.filter((t) =>
      t.key.startsWith("clinic-hd-ksk-sh02-"),
    );
    expect(hdTemplates).toHaveLength(9);
    expect(CLINIC_SPECIALTY_PRACTICE_TEMPLATES).toHaveLength(22);
    expect(CLINIC_PRACTICE_COMPETENCY_TEMPLATES).toHaveLength(31);

    const keys = new Set(CLINIC_PRACTICE_COMPETENCY_TEMPLATES.map((t) => t.key));
    expect(keys.size).toBe(31);

    const fps = new Set(
      CLINIC_PRACTICE_COMPETENCY_TEMPLATES.map((t) => normalizeScenarioFingerprint(t.scenario)),
    );
    expect(fps.size).toBe(31);
  });

  it("tuân thủ chuẩn thực tế [P0-OPS-26]: không lọt mã văn bản hay tên mô hình lý thuyết vào thân câu và 5 phương án", () => {
    const forbiddenInBody =
      /\b(HD-KSK-SH02|TT\s*32|TT\s*51|QĐ\s*1613|SBAR|AIDET|Teach-Back|HEART|PDCA|IPSG|IPE|TeamSTEPPS|ABCDE|LAST|ADR|triage)\b/i;

    for (const tpl of CLINIC_PRACTICE_COMPETENCY_TEMPLATES) {
      expect(tpl.scenario, `scenario vi phạm ở ${tpl.key}`).not.toMatch(forbiddenInBody);
      expect(tpl.prompt, `prompt vi phạm ở ${tpl.key}`).not.toMatch(forbiddenInBody);
      for (const lvl of [1, 2, 3, 4, 5] as const) {
        expect(tpl.levels[lvl], `level ${lvl} vi phạm ở ${tpl.key}`).not.toMatch(forbiddenInBody);
      }
      // Tránh đụng passesHardOutpatientBoundaryRules (khám sức khỏe + TT 32)
      const normCombined = normalizeVn(`${tpl.scenario} ${tpl.sourceRef}`);
      expect(
        normCombined.includes("kham suc khoe") &&
          (normCombined.includes("tt 32") || normCombined.includes("thong tu 32")),
        `vi phạm rule KSK+TT32 ở ${tpl.key}`,
      ).toBe(false);
    }
  });

  it("tôn trọng ranh giới vị trí sinh_hieu và mở rộng HD-KSK-SH02 cho phong_kham", () => {
    const hdForClinic = CLINIC_PRACTICE_COMPETENCY_TEMPLATES.filter(
      (t) => t.key.startsWith("clinic-hd-ksk-sh02-") && t.onlyGroups?.includes("phong_kham"),
    );
    expect(hdForClinic.length).toBeGreaterThanOrEqual(8);

    const sinhHieuTemplates = CLINIC_PRACTICE_COMPETENCY_TEMPLATES.filter((t) =>
      t.onlyGroups?.includes("sinh_hieu"),
    );
    for (const tpl of sinhHieuTemplates) {
      const norm = normalizeVn(`${tpl.scenario} ${tpl.sourceRef}`);
      expect(norm, `sinh_hieu không được ghép lấy máu ở ${tpl.key}`).not.toContain("lay mau");
      expect(norm, `sinh_hieu không được ghép làm thủ thuật ở ${tpl.key}`).not.toContain("lam thu thuat");
      expect(norm, `sinh_hieu không được ghép dị ứng - miễn dịch ở ${tpl.key}`).not.toContain(
        "di ung - mien dich",
      );
    }
  });

  it("cân bằng độ dài 5 phương án SJT cho toàn bộ 31 tình huống", () => {
    for (const tpl of CLINIC_PRACTICE_COMPETENCY_TEMPLATES) {
      const counts = ([1, 2, 3, 4, 5] as const).map((lvl) => countWords(tpl.levels[lvl]));
      const minWords = Math.min(...counts);
      const maxWords = Math.max(...counts);
      expect(minWords, `phương án quá ngắn ở ${tpl.key}`).toBeGreaterThanOrEqual(18);
      expect(maxWords / minWords, `độ dài phương án mất cân bằng ở ${tpl.key}`).toBeLessThanOrEqual(
        2.5,
      );
    }
  });

  it("đồng bộ kiến thức nền HD-KSK-SH02 và 11 chuyên khoa IPE vào Fact Sheet Hội đồng 6 Chuyên gia", () => {
    expect(NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET).toContain("HD-KSK-SH02 v1.1");
    expect(NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET).toContain("HMEDIC");
    expect(NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET).toContain("QĐ 1613/BYT-QĐ");
    expect(NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET).toContain("11 chuyên khoa");
  });
});
