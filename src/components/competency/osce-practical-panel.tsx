"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock3,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  OsceAssignment,
  OsceScenario,
  OsceSubmission,
} from "@/lib/osce-scenarios";
import type { PublicAssessorAssignment } from "@/lib/osce-store";

interface StaffOption {
  staffId: string;
  name: string;
  email: string;
  primaryPositionName: string;
  isExternal: boolean;
}

interface ManagerPayload {
  mode: "manager";
  scenarios: OsceScenario[];
  staffOptions: StaffOption[];
  designatedAssessorStaffIds: string[];
  assignments: OsceAssignment[];
  submissions: OsceSubmission[];
}

interface AssessorPayload {
  mode: "assessor";
  assessorName: string;
  scenarios: OsceScenario[];
  myAssignments: PublicAssessorAssignment[];
}

type OsceApiPayload = ManagerPayload | AssessorPayload;

interface OscePracticalPanelProps {
  accessToken?: string;
}

function formatVnShort(iso?: string): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

/**
 * [QWEN3] Giao diện Mobile-first cho tab con "OSCE Thực tế".
 * - Vai trò Điều dưỡng được chỉ định (`mode === "assessor"`): chỉ thấy nhiệm vụ được giao cho chính mình,
 *   chạm Tick / Bỏ tick, gửi kín về Chủ dự án và không xem được danh sách hay kết quả của ai.
 * - Vai trò Chủ dự án / Quản lý (`mode === "manager"`): chỉ định người hỗ trợ, giao cụ thể tình huống,
 *   tự khảo sát trực tiếp và kích hoạt Hội đồng 6 Chuyên gia đánh giá độc lập.
 */
export function OscePracticalPanel({ accessToken }: OscePracticalPanelProps) {
  const [data, setData] = useState<OsceApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // State cho Điều dưỡng được giao
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [flagIds, setFlagIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [promptExpanded, setPromptExpanded] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // State cho Chủ dự án / Quản lý
  const [managerTab, setManagerTab] = useState<"assign" | "direct" | "results">("assign");
  const [selectedAssessorId, setSelectedAssessorId] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [selectedScenarioId, setSelectedScenarioId] = useState("");
  const [directTargetId, setDirectTargetId] = useState("");
  const [directScenarioId, setDirectScenarioId] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [expandedSubmissionId, setExpandedSubmissionId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = accessToken ? `?t=${encodeURIComponent(accessToken)}` : "";
      const res = await fetch(`/api/competency/osce${qs}`, { cache: "no-store" });
      const json = (await res.json()) as OsceApiPayload & { error?: string };
      if (!res.ok) {
        setError(json.error || "Không thể tải dữ liệu OSCE Thực tế.");
        setData(null);
        return;
      }
      setData(json);
      if (json.mode === "manager" && json.scenarios.length > 0) {
        setSelectedScenarioId((prev) => prev || json.scenarios[0].id);
        setDirectScenarioId((prev) => prev || json.scenarios[0].id);
      }
    } catch {
      setError("Lỗi kết nối máy chủ khi tải dữ liệu OSCE.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const scenarioById = useMemo(() => {
    const map = new Map<string, OsceScenario>();
    if (data?.scenarios) {
      for (const sc of data.scenarios) {
        map.set(sc.id, sc);
      }
    }
    return map;
  }, [data]);

  function toggleItem(list: string[], id: string, setter: (next: string[]) => void) {
    if (list.includes(id)) {
      setter(list.filter((x) => x !== id));
    } else {
      setter([...list, id]);
    }
  }

  function openAssignmentForm(assignmentId: string) {
    setActiveAssignmentId(assignmentId);
    setCheckedIds([]);
    setFlagIds([]);
    setNote("");
    setPromptExpanded(true);
  }

  async function handleSubmitAssessorForm(assignmentId: string) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_assignment",
          token: accessToken,
          assignmentId,
          checkedIds,
          flagIds,
          note,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không gửi được phiếu khảo sát.");
        return;
      }
      setActiveAssignmentId(null);
      setCheckedIds([]);
      setFlagIds([]);
      setNote("");
      showToast("Đã gửi kín phiếu khảo sát về Chủ dự án.");
      await loadData();
    } catch {
      setError("Lỗi kết nối khi gửi phiếu khảo sát.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleAssessor(staffId: string, enabled: boolean) {
    setBusyAction(`toggle-${staffId}`);
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_assessor",
          token: accessToken,
          staffId,
          enabled,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        designatedAssessorStaffIds?: string[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không cập nhật được quyền hỗ trợ.");
        return;
      }
      setData((prev) =>
        prev && prev.mode === "manager" && json.designatedAssessorStaffIds
          ? { ...prev, designatedAssessorStaffIds: json.designatedAssessorStaffIds }
          : prev,
      );
      showToast(
        enabled
          ? "Đã bật quyền thấy tab OSCE Thực tế cho điều dưỡng."
          : "Đã tắt quyền thấy tab OSCE Thực tế (nếu không còn nhiệm vụ mở).",
      );
    } catch {
      setError("Lỗi kết nối khi cập nhật quyền.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateAssignment() {
    if (!selectedAssessorId || !selectedTargetId || !selectedScenarioId) {
      setError("Vui lòng chọn đủ Người đi khảo sát, Người được khảo sát và Tình huống.");
      return;
    }
    setBusyAction("create-assignment");
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_assignment",
          token: accessToken,
          assessorStaffId: selectedAssessorId,
          targetStaffId: selectedTargetId,
          scenarioId: selectedScenarioId,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        assignments?: OsceAssignment[];
        designatedAssessorStaffIds?: string[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không giao được nhiệm vụ.");
        return;
      }
      setData((prev) =>
        prev && prev.mode === "manager"
          ? {
              ...prev,
              assignments: json.assignments || prev.assignments,
              designatedAssessorStaffIds:
                json.designatedAssessorStaffIds || prev.designatedAssessorStaffIds,
            }
          : prev,
      );
      setSelectedTargetId("");
      showToast("Đã giao nhiệm vụ khảo sát OSCE thành công.");
    } catch {
      setError("Lỗi kết nối khi giao nhiệm vụ.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteAssignment(assignmentId: string) {
    setBusyAction(`del-${assignmentId}`);
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_assignment",
          token: accessToken,
          assignmentId,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        assignments?: OsceAssignment[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không thu hồi được nhiệm vụ.");
        return;
      }
      setData((prev) =>
        prev && prev.mode === "manager" && json.assignments
          ? { ...prev, assignments: json.assignments }
          : prev,
      );
      showToast("Đã thu hồi nhiệm vụ OSCE.");
    } catch {
      setError("Lỗi kết nối khi thu hồi nhiệm vụ.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSubmitManagerDirect() {
    if (!directTargetId || !directScenarioId) {
      setError("Vui lòng chọn Người được khảo sát và Tình huống.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_manager_direct",
          token: accessToken,
          targetStaffId: directTargetId,
          scenarioId: directScenarioId,
          checkedIds,
          flagIds,
          note,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        submissions?: OsceSubmission[];
        submission?: OsceSubmission;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không lưu được phiếu khảo sát.");
        return;
      }
      setData((prev) =>
        prev && prev.mode === "manager" && json.submissions
          ? { ...prev, submissions: json.submissions }
          : prev,
      );
      setCheckedIds([]);
      setFlagIds([]);
      setNote("");
      setDirectTargetId("");
      setManagerTab("results");
      if (json.submission) {
        setExpandedSubmissionId(json.submission.id);
      }
      showToast("Đã lưu phiếu OSCE trực tiếp. Có thể bấm gửi 6 Chuyên gia đánh giá ngay.");
    } catch {
      setError("Lỗi kết nối khi lưu phiếu khảo sát.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEvaluateSubmission(submissionId: string) {
    setBusyAction(`eval-${submissionId}`);
    setError(null);
    try {
      const res = await fetch("/api/competency/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate_submission",
          token: accessToken,
          submissionId,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        submissions?: OsceSubmission[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Không thể gọi Hội đồng 6 Chuyên gia lúc này.");
        return;
      }
      setData((prev) =>
        prev && prev.mode === "manager" && json.submissions
          ? { ...prev, submissions: json.submissions }
          : prev,
      );
      setExpandedSubmissionId(submissionId);
      showToast("Hội đồng 6 Chuyên gia đã hoàn tất đánh giá độc lập.");
    } catch {
      setError("Lỗi kết nối khi gọi Hội đồng 6 Chuyên gia.");
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-teal-600" />
        <p className="mt-2 text-xs text-slate-500">Đang tải dữ liệu OSCE Thực tế...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50/70 p-5 text-center space-y-2">
        <Lock className="mx-auto h-6 w-6 text-rose-500" />
        <p className="text-sm font-semibold text-rose-900">
          {error || "Bạn chưa được phân công hỗ trợ khảo sát OSCE."}
        </p>
      </div>
    );
  }

  // Reusable mobile checklist renderer (chỉ Tick / Bỏ tick)
  const renderChecklistBody = (
    scenario: OsceScenario,
    onSubmit: () => void,
    submitLabel: string,
  ) => (
    <div className="space-y-4">
      <div className="rounded-2xl border border-teal-200/80 bg-teal-50/60 p-3.5 space-y-2">
        <button
          type="button"
          onClick={() => setPromptExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div>
            <span className="inline-block rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
              {scenario.code} • {scenario.positionLabel}
            </span>
            <h3 className="mt-1 text-sm font-bold text-slate-900">{scenario.title}</h3>
          </div>
          {promptExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-teal-700" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-teal-700" />
          )}
        </button>

        {promptExpanded && (
          <div className="space-y-2 pt-1 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <p className="italic text-teal-900/90 bg-white/75 rounded-xl p-2.5 border border-teal-100">
              “{scenario.openingPrompt}”
            </p>
            <p className="rounded-xl bg-white p-3 border border-teal-100 font-medium text-slate-800">
              {scenario.scenarioText}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Nghe & chạm Tick thao tác có nhắc tới
          </p>
          <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-800">
            {checkedIds.length}/{scenario.checklistItems.length}
          </span>
        </div>

        <div className="space-y-2">
          {scenario.checklistItems.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(checkedIds, item.id, setCheckedIds)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                  isChecked
                    ? "border-teal-500 bg-teal-50/90 shadow-sm"
                    : "border-slate-200 bg-white hover:border-teal-300"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                    isChecked
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-slate-300 bg-slate-50 text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    className={`block text-xs sm:text-sm leading-snug ${
                      isChecked ? "font-semibold text-teal-950" : "font-medium text-slate-800"
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-slate-400">
                    {item.domainHint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {scenario.watchFlags.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-xs font-bold uppercase tracking-wide text-amber-800">
            Dấu hiệu cần lưu ý (chỉ Tick nếu có nhắc tới)
          </p>
          <div className="space-y-2">
            {scenario.watchFlags.map((flag) => {
              const isFlagged = flagIds.includes(flag.id);
              return (
                <button
                  key={flag.id}
                  type="button"
                  onClick={() => toggleItem(flagIds, flag.id, setFlagIds)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                    isFlagged
                      ? "border-amber-500 bg-amber-50 shadow-sm"
                      : "border-amber-200/80 bg-white hover:border-amber-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      isFlagged
                        ? "border-amber-600 bg-amber-500 text-white"
                        : "border-amber-300 bg-amber-50 text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-amber-950 leading-snug">
                    {flag.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block px-1 text-xs font-semibold text-slate-700">
          Ghi chú ngắn (không bắt buộc)
        </label>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ghi nhanh cách xử lý hay hoặc điểm cần lưu ý thêm nếu có..."
          className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
        />
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={onSubmit}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-md hover:bg-teal-700 disabled:opacity-60 transition"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {submitLabel}
      </button>
    </div>
  );

  // =========================================================================
  // CHẾ ĐỘ 1: ĐIỀU DƯỠNG ĐƯỢC CHỈ ĐỊNH HỖ TRỢ KHẢO SÁT (CÁCH LY TUYỆT ĐỐI)
  // =========================================================================
  if (data.mode === "assessor") {
    const openAssignments = data.myAssignments.filter((a) => a.status === "assigned");
    const doneAssignments = data.myAssignments.filter((a) => a.status === "submitted");
    const activeAssignment = activeAssignmentId
      ? openAssignments.find((a) => a.id === activeAssignmentId) || null
      : null;
    const activeScenario = activeAssignment
      ? scenarioById.get(activeAssignment.scenarioId) || null
      : null;

    return (
      <div className="space-y-4">
        {toast && (
          <div className="rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs sm:text-sm font-semibold text-teal-900">
            {toast}
          </div>
        )}
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-800">
            {error}
          </div>
        )}

        {activeAssignment && activeScenario ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <button
                type="button"
                onClick={() => setActiveAssignmentId(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại
              </button>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-900">
                  {activeAssignment.targetStaffName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {activeAssignment.targetPositionName}
                </p>
              </div>
            </div>

            {renderChecklistBody(
              activeScenario,
              () => void handleSubmitAssessorForm(activeAssignment.id),
              "Lưu & Gửi kín về Chủ dự án",
            )}

            <p className="text-center text-[11px] text-slate-500">
              Sau khi gửi, phiếu được chuyển kín về Chủ dự án để 6 chuyên gia đánh giá độc lập.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 to-white p-4 sm:p-5 shadow-sm space-y-1.5">
              <div className="flex items-center gap-2 text-teal-800">
                <ClipboardCheck className="h-5 w-5" />
                <h2 className="text-sm sm:text-base font-bold">
                  Hỗ trợ Khảo sát OSCE Thực tế
                </h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Chào <strong>{data.assessorName}</strong>. Mục này chỉ hiển thị riêng các tình
                huống Chủ dự án giao cho bạn thực hiện. Đây không phải bài thi — chỉ cần nghe đồng
                nghiệp kể tự nhiên cách xử lý rồi chạm <strong>Tick</strong> các thao tác có nhắc
                tới và bấm gửi kín về Chủ dự án.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Nhiệm vụ cần thực hiện ({openAssignments.length})
              </h3>
              {openAssignments.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                  Hiện chưa có nhiệm vụ mới nào được giao cho bạn.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {openAssignments.map((asg) => (
                    <button
                      key={asg.id}
                      type="button"
                      onClick={() => openAssignmentForm(asg.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-3.5 text-left hover:bg-teal-50 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {asg.targetStaffName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {asg.targetPositionName} • {asg.scenarioCode}
                        </p>
                        <p className="mt-1 text-xs font-medium text-teal-900 line-clamp-1">
                          {asg.scenarioTitle}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm">
                        Bắt đầu
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {doneAssignments.length > 0 && (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Đã gửi kín về Chủ dự án ({doneAssignments.length})
                </h3>
                <div className="space-y-2">
                  {doneAssignments.map((asg) => (
                    <div
                      key={asg.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-700 truncate">
                          {asg.targetStaffName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {asg.scenarioCode} • Gửi lúc {formatVnShort(asg.submittedAt)}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đã gửi kín
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // CHẾ ĐỘ 2: CHỦ DỰ ÁN / QUẢN LÝ
  // =========================================================================
  const internalStaff = data.staffOptions.filter((s) => !s.isExternal);
  const designatedSet = new Set(data.designatedAssessorStaffIds);
  const directScenario = directScenarioId ? scenarioById.get(directScenarioId) || null : null;

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-2xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs sm:text-sm font-semibold text-teal-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      <div className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-white p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                OSCE Thực tế — Điều phối & Đánh giá 6 Chuyên gia
              </h2>
              <p className="text-[11px] text-slate-500">
                Giao riêng tình huống cho điều dưỡng hỗ trợ • Cách ly 100% danh sách & kết quả lẫn
                nhau
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setManagerTab("assign")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                managerTab === "assign"
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Giao nhiệm vụ ({data.assignments.filter((a) => a.status === "assigned").length})
            </button>
            <button
              type="button"
              onClick={() => {
                setManagerTab("direct");
                setCheckedIds([]);
                setFlagIds([]);
                setNote("");
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                managerTab === "direct"
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tự khảo sát
            </button>
            <button
              type="button"
              onClick={() => setManagerTab("results")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                managerTab === "results"
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Kết quả ({data.submissions.length})
            </button>
          </div>
        </div>
      </div>

      {/* TAB A: GIAO NHIỆM VỤ & CHỈ ĐỊNH NGƯỜI HỖ TRỢ */}
      {managerTab === "assign" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 text-slate-900">
              <UserPlus className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold">Giao cụ thể tình huống khảo sát</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  1. Điều dưỡng đi khảo sát (chỉ người này thấy nhiệm vụ)
                </label>
                <select
                  value={selectedAssessorId}
                  onChange={(e) => setSelectedAssessorId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                >
                  <option value="">-- Chọn điều dưỡng hỗ trợ khảo sát --</option>
                  {internalStaff.map((s) => (
                    <option key={s.staffId} value={s.staffId}>
                      {s.name} ({s.primaryPositionName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  2. Điều dưỡng được khảo sát
                </label>
                <select
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                >
                  <option value="">-- Chọn người được khảo sát --</option>
                  {data.staffOptions
                    .filter((s) => s.staffId !== selectedAssessorId)
                    .map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.name} — {s.primaryPositionName}
                        {s.isExternal ? " (Ngoài PK)" : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  3. Tình huống OSCE cụ thể
                </label>
                <select
                  value={selectedScenarioId}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                >
                  {data.scenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      [{sc.code} • {sc.positionLabel}] {sc.title}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={busyAction === "create-assignment"}
                onClick={() => void handleCreateAssignment()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition"
              >
                {busyAction === "create-assignment" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Giao nhiệm vụ & Mở tab cho người này
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-slate-900">
              <Users className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold">
                Chỉ định quyền thấy tab &ldquo;OSCE Thực tế&rdquo;
              </h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Mặc định điều dưỡng khác không thấy tab này. Chỉ người được bật hoặc đang có nhiệm vụ
              mới thấy đúng nhiệm vụ của riêng mình.
            </p>
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {internalStaff.map((s) => {
                const isOn = designatedSet.has(s.staffId);
                const isBusy = busyAction === `toggle-${s.staffId}`;
                return (
                  <div
                    key={s.staffId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{s.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {s.primaryPositionName}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleAssessor(s.staffId, !isOn)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        isOn
                          ? "bg-teal-600 text-white hover:bg-teal-700"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <UserCheck className="h-3 w-3" />
                      )}
                      {isOn ? "Đang bật" : "Tắt"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Danh sách nhiệm vụ đã giao ({data.assignments.length})
            </h3>
            {data.assignments.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                Chưa có nhiệm vụ nào được giao.
              </p>
            ) : (
              <div className="space-y-2">
                {data.assignments.map((asg) => {
                  const sc = scenarioById.get(asg.scenarioId);
                  return (
                    <div
                      key={asg.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-slate-900">
                          Người khảo sát:{" "}
                          <span className="text-teal-700">{asg.assessorName}</span> → Khảo sát:{" "}
                          <span>{asg.targetStaffName}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          [{sc?.code || asg.scenarioId}] {sc?.title || ""} • Giao lúc{" "}
                          {formatVnShort(asg.assignedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {asg.status === "submitted" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã gửi kết quả
                          </span>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                              <Clock3 className="h-3.5 w-3.5" />
                              Chờ khảo sát
                            </span>
                            <button
                              type="button"
                              disabled={busyAction === `del-${asg.id}`}
                              onClick={() => void handleDeleteAssignment(asg.id)}
                              className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Thu hồi nhiệm vụ"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB B: CHỦ DỰ ÁN TỰ KHẢO SÁT TRỰC TIẾP */}
      {managerTab === "direct" && (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Người được khảo sát
              </label>
              <select
                value={directTargetId}
                onChange={(e) => setDirectTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              >
                <option value="">-- Chọn điều dưỡng --</option>
                {data.staffOptions.map((s) => (
                  <option key={s.staffId} value={s.staffId}>
                    {s.name} — {s.primaryPositionName}
                    {s.isExternal ? " (Ngoài PK)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tình huống OSCE
              </label>
              <select
                value={directScenarioId}
                onChange={(e) => {
                  setDirectScenarioId(e.target.value);
                  setCheckedIds([]);
                  setFlagIds([]);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              >
                {data.scenarios.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    [{sc.code} • {sc.positionLabel}] {sc.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {directScenario &&
            renderChecklistBody(
              directScenario,
              () => void handleSubmitManagerDirect(),
              "Lưu phiếu khảo sát vào danh sách kết quả",
            )}
        </div>
      )}

      {/* TAB C: KẾT QUẢ THU VỀ & HỘI ĐỒNG 6 CHUYÊN GIA ĐÁNH GIÁ ĐỘC LẬP */}
      {managerTab === "results" && (
        <div className="space-y-3">
          {data.submissions.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-500">
              Chưa có phiếu OSCE thực tế nào được gửi về.
            </div>
          ) : (
            data.submissions.map((sub) => {
              const sc = scenarioById.get(sub.scenarioId);
              const totalChecks = sc?.checklistItems.length || 0;
              const isExpanded = expandedSubmissionId === sub.id;
              const isEvaluating = busyAction === `eval-${sub.id}`;
              const ev = sub.expertEvaluation;

              return (
                <div
                  key={sub.id}
                  className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {sub.targetStaffName}
                        </h3>
                        <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                          {sub.targetPositionName}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          Nhắc tới {sub.checkedIds.length}/{totalChecks} ý
                        </span>
                        {sub.flagIds.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                            <AlertTriangle className="h-3 w-3" />
                            {sub.flagIds.length} điểm lưu ý
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>[{sc?.code || sub.scenarioId}]</strong> {sc?.title || ""}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Người khảo sát: {sub.assessorName} • Lúc {formatVnShort(sub.submittedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubmissionId(isExpanded ? null : sub.id)
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {isExpanded ? "Thu gọn" : "Xem chi tiết"}
                      </button>
                      <button
                        type="button"
                        disabled={isEvaluating}
                        onClick={() => void handleEvaluateSubmission(sub.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
                      >
                        {isEvaluating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {ev ? "Chấm lại 6 CG" : "6 Chuyên gia đánh giá"}
                      </button>
                    </div>
                  </div>

                  {ev && (
                    <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-teal-900">
                        <ShieldCheck className="h-4 w-4 text-teal-600" />
                        <span>
                          Trung vị Benner: {ev.medianBenner ?? "—"} • Đồng thuận:{" "}
                          {ev.consensusPercent !== null ? `${ev.consensusPercent}%` : "—"} (
                          {ev.respondedCount}/6 CG)
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {ev.summaryForOwner}
                      </p>
                    </div>
                  )}

                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-100 pt-3">
                      {sc && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-3 space-y-1">
                            <p className="font-bold text-emerald-900">
                              Có nhắc tới ({sub.checkedIds.length})
                            </p>
                            <ul className="space-y-1 text-slate-700 list-disc pl-4">
                              {sc.checklistItems
                                .filter((i) => sub.checkedIds.includes(i.id))
                                .map((i) => (
                                  <li key={i.id}>{i.label}</li>
                                ))}
                            </ul>
                          </div>
                          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 space-y-1">
                            <p className="font-bold text-slate-700">
                              Chưa thấy nhắc tới ({totalChecks - sub.checkedIds.length})
                            </p>
                            <ul className="space-y-1 text-slate-600 list-disc pl-4">
                              {sc.checklistItems
                                .filter((i) => !sub.checkedIds.includes(i.id))
                                .map((i) => (
                                  <li key={i.id}>{i.label}</li>
                                ))}
                            </ul>
                          </div>
                        </div>
                      )}

                      {sc && sub.flagIds.length > 0 && (
                        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-1">
                          <p className="font-bold">Dấu hiệu cần lưu ý:</p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {sc.watchFlags
                              .filter((f) => sub.flagIds.includes(f.id))
                              .map((f) => (
                                <li key={f.id}>{f.label}</li>
                              ))}
                          </ul>
                        </div>
                      )}

                      {sub.note && (
                        <p className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-xs text-slate-700">
                          <strong>Ghi chú người khảo sát:</strong> {sub.note}
                        </p>
                      )}

                      {ev && ev.opinions.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wide text-teal-900">
                            Nhận định độc lập từng chuyên gia (Ẩn danh mù đôi)
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {ev.opinions.map((op) => (
                              <div
                                key={op.expertId}
                                className="rounded-2xl border border-slate-200 bg-white p-3 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-bold text-slate-900">{op.expertName}</p>
                                  <span className="shrink-0 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                                    Bậc {op.assessedBennerLevel}
                                  </span>
                                </div>
                                <p className="text-emerald-800">
                                  <strong>Điểm sáng:</strong> {op.strength}
                                </p>
                                <p className="text-amber-900">
                                  <strong>Cần lưu ý:</strong> {op.gap}
                                </p>
                                <p className="text-slate-700">
                                  <strong>Gợi ý thực hành:</strong> {op.nextStep}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
