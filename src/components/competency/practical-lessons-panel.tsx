"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Edit3,
  EyeOff,
  Loader2,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import type {
  CompetencyDomainCode,
  PracticalLessonItem,
  PracticalLessonsRegistry,
  PracticalLessonStatus,
  PracticalLessonTier,
} from "@/lib/types";

interface PracticalLessonsPanelProps {
  registry?: PracticalLessonsRegistry | null;
  selectedWeekKey: string;
  positions: Array<{ id: string; name: string }>;
  staffOptions: Array<{ staffId: string; staffName: string }>;
  onRegistryUpdated: (next: PracticalLessonsRegistry) => void;
  onNotice?: (message: string) => void;
}

const TIER_LABELS: Record<PracticalLessonTier, string> = {
  project: "Toàn Đề án",
  position_group: "Nhóm vị trí",
  staff: "Cá nhân hóa",
};

const TIER_BADGE_STYLES: Record<PracticalLessonTier, string> = {
  project: "bg-teal-100 text-teal-800 border-teal-200",
  position_group: "bg-sky-100 text-sky-800 border-sky-200",
  staff: "bg-violet-100 text-violet-800 border-violet-200",
};

const STATUS_LABELS: Record<PracticalLessonStatus, string> = {
  pinned: "Ghim ưu tiên",
  active: "Đang hiệu lực",
  resolved: "Đã cải thiện (PDCA)",
  dismissed: "Đã tắt",
};

const ALL_DOMAINS: CompetencyDomainCode[] = ["C1", "C2", "C3", "P1", "P2", "P3"];

export function PracticalLessonsPanel({
  registry,
  selectedWeekKey,
  positions,
  staffOptions,
  onRegistryUpdated,
  onNotice,
}: PracticalLessonsPanelProps) {
  const items = registry?.items || [];
  const lastSynth = registry?.lastSynthesis || null;

  const [tierFilter, setTierFilter] = useState<"all" | PracticalLessonTier>("all");
  const [statusFilter, setStatusFilter] = useState<
    "active_pinned" | "suggested" | "resolved" | "dismissed" | "all"
  >("active_pinned");
  const [busySynthesis, setBusySynthesis] = useState(false);
  const [busyExport, setBusyExport] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form sửa nhanh
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editFinding, setEditFinding] = useState("");
  const [editDirective, setEditDirective] = useState("");

  // Form thêm mới bài học thực tế từ Chủ dự án
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTier, setNewTier] = useState<PracticalLessonTier>("project");
  const [newPositionName, setNewPositionName] = useState("");
  const [newStaffId, setNewStaffId] = useState("");
  const [newDomains, setNewDomains] = useState<CompetencyDomainCode[]>(["C1"]);
  const [newTitle, setNewTitle] = useState("");
  const [newFinding, setNewFinding] = useState("");
  const [newDirective, setNewDirective] = useState("");
  const [quickSituationText, setQuickSituationText] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);

  const stats = useMemo(() => {
    const active = items.filter((i) => i.status === "active" || i.status === "pinned");
    const suggested = items.filter((i) => i.status === "active" && Boolean(i.resolutionSuggestion));
    const resolved = items.filter((i) => i.status === "resolved");
    return {
      total: items.length,
      activeCount: active.length,
      projectCount: active.filter((i) => i.tier === "project").length,
      groupCount: active.filter((i) => i.tier === "position_group").length,
      staffCount: active.filter((i) => i.tier === "staff").length,
      suggestedCount: suggested.length,
      resolvedCount: resolved.length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (tierFilter !== "all" && item.tier !== tierFilter) return false;
      if (statusFilter === "active_pinned") {
        return item.status === "active" || item.status === "pinned";
      }
      if (statusFilter === "suggested") {
        return item.status === "active" && Boolean(item.resolutionSuggestion);
      }
      if (statusFilter === "resolved") return item.status === "resolved";
      if (statusFilter === "dismissed") return item.status === "dismissed";
      return true;
    });
  }, [items, tierFilter, statusFilter]);

  async function handleSynthesize() {
    setBusySynthesis(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "synthesize_practical_lessons",
          weekKey: selectedWeekKey,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể rút kinh nghiệm từ đánh giá 6 chuyên gia.");
      }
      if (json.practicalLessonsRegistry) {
        onRegistryUpdated(json.practicalLessonsRegistry);
      }
      onNotice?.(
        `Đã rút kinh nghiệm thực tiễn tuần ${selectedWeekKey}: ${json.summary?.newOrUpdatedCount ?? 0} mục mới/cập nhật, ${json.summary?.totalActive ?? 0} mục đang hiệu lực.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi tổng hợp kinh nghiệm thực tiễn.");
    } finally {
      setBusySynthesis(false);
    }
  }

  async function handleUpdateLesson(
    lessonId: string,
    patch: {
      status?: PracticalLessonStatus;
      title?: string;
      finding?: string;
      questionAdjustmentDirective?: string;
      resolvedReason?: string;
    },
    successMessage: string,
  ) {
    setBusyItemId(lessonId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_practical_lesson",
          lessonId,
          ...patch,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể cập nhật bài học thực tiễn.");
      }
      if (json.practicalLessonsRegistry) {
        onRegistryUpdated(json.practicalLessonsRegistry);
      }
      setEditingId(null);
      onNotice?.(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi cập nhật bài học.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleQuickAddSituation() {
    const text = quickSituationText.trim();
    if (!text) return;
    setQuickSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_practical_lesson",
          weekKey: selectedWeekKey,
          tier: "project",
          title: text.slice(0, 120),
          finding: text,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể bổ sung tình huống thực tế.");
      }
      if (json.practicalLessonsRegistry) {
        onRegistryUpdated(json.practicalLessonsRegistry);
      }
      setQuickSituationText("");
      onNotice?.(
        "Đã bổ sung tình huống thực tế vào Kho PDCA (Ghim ưu tiên xuyên suốt & tự xoay vòng cho từng điều dưỡng).",
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi bổ sung tình huống thực tế.");
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleCreateLesson() {
    if (!newTitle.trim() || !newDirective.trim()) {
      setErrorMsg("Vui lòng nhập Tiêu đề và Chỉ dẫn điều chỉnh câu hỏi tuần tới.");
      return;
    }
    setCreating(true);
    setErrorMsg(null);
    try {
      const selectedStaff = staffOptions.find((s) => s.staffId === newStaffId);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_practical_lesson",
          weekKey: selectedWeekKey,
          tier: newTier,
          positionName: newTier !== "project" ? newPositionName : undefined,
          staffId: newTier === "staff" ? newStaffId : undefined,
          staffName: newTier === "staff" ? selectedStaff?.staffName : undefined,
          domainCodes: newDomains.length > 0 ? newDomains : ["C1"],
          title: newTitle.trim(),
          finding: (newFinding.trim() || newTitle.trim()),
          questionAdjustmentDirective: newDirective.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể thêm bài học thực tế.");
      }
      if (json.practicalLessonsRegistry) {
        onRegistryUpdated(json.practicalLessonsRegistry);
      }
      setNewTitle("");
      setNewFinding("");
      setNewDirective("");
      setShowCreateForm(false);
      onNotice?.("Đã bổ sung kinh nghiệm thực tiễn mới vào kho điều chỉnh câu hỏi tuần tới.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi thêm bài học thực tế.");
    } finally {
      setCreating(false);
    }
  }

  async function handleExportPdca() {
    setBusyExport(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "export_practical_lessons_pdca" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || typeof json.markdown !== "string") {
        throw new Error(json.error || "Không thể xuất Nhật ký PDCA.");
      }
      const blob = new Blob([json.markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = json.fileName || `Nhat_ky_Kinh_nghiem_Thuc_tien_PDCA_${selectedWeekKey}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotice?.("Đã tải xuống Nhật ký Kinh nghiệm Thực tiễn Đề án (PDCA).");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi xuất Nhật ký PDCA.");
    } finally {
      setBusyExport(false);
    }
  }

  function startEdit(item: PracticalLessonItem) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditFinding(item.finding);
    setEditDirective(item.questionAdjustmentDirective);
  }

  function toggleNewDomain(code: CompetencyDomainCode) {
    setNewDomains((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code].slice(0, 3),
    );
  }

  return (
    <details
      className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/60 via-white to-emerald-50/40 p-3.5 sm:p-4"
      open={stats.suggestedCount > 0}
    >
      <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 rounded-xl bg-teal-600/10 p-1.5 text-teal-700">
            <Target className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-teal-950 flex flex-wrap items-center gap-2">
              <span>Kho Kinh nghiệm &amp; Tình huống Thực tiễn 3 tầng PDCA (6 Chuyên gia + Tình huống phòng khám)</span>
              <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                {stats.activeCount} đang áp dụng
              </span>
              {stats.suggestedCount > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {stats.suggestedCount} đề xuất Đã cải thiện
                </span>
              )}
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Hợp nhất tình huống thực tế do Admin/KHNV nạp (mặc định Ghim xuyên suốt, xoay vòng theo từng điều dưỡng)
              và kinh nghiệm rút từ 6 chuyên gia → tự nạp vào đợt sinh đề Thứ Sáu 16:45 (ẩn hoàn toàn với Điều dưỡng).
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-teal-700">Mở quản trị ▾</span>
      </summary>

      <div className="mt-3.5 space-y-3 border-t border-teal-100 pt-3">
        {/* Thanh thống kê 3 tầng + Nút hành động */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-lg border border-teal-200 bg-white px-2.5 py-1 font-medium text-teal-900">
              Toàn Đề án: <strong>{stats.projectCount}</strong>
            </span>
            <span className="rounded-lg border border-sky-200 bg-white px-2.5 py-1 font-medium text-sky-900">
              Nhóm vị trí: <strong>{stats.groupCount}</strong>
            </span>
            <span className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 font-medium text-violet-900">
              Cá nhân: <strong>{stats.staffCount}</strong>
            </span>
            <span className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-medium text-emerald-900">
              Đã cải thiện (PDCA): <strong>{stats.resolvedCount}</strong>
            </span>
            {lastSynth?.synthesizedAtVn && (
              <span className="text-[10px] text-slate-500 ml-1">
                Cập nhật: {lastSynth.synthesizedAtVn}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busySynthesis}
              onClick={handleSynthesize}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busySynthesis ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Rút kinh nghiệm tuần {selectedWeekKey}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm bài học thực tế
            </button>
            <button
              type="button"
              disabled={busyExport || items.length === 0}
              onClick={handleExportPdca}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {busyExport ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Xuất Nhật ký PDCA
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Ô nhập nhanh 1 dòng Tình huống thực tế phòng khám (mặc định Tầng 1 Toàn Đề án + Ghim ưu tiên xuyên suốt) */}
        <div className="rounded-xl border border-teal-200/80 bg-white/90 p-2.5 space-y-1.5">
          <p className="text-[11px] font-semibold text-teal-900">
            Nhập nhanh tình huống thực tế phòng khám (mặc định Ghim xuyên suốt • Tầng 1 Toàn Đề án • tự xoay vòng)
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={quickSituationText}
              onChange={(e) => setQuickSituationText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !quickSaving && quickSituationText.trim()) {
                  e.preventDefault();
                  void handleQuickAddSituation();
                }
              }}
              placeholder="Ví dụ: Khách than phiền bàn Tiếp nhận trả lời điện thoại hơi vội khi hỏi lịch Âm ngữ trị liệu..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={quickSaving || !quickSituationText.trim()}
              onClick={handleQuickAddSituation}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {quickSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Bổ sung &amp; Ghim
            </button>
          </div>
        </div>

        {/* Form thêm bài học thực tế từ Chủ dự án */}
        {showCreateForm && (
          <div className="rounded-xl border border-teal-200 bg-white p-3 space-y-2.5 shadow-sm">
            <p className="text-xs font-bold text-teal-900">
              Bổ sung Kinh nghiệm Thực tiễn từ quan sát trực tiếp tại Phòng khám
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Phạm vi tầng áp dụng
                </label>
                <select
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value as PracticalLessonTier)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  <option value="project">Tầng 1 — Toàn Đề án</option>
                  <option value="position_group">Tầng 2 — Theo Nhóm vị trí</option>
                  <option value="staff">Tầng 3 — Cá nhân hóa điều dưỡng</option>
                </select>
              </div>
              {newTier !== "project" && (
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                    Vị trí công tác
                  </label>
                  <select
                    value={newPositionName}
                    onChange={(e) => setNewPositionName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">-- Chọn vị trí --</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {newTier === "staff" && (
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                    Điều dưỡng
                  </label>
                  <select
                    value={newStaffId}
                    onChange={(e) => setNewStaffId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">-- Chọn điều dưỡng --</option>
                    {staffOptions.map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.staffName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-slate-600">Miền năng lực:</span>
              {ALL_DOMAINS.map((code) => {
                const active = newDomains.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleNewDomain(code)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border ${
                      active
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tiêu đề ngắn gọn (VD: Phối hợp bàn giao ca sáng-chiều phòng khám khi bệnh nhân chờ kết quả CLS)"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={newFinding}
              onChange={(e) => setNewFinding(e.target.value)}
              placeholder="Nhận định thực tiễn / khoảng trống quan sát được..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={newDirective}
              onChange={(e) => setNewDirective(e.target.value)}
              placeholder="Chỉ dẫn điều chỉnh câu hỏi tuần tới (AI sẽ chuyển hóa thành tình huống thực chiến kiểm chứng)..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={creating}
                onClick={handleCreateLesson}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Lưu bài học
              </button>
            </div>
          </div>
        )}

        {/* Bộ lọc Tầng & Trạng thái */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {(["all", "project", "position_group", "staff"] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  tierFilter === tier
                    ? "bg-teal-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tier === "all" ? "Tất cả 3 tầng" : TIER_LABELS[tier]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ["active_pinned", "Đang áp dụng & Ghim"],
                ["suggested", `Đề xuất cải thiện (${stats.suggestedCount})`],
                ["resolved", `Đã cải thiện (${stats.resolvedCount})`],
                ["dismissed", "Đã tắt"],
                ["all", "Tất cả"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  statusFilter === key
                    ? "bg-slate-800 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Danh sách bài học */}
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-4 text-center text-xs text-slate-500">
            Chưa có kinh nghiệm thực tiễn nào khớp bộ lọc. Bấm{" "}
            <strong>&ldquo;Rút kinh nghiệm tuần {selectedWeekKey}&rdquo;</strong> sau khi có đánh giá 6
            chuyên gia, hoặc thêm bài học thực tế thủ công.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {filteredItems.map((item) => {
              const isBusy = busyItemId === item.id;
              const isEditing = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border bg-white p-3 space-y-2 ${
                    item.status === "pinned"
                      ? "border-amber-300 ring-1 ring-amber-200/70"
                      : item.status === "resolved"
                        ? "border-emerald-200 bg-emerald-50/30"
                        : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold ${TIER_BADGE_STYLES[item.tier]}`}
                      >
                        {TIER_LABELS[item.tier]}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {STATUS_LABELS[item.status]}
                      </span>
                      {item.domainCodes.map((d) => (
                        <span
                          key={d}
                          className="rounded-md bg-teal-50 px-1.5 py-0.5 font-mono font-semibold text-teal-800"
                        >
                          {d}
                        </span>
                      ))}
                      {item.positionName && (
                        <span className="text-slate-600 font-medium">• {item.positionName}</span>
                      )}
                      {item.staffName && (
                        <span className="text-violet-700 font-semibold">• {item.staffName}</span>
                      )}
                      <span className="text-slate-400">
                        • Tuần {item.weekKey}
                        {item.lastReinforcedWeekKey !== item.weekKey
                          ? ` → ${item.lastReinforcedWeekKey}`
                          : ""}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {item.status !== "resolved" && item.status !== "dismissed" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateLesson(
                              item.id,
                              { status: item.status === "pinned" ? "active" : "pinned" },
                              item.status === "pinned"
                                ? "Đã bỏ ghim ưu tiên bài học."
                                : "Đã ghim ưu tiên bài học cho các tuần tiếp theo.",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <Pin className="h-3 w-3" />
                          {item.status === "pinned" ? "Bỏ ghim" : "Ghim"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3 w-3" />
                        Sửa
                      </button>
                      {item.status !== "resolved" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateLesson(
                              item.id,
                              {
                                status: "resolved",
                                resolvedReason:
                                  item.resolutionSuggestion?.reason ||
                                  "Chủ dự án xác nhận năng lực thực chiến đã cải thiện.",
                              },
                              "Đã đánh dấu Đã cải thiện (khép vòng PDCA).",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Đã cải thiện
                        </button>
                      )}
                      {item.status !== "dismissed" ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateLesson(
                              item.id,
                              { status: "dismissed" },
                              "Đã tắt bài học khỏi đợt sinh đề tuần tới.",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
                        >
                          <EyeOff className="h-3 w-3" />
                          Tắt
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateLesson(
                              item.id,
                              { status: "active" },
                              "Đã kích hoạt lại bài học thực tiễn.",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Bật lại
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <textarea
                        rows={2}
                        value={editFinding}
                        onChange={(e) => setEditFinding(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={editDirective}
                        onChange={(e) => setEditDirective(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateLesson(
                              item.id,
                              {
                                title: editTitle.trim(),
                                finding: editFinding.trim(),
                                questionAdjustmentDirective: editDirective.trim(),
                              },
                              "Đã lưu chỉnh sửa kinh nghiệm thực tiễn.",
                            )
                          }
                          className="rounded-lg bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                        >
                          Lưu chỉnh sửa
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-slate-900">{item.title}</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        <span className="font-semibold text-slate-700">Nhận định chuyên gia:</span>{" "}
                        {item.finding}
                      </p>
                      <p className="text-[11px] text-teal-900 bg-teal-50/70 rounded-lg px-2.5 py-1.5 leading-relaxed">
                        <span className="font-semibold">Điều chỉnh câu hỏi tuần tới:</span>{" "}
                        {item.questionAdjustmentDirective}
                      </p>
                    </>
                  )}

                  {item.resolutionSuggestion && item.status === "active" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>
                          <strong>Đề xuất khép vòng PDCA:</strong> {item.resolutionSuggestion.reason}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateLesson(
                            item.id,
                            {
                              status: "resolved",
                              resolvedReason: item.resolutionSuggestion?.reason,
                            },
                            "Đã xác nhận khép vòng PDCA (Đã cải thiện).",
                          )
                        }
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Xác nhận Đã cải thiện
                      </button>
                    </div>
                  )}

                  {item.appliedWeekKeys && item.appliedWeekKeys.length > 0 && (
                    <p className="text-[10px] text-slate-500">
                      Đã nạp vào bộ câu hỏi các tuần:{" "}
                      <span className="font-mono font-medium text-slate-700">
                        {item.appliedWeekKeys.join(", ")}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}
