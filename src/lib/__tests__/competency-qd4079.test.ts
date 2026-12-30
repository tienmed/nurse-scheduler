import { describe, expect, it } from "vitest";
import { FOREIGN_ACRONYM_GLOSSARY } from "@/lib/acronym-glossary";
import { detectTheoreticalOrFictionalOptionFlags } from "@/lib/competency-ai";
import thanhTrungBank from "@/lib/competency-banks/thanh_trung.json";
import {
  buildFallbackQuestions,
  type FallbackScenarioTemplate,
} from "@/lib/competency-fallback-bank";
import {
  classifyPositionGroup,
  COMPETENCY_DOMAIN_CODES,
  computeAdaptivePlan,
  type PositionGroupKey,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  buildQd4079PromptBlock,
  QD4079_2026_COMPETENCY_TEMPLATES,
  QD4079_SOURCE_REF_REGEX,
} from "@/lib/competency-qd4079-bank";
import { INDEPENDENT_6_EXPERT_PANEL } from "@/lib/independent-expert-panel";

/**
 * [QWEN3] Bộ kiểm thử tích hợp QĐ 4079/QĐ-BYT ngày 28/12/2026 (Khử khuẩn – Tiệt khuẩn)
 * và nhóm vị trí Phòng Thanh trùng / Đơn vị TKTT (`thanh_trung`).
 */

const ALL_13_GROUPS: PositionGroupKey[] = [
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
  "thanh_trung",
];

function makeProfile(group: PositionGroupKey): StaffPositionMatrix {
  const isExternal = group === "dieu_duong_tong_quat" || group === "san_phu";
  return {
    staffId: `audit-${group}`,
    staffName: `Test ${group}`,
    primaryPositionId: `pos-${group}`,
    primaryPositionName: `Vị trí ${group}`,
    primaryGroup: group,
    primaryHours: 200,
    anchorBennerLevel: 3,
    currentBennerLevel: 2.5,
    adjacentPositionIds: ["pos-adjacent"],
    adjacentPositionNames: ["Đo sinh hiệu", "Phòng khám Nội"],
    supportPositionNames: ["An toàn người bệnh"],
    accumulatedHours: { [`pos-${group}`]: 200 },
    totalHours: 200,
    hasMultiPositionShifts: false,
    isExternal,
    bhytFocus: !isExternal,
  };
}

const THANH_TRUNG_TEMPLATES =
  thanhTrungBank as unknown as FallbackScenarioTemplate[];

describe("QĐ 4079/QĐ-BYT (28/12/2026) — Phân loại Thanh trùng, Ngân hàng câu hỏi & Hội đồng", () => {
  it("classifyPositionGroup nhận diện chuẩn 'thanh_trung' cho các tên vị trí Thanh trùng / TKTT / Tiệt khuẩn", () => {
    expect(
      classifyPositionGroup({
        id: "position-thanh-trung",
        name: "Thanh trùng",
        area: "",
      }),
    ).toBe("thanh_trung");

    expect(
      classifyPositionGroup({
        id: "pos-tktt",
        name: "Đơn vị TKTT",
        area: "",
      }),
    ).toBe("thanh_trung");

    expect(
      classifyPositionGroup({
        id: "pos-tiet-khuan",
        name: "Phòng Tiệt khuẩn",
        area: "",
      }),
    ).toBe("thanh_trung");
  });

  it("thanh_trung.json có >= 24 tình huống duy nhất, phủ đủ 6 miền C1..P3 và mọi sourceRef khớp 4079/QĐ-BYT", () => {
    expect(THANH_TRUNG_TEMPLATES.length).toBeGreaterThanOrEqual(24);
    const uniqueScenarios = new Set(
      THANH_TRUNG_TEMPLATES.map((t) => t.scenario.trim()),
    );
    expect(uniqueScenarios.size).toBe(THANH_TRUNG_TEMPLATES.length);

    const coveredDomains = new Set(
      THANH_TRUNG_TEMPLATES.map((t) => t.domainCode),
    );
    for (const domain of COMPETENCY_DOMAIN_CODES) {
      expect(
        coveredDomains.has(domain),
        `thanh_trung.json thiếu miền ${domain}`,
      ).toBe(true);
    }

    for (const tpl of THANH_TRUNG_TEMPLATES) {
      expect(
        QD4079_SOURCE_REF_REGEX.test(tpl.sourceRef),
        `sourceRef không khớp 4079/QĐ-BYT ở ${tpl.key}: ${tpl.sourceRef}`,
      ).toBe(true);
    }
  });

  it("QD4079_2026_COMPETENCY_TEMPLATES có >= 20 tình huống duy nhất và phủ đủ các trọng tâm thực tế", () => {
    expect(QD4079_2026_COMPETENCY_TEMPLATES.length).toBeGreaterThanOrEqual(20);
    const uniqueScenarios = new Set(
      QD4079_2026_COMPETENCY_TEMPLATES.map((t) => t.scenario.trim()),
    );
    expect(uniqueScenarios.size).toBe(QD4079_2026_COMPETENCY_TEMPLATES.length);

    for (const tpl of QD4079_2026_COMPETENCY_TEMPLATES) {
      expect(
        QD4079_SOURCE_REF_REGEX.test(tpl.sourceRef),
        `sourceRef không khớp 4079/QĐ-BYT ở ${tpl.key}: ${tpl.sourceRef}`,
      ).toBe(true);
    }

    const joined = QD4079_2026_COMPETENCY_TEMPLATES.map(
      (t) => `${t.scenario} ${t.prompt} ${t.sourceRef}`,
    ).join("\n");

    const focusPatterns: Array<[string, RegExp]> = [
      ["ống nghe & băng quấn huyết áp", /ống nghe[\s\S]*băng quấn huyết áp|băng quấn huyết áp/i],
      ["đầu dò siêu âm", /đầu dò/i],
      ["thủ thuật Da liễu – Thẩm mỹ", /Da liễu\s*[–-]\s*Thẩm mỹ/i],
      ["Nội soi TMH", /Nội soi Tai Mũi Họng/i],
      ["Răng Hàm Mặt (tay khoan nha khoa)", /tay khoan nha khoa/i],
      ["dụng cụ hô hấp", /dụng cụ hô hấp|mặt nạ thở/i],
      ["Sản – Phụ khoa", /phụ khoa|mỏ vịt/i],
      ["Phòng KHNV", /Phòng KHNV/i],
    ];

    for (const [label, regex] of focusPatterns) {
      expect(regex.test(joined), `Thiếu trọng tâm: ${label}`).toBe(true);
    }
  });

  it("100% câu hỏi mới (thanh_trung.json + QD4079_2026_COMPETENCY_TEMPLATES) có 0 vi phạm và không lộ số hiệu văn bản trong nội dung", () => {
    const allNewTemplates = [
      ...THANH_TRUNG_TEMPLATES,
      ...QD4079_2026_COMPETENCY_TEMPLATES,
    ];
    expect(allNewTemplates.length).toBeGreaterThanOrEqual(50);

    const forbiddenDocRegex = /(4079\/QĐ-BYT|3671|TT\s*16\/2018)/i;

    for (const tpl of allNewTemplates) {
      const options = [1, 2, 3, 4, 5].map((lvl) => ({
        text: tpl.levels[lvl as 1 | 2 | 3 | 4 | 5],
      }));
      const flags = detectTheoreticalOrFictionalOptionFlags({
        scenario: tpl.scenario,
        prompt: tpl.prompt,
        options,
      });
      expect(flags, `Vi phạm flag ở ${tpl.key}: ${flags.join(" | ")}`).toEqual(
        [],
      );

      expect(
        forbiddenDocRegex.test(tpl.scenario),
        `scenario chứa số hiệu văn bản ở ${tpl.key}`,
      ).toBe(false);
      expect(
        forbiddenDocRegex.test(tpl.prompt),
        `prompt chứa số hiệu văn bản ở ${tpl.key}`,
      ).toBe(false);
      for (const lvl of [1, 2, 3, 4, 5] as const) {
        expect(
          forbiddenDocRegex.test(tpl.levels[lvl]),
          `level ${lvl} chứa số hiệu văn bản ở ${tpl.key}`,
        ).toBe(false);
      }
    }
  });

  it("13/13 nhóm PositionGroupKey (kể cả thanh_trung và san_phu) đạt >= 24 tình huống duy nhất, 0% lặp", () => {
    const plan = computeAdaptivePlan([], 24);
    expect(ALL_13_GROUPS).toHaveLength(13);

    for (const group of ALL_13_GROUPS) {
      const questions = buildFallbackQuestions(
        makeProfile(group),
        plan,
        "2026-12-28",
      );
      expect(questions.length, `Nhóm ${group} số lượng câu`).toBeGreaterThanOrEqual(24);
      const uniqueScenarios = new Set(questions.map((q) => q.scenario));
      expect(
        uniqueScenarios.size,
        `Nhóm ${group} số tình huống duy nhất`,
      ).toBeGreaterThanOrEqual(24);
      for (const q of questions) {
        expect(q.scenario, `Nhóm ${group} bị lặp fallback`).not.toMatch(
          /\[Tình huống nâng cao/,
        );
        expect(q.options).toHaveLength(5);
      }
    }
  });

  it("buildQd4079PromptBlock trả nội dung sát vị trí cho từng nhóm chuyên môn", () => {
    const expectedChecks: Array<[PositionGroupKey, RegExp[]]> = [
      ["thanh_trung", [/Phòng Thanh trùng/, /bồn rửa/, /chỉ thị sinh học/]],
      ["noi_soi_tmh", [/Nội soi Tai Mũi Họng/, /enzyme/, /nước vô khuẩn/]],
      ["thu_thuat", [/tay khoan nha khoa/, /Da liễu\s*[–-]\s*Thẩm mỹ/]],
      ["sieu_am", [/Đầu dò siêu âm/, /âm đạo/]],
      ["phong_kham", [/ống nghe/, /băng quấn huyết áp/]],
      ["sinh_hieu", [/Đo sinh hiệu/, /ống nghe/, /băng quấn huyết áp/]],
      ["khnv", [/Phòng KHNV/, /16 tiêu chí/, /cơ số 3/]],
      ["san_phu", [/Sản\s*[–-]\s*Phụ khoa/, /mỏ vịt/, /KHÔNG gắn quy trình HIS hay BHYT/]],
    ];

    for (const [group, patterns] of expectedChecks) {
      const block = buildQd4079PromptBlock(group);
      expect(block.length, `Prompt block rỗng cho ${group}`).toBeGreaterThan(0);
      for (const pat of patterns) {
        expect(
          pat.test(block),
          `Prompt block ${group} không khớp ${pat}`,
        ).toBe(true);
      }
    }

    expect(buildQd4079PromptBlock("dieu_duong_tong_quat")).toBe("");
    expect(buildQd4079PromptBlock("tiep_nhan")).toBe("");
  });

  it("INDEPENDENT_6_EXPERT_PANEL (#2 healthcare_legal_auditor và #4 patient_safety_qa_auditor) đều chứa 4079/QĐ-BYT", () => {
    const expert2 = INDEPENDENT_6_EXPERT_PANEL[1];
    const expert4 = INDEPENDENT_6_EXPERT_PANEL[3];

    expect(expert2.expertId).toBe("healthcare_legal_auditor");
    expect(expert2.focus).toContain("4079/QĐ-BYT");

    expect(expert4.expertId).toBe("patient_safety_qa_auditor");
    expect(expert4.focus).toContain("4079/QĐ-BYT");
  });

  it("FOREIGN_ACRONYM_GLOSSARY chứa đủ các từ viết tắt TKTT, CSSD, BI, CI, PCD, MEC, IFU, IUSS, ACH", () => {
    const requiredTerms = [
      "TKTT",
      "CSSD",
      "BI",
      "CI",
      "PCD",
      "MEC",
      "IFU",
      "IUSS",
      "ACH",
    ];
    const byTerm = new Map(
      FOREIGN_ACRONYM_GLOSSARY.map((item) => [item.term, item]),
    );

    for (const term of requiredTerms) {
      const entry = byTerm.get(term);
      expect(entry, `Thiếu thuật ngữ ${term} trong glossary`).toBeDefined();
      expect(entry!.fullEn.trim().length).toBeGreaterThan(2);
      expect(entry!.meaningVi.trim().length).toBeGreaterThan(8);
    }
  });
});
