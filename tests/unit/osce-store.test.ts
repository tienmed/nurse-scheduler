import { describe, expect, it } from "vitest";
import { OSCE_SCENARIOS, type OsceRegistryPayload } from "@/lib/osce-scenarios";
import {
  OSCE_REGISTRY_MARKER_ID,
  OSCE_REGISTRY_STAFF_ID,
  canActorAccessOsceTab,
  filterAssignmentsForAssessor,
  isAssignmentOwnedByActor,
} from "@/lib/osce-store";
import { isMarkerSurveyRow } from "@/lib/sheet-document-store";

const sampleRegistry: OsceRegistryPayload = {
  designatedAssessorStaffIds: ["staff-a"],
  assignments: [
    {
      id: "asg-1",
      assessorStaffId: "staff-a",
      assessorName: "Điều dưỡng A",
      assessorEmail: "a@pnt.edu.vn",
      targetStaffId: "staff-c",
      targetStaffName: "Điều dưỡng C",
      targetPositionName: "Đo sinh hiệu",
      scenarioId: "osce-sh-01",
      assignedByEmail: "tienmed@gmail.com",
      assignedAt: "2026-12-20T01:00:00.000Z",
      status: "assigned",
    },
    {
      id: "asg-2",
      assessorStaffId: "staff-b",
      assessorName: "Điều dưỡng B",
      assessorEmail: "b@pnt.edu.vn",
      targetStaffId: "staff-d",
      targetStaffName: "Điều dưỡng D",
      targetPositionName: "Tiếp nhận",
      scenarioId: "osce-tn-01",
      assignedByEmail: "tienmed@gmail.com",
      assignedAt: "2026-12-20T01:05:00.000Z",
      status: "submitted",
      submittedAt: "2026-12-20T01:30:00.000Z",
      submissionId: "sub-secret-2",
    },
  ],
  submissions: [
    {
      id: "sub-secret-2",
      assignmentId: "asg-2",
      targetStaffId: "staff-d",
      targetStaffName: "Điều dưỡng D",
      targetPositionName: "Tiếp nhận",
      assessorStaffId: "staff-b",
      assessorName: "Điều dưỡng B",
      scenarioId: "osce-tn-01",
      checkedIds: ["tn1-priority"],
      flagIds: [],
      note: "Ghi chú kín",
      submittedAt: "2026-12-20T01:30:00.000Z",
    },
  ],
  updatedAt: "2026-12-20T01:30:00.000Z",
};

describe("OSCE Thực tế — Phân quyền cách ly & Marker-Row", () => {
  it("đủ 6 tình huống OSCE thực chiến cho 6 cụm vị trí", () => {
    expect(OSCE_SCENARIOS.length).toBe(6);
    for (const sc of OSCE_SCENARIOS) {
      expect(sc.checklistItems.length).toBeGreaterThanOrEqual(6);
      expect(sc.watchFlags.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("nhận diện Marker-Row OSCE để không bao giờ lọt vào khảo sát tuần thật", () => {
    expect(
      isMarkerSurveyRow({ id: OSCE_REGISTRY_MARKER_ID, staffId: OSCE_REGISTRY_STAFF_ID }),
    ).toBe(true);
  });

  it("chặn tuyệt đối điều dưỡng không được chỉ định và không có nhiệm vụ", () => {
    const outsider = {
      staffId: "staff-z",
      email: "z@pnt.edu.vn",
      capabilities: {
        isManager: false,
        isProjectOwner: false,
        canViewAllVtyt: false,
        isExternalOnly: false,
      },
    };
    expect(canActorAccessOsceTab(outsider, sampleRegistry)).toBe(false);
    expect(filterAssignmentsForAssessor(outsider, sampleRegistry)).toEqual([]);
  });

  it("chỉ trả đúng nhiệm vụ của từng điều dưỡng hỗ trợ, cách ly hoàn toàn kết quả và người khác", () => {
    const assessorA = {
      staffId: "staff-a",
      email: "a@pnt.edu.vn",
      capabilities: {
        isManager: false,
        isProjectOwner: false,
        canViewAllVtyt: false,
        isExternalOnly: false,
      },
    };
    expect(canActorAccessOsceTab(assessorA, sampleRegistry)).toBe(true);
    const listA = filterAssignmentsForAssessor(assessorA, sampleRegistry);
    expect(listA).toHaveLength(1);
    expect(listA[0].id).toBe("asg-1");
    expect(listA[0].targetStaffName).toBe("Điều dưỡng C");
    expect("submissionId" in listA[0]).toBe(false);
    expect(isAssignmentOwnedByActor(sampleRegistry.assignments[1], assessorA)).toBe(false);
  });

  it("cho phép Chủ dự án / Quản lý luôn truy cập tab OSCE Thực tế", () => {
    const manager = {
      staffId: "owner-1",
      email: "tienmed@gmail.com",
      capabilities: {
        isManager: true,
        isProjectOwner: true,
        canViewAllVtyt: true,
        isExternalOnly: false,
      },
    };
    expect(canActorAccessOsceTab(manager, sampleRegistry)).toBe(true);
  });
});
