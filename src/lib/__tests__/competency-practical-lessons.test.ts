import { describe, expect, it } from "vitest";
import {
  annotateQuestionsWithPracticalLessons,
  buildPracticalLessonsPdcaExportMarkdown,
  buildProjectWideDisagreementRemediations,
  createManualPracticalLessonItem,
  migrateLegacyHotspotsIntoRegistry,
  selectActivePracticalLessonsForParticipant,
  synthesizePracticalLessonsFromExpertEvaluations,
} from "@/lib/competency-practical-lessons";
import { detectTheoreticalOrFictionalOptionFlags } from "@/lib/competency-ai";
import { stripBennerLevels } from "@/lib/competency-framework";
import {
  getPracticalLessonsRegistry,
  loadCompetencySnapshot,
  markPracticalLessonsAppliedForWeek,
  savePracticalLessonsRegistry,
  saveWeeklyHotspots,
} from "@/lib/competency-store";
import { createSheetDocumentStore } from "@/lib/sheet-document-store";
import { createMemorySheetTransport } from "@/lib/sheet-transport";
import type {
  CompetencyQuestion,
  IndividualExpertPanelReport,
  WeeklyOwnerEvaluationReport,
} from "@/lib/types";

function makeSampleEvaluation(
  overrides?: Partial<IndividualExpertPanelReport>,
): IndividualExpertPanelReport {
  return {
    id: "eval-panel-2026-12-07-staff-1",
    surveyId: "cs-2026-12-07-staff-1",
    weekKey: "2026-12-07",
    staffId: "staff-1",
    staffName: "Nguyễn Thị An",
    primaryPositionName: "Phòng khám Nội",
    answeredCount: 25,
    totalQuestions: 25,
    evaluationMode: "blind_6_independent_initial",
    status: "completed",
    consensusStatus: "not_reached",
    respondedCount: 6,
    totalExperts: 6,
    missingExpertIds: [],
    medianBenner: 2.5,
    minBenner: 2,
    maxBenner: 4,
    spread: 2,
    agreedCount: 3,
    consensusPercent: 50,
    needsDirectObservation: true,
    opinions: [
      {
        expertId: "head_nurse",
        expertName: "Điều dưỡng trưởng ngoại trú",
        assessedBennerLevel: 2,
        strength: "Giao tiếp nhẹ nhàng với người bệnh lớn tuổi.",
        gap: "Chưa chủ động rà soát tiền sử dị ứng thuốc và bàn giao ca sáng-chiều khi bệnh nhân chờ kết quả CLS.",
        identifiedRisk: "Nguy cơ bỏ sót tương tác thuốc và chậm xử trí bệnh nhân chờ lâu.",
        nextWeekAction: "Thực hành tình huống rà soát đơn thuốc dị ứng và bàn giao ca chuẩn SBAR.",
      },
      {
        expertId: "doctor_khnv",
        expertName: "Bác sĩ Phòng KHNV",
        assessedBennerLevel: 3,
        strength: "Nắm cơ bản quy trình BHYT.",
        gap: "Cần tăng cường kiểm tra giấy chứng nhận nghỉ việc hưởng BHXH trước khi trả người bệnh.",
        identifiedRisk: "Dễ phải nhập và in lại chứng từ BHXH.",
        nextWeekAction: "Luyện tình huống kiểm soát sai sót chứng từ BHYT/BHXH trước khi kết thúc khám.",
      },
    ],
    disagreementSynthesis: {
      summary: "Chuyên gia đánh giá phân kỳ giữa năng lực giao tiếp tốt và rà soát an toàn thuốc.",
      divergencePoints: [
        "Phân kỳ ở mức độ chủ động xử trí khi phát hiện nghi ngờ tương tác thuốc lúc cao điểm.",
      ],
      outlierExperts: [
        {
          expertId: "head_nurse",
          expertName: "Điều dưỡng trưởng ngoại trú",
          assessedBennerLevel: 2,
          deviationFromMedian: -0.5,
          reasonExcerpt: "Thiếu kiểm tra chéo dị ứng.",
        },
      ],
      ownerReviewChecklist: [
        "Kiểm chứng phản xạ rà soát dị ứng thuốc dưới áp lực đông bệnh nhân.",
      ],
      generatedBy: "deterministic",
      generatedAt: "2026-12-08T04:00:00.000Z",
    },
    formattedManagerSummary: "",
    modelsUsed: { qwen3: 6, gemma4: 0 },
    blindingVerified: true,
    evaluatedAt: "2026-12-08T04:00:00.000Z",
    evaluatedAtVn: "08/12/2026, 11:00:00",
    ...overrides,
  };
}

function makeSampleOwnerReport(): WeeklyOwnerEvaluationReport {
  return {
    id: "weekly-eval-owner-2026-12-07",
    weekKey: "2026-12-07",
    weekLabel: "07/12/2026 – 13/12/2026",
    generatedAt: "2026-12-08T04:30:00.000Z",
    generatedAtVn: "08/12/2026, 11:30:00",
    generatedBy: "rule-based",
    phaseSnapshot: {
      projectWeekNumber: 3,
      phaseFocus: "CSKH và An toàn người bệnh",
      endGoal: "Chuẩn SYT v2.0",
    },
    kpiOverview: {
      totalTargetStaff: 10,
      completedCount: 8,
      inProgressCount: 1,
      notStartedCount: 1,
      participationRate: 80,
      medianBennerLevel: 2.8,
      prevMedianBennerLevel: 2.6,
      baselineMedianBennerLevel: 2.5,
      deltaFromPrev: 0.2,
      deltaFromBaseline: 0.3,
      avgRadar: null,
      needsObservationCount: 2,
    },
    timelineTrend: [],
    staffProgress: [],
    positionGroupSummary: [],
    anonymousFeedbacks: [],
    executiveNarrative: "Tổng hợp tuần",
    nextWeekPriorities: [
      "Tăng cường tình huống bàn giao ca sáng-chiều chuẩn SBAR tại các phòng khám chuyên khoa đông khách.",
    ],
    expertReview: {
      reviewedAt: "2026-12-08T04:35:00.000Z",
      reviewedAtVn: "08/12/2026, 11:35:00",
      reviewedBy: "ai-local",
      approvedCount: 6,
      coreApprovedCount: 3,
      totalExperts: 6,
      cviScore: 1,
      privacyAuditPassed: true,
      overallStatus: "approved_with_dissent",
      panelSummary: "Đạt chuẩn",
      opinions: [],
      dissentNotes: [
        "Cần giảm các tình huống lý thuyết chung, tăng kịch bản xử trí áp lực thật lúc cao điểm.",
      ],
    },
  };
}

describe("competency-practical-lessons (Closed-Loop PDCA)", () => {
  it("tổng hợp đầy đủ 3 tầng (Toàn Đề án, Nhóm vị trí, Cá nhân + Vùng xám bất đồng) từ đánh giá 6 chuyên gia", async () => {
    const eval1 = makeSampleEvaluation();
    const ownerReport = makeSampleOwnerReport();

    const { registry, summary } = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-07",
      individualEvaluations: [eval1],
      ownerReport,
      skipAI: true,
    });

    expect(summary.projectCount).toBeGreaterThanOrEqual(2);
    expect(summary.positionGroupCount).toBeGreaterThanOrEqual(1);
    expect(summary.staffCount).toBeGreaterThanOrEqual(2); // gồm 1 bài học gap + 1 bài học vùng xám bất đồng
    expect(registry.items.some((i) => i.source === "expert_disagreement")).toBe(true);
    expect(registry.items.some((i) => i.source === "weekly_report_panel")).toBe(true);
  });

  it("tự động đề xuất khép vòng PDCA (Đã cải thiện) khi tuần sau điều dưỡng đạt >= 3.2 đồng thuận và không còn gap cũ", async () => {
    const week1 = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-07",
      individualEvaluations: [makeSampleEvaluation()],
      ownerReport: makeSampleOwnerReport(),
      skipAI: true,
    });

    const improvedEval = makeSampleEvaluation({
      id: "eval-panel-2026-12-14-staff-1",
      surveyId: "cs-2026-12-14-staff-1",
      weekKey: "2026-12-14",
      consensusStatus: "reached",
      medianBenner: 3.5,
      spread: 0.5,
      needsDirectObservation: false,
      disagreementSynthesis: null,
      opinions: [
        {
          expertId: "head_nurse",
          expertName: "Điều dưỡng trưởng ngoại trú",
          assessedBennerLevel: 3.5,
          strength: "Làm chủ tốt quy trình an toàn thuốc và bàn giao ca.",
          gap: "Tiếp tục rèn kỹ năng kèm cặp đồng nghiệp mới trong nhóm.",
          identifiedRisk: "Chưa phát hiện rủi ro nghiêm trọng.",
          nextWeekAction: "Tham gia hướng dẫn tình huống mẫu cho nhân sự mới.",
        },
      ],
    });

    const week2 = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-14",
      individualEvaluations: [improvedEval],
      existingRegistry: week1.registry,
      skipAI: true,
    });

    expect(week2.summary.resolutionSuggestedCount).toBeGreaterThanOrEqual(1);
    const staffOldLesson = week2.registry.items.find(
      (i) => i.tier === "staff" && i.weekKey === "2026-12-07" && i.resolutionSuggestion,
    );
    expect(staffOldLesson?.resolutionSuggestion?.weekKey).toBe("2026-12-14");
  });

  it("chọn đúng cửa sổ 4 tuần + ghim ưu tiên, gắn truy vết nội bộ và stripBennerLevels ẩn 100% phía Điều dưỡng", async () => {
    const { registry } = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-07",
      individualEvaluations: [makeSampleEvaluation()],
      ownerReport: makeSampleOwnerReport(),
      skipAI: true,
    });

    // Chọn cho tuần kế tiếp (trong cửa sổ 28 ngày)
    const ctx = selectActivePracticalLessonsForParticipant(
      registry.items,
      {
        staffId: "staff-1",
        primaryGroup: "phong_kham",
        primaryPositionName: "Phòng khám Nội",
      },
      "2026-12-14",
    );

    expect(ctx.lessons.length).toBeGreaterThanOrEqual(3);
    expect(ctx.promptBlock).toContain("KINH NGHIỆM THỰC TIỄN RÚT RA");
    expect(ctx.cviCriteriaBlock).toContain("TIÊU CHÍ THỰC CHIẾN");

    // Điều dưỡng ngoài PK không nhận bài học toàn đề án nội bộ phòng khám
    const extCtx = selectActivePracticalLessonsForParticipant(
      registry.items,
      {
        staffId: "ext-1",
        primaryGroup: "dieu_duong_tong_quat",
        primaryPositionName: "Điều dưỡng Tổng quát (Ngoài PK)",
      },
      "2026-12-14",
      { isExternalNonInternal: true },
    );
    expect(extCtx.lessons.every((l) => l.tier !== "project")).toBe(true);

    // Gắn nhãn truy vết trên câu hỏi và kiểm chứng stripBennerLevels xóa sạch
    const sampleQ: CompetencyQuestion = {
      id: "q-1",
      index: 0,
      domainCode: "C1",
      positionScope: "primary",
      positionName: "Phòng khám Nội",
      scenario: "Điều dưỡng rà soát tiền sử dị ứng thuốc và bàn giao ca sáng-chiều chuẩn SBAR cho bệnh nhân chờ CLS.",
      prompt: "Bạn xử trí thế nào?",
      sourceRef: "SBAR, IPSG",
      options: [
        { id: "a", text: "PA1", bennerLevel: 1 },
        { id: "b", text: "PA2", bennerLevel: 2 },
        { id: "c", text: "PA3", bennerLevel: 3 },
        { id: "d", text: "PA4", bennerLevel: 4 },
        { id: "e", text: "PA5", bennerLevel: 5 },
      ],
    };

    const annotated = annotateQuestionsWithPracticalLessons([sampleQ], ctx.lessons);
    expect(annotated.questions[0].practicalLessonIds?.length).toBeGreaterThan(0);
    expect(annotated.questions[0].practicalLessonNote).toBeTruthy();

    const publicQuestions = stripBennerLevels(annotated.questions) as unknown as Array<
      Record<string, unknown>
    >;
    expect(publicQuestions[0].practicalLessonIds).toBeUndefined();
    expect(publicQuestions[0].practicalLessonNote).toBeUndefined();

    // Xuất Nhật ký PDCA Markdown
    const md = buildPracticalLessonsPdcaExportMarkdown(registry);
    expect(md).toContain("NHẬT KÝ KINH NGHIỆM THỰC TIỄN ĐỀ ÁN");
    expect(md).toContain("Plan/Check");
  });

  it("lưu Marker-Row an toàn vào SheetDocumentStore (không lẫn surveys thật) và đánh dấu appliedWeekKeys", async () => {
    const transport = createMemorySheetTransport();
    const docStore = createSheetDocumentStore({ transport });

    const { registry } = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-07",
      individualEvaluations: [makeSampleEvaluation()],
      ownerReport: makeSampleOwnerReport(),
      skipAI: true,
    });

    await savePracticalLessonsRegistry(registry, docStore);
    const snapshot = await loadCompetencySnapshot(docStore);
    expect(snapshot.surveys).toHaveLength(0);
    expect(snapshot.practicalLessons.length).toBe(registry.items.length);

    const firstId = registry.items[0].id;
    await markPracticalLessonsAppliedForWeek([firstId], "2026-12-14", docStore);
    const reloaded = await getPracticalLessonsRegistry(docStore);
    const updatedItem = reloaded.items.find((i) => i.id === firstId);
    expect(updatedItem?.appliedWeekKeys).toContain("2026-12-14");
  });

  it("tự động di trú toàn bộ hotspots-* các tuần cũ vào Kho PDCA (pinned, khử trùng lặp, giữ nguyên trạng thái đã xử lý)", async () => {
    const transport = createMemorySheetTransport();
    const docStore = createSheetDocumentStore({ transport });

    await saveWeeklyHotspots(
      "2026-11-30",
      [
        "Khách than phiền bàn Tiếp nhận trả lời điện thoại hơi vội khi hỏi lịch Âm ngữ trị liệu.",
        "Giấy chứng nhận nghỉ việc hưởng BHXH bị sai ngày phải in lại nhiều lần.",
      ],
      docStore,
    );
    await saveWeeklyHotspots(
      "2026-12-07",
      [
        "Khách than phiền bàn Tiếp nhận trả lời điện thoại hơi vội khi hỏi lịch Âm ngữ trị liệu.",
        "Phòng Siêu âm quá tải đầu giờ sáng cần điều phối linh hoạt sang phòng lân cận.",
      ],
      docStore,
    );

    const snapshot = await loadCompetencySnapshot(docStore);
    expect(snapshot.surveys).toHaveLength(0);
    expect(snapshot.practicalLessons).toHaveLength(3);
    expect(snapshot.practicalLessons.every((i) => i.status === "pinned")).toBe(true);
    expect(snapshot.practicalLessons.every((i) => i.tier === "project")).toBe(true);
    expect(snapshot.practicalLessons.every((i) => i.source === "owner_manual")).toBe(true);

    // Nếu 1 mục đã được đánh dấu resolved thì lần migrate tiếp theo không được tạo lại
    const resolvedRegistry = {
      ...snapshot.practicalLessonsRegistry,
      items: snapshot.practicalLessonsRegistry.items.map((item, idx) =>
        idx === 0 ? { ...item, status: "resolved" as const } : item,
      ),
    };
    const remigrated = migrateLegacyHotspotsIntoRegistry(
      resolvedRegistry,
      snapshot.weeklyHotspotsByWeek,
    );
    expect(remigrated.migratedCount).toBe(0);
    expect(remigrated.registry.items.filter((i) => i.status === "resolved")).toHaveLength(1);
  });

  it("xoay vòng thông minh theo từng điều dưỡng: ưu tiên tình huống chưa từng gặp và ít lượt áp dụng nhất", () => {
    const items = Array.from({ length: 6 }, (_, idx) =>
      createManualPracticalLessonItem({
        weekKey: `2026-11-${String(10 + idx).padStart(2, "0")}`,
        title: `Tình huống thực tế số ${idx + 1} tại phòng khám ngoại trú`,
        finding: `Mô tả chi tiết tình huống thực tế số ${idx + 1} về giao tiếp và an toàn người bệnh.`,
      }),
    );
    // Giả lập 2 tình huống đầu đã áp dụng nhiều tuần và điều dưỡng staff-1 đã gặp
    items[0].appliedWeekKeys = ["2026-11-16", "2026-11-23"];
    items[1].appliedWeekKeys = ["2026-11-23"];

    const ctx = selectActivePracticalLessonsForParticipant(
      items,
      {
        staffId: "staff-1",
        primaryGroup: "phong_kham",
        primaryPositionName: "Phòng khám Nội",
      },
      "2026-12-14",
      {
        seenLessonIds: [items[0].id, items[1].id],
        maxProjectLessons: 4,
      },
    );

    const selectedIds = ctx.lessons.map((l) => l.id);
    expect(selectedIds).toHaveLength(4);
    // 4 tình huống chưa gặp (items[2..5]) phải được ưu tiên chọn thay vì items[0..1]
    expect(selectedIds).not.toContain(items[0].id);
    expect(selectedIds).not.toContain(items[1].id);
    expect(selectedIds).toContain(items[2].id);
    expect(selectedIds).toContain(items[5].id);
  });

  it("nâng cấp bất đồng Hội đồng 6 Chuyên gia lên Toàn Đề án (ẩn danh) và áp dụng cho mọi nhân sự tuần tới", async () => {
    const evalStaff1 = makeSampleEvaluation({
      staffId: "staff-1",
      staffName: "Nguyễn Thị An",
      disagreementSynthesis: {
        summary: "Hội đồng phân kỳ đánh giá đối với Nguyễn Thị An về rà soát dị ứng thuốc lúc đông khách.",
        divergencePoints: [
          "Phân kỳ giữa cách xử trí thực tế khi phát hiện người bệnh khai dị ứng kháng sinh lúc cao điểm.",
        ],
        outlierExperts: [
          {
            expertId: "head_nurse",
            expertName: "Điều dưỡng trưởng ngoại trú",
            assessedBennerLevel: 2,
            deviationFromMedian: -0.5,
            reasonExcerpt: "Cần làm rõ bước báo bác sĩ ngay tại chỗ.",
          },
        ],
        ownerReviewChecklist: [
          "Làm rõ bước trao đổi trực tiếp bác sĩ và ghi chú dị ứng trước khi giải thích đơn thuốc.",
        ],
        generatedBy: "deterministic",
        generatedAt: "2026-12-08T04:00:00.000Z",
      },
    });

    const remediations = buildProjectWideDisagreementRemediations("2026-12-07", [evalStaff1]);
    expect(remediations).toHaveLength(1);
    expect(remediations[0].affectedCasesCount).toBe(1);
    expect(remediations[0].divergenceSummary).not.toContain("Nguyễn Thị An");
    expect(remediations[0].remediationDirective).not.toContain("Nguyễn Thị An");

    const synth = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: "2026-12-07",
      individualEvaluations: [evalStaff1],
      ownerReport: makeSampleOwnerReport(),
      skipAI: true,
    });

    const projectDisagreements = synth.registry.items.filter(
      (i) => i.tier === "project" && i.source === "expert_disagreement",
    );
    expect(projectDisagreements.length).toBeGreaterThanOrEqual(1);
    expect(projectDisagreements[0].staffId).toBeUndefined();
    expect(projectDisagreements[0].finding).not.toContain("Nguyễn Thị An");

    // Nhân sự KHÁC (staff-2 ở vị trí khác) vẫn nhận được gợi ý khắc phục bất đồng Toàn Đề án
    const ctxOtherStaff = selectActivePracticalLessonsForParticipant(
      synth.registry.items,
      {
        staffId: "staff-2",
        primaryGroup: "tiep_nhan",
        primaryPositionName: "Khu vực Tiếp nhận",
      },
      "2026-12-14",
    );
    expect(
      ctxOtherStaff.lessons.some(
        (l) => l.tier === "project" && l.source === "expert_disagreement",
      ),
    ).toBe(true);
  });

  it("phát hiện chính xác câu hỏi nêu lý thuyết hoặc bịa tính năng phần mềm ảo và cho qua câu đời thực", () => {
    const badFlags = detectTheoreticalOrFictionalOptionFlags({
      scenario: "Người bệnh chờ khám 40 phút tại Phòng khám Nội theo chuẩn SYT v2.0.",
      prompt: "Bạn sẽ xử lý ra sao?",
      options: [
        { text: "Áp dụng AIDET để chào hỏi và giải thích cho người bệnh." },
        { text: "Thiết lập bản đồ quy trình tương tác trên màn hình cảm ứng tại quầy và gửi cảnh báo tự động tới quản trị HIS." },
      ],
    });
    expect(badFlags.length).toBeGreaterThanOrEqual(3);

    const cleanFlags = detectTheoreticalOrFictionalOptionFlags({
      scenario: "Người bệnh chờ khám 40 phút tại Phòng khám Nội vì bác sĩ đang xử lý một ca phức tạp bên trong, người bệnh bắt đầu sốt ruột hỏi lại.",
      prompt: "Bạn sẽ xử lý tình huống này như thế nào?",
      options: [
        { text: "Mời người bệnh ngồi ghế gần cửa, xin lỗi vì để chờ lâu, giải thích bác sĩ đang khám ca cần nhiều thời gian và báo ước lượng còn khoảng hai lượt nữa." },
        { text: "Trao đổi nhanh với bác sĩ khi xong lượt hiện tại để nắm tiến độ, đồng thời cập nhật lại cho những người bệnh đang chờ bên ngoài yên tâm." },
      ],
    });
    expect(cleanFlags).toEqual([]);
  });
});
