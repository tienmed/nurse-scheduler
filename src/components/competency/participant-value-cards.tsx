"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  ChevronDown,
  HeartHandshake,
  Lightbulb,
  Sparkles,
  Target,
} from "lucide-react";
import { AcronymText } from "@/components/ui/acronym-text";
import type {
  CollectiveImpactBridge,
  CompanionJourneySummary,
  ImmediateContributionSummary,
  PracticalTakeawayItem,
  WeeklyMissionBrief,
} from "@/lib/competency-participant-value";

/**
 * [QWEN3] Bộ thẻ Giá trị 2 Chiều & Động lực Đồng hành cho Cá nhân Người làm Khảo sát (/phat-trien).
 * Thiết kế mobile-first, đồng bộ tông Teal NurseFlow, tuyệt đối không hiển thị điểm số hay bậc Benner.
 */

export function WeeklyMissionCard({ mission }: { mission: WeeklyMissionBrief }) {
  return (
    <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/85 via-white to-emerald-50/50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-900">
          <Target className="h-4 w-4 text-teal-600 shrink-0" />
          Tuần này làm để làm gì?
        </div>
        <div className="flex flex-wrap gap-1">
          {mission.focusTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/90 border border-teal-200/80 px-2 py-0.5 text-[10px] font-semibold text-teal-800"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <ul className="space-y-2 text-xs sm:text-[13px] leading-relaxed text-slate-700">
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
          <span>
            <strong className="text-slate-900">Chủ đề tuần này:</strong>{" "}
            <AcronymText text={mission.themeLine} />
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          <span>
            <strong className="text-slate-900">Tiếp nối kỳ trước:</strong>{" "}
            <AcronymText text={mission.continuityLine} />
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
          <span>
            <strong className="text-slate-900">Nhận lại ngay:</strong>{" "}
            <AcronymText text={mission.takeawayLine} />
          </span>
        </li>
      </ul>
    </div>
  );
}

export function PracticalTakeawaysCard({
  takeaways,
  compactHeading = false,
}: {
  takeaways: PracticalTakeawayItem[];
  compactHeading?: boolean;
}) {
  if (!takeaways || takeaways.length === 0) return null;

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-3.5 border border-teal-200/80">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-teal-600 shrink-0" />
            {compactHeading
              ? "Mẹo thực hành áp dụng trong tuần này"
              : "Góc nhìn & Mẹo thực hành mang về tuần tới"}
          </h3>
          <p className="text-xs text-slate-500">
            Gợi ý đời thực rút ra trực tiếp từ những tình huống bạn vừa chia sẻ — dùng ngay trong công việc, không chấm đúng/sai.
          </p>
        </div>
        {takeaways.some((t) => t.source === "ai") && (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] font-semibold text-teal-700">
            <Sparkles className="h-3 w-3" />
            Cá nhân hóa
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {takeaways.map((item, idx) => (
          <div
            key={`${item.domainCode}-${idx}`}
            className="rounded-2xl border border-teal-100 bg-teal-50/55 px-3.5 py-3 space-y-1"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <span className="text-[11px] font-bold text-teal-800">{item.domainLabel}</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-800 pl-7">
              <AcronymText text={item.tip} />
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ImmediateContributionCard({
  contribution,
}: {
  contribution: ImmediateContributionSummary;
}) {
  if (!contribution.items.length) return null;

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-3 border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40">
      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-emerald-950">
        <HeartHandshake className="h-4 w-4 text-emerald-600 shrink-0" />
        {contribution.headline}
      </div>
      <ul className="space-y-2">
        {contribution.items.map((item, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-slate-700"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <AcronymText text={item} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CollectiveImpactCard({
  impact,
  teamReportHref,
  emphasized = false,
}: {
  impact: CollectiveImpactBridge;
  teamReportHref: string;
  emphasized?: boolean;
}) {
  return (
    <div
      className={`glass-card rounded-3xl p-5 sm:p-6 space-y-3.5 ${
        emphasized
          ? "border border-teal-300/80 bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/50"
          : "border border-slate-200/80"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-teal-600 shrink-0" />
            Từ tiếng nói của bạn &amp; đồng nghiệp → Dự án đã làm gì?
          </h3>
          <p className="text-[11px] text-slate-500">
            Tổng hợp ẩn danh Tuần thứ {impact.projectWeekNumber} ({impact.weekLabel})
            {impact.participationRate > 0 ? ` • ${impact.participationRate}% tập thể đồng hành` : ""}
          </p>
        </div>
        <Link
          href={teamReportHref}
          className="inline-flex items-center gap-1 rounded-xl bg-teal-50 border border-teal-200 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 transition"
        >
          Xem Thành quả Tập thể
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {impact.youSaidWeDidItems.length > 0 && (
        <div className="space-y-2">
          {impact.youSaidWeDidItems.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-2xl bg-white/85 border border-teal-100 px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed"
            >
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
              <span>
                <AcronymText text={item} />
              </span>
            </div>
          ))}
        </div>
      )}

      {impact.listeningNote && (
        <p className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
          <strong className="text-slate-800">Lắng nghe góp ý ẩn danh:</strong>{" "}
          <AcronymText text={impact.listeningNote} />
        </p>
      )}
    </div>
  );
}

export function CompanionJourneyCard({
  journey,
  weeklyTimeline,
  showNextWeekInvitation = true,
}: {
  journey: CompanionJourneySummary;
  weeklyTimeline: Array<{
    weekKey: string;
    status: "completed" | "in_progress" | "ready";
    answeredCount: number;
    totalQuestions: number;
    completedAt: string | null;
  }>;
  showNextWeekInvitation?: boolean;
}) {
  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Nhịp đồng hành của riêng bạn
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tích lũy tự nhiên theo nhịp của bạn — không áp lực hay phạt nếu có tuần bận.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-[11px] font-semibold text-teal-800 font-mono">
            {journey.completedWeeksCount} kỳ
          </span>
          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 font-mono">
            {journey.totalScenariosReflected} tình huống
          </span>
        </div>
      </div>

      {/* 4 dấu mốc tự nhiên 1 / 4 / 8 / 12 kỳ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {journey.milestones.map((m) => (
          <div
            key={m.targetWeeks}
            className={`rounded-2xl border px-3 py-2.5 text-center transition ${
              m.reached
                ? "border-emerald-200 bg-emerald-50/75 text-emerald-900"
                : "border-slate-200/80 bg-white/75 text-slate-500"
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-xs font-bold">
              {m.reached && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
              <span>{m.targetWeeks} kỳ</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug">{m.label.replace(/\s*\(\d+\s*kỳ\)/, "")}</p>
          </div>
        ))}
      </div>

      {journey.nextMilestoneLabel && (
        <p className="text-xs text-slate-600 leading-relaxed">{journey.nextMilestoneLabel}</p>
      )}

      {/* Hẹn gặp bạn cuối tuần tới */}
      {showNextWeekInvitation && (
        <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-teal-950 leading-relaxed">
          <CalendarHeart className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
          <span>
            <AcronymText text={journey.nextWeekInvitation} />
          </span>
        </div>
      )}

      {/* Nhật ký các kỳ trước thu gọn để màn hình mobile luôn thoáng */}
      {weeklyTimeline.length > 0 && (
        <details className="group rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-slate-700 select-none">
            <span>Nhật ký chi tiết các kỳ khảo sát ({weeklyTimeline.length} kỳ gần nhất)</span>
            <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2.5 flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {weeklyTimeline.map((item) => {
              const [y, m, d] = item.weekKey.split("-");
              const vnWeekDate = d && m && y ? `${d}/${m}/${y}` : item.weekKey;
              return (
                <div
                  key={item.weekKey}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs ${
                    item.status === "completed"
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                      : item.status === "in_progress"
                        ? "border-amber-200 bg-amber-50/70 text-amber-800"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <span className="font-semibold">Tuần {vnWeekDate}</span>
                  <span className="text-[11px] opacity-85">
                    {item.status === "completed"
                      ? `• Hoàn tất (${item.answeredCount}/${item.totalQuestions})`
                      : item.status === "in_progress"
                        ? `• Đang làm (${item.answeredCount}/${item.totalQuestions})`
                        : "• Chưa bắt đầu"}
                  </span>
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}
