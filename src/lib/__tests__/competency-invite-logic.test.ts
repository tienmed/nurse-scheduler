import { describe, expect, it } from "vitest";
import {
  buildDynamicWeeklyInviteCopy,
  buildInviteBreakdown,
  computePriorParticipationMap,
  computeProgramWeekNumber,
} from "@/lib/competency-invite-logic";

describe("competency-invite-logic", () => {
  it("tính đúng số thứ tự tuần chương trình từ mốc 2026-11-30", () => {
    expect(computeProgramWeekNumber("2026-11-30")).toBe(1);
    expect(computeProgramWeekNumber("2026-12-07")).toBe(2);
    expect(computeProgramWeekNumber("2026-12-14")).toBe(3);
    expect(computeProgramWeekNumber("2026-12-28")).toBe(5);
    expect(computeProgramWeekNumber("2026-11-23")).toBe(1);
  });

  it("tính đúng lịch sử tham gia đợt trước (bao gồm cả completed và làm dở >= 1 câu, bỏ qua tuần hiện tại và marker)", () => {
    const map = computePriorParticipationMap({
      currentWeekKey: "2026-12-07",
      surveys: [
        { id: "s1", staffId: "nv-1", weekKey: "2026-11-30", status: "completed" },
        { id: "s2", staffId: "nv-2", weekKey: "2026-11-30", status: "in_progress" },
        { id: "s3", staffId: "nv-3", weekKey: "2026-11-30", status: "ready" },
        { id: "s4", staffId: "nv-4", weekKey: "2026-12-07", status: "in_progress" },
        { id: "m1", staffId: "__eval_owner__", weekKey: "2026-11-30", status: "completed" },
      ],
      responses: [
        { surveyId: "s3", staffId: "nv-3", weekKey: "2026-11-30", questionIndex: 0 },
        { surveyId: "s4", staffId: "nv-4", weekKey: "2026-12-07", questionIndex: 0 },
      ],
      summaries: [
        { staffId: "nv-1", weekKey: "2026-11-30" },
      ],
    });

    expect(map.get("nv-1")).toMatchObject({
      hasParticipatedBefore: true,
      priorWeeksCount: 1,
      priorStatus: "completed",
      participatedLastWeek: true,
    });
    expect(map.get("nv-2")).toMatchObject({
      hasParticipatedBefore: true,
      priorWeeksCount: 1,
      priorStatus: "in_progress",
      participatedLastWeek: true,
    });
    // nv-3 có status ready nhưng đã trả lời >= 1 câu ở tuần 1 -> vẫn tính là đã tham gia đợt trước
    expect(map.get("nv-3")).toMatchObject({
      hasParticipatedBefore: true,
      priorWeeksCount: 1,
      priorStatus: "in_progress",
      participatedLastWeek: true,
    });
    // nv-4 chỉ mới làm ở tuần hiện tại (2026-12-07) -> chưa tính là đã tham gia đợt trước
    expect(map.has("nv-4")).toBe(false);
    // Bỏ qua marker row __eval_owner__
    expect(map.has("__eval_owner__")).toBe(false);
  });

  it("thống kê breakdown 2 chiều chính xác", () => {
    const b = buildInviteBreakdown([
      { consentGroup: "accepted", hasParticipatedBefore: true },
      { consentGroup: "accepted", hasParticipatedBefore: true },
      { consentGroup: "accepted", hasParticipatedBefore: false },
      { consentGroup: "pending", hasParticipatedBefore: true },
      { consentGroup: "pending", hasParticipatedBefore: false },
      { consentGroup: "declined", hasParticipatedBefore: false },
    ]);

    expect(b).toEqual({
      accepted: 3,
      pending: 2,
      declined: 1,
      acceptedReturning: 2,
      acceptedNew: 1,
      pendingReturning: 1,
      pendingNew: 1,
      declinedReturning: 0,
      declinedNew: 1,
      returningTotal: 3,
      notYetParticipatedTotal: 3,
    });
  });

  it("tự động thay đổi nội dung theo từng tuần, trạng thái đồng thuận và số tuần đã tham gia (không lộ thông tin cá nhân, không phải bài thi)", () => {
    const week2Returning = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-07",
      programWeekNumber: 2,
      consentGroup: "accepted",
      hasParticipatedBefore: true,
      priorWeeksCount: 1,
      priorStatus: "completed",
      participatedLastWeek: true,
    });

    const week3Returning = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-14",
      programWeekNumber: 3,
      consentGroup: "accepted",
      hasParticipatedBefore: true,
      priorWeeksCount: 2,
      priorStatus: "completed",
      participatedLastWeek: true,
    });

    const week5Milestone = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-28",
      programWeekNumber: 5,
      consentGroup: "accepted",
      hasParticipatedBefore: true,
      priorWeeksCount: 4,
      priorStatus: "completed",
      participatedLastWeek: true,
    });

    const week2AcceptedNew = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-07",
      programWeekNumber: 2,
      consentGroup: "accepted",
      hasParticipatedBefore: false,
      priorWeeksCount: 0,
    });

    const week2PendingNew = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-07",
      programWeekNumber: 2,
      consentGroup: "pending",
      hasParticipatedBefore: false,
      priorWeeksCount: 0,
    });

    const week2Declined = buildDynamicWeeklyInviteCopy({
      weekKey: "2026-12-07",
      programWeekNumber: 2,
      consentGroup: "declined",
      hasParticipatedBefore: false,
      priorWeeksCount: 0,
    });

    // Tiêu đề tự động thay đổi giữa các tuần mà không cần sửa tay
    expect(week2Returning.subject).not.toBe(week3Returning.subject);
    expect(week3Returning.subject).not.toBe(week5Milestone.subject);
    expect(week5Milestone.introHtml).toContain("4 tuần");

    // Tuần 2 không còn chữ "Buổi mở đầu"
    expect(week2Returning.badgeText).not.toContain("Mở đầu");
    expect(week2AcceptedNew.badgeText).toContain("Tuần 2");

    // Mọi nhóm đều giữ thông điệp cốt lõi: không phải bài thi & không lộ thông tin cá nhân
    for (const copy of [
      week2Returning,
      week2AcceptedNew,
      week2PendingNew,
      week2Declined,
    ]) {
      const combined = `${copy.bodyHtml} ${copy.highlights.join(" ")}`.toLowerCase();
      expect(combined).toContain("không phải");
      expect(combined).toContain("không lộ thông tin cá nhân");
    }

    // Nhóm declined giữ cam kết KHÔNG ghi nhận dữ liệu
    expect(week2Declined.highlights.join(" ")).toContain("KHÔNG ghi nhận dữ liệu");
  });
});
