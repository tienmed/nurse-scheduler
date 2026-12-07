"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CalendarRange,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Radar,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { CompetencyRadarChart } from "@/components/competency/radar-chart";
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
 * [QWEN3] Bảng 2 — Thành quả Tập thể Điều dưỡng (Đánh giá Tổng quát)
 * - Ẩn tuyệt đối tên, mã nhân sự, email và mọi con số điểm/bậc Benner cá nhân.
 * - Hiển thị rõ kết quả chung đạt được trong tuần, Biểu đồ Radar Tập thể 6 trục (chế độ nhân văn),
 *   gợi ý thực hành theo 6 miền năng lực và diễn tiến tập thể qua các tuần.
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
          className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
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
        <h3 className="text-base font-bold text-slate-900">
          Báo cáo Thành quả Tập thể sẽ cập nhật lúc 11:30 Thứ Hai
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          Sau mỗi kỳ khảo sát cuối tuần, Tổ thẩm định 6 chuyên gia sẽ tổng hợp bản nhìn lại chung (ẩn danh 100%, không chấm điểm cá nhân) kèm biểu đồ Radar tập thể để cả đội ngũ cùng thấy những giá trị thiết thực dự án mang lại.
        </p>
      </div>
    );
  }

  const metrics = report.collectiveMetrics;
  const growingDomains = report.domainTrendSummary.filter((d) => d.trendStatus === "growing");
  const focusDomains = report.domainTrendSummary.filter((d) => d.trendStatus === "focus");
  const hasRadarData = Boolean(
    report.teamRadar &&
      Object.values(report.teamRadar).some((v) => typeof v === "number" && v > 0),
  );
  const journeyPoints = report.weeklyJourney && report.weeklyJourney.length > 0
    ? report.weeklyJourney
    : [
        {
          weekKey: report.weekKey,
          weekLabel: report.weekLabel,
          projectWeekNumber: report.projectWeekNumber,
          participationRate: report.participationHeadline.participationRate,
          participatedCount: report.participationHeadline.participatedCount,
          totalTargetStaff: report.participationHeadline.totalTargetStaff,
          phaseFocusSnippet:
            report.phaseContext?.phaseFocus || "Khởi tạo mốc nền tảng đồng hành cùng tập thể điều dưỡng.",
          highlightNote: report.participationHeadline.trendText,
        },
      ];

  return (
    <div className="space-y-5">
      {/* 1. Header ấm áp + Mục tiêu giai đoạn hiện tại */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-700 p-5 sm:p-6 text-white shadow-lg shadow-teal-700/15 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              <HeartHandshake className="h-3.5 w-3.5" />
              Thành quả Tập thể Điều dưỡng • Tuần thứ {report.projectWeekNumber}
            </span>
            <h2 className="text-lg sm:text-xl font-bold leading-snug">{report.weekLabel}</h2>
            <p className="text-xs text-teal-100">
              Cập nhật: {report.generatedAtVn} • Ẩn danh 100% — không nêu tên hay chấm điểm cá nhân
            </p>
          </div>

          {mode === "public" && availableWeeks.length > 1 && (
            <select
              value={selectedWeekKey}
              onChange={(e) => void loadTeamReport(e.target.value)}
              aria-label="Chọn tuần báo cáo tập thể"
              className="rounded-xl bg-white/15 border border-white/25 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-white/40"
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

        {/* Mục tiêu & Trọng tâm giai đoạn hiện tại của dự án */}
        {report.phaseContext && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-2xl bg-white/12 border border-white/15 px-3.5 py-2.5 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-100 flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                Trọng tâm giai đoạn hiện tại
              </p>
              <p className="text-xs leading-relaxed text-white/95">
                {report.phaseContext.phaseFocus}
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 border border-white/15 px-3.5 py-2.5 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-100 flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 shrink-0" />
                Mục tiêu chung của dự án
              </p>
              <p className="text-xs leading-relaxed text-white/95">
                {report.phaseContext.endGoal}
              </p>
            </div>
          </div>
        )}

        {/* Huy hiệu Tổ thẩm định 6 chuyên gia */}
        {report.expertReviewBadge && (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 border border-white/20 px-3.5 py-2 text-xs font-medium text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-200 shrink-0" />
            <span>{report.expertReviewBadge.summaryNote}</span>
          </div>
        )}
      </div>

      {/* 2. Bảng chỉ số Kết quả Tuần của Tập thể (Ẩn danh 100%) */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-card rounded-2xl p-4 border border-teal-200/70 space-y-1">
            <div className="flex items-center justify-between text-teal-700">
              <span className="text-[11px] font-bold uppercase tracking-wide">Hưởng ứng chung</span>
              <Users className="h-4 w-4 shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono text-teal-700">
              {report.participationHeadline.participationRate}%
            </p>
            <p className="text-[11px] text-slate-500">
              {report.participationHeadline.participatedCount}/{report.participationHeadline.totalTargetStaff} lượt đồng hành
            </p>
          </div>

          <div className="glass-card rounded-2xl p-4 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-[11px] font-bold uppercase tracking-wide">Mức độ hoàn thiện</span>
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono text-slate-900">
              {metrics ? metrics.completedCount : report.participationHeadline.participatedCount}
            </p>
            <p className="text-[11px] text-slate-500">
              {metrics && metrics.inProgressCount > 0
                ? `Hoàn tất • +${metrics.inProgressCount} đang chia sẻ`
                : "Lượt hoàn tất khảo sát"}
            </p>
          </div>

          <div className="glass-card rounded-2xl p-4 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between text-teal-700">
              <span className="text-[11px] font-bold uppercase tracking-wide">Tình huống chia sẻ</span>
              <Activity className="h-4 w-4 shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono text-slate-900">
              {metrics ? metrics.totalAnsweredScenarios : "—"}
            </p>
            <p className="text-[11px] text-slate-500">Tình huống thực tế đã xử lý</p>
          </div>

          <div className="glass-card rounded-2xl p-4 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between text-teal-700">
              <span className="text-[11px] font-bold uppercase tracking-wide">Độ phủ năng lực</span>
              <Layers className="h-4 w-4 shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono text-slate-900">
              {metrics ? `${metrics.coveredDomainsCount}/${metrics.totalDomains}` : "6/6"}
            </p>
            <p className="text-[11px] text-slate-500">Miền năng lực có dữ liệu chung</p>
          </div>
        </div>

        <div className="glass-card rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-slate-700">
          <Sparkles className="h-4 w-4 text-teal-600 shrink-0" />
          <span>{report.participationHeadline.trendText}</span>
        </div>
      </div>

      {/* 3. Biểu đồ Radar Tập thể 6 Trục (Ẩn số điểm Benner, giữ tinh thần nhân văn) */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 border border-teal-200/75 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <Radar className="h-4 w-4 text-teal-600" />
              Bức tranh Radar 6 Miền Năng lực Tập thể
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng hợp ẩn danh toàn đội ngũ — thể hiện hình dáng mở rộng theo thời gian, không hiển thị điểm số hay xếp hạng
            </p>
          </div>
          <span className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-[11px] font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Không chấm điểm Benner
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 flex flex-col items-center justify-center rounded-2xl bg-white/75 border border-slate-200/70 p-3 sm:p-4">
            {hasRadarData && report.teamRadar ? (
              <CompetencyRadarChart
                current={report.teamRadar}
                previous={report.prevTeamRadar ?? null}
                missingDomains={report.missingDomains ?? []}
                mode="nurse"
                size={310}
              />
            ) : (
              <div className="py-10 px-4 text-center space-y-2 max-w-sm">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                  <Radar className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Biểu đồ Radar Tập thể đang chờ dữ liệu chung
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Ngay khi có lượt chia sẻ tình huống từ tập thể trong tuần, hình dáng 6 trục năng lực chung sẽ tự động hiện lên tại đây.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            {/* Tóm tắt điểm nổi bật từ Radar */}
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-4 space-y-2">
              <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                Miền nổi bật của tập thể tuần này
              </p>
              {growingDomains.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {growingDomains.map((d) => (
                    <span
                      key={d.domainCode}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                    >
                      <span className="font-mono text-[10px] text-emerald-600">{d.domainCode}</span>
                      {d.domainLabel}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-emerald-900/80 leading-relaxed">
                  Tập thể đang duy trì nền tảng khá cân bằng trên các miền năng lực đã khảo sát.
                </p>
              )}
            </div>

            {/* Miền ưu tiên cùng củng cố */}
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-4 space-y-2">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 text-amber-600" />
                Miền dự án sẽ ưu tiên đồng hành thêm
              </p>
              {focusDomains.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {focusDomains.map((d) => (
                    <span
                      key={d.domainCode}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-900"
                    >
                      <span className="font-mono text-[10px] text-amber-600">{d.domainCode}</span>
                      {d.domainLabel}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-900/85 leading-relaxed">
                  Không có miền nào bị hụt đáng kể — dự án tiếp tục bổ sung tình huống thực chiến nhẹ nhàng để cả đội ngũ ngày càng vững tay hơn.
                </p>
              )}
            </div>

            {/* Hướng dẫn đọc Radar ngắn gọn */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed space-y-1">
              <p className="font-semibold text-slate-800">Cách đọc nhanh Biểu đồ Radar:</p>
              <p>
                Mảng màu <strong className="text-teal-700">xanh ngọc</strong> thể hiện bức tranh chung tuần này; đường{" "}
                <strong className="text-slate-700">nét đứt xám</strong> (từ Tuần 2) là mốc tuần trước để cả tập thể cùng thấy độ mở rộng đều ra 6 hướng qua từng tuần.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Phân tích chi tiết 6 miền năng lực gắn với Radar & Gợi ý thực hành */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Chi tiết 6 miền năng lực chung & Gợi ý thực hành tại phòng khám
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Gắn trực tiếp với 6 trục trên Biểu đồ Radar — giúp tập thể dễ áp dụng ngay trong công việc hằng ngày
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {report.domainTrendSummary.map((d) => (
            <div
              key={d.domainCode}
              className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0 rounded-lg bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-bold font-mono text-teal-800">
                      {d.domainCode}
                    </span>
                    <span className="text-xs font-bold text-slate-900 leading-snug">
                      {d.domainLabel}
                    </span>
                  </div>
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

              {d.practicalTip && (
                <div className="rounded-xl bg-teal-50/60 border border-teal-100/90 px-3 py-2 flex items-start gap-2">
                  <Lightbulb className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-teal-950/90 leading-relaxed">
                    <span className="font-semibold">Gợi ý áp dụng:</span> {d.practicalTip}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 5. Diễn tiến Tập thể theo các tuần (Tuần 1 -> Tuần N) */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-teal-600" />
            Hành trình đồng hành của Tập thể qua các tuần
          </h3>
          <span className="text-[11px] font-medium text-slate-500">
            {journeyPoints.length === 1
              ? "Đang ở mốc khởi đầu Tuần 1"
              : `Tổng cộng ${journeyPoints.length} tuần đồng hành`}
          </span>
        </div>

        <div className="space-y-2.5">
          {journeyPoints.map((pt) => {
            const isCurrent = pt.weekKey === report.weekKey;
            return (
              <div
                key={pt.weekKey}
                className={`rounded-2xl border p-3.5 sm:p-4 space-y-2 ${
                  isCurrent
                    ? "border-teal-300 bg-teal-50/50"
                    : "border-slate-200/80 bg-white/80"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-lg bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white font-mono">
                      Tuần {pt.projectWeekNumber}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-900">
                      {pt.weekLabel}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        Đang xem
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono font-bold text-teal-700">
                    {pt.participationRate}%{" "}
                    <span className="font-sans font-normal text-slate-500">
                      ({pt.participatedCount}/{pt.totalTargetStaff} lượt)
                    </span>
                  </div>
                </div>

                {/* Thanh tiến độ hưởng ứng */}
                <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${Math.max(4, Math.min(100, pt.participationRate))}%` }}
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-600">
                  <span>{pt.highlightNote}</span>
                  {pt.phaseFocusSnippet && (
                    <span className="text-[11px] text-slate-500 sm:text-right">
                      Trọng tâm: {pt.phaseFocusSnippet}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {journeyPoints.length === 1 && (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
            Đây là <strong>mốc khởi đầu nền tảng</strong> của tập thể. Từ Tuần thứ 2 trở đi, mỗi kỳ khảo sát sẽ nối tiếp vào dòng thời gian này kèm lớp so sánh trên Biểu đồ Radar để cả đội ngũ cùng thấy rõ sự vững vàng lên từng tuần.
          </p>
        )}
      </div>

      {/* 6. Giá trị dự án mang lại cho tập thể */}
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

      {/* 7. Điểm sáng & Hỗ trợ tuần tới */}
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

      {/* 8. Ghi nhận hộp thư góp ý ẩn danh */}
      <div className="rounded-2xl border border-teal-100 bg-teal-50/70 px-4 py-3 text-xs text-teal-900 leading-relaxed">
        <strong>Lắng nghe góp ý ẩn danh:</strong> {report.anonymousListeningNote}
      </div>
    </div>
  );
}
