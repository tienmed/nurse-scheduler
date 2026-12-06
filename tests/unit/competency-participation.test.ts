import { describe, expect, it } from "vitest";
import {
  computeStaffParticipation,
  formatVnDateTime,
  summarizeTeamParticipation,
} from "@/lib/competency-participation";

const makeSurvey = (
  weekKey: string,
  status: "ready" | "in_progress" | "completed" = "ready",
  questionCount = 24,
) => ({
  id: `cs-${weekKey}-st1`,
  weekKey,
  status,
  questions: Array.from({ length: questionCount }, (_, idx) => ({
    id: `q-${idx}`,
    index: idx,
    domainCode: "C1" as const,
    positionScope: "primary" as const,
    positionName: "Tiếp nhận",
    scenario: `S${idx}`,
    prompt: `P${idx}`,
    sourceRef: "Ref",
    options: [],
  })),
  updatedAt: "2026-12-06T10:00:00.000Z",
});

describe("competency-participation", () => {
  it("nhận diện chính xác trạng thái đang làm dở và khử trùng lặp questionIndex", () => {
    const survey = makeSurvey("2026-W49", "in_progress", 24);
    const result = computeStaffParticipation({
      weekKey: "2026-W49",
      currentSurvey: survey,
      staffSummaries: [],
      staffResponses: [
        {
          surveyId: survey.id,
          weekKey: "2026-W49",
          questionIndex: 0,
          answeredAt: "2026-12-06T12:00:00.000Z",
        },
        {
          surveyId: survey.id,
          weekKey: "2026-W49",
          questionIndex: 0,
          answeredAt: "2026-12-06T12:05:00.000Z",
        },
        {
          surveyId: survey.id,
          weekKey: "2026-W49",
          questionIndex: 1,
          answeredAt: "2026-12-06T12:10:00.000Z",
        },
        {
          surveyId: survey.id,
          weekKey: "2026-W49",
          questionIndex: 2,
          answeredAt: "2026-12-06T12:15:00.000Z",
        },
      ],
    });

    expect(result.status).toBe("in_progress");
    expect(result.answeredCount).toBe(3);
    expect(result.totalQuestions).toBe(24);
    expect(result.completionPercent).toBe(13);
    expect(result.lastActivityAt).toBe("2026-12-06T12:15:00.000Z");
    expect(result.completedAt).toBeNull();
    expect(result.hasAnyParticipation).toBe(true);
    expect(result.incompleteWeeksCount).toBe(1);
    expect(result.latestIncompleteWeekKey).toBe("2026-W49");
  });

  it("nhận diện thành viên đã hoàn tất tuần trước nhưng tuần này đang làm dở", () => {
    const survey = makeSurvey("2026-W49", "ready", 24);
    const result = computeStaffParticipation({
      weekKey: "2026-W49",
      currentSurvey: survey,
      staffSummaries: [
        { weekKey: "2026-W48", completedAt: "2026-11-29T10:00:00.000Z" },
      ],
      staffResponses: [
        {
          surveyId: survey.id,
          weekKey: "2026-W49",
          questionIndex: 4,
          answeredAt: "2026-12-06T13:00:00.000Z",
        },
      ],
    });

    expect(result.status).toBe("in_progress");
    expect(result.answeredCount).toBe(1);
    expect(result.incompleteWeeksCount).toBe(1);
    expect(result.hasAnyParticipation).toBe(true);
  });

  it("nhận diện trạng thái đã hoàn tất tuần hiện tại (kể cả nộp sớm bỏ qua câu)", () => {
    const survey = makeSurvey("2026-W49", "completed", 24);
    const result = computeStaffParticipation({
      weekKey: "2026-W49",
      currentSurvey: survey,
      staffSummaries: [
        { weekKey: "2026-W49", completedAt: "2026-12-06T14:30:00.000Z" },
      ],
      staffResponses: Array.from({ length: 18 }, (_, i) => ({
        surveyId: survey.id,
        weekKey: "2026-W49",
        questionIndex: i,
        answeredAt: "2026-12-06T14:20:00.000Z",
      })),
    });

    expect(result.status).toBe("completed");
    expect(result.answeredCount).toBe(18);
    expect(result.completionPercent).toBe(75);
    expect(result.completedAt).toBe("2026-12-06T14:30:00.000Z");
    expect(result.incompleteWeeksCount).toBe(0);
  });

  it("phân biệt rõ chưa bắt đầu (có đề, 0 câu) và chưa sinh đề", () => {
    const notStarted = computeStaffParticipation({
      weekKey: "2026-W49",
      currentSurvey: makeSurvey("2026-W49", "ready", 24),
      staffSummaries: [],
      staffResponses: [],
    });
    expect(notStarted.status).toBe("not_started");
    expect(notStarted.answeredCount).toBe(0);
    expect(notStarted.lastActivityAt).toBeNull();
    expect(notStarted.hasAnyParticipation).toBe(false);

    const noSurvey = computeStaffParticipation({
      weekKey: "2026-W49",
      currentSurvey: null,
      staffSummaries: [],
      staffResponses: [],
    });
    expect(noSurvey.status).toBe("no_survey");
    expect(noSurvey.totalQuestions).toBe(0);
    expect(noSurvey.hasAnyParticipation).toBe(false);
  });

  it("tổng hợp đúng số lượng đội ngũ theo 4 trạng thái và everParticipatedCount", () => {
    const items = [
      computeStaffParticipation({
        weekKey: "2026-W49",
        currentSurvey: makeSurvey("2026-W49", "completed"),
        staffSummaries: [{ weekKey: "2026-W49", completedAt: "2026-12-06T10:00:00.000Z" }],
        staffResponses: [],
      }),
      computeStaffParticipation({
        weekKey: "2026-W49",
        currentSurvey: makeSurvey("2026-W49", "in_progress"),
        staffSummaries: [],
        staffResponses: [
          {
            surveyId: "cs-2026-W49-st1",
            weekKey: "2026-W49",
            questionIndex: 0,
            answeredAt: "2026-12-06T11:00:00.000Z",
          },
        ],
      }),
      computeStaffParticipation({
        weekKey: "2026-W49",
        currentSurvey: makeSurvey("2026-W49", "ready"),
        staffSummaries: [],
        staffResponses: [],
      }),
      computeStaffParticipation({
        weekKey: "2026-W49",
        currentSurvey: null,
        staffSummaries: [{ weekKey: "2026-W48", completedAt: "2026-11-29T10:00:00.000Z" }],
        staffResponses: [],
      }),
    ];

    const summary = summarizeTeamParticipation("2026-W49", items);
    expect(summary).toEqual({
      weekKey: "2026-W49",
      totalEligible: 4,
      completedCount: 1,
      inProgressCount: 1,
      notStartedCount: 1,
      noSurveyCount: 1,
      everParticipatedCount: 3,
    });
  });

  it("định dạng ngày giờ Việt Nam chuẩn dd/mm/yyyy, hh:mm:ss (24h, không ra 24:xx)", () => {
    // 2026-12-05T17:05:09Z = 2026-12-06 00:05:09 GMT+7
    expect(formatVnDateTime("2026-12-05T17:05:09.000Z")).toBe(
      "06/12/2026, 00:05:09",
    );
    expect(formatVnDateTime(null)).toBe("");
  });
});
