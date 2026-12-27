import { beforeEach, describe, expect, it } from "vitest";
import {
  buildQuestionCviCacheKey,
  clearCviAuditCache,
  getCachedQuestionCviAudit,
  getCviCacheStats,
  isCacheablePassedCviAudit,
  setCachedQuestionCviAudit,
  warmCviCacheFromSurveys,
} from "@/lib/cvi-audit-cache";
import type { CompetencyQuestion, QuestionCviAudit } from "@/lib/types";

function makeValidAudit(overrides: Partial<QuestionCviAudit> = {}): QuestionCviAudit {
  return {
    status: "passed",
    passed: true,
    iCvi: 1,
    approvedExperts: 6,
    totalResponded: 6,
    coreAllApproved: true,
    auditedAt: "2026-12-12T10:00:00.000Z",
    redTeamSeverity: "none",
    expertScores: [
      { expertId: "clinical_outpatient_auditor", expertName: "CG1", modelUsed: "qwen3", score: 4, isCore: true, evidence: "Tình huống sát thực tế ngoại trú và đúng phạm vi điều dưỡng." },
      { expertId: "healthcare_legal_auditor", expertName: "CG2", modelUsed: "qwen3", score: 4, isCore: true, evidence: "Tuân thủ đầy đủ TT 46/2026/TT-BYT và quy định an toàn người bệnh." },
      { expertId: "psychometric_benner_scholar", expertName: "CG3", modelUsed: "qwen3", score: 4, isCore: true, evidence: "Năm phương án cân bằng độ dài, phân tầng Benner rõ ràng không cueing." },
      { expertId: "patient_safety_qa_auditor", expertName: "CG4", modelUsed: "qwen3", score: 4, isCore: false, evidence: "Đảm bảo 6 mục tiêu IPSG và nguyên tắc không đổ lỗi theo TT 43/2018." },
      { expertId: "org_psych_comm_specialist", expertName: "CG5", modelUsed: "qwen3", score: 4, isCore: false, evidence: "Ngôn ngữ nhân văn, thấu cảm, bảo đảm an toàn tâm lý cho điều dưỡng." },
      { expertId: "independent_red_team", expertName: "CG6", modelUsed: "qwen3", score: 4, isCore: false, evidence: "Không phát hiện thiên kiến dẫn dắt hay chênh lệch độ dài phương án." },
    ],
    ...overrides,
  };
}

function makeQuestion(optionsTexts: string[], audit?: QuestionCviAudit): CompetencyQuestion {
  return {
    id: "q-test-0",
    index: 0,
    domainCode: "P1",
    positionScope: "primary",
    positionName: "Phòng khám Nội",
    sourceRef: "SYT TP.HCM v2.0",
    scenario: "Người bệnh cao tuổi chờ khám lâu tại khu phòng khám Nội có dấu hiệu mệt mỏi.",
    prompt: "Bạn xử trí bước đầu như thế nào trong ca làm việc?",
    options: optionsTexts.map((text, idx) => ({
      id: `opt-${idx}`,
      text,
      bennerLevel: ((idx % 5) + 1) as 1 | 2 | 3 | 4 | 5,
    })),
    cviAudit: audit,
  };
}

describe("cvi-audit-cache", () => {
  beforeEach(() => {
    clearCviAuditCache();
  });

  it("sinh cùng cache key khi 5 phương án bị xáo trộn thứ tự, và khác key khi đổi nhóm vị trí hoặc nội dung", () => {
    const opts = ["Phương án A", "Phương án B", "Phương án C", "Phương án D", "Phương án E"];
    const q1 = makeQuestion(opts);
    const q2 = makeQuestion([opts[3], opts[0], opts[4], opts[1], opts[2]]);
    const q3 = makeQuestion(["Phương án A sửa", opts[1], opts[2], opts[3], opts[4]]);

    const k1 = buildQuestionCviCacheKey("phong_kham", q1);
    const k2 = buildQuestionCviCacheKey("phong_kham", q2);
    const k3 = buildQuestionCviCacheKey("phong_kham", q3);
    const k4 = buildQuestionCviCacheKey("sinh_hieu", q1);

    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).not.toBe(k4);
  });

  it("chỉ chấp nhận cache câu đạt CVI sạch, đủ minh chứng >= 30 ký tự và không có Red-Team flag", () => {
    expect(isCacheablePassedCviAudit(makeValidAudit())).toBe(true);
    expect(isCacheablePassedCviAudit(makeValidAudit({ status: "failed" }))).toBe(false);
    expect(isCacheablePassedCviAudit(makeValidAudit({ redTeamSeverity: "advisory" }))).toBe(false);
    expect(isCacheablePassedCviAudit(makeValidAudit({ redTeamSeverity: "blocking" }))).toBe(false);
    expect(isCacheablePassedCviAudit(makeValidAudit({ coreAllApproved: false }))).toBe(false);
    expect(
      isCacheablePassedCviAudit(
        makeValidAudit({
          totalResponded: 5,
          expertScores: makeValidAudit().expertScores!.slice(0, 5),
        }),
      ),
    ).toBe(false);
    expect(
      isCacheablePassedCviAudit(
        makeValidAudit({
          expertScores: makeValidAudit().expertScores!.map((e) => ({ ...e, evidence: "Ngắn" })),
        }),
      ),
    ).toBe(false);
  });

  it("lưu, đọc deep-clone an toàn và warm cache từ lịch sử surveys", () => {
    const opts = ["PA 1", "PA 2", "PA 3", "PA 4", "PA 5"];
    const passedQ = makeQuestion(opts, makeValidAudit());
    const failedQ = makeQuestion(["X1", "X2", "X3", "X4", "X5"], makeValidAudit({ status: "failed" }));

    // Nạp trước ngân hàng bền vững (nếu có) để đo độc lập số câu mới được warm từ surveys
    warmCviCacheFromSurveys([]);
    const baseSize = getCviCacheStats().size;

    const warmed = warmCviCacheFromSurveys([
      { primaryGroup: "phong_kham", questions: [passedQ, failedQ] },
    ]);
    expect(warmed).toBe(1);

    const key = buildQuestionCviCacheKey("phong_kham", makeQuestion([...opts].reverse()));
    const hit = getCachedQuestionCviAudit(key);
    expect(hit?.status).toBe("passed");
    expect(hit?.expertScores?.length).toBe(6);

    // Mutate bản trả về không làm hỏng cache gốc
    hit!.expertScores![0].evidence = "MUTATED";
    const hit2 = getCachedQuestionCviAudit(key);
    expect(hit2!.expertScores![0].evidence).not.toBe("MUTATED");

    const miss = getCachedQuestionCviAudit("non-existent-key");
    expect(miss).toBeNull();

    const stats = getCviCacheStats();
    expect(stats.size).toBe(baseSize + 1);
    expect(stats.hits).toBe(2);
    expect(stats.misses).toBe(1);
  });
});
