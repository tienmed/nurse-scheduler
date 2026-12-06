"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  HeartHandshake,
  Loader2,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { WeeklyTeamEvaluationReport } from "@/lib/types";

interface TeamWeekOption {
  weekKey: string;
  weekLabel: string;
  projectWeekNumber: number;
  generatedAtVn: string;
}

interface TeamReportsApiResponse {
  ok: boolean;
  error?: string;
  selectedWeekKey: string;
  availableWeeks: TeamWeekOption[];
  teamReport: WeeklyTeamEvaluationReport | null;
}

interface WeeklyTeamReportViewProps {
  mode?: "public" | "manager-preview";
  accessToken?: string;
  previewReport?: WeeklyTeamEvaluationReport | null;
}

/**
 * [QWEN3] Bảng 2 — Đánh giá Tổng quát cho Tập thể Điều dưỡng
 * - Ẩn tuyệt đối tên, mã nhân sự, email và điểm/bậc cá nhân.
 * - Giúp cả tập thể thấy rõ dự án đang đồng hành và mang lại giá trị thiết thực gì.
 */
export function WeeklyTeamReportView({
  mode = "public",
  accessToken,
  previewReport,
}: WeeklyTeamReportViewProps) {
  const [loading, setLoading] = useState(mode === "public");
  const [error, setError] = useState<string | null>(null);
  const [availableWeeks, setAvailableWeeks] = useState<TeamWeekOption[]>([]);
  const [selectedWeekKey, setSelectedWeekKey] = useState("");
  const [report, setReport] = useState<WeeklyTeamEvaluationReport | null>(previewReport ?? null);

  const loadTeamReport = useCallback(
    async (weekKey?: string) => {
      if (mode === "manager-preview") return;
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({ scope: "team" });
        if (weekKey) params.set("weekKey", weekKey);
        if (accessToken) params.set("t", accessToken);
        const res = await fetch(`/api/competency/weekly-reports?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as TeamReportsApiResponse;
        if (!res.ok || !json.ok) {
          throw new Error(json.error || "Không tải được báo cáo tổng quát tập thể.");
        }
        setAvailableWeeks(json.availableWeeks || []);
        setSelectedWeekKey(json.selectedWeekKey);
        setReport(json.teamReport);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Lỗi tải báo cáo tập thể.");
      } finally {
        setLoading(false);
      }
    },
    [mode, accessToken],
  );

  useEffect(() => {
    if (mode === "manager-preview") {
      setReport(previewReport ?? null);
      setLoading(false);
      return;
    }
    void loadTeamReport();
  }, [mode, previewReport, loadTeamReport]);

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 flex items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        <span className="text-sm font-medium">Đang tải Thành quả Tập thể...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-rose-800 space-y-2">
        <p className="text-sm font-semibold">{error}</p>
        <button
          type="button"
          onClick={() => void loadTeamReport()}
          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
          <HeartHandshake className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Báo cáo Thành quả Tập thể sẽ cập nhật lúc 11:30 Thứ Hai</h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          Sau mỗi kỳ khảo sát cuối tuần, Tổ thẩm định 6 chuyên gia sẽ tổng hợp bản nhìn lại chung (ẩn danh 100%, không chấm điểm cá nhân) để cả tập thể cùng thấy những giá trị thiết thực dự án mang lại.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header ấm áp + Bộ chọn tuần (chế độ public) */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-700 p-5 sm:p-6 text-white shadow-lg shadow-teal-700/15 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              <HeartHandshake className="h-3.5 w-3.5" />
              Thành quả Tập thể Điều dưỡng • Tuần thứ {report.projectWeekNumber}
            </span>
            <h2 className="text-lg sm:text-xl font-bold leading-snug">{report.weekLabel}</h2>
            <p className="text-xs text-teal-100">
              Cập nhật: {report.generatedAtVn} • Ẩn danh 100% — không chấm điểm hay so sánh cá nhân
            </p>
          </div>

          {mode === "public" && availableWeeks.length > 1 && (
            <select
              value={selectedWeekKey}
              onChange={(e) => void loadTeamReport(e.target.value)}
              className="rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm"
            >
              {availableWeeks.map((w) => (
                <option key={w.weekKey} value={w.weekKey} className="text-slate-900">
                  Tuần {w.projectWeekNumber} • {w.weekLabel}
                </option>
              ))}
            </select>
          )}
        </div>

        <p className="text-sm leading-relaxed text-teal-50/95">{report.teamNarrative}</p>

        {/* Huy hiệu Tổ thẩm định 6 chuyên gia */}
        {report.expertReviewBadge && (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 border border-white/20 px-3.5 py-2 text-xs font-medium text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-200 shrink-0" />
            <span>{report.expertReviewBadge.summaryNote}</span>
          </div>
        )}
      </div>

      {/* Tỷ lệ đồng hành chung */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
            Tinh thần đồng hành của tập thể
          </p>
          <p className="text-sm text-slate-700 leading-relaxed">
            {report.participationHeadline.trendText}
          </p>
        </div>
        <div className="shrink-0 rounded-2xl bg-teal-50 border border-teal-100 px-4 py-2.5 text-center">
          <p className="text-2xl font-bold font-mono text-teal-700">
            {report.participationHeadline.participationRate}%
          </p>
          <p className="text-[11px] text-slate-500">Tỷ lệ hưởng ứng chung</p>
        </div>
      </div>

      {/* Giá trị dự án mang lại cho tập thể */}
      <div className="glass-card rounded-3xl p-5 space-y-3 border border-teal-200/70">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-600" />
          Dự án đang giúp tập thể chúng ta những gì?
        </h3>
        <div className="space-y-2.5">
          {report.projectValueHighlights.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-2xl bg-teal-50/60 border border-teal-100/80 p-3.5"
            >
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">{item}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Điểm sáng & Xu hướng 6 nhóm kỹ năng chung */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            Điểm sáng chung của tập thể
          </h3>
          <ul className="space-y-2.5">
            {report.collectiveStrengths.map((str, idx) => (
              <li
                key={idx}
                className="rounded-2xl bg-emerald-50/60 border border-emerald-100 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
              >
                {str}
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageSquareHeart className="h-4 w-4 text-teal-600" />
            Hỗ trợ tập thể trong tuần tới
          </h3>
          <ul className="space-y-2.5">
            {report.upcomingSupportFocus.map((item, idx) => (
              <li
                key={idx}
                className="rounded-2xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 6 nhóm kỹ năng chung (không chấm điểm cá nhân) */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Xu hướng 6 nhóm năng lực chung của phòng khám</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {report.domainTrendSummary.map((d) => (
            <div
              key={d.domainCode}
              className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">{d.domainLabel}</span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    d.trendStatus === "growing"
                      ? "bg-emerald-100 text-emerald-800"
                      : d.trendStatus === "focus"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {d.trendLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{d.collectiveHighlight}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Ghi nhận hộp thư góp ý ẩn danh */}
      <div className="rounded-2xl border border-teal-100 bg-teal-50/70 px-4 py-3 text-xs text-teal-900 leading-relaxed">
        <strong>Lắng nghe góp ý ẩn danh:</strong> {report.anonymousListeningNote}
      </div>
    </div>
  );
}
