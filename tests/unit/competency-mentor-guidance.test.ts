import { describe, expect, it } from "vitest";
import {
  buildMentorChatPrompts,
  buildSixExpertMentorGuidance,
  generateMentorChatFallbackReply,
  resolveMentorChatTarget,
  sanitizeMentorTextForNurse,
} from "@/lib/competency-mentor-guidance";
import { buildPersonalReportInsights } from "@/lib/competency-ai";
import type {
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  IndividualExpertPanelReport,
} from "@/lib/types";

const FORBIDDEN_SCORE_OR_BENNER_REGEX =
  /(bậc\s*[1-5]|benner\s*level|level\s*[1-5]|\b\d+(?:[.,]\d+)?\s*\/\s*[45]\b|adaptabilityTargets|sustainabilityTargets|needsDirectObservation|\bHS-[A-Z0-9]{3,10}\b)/i;

const FORBIDDEN_CLICHE_REGEX =
  /(cảm ơn bạn đã chia sẻ|nhiều dư địa thú vị|nền tảng an toàn để bạn tiến xa|đóng góp thiết thực nhất|không phải để chấm điểm,\s*mà giúp|—)/i;

const SAMPLE_RADAR: CompetencyRadarScores = {
  C1: 3.6,
  C2: 3.2,
  C3: 2.9,
  P1: 3.8,
  P2: 2.7,
  P3: 3.4,
};

function createMockPanelEvaluation(): IndividualExpertPanelReport {
  return {
    id: "eval-2026-04-13-st1",
    surveyId: "surv-2026-04-13-st1",
    weekKey: "2026-04-13",
    staffId: "st1",
    staffName: "Nguyễn Thị Lan",
    primaryPositionName: "Phòng khám Nội",
    answeredCount: 24,
    totalQuestions: 24,
    evaluationMode: "blind_6_independent_initial",
    status: "completed",
    consensusStatus: "reached",
    respondedCount: 6,
    totalExperts: 6,
    missingExpertIds: [],
    medianBenner: 3.5,
    minBenner: 3,
    maxBenner: 4,
    spread: 1,
    agreedCount: 6,
    consensusPercent: 100,
    needsDirectObservation: false,
    opinions: [
      {
        expertId: "clinical_outpatient_auditor",
        expertName: "Kiểm định viên Thực hành Điều dưỡng Ngoại trú",
        assessedBennerLevel: 4,
        strength:
          "Đạt Bậc 4 (3.8/5) trong phối hợp bàn giao ca sáng - chiều tại Phòng khám Nội, xử lý tình huống mạch lạc.",
        gap: "Cần chú ý thêm khâu dự phòng quá tải.",
        nextWeekAction:
          "Tiếp tục giữ nhịp bàn giao cuối ca sáng rõ ràng và chủ động kiểm tra lịch hẹn đầu buổi chiều.",
      },
      {
        expertId: "healthcare_legal_auditor",
        expertName: "Chuyên gia Pháp lý Y tế & Phạm vi Hành nghề",
        assessedBennerLevel: 3,
        strength:
          "Ở Benner level 3, nhân sự tuân thủ tốt phạm vi hành nghề điều dưỡng và đối chiếu chỉ định HIS/BHYT rõ ràng.",
        gap: "Cần ôn thêm quy trình lưu trữ.",
        nextWeekAction:
          "Duy trì thói quen rà soát kỹ tiền sử dị ứng và đối chiếu chỉ định trước khi hướng dẫn người bệnh.",
      },
      {
        expertId: "psychometric_benner_scholar",
        expertName: "Chuyên gia Đo lường Giáo dục Y khoa & Khung Patricia Benner",
        assessedBennerLevel: 3,
        strength:
          "Điểm 3.5/5 cho thấy tư duy lập luận lâm sàng ổn định trên nhiều miền năng lực.",
        gap: "Chưa đều ở miền P2.",
        nextWeekAction:
          "Mỗi tuần dành 15 phút đọc thêm 1 tình huống EBP gắn với thực tế phòng khám.",
      },
      {
        expertId: "patient_safety_qa_auditor",
        expertName: "Kiểm định viên QLCL & An toàn Người bệnh (IPSG/JCI)",
        assessedBennerLevel: 4,
        strength:
          "Chủ động nhận diện sớm nguy cơ an toàn người bệnh với đồng thuận 100% và I-CVI 0.95.",
        gap: "Chưa ghi nhận thêm.",
        nextWeekAction:
          "Ghi nhận lại 1 điểm nhỏ có thể tối ưu trong khâu hướng dẫn người bệnh sau khám.",
      },
      {
        expertId: "org_psych_comm_specialist",
        expertName: "Chuyên gia Tâm lý Tổ chức & Giao tiếp Y khoa",
        assessedBennerLevel: 4,
        strength:
          "Thể hiện sự thấu cảm và bình tĩnh khi giải thích cho người bệnh đang lo lắng.",
        gap: "Không đáng kể.",
        nextWeekAction:
          "Tiếp tục áp dụng kiểm tra mức độ hiểu của người bệnh bằng câu hỏi mở nhẹ nhàng.",
      },
      {
        expertId: "independent_red_team",
        expertName: "Chuyên gia Phản biện Độc lập",
        assessedBennerLevel: 3,
        strength:
          "Bậc 3 trên adaptabilityTargets và sustainabilityTargets cho thấy tiềm năng phát triển bền vững.",
        gap: "Cần mở rộng phối hợp liên phòng.",
        nextWeekAction:
          "Chủ động trao đổi kinh nghiệm phối hợp với phòng khám cùng khu vực trong tháng tới.",
      },
    ],
    disagreementSynthesis: null,
    formattedManagerSummary: "",
    modelsUsed: { qwen3: 3, gemma4: 3 },
    blindingVerified: true,
    evaluatedAt: "2026-04-13T10:00:00.000Z",
    evaluatedAtVn: "13/04/2026 17:00:00",
  };
}

describe("competency-mentor-guidance", () => {
  it("trả đủ 6 Mentor sớm ngay từ khi mới trả lời >= 1 câu (in_progress, chưa có panelEvaluation)", () => {
    const insights = buildPersonalReportInsights({
      staffName: "Trần Minh Anh",
      primaryPositionName: "Phòng khám Nội",
      primaryGroup: "phong_kham",
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "P1"],
      missingDomains: ["C2", "C3", "P2", "P3"],
      answeredCount: 2,
      totalQuestions: 24,
      isDraft: true,
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng ngoại trú vững chuyên môn và nhân văn",
        phaseFocus: "Củng cố giao tiếp và thực hành an toàn tại vị trí chính",
      },
      panelEvaluation: null,
    });

    expect(insights.sixExpertMentors.mode).toBe("early_roadmap");
    expect(insights.sixExpertMentors.panelRespondedCount).toBe(0);
    expect(insights.sixExpertMentors.mentors).toHaveLength(6);

    const allText = [
      insights.sixExpertMentors.introNote,
      ...insights.sixExpertMentors.mentors.flatMap((m) => [
        m.mentorName,
        m.mentorRole,
        m.observation,
        m.nextStep,
        m.projectLink,
      ]),
    ].join(" ");

    expect(allText).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
  });

  it("chuyển hóa đủ 6 Mentor từ panelEvaluation và lọc sạch 100% điểm số / bậc Benner / cấu hình nội bộ", () => {
    const guidance = buildSixExpertMentorGuidance({
      staffName: "Nguyễn Thị Lan",
      primaryPositionName: "Phòng khám Nội",
      primaryGroup: "phong_kham",
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "C2", "C3", "P1", "P2", "P3"],
      missingDomains: [],
      answeredCount: 24,
      totalQuestions: 24,
      panelEvaluation: createMockPanelEvaluation(),
    });

    expect(guidance.mode).toBe("panel_enriched");
    expect(guidance.panelRespondedCount).toBe(6);
    expect(guidance.mentors).toHaveLength(6);
    expect(guidance.mentors.every((m) => m.source === "panel_ai")).toBe(true);

    const joined = [
      guidance.introNote,
      ...guidance.mentors.flatMap((m) => [
        m.observation,
        m.selfReflection,
        m.nextStep,
        m.projectLink || "",
      ]),
    ].join("\n");

    expect(joined).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
    expect(joined).not.toMatch(/I-?CVI|đồng thuận\s*100%/i);
    expect(joined).not.toMatch(FORBIDDEN_CLICHE_REGEX);
    // Tất cả 6 mentor đều có selfReflection cụ thể (kể cả khi gap của AI ghi "Không đáng kể." thì fallback tự thay thế)
    expect(guidance.mentors.every((m) => m.selfReflection.length >= 25)).toBe(true);
    expect(guidance.mentors.every((m) => m.selfReflection !== "Không đáng kể.")).toBe(true);
    expect(guidance.mentors[0].selfReflection).toContain("dự phòng quá tải");
    expect(guidance.mentors.every((m) => !m.projectLink)).toBe(true);
  });

  it("tôn trọng tuyệt đối ranh giới nhóm ngoài PK (dieu_duong_tong_quat, san_phu): 0 nhắc HIS/BHYT", () => {
    const panelWithInternalTerms = createMockPanelEvaluation();

    for (const cfg of [
      {
        group: "dieu_duong_tong_quat",
        pos: "Điều dưỡng Tổng quát (Ngoài PK)",
      },
      {
        group: "san_phu",
        pos: "Sản - Phụ khoa Ngoại trú",
      },
    ]) {
      const guidance = buildSixExpertMentorGuidance({
        staffName: "Nguyễn Thị Kiều Trang",
        primaryPositionName: cfg.pos,
        primaryGroup: cfg.group,
        isExternal: true,
        currentRadar: SAMPLE_RADAR,
        prevRadar: null,
        coveredDomains: ["C1", "P1"],
        missingDomains: ["C2", "C3", "P2", "P3"],
        answeredCount: 4,
        totalQuestions: 24,
        panelEvaluation: panelWithInternalTerms,
      });

      expect(guidance.mentors).toHaveLength(6);
      const allText = [
        guidance.introNote,
        ...guidance.mentors.flatMap((m) => [
          m.observation,
          m.nextStep,
          m.projectLink,
        ]),
      ].join(" ");

      expect(allText).not.toMatch(/\b(HIS|BHYT|BHXH)\b/i);
      expect(allText).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
    }
  });

  it("tôn trọng ranh giới Phòng KHNV: không gán thủ thuật lâm sàng trực tiếp", () => {
    const guidance = buildSixExpertMentorGuidance({
      staffName: "Lê Thu Hà",
      primaryPositionName: "Phòng KHNV",
      primaryGroup: "khnv",
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "C2", "C3", "P1"],
      missingDomains: ["P2", "P3"],
      answeredCount: 10,
      totalQuestions: 24,
    });

    const joined = guidance.mentors
      .map((m) => `${m.observation} ${m.nextStep}`)
      .join(" ");
    expect(joined).not.toMatch(/tiêm thuốc|đo sinh hiệu|thay băng|lấy máu/i);
    expect(joined).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
  });

  it("helper hội thoại Mentor (fallback + sanitizer) trả lời đúng vai trò, không lộ điểm/bậc Benner và giữ ranh giới ngoài PK", () => {
    const targetEbp = resolveMentorChatTarget("expert_3");
    expect(targetEbp.mentorName).toBe("Chuyên gia Đo lường & Giáo dục Y khoa");

    const replyEbp = generateMentorChatFallbackReply({
      target: targetEbp,
      staffName: "Minh Thư",
      primaryPositionName: "Điều dưỡng Tổng quát (Ngoài PK)",
      primaryGroup: "dieu_duong_tong_quat",
      missingDomains: ["P2"],
      message: "Em muốn học EBP mỗi tuần 15 phút thì bắt đầu từ đâu?",
    });

    expect(replyEbp).toContain("15 phút");
    expect(replyEbp).not.toMatch(/\b(HIS|BHYT|BHXH)\b/i);
    expect(replyEbp).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);

    const targetAll = resolveMentorChatTarget("all");
    const replyAll = generateMentorChatFallbackReply({
      target: targetAll,
      staffName: "Kiều Trang",
      primaryPositionName: "Sản - Phụ khoa Ngoại trú",
      primaryGroup: "san_phu",
      message: "Em muốn chuẩn bị tốt hơn cho lộ trình phát triển cá nhân.",
    });

    expect(replyAll).toContain("6 Mentor");
    expect(replyAll).not.toMatch(/\b(HIS|BHYT|BHXH)\b/i);
    expect(replyAll).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);

    const sanitized = sanitizeMentorTextForNurse(
      "Nhân sự đạt Bậc 3 (3.5/5, Benner level 3) trên HIS/BHYT và adaptabilityTargets.",
      { stripInternalClinicTerms: true },
    );
    expect(sanitized).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
    expect(sanitized).not.toMatch(/\b(HIS|BHYT)\b/i);
  });

  it("áp dụng chuẩn authentic-voice-writer cho prompt chat Mentor và bóc sạch Markdown / ký tự ẩn trong khi giữ xuống dòng", () => {
    const target = resolveMentorChatTarget("expert_1");
    const { systemPrompt } = buildMentorChatPrompts({
      target,
      staffName: "Tiến",
      primaryPositionName: "Phòng khám Dị ứng - Miễn dịch",
      primaryGroup: "phong_kham",
      coveredDomains: ["C1", "P1"],
      missingDomains: ["C2"],
      message: "Làm sao rèn phản xạ tốt hơn ở vị trí hiện tại?",
    });

    expect(systemPrompt).toContain("WP:AISIGNS");
    expect(systemPrompt).toContain("CẤM dùng cú pháp Markdown");
    expect(systemPrompt).toContain("Problem-First");

    const cleaned = sanitizeMentorTextForNurse(
      "### Gợi ý\n\n**Bước đầu:**\u200B Quan sát\u00A0kỹ tình huống.\n\n**Bước sau:** Trao đổi nhanh với đồng nghiệp.",
      { preserveParagraphs: true },
    );
    expect(cleaned).not.toContain("**");
    expect(cleaned).not.toContain("###");
    expect(cleaned).not.toMatch(/[\u200B\u00A0\uFEFF]/);
    expect(cleaned).toContain("\n\n");

    const fallback = generateMentorChatFallbackReply({
      target,
      staffName: "Tiến",
      primaryPositionName: "Phòng khám Dị ứng - Miễn dịch",
      primaryGroup: "phong_kham",
      message: "Làm sao rèn phản xạ tốt hơn ở vị trí hiện tại?",
    });
    expect(fallback).toContain("\n\n");
    expect(fallback).not.toContain("**");
    expect(fallback).not.toMatch(/câu hỏi rất hay|dưới đây là/i);
  });

  it("neo trực tiếp vào tình huống thực tế từ bài làm (questions + responses) và không dùng câu sáo rỗng", () => {
    const sampleQuestions: CompetencyQuestion[] = [
      {
        id: "q-0",
        index: 0,
        domainCode: "C1",
        positionScope: "primary",
        positionName: "Phòng khám Nội",
        scenario:
          "Tại Phòng khám Nội, người bệnh lớn tuổi mang 2 toa thuốc cũ có thuốc trùng hoạt chất nhưng đang vội về.",
        prompt: "Bạn xử lý thế nào?",
        sourceRef: "IPSG 3",
        options: [
          { id: "a", text: "Đưa toa mới và dặn về uống theo đơn bác sĩ vừa kê.", bennerLevel: 2 },
          { id: "b", text: "Mời ngồi lại 2 phút, rà trùng hoạt chất và báo bác sĩ xác nhận trước khi hướng dẫn.", bennerLevel: 5 },
        ],
      },
      {
        id: "q-1",
        index: 1,
        domainCode: "P1",
        positionScope: "primary",
        positionName: "Phòng khám Nội",
        scenario:
          "Người nhà sốt ruột gõ cửa hỏi vì sao người đến sau lại được gọi vào trước trong giờ cao điểm.",
        prompt: "Bạn phản hồi thế nào?",
        sourceRef: "AIDET",
        options: [
          { id: "a", text: "Nói ngắn gọn là hệ thống gọi theo ưu tiên rồi mời ra ngoài chờ tiếp.", bennerLevel: 2 },
          { id: "b", text: "Giải thích bình tĩnh lý do ưu tiên ca mệt và báo mốc thời gian dự kiến gọi lượt kế.", bennerLevel: 5 },
        ],
      },
    ];

    const sampleResponses: CompetencyResponse[] = [
      {
        id: "r1",
        surveyId: "s1",
        weekKey: "2026-12-14",
        staffId: "st1",
        questionIndex: 0,
        domainCode: "C1",
        positionScope: "primary",
        selectedOptionId: "b",
        bennerLevel: 5,
        sourceRef: "IPSG 3",
        answeredAt: "2026-12-19T08:00:00.000Z",
      },
      {
        id: "r2",
        surveyId: "s1",
        weekKey: "2026-12-14",
        staffId: "st1",
        questionIndex: 1,
        domainCode: "P1",
        positionScope: "primary",
        selectedOptionId: "a",
        bennerLevel: 2,
        sourceRef: "AIDET",
        answeredAt: "2026-12-19T08:01:00.000Z",
      },
    ];

    const guidance = buildSixExpertMentorGuidance({
      staffName: "Nguyễn Thị Lan",
      primaryPositionName: "Phòng khám Nội",
      primaryGroup: "phong_kham",
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "P1"],
      missingDomains: ["C2", "C3", "P2", "P3"],
      answeredCount: 2,
      totalQuestions: 24,
      questions: sampleQuestions,
      responses: sampleResponses,
    });

    const allText = [
      guidance.introNote,
      ...guidance.mentors.flatMap((m) => [m.observation, m.selfReflection, m.nextStep]),
    ].join("\n");

    expect(allText).toContain("trùng hoạt chất");
    expect(allText).toContain("gõ cửa hỏi");
    expect(allText).not.toContain("Phòng khám Nội");
    expect(allText).not.toMatch(FORBIDDEN_SCORE_OR_BENNER_REGEX);
    expect(allText).not.toMatch(FORBIDDEN_CLICHE_REGEX);
    expect(guidance.mentors.every((m) => m.selfReflection.length >= 25)).toBe(true);
  });
});
