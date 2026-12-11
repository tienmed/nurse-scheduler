import { describe, expect, it } from "vitest";
import {
  auditAndReplenishExistingSurvey,
  evaluateQuestionsWith6ExpertCvi,
  extractExpertFeedbackNotes,
  generatePersonalizedSurveyQuestions,
  rewriteFailedQuestionFromExpertNotes,
  rewriteQuestionForRedTeamBias,
  SJT_CRAFTING_BEST_PRACTICES,
} from "@/lib/competency-ai";
import {
  buildCrossPositionBorrowCandidates,
  buildFallbackQuestions,
} from "@/lib/competency-fallback-bank";
import {
  computeAdaptivePlan,
  computeSurveyCviSummary,
  EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
  isQuestionCviPassed,
  isQuestionRedTeamBlocked,
  resolveQuestionRedTeamSeverity,
  stripBennerLevels,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import { createFakeLocalTier1Transport } from "@/lib/local-tier1-ai-gateway";

function createSampleProfile(
  overrides: Partial<StaffPositionMatrix> = {},
): StaffPositionMatrix {
  return {
    staffId: "staff-test-01",
    staffName: "Nguyễn Thị Lan Anh",
    primaryPositionId: "pos-noi-1",
    primaryPositionName: "Phòng khám Nội tổng quát",
    primaryGroup: "phong_kham",
    primaryHours: 160,
    anchorBennerLevel: 3,
    adjacentPositionIds: ["pos-ngoai-1"],
    adjacentPositionNames: ["Phòng khám Ngoại", "Phòng khám Sản - Phụ"],
    supportPositionNames: ["Hỗ trợ liên khu vực"],
    accumulatedHours: { "pos-noi-1": 160 },
    totalHours: 160,
    hasMultiPositionShifts: true,
    bhytFocus: true,
    cskhFocus: true,
    ...overrides,
  };
}

describe("6-Expert Independent I-CVI Gate (Zero-Project-Influence)", () => {
  it("blinds project goals, staff identity, and Benner levels in prompts sent to all 6 experts", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const sampleQuestions = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 3);
    const capturedPrompts: string[] = [];

    const transport = createFakeLocalTier1Transport((req) => {
      capturedPrompts.push(`${req.systemPrompt}\n${req.userPrompt}`);
      return JSON.stringify({
        evidence: "Tình huống sát thực hành ngoại trú và cân bằng phương án.",
        score: 4,
        redTeamFlag: "",
      });
    });

    const result = await evaluateQuestionsWith6ExpertCvi(sampleQuestions, profile, {
      weekKey: "2026-12-07",
      transport,
      skipActivityLog: true,
    });

    // Chiến thuật từng câu một: 3 câu hỏi × 6 chuyên gia = 18 lượt gọi độc lập
    expect(capturedPrompts.length).toBe(18);
    expect(result.blindingVerified).toBe(true);
    expect(result.panelRespondedSufficiently).toBe(true);
    expect(result.respondedExperts).toBe(6);

    for (const prompt of capturedPrompts) {
      expect(prompt).not.toContain("Nguyễn Thị Lan Anh");
      expect(prompt).not.toContain("staff-test-01");
      expect(prompt).not.toContain("bennerLevel");
      expect(prompt).not.toContain("endGoal");
      expect(prompt).not.toContain("phaseFocus");
    }

    for (const q of result.auditedQuestions) {
      expect(q.cviAudit?.passed).toBe(true);
      expect(q.cviAudit?.iCvi).toBe(1);
      expect(q.cviAudit?.expertScores).toHaveLength(6);
    }
  });

  it("enforces I-CVI >= 0.83 AND all 3 core experts >= 3 strictly", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const sampleQuestions = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 4);

    // Câu 0: 6/6 đạt (1.00) -> PASS
    // Câu 1: 5/6 đạt, 3/3 lõi đạt, liên ngành #4 chấm 2 (0.83) -> PASS
    // Câu 2: 5/6 đạt, NHƯNG chuyên gia lõi #2 (Pháp lý) chấm 2 (0.83) -> FAIL
    // Câu 3: 4/6 đạt (0.67) -> FAIL
    const transport = createFakeLocalTier1Transport((req) => {
      const sys = req.systemPrompt;
      const isLegalCore = sys.includes("Pháp lý Y tế");
      const isQaNonCore = sys.includes("IPSG/JCI");
      const isRedTeam = sys.includes("Red-Team");

      const qIdx = sampleQuestions.findIndex((q) => req.userPrompt.includes(q.scenario));
      const scores = [
        4,
        isQaNonCore ? 2 : 4,
        isLegalCore ? 2 : 4,
        isQaNonCore || isRedTeam ? 2 : 3,
      ];
      const score = scores[qIdx >= 0 ? qIdx : 0];
      return JSON.stringify({
        evidence: `Đánh giá độc lập mức ${score}/4`,
        score,
        redTeamFlag: isRedTeam && qIdx === 3 ? "Phương án 5 hơi dài hơn các phương án khác" : "",
      });
    });

    const result = await evaluateQuestionsWith6ExpertCvi(sampleQuestions, profile, {
      weekKey: "2026-12-07",
      transport,
      skipActivityLog: true,
    });

    expect(result.auditedQuestions[0].cviAudit?.passed).toBe(true);
    expect(result.auditedQuestions[0].cviAudit?.iCvi).toBe(1);

    expect(result.auditedQuestions[1].cviAudit?.passed).toBe(true);
    expect(result.auditedQuestions[1].cviAudit?.iCvi).toBe(0.83);

    expect(result.auditedQuestions[2].cviAudit?.passed).toBe(false);
    expect(result.auditedQuestions[2].cviAudit?.coreAllApproved).toBe(false);

    expect(result.auditedQuestions[3].cviAudit?.passed).toBe(false);
    expect(result.auditedQuestions[3].cviAudit?.iCvi).toBe(0.67);
    expect(result.auditedQuestions[3].redTeamFlag).toContain("Phương án 5");
  });

  it("borrows cross-position candidates safely without violating KHNV or Sinh Hieu boundaries", () => {
    const khnvProfile = createSampleProfile({
      primaryPositionName: "Phòng KHNV",
      primaryGroup: "khnv",
    });
    const khnvBorrows = buildCrossPositionBorrowCandidates(khnvProfile, "2026-12-07", [], 10);
    expect(khnvBorrows.length).toBeGreaterThan(0);
    for (const q of khnvBorrows) {
      expect(q.cviAudit?.borrowedFromGroup).toBeTruthy();
      expect(q.cviAudit?.borrowedFromPositionName).toBeTruthy();
      const lower = q.scenario.toLowerCase();
      expect(lower).not.toContain("tư vấn thuốc");
      expect(lower).not.toContain("kê đơn");
    }

    const sinhHieuProfile = createSampleProfile({
      primaryPositionName: "Khu Đo sinh hiệu",
      primaryGroup: "sinh_hieu",
    });
    const shBorrows = buildCrossPositionBorrowCandidates(sinhHieuProfile, "2026-12-07", [], 10);
    expect(shBorrows.length).toBeGreaterThan(0);
    for (const q of shBorrows) {
      const lower = q.scenario.toLowerCase();
      expect(lower).not.toContain("làm thủ thuật");
      expect(lower).not.toContain("dị ứng - miễn dịch");
    }
  });

  it("replenishes and borrows cross-position questions to achieve >80% I-CVI and full 25 questions", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    let auditCallCount = 0;

    const transport = createFakeLocalTier1Transport((req) => {
      // Nếu là lệnh sinh câu hỏi AI -> trả null để test nhánh fallback + vay mượn hoàn toàn qua 6 chuyên gia
      if (!req.userPrompt.includes("1 câu duy nhất")) {
        return null;
      }
      auditCallCount++;

      // Ở 10 câu đầu (60 lượt gọi chuyên gia đầu tiên), đánh rớt 5 câu chẵn để kích hoạt vòng vay mượn
      const questionOrdinal = Math.floor((auditCallCount - 1) / 6);
      const shouldFail = questionOrdinal < 10 && questionOrdinal % 2 === 1;
      return JSON.stringify({
        evidence: "Đánh giá độc lập từng câu",
        score: shouldFail ? 2 : 4,
        redTeamFlag: "",
      });
    });

    const generated = await generatePersonalizedSurveyQuestions(profile, plan, "2026-12-07", [], {
      previousScenarios: [],
      transport,
      skipActivityLog: true,
    });

    expect(generated.questions.length).toBe(25);
    expect(generated.cviSummary.meetsOfficialThreshold).toBe(true);
    expect(generated.cviSummary.passRate).toBeGreaterThan(0.8);
    expect(generated.recommendedStatus).toBe("ready");
    expect(generated.cviSummary.borrowedCount).toBeGreaterThan(0);

    // Strip phải ẩn hoàn toàn cviAudit và redTeamFlag khỏi payload Điều dưỡng
    const publicQuestions = stripBennerLevels(generated.questions);
    for (const pq of publicQuestions) {
      expect("cviAudit" in pq).toBe(false);
      expect("redTeamFlag" in pq).toBe(false);
    }
  });

  it("blocks official release (pending_cvi) when fewer than 5 experts respond", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);

    // Giả lập cụm AI nội viện mất kết nối / không phản hồi
    const offlineTransport = createFakeLocalTier1Transport(() => null);

    const generated = await generatePersonalizedSurveyQuestions(profile, plan, "2026-12-07", [], {
      previousScenarios: [],
      transport: offlineTransport,
      skipActivityLog: true,
    });

    expect(generated.questions.length).toBe(25);
    expect(generated.recommendedStatus).toBe("pending_cvi");
    expect(generated.cviSummary.meetsOfficialThreshold).toBe(false);
    expect(computeSurveyCviSummary(generated.questions).passedCount).toBe(0);
  });

  it("audits legacy ready surveys missing cviAudit, preserves passed questions, and replenishes failed ones", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    // Bộ đề cũ (trước commit CVI): không có cviAudit trên từng câu
    const legacyQuestions = buildFallbackQuestions(profile, plan, "2026-12-07");
    expect(computeSurveyCviSummary(legacyQuestions).meetsOfficialThreshold).toBe(false);

    const transport = createFakeLocalTier1Transport((req) => {
      // Đánh rớt câu đầu tiên ở mọi lần chấm để buộc hệ thống vay mượn sinh bù
      const failFirst = req.userPrompt.includes(legacyQuestions[0].scenario);
      return JSON.stringify({
        evidence: "Đánh giá 6 chuyên gia độc lập từng câu cho bộ đề tuần hiện tại.",
        score: failFirst ? 2 : 4,
        redTeamFlag: "",
      });
    });

    // Kiểm tra chế độ chấm nối tiếp theo chặng (maxQuestionsPerCall = 3)
    const step1 = await auditAndReplenishExistingSurvey(
      legacyQuestions,
      profile,
      plan,
      "2026-12-07",
      { transport, skipActivityLog: true, maxQuestionsPerCall: 3 },
    );
    expect(step1.remainingUnauditedCount).toBe(legacyQuestions.length - 3);
    expect(step1.recommendedStatus).toBe("pending_cvi");

    // Hoàn tất phần còn lại
    const reaudited = await auditAndReplenishExistingSurvey(
      step1.questions,
      profile,
      plan,
      "2026-12-07",
      { transport, skipActivityLog: true },
    );

    expect(reaudited.remainingUnauditedCount).toBe(0);
    expect(reaudited.recommendedStatus).toBe("ready");
    expect(reaudited.cviSummary.meetsOfficialThreshold).toBe(true);
    expect(reaudited.questions.every((q) => Boolean(q.cviAudit && q.cviAudit.expertScores.length === 6))).toBe(true);
    expect(reaudited.replenishedCount).toBeGreaterThan(0);
    expect(reaudited.cviSummary.passedCount).toBe(legacyQuestions.length);
  });

  it("auto-rewrites failed CVI questions in place using expert notes + SJT best practices while keeping the same scenario", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const baseQuestion = buildFallbackQuestions(profile, plan, "2026-12-07")[0];

    const failedQuestion = {
      ...baseQuestion,
      redTeamFlag: "Phương án 5 nêu tên mô hình AIDET gây lộ đáp án",
      cviAudit: {
        iCvi: 0.67,
        passed: false,
        approvedExperts: 4,
        totalResponded: 6,
        coreAllApproved: false,
        status: "failed" as const,
        expertScores: [
          {
            expertId: "core_chief_nurse",
            expertName: "Điều dưỡng trưởng thực chiến",
            isCore: true,
            modelUsed: "qwen3" as const,
            score: 2 as const,
            evidence: "Cần diễn đạt rõ hơn bước phối hợp với bác sĩ trực phòng khám.",
          },
          {
            expertId: "core_sjt_psychometric",
            expertName: "Chuyên gia đo lường SJT",
            isCore: true,
            modelUsed: "gemma4" as const,
            score: 2 as const,
            evidence: "Độ dài 5 phương án chưa đều, phương án 1 quá ngắn.",
          },
        ],
        auditedAt: new Date().toISOString(),
      },
    };

    const extracted = extractExpertFeedbackNotes(failedQuestion);
    expect(extracted.length).toBeGreaterThanOrEqual(3);
    expect(extracted[0]).toContain("Chuyên gia Lõi");
    expect(extracted.some((n) => n.includes("AIDET"))).toBe(true);
    expect(SJT_CRAFTING_BEST_PRACTICES).toContain("GIỮ NGUYÊN TÌNH HUỐNG LÕI");

    const capturedRewritePrompts: string[] = [];
    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("THÔNG TIN CÂU HỎI CẦN VIẾT LẠI")) {
        capturedRewritePrompts.push(`${req.systemPrompt}\n${req.userPrompt}`);
        return JSON.stringify([
          {
            domainCode: failedQuestion.domainCode,
            positionScope: failedQuestion.positionScope,
            positionName: failedQuestion.positionName,
            scenario: `${failedQuestion.scenario} (đã diễn đạt rõ hơn bối cảnh phối hợp với bác sĩ trực).`,
            prompt: failedQuestion.prompt,
            sourceRef: failedQuestion.sourceRef,
            options: [1, 2, 3, 4, 5].map((lvl) => ({
              bennerLevel: lvl,
              text: `Phương án mức ${lvl} được viết lại cân bằng độ dài, giọng điệu trung lập chuyên nghiệp, sát thực tế phòng khám ngoại trú và không lộ manh mối.`,
            })),
          },
        ]);
      }

      // Chấm mù lại câu đã viết lại -> 6/6 chuyên gia chấm 4/4
      return JSON.stringify({
        evidence: "Câu chữ sau khi tinh chỉnh rõ ràng, cân bằng 5 phương án và sát thực tế.",
        score: 4,
        redTeamFlag: "",
      });
    });

    const rewritten = await rewriteFailedQuestionFromExpertNotes(
      failedQuestion,
      profile,
      "2026-12-07",
      { transport, skipActivityLog: true, maxRewriteAttempts: 2 },
    );

    expect(capturedRewritePrompts).toHaveLength(1);
    expect(capturedRewritePrompts[0]).toContain("GIỮ NGUYÊN TÌNH HUỐNG LÕI");
    expect(capturedRewritePrompts[0]).toContain("Cần diễn đạt rõ hơn bước phối hợp với bác sĩ trực phòng khám.");
    expect(capturedRewritePrompts[0]).toContain("Phương án 5 nêu tên mô hình AIDET gây lộ đáp án");

    expect(rewritten.improved).toBe(true);
    expect(rewritten.attemptsUsed).toBe(1);
    expect(rewritten.question.id).toBe(failedQuestion.id);
    expect(rewritten.question.domainCode).toBe(failedQuestion.domainCode);
    expect(rewritten.question.scenario).toContain(failedQuestion.scenario);
    expect(rewritten.question.cviAudit?.passed).toBe(true);
    expect(rewritten.question.cviAudit?.iCvi).toBe(1);
    expect(rewritten.question.cviAudit?.rewriteCount).toBe(1);
    expect(rewritten.question.cviAudit?.rewrittenFromNotes).toContain("bác sĩ trực");

    const publicView = stripBennerLevels([rewritten.question])[0];
    expect("cviAudit" in publicView).toBe(false);
  });

  it("rewrites failed questions inside auditAndReplenishExistingSurvey before borrowing cross-position", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const baseQuestions = buildFallbackQuestions(profile, plan, "2026-12-07");
    const firstScenario = baseQuestions[0].scenario;

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("THÔNG TIN CÂU HỎI CẦN VIẾT LẠI")) {
        return JSON.stringify([
          {
            domainCode: baseQuestions[0].domainCode,
            positionScope: baseQuestions[0].positionScope,
            positionName: baseQuestions[0].positionName,
            scenario: `${firstScenario} [Bản tinh chỉnh rõ dữ kiện]`,
            prompt: baseQuestions[0].prompt,
            sourceRef: baseQuestions[0].sourceRef,
            options: [1, 2, 3, 4, 5].map((lvl) => ({
              bennerLevel: lvl,
              text: `Phương án tinh chỉnh bậc ${lvl} đảm bảo độ dài cân đối, văn phong trung lập và bám sát đúng nhiệm vụ điều dưỡng phòng khám ngoại trú.`,
            })),
          },
        ]);
      }

      const isOriginalFirst =
        req.userPrompt.includes(firstScenario) &&
        !req.userPrompt.includes("[Bản tinh chỉnh rõ dữ kiện]");
      return JSON.stringify({
        evidence: isOriginalFirst
          ? "Phương án chưa cân bằng độ dài, cần diễn đạt lại."
          : "Câu hỏi đạt chuẩn SJT ngoại trú.",
        score: isOriginalFirst ? 2 : 4,
        redTeamFlag: isOriginalFirst ? "Phương án 5 hơi dài" : "",
      });
    });

    const res = await auditAndReplenishExistingSurvey(baseQuestions, profile, plan, "2026-12-07", {
      transport,
      skipActivityLog: true,
    });

    expect(res.recommendedStatus).toBe("ready");
    expect(res.cviSummary.passedCount).toBe(baseQuestions.length);
    expect(res.cviSummary.rewrittenCount).toBe(1);
    expect(res.cviSummary.borrowedCount).toBe(0);
    expect(res.generatedBy).toContain("viết lại 1");
  });

  it("retries up to 3 rounds with independent CVI re-audit and flags manualReviewRequired after 3 failed attempts", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const baseQuestion = buildFallbackQuestions(profile, plan, "2026-12-07")[0];

    const failedQuestion = {
      ...baseQuestion,
      cviAudit: {
        iCvi: 0.5,
        passed: false,
        approvedExperts: 3,
        totalResponded: 6,
        coreAllApproved: false,
        status: "failed" as const,
        expertScores: [
          {
            expertId: "core_chief_nurse",
            expertName: "Điều dưỡng trưởng thực chiến",
            isCore: true,
            modelUsed: "qwen3" as const,
            score: 2 as const,
            evidence: "Cần làm rõ hơn quy trình phối hợp giữa ca sáng và ca chiều.",
          },
        ],
        auditedAt: new Date().toISOString(),
      },
    };

    let rewriteCalls = 0;
    let cviEvalCalls = 0;
    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("THÔNG TIN CÂU HỎI CẦN VIẾT LẠI")) {
        rewriteCalls++;
        return JSON.stringify([
          {
            domainCode: failedQuestion.domainCode,
            positionScope: failedQuestion.positionScope,
            positionName: failedQuestion.positionName,
            scenario: `${failedQuestion.scenario} [Lần viết lại ${rewriteCalls}]`,
            prompt: failedQuestion.prompt,
            sourceRef: failedQuestion.sourceRef,
            options: [1, 2, 3, 4, 5].map((lvl) => ({
              bennerLevel: lvl,
              text: `Phương án lần ${rewriteCalls} bậc ${lvl} viết lại cân bằng độ dài, giọng điệu trung lập chuyên nghiệp sát thực tế phòng khám ngoại trú.`,
            })),
          },
        ]);
      }

      cviEvalCalls++;
      return JSON.stringify({
        evidence: `Vẫn cần hoàn thiện thêm câu chữ sau lần tinh chỉnh ${rewriteCalls}.`,
        score: 2,
        redTeamFlag: "",
      });
    });

    const result = await rewriteFailedQuestionFromExpertNotes(
      failedQuestion,
      profile,
      "2026-12-07",
      { transport, skipActivityLog: true },
    );

    expect(rewriteCalls).toBe(3);
    expect(cviEvalCalls).toBe(18); // 3 vòng × 6 chuyên gia độc lập
    expect(result.attemptsUsed).toBe(3);
    expect(result.needsManualDecision).toBe(true);
    expect(result.question.cviAudit?.passed).toBe(false);
    expect(result.question.cviAudit?.rewriteCount).toBe(3);
    expect(result.question.cviAudit?.manualReviewRequired).toBe(true);
    expect(result.question.cviAudit?.manualDecision).toBe("pending");
    expect(result.question.cviAudit?.rewrittenFromNotes).toBeTruthy();

    // Kiểm tra computeSurveyCviSummary đếm đúng manualReviewCount và manualAcceptedCount
    const summaryPending = computeSurveyCviSummary([result.question]);
    expect(summaryPending.manualReviewCount).toBe(1);
    expect(summaryPending.passedCount).toBe(0);

    const acceptedQuestion = {
      ...result.question,
      cviAudit: {
        ...result.question.cviAudit!,
        passed: true,
        status: "passed" as const,
        manualReviewRequired: false,
        manualDecision: "accepted" as const,
      },
    };
    const summaryAccepted = computeSurveyCviSummary([acceptedQuestion]);
    expect(summaryAccepted.manualReviewCount).toBe(0);
    expect(summaryAccepted.manualAcceptedCount).toBe(1);
    expect(summaryAccepted.passedCount).toBe(1);
  });

  it("supports rewriteFailedOnly mode without touching passed questions or borrowing over manual-review items", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const baseQuestions = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 3);
    const now = new Date().toISOString();

    const mixedQuestions = [
      {
        ...baseQuestions[0],
        cviAudit: {
          iCvi: 1,
          passed: true,
          approvedExperts: 6,
          totalResponded: 6,
          coreAllApproved: true,
          status: "passed" as const,
          expertScores: [],
          auditedAt: now,
        },
      },
      {
        ...baseQuestions[1],
        cviAudit: {
          iCvi: 0.67,
          passed: false,
          approvedExperts: 4,
          totalResponded: 6,
          coreAllApproved: false,
          status: "failed" as const,
          expertScores: [
            {
              expertId: "core_sjt_psychometric",
              expertName: "Chuyên gia đo lường SJT",
              isCore: true,
              modelUsed: "gemma4" as const,
              score: 2 as const,
              evidence: "Cần cân bằng lại độ dài phương án.",
            },
          ],
          auditedAt: now,
        },
      },
      {
        ...baseQuestions[2],
        cviAudit: {
          iCvi: 0.5,
          passed: false,
          approvedExperts: 3,
          totalResponded: 6,
          coreAllApproved: false,
          status: "failed" as const,
          expertScores: [
            {
              expertId: "core_chief_nurse",
              expertName: "Điều dưỡng trưởng thực chiến",
              isCore: true,
              modelUsed: "qwen3" as const,
              score: 2 as const,
              evidence: "Cần rõ hơn bối cảnh ngoại trú.",
            },
          ],
          auditedAt: now,
        },
      },
    ];

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("THÔNG TIN CÂU HỎI CẦN VIẾT LẠI")) {
        const isQ2 = req.userPrompt.includes(baseQuestions[1].scenario);
        const targetQ = isQ2 ? baseQuestions[1] : baseQuestions[2];
        return JSON.stringify([
          {
            domainCode: targetQ.domainCode,
            positionScope: targetQ.positionScope,
            positionName: targetQ.positionName,
            scenario: `${targetQ.scenario} ${isQ2 ? "[PASS_AFTER_RW]" : "[STILL_FAIL]"}`,
            prompt: targetQ.prompt,
            sourceRef: targetQ.sourceRef,
            options: [1, 2, 3, 4, 5].map((lvl) => ({
              bennerLevel: lvl,
              text: `Phương án viết lại bậc ${lvl} cân bằng độ dài, trung lập và sát thực tế điều dưỡng phòng khám ngoại trú.`,
            })),
          },
        ]);
      }

      const willPass = req.userPrompt.includes("[PASS_AFTER_RW]");
      return JSON.stringify({
        evidence: willPass ? "Đạt chuẩn CVI." : "Chưa đạt chuẩn CVI.",
        score: willPass ? 4 : 2,
        redTeamFlag: "",
      });
    });

    const res = await auditAndReplenishExistingSurvey(mixedQuestions, profile, plan, "2026-12-07", {
      transport,
      skipActivityLog: true,
      rewriteFailedOnly: true,
      maxRewriteAttempts: 3,
    });

    expect(res.questions).toHaveLength(3);
    expect(res.questions[0].scenario).toBe(baseQuestions[0].scenario);
    expect(res.questions[1].cviAudit?.passed).toBe(true);
    expect(res.questions[1].cviAudit?.rewriteCount).toBe(1);
    expect(res.questions[2].cviAudit?.passed).toBe(false);
    expect(res.questions[2].cviAudit?.rewriteCount).toBe(3);
    expect(res.questions[2].cviAudit?.manualReviewRequired).toBe(true);
    expect(res.questions[2].cviAudit?.manualDecision).toBe("pending");
    expect(res.cviSummary.passedCount).toBe(2);
    expect(res.cviSummary.manualReviewCount).toBe(1);
    expect(res.cviSummary.borrowedCount).toBe(0);
  });

  it("treats manually approved failed-CVI questions as passed and preserves them during re-audit", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const now = new Date().toISOString();
    const baseQuestions = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 4);

    // Câu 0: ban đầu failed (I-CVI 0.50) nhưng đã được Quản lý duyệt thủ công -> xem như CVI đạt
    // Câu 1: đang failed (chưa duyệt) -> chế độ phân chặng Web phải tự chạy lại câu này
    // Câu 2 & 3: đã đạt CVI chuẩn
    const mixedQuestions = [
      {
        ...baseQuestions[0],
        cviAudit: {
          iCvi: 0.5,
          passed: true,
          approvedExperts: 3,
          totalResponded: 6,
          coreAllApproved: false,
          status: "passed" as const,
          manualDecision: "accepted" as const,
          manualReviewRequired: false,
          expertScores: [],
          auditedAt: now,
        },
      },
      {
        ...baseQuestions[1],
        cviAudit: {
          iCvi: 0.67,
          passed: false,
          approvedExperts: 4,
          totalResponded: 6,
          coreAllApproved: false,
          status: "failed" as const,
          expertScores: [
            {
              expertId: "core_chief_nurse",
              expertName: "Điều dưỡng trưởng thực chiến",
              isCore: true,
              modelUsed: "qwen3" as const,
              score: 2 as const,
              evidence: "Cần cụ thể hơn bối cảnh phòng khám ngoại trú.",
            },
          ],
          auditedAt: now,
        },
      },
      ...baseQuestions.slice(2).map((q) => ({
        ...q,
        cviAudit: {
          iCvi: 1,
          passed: true,
          approvedExperts: 6,
          totalResponded: 6,
          coreAllApproved: true,
          status: "passed" as const,
          expertScores: [],
          auditedAt: now,
        },
      })),
    ];

    expect(isQuestionCviPassed(mixedQuestions[0])).toBe(true);
    expect(isQuestionCviPassed(mixedQuestions[1])).toBe(false);

    const summaryBefore = computeSurveyCviSummary(mixedQuestions);
    expect(summaryBefore.passedCount).toBe(3);
    expect(summaryBefore.manualAcceptedCount).toBe(1);
    expect(summaryBefore.failedCount).toBe(1);

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("THÔNG TIN CÂU HỎI CẦN VIẾT LẠI")) {
        return JSON.stringify([
          {
            domainCode: baseQuestions[1].domainCode,
            positionScope: baseQuestions[1].positionScope,
            positionName: baseQuestions[1].positionName,
            scenario: `${baseQuestions[1].scenario} [INCREMENTAL_RETRY_PASS]`,
            prompt: baseQuestions[1].prompt,
            sourceRef: baseQuestions[1].sourceRef,
            options: [1, 2, 3, 4, 5].map((lvl) => ({
              bennerLevel: lvl,
              text: `Phương án tinh chỉnh bậc ${lvl} cân bằng độ dài, sát thực hành ngoại trú và chuẩn SJT.`,
            })),
          },
        ]);
      }
      return JSON.stringify({
        evidence: "Đạt chuẩn I-CVI sau khi chạy lại.",
        score: 4,
        redTeamFlag: "",
      });
    });

    // Chế độ phân chặng Web (maxQuestionsPerCall: 3) vẫn phải chạy lại câu failed chứ không bỏ qua
    const res = await auditAndReplenishExistingSurvey(mixedQuestions, profile, plan, "2026-12-07", {
      transport,
      skipActivityLog: true,
      maxQuestionsPerCall: 3,
      targetTotalQuestions: 4,
      allowBorrowReplenish: false,
    });

    expect(res.questions[0].scenario).toBe(baseQuestions[0].scenario);
    expect(res.questions[0].cviAudit?.manualDecision).toBe("accepted");
    expect(res.cviSummary.passedCount).toBe(4);
    expect(res.cviSummary.failedCount).toBe(0);
    expect(res.cviSummary.manualAcceptedCount).toBe(1);
    expect(res.recommendedStatus).toBe("ready");
  });

  it("replenishes new survey questions to reach full 25-question quota after rejected questions are removed", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const now = new Date().toISOString();
    // Giả lập bộ đề bị loại bỏ 3 câu nên chỉ còn 22 câu đạt CVI (thiếu 3 câu so với định mức 25 câu)
    const shortPassedQuestions = buildFallbackQuestions(profile, plan, "2026-12-07")
      .slice(0, 22)
      .map((q) => ({
        ...q,
        cviAudit: {
          iCvi: 1,
          passed: true,
          approvedExperts: 6,
          totalResponded: 6,
          coreAllApproved: true,
          status: "passed" as const,
          expertScores: [],
          auditedAt: now,
        },
      }));

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.userPrompt.includes("1 câu duy nhất")) {
        return JSON.stringify({
          evidence: "Câu cấp bù mới đạt chuẩn thực tế ngoại trú.",
          score: 4,
          redTeamFlag: "",
        });
      }
      return null;
    });

    const res = await auditAndReplenishExistingSurvey(
      shortPassedQuestions,
      profile,
      plan,
      "2026-12-07",
      {
        transport,
        skipActivityLog: true,
        targetTotalQuestions: EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
        allowBorrowReplenish: true,
        allowAiReplenish: true,
      },
    );

    expect(res.questions).toHaveLength(EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT);
    expect(res.replenishedCount).toBeGreaterThanOrEqual(3);
    expect(res.cviSummary.passedCount).toBe(EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT);
    expect(res.cviSummary.meetsOfficialThreshold).toBe(true);
    expect(res.recommendedStatus).toBe("ready");
  });

  it("blocks CVI when Expert #6 scores <= 2 or returns blocking severity, while keeping advisory warnings passed", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const sampleQuestions = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 3);

    // Câu 0: 5 CG Pha 1 chấm 4, #6 chấm 2 (blocking) -> I-CVI 0.83 NHƯNG redTeamBlocked = true -> FAIL
    // Câu 1: 5 CG Pha 1 chấm 4, #6 chấm 3 với redTeamSeverity = "blocking" -> FAIL
    // Câu 2: 5 CG Pha 1 chấm 4, #6 chấm 3 với redTeamSeverity = "advisory" + flag nhẹ -> PASS (có lưu ý #6)
    const transport = createFakeLocalTier1Transport((req) => {
      const isRedTeam = req.systemPrompt.includes("Red-Team");
      const qIdx = sampleQuestions.findIndex((q) => req.userPrompt.includes(q.scenario));
      if (!isRedTeam) {
        return JSON.stringify({
          evidence: "Phù hợp thực hành ngoại trú.",
          score: 4,
        });
      }
      if (qIdx === 0) {
        return JSON.stringify({
          evidence: "Phương án B5 dài gấp đôi B1, lộ manh mối đáp án rõ rệt.",
          score: 2,
          redTeamFlag: "Cueing lộ đáp án rõ ở phương án B5.",
          redTeamSeverity: "blocking",
        });
      }
      if (qIdx === 1) {
        return JSON.stringify({
          evidence: "Diễn đạt thiên lệch mạnh về 1 phương án.",
          score: 3,
          redTeamFlag: "Thiên kiến dẫn dắt nghiêm trọng cần viết lại.",
          redTeamSeverity: "blocking",
        });
      }
      return JSON.stringify({
        evidence: "Cân bằng tốt, chỉ nên rút gọn nhẹ 1 phương án cho đồng đều.",
        score: 3,
        redTeamFlag: "Phương án B4 hơi dài hơn nhẹ khoảng 5 từ.",
        redTeamSeverity: "advisory",
      });
    });

    const result = await evaluateQuestionsWith6ExpertCvi(sampleQuestions, profile, {
      weekKey: "2026-12-07",
      transport,
      skipActivityLog: true,
    });

    const [q0, q1, q2] = result.auditedQuestions;
    expect(q0.cviAudit?.iCvi).toBe(0.83);
    expect(q0.cviAudit?.redTeamSeverity).toBe("blocking");
    expect(q0.cviAudit?.redTeamBlocked).toBe(true);
    expect(q0.cviAudit?.passed).toBe(false);
    expect(q0.cviAudit?.status).toBe("failed");

    expect(q1.cviAudit?.redTeamSeverity).toBe("blocking");
    expect(q1.cviAudit?.redTeamBlocked).toBe(true);
    expect(q1.cviAudit?.passed).toBe(false);

    expect(q2.cviAudit?.redTeamSeverity).toBe("advisory");
    expect(q2.cviAudit?.redTeamBlocked).toBe(false);
    expect(q2.cviAudit?.passed).toBe(true);
    expect(q2.cviAudit?.redTeamResolution).toBe("open");

    const summary = computeSurveyCviSummary(result.auditedQuestions);
    expect(summary.passedCount).toBe(1);
    expect(summary.failedCount).toBe(2);
    expect(summary.redTeamBlockedCount).toBe(2);
    expect(summary.redTeamAdvisoryCount).toBe(1);
  });

  it("infers legacy Expert #6 severity safely when redTeamSeverity is missing on older Sheets data", () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const [base0, base1] = buildFallbackQuestions(profile, plan, "2026-12-07").slice(0, 2);
    const now = new Date().toISOString();

    const legacyBlocked = {
      ...base0,
      redTeamFlag: "Cueing lộ đáp án",
      cviAudit: {
        iCvi: 0.83,
        passed: true,
        approvedExperts: 5,
        totalResponded: 6,
        coreAllApproved: true,
        status: "passed" as const,
        expertScores: [
          {
            expertId: "independent_red_team",
            expertName: "Red-Team",
            isCore: false,
            modelUsed: "gemma4" as const,
            score: 2 as const,
            evidence: "Lộ đáp án rõ",
          },
        ],
        auditedAt: now,
      },
    };
    const legacyAdvisory = {
      ...base1,
      redTeamFlag: "Góp ý rút gọn nhẹ 1 phương án",
      cviAudit: {
        iCvi: 1,
        passed: true,
        approvedExperts: 6,
        totalResponded: 6,
        coreAllApproved: true,
        status: "passed" as const,
        expertScores: [
          {
            expertId: "independent_red_team",
            expertName: "Red-Team",
            isCore: false,
            modelUsed: "gemma4" as const,
            score: 3 as const,
            evidence: "Ổn, góp ý nhẹ",
          },
        ],
        auditedAt: now,
      },
    };

    expect(resolveQuestionRedTeamSeverity(legacyBlocked)).toBe("blocking");
    expect(isQuestionRedTeamBlocked(legacyBlocked)).toBe(true);
    expect(resolveQuestionRedTeamSeverity(legacyAdvisory)).toBe("advisory");
    expect(isQuestionRedTeamBlocked(legacyAdvisory)).toBe(false);
  });

  it("rewrites an advisory Red-Team question preserving core scenario and marks it rewritten_cleared", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const base = buildFallbackQuestions(profile, plan, "2026-12-07")[0];
    const advisoryQuestion = {
      ...base,
      redTeamFlag: "Phương án B5 hơi dài hơn các phương án khác.",
      cviAudit: {
        iCvi: 1,
        passed: true,
        approvedExperts: 6,
        totalResponded: 6,
        coreAllApproved: true,
        status: "passed" as const,
        redTeamSeverity: "advisory" as const,
        redTeamBlocked: false,
        redTeamResolution: "open" as const,
        expertScores: [
          {
            expertId: "independent_red_team",
            expertName: "Red-Team",
            isCore: false,
            modelUsed: "gemma4" as const,
            score: 3 as const,
            evidence: "Hơi lệch độ dài phương án B5.",
          },
        ],
        auditedAt: new Date().toISOString(),
      },
    };

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.systemPrompt.includes("VIẾT LẠI câu chữ")) {
        return JSON.stringify([
          {
            domainCode: base.domainCode,
            positionScope: base.positionScope,
            positionName: base.positionName,
            scenario: base.scenario,
            prompt: base.prompt,
            sourceRef: base.sourceRef,
            options: base.options.map((o) => ({
              bennerLevel: o.bennerLevel,
              text: `${o.text.slice(0, 95)} (đã cân chỉnh đều độ dài).`,
            })),
          },
        ]);
      }
      return JSON.stringify({
        evidence: "Cân bằng độ dài và không còn dấu hiệu cueing.",
        score: 4,
        redTeamFlag: "",
        redTeamSeverity: "none",
      });
    });

    const res = await rewriteQuestionForRedTeamBias(advisoryQuestion, profile, "2026-12-07", {
      transport,
      maxRewriteAttempts: 1,
      skipActivityLog: true,
    });

    expect(res.cleared).toBe(true);
    expect(res.question.cviAudit?.passed).toBe(true);
    expect(res.question.cviAudit?.redTeamSeverity).toBe("none");
    expect(res.question.cviAudit?.redTeamResolution).toBe("rewritten_cleared");
    expect(res.question.redTeamFlag).toBeUndefined();
  });
});
