import { describe, expect, it } from "vitest";
import {
  auditAndReplenishExistingSurvey,
  parseRewrittenStrategicQuestion,
  rewriteFailedQuestionFromExpertNotes,
} from "@/lib/competency-ai";
import {
  buildFallbackQuestions,
  buildFallbackStrategicQuestion,
} from "@/lib/competency-fallback-bank";
import {
  aggregateStaffStrategicProfile,
  CAREER_TRACK_CODES,
  computeAdaptivePlan,
  encodeStrategicSourceRef,
  isStrategicQuestion,
  STRATEGIC_CAREER_PREFIX,
  type StaffPositionMatrix,
} from "@/lib/competency-framework";
import { createFakeLocalTier1Transport } from "@/lib/local-tier1-ai-gateway";
import type { CompetencyQuestion, CompetencyResponse } from "@/lib/types";

function createSampleProfile(): StaffPositionMatrix {
  return {
    staffId: "staff-strat-01",
    staffName: "Nguyễn Thị Lan Anh",
    primaryPositionId: "pos-noi-1",
    primaryPositionName: "Phòng khám Nội tổng quát",
    primaryGroup: "phong_kham",
    primaryHours: 160,
    anchorBennerLevel: 3,
    adjacentPositionIds: ["pos-ngoai-1"],
    adjacentPositionNames: ["Phòng khám Ngoại"],
    supportPositionNames: [],
    accumulatedHours: { "pos-noi-1": 160 },
    totalHours: 160,
    hasMultiPositionShifts: false,
    bhytFocus: true,
    cskhFocus: true,
  };
}

describe("Strategic Question Metadata Preservation on CVI Rewrite & Replenish", () => {
  it("preserves career_orientation metadata and all 5 careerTracks via parseRewrittenStrategicQuestion", () => {
    const profile = createSampleProfile();
    const original = buildFallbackStrategicQuestion(profile, "2026-12-07", "career_orientation");
    const parsed = parseRewrittenStrategicQuestion(
      {
        strategicTopic: "career_plan_2027",
        scenario:
          "Phòng khám Nội tổng quát đang xây dựng kế hoạch phát triển đội ngũ điều dưỡng cho giai đoạn mở rộng năm tới.",
        prompt: "Trong định hướng công việc sắp tới, hướng phát triển nào khiến bạn cảm thấy hứng thú và phù hợp nhất?",
        options: [
          {
            careerTrack: "clinical_specialist",
            text: "Tôi muốn đào sâu chuyên môn lâm sàng ngoại trú để hỗ trợ bác sĩ xử lý tốt các ca bệnh mạn tính phức tạp.",
          },
          {
            careerTrack: "management_coord",
            text: "Tôi muốn học hỏi thêm kỹ năng điều phối ca trực, phân luồng người bệnh và hỗ trợ tổ chức vận hành nhóm.",
          },
          {
            careerTrack: "education_quality",
            text: "Tôi muốn tham gia chuẩn hóa quy trình hướng dẫn, kiểm soát chất lượng và kèm cặp điều dưỡng mới vào nghề.",
          },
          {
            careerTrack: "cross_functional",
            text: "Tôi muốn luân chuyển trải nghiệm nhiều vị trí chuyên khoa khác nhau để mở rộng kỹ năng đa năng linh hoạt.",
          },
          {
            careerTrack: "stable_outpatient",
            text: "Tôi muốn duy trì nhịp làm việc ổn định tại vị trí hiện tại để chăm sóc người bệnh chu đáo và cân bằng cuộc sống.",
          },
        ],
      },
      original,
      "career_orientation",
      "seed-career-1",
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.questionKind).toBe("career_orientation");
    expect(parsed?.strategicTopic).toBe("career_plan_2027");
    expect(isStrategicQuestion(parsed)).toBe(true);
    const tracks = new Set(parsed?.options.map((o) => o.careerTrack));
    expect(tracks.size).toBe(5);
    for (const code of CAREER_TRACK_CODES) {
      expect(tracks.has(code)).toBe(true);
    }
  });

  it("preserves hospital_readiness metadata and all 5 readinessLevels via parseRewrittenStrategicQuestion", () => {
    const profile = createSampleProfile();
    const original = buildFallbackStrategicQuestion(profile, "2026-11-30", "hospital_readiness");
    const parsed = parseRewrittenStrategicQuestion(
      {
        strategicTopic: "short_stay_expansion",
        scenario:
          "Đơn vị dự kiến mở rộng thêm khu theo dõi ngắn ngày cho người bệnh sau thủ thuật tại Phòng khám Nội tổng quát.",
        prompt: "Nếu kế hoạch này triển khai trong thời gian tới, mức độ sẵn sàng tham gia của bạn như thế nào?",
        options: [
          { readinessLevel: 1, text: "Hiện tại tôi ưu tiên giữ ổn định công việc ngoại trú theo khung giờ hành chính quen thuộc." },
          { readinessLevel: 2, text: "Tôi khá thận trọng và cần nắm rõ điều kiện nhân sự, lịch trực trước khi cân nhắc tham gia." },
          { readinessLevel: 3, text: "Tôi sẵn sàng tham gia nếu được đào tạo bài bản và có giai đoạn chuyển tiếp phù hợp." },
          { readinessLevel: 4, text: "Tôi sẵn sàng nhận nhiệm vụ theo phân công của khoa khi đơn vị triển khai mở rộng dịch vụ." },
          { readinessLevel: 5, text: "Tôi chủ động xung phong tham gia sớm cùng nhóm nòng cốt để xây dựng quy trình vận hành ban đầu." },
        ],
      },
      original,
      "hospital_readiness",
      "seed-readiness-1",
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.questionKind).toBe("hospital_readiness");
    const levels = new Set(parsed?.options.map((o) => o.readinessLevel));
    expect(levels).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("keeps career_orientation intact through rewriteFailedQuestionFromExpertNotes and encodes STRATEGIC_CAREER::", async () => {
    const profile = createSampleProfile();
    const failedStrategic: CompetencyQuestion = {
      ...buildFallbackStrategicQuestion(profile, "2026-12-07", "career_orientation"),
      cviAudit: {
        iCvi: 0.67,
        passed: false,
        approvedExperts: 4,
        totalResponded: 6,
        coreAllApproved: false,
        status: "failed",
        expertScores: [
          {
            expertId: "exp_3",
            expertName: "Chuyên gia Đo lường MCQ/SJT",
            score: 2,
            isCore: true,
            modelUsed: "fake-local",
            evidence: "Cần cân bằng lại độ dài 5 phương án.",
          },
        ],
        auditedAt: new Date().toISOString(),
      },
    };

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.systemPrompt.includes("ĐỊNH HƯỚNG PHÁT TRIỂN NGHỀ NGHIỆP")) {
        return JSON.stringify([
          {
            strategicTopic: "career_rewrite_ok",
            scenario:
              "Phòng khám Nội tổng quát đang trao đổi cùng đội ngũ điều dưỡng về kế hoạch phát triển chuyên môn trong năm tới.",
            prompt: "Trong giai đoạn sắp tới, hướng phát triển nghề nghiệp nào phù hợp nhất với mong muốn của bạn?",
            options: [
              {
                careerTrack: "clinical_specialist",
                text: "Đào sâu kiến thức lâm sàng chuyên khoa để đồng hành cùng bác sĩ theo dõi người bệnh mạn tính hiệu quả.",
              },
              {
                careerTrack: "management_coord",
                text: "Tham gia học hỏi kỹ năng điều phối ca trực, sắp xếp luồng khám và hỗ trợ vận hành tập thể phòng khám.",
              },
              {
                careerTrack: "education_quality",
                text: "Tham gia biên soạn tài liệu hướng dẫn, cải tiến chất lượng dịch vụ và kèm cặp điều dưỡng mới hòa nhập.",
              },
              {
                careerTrack: "cross_functional",
                text: "Luân chuyển hỗ trợ nhiều phòng khám chuyên khoa khác nhau để rèn luyện sự linh hoạt và mở rộng kinh nghiệm.",
              },
              {
                careerTrack: "stable_outpatient",
                text: "Duy trì ổn định công việc chuyên môn hiện tại để chăm sóc người bệnh chu đáo và cân bằng cuộc sống gia đình.",
              },
            ],
          },
        ]);
      }
      return JSON.stringify({
        evidence: "Câu hỏi định hướng rõ ràng, cân bằng và trung lập.",
        score: 4,
        redTeamFlag: "",
      });
    });

    const result = await rewriteFailedQuestionFromExpertNotes(
      failedStrategic,
      profile,
      "2026-12-07",
      {
        maxRewriteAttempts: 2,
        transport,
        skipActivityLog: true,
      },
    );

    expect(result.question.cviAudit?.passed).toBe(true);
    expect(isStrategicQuestion(result.question)).toBe(true);
    expect(result.question.questionKind).toBe("career_orientation");
    expect(result.question.options.every((o) => Boolean(o.careerTrack))).toBe(true);

    const chosen = result.question.options[0];
    const encodedRef = encodeStrategicSourceRef(result.question, chosen);
    expect(encodedRef.startsWith(STRATEGIC_CAREER_PREFIX)).toBe(true);

    const resp: CompetencyResponse = {
      id: "cr-test-1",
      surveyId: "sv-test-1",
      weekKey: "2026-12-07",
      staffId: profile.staffId,
      questionIndex: result.question.index,
      domainCode: result.question.domainCode,
      positionScope: result.question.positionScope,
      selectedOptionId: chosen.id,
      bennerLevel: chosen.bennerLevel,
      sourceRef: encodedRef,
      answeredAt: new Date().toISOString(),
    };
    const strategicProfile = aggregateStaffStrategicProfile([resp]);
    expect(strategicProfile.careerSamples).toBe(1);
    expect(strategicProfile.dominantCareerTrack).toBe(chosen.careerTrack);
  });

  it("replenishes missing strategic question in a 25-question passed survey via auditAndReplenishExistingSurvey", async () => {
    const profile = createSampleProfile();
    const plan = computeAdaptivePlan([], 24);
    const base25 = buildFallbackQuestions(profile, computeAdaptivePlan([], 25), "2026-12-07")
      .slice(0, 25)
      .map((q, idx) => ({
        ...q,
        index: idx,
        cviAudit: {
          iCvi: 1,
          passed: true,
          approvedExperts: 6,
          totalResponded: 6,
          coreAllApproved: true,
          status: "passed" as const,
          expertScores: [],
          auditedAt: new Date().toISOString(),
        },
      }));

    expect(base25.some((q) => isStrategicQuestion(q))).toBe(false);

    const transport = createFakeLocalTier1Transport((req) => {
      if (req.systemPrompt.includes("phát triển nhân lực điều dưỡng")) {
        return JSON.stringify([
          {
            strategicTopic: "career_replenish",
            scenario:
              "Phòng khám Nội tổng quát chuẩn bị xây dựng lộ trình đào tạo và phát triển đội ngũ điều dưỡng trong năm tới.",
            prompt: "Hướng phát triển nghề nghiệp nào dưới đây phù hợp nhất với định hướng cá nhân của bạn?",
            options: [
              {
                careerTrack: "clinical_specialist",
                text: "Tập trung nâng cao chuyên môn lâm sàng chuyên sâu để hỗ trợ hiệu quả các nhóm bệnh mạn tính ngoại trú.",
              },
              {
                careerTrack: "management_coord",
                text: "Rèn luyện kỹ năng điều phối ca trực, phân bổ nguồn lực và hỗ trợ tổ chức vận hành nhóm phòng khám.",
              },
              {
                careerTrack: "education_quality",
                text: "Tham gia chuẩn hóa quy trình chuyên môn, cải tiến chất lượng dịch vụ và hướng dẫn đồng nghiệp mới.",
              },
              {
                careerTrack: "cross_functional",
                text: "Luân chuyển học hỏi thêm các vị trí chuyên khoa khác để mở rộng năng lực thích ứng đa dạng.",
              },
              {
                careerTrack: "stable_outpatient",
                text: "Giữ nhịp công việc ổn định tại vị trí hiện tại để tập trung chăm sóc người bệnh tận tâm mỗi ngày.",
              },
            ],
          },
        ]);
      }
      return JSON.stringify({
        evidence: "Đạt chuẩn CVI.",
        score: 4,
        redTeamFlag: "",
      });
    });

    const audited = await auditAndReplenishExistingSurvey(base25, profile, plan, "2026-12-07", {
      targetTotalQuestions: 25,
      transport,
      skipActivityLog: true,
      autoRefineRedTeamAdvisory: false,
    });

    expect(audited.questions).toHaveLength(25);
    const stratQs = audited.questions.filter((q) => isStrategicQuestion(q));
    expect(stratQs).toHaveLength(1);
    expect(stratQs[0].questionKind).toBe("career_orientation");
    expect(stratQs[0].cviAudit?.passed).toBe(true);
  });
});
