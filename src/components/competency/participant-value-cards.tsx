"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarHeart,
  CheckCircle2,
  ChevronDown,
  Compass,
  HeartHandshake,
  Lightbulb,
  Minus,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { AcronymText } from "@/components/ui/acronym-text";
import type {
  CollectiveImpactBridge,
  CompanionJourneySummary,
  ImmediateContributionSummary,
  PersonalGapMirrorSummary,
  PersonalProgressTimeline,
  PracticalTakeawayItem,
  QualitativeDomainStatus,
  ScenarioReflectionItem,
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
            Cải thiện chung tại nơi làm việc từ góp ý ẩn danh
          </h3>
          <p className="text-[11px] text-slate-500">
            Tổng hợp ẩn danh tuần {impact.weekLabel}
            {impact.participationRate > 0 ? ` • ${impact.participationRate}% đồng nghiệp cùng chia sẻ` : ""}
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
            Nhịp rèn tay nghề của riêng bạn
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
            <span>Lịch sử các tuần bạn đã tham gia ({weeklyTimeline.length} kỳ gần nhất)</span>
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

/**
 * [QWEN3] Bản đồ "Điểm vững & Điểm cần bồi đắp của riêng bạn" — giúp người tham gia nhìn rõ gap thực tế
 * và lợi ích trực tiếp cho chính bản thân mình (tuyệt đối không điểm số hay bậc Benner).
 */
export function PersonalGapMirrorCard({ mirror }: { mirror: PersonalGapMirrorSummary }) {
  if (!mirror.strengths.length && !mirror.priorityGaps.length) return null;

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-teal-200/80">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Compass className="h-4 w-4 text-teal-600 shrink-0" />
            Soi gương tay nghề: Điểm vững &amp; Điểm nên bồi đắp
          </h3>
          <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] font-semibold text-teal-800">
            Chỉ mình bạn thấy
          </span>
        </div>
        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
          <AcronymText text={mirror.summaryLine} />
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Cột 1: Điểm tựa vững vàng */}
        {mirror.strengths.length > 0 && (
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              Điểm tựa vững vàng của bạn
            </div>
            <div className="space-y-2.5">
              {mirror.strengths.map((item) => (
                <div
                  key={item.domainCode}
                  className="rounded-xl bg-white/85 border border-emerald-100 px-3 py-2.5 space-y-1"
                >
                  <div className="text-xs font-bold text-emerald-800">{item.domainLabel}</div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    <AcronymText text={item.strengthSignal} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cột 2: 1–2 Khoảng trống nên bồi đắp ưu tiên */}
        {mirror.priorityGaps.length > 0 && (
          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/55 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
              <Target className="h-4 w-4 text-amber-600 shrink-0" />
              Khoảng trống nên bồi đắp ưu tiên
            </div>
            <div className="space-y-2.5">
              {mirror.priorityGaps.map((gap) => (
                <div
                  key={gap.domainCode}
                  className="rounded-xl bg-white/90 border border-amber-200/70 px-3 py-2.5 space-y-1.5"
                >
                  <div className="text-xs font-bold text-amber-900">{gap.domainLabel}</div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    <strong className="text-slate-900">Điểm còn mỏng:</strong>{" "}
                    <AcronymText text={gap.gapSignal} />
                  </p>
                  <p className="text-xs leading-relaxed text-teal-900 bg-teal-50/70 rounded-lg px-2.5 py-1.5 border border-teal-100">
                    <strong className="text-teal-800">Lợi ích cho bạn:</strong>{" "}
                    <AcronymText text={gap.personalBenefit} />
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    <strong className="text-slate-800">Thử ngay tuần tới:</strong>{" "}
                    <AcronymText text={gap.nextWeekAction} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * [QWEN3] "Nhìn lại 2–3 tình huống đắt giá kỳ này" — rút trực tiếp từ bài vừa làm để người tham gia thấy
 * góc nhìn chủ động/bao quát hơn trong cùng tình huống, không chấm điểm hay phán xét đúng/sai.
 */
export function ScenarioReflectionsCard({
  reflections,
}: {
  reflections: ScenarioReflectionItem[];
}) {
  if (!reflections || reflections.length === 0) return null;

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-3.5 border border-slate-200/80">
      <div className="space-y-0.5">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
          Nhìn lại {reflections.length} tình huống đắt giá kỳ này
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Rút từ chính những tình huống bạn vừa chọn — giúp bạn so sánh thêm một góc xử lý chủ động
          và nhẹ việc hơn cho các ca tương tự sắp tới (không tính đúng/sai).
        </p>
      </div>

      <div className="space-y-2.5">
        {reflections.map((item, idx) => (
          <details
            key={`${item.questionIndex}-${item.domainCode}`}
            open={idx === 0}
            className="group rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3"
          >
            <summary className="flex cursor-pointer list-none items-start justify-between gap-2 select-none">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  Tình huống {idx + 1} • {item.domainLabel}
                </span>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                  <AcronymText text={item.scenarioSnippet} />
                </p>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 mt-1 transition-transform group-open:rotate-180" />
            </summary>

            <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5 text-xs sm:text-[13px] leading-relaxed">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-slate-700">
                <div className="text-[11px] font-bold text-slate-500 mb-0.5">
                  Cách xử lý bạn vừa chọn
                </div>
                <AcronymText text={item.yourApproach} />
              </div>

              <div className="rounded-xl bg-teal-50/75 border border-teal-200/80 px-3 py-2.5 text-slate-800">
                <div className="text-[11px] font-bold text-teal-800 mb-0.5 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-teal-600" />
                  Góc nhìn mở rộng hơn trong cùng tình huống
                </div>
                <AcronymText text={item.broaderAngle} />
              </div>

              <p className="text-[11px] sm:text-xs text-emerald-800 flex items-start gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                <span>
                  <AcronymText text={item.whyItHelpsYou} />
                </span>
              </p>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

const DOT_COLOR_CLASS: Record<QualitativeDomainStatus, string> = {
  steady: "bg-teal-600 border-teal-600",
  growing: "bg-teal-300 border-teal-400",
  needs_focus: "bg-amber-400 border-amber-500",
  missing: "bg-white border-slate-300 border-dashed",
};

const DOT_STATUS_TITLE: Record<QualitativeDomainStatus, string> = {
  steady: "Vững vàng",
  growing: "Đang mở rộng",
  needs_focus: "Nên bồi đắp",
  missing: "Chưa có dữ liệu kỳ này",
};

/**
 * [QWEN3] "Đường tiến bộ của riêng bạn qua các tuần" — hiển thị hoàn toàn định tính (không điểm số)
 * để người khảo sát nhìn rõ sự thay đổi trên từng khía cạnh từ kỳ đầu đến hiện tại.
 */
export function PersonalProgressTimelineCard({
  timeline,
}: {
  timeline: PersonalProgressTimeline;
}) {
  if (!timeline || timeline.domains.length === 0) return null;

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-slate-200/80">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-teal-600 shrink-0" />
            Tiến bộ của bạn qua các tuần tham gia
          </h3>
          <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 font-mono">
            {timeline.weeksTrackedCount === 1
              ? `Khởi điểm (${timeline.firstWeekLabel})`
              : `${timeline.weeksTrackedCount} kỳ • ${timeline.firstWeekLabel} → ${timeline.latestWeekLabel}`}
          </span>
        </div>
        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
          <AcronymText text={timeline.headlineChange} />
        </p>
      </div>

      {/* 6 khía cạnh với chuỗi chấm tiến bộ từng tuần + nhãn xu hướng */}
      <div className="space-y-2">
        {timeline.domains.map((row) => {
          const badgeClass =
            row.trend === "up"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : row.trend === "watch"
                ? "bg-amber-50 text-amber-900 border-amber-200"
                : "bg-slate-50 text-slate-700 border-slate-200";
          return (
            <div
              key={row.domainCode}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/75 bg-white/85 px-3.5 py-2.5"
            >
              <div className="min-w-[140px] flex-1">
                <div className="text-xs font-semibold text-slate-800">{row.domainLabel}</div>
              </div>

              <div className="flex items-center gap-3">
                {/* Chuỗi chấm qua các tuần */}
                <div className="flex items-center gap-1.5" aria-label={`Diễn tiến ${row.domainLabel}`}>
                  {row.weekDots.map((dot) => (
                    <span
                      key={dot.weekKey}
                      title={`Tuần ${dot.shortDate}: ${DOT_STATUS_TITLE[dot.level]}`}
                      className={`h-2.5 w-2.5 rounded-full border ${DOT_COLOR_CLASS[dot.level]}`}
                    />
                  ))}
                </div>

                {/* Nhãn xu hướng định tính */}
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${badgeClass}`}
                >
                  {row.trend === "up" && <ArrowUpRight className="h-3 w-3 text-emerald-600" />}
                  {row.trend === "stable" && <Minus className="h-3 w-3 text-slate-400" />}
                  {row.trendLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Chú giải màu chấm định tính */}
      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
          Vững vàng
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-300 border border-teal-400" />
          Đang mở rộng
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400 border border-amber-500" />
          Nên bồi đắp
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white border border-dashed border-slate-400" />
          Chưa có dữ liệu kỳ đó
        </span>
      </div>
    </div>
  );
}
