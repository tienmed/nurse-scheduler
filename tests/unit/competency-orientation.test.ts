import { describe, expect, it } from "vitest";
import {
  buildOrientationConfigFromInput,
  computeDynamicPositionQuestionPlan,
  computeOrientationQuestionBudgets,
  evaluatePositionFitStatuses,
  mergeAutoSuggestedTargets,
  normalizeOrientationEntry,
  type StaffOrientationConfig,
} from "@/lib/competency-orientation";
import { inferHeuristicPositionSuggestions } from "@/lib/competency-owner-advisory-panel";
import { buildFallbackQuestions } from "@/lib/competency-fallback-bank";
import type {
  AdaptiveSurveyPlan,
  StaffPositionMatrix,
} from "@/lib/competency-framework";

describe("[QWEN3] Competency Orientation - Hai mảng định hướng độc lập", () => {
  describe("normalizeOrientationEntry", () => {
    it("giữ nguyên độc lập cả adaptabilityTargets và sustainabilityTargets (kể cả trùng vị trí chính) và khử trùng lặp theo positionId", () => {
      const normalized = normalizeOrientationEntry({
        adaptabilityTargets: [
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
          { positionId: "POS_TN", positionName: "Tiếp nhận (trùng)" },
        ],
        sustainabilityTargets: [
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
          { positionId: "POS_TT", positionName: "Thủ thuật" },
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1 (trùng)" },
        ],
        cskhFocus: true,
        bhytFocus: true,
        updatedAt: "2026-12-06T10:00:00.000Z",
      });

      expect(normalized).not.toBeNull();
      expect(normalized?.adaptabilityTargets).toEqual([
        { positionId: "POS_TN", positionName: "Tiếp nhận" },
        { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
      ]);
      expect(normalized?.sustainabilityTargets).toEqual([
        { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
        { positionId: "POS_TT", positionName: "Thủ thuật" },
      ]);
      expect(normalized?.targets.map((t) => t.positionId)).toEqual([
        "POS_TN",
        "POS_SH",
        "POS_NOI1",
        "POS_TT",
      ]);
      expect(normalized?.cskhFocus).toBe(true);
      expect(normalized?.bhytFocus).toBe(true);
      expect(normalized?.updatedAt).toBe("2026-12-06T10:00:00.000Z");
    });

    it("tương thích ngược dữ liệu cũ { targets, mode: 'explore' } -> ánh xạ vào adaptabilityTargets, sustainabilityTargets rỗng", () => {
      const normalized = normalizeOrientationEntry({
        targets: [
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
        ],
        mode: "explore",
      });

      expect(normalized).not.toBeNull();
      expect(normalized?.adaptabilityTargets).toEqual([
        { positionId: "POS_TN", positionName: "Tiếp nhận" },
        { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
      ]);
      expect(normalized?.sustainabilityTargets).toEqual([]);
      expect(normalized?.mode).toBe("explore");
    });

    it("tương thích ngược dữ liệu cũ { targets, mode: 'specialize' } -> ánh xạ vào sustainabilityTargets, adaptabilityTargets rỗng", () => {
      const normalized = normalizeOrientationEntry({
        targets: [
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
          { positionId: "POS_TT", positionName: "Thủ thuật" },
        ],
        mode: "specialize",
      });

      expect(normalized).not.toBeNull();
      expect(normalized?.sustainabilityTargets).toEqual([
        { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
        { positionId: "POS_TT", positionName: "Thủ thuật" },
      ]);
      expect(normalized?.adaptabilityTargets).toEqual([]);
      expect(normalized?.mode).toBe("specialize");
    });

    it("tương thích ngược dữ liệu cực cũ chỉ có { positionId, positionName }", () => {
      const normalized = normalizeOrientationEntry({
        positionId: "POS_NOI1",
        positionName: "Phòng khám Nội 1",
      });

      expect(normalized).not.toBeNull();
      expect(normalized?.positionId).toBe("POS_NOI1");
      expect(normalized?.positionName).toBe("Phòng khám Nội 1");
      expect(normalized?.sustainabilityTargets).toEqual([
        { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
      ]);
      expect(normalized?.adaptabilityTargets).toEqual([]);
      expect(normalized?.mode).toBe("specialize");
      expect(normalized?.bhytFocus).toBe(true);
    });

    it("trả null khi rỗng cả 2 mảng, cskhFocus: false và bhytFocus: true (mặc định); giữ bản ghi khi chủ động tắt bhytFocus: false", () => {
      const defaultEmpty = normalizeOrientationEntry({
        adaptabilityTargets: [],
        sustainabilityTargets: [],
        cskhFocus: false,
        bhytFocus: true,
      });
      expect(defaultEmpty).toBeNull();

      const omittedFlagsEmpty = normalizeOrientationEntry({
        adaptabilityTargets: [],
        sustainabilityTargets: [],
      });
      expect(omittedFlagsEmpty).toBeNull();

      const explicitBhytOff = normalizeOrientationEntry({
        adaptabilityTargets: [],
        sustainabilityTargets: [],
        cskhFocus: false,
        bhytFocus: false,
      });
      expect(explicitBhytOff).not.toBeNull();
      expect(explicitBhytOff?.adaptabilityTargets).toEqual([]);
      expect(explicitBhytOff?.sustainabilityTargets).toEqual([]);
      expect(explicitBhytOff?.cskhFocus).toBe(false);
      expect(explicitBhytOff?.bhytFocus).toBe(false);
    });
  });

  describe("buildOrientationConfigFromInput", () => {
    it("lưu riêng mảng 1 (adaptabilityTargets), lưu riêng mảng 2 (sustainabilityTargets), hoặc lưu đồng thời cả 2 mảng độc lập", () => {
      const onlyAdapt = buildOrientationConfigFromInput({
        adaptabilityTargets: [
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
        ],
      });
      expect(onlyAdapt).not.toBeNull();
      expect(onlyAdapt?.adaptabilityTargets).toEqual([
        { positionId: "POS_TN", positionName: "Tiếp nhận" },
      ]);
      expect(onlyAdapt?.sustainabilityTargets).toEqual([]);
      expect(onlyAdapt?.mode).toBe("explore");

      const onlySust = buildOrientationConfigFromInput({
        sustainabilityTargets: [
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
        ],
      });
      expect(onlySust).not.toBeNull();
      expect(onlySust?.adaptabilityTargets).toEqual([]);
      expect(onlySust?.sustainabilityTargets).toEqual([
        { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
      ]);
      expect(onlySust?.mode).toBe("specialize");

      const both = buildOrientationConfigFromInput({
        adaptabilityTargets: [
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
        ],
        sustainabilityTargets: [
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
        ],
        cskhFocus: true,
        bhytFocus: true,
      });
      expect(both).not.toBeNull();
      expect(both?.adaptabilityTargets).toHaveLength(2);
      expect(both?.sustainabilityTargets).toHaveLength(2);
      expect(both?.targets.map((t) => t.positionId)).toEqual([
        "POS_TN",
        "POS_SH",
        "POS_NOI1",
      ]);
      expect(both?.cskhFocus).toBe(true);
      expect(both?.bhytFocus).toBe(true);
    });

    it("xóa hết cả 2 mảng nhưng giữ cskhFocus: true hoặc bhytFocus: false -> không làm mất cấu hình", () => {
      const existing: StaffOrientationConfig = {
        positionId: "POS_TN",
        positionName: "Tiếp nhận",
        targets: [{ positionId: "POS_TN", positionName: "Tiếp nhận" }],
        mode: "explore",
        adaptabilityTargets: [{ positionId: "POS_TN", positionName: "Tiếp nhận" }],
        sustainabilityTargets: [],
        cskhFocus: true,
        bhytFocus: true,
      };

      const keepCskh = buildOrientationConfigFromInput(
        {
          adaptabilityTargets: [],
          sustainabilityTargets: [],
          cskhFocus: true,
          bhytFocus: true,
        },
        existing,
      );
      expect(keepCskh).not.toBeNull();
      expect(keepCskh?.adaptabilityTargets).toEqual([]);
      expect(keepCskh?.sustainabilityTargets).toEqual([]);
      expect(keepCskh?.cskhFocus).toBe(true);
      expect(keepCskh?.bhytFocus).toBe(true);

      const keepBhytOff = buildOrientationConfigFromInput(
        {
          adaptabilityTargets: [],
          sustainabilityTargets: [],
          cskhFocus: false,
          bhytFocus: false,
        },
        existing,
      );
      expect(keepBhytOff).not.toBeNull();
      expect(keepBhytOff?.adaptabilityTargets).toEqual([]);
      expect(keepBhytOff?.sustainabilityTargets).toEqual([]);
      expect(keepBhytOff?.cskhFocus).toBe(false);
      expect(keepBhytOff?.bhytFocus).toBe(false);

      const clearedAllToDefault = buildOrientationConfigFromInput(
        {
          adaptabilityTargets: [],
          sustainabilityTargets: [],
          cskhFocus: false,
          bhytFocus: true,
        },
        existing,
      );
      expect(clearedAllToDefault).toBeNull();
    });
  });

  describe("computeOrientationQuestionBudgets", () => {
    it("trả { maxAdaptability: 0, maxSustainability: 0 } khi cả 2 mảng đều rỗng", () => {
      expect(computeOrientationQuestionBudgets(0, 0)).toEqual({
        maxAdaptability: 0,
        maxSustainability: 0,
      });
    });

    it("phân bổ đúng khi chỉ có adaptability hoặc chỉ có sustainability", () => {
      const adaptOnly1 = computeOrientationQuestionBudgets(1, 0);
      expect(adaptOnly1.maxAdaptability).toBeGreaterThan(0);
      expect(adaptOnly1.maxSustainability).toBe(0);

      const adaptOnly3 = computeOrientationQuestionBudgets(3, 0);
      expect(adaptOnly3.maxAdaptability).toBeGreaterThan(0);
      expect(adaptOnly3.maxAdaptability).toBeLessThanOrEqual(5);
      expect(adaptOnly3.maxSustainability).toBe(0);

      const sustOnly1 = computeOrientationQuestionBudgets(0, 1);
      expect(sustOnly1.maxAdaptability).toBe(0);
      expect(sustOnly1.maxSustainability).toBeGreaterThan(0);

      const sustOnly3 = computeOrientationQuestionBudgets(0, 3);
      expect(sustOnly3.maxAdaptability).toBe(0);
      expect(sustOnly3.maxSustainability).toBeGreaterThan(0);
      expect(sustOnly3.maxSustainability).toBeLessThanOrEqual(4);
    });

    it("cân đối cả 2 mảng đều >= 2 và tổng <= 6 khi bật đồng thời cả 2 mảng", () => {
      const cases: Array<[number, number]> = [
        [1, 1],
        [2, 1],
        [1, 2],
        [2, 2],
        [3, 4],
      ];
      for (const [adaptCount, sustCount] of cases) {
        const budget = computeOrientationQuestionBudgets(adaptCount, sustCount);
        expect(budget.maxAdaptability).toBeGreaterThanOrEqual(2);
        expect(budget.maxSustainability).toBeGreaterThanOrEqual(2);
        expect(budget.maxAdaptability + budget.maxSustainability).toBeLessThanOrEqual(6);
      }
    });
  });

  describe("buildFallbackQuestions với 2 mảng định hướng đồng thời", () => {
    it("trả đúng 8 câu hỏi duy nhất (0 trùng lặp), không lỗi runtime, lồng ghép cả vị trí sustainabilityTargets (gồm vị trí chính) và adaptabilityTargets", () => {
      const dualTrackProfile: StaffPositionMatrix = {
        staffId: "DD04",
        staffName: "Nhữ Thị Phương Nga",
        primaryPositionId: "POS_NOI1",
        primaryPositionName: "Phòng khám Nội 1",
        primaryGroup: "phong_kham",
        adjacentPositionIds: ["POS_SH"],
        adjacentPositionNames: ["Đo sinh hiệu"],
        supportPositionNames: ["Hỗ trợ lâm sàng"],
        accumulatedHours: { POS_NOI1: 240 },
        primaryHours: 240,
        totalHours: 240,
        anchorBennerLevel: 4,
        currentBennerLevel: 4,
        adaptabilityTargets: [
          {
            positionId: "POS_TN",
            positionName: "Tiếp nhận",
            group: "tiep_nhan",
            bennerLevel: 2,
          },
          {
            positionId: "POS_SH",
            positionName: "Đo sinh hiệu",
            group: "sinh_hieu",
            bennerLevel: 2,
          },
        ],
        sustainabilityTargets: [
          {
            positionId: "POS_NOI1",
            positionName: "Phòng khám Nội 1",
            group: "phong_kham",
            bennerLevel: 4,
          },
          {
            positionId: "POS_TT",
            positionName: "Thủ thuật",
            group: "thu_thuat",
            bennerLevel: 3,
          },
        ],
        cskhFocus: false,
        bhytFocus: true,
      };

      const weeklyPlan: AdaptiveSurveyPlan = {
        totalQuestions: 8,
        weakDomains: ["C1", "P1"],
        countsByDomain: { C1: 2, C2: 1, C3: 1, P1: 2, P2: 1, P3: 1 },
        focusReason: "Test định hướng song song đa vị trí & chuyên sâu",
      };

      const questions = buildFallbackQuestions(
        dualTrackProfile,
        weeklyPlan,
        "2026-12-07",
      );

      expect(questions).toHaveLength(8);
      const uniqueScenarios = new Set(questions.map((q) => q.scenario));
      expect(uniqueScenarios.size).toBe(8);
      const uniqueIds = new Set(questions.map((q) => q.id));
      expect(uniqueIds.size).toBe(8);

      const adaptNames = new Set(["Tiếp nhận", "Đo sinh hiệu"]);
      const sustNames = new Set(["Phòng khám Nội 1", "Thủ thuật"]);

      const hasAdaptQuestion = questions.some((q) =>
        adaptNames.has(q.positionName),
      );
      const hasSustQuestion = questions.some((q) =>
        sustNames.has(q.positionName),
      );

      expect(hasAdaptQuestion).toBe(true);
      expect(hasSustQuestion).toBe(true);
    });

    it("chế độ selectedPositionsStrict: 100% câu hỏi chỉ lấy đúng trong các vị trí đã chọn (không sinh cho vị trí chính nếu không tích chọn)", () => {
      const strictProfile: StaffPositionMatrix = {
        staffId: "NV_STRICT",
        staffName: "Điều dưỡng Strict",
        primaryPositionId: "POS_SA",
        primaryPositionName: "Phòng Siêu âm",
        primaryGroup: "sieu_am",
        primaryHours: 200,
        adjacentPositionIds: ["POS_SH"],
        adjacentPositionNames: ["Đo sinh hiệu"],
        supportPositionNames: ["Kiểm soát nhiễm khuẩn"],
        accumulatedHours: { POS_SA: 200 },
        totalHours: 200,
        anchorBennerLevel: 3,
        currentBennerLevel: 3,
        adaptabilityTargets: [
          { positionId: "POS_TN", positionName: "Tiếp nhận", group: "tiep_nhan", bennerLevel: 2 },
        ],
        sustainabilityTargets: [
          { positionId: "POS_KHNV", positionName: "Phòng KHNV", group: "khnv", bennerLevel: 3 },
        ],
        selectedPositionsStrict: true,
        dynamicPositionPlan: [
          {
            positionId: "POS_KHNV",
            positionName: "Phòng KHNV",
            group: "khnv",
            questionCount: 5,
            color: "green",
            isLongTermTarget: true,
            isAutoSuggested: false,
            focusDepth: "deep_sustainability",
            bennerLevel: 3,
          },
          {
            positionId: "POS_TN",
            positionName: "Tiếp nhận",
            group: "tiep_nhan",
            questionCount: 3,
            color: "purple",
            isLongTermTarget: false,
            isAutoSuggested: true,
            focusDepth: "exploratory_verify",
            bennerLevel: 2,
          },
        ],
      };

      const plan: AdaptiveSurveyPlan = {
        totalQuestions: 8,
        weakDomains: ["C1", "P2"],
        countsByDomain: { C1: 2, C2: 1, C3: 1, P1: 1, P2: 2, P3: 1 },
        focusReason: "Test 100% vị trí đã chọn",
      };

      const questions = buildFallbackQuestions(strictProfile, plan, "2026-12-12");
      expect(questions).toHaveLength(8);
      const allowedNames = new Set(["Phòng KHNV", "Tiếp nhận"]);
      for (const q of questions) {
        expect(allowedNames.has(q.positionName)).toBe(true);
      }
      expect(questions.some((q) => q.positionName === "Phòng Siêu âm")).toBe(false);
    });
  });

  describe("evaluatePositionFitStatuses, computeDynamicPositionQuestionPlan & mergeAutoSuggestedTargets", () => {
    const allPositions = [
      { id: "POS_TN", name: "Tiếp nhận" },
      { id: "POS_SH", name: "Đo sinh hiệu" },
      { id: "POS_KHNV", name: "Phòng KHNV" },
      { id: "POS_CC", name: "Phòng cấp cứu" },
      { id: "POS_NOI1", name: "Phòng khám Nội 1" },
    ];

    it("phân loại chính xác 5 màu (Xanh, Cam, Đỏ gợi ý bỏ chọn, Tím mới gợi ý, Trung tính)", () => {
      const orientation: StaffOrientationConfig = {
        positionId: "POS_KHNV",
        positionName: "Phòng KHNV",
        targets: [
          { positionId: "POS_KHNV", positionName: "Phòng KHNV" },
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
          { positionId: "POS_CC", positionName: "Phòng cấp cứu" },
        ],
        mode: "explore",
        adaptabilityTargets: [
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
        ],
        sustainabilityTargets: [
          { positionId: "POS_KHNV", positionName: "Phòng KHNV" },
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
        ],
        autoSuggestedTargets: [{ positionId: "POS_CC", positionName: "Phòng cấp cứu" }],
        retainedRedPositionIds: ["POS_TN"],
        cskhFocus: false,
        bhytFocus: true,
      };

      const surveys = [
        {
          id: "sv1",
          weekKey: "2026-11-23",
          questions: [
            { index: 0, positionName: "Phòng KHNV" },
            { index: 1, positionName: "Tiếp nhận" },
            { index: 2, positionName: "Đo sinh hiệu" },
            { index: 3, positionName: "Phòng khám Nội 1" },
          ],
        },
        {
          id: "sv2",
          weekKey: "2026-11-30",
          questions: [
            { index: 0, positionName: "Phòng KHNV" },
            { index: 1, positionName: "Tiếp nhận" },
            { index: 2, positionName: "Đo sinh hiệu" },
          ],
        },
        {
          id: "sv3",
          weekKey: "2026-12-07",
          questions: [
            { index: 0, positionName: "Phòng KHNV" },
            { index: 1, positionName: "Tiếp nhận" },
          ],
        },
      ];

      const responses = [
        // Phòng KHNV: 3 đợt điểm cao (3.8 -> 4.0 -> 4.2) => Xanh
        { surveyId: "sv1", questionIndex: 0, bennerLevel: 4 },
        { surveyId: "sv2", questionIndex: 0, bennerLevel: 4 },
        { surveyId: "sv3", questionIndex: 0, bennerLevel: 5 },
        // Tiếp nhận: 3 đợt không cải thiện (2 -> 2 -> 2) => Đỏ (gợi ý bỏ chọn)
        { surveyId: "sv1", questionIndex: 1, bennerLevel: 2 },
        { surveyId: "sv2", questionIndex: 1, bennerLevel: 2 },
        { surveyId: "sv3", questionIndex: 1, bennerLevel: 2 },
        // Đo sinh hiệu: 2 đợt thấp (3 -> 2) => Cam
        { surveyId: "sv1", questionIndex: 2, bennerLevel: 3 },
        { surveyId: "sv2", questionIndex: 2, bennerLevel: 2 },
        // Nội 1: mới 1 đợt => Trung tính
        { surveyId: "sv1", questionIndex: 3, bennerLevel: 3 },
      ];

      const statuses = evaluatePositionFitStatuses({
        allPositions,
        orientation,
        primaryPositionName: "Phòng khám Nội 1",
        surveys,
        responses,
      });

      const byId = new Map(statuses.map((s) => [s.positionId, s]));
      expect(byId.get("POS_KHNV")?.color).toBe("green");
      expect(byId.get("POS_TN")?.color).toBe("red");
      expect(byId.get("POS_TN")?.suggestUnselect).toBe(true);
      expect(byId.get("POS_TN")?.retainedDespiteRed).toBe(true);
      expect(byId.get("POS_SH")?.color).toBe("orange");
      expect(byId.get("POS_NOI1")?.color).toBe("neutral");
      expect(byId.get("POS_CC")?.color).toBe("purple");

      // Kiểm tra phân bổ tỉ trọng động 24 câu: ưu tiên Xanh + Mục tiêu lâu dài, khóa Đỏ <= 3 câu
      const dynamicPlan = computeDynamicPositionQuestionPlan({
        selectedTargets: [
          { positionId: "POS_KHNV", positionName: "Phòng KHNV" },
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
          { positionId: "POS_CC", positionName: "Phòng cấp cứu" },
        ],
        sustainabilityIds: new Set(["POS_KHNV", "POS_TN"]),
        autoSuggestedIds: new Set(["POS_CC"]),
        fitStatuses: statuses,
        totalQuestions: 24,
      });

      const sumQ = dynamicPlan.reduce((a, b) => a + b.questionCount, 0);
      expect(sumQ).toBe(24);
      const khnvAlloc = dynamicPlan.find((p) => p.positionId === "POS_KHNV")!;
      const tnAlloc = dynamicPlan.find((p) => p.positionId === "POS_TN")!;
      const ccAlloc = dynamicPlan.find((p) => p.positionId === "POS_CC")!;
      expect(khnvAlloc.questionCount).toBeGreaterThan(tnAlloc.questionCount);
      expect(tnAlloc.questionCount).toBeLessThanOrEqual(3);
      expect(ccAlloc.questionCount).toBeGreaterThanOrEqual(3);
    });

    it("mergeAutoSuggestedTargets giới hạn tối đa 2 vị trí Tím và không thêm lại vị trí đã bị dismiss", () => {
      const existing: StaffOrientationConfig = {
        positionId: "POS_KHNV",
        positionName: "Phòng KHNV",
        targets: [{ positionId: "POS_KHNV", positionName: "Phòng KHNV" }],
        mode: "specialize",
        adaptabilityTargets: [],
        sustainabilityTargets: [{ positionId: "POS_KHNV", positionName: "Phòng KHNV" }],
        dismissedSuggestedIds: ["POS_TN"],
        cskhFocus: false,
        bhytFocus: true,
      };

      const merged = mergeAutoSuggestedTargets(
        existing,
        [
          { positionId: "POS_TN", positionName: "Tiếp nhận" },
          { positionId: "POS_CC", positionName: "Phòng cấp cứu" },
          { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
          { positionId: "POS_NOI1", positionName: "Phòng khám Nội 1" },
        ],
        2,
      );

      expect(merged?.autoSuggestedTargets).toEqual([
        { positionId: "POS_CC", positionName: "Phòng cấp cứu" },
        { positionId: "POS_SH", positionName: "Đo sinh hiệu" },
      ]);
    });

    it("inferHeuristicPositionSuggestions gợi ý đúng vị trí mới khớp tố chất Radar 6 miền", () => {
      const suggestions = inferHeuristicPositionSuggestions({
        allPositions,
        excludedPositionIds: new Set(["POS_NOI1"]),
        domainAverages: { C1: 4.5, C2: 4.1, C3: 3.3, P1: 3.2, P2: 3.0, P3: 3.1 },
        maxSuggestions: 2,
      });

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].positionId).toBe("POS_TN");
    });
  });
});
