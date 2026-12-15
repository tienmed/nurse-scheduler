import { describe, expect, it } from "vitest";
import {
  auditTeamReportPrivacy,
  buildWeeklyEvaluationReportsData,
  enrichLegacyTeamReportFromOwner,
  resolveCompletedSurveyWeekKey,
  reviewWeeklyReportsWith6ExpertPanel,
} from "@/lib/competency-weekly-report";
import type {
  CompetencySummary,
  CompetencySurvey,
  Position,
  StaffMember,
} from "@/lib/types";

const MOCK_POSITIONS: Position[] = [
  { id: "pos-sh", name: "Đo sinh hiệu", area: "Khu A" },
  { id: "pos-tn", name: "Tiếp nhận", area: "Khu A" },
];

const MOCK_STAFF: StaffMember[] = [
  {
    id: "st-lan",
    code: "DD01",
    name: "Nguyễn Thị Lan Anh",
    email: "lananh@pnt.edu.vn",
    role: "viewer",
    active: true,
    prefersOvertime: false,
    positionIds: ["pos-sh"],
  },
  {
    id: "st-minh",
    code: "DD02",
    name: "Trần Quốc Minh",
    email: "quocminh@pnt.edu.vn",
    role: "viewer",
    active: true,
    prefersOvertime: false,
    positionIds: ["pos-tn"],
  },
];

const MOCK_SUMMARIES: CompetencySummary[] = [
  {
    id: "sm-1",
    weekKey: "2026-11-23",
    staffId: "st-lan",
    staffName: "Nguyễn Thị Lan Anh",
    radar: { C1: 3.0, C2: 3.0, C3: 3.0, P1: 3.0, P2: 3.0, P3: 3.0 },
    prevRadar: null,
    weakDomains: ["P2"],
    aiNarrativeNurse: "Ổn định",
    aiInsightManager: "Đồng thuận: 83%",
    completedAt: "2026-11-29T10:00:00.000Z",
  },
  {
    id: "sm-2",
    weekKey: "2026-11-30",
    staffId: "st-lan",
    staffName: "Nguyễn Thị Lan Anh",
    radar: { C1: 3.6, C2: 3.4, C3: 3.5, P1: 3.5, P2: 3.2, P3: 3.4 },
    prevRadar: { C1: 3.0, C2: 3.0, C3: 3.0, P1: 3.0, P2: 3.0, P3: 3.0 },
    weakDomains: ["P2"],
    aiNarrativeNurse: "Tiến bộ tốt",
    aiInsightManager: "Đồng thuận: 88%",
    completedAt: "2026-12-06T09:00:00.000Z",
  },
  {
    id: "sm-3",
    weekKey: "2026-11-30",
    staffId: "st-minh",
    staffName: "Trần Quốc Minh",
    radar: { C1: 3.2, C2: 3.1, C3: 2.8, P1: 3.0, P2: 2.7, P3: 3.0 },
    prevRadar: null,
    weakDomains: ["P2", "C3"],
    aiNarrativeNurse: "Cố gắng",
    aiInsightManager: "Đồng thuận: 50% - Cần quan sát trực tiếp",
    completedAt: "2026-12-06T11:00:00.000Z",
  },
];

const MOCK_SURVEYS: CompetencySurvey[] = [
  // Marker nội bộ phải bị bỏ qua khỏi thống kê
  {
    id: "project-direction",
    weekKey: "global",
    staffId: "__direction__",
    staffName: "Định hướng",
    primaryPositionId: "direction",
    primaryPositionName: "Định hướng",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [],
    status: "ready",
    generatedBy: "project-owner-direction",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

describe("Hệ thống 2 bảng đánh giá tuần & Tổ thẩm định 6 chuyên gia", () => {
  it("xác định đúng tuần khảo sát vừa kết thúc vào 11:30 Thứ Hai giờ Việt Nam", () => {
    // 2026-12-07 11:30 GMT+7 = 2026-12-07T04:30:00.000Z (Thứ Hai)
    const monday1130Vn = new Date("2026-12-07T04:30:00.000Z");
    expect(resolveCompletedSurveyWeekKey(monday1130Vn)).toBe("2026-11-30");

    // 2026-12-06 20:00 GMT+7 = 2026-12-06T13:00:00.000Z (Chủ Nhật)
    const sundayEveningVn = new Date("2026-12-06T13:00:00.000Z");
    expect(resolveCompletedSurveyWeekKey(sundayEveningVn)).toBe("2026-11-30");
  });

  it("tổng hợp chính xác tiến triển đa tuần cho Chủ dự án và bảo toàn ẩn danh 100% ở Bảng Tập thể", () => {
    const { ownerReport, teamReport, protectedIdentifiers } = buildWeeklyEvaluationReportsData({
      targetWeekKey: "2026-11-30",
      staff: MOCK_STAFF,
      externalSubscribers: [],
      positions: MOCK_POSITIONS,
      weeklySchedule: [],
      surveys: MOCK_SURVEYS,
      responses: [],
      summaries: MOCK_SUMMARIES,
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn",
        phaseFocus: "Phát triển CSKH trước và trong khám",
      },
      crossTrainingTargets: {
        "st-lan": {
          positionId: "pos-tn",
          positionName: "Tiếp nhận",
          targets: [{ positionId: "pos-tn", positionName: "Tiếp nhận" }],
          adaptabilityTargets: [{ positionId: "pos-tn", positionName: "Tiếp nhận" }],
          sustainabilityTargets: [],
          mode: "explore",
          cskhFocus: true,
          bhytFocus: false,
        },
      },
      anonymousFeedbacks: [{ text: "Tình huống tuần này rất sát thực tế", createdAt: "2026-12-06T12:00:00Z" }],
      now: new Date("2026-12-07T04:30:00.000Z"),
    });

    expect(ownerReport.phaseSnapshot.projectWeekNumber).toBe(2);
    expect(ownerReport.timelineTrend).toHaveLength(2);
    expect(ownerReport.kpiOverview.completedCount).toBe(2);
    expect(ownerReport.kpiOverview.participationRate).toBe(100);
    expect(ownerReport.kpiOverview.needsObservationCount).toBe(1);

    const lan = ownerReport.staffProgress.find((s) => s.staffId === "st-lan");
    expect(lan?.deltaFromPrev).toBeGreaterThan(0);
    expect(lan?.cskhFocus).toBe(true);

    const minh = ownerReport.staffProgress.find((s) => s.staffId === "st-minh");
    expect(minh?.needsDirectObservation).toBe(true);
    expect(minh?.consensusPercent).toBe(50);

    // Bảng Tập thể có đầy đủ Radar tập thể, KPI kết quả tuần, mục tiêu giai đoạn, gợi ý thực hành & hành trình tuần
    expect(teamReport.teamRadar).not.toBeNull();
    expect(teamReport.teamRadar?.C1).toBeGreaterThan(0);
    expect(teamReport.prevTeamRadar?.C1).toBe(3);
    expect(teamReport.collectiveMetrics?.completedCount).toBe(2);
    expect(teamReport.collectiveMetrics?.coveredDomainsCount).toBe(6);
    expect(teamReport.phaseContext?.phaseFocus).toContain("CSKH");
    expect(teamReport.weeklyJourney).toHaveLength(2);
    expect(teamReport.domainTrendSummary.every((d) => Boolean(d.practicalTip))).toBe(true);

    // Bảng Tập thể tuyệt đối không chứa tên, email hay mã định danh nhân sự
    const privacy = auditTeamReportPrivacy(teamReport, protectedIdentifiers);
    expect(privacy.passed).toBe(true);
    expect(privacy.violations).toHaveLength(0);
    expect(JSON.stringify(teamReport)).not.toContain("Lan Anh");
    expect(JSON.stringify(teamReport)).not.toContain("Quốc Minh");
    expect(JSON.stringify(teamReport)).not.toContain("lananh@pnt.edu.vn");
  });

  it("tự động làm giàu bản WeeklyTeamEvaluationReport cũ từ ownerReport mà không lộ dữ liệu cá nhân", () => {
    const { ownerReport, teamReport, protectedIdentifiers } = buildWeeklyEvaluationReportsData({
      targetWeekKey: "2026-11-30",
      staff: MOCK_STAFF,
      externalSubscribers: [],
      positions: MOCK_POSITIONS,
      weeklySchedule: [],
      surveys: MOCK_SURVEYS,
      responses: [],
      summaries: MOCK_SUMMARIES,
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn",
        phaseFocus: "Phát triển CSKH trước và trong khám",
      },
      crossTrainingTargets: {},
      anonymousFeedbacks: [],
    });

    // Giả lập bản lưu cũ trên Google Sheets chưa có các trường mới
    const legacyTeamReport = {
      ...teamReport,
      teamRadar: undefined,
      prevTeamRadar: undefined,
      missingDomains: undefined,
      collectiveMetrics: undefined,
      phaseContext: undefined,
      weeklyJourney: undefined,
      domainTrendSummary: teamReport.domainTrendSummary.map((d) => ({
        ...d,
        practicalTip: undefined,
      })),
    };

    const enriched = enrichLegacyTeamReportFromOwner(legacyTeamReport, ownerReport);
    expect(enriched.teamRadar?.C1).toBeGreaterThan(0);
    expect(enriched.prevTeamRadar?.C1).toBe(3);
    expect(enriched.collectiveMetrics?.completedCount).toBe(2);
    expect(enriched.phaseContext?.endGoal).toContain("vững chuyên môn");
    expect(enriched.weeklyJourney).toHaveLength(2);
    expect(enriched.domainTrendSummary.every((d) => Boolean(d.practicalTip))).toBe(true);

    const privacy = auditTeamReportPrivacy(enriched, protectedIdentifiers);
    expect(privacy.passed).toBe(true);
    expect(privacy.violations).toHaveLength(0);
  });

  it("Tổ thẩm định 6 chuyên gia không tự chấm đạt khi skipAI: true (trả pending_independent_review) và vẫn bắt lỗi ẩn danh nếu lộ danh tính", async () => {
    const { ownerReport, teamReport, protectedIdentifiers } = buildWeeklyEvaluationReportsData({
      targetWeekKey: "2026-11-30",
      staff: MOCK_STAFF,
      externalSubscribers: [],
      positions: MOCK_POSITIONS,
      weeklySchedule: [],
      surveys: MOCK_SURVEYS,
      responses: [],
      summaries: MOCK_SUMMARIES,
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn",
        phaseFocus: "Phát triển CSKH trước và trong khám",
      },
      crossTrainingTargets: {},
      anonymousFeedbacks: [],
    });

    const reviewOk = await reviewWeeklyReportsWith6ExpertPanel(
      ownerReport,
      teamReport,
      protectedIdentifiers,
      { skipAI: true, dryRun: true },
    );

    expect(reviewOk.totalExperts).toBe(6);
    expect(reviewOk.reviewedBy).toBe("pending-independent-review");
    expect(reviewOk.overallStatus).toBe("pending_independent_review");
    expect(reviewOk.opinions).toEqual([]);
    expect(reviewOk.approvedCount).toBe(0);
    expect(reviewOk.coreApprovedCount).toBe(0);
    expect(reviewOk.cviScore).toBe(0);
    expect(reviewOk.privacyAuditPassed).toBe(true);

    // Thử nghiệm âm: cố tình chèn tên cá nhân vào Bảng Tập thể -> vẫn phải phát hiện rò rỉ ẩn danh
    const leakedTeamReport = {
      ...teamReport,
      teamNarrative: "Tuần này Nguyễn Thị Lan Anh làm rất tốt.",
    };
    const reviewLeaked = await reviewWeeklyReportsWith6ExpertPanel(
      ownerReport,
      leakedTeamReport,
      protectedIdentifiers,
      { skipAI: true, dryRun: true },
    );

    expect(reviewLeaked.privacyAuditPassed).toBe(false);
    expect(reviewLeaked.overallStatus).toBe("pending_independent_review");
    expect(reviewLeaked.opinions).toEqual([]);
  });

  it("khớp đúng staffId của nhân sự Ngoài PK (không gắn tiền tố ext: thừa) vào KPI và danh sách tiến triển", () => {
    const extId = "ext-rhm-vu-thanh-hien";
    const { ownerReport } = buildWeeklyEvaluationReportsData({
      targetWeekKey: "2026-12-07",
      staff: MOCK_STAFF,
      externalSubscribers: [
        {
          id: extId,
          name: "Vũ Thanh Hiền",
          email: "hien@pnt.edu.vn",
          unit: "Phòng khám Răng Hàm Mặt (RHM)",
          channels: ["magazine", "competency"],
          active: true,
        },
      ],
      positions: MOCK_POSITIONS,
      weeklySchedule: [],
      surveys: [],
      responses: [],
      summaries: [
        {
          id: "sm-ext-1",
          weekKey: "2026-12-07",
          staffId: extId,
          staffName: "Vũ Thanh Hiền",
          radar: { C1: 3.8, C2: 3.7, C3: 3.9, P1: 3.6, P2: 3.8, P3: 3.7 },
          prevRadar: null,
          weakDomains: [],
          aiNarrativeNurse: "Ổn định",
          aiInsightManager: "Đồng thuận: 100%",
          completedAt: "2026-12-13T10:00:00.000Z",
        },
      ],
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn",
        phaseFocus: "Phát triển CSKH trước và trong khám",
      },
      crossTrainingTargets: {},
      anonymousFeedbacks: [],
    });

    expect(ownerReport.kpiOverview.totalTargetStaff).toBe(3);
    expect(ownerReport.kpiOverview.completedCount).toBe(1);
    const hienRow = ownerReport.staffProgress.find((s) => s.staffId === extId);
    expect(hienRow?.statusThisWeek).toBe("completed");
    expect(hienRow?.isExternal).toBe(true);
    expect(hienRow?.currentBennerLevel).toBeGreaterThan(3.5);
  });
});
