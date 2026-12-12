"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Cpu,
  EyeOff,
  FileCheck2,
  Filter,
  Loader2,
  Printer,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  ExpertPanelActivityLogEntry,
  ExpertPanelStage,
  PeriodicExpertGovernanceReport,
} from "@/lib/types";

interface ExpertGovernanceApiResponse {
  ok: boolean;
  error?: string;
  report?: PeriodicExpertGovernanceReport;
}

const STAGE_LABELS: Record<ExpertPanelStage, string> = {
  question_audit: "Duyệt câu hỏi",
  individual_eval: "Đánh giá cá nhân",
  orientation_consult: "Tham vấn định hướng",
  weekly_report_review: "Thẩm định báo cáo tuần",
};

const STAGE_ORDER: ExpertPanelStage[] = [
  "question_audit",
  "individual_eval",
  "orientation_consult",
  "weekly_report_review",
];

function getStatusBadgeMeta(status: ExpertPanelActivityLogEntry["status"]): {
  label: string;
  className: string;
} {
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
        label: "Thông qua kèm phản biện",
        className: "bg-amber-100 text-amber-900 border border-amber-300",
      };
    case "needs_revision":
      return {
        label: "Cần rà soát lại",
        className: "bg-rose-100 text-rose-800 border border-rose-200",
      };
    case "pending_independent_review":
      return {
        label: "Chưa đủ thẩm định độc lập",
        className: "bg-slate-200 text-slate-800 border border-slate-300",
      };
    case "completed":
    default:
      return {
        label: "Hoàn tất",
        className: "bg-teal-100 text-teal-800 border border-teal-200",
      };
  }
}

function getSeverityMeta(severity: "none" | "low" | "medium" | "high"): {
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

function formatWeekKeyDisplay(weekKey: string | null | undefined): string {
  if (!weekKey) return "—";
  const parts = weekKey.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return weekKey;
}

/**
 * [QWEN3] Báo cáo Hoạt động Định kỳ & Hồ sơ Minh chứng Nghiệm thu
 * Hội đồng 6 Chuyên gia Độc lập Ngoại viện (AI Tầng 1 Local 0đ — Qwen3 + Gemma 4).
 * Hỗ trợ lọc theo tuần / đợt (Phase) / toàn kỳ, lọc theo 4 khâu và in ấn chuẩn hành chính A4.
 */
export function ExpertGovernanceReportPanel({
  initialWeekKey,
}: {
  initialWeekKey?: string;
} = {}) {
  const [scope, setScope] = useState<"week" | "phase" | "all">("all");
  const [fromWeek, setFromWeek] = useState<string>(initialWeekKey || "");
  const [toWeek, setToWeek] = useState<string>(initialWeekKey || "");
  const [stage, setStage] = useState<"" | ExpertPanelStage>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PeriodicExpertGovernanceReport | null>(null);

  const loadReport = useCallback(
    async (params?: {
      nextScope?: "week" | "phase" | "all";
      nextFrom?: string;
      nextTo?: string;
      nextStage?: "" | ExpertPanelStage;
    }) => {
      const effScope = params?.nextScope ?? scope;
      const effFrom = params?.nextFrom ?? fromWeek;
      const effTo = params?.nextTo ?? toWeek;
      const effStage = params?.nextStage ?? stage;

      try {
        setLoading(true);
        setError(null);

        const qs = new URLSearchParams();
        qs.set("scope", effScope);
        if (effScope === "week" && effFrom) {
          qs.set("fromWeek", effFrom);
          qs.set("toWeek", effFrom);
        } else if (effScope === "phase") {
          if (effFrom) qs.set("fromWeek", effFrom);
          if (effTo) qs.set("toWeek", effTo);
        }
        if (effStage) {
          qs.set("stage", effStage);
        }

        const res = await fetch(`/api/competency/expert-governance?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as ExpertGovernanceApiResponse;
        if (!res.ok || !json.ok || !json.report) {
          throw new Error(
            json.error || "Không thể tải hồ sơ minh chứng Hội đồng 6 Chuyên gia.",
          );
        }

        setReport(json.report);

        // Đồng bộ tuần gợi ý khi chuyển sang chế độ Theo tuần nếu chưa chọn
        if (
          effScope === "week" &&
          !effFrom &&
          json.report.availableWeeks.length > 0
        ) {
          const latest = json.report.availableWeeks[0];
          setFromWeek(latest);
          setToWeek(latest);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Lỗi kết nối máy chủ khi tải hồ sơ minh chứng.",
        );
      } finally {
        setLoading(false);
      }
    },
    [scope, fromWeek, toWeek, stage],
  );

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  function handleScopeChange(nextScope: "week" | "phase" | "all") {
    setScope(nextScope);
    if (nextScope === "week") {
      const target = fromWeek || report?.availableWeeks[0] || initialWeekKey || "";
      setFromWeek(target);
      setToWeek(target);
    } else if (nextScope === "phase" && report && report.availableWeeks.length > 0) {
      const oldest = report.availableWeeks[report.availableWeeks.length - 1];
      const newest = report.availableWeeks[0];
      if (!fromWeek) setFromWeek(oldest);
      if (!toWeek) setToWeek(newest);
    }
  }

  function handlePrintA4() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  function handleResetFilters() {
    setScope("all");
    setFromWeek("");
    setToWeek("");
    setStage("");
  }

  const availableWeeks = report?.availableWeeks ?? [];
  const summary = report?.summary;

  const scopeDescription =
    scope === "all"
      ? "Toàn kỳ nghiệm thu"
      : scope === "week"
        ? `Tuần ${formatWeekKeyDisplay(report?.fromWeekKey || fromWeek)}`
        : `Theo đợt (Phase): ${formatWeekKeyDisplay(report?.fromWeekKey || fromWeek)} → ${formatWeekKeyDisplay(report?.toWeekKey || toWeek)}`;

  return (
    <div className="expert-governance-print-area space-y-5">
      {/* Quy tắc CSS in ấn chuẩn hành chính khổ A4 */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 13mm 14mm 15mm 14mm;
          }
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          header,
          nav,
          footer {
            display: none !important;
          }
          .glass-card {
            background: #ffffff !important;
            backdrop-filter: none !important;
            box-shadow: none !important;
            border: 1px solid #cbd5e1 !important;
          }
          .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Khối Quốc hiệu & Tiêu đề hành chính — chỉ hiển thị khi in A4 */}
      <div className="hidden print:block border-b-2 border-slate-800 pb-4 mb-4">
        <div className="flex items-start justify-between gap-4 text-xs">
          <div className="text-center">
            <p className="font-bold uppercase tracking-wide text-slate-900">
              PHÒNG KHÁM ĐA KHOA — HỆ THỐNG NURSEFLOW
            </p>
            <p className="text-[11px] text-slate-600">
              Đề án Nâng cao Năng lực Điều dưỡng Ngoại trú
            </p>
          </div>
          <div className="text-center">
            <p className="font-bold uppercase text-slate-900">
              CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
            </p>
            <p className="font-semibold text-slate-800 underline underline-offset-4">
              Độc lập - Tự do - Hạnh phúc
            </p>
          </div>
        </div>
        <div className="mt-4 text-center space-y-1">
          <h1 className="text-lg font-bold uppercase tracking-wide text-slate-900">
            HỒ SƠ MINH CHỨNG HOẠT ĐỘNG HỘI ĐỒNG 6 CHUYÊN GIA ĐỘC LẬP NGOẠI VIỆN
          </h1>
          <p className="text-xs text-slate-700">
            Phạm vi trích xuất: <strong>{scopeDescription}</strong>
            {stage ? ` • Khâu: ${STAGE_LABELS[stage]}` : " • Tất cả 4 khâu kiểm toán"}
          </p>
          {report && (
            <p className="text-[11px] font-mono text-slate-600">
              Thời điểm trích xuất: {report.generatedAtVn} (GMT+7)
            </p>
          )}
        </div>
      </div>

      {/* Thanh điều khiển & bộ lọc — ẩn khi in A4 */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Scale className="h-5 w-5 text-teal-600" />
              Hồ sơ Minh chứng Hội đồng 6 Chuyên gia Độc lập Ngoại viện
            </h2>
            <p className="text-xs text-slate-500">
              Báo cáo hoạt động định kỳ &amp; bằng chứng kiểm toán độc lập (Blinding 100%, Đa mô hình AI Tầng 1 Local 0đ, Phản biện Red-Team) phục vụ Hội đồng triển khai &amp; nghiệm thu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadReport()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
              )}
              Làm mới
            </button>
            <button
              type="button"
              disabled={loading || !report}
              onClick={handlePrintA4}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              <Printer className="h-3.5 w-3.5" />
              In / Xuất Hồ sơ Minh chứng A4
            </button>
          </div>
        </div>

        {/* Bộ lọc phạm vi, khoảng tuần và 4 khâu */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <Filter className="h-3.5 w-3.5 text-teal-600" />
              Phạm vi:
            </span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  { key: "week", label: "Theo tuần" },
                  { key: "phase", label: "Theo đợt (Phase)" },
                  { key: "all", label: "Toàn kỳ nghiệm thu" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleScopeChange(item.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    scope === item.key
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scope === "week" && (
              <select
                value={fromWeek}
                onChange={(e) => {
                  setFromWeek(e.target.value);
                  setToWeek(e.target.value);
                }}
                aria-label="Chọn tuần kiểm toán"
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {availableWeeks.length === 0 && (
                  <option value={fromWeek || ""}>
                    {fromWeek ? `Tuần ${formatWeekKeyDisplay(fromWeek)}` : "Chưa có tuần dữ liệu"}
                  </option>
                )}
                {availableWeeks.map((wk) => (
                  <option key={wk} value={wk}>
                    Tuần {formatWeekKeyDisplay(wk)} ({wk})
                  </option>
                ))}
              </select>
            )}

            {scope === "phase" && (
              <>
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Từ tuần:</span>
                  <select
                    value={fromWeek}
                    onChange={(e) => setFromWeek(e.target.value)}
                    aria-label="Từ tuần"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value="">Từ đầu kỳ</option>
                    {[...availableWeeks].reverse().map((wk) => (
                      <option key={wk} value={wk}>
                        {formatWeekKeyDisplay(wk)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Đến tuần:</span>
                  <select
                    value={toWeek}
                    onChange={(e) => setToWeek(e.target.value)}
                    aria-label="Đến tuần"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value="">Đến hiện tại</option>
                    {availableWeeks.map((wk) => (
                      <option key={wk} value={wk}>
                        {formatWeekKeyDisplay(wk)}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as "" | ExpertPanelStage)}
              aria-label="Lọc theo khâu kiểm toán"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Tất cả 4 khâu kiểm toán</option>
              <option value="question_audit">Khâu 1: Duyệt câu hỏi</option>
              <option value="individual_eval">Khâu 2: Đánh giá cá nhân</option>
              <option value="orientation_consult">Khâu 3: Tham vấn định hướng</option>
              <option value="weekly_report_review">Khâu 4: Thẩm định báo cáo tuần</option>
            </select>
          </div>
        </div>
      </div>

      {/* Trạng thái 1: LOADING */}
      {loading && (
        <div className="space-y-4">
          <div className="glass-card rounded-3xl p-6 flex items-center justify-center gap-3 text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
            <span className="text-sm font-medium">
              Đang tổng hợp Hồ sơ Minh chứng Hội đồng 6 Chuyên gia Độc lập...
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="glass-card rounded-2xl p-4 h-28 bg-white/60" />
            ))}
          </div>
        </div>
      )}

      {/* Trạng thái 2: ERROR */}
      {!loading && error && (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-rose-900 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold">Không tải được Hồ sơ Minh chứng Hội đồng</p>
              <p className="text-xs text-rose-700">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadReport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      {/* Trạng thái 3: EMPTY */}
      {!loading && !error && report && summary && summary.totalSessions === 0 && (
        <div className="glass-card rounded-3xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <FileCheck2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h3 className="text-base font-bold text-slate-900">
              Chưa có phiên kiểm toán độc lập nào trong khoảng đang chọn
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Nhật ký hoạt động Hội đồng 6 Chuyên gia Độc lập Ngoại viện được hệ thống tự động ghi nhận mỗi khi phát sinh 1 trong 4 khâu kiểm toán sau:
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-w-3xl mx-auto text-left">
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3">
              <p className="text-xs font-bold text-teal-800">1. Duyệt câu hỏi</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Khi sinh & dọn CVI 100% bộ câu hỏi tuần (Thứ 6 lúc 16:45 Local theo Gói Pareto + CVI Cache, hoặc sinh thủ công).
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3">
              <p className="text-xs font-bold text-teal-800">2. Đánh giá cá nhân</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Khi điều dưỡng hoàn tất khảo sát năng lực tuần.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3">
              <p className="text-xs font-bold text-teal-800">3. Tham vấn định hướng</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Khi hội đồng tham vấn lộ trình phát triển cá nhân.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3">
              <p className="text-xs font-bold text-teal-800">4. Thẩm định báo cáo tuần</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tự động 00:15 mỗi Thứ Hai (100% Local) hoặc khi Chủ dự án tổng hợp lại.
              </p>
            </div>
          </div>

          {(scope !== "all" || stage !== "") && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Xem Toàn kỳ nghiệm thu (Tất cả 4 khâu)
            </button>
          )}
        </div>
      )}

      {/* Trạng thái 4: SUCCESS */}
      {!loading && !error && report && summary && summary.totalSessions > 0 && (
        <div className="space-y-5">
          {/* Thanh thông tin trích xuất trên màn hình */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 print:hidden">
            <span>
              Phạm vi: <strong className="text-slate-800">{scopeDescription}</strong>
              {stage ? ` • Khâu: ${STAGE_LABELS[stage]}` : " • Tất cả 4 khâu"}
            </span>
            <span className="font-mono">
              Trích xuất lúc: {report.generatedAtVn} (GMT+7)
            </span>
          </div>

          {/* KHỐI 1: THẺ CHỨNG NHẬN ĐỘC LẬP & BLINDING */}
          <div className="glass-card rounded-3xl p-5 border border-teal-200/80 space-y-4 print-avoid-break">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    1. Chứng nhận Độc lập, Blinding &amp; Không Chấm Đạt Ảo
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ẩn danh tính điều dưỡng &amp; ẩn mục tiêu chủ quan của Chủ dự án trong toàn bộ quy trình thẩm định.
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold self-start sm:self-auto ${
                  summary.blindingCertified
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : "bg-amber-100 text-amber-900 border border-amber-300"
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                {summary.blindingCertified
                  ? "Blinding Verified 100%"
                  : `Blinding ${summary.blindingComplianceRate}%`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-teal-200/70 bg-teal-50/50 p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-teal-800">
                  Tỷ lệ tuân thủ Blinding
                </span>
                <div className="mt-2">
                  <p className="text-2xl font-bold font-mono text-teal-700">
                    {summary.blindingComplianceRate}%
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Ẩn danh tính &amp; mục tiêu dự án
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">
                  Tỷ lệ phản hồi thực tế Hội đồng
                </span>
                <div className="mt-2">
                  <p className="text-2xl font-bold font-mono text-slate-900">
                    {summary.actualResponseRate}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Trên tổng {summary.totalSessions} phiên kiểm toán
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">
                  Phiên Chưa đủ thẩm định (Pending)
                </span>
                <div className="mt-2">
                  <p className="text-2xl font-bold font-mono text-slate-800">
                    {summary.pendingIndependentReviewCount}
                    <span className="text-xs font-normal text-slate-500 ml-1.5">
                      ({summary.pendingIndependentReviewRate}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Không tự chấm đạt ảo khi thiếu dữ liệu
                  </p>
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/90 p-4 flex flex-col justify-between">
                <span className="text-[11px] font-semibold text-slate-500">
                  Phân bổ theo 4 khâu
                </span>
                <div className="mt-2 space-y-1 text-[11px]">
                  {STAGE_ORDER.map((st) => (
                    <div key={st} className="flex min-w-0 items-center justify-between gap-2 text-slate-700">
                      <span className="min-w-0 truncate">{STAGE_LABELS[st]}</span>
                      <span className="shrink-0 font-mono font-bold text-teal-700">
                        {summary.byStage[st] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* KHỐI 2: PHÂN BỔ ĐA MÔ HÌNH AI TẦNG 1 LOCAL (0đ) & DANH MỤC 6 CHUYÊN GIA */}
          <div className="glass-card rounded-3xl p-5 space-y-4 print-avoid-break">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-teal-600" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    2. Phân bổ Đa mô hình AI Tầng 1 Local (0đ) &amp; Cơ cấu Hội đồng 6 Chuyên gia
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kết hợp 2 mô hình nội viện độc lập (Qwen3 &amp; Gemma 4) nhằm giảm thiên kiến đơn mô hình, 100% bảo mật dữ liệu y tế, 0đ chi phí Cloud.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800 self-start sm:self-auto">
                AI Tầng 1 Local • 0đ
              </span>
            </div>

            {/* Thanh so sánh trực quan Qwen3 vs Gemma 4 */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-teal-600" />
                  <span className="font-bold text-slate-800">Qwen3 (Nội viện):</span>
                  <span className="font-mono font-bold text-teal-700">
                    {summary.modelDistribution.qwen3} lượt ({summary.modelDistribution.qwen3Percent}%)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  <span className="font-bold text-slate-800">Gemma 4 (Nội viện):</span>
                  <span className="font-mono font-bold text-indigo-700">
                    {summary.modelDistribution.gemma4} lượt ({summary.modelDistribution.gemma4Percent}%)
                  </span>
                </div>
                {(summary.modelDistribution.shopaikey || 0) > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    <span className="font-bold text-slate-800">ShopAIKey (Đa họ):</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {summary.modelDistribution.shopaikey} lượt ({summary.modelDistribution.shopaikeyPercent || 0}%)
                    </span>
                  </div>
                )}
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 flex">
                <div
                  className="bg-teal-600 h-full transition-all"
                  style={{ width: `${summary.modelDistribution.qwen3Percent}%` }}
                  title={`Qwen3: ${summary.modelDistribution.qwen3Percent}%`}
                />
                <div
                  className="bg-indigo-500 h-full transition-all"
                  style={{ width: `${summary.modelDistribution.gemma4Percent}%` }}
                  title={`Gemma 4: ${summary.modelDistribution.gemma4Percent}%`}
                />
                {(summary.modelDistribution.shopaikeyPercent || 0) > 0 && (
                  <div
                    className="bg-emerald-500 h-full transition-all"
                    style={{ width: `${summary.modelDistribution.shopaikeyPercent}%` }}
                    title={`ShopAIKey: ${summary.modelDistribution.shopaikeyPercent}%`}
                  />
                )}
              </div>
              {summary.modelDistribution.byModel &&
                Object.keys(summary.modelDistribution.byModel).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(summary.modelDistribution.byModel)
                      .sort((a, b) => b[1] - a[1])
                      .map(([mName, mCount]) => (
                        <span
                          key={mName}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700"
                        >
                          {mName}: {mCount}
                        </span>
                      ))}
                  </div>
                )}
            </div>

            {/* Danh mục 6 Chuyên gia Độc lập Ngoại viện */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {report.panelRoster.map((ex) => {
                const isRedTeam = ex.phase === 2;
                return (
                  <div
                    key={ex.expertId}
                    className={`rounded-2xl border p-3.5 space-y-1.5 ${
                      isRedTeam
                        ? "border-amber-300 bg-amber-50/60"
                        : "border-slate-200/80 bg-white/90"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {ex.expertName}
                        </p>
                        <p className="text-[11px] text-slate-600">{ex.role}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isRedTeam
                            ? "bg-amber-200/80 text-amber-950"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {isRedTeam ? "Pha 2 • Red-Team" : "Pha 1 • Chuyên môn"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono font-semibold ${
                          ex.shopaikeyModel && ex.shopaikeyModel !== "local_qwen3"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : ex.preferredModel === "qwen3"
                              ? "bg-teal-50 text-teal-800 border border-teal-200"
                              : "bg-indigo-50 text-indigo-800 border border-indigo-200"
                        }`}
                      >
                        {ex.shopaikeyModel && ex.shopaikeyModel !== "local_qwen3"
                          ? ex.shopaikeyModel
                          : ex.preferredModel === "qwen3"
                            ? "Qwen3 (Local)"
                            : "Gemma 4 (Local)"}
                      </span>
                      {ex.isCore && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          Chuyên gia Lõi
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-600">
                        T = {ex.temperature.toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* KHỐI 3: MINH CHỨNG SÀNG LỌC THẬT (ANTI-RUBBER-STAMPING) */}
          <div className="glass-card rounded-3xl p-5 space-y-4 print-avoid-break">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-teal-600" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  3. Minh chứng Sàng lọc Thật &amp; Chống Gật Đầu Hình Thức (Anti-Rubber-Stamping)
                </h3>
                <p className="text-xs text-slate-500">
                  Số liệu thực tế về tỷ lệ loại câu hỏi theo I-CVI, gắn cờ thiên kiến của Chuyên gia #6 và tỷ lệ bất đồng giữa các chuyên gia.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Sàng lọc câu hỏi */}
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Sàng lọc Ngân hàng Câu hỏi Tình huống
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-[11px] text-slate-500">Đưa vào duyệt</p>
                    <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                      {summary.questionAuditStats.totalEvaluated}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 p-3 text-center">
                    <p className="text-[11px] text-emerald-700">Đạt chuẩn I-CVI</p>
                    <p className="text-xl font-bold font-mono text-emerald-700 mt-1">
                      {summary.questionAuditStats.totalApproved}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 p-3 text-center">
                    <p className="text-[11px] text-rose-700">Bị loại (I-CVI)</p>
                    <p className="text-xl font-bold font-mono text-rose-700 mt-1">
                      {summary.questionAuditStats.totalRejected}
                    </p>
                    <p className="text-[10px] font-mono text-rose-600">
                      ({summary.questionAuditStats.rejectionRate}%)
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 p-3 text-center">
                    <p className="text-[11px] text-amber-800">Gắn cờ Red-Team</p>
                    <p className="text-xl font-bold font-mono text-amber-700 mt-1">
                      {summary.questionAuditStats.totalRedTeamFlagged}
                    </p>
                  </div>
                </div>
              </div>

              {/* Đồng thuận vs Bất đồng */}
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Đồng thuận vs Phản biện Độc lập (Tất cả phiên)
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-teal-50/70 p-3 text-center">
                    <p className="text-[11px] text-teal-800">Đồng thuận sạch</p>
                    <p className="text-xl font-bold font-mono text-teal-700 mt-1">
                      {summary.consensusVsDissent.cleanConsensusSessions}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 p-3 text-center">
                    <p className="text-[11px] text-amber-800">Có phản biện / cờ</p>
                    <p className="text-xl font-bold font-mono text-amber-700 mt-1">
                      {summary.consensusVsDissent.dissentOrFlaggedSessions}
                    </p>
                    <p className="text-[10px] font-mono text-amber-700">
                      ({summary.consensusVsDissent.dissentRate}%)
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 p-3 text-center">
                    <p className="text-[11px] text-rose-700">Cảnh báo Groupthink</p>
                    <p className="text-xl font-bold font-mono text-rose-700 mt-1">
                      {summary.consensusVsDissent.groupthinkDetectedCount}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* KHỐI 4: NHẬT KÝ PHẢN BIỆN & BẤT ĐỒNG (RED-TEAM DISSENT LOG) */}
          <div className="glass-card rounded-3xl p-5 border border-amber-200/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    4. Nhật ký Phản biện &amp; Bất đồng (Chuyên gia #6 — Red-Team Dissent Log)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Lưu vết minh bạch toàn bộ cờ thiên kiến (cueing, xác nhận, tư duy nhóm) và luận điểm phản biện để trình bày trước Hội đồng.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 self-start sm:self-auto">
                {report.redTeamDissentLog.length} mục phản biện
              </span>
            </div>

            {report.redTeamDissentLog.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 px-4 py-4 text-xs text-slate-600">
                Chưa phát sinh cờ thiên kiến hoặc bất đồng nghiêm trọng từ Chuyên gia #6 trong phạm vi đang chọn.
              </div>
            ) : (
              <div className="space-y-3">
                {report.redTeamDissentLog.map((item) => {
                  const sev = getSeverityMeta(item.severity);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 space-y-2 print-avoid-break"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono font-bold text-slate-800">
                            {item.timestampVn}
                          </span>
                          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                            {STAGE_LABELS[item.stage]}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                            Tuần {formatWeekKeyDisplay(item.weekKey)}
                          </span>
                          <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 font-mono text-teal-800">
                            Hồ sơ: {item.subjectCode}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${sev.className}`}>
                            {sev.label}
                          </span>
                          {item.groupthinkDetected && (
                            <span className="rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                              Cảnh báo Groupthink
                            </span>
                          )}
                        </div>
                      </div>

                      {item.biasFlags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.biasFlags.map((flag, idx) => (
                            <span
                              key={`${item.id}-flag-${idx}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-100/90 border border-amber-300/80 px-2 py-0.5 text-[11px] font-semibold text-amber-950"
                            >
                              <AlertTriangle className="h-3 w-3 text-amber-700" />
                              {flag}
                            </span>
                          ))}
                        </div>
                      )}

                      {item.dissentExcerpt && (
                        <p className="text-xs text-slate-800 leading-relaxed bg-white/80 rounded-xl border border-amber-100 px-3 py-2">
                          {item.dissentExcerpt}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* KHỐI 5: BẢNG LỊCH SỬ PHIÊN HOẠT ĐỘNG CHI TIẾT */}
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-teal-600" />
                5. Bảng Lịch sử Phiên Hoạt động Chi tiết ({report.recentSessions.length} phiên gần nhất)
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                Chuẩn thời gian Việt Nam (dd/mm/yyyy, hh:mm:ss • GMT+7)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Thời gian (VN)</th>
                    <th className="py-2 px-2">Khâu kiểm toán</th>
                    <th className="py-2 px-2">Tuần</th>
                    <th className="py-2 px-2">Mã hồ sơ ẩn danh</th>
                    <th className="py-2 px-2 text-center">Phản hồi</th>
                    <th className="py-2 px-2 text-center">Mô hình</th>
                    <th className="py-2 px-2 text-center">I-CVI</th>
                    <th className="py-2 pl-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {report.recentSessions.map((sess) => {
                    const stMeta = getStatusBadgeMeta(sess.status);
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                          {sess.timestampVn}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-slate-800 whitespace-nowrap">
                          {STAGE_LABELS[sess.stage]}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formatWeekKeyDisplay(sess.weekKey)}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] text-teal-800">
                          {sess.subjectCode}
                          {sess.blindingVerified && (
                            <span className="ml-1.5 inline-block rounded bg-teal-50 px-1.5 py-0.5 text-[9px] font-semibold text-teal-700">
                              Blinded
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono text-slate-700 whitespace-nowrap">
                          <span className="font-bold">
                            {sess.respondedExperts}/{sess.totalExperts}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            P1:{sess.phase1Responded} • P2:{sess.phase2Responded}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {(sess.modelsUsed.shopaikey || 0) > 0
                            ? `SK:${sess.modelsUsed.shopaikey} / Q:${sess.modelsUsed.qwen3} / G:${sess.modelsUsed.gemma4}`
                            : `Q:${sess.modelsUsed.qwen3} / G:${sess.modelsUsed.gemma4}`}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {typeof sess.cviScore === "number" ? sess.cviScore.toFixed(2) : "—"}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${stMeta.className}`}
                          >
                            {stMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Khối Chữ ký xác nhận — chỉ hiển thị khi in A4 */}
          <div className="hidden print:grid grid-cols-2 gap-8 pt-6 mt-6 border-t border-slate-300 print-avoid-break text-center text-xs">
            <div className="space-y-14">
              <div>
                <p className="font-bold uppercase text-slate-900">
                  NGƯỜI LẬP HỒ SƠ / CHỦ DỰ ÁN
                </p>
                <p className="text-[11px] italic text-slate-600">(Ký, ghi rõ họ tên)</p>
              </div>
              <p className="text-[11px] font-mono text-slate-500">
                Trích xuất: {report.generatedAtVn}
              </p>
            </div>
            <div className="space-y-14">
              <div>
                <p className="font-bold uppercase text-slate-900">
                  ĐẠI DIỆN HỘI ĐỒNG NGHIỆM THU
                </p>
                <p className="text-[11px] italic text-slate-600">(Ký, ghi rõ họ tên &amp; đóng dấu)</p>
              </div>
              <p className="text-[11px] text-slate-500">
                Xác nhận đối chiếu hồ sơ điện tử NurseFlow
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
