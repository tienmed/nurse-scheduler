import { NextResponse } from "next/server";
import { resolveRequestActor } from "@/lib/session";
import { getAppData } from "@/lib/repository";
import { buildOwnerPreviewParticipantList } from "@/lib/competency-owner-preview";
import {
  OSCE_SCENARIOS,
  getOsceScenarioById,
  type OsceAssignment,
  type OsceSubmission,
} from "@/lib/osce-scenarios";
import {
  canActorAccessOsceTab,
  evaluateOsceSubmissionWith6Experts,
  filterAssignmentsForAssessor,
  isAssignmentOwnedByActor,
  loadOsceRegistry,
  saveOsceRegistry,
} from "@/lib/osce-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * [QWEN3] API OSCE Thực tế (Mobile Checklist) — Phân quyền & cách ly dữ liệu tuyệt đối.
 *
 * - GET:
 *   + Manager (`isManager`): nhận đầy đủ danh sách nhân sự, cấu hình chỉ định, nhiệm vụ & kết quả nộp.
 *   + Điều dưỡng được chỉ định (`canActorAccessOsceTab`): CHỈ nhận đúng danh sách nhiệm vụ giao cho chính mình
 *     và nội dung các tình huống thuộc nhiệm vụ đang chờ. KHÔNG trả danh sách phòng khám hay kết quả của ai.
 *   + Điều dưỡng không được chỉ định: 403 Forbidden.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("t");
    const { actor, appData } = await resolveRequestActor({ token });

    if (!actor) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để truy cập mục OSCE Thực tế." },
        { status: 401 },
      );
    }

    const registry = await loadOsceRegistry();

    if (actor.capabilities.isManager) {
      const resolvedData = appData || (await getAppData({ ignoreHorizon: true }));
      const participants = buildOwnerPreviewParticipantList(resolvedData);
      const staffOptions = participants.map((p) => ({
        staffId: p.staffId,
        name: p.name,
        email: p.email,
        primaryPositionName: p.primaryPositionName,
        isExternal: p.isExternal,
      }));

      return NextResponse.json({
        mode: "manager" as const,
        scenarios: OSCE_SCENARIOS,
        staffOptions,
        designatedAssessorStaffIds: registry.designatedAssessorStaffIds,
        assignments: registry.assignments,
        submissions: registry.submissions,
      });
    }

    if (!canActorAccessOsceTab(actor, registry)) {
      return NextResponse.json(
        { error: "Bạn chưa được phân công hỗ trợ khảo sát OSCE." },
        { status: 403 },
      );
    }

    const myAssignments = filterAssignmentsForAssessor(actor, registry);
    const openScenarioIds = new Set(
      myAssignments.filter((a) => a.status === "assigned").map((a) => a.scenarioId),
    );
    const allowedScenarios = OSCE_SCENARIOS.filter((sc) => openScenarioIds.has(sc.id));

    return NextResponse.json({
      mode: "assessor" as const,
      assessorName: actor.staffName,
      scenarios: allowedScenarios,
      myAssignments,
    });
  } catch (error) {
    console.error("[API /api/competency/osce GET] Lỗi:", error);
    return NextResponse.json(
      { error: "Không tải được dữ liệu OSCE Thực tế." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const token = typeof body.token === "string" ? body.token : null;
    const { actor, appData } = await resolveRequestActor({ token });

    if (!actor) {
      return NextResponse.json(
        { error: "Phiên đăng nhập không hợp lệ." },
        { status: 401 },
      );
    }

    const action = typeof body.action === "string" ? body.action : "";
    const registry = await loadOsceRegistry();

    // 1. Hành động dành cho điều dưỡng được giao nhiệm vụ: gửi phiếu checklist kín về Chủ dự án
    if (action === "submit_assignment") {
      if (!canActorAccessOsceTab(actor, registry)) {
        return NextResponse.json(
          { error: "Bạn không có quyền gửi phiếu khảo sát OSCE." },
          { status: 403 },
        );
      }

      const assignmentId = typeof body.assignmentId === "string" ? body.assignmentId.trim() : "";
      const assignment = registry.assignments.find((a) => a.id === assignmentId);
      if (!assignment) {
        return NextResponse.json(
          { error: "Không tìm thấy nhiệm vụ khảo sát được giao." },
          { status: 404 },
        );
      }
      if (!actor.capabilities.isManager && !isAssignmentOwnedByActor(assignment, actor)) {
        return NextResponse.json(
          { error: "Nhiệm vụ này không được giao cho tài khoản của bạn." },
          { status: 403 },
        );
      }
      if (assignment.status === "submitted") {
        return NextResponse.json(
          { error: "Phiếu khảo sát này đã được gửi kín về Chủ dự án trước đó." },
          { status: 409 },
        );
      }

      const scenario = getOsceScenarioById(assignment.scenarioId);
      if (!scenario) {
        return NextResponse.json({ error: "Tình huống OSCE không hợp lệ." }, { status: 400 });
      }

      const validCheckIds = new Set(scenario.checklistItems.map((i) => i.id));
      const validFlagIds = new Set(scenario.watchFlags.map((f) => f.id));
      const checkedIds = Array.isArray(body.checkedIds)
        ? Array.from(
            new Set(
              body.checkedIds.filter(
                (id): id is string => typeof id === "string" && validCheckIds.has(id),
              ),
            ),
          )
        : [];
      const flagIds = Array.isArray(body.flagIds)
        ? Array.from(
            new Set(
              body.flagIds.filter(
                (id): id is string => typeof id === "string" && validFlagIds.has(id),
              ),
            ),
          )
        : [];
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 800) : "";

      const nowIso = new Date().toISOString();
      const submission: OsceSubmission = {
        id: `osce-sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        assignmentId: assignment.id,
        targetStaffId: assignment.targetStaffId,
        targetStaffName: assignment.targetStaffName,
        targetPositionName: assignment.targetPositionName,
        assessorStaffId: assignment.assessorStaffId,
        assessorName: assignment.assessorName,
        scenarioId: assignment.scenarioId,
        checkedIds,
        flagIds,
        note,
        submittedAt: nowIso,
        expertEvaluation: null,
      };

      const nextAssignments = registry.assignments.map((a) =>
        a.id === assignment.id
          ? {
              ...a,
              status: "submitted" as const,
              submittedAt: nowIso,
              submissionId: submission.id,
            }
          : a,
      );

      await saveOsceRegistry({
        ...registry,
        assignments: nextAssignments,
        submissions: [submission, ...registry.submissions],
      });

      // Tuyệt đối không trả lại nội dung phiếu / kết quả chấm cho người hỗ trợ khảo sát
      return NextResponse.json({
        ok: true,
        assignmentId: assignment.id,
        status: "submitted",
        submittedAt: nowIso,
      });
    }

    // 2. Mọi hành động quản trị bên dưới CHỈ dành riêng cho Chủ dự án / Quản lý (`isManager`)
    if (!actor.capabilities.isManager) {
      return NextResponse.json(
        { error: "Chỉ Chủ dự án / Quản lý mới được thực hiện thao tác này." },
        { status: 403 },
      );
    }

    if (action === "toggle_assessor") {
      const staffId = typeof body.staffId === "string" ? body.staffId.trim() : "";
      const enabled = Boolean(body.enabled);
      if (!staffId) {
        return NextResponse.json({ error: "Thiếu mã nhân sự." }, { status: 400 });
      }
      const nextSet = new Set(registry.designatedAssessorStaffIds);
      if (enabled) nextSet.add(staffId);
      else nextSet.delete(staffId);

      const saved = await saveOsceRegistry({
        ...registry,
        designatedAssessorStaffIds: Array.from(nextSet),
      });
      return NextResponse.json({
        ok: true,
        designatedAssessorStaffIds: saved.designatedAssessorStaffIds,
      });
    }

    if (action === "create_assignment") {
      const assessorStaffId =
        typeof body.assessorStaffId === "string" ? body.assessorStaffId.trim() : "";
      const targetStaffId =
        typeof body.targetStaffId === "string" ? body.targetStaffId.trim() : "";
      const scenarioId = typeof body.scenarioId === "string" ? body.scenarioId.trim() : "";

      if (!assessorStaffId || !targetStaffId || !scenarioId) {
        return NextResponse.json(
          { error: "Vui lòng chọn đủ Người đi khảo sát, Người được khảo sát và Tình huống." },
          { status: 400 },
        );
      }
      if (assessorStaffId === targetStaffId) {
        return NextResponse.json(
          { error: "Không thể giao một điều dưỡng tự khảo sát chính mình." },
          { status: 400 },
        );
      }
      const scenario = getOsceScenarioById(scenarioId);
      if (!scenario) {
        return NextResponse.json({ error: "Tình huống OSCE không tồn tại." }, { status: 400 });
      }

      const resolvedData = appData || (await getAppData({ ignoreHorizon: true }));
      const participants = buildOwnerPreviewParticipantList(resolvedData);
      const assessor = participants.find((p) => p.staffId === assessorStaffId);
      const target = participants.find((p) => p.staffId === targetStaffId);
      if (!assessor || !target) {
        return NextResponse.json(
          { error: "Không tìm thấy nhân sự tương ứng trong danh sách." },
          { status: 404 },
        );
      }

      const duplicateOpen = registry.assignments.find(
        (a) =>
          a.status === "assigned" &&
          a.assessorStaffId === assessorStaffId &&
          a.targetStaffId === targetStaffId &&
          a.scenarioId === scenarioId,
      );
      if (duplicateOpen) {
        return NextResponse.json(
          { error: "Nhiệm vụ này đang chờ thực hiện, không cần giao trùng." },
          { status: 409 },
        );
      }

      const newAssignment: OsceAssignment = {
        id: `osce-asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        assessorStaffId: assessor.staffId,
        assessorName: assessor.name,
        assessorEmail: assessor.email,
        targetStaffId: target.staffId,
        targetStaffName: target.name,
        targetPositionName: target.primaryPositionName,
        scenarioId: scenario.id,
        assignedByEmail: actor.email,
        assignedAt: new Date().toISOString(),
        status: "assigned",
      };

      const nextDesignated = Array.from(
        new Set([...registry.designatedAssessorStaffIds, assessor.staffId]),
      );

      const saved = await saveOsceRegistry({
        ...registry,
        designatedAssessorStaffIds: nextDesignated,
        assignments: [newAssignment, ...registry.assignments],
      });

      return NextResponse.json({
        ok: true,
        assignment: newAssignment,
        designatedAssessorStaffIds: saved.designatedAssessorStaffIds,
        assignments: saved.assignments,
      });
    }

    if (action === "delete_assignment") {
      const assignmentId = typeof body.assignmentId === "string" ? body.assignmentId.trim() : "";
      if (!assignmentId) {
        return NextResponse.json({ error: "Thiếu mã nhiệm vụ." }, { status: 400 });
      }
      const nextAssignments = registry.assignments.filter((a) => a.id !== assignmentId);
      const saved = await saveOsceRegistry({
        ...registry,
        assignments: nextAssignments,
      });
      return NextResponse.json({ ok: true, assignments: saved.assignments });
    }

    if (action === "submit_manager_direct") {
      const targetStaffId =
        typeof body.targetStaffId === "string" ? body.targetStaffId.trim() : "";
      const scenarioId = typeof body.scenarioId === "string" ? body.scenarioId.trim() : "";
      const scenario = getOsceScenarioById(scenarioId);
      if (!targetStaffId || !scenario) {
        return NextResponse.json(
          { error: "Vui lòng chọn Người được khảo sát và Tình huống hợp lệ." },
          { status: 400 },
        );
      }

      const resolvedData = appData || (await getAppData({ ignoreHorizon: true }));
      const participants = buildOwnerPreviewParticipantList(resolvedData);
      const target = participants.find((p) => p.staffId === targetStaffId);
      if (!target) {
        return NextResponse.json({ error: "Không tìm thấy người được khảo sát." }, { status: 404 });
      }

      const validCheckIds = new Set(scenario.checklistItems.map((i) => i.id));
      const validFlagIds = new Set(scenario.watchFlags.map((f) => f.id));
      const checkedIds = Array.isArray(body.checkedIds)
        ? Array.from(
            new Set(
              body.checkedIds.filter(
                (id): id is string => typeof id === "string" && validCheckIds.has(id),
              ),
            ),
          )
        : [];
      const flagIds = Array.isArray(body.flagIds)
        ? Array.from(
            new Set(
              body.flagIds.filter(
                (id): id is string => typeof id === "string" && validFlagIds.has(id),
              ),
            ),
          )
        : [];
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 800) : "";

      const nowIso = new Date().toISOString();
      const submission: OsceSubmission = {
        id: `osce-sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        targetStaffId: target.staffId,
        targetStaffName: target.name,
        targetPositionName: target.primaryPositionName,
        assessorStaffId: actor.staffId || "__owner__",
        assessorName: `${actor.staffName || "Chủ dự án"} (Trực tiếp)`,
        scenarioId: scenario.id,
        checkedIds,
        flagIds,
        note,
        submittedAt: nowIso,
        expertEvaluation: null,
      };

      const saved = await saveOsceRegistry({
        ...registry,
        submissions: [submission, ...registry.submissions],
      });

      return NextResponse.json({
        ok: true,
        submission,
        submissions: saved.submissions,
      });
    }

    if (action === "evaluate_submission") {
      const submissionId = typeof body.submissionId === "string" ? body.submissionId.trim() : "";
      const submission = registry.submissions.find((s) => s.id === submissionId);
      if (!submission) {
        return NextResponse.json({ error: "Không tìm thấy phiếu OSCE." }, { status: 404 });
      }

      const evaluation = await evaluateOsceSubmissionWith6Experts(submission);
      const nextSubmissions = registry.submissions.map((s) =>
        s.id === submissionId ? { ...s, expertEvaluation: evaluation } : s,
      );
      await saveOsceRegistry({
        ...registry,
        submissions: nextSubmissions,
      });

      return NextResponse.json({
        ok: true,
        submissionId,
        expertEvaluation: evaluation,
        submissions: nextSubmissions,
      });
    }

    return NextResponse.json({ error: "Hành động không được hỗ trợ." }, { status: 400 });
  } catch (error) {
    console.error("[API /api/competency/osce POST] Lỗi:", error);
    return NextResponse.json(
      { error: "Không xử lý được yêu cầu OSCE Thực tế." },
      { status: 500 },
    );
  }
}
