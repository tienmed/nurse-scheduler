"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  FileDown,
  FileText,
  Lock,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import type { ProjectJournalActivityGroup, WeeklyProjectJournal } from "@/lib/types";
import {
  downloadConsolidatedProjectJournalMarkdown,
  downloadConsolidatedProjectJournalWord,
  downloadProjectJournalMarkdown,
  downloadProjectJournalWord,
  openConsolidatedProjectJournalPrintWindow,
  openProjectJournalPrintWindow,
} from "@/lib/project-journal-export";

interface ProjectJournalApiResponse {
  ok: boolean;
  error?: string;
  suggestedWeekKey?: string;
  selectedWeekKey?: string;
  availableWeekKeys?: string[];
  journals?: WeeklyProjectJournal[];
  selectedJournal?: WeeklyProjectJournal | null;
}

function formatVnDate(isoDate?: string | null): string {
  if (!isoDate) return "";
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(dt);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}`;
}

function formatWeekKeyVn(weekKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekKey);
  if (!m) return weekKey;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function linesToArray(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function arrayToLines(arr: string[]): string {
  return (arr || []).join("\n");
}

function activitiesToText(groups: ProjectJournalActivityGroup[]): string {
  return (groups || [])
    .map((g) => `[${g.category}]\n${g.items.map((it) => `- ${it}`).join("\n")}`)
    .join("\n\n");
}

function textToActivities(raw: string): ProjectJournalActivityGroup[] {
  const groups: ProjectJournalActivityGroup[] = [];
  let current: ProjectJournalActivityGroup | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const headerMatch = /^\[(.+)\]$/.exec(trimmed);
    if (headerMatch) {
      current = { category: headerMatch[1].trim(), items: [] };
      groups.push(current);
      continue;
    }
    const cleanItem = trimmed.replace(/^[-•*]\s*/, "").trim();
    if (!cleanItem) continue;
    if (!current) {
      current = { category: "Hoạt động triển khai Đề án", items: [] };
      groups.push(current);
    }
    current.items.push(cleanItem);
  }
  return groups.filter((g) => g.items.length > 0);
}

export function ProjectJournalPanel({ initialWeekKey }: { initialWeekKey?: string }) {
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [journals, setJournals] = useState<WeeklyProjectJournal[]>([]);
  const [availableWeekKeys, setAvailableWeekKeys] = useState<string[]>([]);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(initialWeekKey || "");

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftPhase, setDraftPhase] = useState("");
  const [draftObjectives, setDraftObjectives] = useState("");
  const [draftActivities, setDraftActivities] = useState("");
  const [draftHighlights, setDraftHighlights] = useState("");
  const [draftChallenges, setDraftChallenges] = useState("");
  const [draftLessons, setDraftLessons] = useState("");
  const [draftOwnerNotes, setDraftOwnerNotes] = useState("");

  const selectedJournal = useMemo(
    () => journals.find((j) => j.weekKey === selectedWeekKey) || null,
    [journals, selectedWeekKey],
  );

  const syncFormFromJournal = useCallback((journal: WeeklyProjectJournal | null) => {
    if (!journal) {
      setDraftTitle("");
      setDraftPhase("");
      setDraftObjectives("");
      setDraftActivities("");
      setDraftHighlights("");
      setDraftChallenges("");
      setDraftLessons("");
      setDraftOwnerNotes("");
      return;
    }
    setDraftTitle(journal.title);
    setDraftPhase(journal.projectPhase);
    setDraftObjectives(arrayToLines(journal.objectives));
    setDraftActivities(activitiesToText(journal.activities));
    setDraftHighlights(arrayToLines(journal.quantitativeHighlights));
    setDraftChallenges(arrayToLines(journal.challengesAndAdjustments));
    setDraftLessons(arrayToLines(journal.lessonsAndNextWeekPlan));
    setDraftOwnerNotes(journal.ownerFieldNotes || "");
  }, []);

  const fetchJournals = useCallback(
    async (weekKeyOverride?: string) => {
      setLoading(true);
      setError(null);
      try {
        const wk = weekKeyOverride ?? selectedWeekKey;
        const query = wk ? `?weekKey=${encodeURIComponent(wk)}` : "";
        const res = await fetch(`/api/competency/project-journal${query}`, { cache: "no-store" });
        const data = (await res.json()) as ProjectJournalApiResponse;
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Không thể tải Nhật ký Đề án.");
        }
        const list = data.journals || [];
        setJournals(list);
        setAvailableWeekKeys(data.availableWeekKeys || []);
        const nextWeek = weekKeyOverride || data.selectedWeekKey || list[0]?.weekKey || "";
        setSelectedWeekKey(nextWeek);
        const found = list.find((j) => j.weekKey === nextWeek) || null;
        syncFormFromJournal(found);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu Nhật ký Đề án.");
      } finally {
        setLoading(false);
      }
    },
    [selectedWeekKey, syncFormFromJournal],
  );

  useEffect(() => {
    void fetchJournals(initialWeekKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWeekKey]);

  const handleSelectWeek = (wk: string) => {
    setSelectedWeekKey(wk);
    setEditing(false);
    setToast(null);
    const found = journals.find((j) => j.weekKey === wk) || null;
    syncFormFromJournal(found);
  };

  const upsertLocalJournal = (updated: WeeklyProjectJournal) => {
    setJournals((prev) => {
      const others = prev.filter((j) => j.weekKey !== updated.weekKey);
      return [updated, ...others].sort((a, b) => b.weekKey.localeCompare(a.weekKey));
    });
    syncFormFromJournal(updated);
  };

  const handleSynthesize = async () => {
    if (!selectedWeekKey) return;
    setBusyAction("synthesize");
    setError(null);
    setToast(null);
    try {
      const res = await fetch("/api/competency/project-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "synthesize",
          weekKey: selectedWeekKey,
          preserveOwnerEdits: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Không thể tổng hợp Nhật ký tuần.");
      upsertLocalJournal(data.journal);
      setEditing(false);
      setToast("Đã tổng hợp Nhật ký Đề án từ dữ liệu thực tế (100% ẩn danh, giữ nguyên Ghi nhận Chủ dự án).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tổng hợp Nhật ký tuần.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveEdits = async (finalizeAfterSave = false) => {
    if (!selectedWeekKey) return;
    setBusyAction(finalizeAfterSave ? "finalize" : "save");
    setError(null);
    setToast(null);
    try {
      const res = await fetch("/api/competency/project-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: finalizeAfterSave ? "finalize" : "save",
          weekKey: selectedWeekKey,
          patch: {
            title: draftTitle,
            projectPhase: draftPhase,
            objectives: linesToArray(draftObjectives),
            activities: textToActivities(draftActivities),
            quantitativeHighlights: linesToArray(draftHighlights),
            challengesAndAdjustments: linesToArray(draftChallenges),
            lessonsAndNextWeekPlan: linesToArray(draftLessons),
            ownerFieldNotes: draftOwnerNotes,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Không thể lưu Nhật ký Đề án.");
      upsertLocalJournal(data.journal);
      setEditing(false);
      setToast(
        finalizeAfterSave
          ? "Đã chốt minh chứng Nhật ký Đề án tuần này (đã qua kiểm toán 100% ẩn danh)."
          : "Đã lưu cập nhật Nhật ký Đề án (đã qua kiểm toán 100% ẩn danh).",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu Nhật ký Đề án.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFinalize = async (finalize: boolean) => {
    if (!selectedWeekKey) return;
    setBusyAction(finalize ? "finalize" : "reopen");
    setError(null);
    setToast(null);
    try {
      const res = await fetch("/api/competency/project-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: finalize ? "finalize" : "reopen",
          weekKey: selectedWeekKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Không thể đổi trạng thái chốt.");
      upsertLocalJournal(data.journal);
      setToast(
        finalize
          ? "Đã chốt minh chứng chính thức cho tuần này."
          : "Đã mở lại Bản nháp để Chủ dự án tiếp tục bổ sung.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi cập nhật trạng thái.");
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
        Đang tải sổ Nhật ký Đề án theo tuần...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển đầu trang */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-[11px] font-semibold text-teal-800">
              <BookOpen className="h-3.5 w-3.5" />
              Hồ sơ Minh chứng Tiến trình Đề án (Phi kỹ thuật · 100% Ẩn danh)
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              Nhật ký Đề án Phát triển Đội ngũ Điều dưỡng theo Tuần
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tự động tổng hợp bản nháp vào 00:15 Thứ Hai hằng tuần từ số liệu thực tế của Đề án.
              Chủ dự án rà soát, bổ sung ghi nhận thực tế và xuất minh chứng nộp Ban Giám đốc / Hội đồng / Sở Y tế.
            </p>
          </div>

          {/* Nút xuất Sổ tổng hợp nhiều tuần */}
          {journals.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadConsolidatedProjectJournalWord(journals)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 transition"
              >
                <FileDown className="h-3.5 w-3.5" />
                Sổ Tổng hợp ({journals.length} tuần · Word)
              </button>
              <button
                type="button"
                onClick={() => openConsolidatedProjectJournalPrintWindow(journals)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition"
              >
                <Printer className="h-3.5 w-3.5" />
                In / PDF Sổ Tổng hợp
              </button>
              <button
                type="button"
                onClick={() => downloadConsolidatedProjectJournalMarkdown(journals)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Markdown (.md)
              </button>
            </div>
          )}
        </div>

        {/* Bộ chọn tuần & tác vụ cho tuần đang chọn */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Chọn tuần Đề án:</span>
            <select
              value={selectedWeekKey}
              onChange={(e) => handleSelectWeek(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
            >
              {availableWeekKeys.map((wk) => {
                const j = journals.find((item) => item.weekKey === wk);
                const statusTag = j
                  ? j.status === "finalized"
                    ? "Đã chốt"
                    : "Bản nháp"
                  : "Chưa tạo";
                return (
                  <option key={wk} value={wk}>
                    {j
                      ? `Tuần ${j.projectWeekNumber} (${j.dateRangeLabel}) — ${statusTag}`
                      : `Tuần từ ${formatWeekKeyVn(wk)} — ${statusTag}`}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              disabled={busyAction !== null || !selectedWeekKey}
              onClick={handleSynthesize}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === "synthesize" ? "animate-spin" : ""}`} />
              {selectedJournal ? "Tổng hợp lại số liệu tuần" : "Tạo bản nháp Nhật ký tuần"}
            </button>
          </div>

          {selectedJournal && (
            <div className="flex flex-wrap items-center gap-2">
              {!editing ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Chỉnh sửa / Ghi nhận thực tế
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleSaveEdits(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Lưu thay đổi
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setEditing(false);
                      syncFormFromJournal(selectedJournal);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Hủy
                  </button>
                </>
              )}

              {selectedJournal.status === "finalized" ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleToggleFinalize(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Mở lại bản nháp
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    editing ? handleSaveEdits(true) : handleToggleFinalize(true)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Chốt minh chứng tuần
                </button>
              )}

              <button
                type="button"
                onClick={() => downloadProjectJournalWord(selectedJournal)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                title="Xuất tuần này ra file Microsoft Word khổ A4"
              >
                <FileText className="h-3.5 w-3.5 text-teal-600" />
                Word
              </button>
              <button
                type="button"
                onClick={() => openProjectJournalPrintWindow(selectedJournal)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                title="Xem trước & In / Lưu PDF khổ A4"
              >
                <Printer className="h-3.5 w-3.5 text-teal-600" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => downloadProjectJournalMarkdown(selectedJournal)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                title="Tải file Markdown (.md)"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                .md
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
        {toast && (
          <p className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2 text-xs font-medium text-teal-800">
            {toast}
          </p>
        )}
      </div>

      {/* Nội dung Nhật ký tuần đang chọn */}
      {!selectedJournal ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700">
            Tuần từ {formatWeekKeyVn(selectedWeekKey)} chưa có bản Nhật ký Đề án.
          </p>
          <p className="text-xs text-slate-500">
            Bấm nút &ldquo;Tạo bản nháp Nhật ký tuần&rdquo; để hệ thống tự động tổng hợp từ số liệu thực tế của Đề án (100% phi kỹ thuật &amp; ẩn danh).
          </p>
        </div>
      ) : (
        <div className="glass-card rounded-3xl p-6 space-y-6">
          {/* Header tuần */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  Tuần {selectedJournal.projectWeekNumber} Đề án · W{selectedJournal.weekNumber}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {selectedJournal.dateRangeLabel}
                </span>
                {selectedJournal.status === "finalized" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Đã chốt minh chứng
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    Bản nháp (Chờ rà soát)
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  <ShieldCheck className="h-3 w-3" />
                  {selectedJournal.privacyAudit.passed ? "100% Ẩn danh nhân sự" : "Cần kiểm tra ẩn danh"}
                </span>
              </div>

              {editing ? (
                <div className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={draftPhase}
                    onChange={(e) => setDraftPhase(e.target.value)}
                    placeholder="Giai đoạn Đề án..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-teal-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Tiêu đề trọng tâm tuần..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              ) : (
                <>
                  <p className="text-xs font-medium text-teal-700">{selectedJournal.projectPhase}</p>
                  <h3 className="text-base font-bold text-slate-900">{selectedJournal.title}</h3>
                </>
              )}
            </div>

            <div className="text-right text-[11px] text-slate-400">
              <div>Cập nhật: {formatVnDate(selectedJournal.updatedAt)}</div>
              {selectedJournal.finalizedAt && (
                <div className="text-emerald-700 font-medium">
                  Chốt lúc: {formatVnDate(selectedJournal.finalizedAt)}
                </div>
              )}
            </div>
          </div>

          {/* 3. Thẻ số liệu định lượng nhanh (100% ẩn danh) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-teal-50/70 border border-teal-100 p-3">
              <div className="text-[11px] font-medium text-teal-700">Tập thể Nội bộ PK</div>
              <div className="mt-1 font-mono text-lg font-bold text-teal-900">
                {selectedJournal.metrics.internalParticipated}/{selectedJournal.metrics.internalTotal}
                <span className="ml-1 text-xs font-semibold">
                  ({selectedJournal.metrics.internalRatePercent}%)
                </span>
              </div>
              <div className="text-[11px] text-teal-700/80">
                Hoàn tất trọn vẹn: {selectedJournal.metrics.internalCompleted}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="text-[11px] font-medium text-slate-600">Tập thể Ngoài PK</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                {selectedJournal.metrics.externalParticipated}/{selectedJournal.metrics.externalTotal}
                <span className="ml-1 text-xs font-semibold">
                  ({selectedJournal.metrics.externalRatePercent}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Hoàn tất trọn vẹn: {selectedJournal.metrics.externalCompleted}
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3">
              <div className="text-[11px] font-medium text-emerald-700">Chuẩn thẩm định CVI 6 CG</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-900">
                {selectedJournal.metrics.cviPassRatePercent !== null
                  ? `${selectedJournal.metrics.cviPassRatePercent}%`
                  : "—"}
              </div>
              <div className="text-[11px] text-emerald-700/80">
                {selectedJournal.metrics.cviPassedQuestions}/{selectedJournal.metrics.cviTotalQuestions} câu đạt chuẩn
              </div>
            </div>

            <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-3">
              <div className="text-[11px] font-medium text-indigo-700">Bài học thực tiễn PDCA</div>
              <div className="mt-1 font-mono text-lg font-bold text-indigo-900">
                {selectedJournal.metrics.practicalLessonsActiveCount}
                <span className="ml-1 text-xs font-semibold">đang áp dụng</span>
              </div>
              <div className="text-[11px] text-indigo-700/80">
                +{selectedJournal.metrics.practicalLessonsNewCount} trong tuần · {selectedJournal.metrics.practicalLessonsResolvedCount} khép vòng
              </div>
            </div>
          </div>

          {/* 6 Mục Nhật ký chuẩn PDCA */}
          <div className="space-y-5 text-sm text-slate-800">
            {/* Mục 1 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                1. Mục tiêu trọng tâm của tuần
              </h4>
              {editing ? (
                <textarea
                  rows={4}
                  value={draftObjectives}
                  onChange={(e) => setDraftObjectives(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                  placeholder="Mỗi dòng là một mục tiêu..."
                />
              ) : (
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700">
                  {selectedJournal.objectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* Mục 2 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                2. Các hoạt động Đề án đã triển khai trong tuần
              </h4>
              {editing ? (
                <textarea
                  rows={9}
                  value={draftActivities}
                  onChange={(e) => setDraftActivities(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                  placeholder="[Tên nhóm hoạt động]&#10;- Hoạt động 1&#10;- Hoạt động 2"
                />
              ) : (
                <div className="space-y-3">
                  {selectedJournal.activities.map((group, gIdx) => (
                    <div key={gIdx} className="rounded-2xl bg-slate-50/80 border border-slate-100 p-3.5">
                      <p className="text-xs font-bold text-slate-800">{group.category}</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
                        {group.items.map((item, iIdx) => (
                          <li key={iIdx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mục 3 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                3. Kết quả &amp; Điểm nhấn minh chứng định lượng (100% ẩn danh)
              </h4>
              {editing ? (
                <textarea
                  rows={5}
                  value={draftHighlights}
                  onChange={(e) => setDraftHighlights(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                />
              ) : (
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700">
                  {selectedJournal.quantitativeHighlights.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* Mục 4 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                4. Khó khăn, vướng mắc thực tiễn &amp; Điều chỉnh nghiệp vụ (PDCA)
              </h4>
              {editing ? (
                <textarea
                  rows={5}
                  value={draftChallenges}
                  onChange={(e) => setDraftChallenges(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                />
              ) : (
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700">
                  {selectedJournal.challengesAndAdjustments.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* Mục 5 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                5. Bài học kinh nghiệm &amp; Kế hoạch trọng tâm tuần kế tiếp
              </h4>
              {editing ? (
                <textarea
                  rows={4}
                  value={draftLessons}
                  onChange={(e) => setDraftLessons(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                />
              ) : (
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700">
                  {selectedJournal.lessonsAndNextWeekPlan.map((l, idx) => (
                    <li key={idx}>{l}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* Mục 6 */}
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-teal-700">
                6. Ghi nhận thực tế của Chủ dự án (Họp giao ban, trao đổi trực tiếp, chỉ đạo...)
              </h4>
              {editing ? (
                <textarea
                  rows={4}
                  value={draftOwnerNotes}
                  onChange={(e) => setDraftOwnerNotes(e.target.value)}
                  placeholder="Ghi nhận các sự kiện ngoài hệ thống trong tuần (lưu ý: không ghi tên riêng nhân sự để bảo đảm 100% ẩn danh)..."
                  className="w-full rounded-2xl border border-teal-200 bg-teal-50/30 p-3 text-xs leading-relaxed focus:border-teal-500 focus:outline-none"
                />
              ) : (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedJournal.ownerFieldNotes.trim()
                    ? selectedJournal.ownerFieldNotes
                    : "Chưa có ghi nhận bổ sung ngoài hệ thống. Bấm \"Chỉnh sửa / Ghi nhận thực tế\" để bổ sung."}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
