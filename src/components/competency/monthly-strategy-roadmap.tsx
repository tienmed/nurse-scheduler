"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  CalendarRange,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Layers,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  getSurveyMonthKeyForWeek,
  type MonthlyStrategyGroupKey,
  type MonthlyStrategyRoadmap,
  type MonthlyStaffStrategyItem,
} from "@/lib/competency-monthly-roadmap";

interface MonthlyRoadmapApiResponse {
  ok: boolean;
  error?: string;
  selectedMonth?: string;
  availableMonths?: string[];
  roadmap?: MonthlyStrategyRoadmap;
}

const GROUP_META: Record<
  MonthlyStrategyGroupKey,
  {
    title: string;
    subtitle: string;
    badgeClass: string;
    borderClass: string;
    bgClass: string;
  }
> = {
  ebp_mentor_ready: {
    title: "Nòng cốt & EBP Mentor tiềm năng",
    subtitle: "Năng lực vững–thành thạo (Benner ≥ 3.5), ổn định — sẵn sàng kèm người mới & hướng dẫn luân chuyển",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
    borderClass: "border-teal-200/80",
    bgClass: "bg-teal-50/40",
  },
  cross_expansion_ready: {
    title: "Sẵn sàng mở rộng phạm vi / Đào tạo chéo",
    subtitle: "Vững vị trí chính (Benner ≥ 3.0), thích ứng tốt — đề xuất đào tạo chéo Tầng 1–2 đúng ranh giới",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    borderClass: "border-sky-200/80",
    bgClass: "bg-sky-50/40",
  },
  foundation_support: {
    title: "Cần bồi đắp nền tảng & Đồng hành 1-1",
    subtitle: "Còn miền dưới 3.0 hoặc mới tham gia ít đợt — ưu tiên Tầng 1–2 vị trí chính, kèm cặp 1-1 & Tập san",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    borderClass: "border-amber-200/80",
    bgClass: "bg-amber-50/40",
  },
};

function formatMonthOption(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  return `Tháng ${m[2]}/${m[1]}`;
}

function formatTrend(delta: number | null): string {
  if (delta === null) return "—";
  if (delta > 0) return `+${delta.toFixed(2)}`;
  return delta.toFixed(2);
}

function StaffStrategyCard({ item }: { item: MonthlyStaffStrategyItem }) {
  const tierChanged = item.recommendedNextTier !== item.currentTier;
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3.5 shadow-xs space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{item.staffName}</p>
          <p className="text-xs text-slate-600">{item.primaryPositionName}</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-mono">
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">
            {item.cyclesParticipated}/4 đợt
          </span>
          <span className="rounded-lg bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
            {item.avgBenner !== null ? `${item.avgBenner.toFixed(2)}/5` : "Chưa có điểm"}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800">
          Tầng {item.currentTier}
          {tierChanged && (
            <>
              <ArrowRight className="h-3 w-3" />
              <strong>Tầng {item.recommendedNextTier}</strong>
            </>
          )}
          {!tierChanged && " (Duy trì)"}
        </span>

        {item.bennerTrend !== null && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono font-medium ${
              item.bennerTrend >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {item.bennerTrend >= 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {formatTrend(item.bennerTrend)}
          </span>
        )}

        {item.suggestedExpansionPositions.length > 0 && (
          <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-sky-800">
            Mở rộng: {item.suggestedExpansionPositions.slice(0, 2).join(", ")}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed text-slate-600">{item.actionNote}</p>
    </div>
  );
}

export function MonthlyStrategyRoadmapPanel({
  initialWeekKey,
}: {
  initialWeekKey?: string;
}) {
  const defaultMonth = initialWeekKey
    ? getSurveyMonthKeyForWeek(initialWeekKey) || ""
    : "";

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [roadmap, setRoadmap] = useState<MonthlyStrategyRoadmap | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeGroupFilter, setActiveGroupFilter] = useState<
    "all" | MonthlyStrategyGroupKey
  >("all");

  const loadRoadmap = useCallback(async (monthKey?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = monthKey ? `?month=${encodeURIComponent(monthKey)}` : "";
      const res = await fetch(`/api/competency/monthly-roadmap${qs}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as MonthlyRoadmapApiResponse;
      if (!res.ok || !json.ok || !json.roadmap) {
        throw new Error(json.error || "Không thể tải Lộ trình Chiến lược Tháng.");
      }
      setRoadmap(json.roadmap);
      setAvailableMonths(json.availableMonths || []);
      if (json.selectedMonth) setSelectedMonth(json.selectedMonth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải Lộ trình Tháng.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoadmap(defaultMonth || undefined);
  }, [defaultMonth, loadRoadmap]);

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth);
    void loadRoadmap(newMonth);
  };

  if (loading && !roadmap) {
    return (
      <div className="glass-card rounded-3xl p-6 text-center text-sm text-slate-600">
        Đang tổng hợp lộ trình chiến lược 4 đợt khảo sát trong tháng...
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-3xl border border-rose-200 bg-rose-50/70 p-6 space-y-3">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <button
          type="button"
          onClick={() => void loadRoadmap(selectedMonth || undefined)}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Thử tải lại
        </button>
      </div>
    );
  }

  if (!roadmap) return null;

  const progressPercent = Math.round(
    (roadmap.completedCycles / roadmap.totalPlannedCycles) * 100,
  );

  const visibleGroupKeys: MonthlyStrategyGroupKey[] =
    activeGroupFilter === "all"
      ? ["ebp_mentor_ready", "cross_expansion_ready", "foundation_support"]
      : [activeGroupFilter];

  return (
    <div className="space-y-5">
      {/* Header & Thanh chọn tháng */}
      <div className="glass-card rounded-3xl p-5 border border-teal-100/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200/70">
              <Compass className="h-3.5 w-3.5 text-teal-600" />
              Hoạch định Chiến lược Nhân sự — Chu kỳ 4 Đợt / Tháng
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Lộ trình {roadmap.monthLabelVn} &amp; Kế hoạch {roadmap.nextMonthLabelVn}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Chọn tháng lộ trình"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:outline-none"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthOption(mk)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadRoadmap(selectedMonth)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </button>
          </div>
        </div>

        {/* Thanh tiến độ 4 đợt trong tháng */}
        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              Tiến độ chu kỳ tháng: {roadmap.completedCycles}/{roadmap.totalPlannedCycles} đợt hoàn tất
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-slate-700">
              <span>Tham gia TB: {roadmap.overallParticipationRate}%</span>
              <span>Độ phủ miền: {roadmap.domainCoverageRate}%</span>
              <span>
                Benner TB:{" "}
                <strong>
                  {roadmap.overallAvgBenner !== null
                    ? `${roadmap.overallAvgBenner.toFixed(2)}/5`
                    : "—"}
                </strong>
                {roadmap.bennerDeltaCycle1ToLatest !== null && (
                  <span
                    className={`ml-1 ${
                      roadmap.bennerDeltaCycle1ToLatest >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    ({formatTrend(roadmap.bennerDeltaCycle1ToLatest)})
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {roadmap.cycles.map((cycle) => {
              const statusBadge =
                cycle.status === "completed"
                  ? "bg-teal-100 text-teal-800"
                  : cycle.status === "in_progress"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200/80 text-slate-600";
              const statusText =
                cycle.status === "completed"
                  ? "Hoàn tất"
                  : cycle.status === "in_progress"
                    ? "Đang triển khai"
                    : "Chưa triển khai";

              return (
                <div
                  key={cycle.cycleNumber}
                  className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Đợt {cycle.cycleNumber}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge}`}>
                      {statusText}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500">
                    Tuần: {cycle.weekLabelVn}
                  </p>
                  {cycle.weekKey ? (
                    <div className="flex items-center justify-between text-[11px] text-slate-700 pt-1 border-t border-slate-100">
                      <span>Tham gia: {cycle.participationRate}%</span>
                      <span className="font-mono font-semibold text-teal-700">
                        {cycle.avgBenner !== null ? `${cycle.avgBenner.toFixed(2)}/5` : "—"}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-100">
                      Chờ mở cổng khảo sát
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2 miền mạnh nhất & 2 miền ưu tiên bồi đắp */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-teal-200/70 bg-teal-50/50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              2 Miền Năng lực Nổi trội Tháng này
            </p>
            {roadmap.strongestDomains.length > 0 ? (
              <div className="space-y-1.5">
                {roadmap.strongestDomains.map((d) => (
                  <div
                    key={d.code}
                    className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      <strong className="font-mono text-teal-700">{d.code}</strong> — {d.fullLabel}
                    </span>
                    <span className="font-mono font-semibold text-teal-800">
                      {d.avgScore?.toFixed(2)}/5
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Chưa có đủ dữ liệu chấm miền trong tháng này.</p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-amber-600" />
              2 Miền Cần Ưu tiên Bồi đắp Tháng tới
            </p>
            {roadmap.priorityDomains.length > 0 ? (
              <div className="space-y-1.5">
                {roadmap.priorityDomains.map((d) => (
                  <div
                    key={d.code}
                    className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      <strong className="font-mono text-amber-700">{d.code}</strong> — {d.fullLabel}
                    </span>
                    <span className="font-mono font-semibold text-amber-800">
                      {d.avgScore?.toFixed(2)}/5
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Chưa có đủ dữ liệu chấm miền trong tháng này.</p>
            )}
          </div>
        </div>
      </div>

      {/* 3 Nhóm Chiến lược Nhân sự Tháng */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Phân nhóm Chiến lược Nhân sự ({roadmap.staffItems.length} nhân sự)
            </h3>
            <p className="text-xs text-slate-600">
              Đề xuất phân tầng targetTier (1→4), vai trò EBP Mentor và định hướng đào tạo chéo tháng tiếp theo.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", `Tất cả (${roadmap.staffItems.length})`],
                ["ebp_mentor_ready", `EBP Mentor (${roadmap.groups.ebp_mentor_ready.length})`],
                [
                  "cross_expansion_ready",
                  `Mở rộng chéo (${roadmap.groups.cross_expansion_ready.length})`,
                ],
                ["foundation_support", `Bồi đắp nền tảng (${roadmap.groups.foundation_support.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveGroupFilter(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activeGroupFilter === key
                    ? "bg-teal-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {visibleGroupKeys.map((groupKey) => {
            const meta = GROUP_META[groupKey];
            const items = roadmap.groups[groupKey];
            const Icon =
              groupKey === "ebp_mentor_ready"
                ? Award
                : groupKey === "cross_expansion_ready"
                  ? Compass
                  : HeartHandshake;

            return (
              <div
                key={groupKey}
                className={`rounded-2xl border p-4 space-y-3 ${meta.borderClass} ${meta.bgClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Icon className="h-4 w-4 text-teal-700" />
                      {meta.title}
                    </h4>
                    <p className="text-xs text-slate-600">{meta.subtitle}</p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                  >
                    {items.length} nhân sự
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {items.map((item) => (
                      <StaffStrategyCard key={item.staffId} item={item} />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-500">
                    Chưa có nhân sự nào thuộc nhóm này trong {roadmap.monthLabelVn}.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Kế hoạch 4 Đợt Tháng Tiếp Theo */}
      <div className="glass-card rounded-3xl p-5 border border-teal-100/80 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-5 w-5 text-teal-600" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Kế hoạch Hành động 4 Đợt — {roadmap.nextMonthLabelVn}
            </h3>
            <p className="text-xs text-slate-600">
              Tự động thiết kế từ kết quả {roadmap.monthLabelVn} để bám sát mục tiêu nâng tầm đội ngũ.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {roadmap.nextMonthPlan.map((plan) => (
            <div
              key={plan.cycleNumber}
              className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">{plan.title}</p>
                <span className="shrink-0 rounded-lg bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-800 border border-teal-200/70">
                  {plan.weekLabelVn}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-700">{plan.objective}</p>

              <div className="flex flex-wrap gap-1">
                {plan.focusDomains.map((code) => (
                  <span
                    key={code}
                    className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                  >
                    {code}
                  </span>
                ))}
              </div>

              <ul className="space-y-1 pt-1 border-t border-slate-100">
                {plan.deliverables.map((deliv, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-xs text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-600 mt-0.5" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
