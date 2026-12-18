import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearCviAuditCache,
  pickCrossPotentialVerifiedQuestions,
  pickVerifiedReusableQuestions,
} from "@/lib/cvi-audit-cache";
import {
  assertCvi6ExpertPassed,
  getPotentialCrossPositionGroups,
  getVerifiedBankStats,
  hydrateVerifiedBankIntoCviCache,
  inferQuestionCompetencyTier,
  readVerifiedQuestionBank,
  saveVerifiedQuestionToBank,
} from "@/lib/cvi-verified-bank";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyTier,
  QuestionCviAudit,
  QuestionExpertCviScore,
} from "@/lib/types";

function makeExpertScores(count = 6, score: 1 | 2 | 3 | 4 = 4, evidenceLen = 40): QuestionExpertCviScore[] {
  const evidence = "Bằng chứng thẩm định thực tế ngoại trú đạt chuẩn chuyên môn. ".padEnd(evidenceLen, "x");
  return Array.from({ length: count }, (_, idx) => ({
    expertId: `expert_${idx + 1}`,
    expertName: `Chuyên gia #${idx + 1}`,
    isCore: idx < 3,
    modelUsed: "qwen3",
    score,
    evidence,
  }));
}

function makePassedAudit(overrides: Partial<QuestionCviAudit> = {}): QuestionCviAudit {
  return {
    iCvi: 1,
    passed: true,
    approvedExperts: 6,
    totalResponded: 6,
    coreAllApproved: true,
    status: "passed",
    redTeamSeverity: "none",
    redTeamBlocked: false,
    expertScores: makeExpertScores(6, 4, 45),
    auditedAt: "2026-12-18T10:00:00.000Z",
    ...overrides,
  };
}

function makeQuestion(params: {
  id: string;
  scenario: string;
  domainCode?: CompetencyDomainCode;
  positionName?: string;
  targetTier?: CompetencyTier;
  cviAudit?: QuestionCviAudit;
}): CompetencyQuestion {
  return {
    id: params.id,
    index: 0,
    domainCode: params.domainCode || "C1",
    positionScope: "primary",
    positionName: params.positionName || "Phòng khám Nội",
    scenario: params.scenario,
    prompt: "Bạn sẽ ưu tiên xử lý tình huống này theo hướng nào?",
    sourceRef: "Quy chuẩn ngoại trú & EBP",
    targetTier: params.targetTier,
    options: ([1, 2, 3, 4, 5] as const).map((lvl) => ({
      id: `${params.id}-opt-${lvl}`,
      text: `Phương án xử lý mức độ ${lvl} phù hợp thực tế vận hành phòng khám ngoại trú hằng ngày.`,
      bennerLevel: lvl,
    })),
    cviAudit: params.cviAudit,
  };
}

describe("Ngân hàng Câu hỏi Đạt Chuẩn CVI 6 Chuyên gia (cvi-verified-bank)", () => {
  let tmpDir: string;
  let bankFile: string;

  beforeEach(() => {
    clearCviAuditCache();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cvi-bank-test-"));
    bankFile = path.join(tmpDir, "cvi-verified-question-bank.json");
  });

  afterEach(() => {
    clearCviAuditCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("từ chối tuyệt đối mọi câu chưa đạt CVI 6/6 (thiếu audit, < 6 CG, I-CVI < 0.83, lõi rớt, #6 blocking hoặc advisory, thiếu evidence)", () => {
    const cases: Array<{ label: string; audit?: QuestionCviAudit }> = [
      { label: "thiếu cviAudit", audit: undefined },
      { label: "chỉ có 5/6 chuyên gia", audit: makePassedAudit({ totalResponded: 5, expertScores: makeExpertScores(5) }) },
      { label: "I-CVI < 0.83", audit: makePassedAudit({ iCvi: 0.67, approvedExperts: 4 }) },
      { label: "chuyên gia lõi không đạt", audit: makePassedAudit({ coreAllApproved: false }) },
      { label: "bị #6 chặn blocking", audit: makePassedAudit({ redTeamBlocked: true, redTeamSeverity: "blocking" }) },
      { label: "còn lưu ý #6 advisory", audit: makePassedAudit({ redTeamSeverity: "advisory" }) },
      {
        label: "thiếu bằng chứng >= 30 ký tự",
        audit: makePassedAudit({
          expertScores: makeExpertScores(6, 4, 10).map((s) => ({ ...s, evidence: "Đạt" })),
        }),
      },
    ];

    for (const c of cases) {
      const q = makeQuestion({
        id: `q-fail-${c.label}`,
        scenario: `Tình huống kiểm thử từ chối vì ${c.label} tại phòng khám ngoại trú.`,
        cviAudit: c.audit,
      });
      const gate = assertCvi6ExpertPassed(q.cviAudit);
      expect(gate.ok, c.label).toBe(false);

      const res = saveVerifiedQuestionToBank("phong_kham", q, "manual_draft", {
        bankFilePath: bankFile,
      });
      expect(res.saved, c.label).toBe(false);
      expect(res.reason, c.label).toBeTruthy();
    }

    expect(readVerifiedQuestionBank(bankFile).entries).toHaveLength(0);
  });

  it("lưu thành công câu đạt 6/6, khử trùng ưu tiên I-CVI cao hơn/mới hơn, và hydrate thẳng vào pickVerifiedReusableQuestions", () => {
    const scenario =
      "Phòng khám Nội đông bệnh nhân buổi sáng, một người bệnh lớn tuổi có dấu hiệu mệt và hồi hộp khi chờ khám.";
    const q1 = makeQuestion({
      id: "q-v1",
      scenario,
      domainCode: "C1",
      targetTier: 2,
      cviAudit: makePassedAudit({ iCvi: 0.83, auditedAt: "2026-12-18T08:00:00.000Z" }),
    });
    const r1 = saveVerifiedQuestionToBank("phong_kham", q1, "idea", { bankFilePath: bankFile });
    expect(r1.saved).toBe(true);
    expect(r1.entry?.iCvi).toBe(0.83);

    // Ghi trùng với I-CVI cao hơn -> cập nhật bản mới
    const q2 = makeQuestion({
      id: "q-v2",
      scenario: `  ${scenario}  `,
      domainCode: "C1",
      targetTier: 2,
      cviAudit: makePassedAudit({ iCvi: 1.0, auditedAt: "2026-12-18T09:00:00.000Z" }),
    });
    const r2 = saveVerifiedQuestionToBank("phong_kham", q2, "ebp_bank", { bankFilePath: bankFile });
    expect(r2.saved).toBe(true);
    expect(r2.replaced).toBe(true);
    expect(readVerifiedQuestionBank(bankFile).entries).toHaveLength(1);
    expect(readVerifiedQuestionBank(bankFile).entries[0].iCvi).toBe(1.0);

    // Ghi trùng với I-CVI thấp hơn -> từ chối ghi đè
    const q3 = makeQuestion({
      id: "q-v3",
      scenario,
      domainCode: "C1",
      targetTier: 2,
      cviAudit: makePassedAudit({ iCvi: 0.83, auditedAt: "2026-12-18T11:00:00.000Z" }),
    });
    const r3 = saveVerifiedQuestionToBank("phong_kham", q3, "idea", { bankFilePath: bankFile });
    expect(r3.saved).toBe(false);

    // Xóa cache RAM rồi hydrate từ file JSON
    clearCviAuditCache();
    const hydrated = hydrateVerifiedBankIntoCviCache(bankFile);
    expect(hydrated).toBe(1);

    const picked = pickVerifiedReusableQuestions({
      primaryGroup: "phong_kham",
      limit: 5,
      staffId: "staff-1",
      weekKey: "2026-12-14",
      targetTier: 2,
    });
    expect(picked).toHaveLength(1);
    expect(picked[0].scenario).toBe(scenario);
    expect(picked[0].targetTier).toBe(2);

    const stats = getVerifiedBankStats(bankFile);
    expect(stats.total).toBe(1);
    expect(stats.byGroup.phong_kham).toBe(1);
    expect(stats.byTier[2]).toBe(1);
  });

  it("rút đề thích ứng theo năng lực hiện tại (targetTier 1 -> ưu tiên Tier 1-2, targetTier 4 -> ưu tiên Tier 4-3) và đúng primaryGroup", () => {
    const tiers: CompetencyTier[] = [1, 2, 3, 4];
    for (const tier of tiers) {
      saveVerifiedQuestionToBank(
        "phong_kham",
        makeQuestion({
          id: `pk-t${tier}`,
          scenario: `Tình huống phòng khám Nội mức độ tầng ${tier} dành cho điều dưỡng ngoại trú.`,
          targetTier: tier,
          cviAudit: makePassedAudit({ iCvi: 1.0 }),
        }),
        "ebp_bank",
        { bankFilePath: bankFile, targetTier: tier },
      );
    }
    // Thêm 1 câu thuộc nhóm khác để kiểm tra lọc chặt primaryGroup
    saveVerifiedQuestionToBank(
      "khnv",
      makeQuestion({
        id: "khnv-t1",
        scenario: "Tình huống kiểm tra hồ sơ BHYT và giấy nghỉ hưởng BHXH tại Phòng KHNV.",
        positionName: "Phòng KHNV",
        targetTier: 1,
        cviAudit: makePassedAudit({ iCvi: 1.0 }),
      }),
      "idea",
      { bankFilePath: bankFile, targetTier: 1 },
    );

    const pickedForTier1 = pickVerifiedReusableQuestions({
      primaryGroup: "phong_kham",
      limit: 2,
      staffId: "novice-1",
      weekKey: "2026-12-14",
      targetTier: 1,
    });
    expect(pickedForTier1.map((q) => q.targetTier)).toEqual([1, 2]);
    expect(pickedForTier1.every((q) => !q.scenario.includes("KHNV"))).toBe(true);

    const pickedForTier4 = pickVerifiedReusableQuestions({
      primaryGroup: "phong_kham",
      limit: 2,
      staffId: "expert-1",
      weekKey: "2026-12-14",
      targetTier: 4,
    });
    expect(pickedForTier4.map((q) => q.targetTier)).toEqual([4, 3]);

    // Kiểm tra suy luận tầng tự động
    expect(
      inferQuestionCompetencyTier({
        scenario: "Đóng vai trò EBP Mentor hỗ trợ đa vị trí cải tiến PDCA toàn phòng khám.",
        prompt: "Bạn làm gì?",
        sourceRef: "",
        domainCode: "P2",
      }),
    ).toBe(4);
  });

  it("khảo sát chéo vị trí tiềm năng tuân thủ ranh giới nghiệp vụ và hạ mức về Tier 1-2 khi người làm đang ở Tier 4", () => {
    // Ranh giới nghiệp vụ: khnv & tiep_nhan KHÔNG sang thu_thuat/cap_cuu; nhóm ngoài PK trả []
    const khnvCross = getPotentialCrossPositionGroups("khnv");
    expect(khnvCross).toEqual(["ksk", "tiep_nhan"]);
    expect(khnvCross).not.toContain("thu_thuat");
    expect(khnvCross).not.toContain("cap_cuu");

    const tiepNhanCross = getPotentialCrossPositionGroups("tiep_nhan");
    expect(tiepNhanCross).toEqual(["ksk", "khnv"]);
    expect(tiepNhanCross).not.toContain("thu_thuat");
    expect(tiepNhanCross).not.toContain("sinh_hieu");

    expect(getPotentialCrossPositionGroups("san_phu")).toEqual([]);
    expect(getPotentialCrossPositionGroups("dieu_duong_tong_quat")).toEqual([]);

    // Nạp câu hỏi cho vị trí tiềm năng của phong_kham là thu_thuat (đủ Tier 1, 2, 4)
    for (const tier of [1, 2, 4] as CompetencyTier[]) {
      saveVerifiedQuestionToBank(
        "thu_thuat",
        makeQuestion({
          id: `tt-t${tier}`,
          scenario: `Tình huống Phòng Thủ thuật tầng ${tier} chuẩn bị vô khuẩn và an toàn người bệnh.`,
          positionName: "Phòng Thủ thuật",
          targetTier: tier,
          cviAudit: makePassedAudit({ iCvi: 1.0 }),
        }),
        "ebp_bank",
        { bankFilePath: bankFile, targetTier: tier },
      );
    }

    // Điều dưỡng chính ở phong_kham đang đạt Tier 4 -> khảo sát chéo sang thu_thuat phải ưu tiên Tier 2/1, KHÔNG nhảy thẳng Tier 4
    const crossPicked = pickCrossPotentialVerifiedQuestions({
      primaryGroup: "phong_kham",
      staffTargetTier: 4,
      limit: 2,
      staffId: "senior-pk",
      weekKey: "2026-12-14",
    });
    expect(crossPicked).toHaveLength(2);
    expect(crossPicked.every((q) => q.positionScope === "adjacent")).toBe(true);
    expect(crossPicked.map((q) => q.targetTier)).not.toContain(4);
    expect(crossPicked[0].targetTier).toBe(2);
  });
});
