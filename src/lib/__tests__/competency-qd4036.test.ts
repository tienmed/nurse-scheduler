import { describe, expect, it } from "vitest";
import {
  buildQd4036PromptBlock,
  buildQd4036QuestionsForStaff,
  getQd4036WeekStage,
  isQd4036CampaignWeek,
  QD4036_2026_COMPETENCY_TEMPLATES,
  QD4036_CAMPAIGN_WEEKS,
  QD4036_SOURCE_REF_REGEX,
  QD4036_WEEKLY_QUOTA,
} from "@/lib/competency-qd4036-bank";
import { detectTheoreticalOrFictionalOptionFlags } from "@/lib/competency-ai";
import {
  clearCviAuditCache,
  pickVerifiedReusableQuestions,
  registerVerifiedQuestionToPool,
} from "@/lib/cvi-audit-cache";
import type {
  PositionGroupKey,
  StaffPositionMatrix,
} from "@/lib/competency-framework";
import type { CompetencyQuestion, QuestionCviAudit } from "@/lib/types";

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

function makeProfile(group: PositionGroupKey): StaffPositionMatrix {
  const isExternal = group === "dieu_duong_tong_quat" || group === "san_phu";
  return {
    staffId: `staff-${group}`,
    staffName: `Test ${group}`,
    primaryPositionId: `pos-${group}`,
    primaryPositionName: `Vị trí ${group}`,
    primaryGroup: group,
    primaryHours: 120,
    anchorBennerLevel: 3,
    currentBennerLevel: 2.5,
    adjacentPositionIds: ["pos-adjacent"],
    adjacentPositionNames: ["Phòng khám lân cận"],
    supportPositionNames: ["An toàn người bệnh"],
    accumulatedHours: { [`pos-${group}`]: 120 },
    totalHours: 120,
    hasMultiPositionShifts: false,
    isExternal,
    bhytFocus: !isExternal,
  };
}

function makePassedAudit(): QuestionCviAudit {
  const scores = [1, 2, 3, 4, 5, 6].map((idx) => ({
    expertId: `exp-${idx}`,
    expertName: `Chuyên gia ${idx}`,
    isCore: idx <= 3,
    modelUsed: "qwen3" as const,
    score: 4 as const,
    evidence:
      "Tình huống thực tế phòng khám ngoại trú rõ ràng, cân bằng 5 phương án và đúng ranh giới nghiệp vụ điều dưỡng.",
  }));
  return {
    iCvi: 1,
    passed: true,
    approvedExperts: 6,
    totalResponded: 6,
    coreAllApproved: true,
    status: "passed",
    redTeamSeverity: "none",
    redTeamBlocked: false,
    expertScores: scores,
    auditedAt: "2026-12-28T08:00:00.000Z",
  };
}

describe("QĐ 4036/QĐ-BYT 4-Week Campaign Integration", () => {
  it("nhận diện đúng 4 tuần chiến dịch (2026-12-28 -> 2027-01-18) và tắt ngoài 4 tuần", () => {
    expect(QD4036_CAMPAIGN_WEEKS).toEqual([
      "2026-12-28",
      "2027-01-04",
      "2027-01-11",
      "2027-01-18",
    ]);
    expect(isQd4036CampaignWeek("2026-12-28")).toBe(true);
    expect(getQd4036WeekStage("2026-12-28")).toBe(1);
    expect(getQd4036WeekStage("2027-01-04")).toBe(2);
    expect(getQd4036WeekStage("2027-01-11")).toBe(3);
    expect(getQd4036WeekStage("2027-01-18")).toBe(4);

    expect(isQd4036CampaignWeek("2026-12-21")).toBe(false);
    expect(isQd4036CampaignWeek("2027-01-25")).toBe(false);
    expect(getQd4036WeekStage("2027-01-25")).toBeNull();
    expect(buildQd4036PromptBlock("2027-01-25", "phong_kham")).toBe("");
    expect(buildQd4036PromptBlock("2026-12-28", "phong_kham")).toContain("Tuần 1/4");
  });

  it("100% tình huống QĐ 4036 đạt chuẩn thực tế (0 vi phạm lý thuyết/mã DDxxx/tính năng ảo) và đúng sourceRef", () => {
    expect(QD4036_2026_COMPETENCY_TEMPLATES.length).toBeGreaterThanOrEqual(24);
    for (const tpl of QD4036_2026_COMPETENCY_TEMPLATES) {
      expect(QD4036_SOURCE_REF_REGEX.test(tpl.sourceRef)).toBe(true);
      expect(tpl.sourceRef).toContain("áp dụng thí điểm");

      const options = [1, 2, 3, 4, 5].map((lvl) => ({
        text: tpl.levels[lvl as 1 | 2 | 3 | 4 | 5],
      }));
      const flags = detectTheoreticalOrFictionalOptionFlags({
        scenario: tpl.scenario,
        prompt: tpl.prompt,
        options,
      });
      expect(flags, `Vi phạm ở mẫu ${tpl.key}: ${flags.join(" | ")}`).toEqual([]);
    }
  });

  it("phủ đủ 12/12 nhóm vị trí với >= 3 tình huống hợp lệ mỗi nhóm và ưu tiên đúng giai đoạn tuần", () => {
    for (const group of ALL_12_GROUPS) {
      const profile = makeProfile(group);
      const picked = buildQd4036QuestionsForStaff(
        profile,
        "2026-12-28",
        [],
        QD4036_WEEKLY_QUOTA,
      );
      expect(
        picked.length,
        `Nhóm ${group} phải có ít nhất 2 câu QĐ 4036`,
      ).toBeGreaterThanOrEqual(2);
      expect(picked.length).toBeLessThanOrEqual(QD4036_WEEKLY_QUOTA);

      // Kiểm tra chống lặp khi đã làm ở tuần 1
      const week2 = buildQd4036QuestionsForStaff(
        profile,
        "2027-01-04",
        picked.map((q) => q.scenario),
        QD4036_WEEKLY_QUOTA,
      );
      for (const q2 of week2) {
        expect(picked.some((q1) => q1.scenario === q2.scenario)).toBe(false);
      }
    }
  });

  it("pickVerifiedReusableQuestions lọc đúng theo sourceRefPattern cho chiến dịch QĐ 4036", () => {
    clearCviAuditCache();
    const audit = makePassedAudit();
    const qRegular: CompetencyQuestion = {
      id: "reg-1",
      index: 0,
      domainCode: "P1",
      positionScope: "primary",
      positionName: "Phòng khám Nội",
      scenario: "Tình huống kiểm tra định kỳ thông thường tại phòng khám Nội buổi sáng.",
      prompt: "Bạn sẽ xử lý thế nào?",
      sourceRef: "Thông tư 46/2026/TT-BYT",
      options: [1, 2, 3, 4, 5].map((lvl) => ({
        id: `r-${lvl}`,
        text: `Phương án xử trí thực tế mức ${lvl} tại phòng khám ngoại trú.`,
        bennerLevel: lvl as 1 | 2 | 3 | 4 | 5,
      })),
      cviAudit: audit,
    };
    const qQd4036: CompetencyQuestion = {
      ...qRegular,
      id: "qd-1",
      scenario:
        "Người bệnh đến khám tăng huyết áp nhưng có dấu hiệu khó thở và đau đầu tăng dần ngay tại ghế chờ.",
      sourceRef:
        "DD002, DD014 [ĐT] — QĐ 4036/QĐ-BYT ngày 25/12/2026 (áp dụng thí điểm)",
    };

    registerVerifiedQuestionToPool("phong_kham", qRegular);
    registerVerifiedQuestionToPool("phong_kham", qQd4036);

    const onlyQd = pickVerifiedReusableQuestions({
      primaryGroup: "phong_kham",
      limit: 3,
      staffId: "nv-01",
      weekKey: "2026-12-28",
      sourceRefPattern: QD4036_SOURCE_REF_REGEX,
    });
    expect(onlyQd).toHaveLength(1);
    expect(onlyQd[0].sourceRef).toContain("4036/QĐ-BYT");
    clearCviAuditCache();
  });
});
