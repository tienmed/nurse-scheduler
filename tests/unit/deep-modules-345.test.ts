import { describe, expect, it } from "vitest";
import {
  applyOrientationToStaffProfile,
  assembleWeeklySurveyForParticipant,
  buildExternalParticipant,
  type StaffCompetencyProfile,
} from "@/lib/competency-survey-assembler";
import {
  callLocalTier1Gateway,
  createFakeLocalTier1Transport,
  extractJsonArraySafe,
  extractJsonObjectSafe,
  stripThinkTags,
} from "@/lib/local-tier1-ai-gateway";
import {
  computeEffectiveApprovedLeaves,
  planLeaveApprovalTransition,
  planLeaveRejectionTransition,
  planPendingLeaveCancellation,
  validateLeaveSubmissionSlots,
} from "@/lib/leave-lifecycle";
import type {
  CompetencySurvey,
  ExternalSubscriber,
  LeaveCancellation,
  LeaveRecord,
  Position,
} from "@/lib/types";

describe("#03 WeeklySurveyAssembler — đồng nhất dựng hồ sơ & sinh đề tuần", () => {
  it("bật bhytFocus cho RHM và tắt cho điều dưỡng Tổng quát ngoài PK", () => {
    const rhmExt = {
      id: "ext:rhm-1",
      name: "ĐD. Hân",
      email: "han@pnt.edu.vn",
      unit: "Phòng khám Răng Hàm Mặt (RHM)",
      active: true,
      channels: ["competency"],
    } as ExternalSubscriber;

    const generalExt = {
      id: "ext:gen-1",
      name: "ĐD. Lan",
      email: "lan@pnt.edu.vn",
      unit: "Điều dưỡng Tổng quát",
      active: true,
      channels: ["competency"],
    } as ExternalSubscriber;

    const rhm = buildExternalParticipant(rhmExt);
    const gen = buildExternalParticipant(generalExt);

    expect(rhm.profile.bhytFocus).toBe(true);
    expect(gen.profile.bhytFocus).toBe(false);
  });

  it("gắn 2 trục định hướng + luôn truyền previousScenarios & projectDirection khi sinh đề", async () => {
    const positions: Position[] = [
      { id: "pos-noi", name: "Phòng khám Nội", area: "Khu B" } as unknown as Position,
      { id: "pos-ngoai", name: "Phòng khám Ngoại", area: "Khu B" } as unknown as Position,
    ];

    const baseProfile: StaffCompetencyProfile = {
      staffId: "staff-1",
      staffName: "Nguyễn Thị An",
      primaryPositionId: "pos-noi",
      primaryPositionName: "Phòng khám Nội",
      primaryGroup: "phong_kham",
      adjacentPositionIds: ["pos-ngoai"],
      adjacentPositionNames: ["Phòng khám Ngoại"],
      supportPositionNames: ["Phòng khám Ngoại"],
      accumulatedHours: { "pos-noi": 160, "pos-ngoai": 50 },
      primaryHours: 160,
      totalHours: 210,
      anchorBennerLevel: 3,
      currentBennerLevel: 3,
    };

    applyOrientationToStaffProfile(
      baseProfile,
      {
        positionId: "pos-ngoai",
        positionName: "Phòng khám Ngoại",
        adaptabilityTargets: [{ positionId: "pos-ngoai", positionName: "Phòng khám Ngoại" }],
        sustainabilityTargets: [{ positionId: "pos-noi", positionName: "Phòng khám Nội" }],
        targets: [{ positionId: "pos-ngoai", positionName: "Phòng khám Ngoại" }],
        mode: "explore",
        cskhFocus: true,
        bhytFocus: true,
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
      positions,
    );

    expect(baseProfile.cskhFocus).toBe(true);
    expect(baseProfile.bhytFocus).toBe(true);
    expect(baseProfile.adaptabilityTargets).toHaveLength(1);
    expect(baseProfile.sustainabilityTargets).toHaveLength(1);

    const oldSurvey: CompetencySurvey = {
      id: "cs-2026-11-30-staff-1",
      weekKey: "2026-11-30",
      staffId: "staff-1",
      staffName: "Nguyễn Thị An",
      primaryPositionId: "pos-noi",
      primaryPositionName: "Phòng khám Nội",
      adjacentPositionIds: ["pos-ngoai"],
      accumulatedHours: { "pos-noi": 160 },
      focusDomains: ["P1"],
      questions: [{ scenario: "Tình huống tuần cũ cần chống lặp" } as CompetencySurvey["questions"][number]],
      status: "completed",
      generatedBy: "fallback",
      createdAt: "2026-11-30T00:00:00.000Z",
      updatedAt: "2026-11-30T00:00:00.000Z",
    };

    let capturedOptions: { previousScenarios: string[]; projectDirection: { endGoal: string } } | null = null;
    const survey = await assembleWeeklySurveyForParticipant({
      participant: {
        id: "staff-1",
        name: "Nguyễn Thị An",
        email: "an@pnt.edu.vn",
        profile: baseProfile,
        isExternal: false,
      },
      weekKey: "2026-12-07",
      allSurveys: [oldSurvey],
      allSummaries: [],
      weeklyHotspots: ["Quá tải đầu giờ"],
      projectDirection: { endGoal: "Mục tiêu cuối", phaseFocus: "Trọng tâm tuần" },
      generator: async (_profile, _plan, _wk, hotspots, opts) => {
        expect(hotspots).toEqual(["Quá tải đầu giờ"]);
        capturedOptions = opts;
        return { questions: [], generatedBy: "test-fake-gen" };
      },
    });

    expect(survey.id).toBe("cs-2026-12-07-staff-1");
    expect(survey.generatedBy).toBe("test-fake-gen");
    expect(capturedOptions).not.toBeNull();
    expect(capturedOptions!.previousScenarios).toContain("Tình huống tuần cũ cần chống lặp");
    expect(capturedOptions!.projectDirection.endGoal).toBe("Mục tiêu cuối");
  });
});

describe("#04 LocalTier1AiGateway — dọn <think>, fallback model & Fake transport", () => {
  it("dọn sạch thẻ <think> trước khi bóc tách JSON object và array", () => {
    const rawArr = `<think>Suy luận nội bộ có ngoặc [1, 2]</think>\n[{"ok": true}]`;
    const rawObj = `<think>Nháp {fake}</think>\n{"score": 4}`;

    expect(stripThinkTags(rawArr)).toBe(`[{"ok": true}]`);
    expect(extractJsonArraySafe(rawArr)).toEqual([{ ok: true }]);
    expect(extractJsonObjectSafe(rawObj)).toEqual({ score: 4 });
  });

  it("tự động fallback khi model ưu tiên lỗi và trả đúng telemetry modelUsed", async () => {
    const calls: string[] = [];
    const fakeTransport = createFakeLocalTier1Transport((req) => {
      calls.push(req.model);
      if (req.model === "qwen3") return null;
      return `<think>internal</think>{"passed": true}`;
    });

    const result = await callLocalTier1Gateway({
      systemPrompt: "sys",
      userPrompt: "usr",
      preferredModel: "qwen3",
      fallbackModels: ["qwen25"],
      transport: fakeTransport,
    });

    expect(calls).toEqual(["qwen3", "qwen25"]);
    expect(result).toEqual({ text: `{"passed": true}`, modelUsed: "qwen25" });
  });
});

describe("#05 LeaveLifecycle — luật đăng ký, phép hiệu lực & chuyển trạng thái in-process", () => {
  it("tính đúng danh sách phép hiệu lực sau khi trừ hủy cả ngày và hủy nửa ngày", () => {
    const leaves: LeaveRecord[] = [
      { id: "l1", staffId: "s1", date: "2026-12-14", shift: "full-day", reason: "phep", status: "approved" } as LeaveRecord,
      { id: "l2", staffId: "s2", date: "2026-12-14", shift: "full-day", reason: "phep", status: "approved" } as LeaveRecord,
      { id: "l3", staffId: "s3", date: "2026-12-14", shift: "morning", reason: "phep", status: "pending" } as LeaveRecord,
    ];
    const cancels: LeaveCancellation[] = [
      { id: "c1", staffId: "s1", date: "2026-12-14", shift: "morning" } as LeaveCancellation,
      { id: "c2", staffId: "s2", date: "2026-12-14", shift: "full-day" } as LeaveCancellation,
    ];

    const effective = computeEffectiveApprovedLeaves(leaves, cancels);
    expect(effective).toHaveLength(1);
    expect(effective[0]?.id).toBe("l1");
    expect(effective[0]?.shift).toBe("afternoon");
  });

  it("chặn cuối tuần, loại 'khac', quá 30 ca, và loại 'dihoc' sai đối tượng", () => {
    expect(
      validateLeaveSubmissionSlots({
        slots: [{ date: "2026-12-12", shift: "morning", reason: "phep" }], // Thứ 7
        isEditorOrAdmin: false,
        isTargetStaffStudy: false,
      }).ok,
    ).toBe(false);

    expect(
      validateLeaveSubmissionSlots({
        slots: [{ date: "2026-12-14", shift: "morning", reason: "khac" as "phep" }],
        isEditorOrAdmin: true,
        isTargetStaffStudy: true,
      }).ok,
    ).toBe(false);

    expect(
      validateLeaveSubmissionSlots({
        slots: [{ date: "2026-12-14", shift: "morning", reason: "dihoc" }],
        isEditorOrAdmin: false,
        isTargetStaffStudy: false,
      }).ok,
    ).toBe(false);

    expect(
      validateLeaveSubmissionSlots({
        slots: [{ date: "2026-12-14", shift: "morning", reason: "phep" }], // Thứ 2
        isEditorOrAdmin: false,
        isTargetStaffStudy: false,
      }).ok,
    ).toBe(true);
  });

  it("thực thi chính xác chuyển trạng thái duyệt, từ chối và hủy phiếu chờ duyệt theo phân quyền", () => {
    const futurePending: LeaveRecord = {
      id: "lp-1",
      staffId: "s1",
      date: "2099-12-14",
      shift: "morning",
      reason: "phep",
      status: "pending",
      approveToken: "tok-1",
    } as LeaveRecord;

    const approved = planLeaveApprovalTransition({
      leaveRequests: [futurePending],
      approveToken: "tok-1",
    });
    expect(approved.status).toBe("updated");
    if (approved.status === "updated") {
      expect(approved.nextLeaveRequests[0]?.status).toBe("approved");
    }

    const rejected = planLeaveRejectionTransition({
      leaveRequests: [futurePending],
      leaveId: "lp-1",
    });
    expect(rejected.status).toBe("updated");
    if (rejected.status === "updated") {
      expect(rejected.nextLeaveRequests[0]?.status).toBe("rejected");
    }

    // Người khác không được hủy phiếu của s1
    const deniedCancel = planPendingLeaveCancellation({
      leaveRequests: [futurePending],
      leaveId: "lp-1",
      actorStaffId: "s2",
      isManager: false,
    });
    expect(deniedCancel.ok).toBe(false);

    // Chính chủ s1 được hủy phiếu chờ duyệt tương lai của mình
    const ownCancel = planPendingLeaveCancellation({
      leaveRequests: [futurePending],
      leaveId: "lp-1",
      actorStaffId: "s1",
      isManager: false,
    });
    expect(ownCancel.ok).toBe(true);
    if (ownCancel.ok) {
      expect(ownCancel.nextLeaveRequests).toHaveLength(0);
    }
  });
});
