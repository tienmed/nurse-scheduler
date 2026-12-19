import { describe, expect, it } from "vitest";
import { buildPersonalReportInsights } from "@/lib/competency-ai";
import { redactPositionNamesForNurse } from "@/lib/competency-mentor-guidance";
import {
  buildCollectiveImpactBridge,
  buildCompanionJourneySummary,
  buildImmediateContributionSummary,
  buildPersonalGapMirror,
  buildPersonalProgressTimeline,
  buildPracticalTakeaways,
  buildScenarioReflections,
  buildWeeklyMissionBrief,
  resolveParticipantAudienceTone,
  sanitizeNurseFacingCopy,
} from "@/lib/competency-participant-value";
import type {
  CompetencyQuestion,
  CompetencyRadarScores,
  WeeklyTeamEvaluationReport,
} from "@/lib/types";

const SAMPLE_RADAR: CompetencyRadarScores = {
  C1: 3.4,
  C2: 2.9,
  C3: 3.2,
  P1: 3.8,
  P2: 2.7,
  P3: 3.1,
};

describe("competency-participant-value", () => {
  it("phân loại đúng 3 nhóm ngữ điệu (internal, san_phu, external_general)", () => {
    expect(
      resolveParticipantAudienceTone({
        isExternal: false,
        primaryPositionName: "Phòng khám Nội",
      }),
    ).toBe("internal");

    expect(
      resolveParticipantAudienceTone({
        isExternal: true,
        primaryPositionName: "Nữ hộ sinh / Sản - Phụ khoa Ngoại trú",
        primaryPositionGroup: "san_phu",
      }),
    ).toBe("san_phu");

    expect(
      resolveParticipantAudienceTone({
        isExternal: true,
        primaryPositionName: "Điều dưỡng Tổng quát",
        primaryPositionGroup: "dieu_duong_tong_quat",
      }),
    ).toBe("external_general");
  });

  it("chặn tuyệt đối câu chữ rò rỉ điểm số, bậc Benner hoặc 6 chuyên gia", () => {
    expect(sanitizeNurseFacingCopy("Bạn đạt bậc 4 Benner và điểm 4.2/5")).toBe("");
    expect(sanitizeNurseFacingCopy("Hội đồng 6 chuyên gia đánh giá rất tốt")).toBe("");
    expect(
      sanitizeNurseFacingCopy("Chủ động cập nhật tiến độ cho người bệnh khi khu chờ đông khách."),
    ).toContain("Chủ động cập nhật");
  });

  it("dựng WeeklyMissionBrief 3 dòng gọn theo nhóm đối tượng và bối cảnh kỳ trước", () => {
    const mission = buildWeeklyMissionBrief({
      audienceTone: "internal",
      primaryPositionName: "Đo sinh hiệu",
      adjacentPositionNames: ["Phòng cấp cứu", "Đo ECG"],
      questions: [
        { domainCode: "P1", positionScope: "primary", positionName: "Đo sinh hiệu" },
        { domainCode: "P2", positionScope: "adjacent", positionName: "Đo ECG" },
        { domainCode: "C1", positionScope: "primary", positionName: "Đo sinh hiệu" },
      ],
      completedWeeksCount: 2,
      prevMissingDomains: ["P3"],
      cskhFocus: true,
      bhytFocus: true,
    });

    expect(mission).not.toBeNull();
    expect(mission?.themeLine).not.toContain("Đo sinh hiệu");
    expect(mission?.themeLine).not.toContain("Đo ECG");
    expect(mission?.focusTags.join(" ")).not.toContain("Đo sinh hiệu");
    expect(mission?.themeLine).toContain("BHYT");
    expect(mission?.continuityLine).toContain("an toàn");
    expect(mission?.takeawayLine).toContain("2–3 mẹo");
    expect(mission?.focusTags.length).toBeLessThanOrEqual(3);
  });

  it("không làm lộ tên vị trí việc làm cụ thể trong báo cáo cá nhân, 6 Mentor và dữ liệu cũ đã lưu", () => {
    const insights = buildPersonalReportInsights({
      staffName: "Nguyễn Thị Lan",
      primaryPositionName: "Nhập liệu KSK",
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "C2", "C3", "P1", "P2"],
      missingDomains: ["P3"],
      answeredCount: 20,
      totalQuestions: 25,
      isDraft: false,
    });

    const allNurseText = [
      ...insights.highlights,
      insights.instantNarrativeNurse,
      insights.sixExpertMentors.introNote,
      ...insights.sixExpertMentors.mentors.flatMap((m) => [m.observation, m.nextStep, m.projectLink]),
    ].join(" ");
    expect(allNurseText).not.toContain("Nhập liệu KSK");

    const redactedLegacy = redactPositionNamesForNurse(
      "Điểm sáng bước đầu: Nổi bật ở khía cạnh giao tiếp & phối hợp đồng nghiệp tại vị trí Nhập liệu KSK.",
      ["Nhập liệu KSK"],
    );
    expect(redactedLegacy).toBe(
      "Điểm sáng bước đầu: Nổi bật ở khía cạnh giao tiếp & phối hợp đồng nghiệp.",
    );
  });

  it("dựng PracticalTakeaways lai 2 tầng: ưu tiên AI sạch và tự rơi về Tầng 1 nếu AI bị rò rỉ hoặc trống", () => {
    const aiClean = buildPracticalTakeaways({
      audienceTone: "internal",
      primaryPositionName: "Tiếp nhận",
      adjacentPositionNames: ["Thu ngân"],
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "C2", "C3", "P1", "P2", "P3"],
      aiTakeaways: [
        "Khi bàn tiếp nhận đông khách, chủ động báo ước lượng thời gian chờ ngay lúc nhận phiếu giúp người bệnh yên tâm hơn.",
        "Trước khi chuyển khách sang khu đo sinh hiệu, dặn rõ lối đi và giấy tờ cần mang để tránh quay lại hỏi nhiều lần.",
      ],
    });
    expect(aiClean).toHaveLength(2);
    expect(aiClean.every((t) => t.source === "ai")).toBe(true);

    const fallbackFromLeakedAi = buildPracticalTakeaways({
      audienceTone: "san_phu",
      primaryPositionName: "Sản - Phụ khoa",
      adjacentPositionNames: [],
      currentRadar: SAMPLE_RADAR,
      prevRadar: null,
      coveredDomains: ["C1", "P1", "P3"],
      aiTakeaways: ["Bạn đạt bậc 3 Benner nên hãy cố gắng đạt điểm 4 ở tuần tới."],
    });
    expect(fallbackFromLeakedAi.length).toBeGreaterThanOrEqual(2);
    expect(fallbackFromLeakedAi.every((t) => t.source === "instant")).toBe(true);
    expect(fallbackFromLeakedAi.some((t) => /benner|bậc\s*[1-5]/i.test(t.tip))).toBe(false);
  });

  it("dựng ImmediateContributionSummary ghi nhận đúng góp ý ẩn danh và phản hồi lý do bỏ qua", () => {
    const contrib = buildImmediateContributionSummary({
      audienceTone: "internal",
      answeredCount: 24,
      totalQuestions: 25,
      primaryPositionName: "Phòng Siêu âm",
      skipReasonsCount: 1,
      hasAnonymousFeedback: true,
      isTrialMode: false,
    });

    expect(contrib).not.toBeNull();
    expect(contrib?.items.some((s) => s.includes("24 góc nhìn thực tế"))).toBe(true);
    expect(contrib?.items.some((s) => s.includes("1 phản hồi nhanh"))).toBe(true);
    expect(contrib?.items.some((s) => s.includes("Hộp thư lắng nghe"))).toBe(true);
  });

  it("dựng CollectiveImpactBridge từ Báo cáo Tập thể thứ Hai và CompanionJourneySummary 4 mốc 1/4/8/12", () => {
    const mockTeamReport: WeeklyTeamEvaluationReport = {
      id: "weekly-team-2026-12-07",
      weekKey: "2026-12-07",
      weekLabel: "07/12/2026 – 13/12/2026",
      generatedAt: "2026-12-14T00:15:00+07:00",
      generatedAtVn: "14/12/2026 00:15",
      generatedBy: "ai-local",
      projectWeekNumber: 3,
      participationHeadline: {
        participationRate: 84,
        participatedCount: 21,
        totalTargetStaff: 25,
        trendText: "Tập thể giữ nhịp đồng hành ổn định.",
      },
      collectiveStrengths: ["Chủ động hỗ trợ giờ cao điểm"],
      projectValueHighlights: ["Ghi nhận rõ điểm nghẽn điều phối giờ cao điểm để hỗ trợ kịp thời."],
      domainTrendSummary: [],
      upcomingSupportFocus: [
        "Tăng cường mẫu câu giải thích rõ ràng khi khách chờ cận lâm sàng giờ cao điểm.",
      ],
      anonymousListeningNote: "Đã tiếp nhận 4 góp ý ẩn danh về quy trình gọi loa khu chờ.",
      teamNarrative: "Tập thể đồng hành tích cực.",
    };

    const bridge = buildCollectiveImpactBridge(mockTeamReport);
    expect(bridge).not.toBeNull();
    expect(bridge?.participationRate).toBe(84);
    expect(bridge?.youSaidWeDidItems.length).toBeGreaterThanOrEqual(1);
    expect(bridge?.listeningNote).toContain("4 góp ý ẩn danh");

    const journey = buildCompanionJourneySummary({
      audienceTone: "internal",
      completedWeeksCount: 4,
      totalScenariosReflected: 96,
      primaryPositionName: "Phòng khám Nội",
      adjacentPositionNames: ["Phòng khám Ngoại"],
      weakDomains: ["P2", "C2"],
    });
    expect(journey.milestones.map((m) => m.targetWeeks)).toEqual([1, 4, 8, 12]);
    expect(journey.milestones[0].reached).toBe(true);
    expect(journey.milestones[1].reached).toBe(true);
    expect(journey.milestones[2].reached).toBe(false);
    expect(journey.nextWeekInvitation).toContain("Hẹn gặp bạn cuối tuần tới");
  });

  it("dựng PersonalGapMirror chỉ rõ điểm vững, 1-2 khoảng trống ưu tiên & lợi ích cá nhân mà không lộ điểm số hay tên vị trí", () => {
    const mirror = buildPersonalGapMirror({
      audienceTone: "internal",
      currentRadar: SAMPLE_RADAR,
      prevRadar: { C1: 3.1, C2: 2.9, C3: 3.0, P1: 3.6, P2: 2.8, P3: 3.1 },
      coveredDomains: ["C1", "C2", "C3", "P1", "P2", "P3"],
      missingDomains: [],
      positionsToRedact: ["Phòng khám Nội", "Phòng Siêu âm"],
    });

    expect(mirror).not.toBeNull();
    expect(mirror?.strengths.map((s) => s.domainCode)).toEqual(["P1", "C1"]);
    expect(mirror?.priorityGapDomains).toEqual(["P2", "C2"]);
    expect(mirror?.priorityGaps).toHaveLength(2);
    expect(mirror?.priorityGaps[0].personalBenefit.length).toBeGreaterThan(20);
    expect(mirror?.priorityGaps[0].nextWeekAction.length).toBeGreaterThan(20);

    const joined = [
      mirror?.summaryLine,
      ...(mirror?.strengths.map((s) => s.strengthSignal) || []),
      ...(mirror?.priorityGaps.flatMap((g) => [g.gapSignal, g.personalBenefit, g.nextWeekAction]) ||
        []),
    ].join(" ");
    expect(joined).not.toMatch(/benner|bậc\s*[1-5]|điểm\s*\d|\d\.\d/i);
    expect(joined).not.toContain("Phòng khám Nội");
  });

  it("dựng ScenarioReflections rút 2-3 tình huống có khoảng mở rộng nhất, không lộ bennerLevel và bỏ qua câu chưa trả lời", () => {
    const makeQuestion = (
      index: number,
      domainCode: CompetencyQuestion["domainCode"],
      scenario: string,
    ): CompetencyQuestion => ({
      id: `q-${domainCode}`,
      index,
      domainCode,
      positionScope: "primary",
      positionName: "Phòng khám Nội",
      scenario,
      prompt: "Bạn xử lý thế nào?",
      sourceRef: "Thực hành ngoại trú",
      options: [
        { id: "a", text: "Chờ người bệnh hỏi lại rồi mới giải thích ngắn gọn.", bennerLevel: 2 },
        { id: "b", text: "Giải thích quy trình khi người bệnh bước vào phòng.", bennerLevel: 3 },
        {
          id: "c",
          text: "Chủ động cập nhật tiến độ chờ sớm, dặn rõ giấy tờ cần mang và hẹn khung giờ ước lượng.",
          bennerLevel: 5,
        },
      ],
    });

    const questions: CompetencyQuestion[] = [
      makeQuestion(0, "P2", "Khách cần chuyển từ Phòng khám Nội sang khu siêu âm vào giờ đông."),
      makeQuestion(1, "C1", "Người bệnh chờ lấy kết quả lâu bắt đầu sốt ruột tại khu chờ."),
      makeQuestion(2, "P1", "Hồ sơ chỉ định có mục cần kiểm tra lại trước khi thực hiện."),
    ];

    const reflections = buildScenarioReflections({
      audienceTone: "internal",
      questions,
      responses: [
        { questionIndex: 0, selectedOptionId: "a", bennerLevel: 2 },
        { questionIndex: 1, selectedOptionId: "b", bennerLevel: 3 },
        // Câu 2 đã chọn mức sâu nhất → không bị đẩy vào danh sách nhìn lại
        { questionIndex: 2, selectedOptionId: "c", bennerLevel: 5 },
      ],
      priorityGapDomains: ["P2"],
      positionsToRedact: ["Phòng khám Nội"],
    });

    expect(reflections).toHaveLength(2);
    expect(reflections[0].domainCode).toBe("P2");
    expect(reflections[0].scenarioSnippet).not.toContain("Phòng khám Nội");
    expect(reflections[0].broaderAngle).toContain("Chủ động cập nhật tiến độ");
    expect(reflections.map((r) => `${r.yourApproach} ${r.broaderAngle} ${r.whyItHelpsYou}`).join(" "))
      .not.toMatch(/benner|bậc\s*[1-5]|điểm\s*\d/i);
  });

  it("dựng PersonalProgressTimeline định tính qua nhiều tuần với chuỗi chấm và xu hướng rõ ràng", () => {
    const timeline = buildPersonalProgressTimeline({
      summariesChronological: [
        {
          weekKey: "2026-12-07",
          radar: { C1: 2.7, C2: 2.6, C3: 3.0, P1: 3.4, P2: 2.5, P3: 3.1 },
        },
        {
          weekKey: "2026-12-14",
          radar: { C1: 3.3, C2: 2.7, C3: 3.1, P1: 3.7, P2: 2.6, P3: 3.2 },
        },
      ],
    });

    expect(timeline).not.toBeNull();
    expect(timeline?.weeksTrackedCount).toBe(2);
    expect(timeline?.firstWeekLabel).toBe("07/12");
    expect(timeline?.latestWeekLabel).toBe("14/12");
    expect(timeline?.mostExpandedDomainLabel).toContain("Giao tiếp");
    expect(timeline?.headlineChange).toContain("Qua 2 kỳ");
    expect(timeline?.headlineChange).not.toMatch(/benner|bậc\s*[1-5]|điểm\s*\d|\d\.\d/i);

    const c1Row = timeline?.domains.find((d) => d.domainCode === "C1");
    expect(c1Row?.trend).toBe("up");
    expect(c1Row?.weekDots).toHaveLength(2);
    expect(c1Row?.weekDots[0].level).toBe("needs_focus");
    expect(c1Row?.weekDots[1].level).toBe("growing");
  });
});
