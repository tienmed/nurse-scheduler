"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { COMPETENCY_DOMAIN_CODES, COMPETENCY_DOMAINS } from "@/lib/competency-framework";
import type {
  WeeklyOwnerEvaluationReport,
  WeeklyTeamEvaluationReport,
} from "@/lib/types";
import { WeeklyTeamReportView } from "@/components/competency/weekly-team-report-view";

interface AvailableWeekMeta {
  weekKey: string;
  weekLabel: string;
  projectWeekNumber: number;
  generatedAtVn: string;
  cviScore: number | null;
  overallStatus: string | null;
}

interface OwnerReportsApiResponse {
  ok: boolean;
  error?: string;
  suggestedWeekKey: string;
  selectedWeekKey: string;
  availableWeeks: AvailableWeekMeta[];
  ownerReport: WeeklyOwnerEvaluationReport | null;
  teamReport: WeeklyTeamEvaluationReport | null;
  teamExternalReport?: WeeklyTeamEvaluationReport | null;
}

/**
 * [QWEN3] Bảng 1 — Đánh giá Tuần cho Chủ Dự án (Theo giai đoạn, thời gian & từng đối tượng)
 * Tích hợp khối Tổ thẩm định 6 chuyên gia độc lập + Xem trước & Gửi Email tay riêng cho Tập thể Nội bộ và Tập thể Ngoài PK.
 */
export function WeeklyOwnerReportView({ initialWeekKey }: { initialWeekKey?: string } = {}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestedWeekKey, setSuggestedWeekKey] = useState(initialWeekKey || "");
  const [selectedWeekKey, setSelectedWeekKey] = useState(initialWeekKey || "");
  const [availableWeeks, setAvailableWeeks] = useState<AvailableWeekMeta[]>([]);
  const [ownerReport, setOwnerReport] = useState<WeeklyOwnerEvaluationReport | null>(null);
  const [teamReport, setTeamReport] = useState<WeeklyTeamEvaluationReport | null>(null);
  const [teamExternalReport, setTeamExternalReport] = useState<WeeklyTeamEvaluationReport | null>(null);

  const [subTab, setSubTab] = useState<"owner" | "team_internal" | "team_external">("owner");
  const [generating, setGenerating] = useState(false);
  const [sendingTarget, setSendingTarget] = useState<"owner" | "team_internal" | "team_external" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchText, setSearchText] = useState("");
  const [cohortFilter, setCohortFilter] = useState<"all" | "internal" | "external">("all");
  const [positionFilter, setPositionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "observation">("all");

  const loadReports = useCallback(async (weekKey?: string) => {
    try {
      setLoading(true);
      setError(null);
      const q = weekKey ? `&weekKey=${encodeURIComponent(weekKey)}` : "";
      const res = await fetch(`/api/competency/weekly-reports?scope=owner${q}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as OwnerReportsApiResponse;
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không tải được báo cáo đánh giá tuần.");
      }
      setSuggestedWeekKey(json.suggestedWeekKey);
      setSelectedWeekKey(json.selectedWeekKey);
      setAvailableWeeks(json.availableWeeks || []);
      setOwnerReport(json.ownerReport);
      setTeamReport(json.teamReport);
      setTeamExternalReport(json.teamExternalReport ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports(initialWeekKey || undefined);
  }, [loadReports, initialWeekKey]);

  async function handleGenerate(weekKey?: string) {
    const targetWeek = weekKey || selectedWeekKey || suggestedWeekKey;
    try {
      setGenerating(true);
      setToast("Đang tổng hợp số liệu & chạy Tổ thẩm định 6 chuyên gia (AI Local 0đ)...");
      const res = await fetch("/api/competency/weekly-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", weekKey: targetWeek }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        ownerReport?: WeeklyOwnerEvaluationReport;
        teamReport?: WeeklyTeamEvaluationReport;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể tổng hợp báo cáo tuần.");
      }
      setToast("Đã tổng hợp & thẩm định thành công 2 bảng đánh giá tuần!");
      await loadReports(targetWeek);
    } catch (e) {
      setToast(e instanceof Error ? `Lỗi: ${e.message}` : "Không thể tổng hợp báo cáo.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSendManualEmail(target: "owner" | "team_internal" | "team_external") {
    const targetWeek = selectedWeekKey || suggestedWeekKey;
    const label =
      target === "owner"
        ? "Chủ dự án"
        : target === "team_internal"
          ? "Tập thể Điều dưỡng Nội bộ (ẩn danh 100%, tách biệt nhóm ngoài)"
          : "Tập thể Điều dưỡng Ngoài phòng khám (ẩn danh 100%, tách biệt nhóm nội bộ)";
    if (!window.confirm(`Xác nhận gửi Email thủ công bản đánh giá tuần ${targetWeek} tới ${label}?`)) {
      return;
    }
    try {
      setSendingTarget(target);
      setToast(`Đang gửi email thủ công tới ${label}...`);
      const res = await fetch("/api/competency/weekly-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send-email", target, weekKey: targetWeek }),
      });
      const json = (await res.json()) as { ok: boolean; sentCount?: number; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gửi email thất bại.");
      }
      setToast(`Đã gửi thành công tới ${json.sentCount ?? 1} địa chỉ email (${label}).`);
    } catch (e) {
      setToast(e instanceof Error ? `Lỗi gửi email: ${e.message}` : "Lỗi gửi email.");
    } finally {
      setSendingTarget(null);
    }
  }

  const positionOptions = useMemo(() => {
    if (!ownerReport) return [];
    return Array.from(new Set(ownerReport.staffProgress.map((s) => s.primaryPositionName))).sort((a, b) =>
      a.localeCompare(b, "vi"),
    );
  }, [ownerReport]);

  const derivedCohortBreakdown = useMemo(() => {
    if (!ownerReport) return null;
    if (ownerReport.cohortBreakdown) return ownerReport.cohortBreakdown;
    const calc = (items: typeof ownerReport.staffProgress) => {
      const completedCount = items.filter((s) => s.statusThisWeek === "completed").length;
      const inProgressCount = items.filter((s) => s.statusThisWeek === "in_progress").length;
      const notStartedCount = items.filter((s) => s.statusThisWeek === "not_started").length;
      const totalTargetStaff = items.length;
      const participationRate =
        totalTargetStaff > 0
          ? Math.min(100, Math.round(((completedCount + inProgressCount) / totalTargetStaff) * 100))
          : 0;
      return {
        totalTargetStaff,
        completedCount,
        inProgressCount,
        notStartedCount,
        participationRate,
        medianBennerLevel: null,
      };
    };
    return {
      internal: calc(ownerReport.staffProgress.filter((s) => !s.isExternal)),
      external: calc(ownerReport.staffProgress.filter((s) => s.isExternal)),
    };
  }, [ownerReport]);

  const filteredStaff = useMemo(() => {
    if (!ownerReport) return [];
    const q = searchText.trim().toLowerCase();
    return ownerReport.staffProgress.filter((s) => {
      if (cohortFilter === "internal" && s.isExternal) return false;
      if (cohortFilter === "external" && !s.isExternal) return false;
      if (positionFilter !== "all" && s.primaryPositionName !== positionFilter) return false;
      if (statusFilter === "completed" && s.statusThisWeek !== "completed") return false;
      if (statusFilter === "observation" && !s.needsDirectObservation) return false;
      if (q && !s.staffName.toLowerCase().includes(q) && !s.primaryPositionName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [ownerReport, searchText, cohortFilter, positionFilter, statusFilter]);

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 flex items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        <span className="text-sm font-medium">Đang tải 2 bảng đánh giá tuần...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-rose-800 space-y-3">
        <p className="text-sm font-semibold">{error}</p>
        <button
          type="button"
          onClick={() => void loadReports()}
          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Thử tải lại
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Thanh điều khiển chọn tuần, tổng hợp và chuyển xem giữa 2 bảng */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              2 Bảng Đánh Giá Tuần (Tự động 00:15 Thứ Hai)
            </h2>
            <p className="text-xs text-slate-500">
              Hệ thống tự động tổng hợp & qua Tổ thẩm định 6 chuyên gia độc lập vào 00:15 mỗi Thứ Hai (100% Local, chỉ lưu Web, gửi Email tay khi cần).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedWeekKey}
              onChange={(e) => void loadReports(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              {availableWeeks.length === 0 && (
                <option value={suggestedWeekKey}>Tuần đề xuất: {suggestedWeekKey}</option>
              )}
              {availableWeeks.map((w) => (
                <option key={w.weekKey} value={w.weekKey}>
                  Tuần {w.projectWeekNumber} • {w.weekLabel}
                </option>
              ))}
              {suggestedWeekKey && !availableWeeks.some((w) => w.weekKey === suggestedWeekKey) && (
                <option value={suggestedWeekKey}>Chưa tổng hợp: {suggestedWeekKey}</option>
              )}
            </select>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {ownerReport ? "Tổng hợp & Thẩm định lại" : "Tổng hợp & Thẩm định tuần này"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setSubTab("owner")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "owner" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bảng 1: Chủ dự án (Tổng hợp)
            </button>
            <button
              type="button"
              onClick={() => setSubTab("team_internal")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "team_internal" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bảng 2A: Tập thể Nội bộ (Ẩn danh)
            </button>
            <button
              type="button"
              onClick={() => setSubTab("team_external")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "team_external" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bảng 2B: Tập thể Ngoài PK (Ẩn danh)
            </button>
          </div>

          {ownerReport && teamReport && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sendingTarget !== null}
                onClick={() => void handleSendManualEmail("owner")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
              >
                {sendingTarget === "owner" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Gửi Email (Chủ dự án)
              </button>
              <button
                type="button"
                disabled={sendingTarget !== null}
                onClick={() => void handleSendManualEmail("team_internal")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
              >
                {sendingTarget === "team_internal" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Gửi Email (Tập thể Nội bộ)
              </button>
              {teamExternalReport && (
                <button
                  type="button"
                  disabled={sendingTarget !== null}
                  onClick={() => void handleSendManualEmail("team_external")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
                >
                  {sendingTarget === "team_external" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                  Gửi Email (Tập thể Ngoài PK)
                </button>
              )}
            </div>
          )}
        </div>

        {toast && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/90 px-3.5 py-2 text-xs font-medium text-teal-800">
            {toast}
          </div>
        )}
      </div>

      {/* Trạng thái chưa có báo cáo cho tuần đang chọn */}
      {!ownerReport ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Chưa có bản đánh giá cho tuần {selectedWeekKey || suggestedWeekKey}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            Hệ thống sẽ tự động tổng hợp vào lúc <strong>00:15 Thứ Hai</strong>, hoặc anh có thể bấm nút bên dưới để tổng hợp & chạy Tổ thẩm định 6 chuyên gia ngay bây giờ.
          </p>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Tổng hợp & Thẩm định ngay
          </button>
        </div>
      ) : subTab === "team_internal" ? (
        <WeeklyTeamReportView mode="manager-preview" previewReport={teamReport} />
      ) : subTab === "team_external" ? (
        <WeeklyTeamReportView mode="manager-preview" previewReport={teamExternalReport} />
      ) : (
        <div className="space-y-5">
          {/* 1. Khối Tổ Thẩm Định 6 Chuyên Gia Độc Lập */}
          {ownerReport.expertReview && (
            <div className="glass-card rounded-3xl p-5 border border-teal-200/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      Tổ Thẩm Định {ownerReport.expertReview.totalExperts} Chuyên Gia Độc Lập
                    </h3>
                    <p className="text-xs text-slate-500">
                      Thẩm định lúc {ownerReport.expertReview.reviewedAtVn} • Nguồn:{" "}
                      {ownerReport.expertReview.reviewedBy === "ai-local" ? "AI Tầng 1 Local (0đ)" : "Kiểm toán chuẩn hóa"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      ownerReport.expertReview.overallStatus === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : ownerReport.expertReview.overallStatus === "approved_with_notes"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    I-CVI = {ownerReport.expertReview.cviScore.toFixed(2)} ({ownerReport.expertReview.approvedCount}/
                    {ownerReport.expertReview.totalExperts} duyệt)
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
                    Ẩn danh Tập thể: {ownerReport.expertReview.privacyAuditPassed ? "Đạt 100%" : "Cần kiểm tra"}
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 bg-teal-50/70 border border-teal-100 rounded-2xl px-4 py-3">
                {ownerReport.expertReview.panelSummary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {ownerReport.expertReview.opinions.map((op) => (
                  <div
                    key={op.expertId}
                    className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {op.expertName}{" "}
                          {op.isCore && (
                            <span className="ml-1 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                              Lõi
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">{op.role}</p>
                      </div>
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                        {op.score}/4
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{op.comment}</p>
                    {op.suggestedEdit && (
                      <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
                        Lưu ý: {op.suggestedEdit}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Giai đoạn dự án & KPI tổng quan */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
                  <Award className="h-3.5 w-3.5" />
                  Giai đoạn Dự án • Tuần thứ {ownerReport.phaseSnapshot.projectWeekNumber}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Cập nhật: {ownerReport.generatedAtVn}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{ownerReport.weekLabel}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{ownerReport.executiveNarrative}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                    Trọng tâm giai đoạn hiện tại
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">{ownerReport.phaseSnapshot.phaseFocus}</p>
                </div>
                <div className="rounded-2xl bg-teal-50/60 border border-teal-100 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-teal-700 mb-1">
                    Mục tiêu cuối dự án
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">{ownerReport.phaseSnapshot.endGoal}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Tỷ lệ tham gia</span>
                <div className="space-y-1">
                  <p className="text-2xl font-bold font-mono text-teal-700">
                    {ownerReport.kpiOverview.participationRate}%
                  </p>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Chung: {ownerReport.kpiOverview.completedCount} xong • {ownerReport.kpiOverview.inProgressCount} đang làm /{" "}
                    {ownerReport.kpiOverview.totalTargetStaff}
                  </p>
                  {derivedCohortBreakdown && (
                    <div className="pt-1 border-t border-slate-100 space-y-0.5 text-[10px]">
                      <p className="text-teal-700 font-semibold">
                        Nội bộ: {derivedCohortBreakdown.internal.completedCount}+{derivedCohortBreakdown.internal.inProgressCount}/
                        {derivedCohortBreakdown.internal.totalTargetStaff} ({derivedCohortBreakdown.internal.participationRate}%)
                      </p>
                      <p className="text-indigo-700 font-semibold">
                        Ngoài PK: {derivedCohortBreakdown.external.completedCount}+{derivedCohortBreakdown.external.inProgressCount}/
                        {derivedCohortBreakdown.external.totalTargetStaff} ({derivedCohortBreakdown.external.participationRate}%)
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Trung vị Benner</span>
                <div>
                  <p className="text-2xl font-bold font-mono text-slate-900">
                    {ownerReport.kpiOverview.medianBennerLevel !== null
                      ? ownerReport.kpiOverview.medianBennerLevel.toFixed(2)
                      : "—"}
                  </p>
                  <p className="text-[11px] text-teal-700 font-medium">
                    {ownerReport.kpiOverview.deltaFromPrev !== null
                      ? `Δ tuần trước: ${ownerReport.kpiOverview.deltaFromPrev >= 0 ? "+" : ""}${ownerReport.kpiOverview.deltaFromPrev.toFixed(2)}`
                      : "Mốc khởi đầu"}
                  </p>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Cần quan sát 1-1</span>
                <div>
                  <p className="text-2xl font-bold font-mono text-amber-600">
                    {ownerReport.kpiOverview.needsObservationCount}
                  </p>
                  <p className="text-[11px] text-slate-500">Ca phân tán chuyên gia</p>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Góp ý ẩn danh</span>
                <div>
                  <p className="text-2xl font-bold font-mono text-indigo-600">
                    {ownerReport.anonymousFeedbacks.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Phản hồi trong tuần</p>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Tiến triển theo thời gian qua các tuần & giai đoạn */}
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Tiến triển Dự án Theo Thời Gian ({ownerReport.timelineTrend.length} tuần)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Mốc tuần</th>
                    <th className="py-2 px-3">Tham gia</th>
                    <th className="py-2 px-3">Trung vị Benner</th>
                    {COMPETENCY_DOMAIN_CODES.map((code) => (
                      <th key={code} className="py-2 px-2 text-center font-mono">
                        {code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {ownerReport.timelineTrend.map((pt) => (
                    <tr
                      key={pt.weekKey}
                      className={pt.weekKey === ownerReport.weekKey ? "bg-teal-50/70 font-semibold" : ""}
                    >
                      <td className="py-2.5 pr-3 text-slate-800">
                        <span className="font-mono text-teal-700 mr-1.5">T{pt.projectWeekNumber}</span>
                        {pt.weekLabel}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {pt.participatedCount}/{pt.totalTargetStaff} ({pt.participationRate}%)
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-teal-700">
                        {pt.medianBennerLevel !== null ? pt.medianBennerLevel.toFixed(2) : "—"}
                      </td>
                      {COMPETENCY_DOMAIN_CODES.map((code) => (
                        <td key={code} className="py-2.5 px-2 text-center font-mono text-slate-600">
                          {pt.avgRadar && pt.avgRadar[code] > 0 ? pt.avgRadar[code].toFixed(1) : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Tổng hợp theo nhóm vị trí */}
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Tổng hợp theo Nhóm Vị trí ({ownerReport.positionGroupSummary.length} nhóm)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ownerReport.positionGroupSummary.map((grp) => (
                <div
                  key={grp.positionName}
                  className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 leading-snug">{grp.positionName}</p>
                    <span className="font-mono text-xs font-bold text-teal-700">
                      {grp.avgBennerLevel !== null ? grp.avgBennerLevel.toFixed(2) : "—"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Tham gia: <strong>{grp.participatedCount}/{grp.staffCount}</strong>
                    {grp.deltaFromPrev !== null && (
                      <span className="ml-2 text-teal-700 font-semibold">
                        ({grp.deltaFromPrev >= 0 ? "+" : ""}
                        {grp.deltaFromPrev.toFixed(2)})
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                    {grp.strongestDomain && (
                      <span className="rounded-md bg-emerald-50 text-emerald-700 px-2 py-0.5 font-medium">
                        Mạnh: {COMPETENCY_DOMAINS[grp.strongestDomain]?.shortLabel || grp.strongestDomain}
                      </span>
                    )}
                    {grp.focusDomain && (
                      <span className="rounded-md bg-amber-50 text-amber-700 px-2 py-0.5 font-medium">
                        Ưu tiên: {COMPETENCY_DOMAINS[grp.focusDomain]?.shortLabel || grp.focusDomain}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Chi tiết từng đối tượng (từng điều dưỡng) */}
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-600" />
                Diễn tiến Chi tiết Từng Đối tượng ({filteredStaff.length}/{ownerReport.staffProgress.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Tìm tên điều dưỡng..."
                    className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-700"
                  />
                </div>
                <select
                  value={cohortFilter}
                  onChange={(e) => setCohortFilter(e.target.value as "all" | "internal" | "external")}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="all">Tất cả nhóm</option>
                  <option value="internal">Tập thể Nội bộ</option>
                  <option value="external">Tập thể Ngoài PK</option>
                </select>
                <select
                  value={positionFilter}
                  onChange={(e) => setPositionFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="all">Mọi vị trí</option>
                  {positionOptions.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | "completed" | "observation")}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="all">Mọi trạng thái</option>
                  <option value="completed">Đã hoàn tất tuần này</option>
                  <option value="observation">Cần quan sát trực tiếp</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Đối tượng & Vị trí</th>
                    <th className="py-2 px-2">Tuần này</th>
                    <th className="py-2 px-2 text-center">Lũy kế</th>
                    <th className="py-2 px-2 text-center">Benner (Δ)</th>
                    <th className="py-2 pl-3">Khuyến nghị cụ thể</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredStaff.map((s) => (
                    <tr key={s.staffId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 align-top">
                        <p className="font-bold text-slate-900 leading-snug break-words">
                          {s.staffName}
                          {s.isExternal && (
                            <span className="ml-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                              Ngoài PK
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">{s.primaryPositionName}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {s.bhytFocus && (
                            <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                              BHYT
                            </span>
                          )}
                          {s.cskhFocus && (
                            <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                              CSKH
                            </span>
                          )}
                          {s.orientationTargets.slice(0, 2).map((t) => (
                            <span
                              key={t}
                              className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
                            >
                              → {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-2 align-top">
                        {s.statusThisWeek === "completed" ? (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            Hoàn tất
                          </span>
                        ) : s.statusThisWeek === "in_progress" ? (
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            {s.answeredCount}/{s.totalQuestions} câu
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                            Chưa làm
                          </span>
                        )}
                        {s.statusThisWeek !== "not_started" && s.confidenceLevel && (
                          <p
                            className={`mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              s.confidenceLevel === "high"
                                ? "bg-teal-50 text-teal-700 border border-teal-200/70"
                                : s.confidenceLevel === "medium"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200/70"
                                  : "bg-slate-100 text-slate-600 border border-slate-300/80"
                            }`}
                            title={`Bỏ qua chọn lọc: ${s.selectiveSkipCount ?? 0} câu · Dừng sớm đoạn cuối: ${s.dropOffSkipCount ?? 0} câu`}
                          >
                            {s.confidenceLevel === "high"
                              ? "Tin cậy cao"
                              : s.confidenceLevel === "medium"
                                ? "Tin cậy TB"
                                : "Tin cậy thấp · Không tính TB tập thể"}
                          </p>
                        )}
                        {s.statusThisWeek !== "not_started" &&
                          ((s.selectiveSkipCount ?? 0) > 0 || (s.dropOffSkipCount ?? 0) > 0) && (
                            <p className="mt-0.5 text-[10px] text-slate-500">
                              Bỏ qua: {s.selectiveSkipCount ?? 0} chọn lọc · {s.dropOffSkipCount ?? 0} đoạn cuối
                            </p>
                          )}
                        {s.consensusStatus === "not_reached" && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-3 w-3" /> Chưa đồng thuận ({s.consensusPercent ?? 0}%)
                          </p>
                        )}
                        {s.consensusStatus === "pending" && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                            Chờ đủ 6/6 CG ({s.expertRespondedCount ?? 0}/6)
                          </p>
                        )}
                        {s.needsDirectObservation && s.consensusStatus !== "not_reached" && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                            <AlertTriangle className="h-3 w-3" /> Quan sát 1-1
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-slate-700 align-top">
                        {s.completedWeeksTotal} tuần
                      </td>
                      <td className="py-3 px-2 text-center align-top">
                        <p className="font-mono font-bold text-slate-900">
                          {s.currentBennerLevel !== null ? s.currentBennerLevel.toFixed(2) : "—"}
                        </p>
                        {s.deltaFromPrev !== null && (
                          <p
                            className={`font-mono text-[10px] font-semibold ${
                              s.deltaFromPrev >= 0 ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {s.deltaFromPrev >= 0 ? "+" : ""}
                            {s.deltaFromPrev.toFixed(2)} tuần trước
                          </p>
                        )}
                        {s.deltaFromBaseline !== null && (
                          <p className="font-mono text-[10px] text-slate-500">
                            {s.deltaFromBaseline >= 0 ? "+" : ""}
                            {s.deltaFromBaseline.toFixed(2)} từ đầu
                          </p>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-slate-700 leading-relaxed align-top">
                        <p>{s.shortRecommendation}</p>
                        {s.consensusStatus === "not_reached" && s.disagreementSummary && (
                          <div className="mt-1.5 rounded-lg border border-rose-200/80 bg-rose-50/70 p-2 text-[11px] text-rose-900">
                            <p className="font-bold">Lý do 6 chuyên gia chưa đồng thuận (giữ nguyên đánh giá gốc):</p>
                            <p className="mt-0.5 text-rose-800">{s.disagreementSummary}</p>
                            {s.disagreementPoints && s.disagreementPoints.length > 0 && (
                              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-rose-800">
                                {s.disagreementPoints.slice(0, 2).map((pt, idx) => (
                                  <li key={idx}>{pt}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5.5. Gợi ý khắc phục Toàn Đề án từ bất đồng Hội đồng 6 Chuyên gia (Sáng Thứ 2) */}
          {ownerReport.projectWideDisagreementInsights &&
            ownerReport.projectWideDisagreementInsights.length > 0 && (
              <div className="glass-card rounded-3xl border border-rose-200/90 bg-gradient-to-br from-rose-50/60 via-white to-amber-50/40 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-rose-950">
                      Gợi ý khắc phục Toàn Đề án từ bất đồng Hội đồng 6 Chuyên gia ({ownerReport.projectWideDisagreementInsights.length} chủ đề)
                    </h3>
                    <p className="text-[11px] text-rose-800/90">
                      Tự động tổng hợp sáng Thứ 2 (ẩn danh 100% cá nhân) và nạp làm tham khảo khắc phục cho bộ sinh câu hỏi tuần tiếp theo của toàn bộ dự án
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-bold text-rose-800 border border-rose-200">
                    Áp dụng Toàn Đề án • Thực tế phòng khám
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ownerReport.projectWideDisagreementInsights.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-rose-200/80 bg-white/90 p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-bold text-slate-900">{item.topic}</p>
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200/70">
                          {item.affectedCasesCount} ca phân kỳ
                        </span>
                      </div>
                      {item.positionGroups.length > 0 && (
                        <p className="text-[11px] text-slate-500">
                          Vị trí liên quan: <span className="font-medium text-slate-700">{item.positionGroups.join(", ")}</span>
                          {item.domainCodes.length > 0 && (
                            <span className="ml-1.5 font-mono text-teal-700">
                              [{item.domainCodes.join(", ")}]
                            </span>
                          )}
                        </p>
                      )}
                      <p className="text-xs text-slate-700 leading-relaxed">{item.divergenceSummary}</p>
                      <div className="rounded-xl bg-teal-50/80 border border-teal-200/70 px-2.5 py-2 text-[11px] text-teal-950">
                        <span className="font-bold">Hướng khắc phục câu hỏi toàn dự án: </span>
                        {item.remediationDirective}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* 5b. Cảnh báo chất lượng câu hỏi từ tín hiệu bỏ qua */}
          {ownerReport.flaggedSkippedQuestions &&
            ownerReport.flaggedSkippedQuestions.length > 0 && (
              <div className="glass-card rounded-3xl p-5 space-y-3 border border-amber-200/80 bg-amber-50/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Cảnh báo Chất lượng Câu hỏi từ Tín hiệu Bỏ qua ({ownerReport.flaggedSkippedQuestions.length} câu)
                    </h3>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Phát hiện tự động các tình huống có tỷ lệ bỏ qua chọn lọc &ge; 30% (&ge; 3 lượt gặp) hoặc &ge; 2 phản hồi &ldquo;Không đúng vị trí / Câu hỏi chưa rõ&rdquo;. Chủ dự án có thể duyệt viết lại hoặc loại khỏi ngân hàng ngay tại Dashboard Quản lý.
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {ownerReport.flaggedSkippedQuestions.slice(0, 6).map((item) => (
                    <div
                      key={item.scenarioKey}
                      className="rounded-2xl bg-white/90 border border-amber-200/70 p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 border border-teal-200/70">
                          {item.domainCode}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {item.positionName}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                          Bỏ qua chọn lọc {Math.round(item.selectiveSkipRate * 100)}% ({item.selectiveSkipCount}/{item.encounteredCount})
                        </span>
                        {item.excludedFromBank && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                            Đã loại khỏi ngân hàng
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed line-clamp-2">
                        {item.scenario}
                      </p>
                      <p className="text-[11px] text-amber-800 font-medium">
                        Lý do gắn cờ: {item.triggerReasons.join(" · ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* 6. Ưu tiên tuần tới & Góp ý ẩn danh */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card rounded-3xl p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Ưu tiên hành động tuần tới</h3>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
                {ownerReport.nextWeekPriorities.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Góp ý ẩn danh tuần này ({ownerReport.anonymousFeedbacks.length})
              </h3>
              {ownerReport.anonymousFeedbacks.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có góp ý ẩn danh mới trong tuần này.</p>
              ) : (
                <ul className="space-y-2">
                  {ownerReport.anonymousFeedbacks.map((fb, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs text-slate-700"
                    >
                      “{fb.text}”
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
