"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock3,
  Cpu,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { COMPETENCY_DOMAIN_CODES, COMPETENCY_DOMAINS } from "@/lib/competency-framework";
import type {
  IndependentExpertModel,
  WeeklyOwnerEvaluationReport,
  WeeklyReportExpertPanelReview,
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
}

function getExpertOverallStatusMeta(
  status: WeeklyReportExpertPanelReview["overallStatus"],
): { label: string; className: string } {
  switch (status) {
    case "approved":
      return {
        label: "Đạt trọn vẹn",
        className: "bg-emerald-100 text-emerald-800 border border-emerald-200",
      };
    case "approved_with_notes":
      return {
        label: "Thông qua có lưu ý",
        className: "bg-sky-100 text-sky-800 border border-sky-200",
      };
    case "approved_with_dissent":
      return {
        label: "Thông qua kèm phản biện Red-Team",
        className: "bg-amber-100 text-amber-900 border border-amber-300",
      };
    case "needs_revision":
      return {
        label: "Cần rà soát lại",
        className: "bg-rose-100 text-rose-800 border border-rose-200",
      };
    case "pending_independent_review":
    default:
      return {
        label: "Chưa đủ thẩm định độc lập",
        className: "bg-slate-200 text-slate-800 border border-slate-300",
      };
  }
}

function getReviewedByLabel(
  reviewedBy: WeeklyReportExpertPanelReview["reviewedBy"],
): string {
  switch (reviewedBy) {
    case "ai-local-multi-model":
      return "Đa mô hình AI Tầng 1 Local (Qwen3 + Gemma 4 • 0đ)";
    case "ai-local":
      return "AI Tầng 1 Local (0đ)";
    case "pending-independent-review":
      return "Chờ đủ thẩm định độc lập (Không tự chấm đạt)";
    case "rule-based":
    default:
      return "Kiểm toán chuẩn hóa";
  }
}

function formatExpertModelLabel(model?: IndependentExpertModel): string | null {
  if (model === "qwen3") return "Qwen3";
  if (model === "gemma4") return "Gemma 4";
  return null;
}

function getRedTeamSeverityMeta(severity: "none" | "low" | "medium" | "high"): {
  label: string;
  className: string;
} {
  switch (severity) {
    case "high":
      return {
        label: "Mức cao",
        className: "bg-rose-100 text-rose-800 border border-rose-200",
      };
    case "medium":
      return {
        label: "Mức trung bình",
        className: "bg-amber-100 text-amber-900 border border-amber-300",
      };
    case "low":
      return {
        label: "Mức nhẹ",
        className: "bg-yellow-100 text-yellow-800 border border-yellow-200",
      };
    case "none":
    default:
      return {
        label: "Không đáng kể",
        className: "bg-slate-100 text-slate-700 border border-slate-200",
      };
  }
}

/**
 * [QWEN3] Bảng 1 — Đánh giá Tuần cho Chủ Dự án (Theo giai đoạn, thời gian & từng đối tượng)
 * Tích hợp khối Tổ thẩm định 6 chuyên gia độc lập + Xem trước & Gửi Email tay cho cả 2 bảng.
 */
export function WeeklyOwnerReportView({ initialWeekKey }: { initialWeekKey?: string } = {}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestedWeekKey, setSuggestedWeekKey] = useState("");
  const [selectedWeekKey, setSelectedWeekKey] = useState(initialWeekKey || "");
  const [availableWeeks, setAvailableWeeks] = useState<AvailableWeekMeta[]>([]);
  const [ownerReport, setOwnerReport] = useState<WeeklyOwnerEvaluationReport | null>(null);
  const [teamReport, setTeamReport] = useState<WeeklyTeamEvaluationReport | null>(null);

  const [subTab, setSubTab] = useState<"owner" | "team_preview">("owner");
  const [generating, setGenerating] = useState(false);
  const [sendingTarget, setSendingTarget] = useState<"owner" | "team" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchText, setSearchText] = useState("");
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

  async function handleSendManualEmail(target: "owner" | "team") {
    const targetWeek = selectedWeekKey || suggestedWeekKey;
    const label = target === "owner" ? "Chủ dự án" : "toàn thể Tập thể điều dưỡng (ẩn danh 100%)";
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

  const filteredStaff = useMemo(() => {
    if (!ownerReport) return [];
    const q = searchText.trim().toLowerCase();
    return ownerReport.staffProgress.filter((s) => {
      if (positionFilter !== "all" && s.primaryPositionName !== positionFilter) return false;
      if (statusFilter === "completed" && s.statusThisWeek !== "completed") return false;
      if (statusFilter === "observation" && !s.needsDirectObservation) return false;
      if (q && !s.staffName.toLowerCase().includes(q) && !s.primaryPositionName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [ownerReport, searchText, positionFilter, statusFilter]);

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
              2 Bảng Đánh Giá Tuần (Tự động 11:30 Thứ Hai)
            </h2>
            <p className="text-xs text-slate-500">
              Hệ thống tự động tổng hợp & qua Tổ thẩm định 6 chuyên gia độc lập vào 11:30 mỗi Thứ Hai (chỉ lưu Web, gửi Email tay khi cần).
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
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab("owner")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "owner" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bảng 1: Chủ dự án (Giai đoạn & Đối tượng)
            </button>
            <button
              type="button"
              onClick={() => setSubTab("team_preview")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "team_preview" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bảng 2: Xem trước bản Tập thể (Ẩn danh 100%)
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
                Gửi Email tay (Chủ dự án)
              </button>
              <button
                type="button"
                disabled={sendingTarget !== null}
                onClick={() => void handleSendManualEmail("team")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
              >
                {sendingTarget === "team" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Gửi Email tay (Tập thể)
              </button>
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
            Hệ thống sẽ tự động tổng hợp vào lúc <strong>11:30 Thứ Hai</strong>, hoặc anh có thể bấm nút bên dưới để tổng hợp & chạy Tổ thẩm định 6 chuyên gia ngay bây giờ.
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
      ) : subTab === "team_preview" ? (
        <WeeklyTeamReportView mode="manager-preview" previewReport={teamReport} />
      ) : (
        <div className="space-y-5">
          {/* 1. Khối Tổ Thẩm Định 6 Chuyên Gia Độc Lập */}
          {ownerReport.expertReview && (() => {
            const review = ownerReport.expertReview;
            const statusMeta = getExpertOverallStatusMeta(review.overallStatus);
            const hasRedTeamBox =
              Boolean(review.redTeamAudit) ||
              Boolean(review.dissentNotes && review.dissentNotes.length > 0);
            return (
              <div className="glass-card rounded-3xl p-5 border border-teal-200/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white shrink-0">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        Tổ Thẩm Định {review.totalExperts} Chuyên Gia Độc Lập Ngoại Viện
                      </h3>
                      <p className="text-xs text-slate-500">
                        Thẩm định lúc <span className="font-mono">{review.reviewedAtVn}</span> • Nguồn:{" "}
                        {getReviewedByLabel(review.reviewedBy)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${statusMeta.className}`}
                    >
                      {review.overallStatus === "pending_independent_review" ? (
                        <Clock3 className="h-3.5 w-3.5" />
                      ) : review.overallStatus === "approved_with_dissent" ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : review.overallStatus === "needs_revision" ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {statusMeta.label} • I-CVI = {review.cviScore.toFixed(2)} ({review.approvedCount}/
                      {review.totalExperts})
                    </span>

                    {review.blindingVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
                        <EyeOff className="h-3.5 w-3.5" />
                        Blinding Verified
                      </span>
                    )}

                    {review.modelsUsed && (review.modelsUsed.qwen3 > 0 || review.modelsUsed.gemma4 > 0) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-mono font-semibold text-indigo-800">
                        <Cpu className="h-3.5 w-3.5" />
                        Qwen3: {review.modelsUsed.qwen3} • Gemma 4: {review.modelsUsed.gemma4}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
                      Ẩn danh Tập thể: {review.privacyAuditPassed ? "Đạt 100%" : "Cần kiểm tra"}
                    </span>
                  </div>
                </div>

                {review.overallStatus === "pending_independent_review" && (
                  <div className="rounded-2xl border border-slate-300 bg-slate-100/90 px-4 py-3 text-xs text-slate-700 flex items-start gap-2.5">
                    <Clock3 className="h-4 w-4 text-slate-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900">
                        Chưa đủ thẩm định độc lập — Hệ thống không tự chấm đạt ảo
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        Phiên thẩm định chưa nhận đủ phản hồi độc lập từ các mô hình AI Tầng 1 Local nội viện. Báo cáo vẫn được lưu để Chủ dự án theo dõi và có thể bấm &ldquo;Tổng hợp &amp; Thẩm định lại&rdquo; khi dịch vụ sẵn sàng.
                      </p>
                    </div>
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-700 bg-teal-50/70 border border-teal-100 rounded-2xl px-4 py-3">
                  {review.panelSummary}
                </p>

                {/* Hồ sơ Phản biện Độc lập (Chuyên gia #6 — Red-Team) */}
                {hasRedTeamBox && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-700" />
                        <p className="text-xs sm:text-sm font-bold text-amber-950">
                          Hồ sơ Phản biện Độc lập (Chuyên gia #6 — Red-Team)
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {review.redTeamAudit && formatExpertModelLabel(review.redTeamAudit.modelUsed) && (
                          <span className="rounded-full bg-white border border-amber-200 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                            {formatExpertModelLabel(review.redTeamAudit.modelUsed)}
                          </span>
                        )}
                        {review.redTeamAudit && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              getRedTeamSeverityMeta(review.redTeamAudit.severity).className
                            }`}
                          >
                            {getRedTeamSeverityMeta(review.redTeamAudit.severity).label}
                          </span>
                        )}
                        {review.redTeamAudit?.groupthinkDetected && (
                          <span className="rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                            Cảnh báo tư duy nhóm (Groupthink)
                          </span>
                        )}
                      </div>
                    </div>

                    {review.redTeamAudit?.biasFlags && review.redTeamAudit.biasFlags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {review.redTeamAudit.biasFlags.map((flag, idx) => (
                          <span
                            key={`rt-flag-${idx}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-semibold text-amber-950"
                          >
                            <AlertTriangle className="h-3 w-3 text-amber-700" />
                            {flag}
                          </span>
                        ))}
                      </div>
                    )}

                    {review.redTeamAudit?.dissentSummary && (
                      <p className="text-xs text-slate-800 leading-relaxed bg-white/85 rounded-xl border border-amber-200/80 px-3 py-2">
                        {review.redTeamAudit.dissentSummary}
                      </p>
                    )}

                    {review.redTeamAudit?.counterArguments &&
                      review.redTeamAudit.counterArguments.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-bold text-amber-900">
                            Luận điểm phản biện độc lập:
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800">
                            {review.redTeamAudit.counterArguments.map((arg, idx) => (
                              <li key={`rt-arg-${idx}`} className="leading-relaxed">
                                {arg}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {review.dissentNotes && review.dissentNotes.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-amber-200/70">
                        <p className="text-[11px] font-bold text-amber-900">
                          Ghi chú bất đồng cần lưu ý:
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950">
                          {review.dissentNotes.map((note, idx) => (
                            <li key={`dissent-note-${idx}`} className="leading-relaxed">
                              {note}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {review.opinions.map((op) => {
                    const modelLabel = formatExpertModelLabel(op.modelUsed);
                    const isPhase2 = op.phase === 2;
                    return (
                      <div
                        key={op.expertId}
                        className={`rounded-2xl border p-3.5 space-y-2 ${
                          isPhase2
                            ? "border-amber-300 bg-amber-50/40"
                            : "border-slate-200/80 bg-white/85"
                        }`}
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
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 shrink-0">
                            {op.score}/4
                          </span>
                        </div>

                        {/* Badge Pha 1 / Pha 2 (Red-Team) + Mô hình */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          {op.phase && (
                            <span
                              className={`rounded-full px-2 py-0.5 font-bold ${
                                isPhase2
                                  ? "bg-amber-200/90 text-amber-950"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {isPhase2 ? "Pha 2 • Red-Team" : "Pha 1 • Độc lập"}
                            </span>
                          )}
                          {modelLabel && (
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono font-semibold ${
                                op.modelUsed === "qwen3"
                                  ? "bg-teal-50 text-teal-800 border border-teal-200"
                                  : "bg-indigo-50 text-indigo-800 border border-indigo-200"
                              }`}
                            >
                              {modelLabel}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed">{op.comment}</p>

                        {op.observedEvidence && (
                          <div className="rounded-lg bg-teal-50/70 border border-teal-100 px-2.5 py-1.5 text-[11px] text-teal-900">
                            <span className="font-bold">Bằng chứng quan sát: </span>
                            {op.observedEvidence}
                          </div>
                        )}

                        {op.identifiedRisk && (
                          <div className="rounded-lg bg-rose-50/80 border border-rose-100 px-2.5 py-1.5 text-[11px] text-rose-900">
                            <span className="font-bold">Rủi ro nhận diện: </span>
                            {op.identifiedRisk}
                          </div>
                        )}

                        {op.biasFlags && op.biasFlags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {op.biasFlags.map((bf, bIdx) => (
                              <span
                                key={`${op.expertId}-bf-${bIdx}`}
                                className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                              >
                                ⚑ {bf}
                              </span>
                            ))}
                          </div>
                        )}

                        {op.suggestedEdit && (
                          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1">
                            Lưu ý: {op.suggestedEdit}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 1B. Tóm tắt Quản trị Hội đồng Chuyên gia (nếu có trong báo cáo tuần) */}
          {ownerReport.expertGovernanceSummary && (
            <div className="glass-card rounded-3xl p-4 sm:p-5 border border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Scale className="h-4 w-4 text-teal-600" />
                  Tóm tắt Minh chứng Quản trị Hội đồng 6 Chuyên gia (Tuần/Đợt)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    ownerReport.expertGovernanceSummary.blindingCertified
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  <EyeOff className="h-3 w-3" />
                  Blinding {ownerReport.expertGovernanceSummary.blindingComplianceRate}%
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <p className="text-[10px] text-slate-500">Tổng phiên</p>
                  <p className="text-base font-bold font-mono text-slate-900">
                    {ownerReport.expertGovernanceSummary.totalSessions}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-2.5">
                  <p className="text-[10px] text-teal-700">Phản hồi thực tế</p>
                  <p className="text-base font-bold font-mono text-teal-700">
                    {ownerReport.expertGovernanceSummary.actualResponseRate}%
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-2.5">
                  <p className="text-[10px] text-indigo-700">Qwen3 / Gemma 4</p>
                  <p className="text-sm font-bold font-mono text-indigo-800 mt-0.5">
                    {ownerReport.expertGovernanceSummary.modelDistribution.qwen3Percent}% /{" "}
                    {ownerReport.expertGovernanceSummary.modelDistribution.gemma4Percent}%
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50/70 border border-rose-100 p-2.5">
                  <p className="text-[10px] text-rose-700">Loại câu (I-CVI)</p>
                  <p className="text-base font-bold font-mono text-rose-700">
                    {ownerReport.expertGovernanceSummary.questionAuditStats.totalRejected}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/80 border border-amber-100 p-2.5">
                  <p className="text-[10px] text-amber-800">Tỷ lệ phản biện</p>
                  <p className="text-base font-bold font-mono text-amber-700">
                    {ownerReport.expertGovernanceSummary.consensusVsDissent.dissentRate}%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-2.5">
                  <p className="text-[10px] text-slate-600">Chờ độc lập</p>
                  <p className="text-base font-bold font-mono text-slate-800">
                    {ownerReport.expertGovernanceSummary.pendingIndependentReviewCount}
                  </p>
                </div>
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
                <div>
                  <p className="text-2xl font-bold font-mono text-teal-700">
                    {ownerReport.kpiOverview.participationRate}%
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {ownerReport.kpiOverview.completedCount} xong • {ownerReport.kpiOverview.inProgressCount} đang làm /{" "}
                    {ownerReport.kpiOverview.totalTargetStaff}
                  </p>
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
                        <p className="font-bold text-slate-900 leading-snug break-words">{s.staffName}</p>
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
                        {s.needsDirectObservation && (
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
                        {s.shortRecommendation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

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
