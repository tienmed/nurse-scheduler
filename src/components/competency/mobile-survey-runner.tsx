"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Eye,
  Loader2,
  Sparkles,
  Sprout,
} from "lucide-react";
import { CompetencyRadarChart } from "@/components/competency/radar-chart";
import { MobilePushReminderCard } from "@/components/competency/mobile-push-reminder-card";
import {
  CollectiveImpactCard,
  CompanionJourneyCard,
  ImmediateContributionCard,
  PersonalGapMirrorCard,
  PersonalProgressTimelineCard,
  PracticalTakeawaysCard,
  ScenarioReflectionsCard,
  WeeklyMissionCard,
} from "@/components/competency/participant-value-cards";
import { AcronymText } from "@/components/ui/acronym-text";
import { PersonalMentorPanel } from "@/components/competency/personal-mentor-panel";
import type { SixExpertMentorGuidance } from "@/lib/competency-mentor-guidance";
import type { ParticipantValuePayload } from "@/lib/competency-participant-value";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  PublicCompetencyQuestion,
  SkipReasonCode,
} from "@/lib/types";
import { SKIP_REASON_CODES, SKIP_REASON_LABELS } from "@/lib/competency-skip-analytics";

interface SurveyApiData {
  windowStatus: {
    isOpen: boolean;
    weekKey: string;
    windowLabel: string;
    nextOpenLabel: string;
    vnDateIso: string;
    vnTimeLabel: string;
  };
  staff: {
    id: string;
    name: string;
    primaryPositionName: string;
    adjacentPositionNames: string[];
    totalHours: number;
    isExternal?: boolean;
  };
  survey: {
    id: string;
    weekKey: string;
    status: string;
    totalQuestions: number;
    questions: PublicCompetencyQuestion[];
  } | null;
  savedAnswers: Record<number, string>;
  savedSkipReasons?: Record<number, SkipReasonCode>;
  accessMode?: "official" | "trial";
  consentGroup?: "accepted" | "pending" | "declined";
  latestSummary: {
    weekKey: string;
    radar: CompetencyRadarScores;
    prevRadar: CompetencyRadarScores | null;
    referenceWeeksCount?: number;
    aiNarrativeNurse: string;
    completedAt: string;
  } | null;
  personalReport?: {
    weekKey: string;
    radar: CompetencyRadarScores;
    prevRadar: CompetencyRadarScores | null;
    referenceWeeksCount?: number;
    coveredDomains: CompetencyDomainCode[];
    missingDomains: CompetencyDomainCode[];
    answeredCount: number;
    totalQuestions: number;
    isPartial: boolean;
    isDraft: boolean;
    aiNarrativeNurse: string;
    highlights: string[];
    completionBenefitNote: string | null;
    sixExpertMentors?: SixExpertMentorGuidance;
    completedAt: string;
  } | null;
  completedWeeksCount: number;
  authSource?: "token" | "otp" | "google" | "demo";
  ownerPreview?: {
    active: boolean;
    targetStaffId: string;
    targetStaffName: string;
    targetIsExternal: boolean;
    simulatedOpen: boolean;
    realWindowIsOpen: boolean;
  } | null;
  personalRoadmap?: {
    projectWeekNumber: number;
    completedWeeksCount: number;
    inProgressWeeksCount: number;
    currentStageTitle: string;
    stages: Array<{
      key: string;
      title: string;
      description: string;
      status: "completed" | "active" | "upcoming";
    }>;
    projectDirection: {
      endGoal: string;
      phaseFocus: string;
      updatedAt: string | null;
    };
    personalFocus: {
      mode?: "explore" | "specialize";
      targetPositionNames?: string[];
      cskhFocus: boolean;
      bhytFocus: boolean;
    };
    weeklyTimeline: Array<{
      weekKey: string;
      status: "completed" | "in_progress" | "ready";
      answeredCount: number;
      totalQuestions: number;
      completedAt: string | null;
    }>;
  };
  participantValue?: ParticipantValuePayload;
}

const DOMAIN_BADGE_LABELS: Record<CompetencyDomainCode, string> = {
  C1: "Giao tiếp Khách hàng",
  C2: "Phối hợp Đồng nghiệp",
  C3: "Giao tiếp Cấp trên & BS",
  P1: "Chuyên môn Vị trí chính",
  P2: "Năng lực Vị trí lân cận",
  P3: "An toàn & Lĩnh vực hỗ trợ",
};

const SCOPE_LABELS = {
  primary: "Vị trí đang làm",
  adjacent: "Vị trí lân cận",
  support: "Lĩnh vực hỗ trợ",
};

/**
 * [QWEN3] Trải nghiệm Khảo sát Phát triển Cuối tuần trên Mobile (Nút khối chạm 1 tay).
 * - Không hiển thị điểm số hay đúng/sai.
 * - Tự động lưu nháp ngay khi chạm chọn nút khối.
 * - Hoàn tất hiển thị Biểu đồ Radar 6 trục (lớp trước vs hiện tại) + nhận xét diễn tiến AI nội viện.
 */
export function MobileSurveyRunner({
  accessToken,
  previewStaffId,
  simulateOpen = false,
}: {
  accessToken?: string;
  previewStaffId?: string;
  simulateOpen?: boolean;
} = {}) {
  const [data, setData] = useState<SurveyApiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inSurvey, setInSurvey] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [skipReasons, setSkipReasons] = useState<Record<number, SkipReasonCode>>({});
  const [anonymousFeedback, setAnonymousFeedback] = useState("");
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [trialNotRecorded, setTrialNotRecorded] = useState(false);
  const [previewSubmitNotice, setPreviewSubmitNotice] = useState<string | null>(null);

  const isOwnerPreview = Boolean(previewStaffId);

  const surveyEndpoint = (() => {
    const params = new URLSearchParams();
    if (accessToken) params.set("t", accessToken);
    if (previewStaffId) params.set("asStaffId", previewStaffId);
    if (previewStaffId && simulateOpen) params.set("simulateOpen", "1");
    const qs = params.toString();
    return qs ? `/api/competency/survey?${qs}` : "/api/competency/survey";
  })();

  async function fetchSurvey() {
    try {
      setLoading(true);
      setError(null);
      setInSurvey(false);
      setTrialNotRecorded(false);
      setPreviewSubmitNotice(null);
      const res = await fetch(surveyEndpoint, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể tải dữ liệu khảo sát.");
      }
      setData(json);
      setAnswers(json.savedAnswers || {});
      setSkipReasons(json.savedSkipReasons || {});

      // Nếu đang làm dở thì nhảy tới câu chưa chọn đầu tiên
      if (json.survey && json.survey.status === "in_progress") {
        const firstUnanswered = json.survey.questions.findIndex(
          (q: PublicCompetencyQuestion) => !json.savedAnswers?.[q.index],
        );
        if (firstUnanswered >= 0) setCurrentIndex(firstUnanswered);
      } else {
        setCurrentIndex(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSurvey();
  }, [surveyEndpoint]);

  async function handleSelectOption(questionIndex: number, optionId: string) {
    if (!data?.survey) return;
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionId }));
    setSkipReasons((prev) => {
      if (!prev[questionIndex]) return prev;
      const next = { ...prev };
      delete next[questionIndex];
      return next;
    });

    // Chế độ Chủ dự án xem góc nhìn người tham gia: chỉ cập nhật state cục bộ, tuyệt đối không ghi Google Sheets
    if (isOwnerPreview || data.ownerPreview?.active) {
      return;
    }

    setSavingIdx(questionIndex);

    try {
      await fetch(surveyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_answer",
          surveyId: data.survey.id,
          questionIndex,
          selectedOptionId: optionId,
          ...(accessToken ? { accessToken } : {}),
        }),
      });
    } catch {
      // Vẫn giữ lựa chọn ở state cục bộ và sẽ đồng bộ lại khi submit
    } finally {
      setSavingIdx(null);
    }
  }

  async function handleSelectSkipReason(questionIndex: number, reason: SkipReasonCode) {
    if (!data?.survey) return;
    setSkipReasons((prev) => ({ ...prev, [questionIndex]: reason }));

    // Tự động chuyển sang câu kế tiếp mượt mà sau 1 chạm (nếu chưa phải câu cuối)
    if (currentIndex < data.survey.questions.length - 1) {
      setCurrentIndex((i) => Math.min(data.survey!.questions.length - 1, i + 1));
    }

    if (isOwnerPreview || data.ownerPreview?.active) {
      return;
    }

    try {
      await fetch(surveyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_skip_reason",
          surveyId: data.survey.id,
          questionIndex,
          reason,
          ...(accessToken ? { accessToken } : {}),
        }),
      });
    } catch {
      // Fail-safe nền, không làm gián đoạn trải nghiệm khảo sát
    }
  }

  async function handleSubmit(optInOfficial = false) {
    if (!data?.survey) return;

    // Chế độ Chủ dự án xem thử: không gọi POST, chỉ hiển thị thông báo đã bấm thử an toàn
    if (isOwnerPreview || data.ownerPreview?.active) {
      setPreviewSubmitNotice(
        `Bạn vừa bấm thử hoàn tất giao diện khảo sát (${Object.keys(answers).length}/${data.survey.totalQuestions} câu) dưới góc nhìn của ${data.staff.name}. Không có dữ liệu nào bị ghi vào Google Sheets.`,
      );
      setInSurvey(false);
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const res = await fetch(surveyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          surveyId: data.survey.id,
          answers,
          anonymousFeedback: anonymousFeedback.trim(),
          ...(accessToken ? { accessToken } : {}),
          ...(optInOfficial ? { optInOfficial: true } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Chưa thể hoàn tất bài khảo sát.");
      }

      setTrialNotRecorded(Boolean(json.trialNotRecorded));
      setData((prev) =>
        prev
          ? {
              ...prev,
              survey: prev.survey
                ? { ...prev.survey, status: json.trialNotRecorded ? prev.survey.status : "completed" }
                : null,
              latestSummary: json.summary,
              personalReport: json.personalReport ?? prev.personalReport ?? null,
              completedWeeksCount: json.completedWeeksCount,
              participantValue: json.participantValuePatch
                ? {
                    audienceTone:
                      json.participantValuePatch.audienceTone ??
                      prev.participantValue?.audienceTone ??
                      "internal",
                    weeklyMission: prev.participantValue?.weeklyMission ?? null,
                    practicalTakeaways:
                      json.participantValuePatch.practicalTakeaways ??
                      prev.participantValue?.practicalTakeaways ??
                      [],
                    immediateContribution:
                      json.participantValuePatch.immediateContribution ??
                      prev.participantValue?.immediateContribution ??
                      null,
                    collectiveImpact: prev.participantValue?.collectiveImpact ?? null,
                    companionJourney:
                      json.participantValuePatch.companionJourney ??
                      prev.participantValue?.companionJourney,
                    personalGapMirror:
                      json.participantValuePatch.personalGapMirror ??
                      prev.participantValue?.personalGapMirror ??
                      null,
                    scenarioReflections:
                      json.participantValuePatch.scenarioReflections ??
                      prev.participantValue?.scenarioReflections ??
                      [],
                    progressJourney:
                      json.participantValuePatch.progressJourney ??
                      prev.participantValue?.progressJourney ??
                      null,
                  }
                : prev.participantValue,
            }
          : prev,
      );
      setInSurvey(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi kết quả.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-teal-600" />
        <p className="mt-3 text-sm text-slate-600">
          Đang tải không gian phát triển cá nhân...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="glass-card rounded-3xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-600">{error}</p>
        <button
          type="button"
          onClick={fetchSurvey}
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          Thử tải lại
        </button>
      </div>
    );
  }

  if (!data) return null;

  const {
    windowStatus,
    staff,
    survey,
    latestSummary,
    personalReport,
    completedWeeksCount,
    personalRoadmap,
    participantValue,
  } = data;
  const answeredCount = Object.keys(answers).length;
  const totalQ = survey?.totalQuestions || 24;
  const isCompletedThisWeek = survey?.status === "completed";
  const remainingQuestionsCount = Math.max(0, totalQ - answeredCount);
  const hasRemainingQuestions = Boolean(survey && remainingQuestionsCount > 0);
  const viewPhase: "before_survey" | "just_completed" | "midweek" = !windowStatus.isOpen
    ? "midweek"
    : isCompletedThisWeek || trialNotRecorded
      ? "just_completed"
      : "before_survey";
  const teamReportHref = (() => {
    const params = new URLSearchParams({ tab: "tap-the" });
    if (accessToken) params.set("t", accessToken);
    if (previewStaffId) params.set("as", previewStaffId);
    if (simulateOpen) params.set("sim", "1");
    return `/phat-trien?${params.toString()}`;
  })();
  const relaxGardenHref = (() => {
    const params = new URLSearchParams({ tab: "giai-lao" });
    if (accessToken) params.set("t", accessToken);
    if (previewStaffId) params.set("as", previewStaffId);
    if (simulateOpen) params.set("sim", "1");
    return `/phat-trien?${params.toString()}`;
  })();
  const activeReport = personalReport || (latestSummary
    ? {
        weekKey: latestSummary.weekKey,
        radar: latestSummary.radar,
        prevRadar: latestSummary.prevRadar,
        referenceWeeksCount: latestSummary.referenceWeeksCount,
        coveredDomains: ["C1", "C2", "C3", "P1", "P2", "P3"] as CompetencyDomainCode[],
        missingDomains: [] as CompetencyDomainCode[],
        answeredCount: totalQ,
        totalQuestions: totalQ,
        isPartial: false,
        isDraft: false,
        aiNarrativeNurse: latestSummary.aiNarrativeNurse,
        highlights: [] as string[],
        completionBenefitNote: null as string | null,
        completedAt: latestSummary.completedAt,
      }
    : null);

  function openSurveyAtFirstUnanswered() {
    if (survey) {
      const firstUnanswered = survey.questions.findIndex((q) => !answers[q.index]);
      setCurrentIndex(firstUnanswered >= 0 ? firstUnanswered : 0);
    }
    setInSurvey(true);
  }

  async function handleExitToOverview() {
    setInSurvey(false);
    if (!isOwnerPreview && !data?.ownerPreview?.active && data?.accessMode !== "trial" && answeredCount > 0) {
      await fetchSurvey();
    }
  }

  const canEnterSurveyInPreview = Boolean(
    (isOwnerPreview || data.ownerPreview?.active) && survey && windowStatus.isOpen,
  );

  // GIAO DIỆN LÀM BÀI KHẢO SÁT NÚT KHỐI (1 CÂU / MÀN HÌNH)
  if (
    inSurvey &&
    survey &&
    windowStatus.isOpen &&
    (canEnterSurveyInPreview || !isCompletedThisWeek || hasRemainingQuestions)
  ) {
    const q = survey.questions[currentIndex];
    const selectedId = answers[q.index];
    const progressPct = Math.round(((currentIndex + 1) / survey.questions.length) * 100);
    const isLast = currentIndex === survey.questions.length - 1;

    return (
      <div className="space-y-4">
        {(isOwnerPreview || data.ownerPreview?.active) && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-2.5 text-xs text-amber-950 leading-relaxed flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Chế độ Chủ dự án xem thử ({staff.name}):</strong> Bạn có thể bấm chọn thử mọi
              phương án và chuyển câu tự do — <strong>không ghi dữ liệu vào Google Sheets</strong>.
            </span>
          </div>
        )}
        {data.accessMode === "trial" && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 leading-relaxed">
            <strong>Chế độ Trải nghiệm Tự do:</strong> Buổi trải nghiệm này{" "}
            <strong>không ghi nhận dữ liệu đánh giá</strong> vào hệ thống dự án cho đến khi chính
            bạn chủ động đồng ý tham gia.
          </div>
        )}
        {/* Thanh tiến độ & thông tin câu hỏi */}
        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={handleExitToOverview}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-teal-700"
            >
              <ChevronLeft className="h-4 w-4" />
              Lưu nháp & Xem Radar
            </button>
            <span className="font-mono font-semibold text-teal-700">
              Câu {currentIndex + 1} / {survey.questions.length}
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 border border-teal-100">
              {DOMAIN_BADGE_LABELS[q.domainCode]}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              {SCOPE_LABELS[q.positionScope]}
            </span>
            {savingIdx === q.index && (
              <span className="ml-auto text-[11px] text-teal-600">Đang lưu nháp...</span>
            )}
          </div>
        </div>

        {/* Tình huống & 5 Nút khối lựa chọn */}
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="space-y-2">
            <p className="text-[15px] sm:text-base leading-relaxed text-slate-800 font-medium">
              <AcronymText text={q.scenario} />
            </p>
            <p className="text-sm font-semibold text-teal-800">
              <AcronymText text={q.prompt} />
            </p>
            <div className="rounded-xl border border-teal-100 bg-teal-50/70 px-3 py-2 text-xs text-teal-900 flex items-start gap-2">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span>
                <strong className="font-semibold">Căn cứ chuyên môn của tình huống:</strong>{" "}
                <AcronymText text={q.sourceRef} />
              </span>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {q.options.map((opt) => {
              const chosen = selectedId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => handleSelectOption(q.index, opt.id)}
                  className={`w-full min-h-[60px] rounded-2xl border-2 px-4 py-3.5 text-left text-sm leading-relaxed transition-all active:scale-[0.99] cursor-pointer ${
                    chosen
                      ? "border-teal-600 bg-teal-600 text-white shadow-md shadow-teal-600/20 ring-2 ring-teal-500/25 font-medium"
                      : "border-slate-200/90 bg-white/95 text-slate-700 hover:border-teal-400 hover:bg-teal-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="break-words">
                      <AcronymText text={opt.text} inverted={chosen} />
                    </span>
                    {chosen && (
                      <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Đã chọn
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}
        </div>

        {/* Thanh điều hướng Câu trước / Tiếp theo / Hoàn tất */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Câu trước
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((i) => Math.min(survey.questions.length - 1, i + 1))
              }
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-2xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700"
            >
              {selectedId ? "Tiếp theo" : "Bỏ qua / Câu tiếp"}
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || answeredCount === 0}
              onClick={() => handleSubmit(false)}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-2xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang phân tích diễn tiến...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Hoàn tất ({answeredCount}/{survey.questions.length})
                </>
              )}
            </button>
          )}
        </div>

        {/* Dải chip lý do bỏ qua 1-chạm KHÔNG bắt buộc (chỉ hiện khi chưa chọn đáp án) */}
        {!selectedId && (
          <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3 py-2.5 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500">
              Bỏ qua nhanh (tùy chọn — giúp dự án hiểu ngữ cảnh và cải thiện câu hỏi tốt hơn):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SKIP_REASON_CODES.map((code) => {
                const active = skipReasons[q.index] === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleSelectSkipReason(q.index, code)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-teal-600 text-white shadow-sm"
                        : "bg-white text-slate-600 border border-slate-200 hover:border-teal-300 hover:text-teal-700"
                    }`}
                  >
                    {SKIP_REASON_LABELS[code]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!isLast && answeredCount > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="text-xs font-semibold text-teal-700 hover:underline disabled:opacity-50"
            >
              Hoàn tất sớm với {answeredCount}/{survey.questions.length} câu đã trả lời
            </button>
          </div>
        )}

        {isLast && (
          <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-2">
            <label
              htmlFor="anonymous-feedback-input"
              className="block text-xs font-bold text-slate-800"
            >
              Góp ý ẩn danh cuối tuần (tùy chọn — hoàn toàn không lưu tên bạn)
            </label>
            <textarea
              id="anonymous-feedback-input"
              rows={2}
              value={anonymousFeedback}
              onChange={(e) => setAnonymousFeedback(e.target.value)}
              placeholder="Tuần này bạn gặp tình huống khó khăn nào muốn được hỗ trợ thêm? (để trống nếu không có)"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
            />
          </div>
        )}

        <p className="text-center text-[11px] leading-relaxed text-slate-500">
          Đây là cơ hội tự nhìn lại năng lực bản thân, không phải bài thi hay bài trắc nghiệm. Bạn có
          thể bỏ qua bất kỳ câu nào — hệ thống ghi nhận tức thời và chỉ đánh giá trên những câu bạn
          đã chọn.
        </p>
      </div>
    );
  }

  // MÀN HÌNH TỔNG QUAN PHÁT TRIỂN CÁ NHÂN (TRẠNG THÁI CỔNG + BIỂU ĐỒ RADAR + NHẬN XÉT DIỄN TIẾN)
  return (
    <div className="space-y-4">
      {/* Thẻ trạng thái cổng khảo sát cuối tuần */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 border border-teal-100">
              <Compass className="h-3.5 w-3.5" />
              Phát triển nghề nghiệp cuối tuần
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug break-words">
              Xin chào, {staff.name}
            </h2>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${
              data.ownerPreview?.simulatedOpen
                ? "bg-amber-50 text-amber-800 border border-amber-300"
                : windowStatus.isOpen
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600"
            }`}
          >
            {data.ownerPreview?.simulatedOpen
              ? "Đang mô phỏng mở cổng"
              : windowStatus.isOpen
                ? "Đang mở cổng"
                : "Ngoài khung giờ"}
          </span>
        </div>

        {previewSubmitNotice && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 leading-relaxed">
            {previewSubmitNotice}
          </div>
        )}

        {windowStatus.isOpen ? (
          trialNotRecorded ? (
            <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 space-y-3">
              <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                <p className="font-bold">
                  Chế độ Trải nghiệm An toàn — Chưa ghi nhận vào dữ liệu dự án
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Đúng như cam kết ban đầu, các lựa chọn vừa rồi chỉ hiển thị để bạn tự cảm nhận
                  trải nghiệm và xem thử bản đồ góc nhìn bên dưới, hoàn toàn chưa lưu vào hệ thống.
                  Nếu sau trải nghiệm này bạn thấy thoải mái và muốn đồng hành cùng dự án, bạn có
                  thể chọn xác nhận ngay bên dưới:
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting
                  ? "Đang xác nhận và lưu buổi khảo sát..."
                  : "Tôi thấy thoải mái & đồng ý tham gia dự án (ghi nhận buổi này)"}
              </button>
            </div>
          ) : isCompletedThisWeek ? (
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div className="text-xs sm:text-sm text-emerald-900">
                  <p className="font-semibold">
                    {hasRemainingQuestions
                      ? `Bạn đã ghi nhận ${answeredCount}/${totalQ} tình huống cuối tuần này!`
                      : "Bạn đã hoàn thành trọn vẹn khảo sát cuối tuần này!"}
                  </p>
                  <p className="text-emerald-700 mt-0.5">
                    Biểu đồ Radar và báo cáo cá nhân mới nhất đã được cập nhật bên dưới.
                  </p>
                </div>
              </div>
              {hasRemainingQuestions && (
                <button
                  type="button"
                  onClick={openSurveyAtFirstUnanswered}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition"
                >
                  <Sparkles className="h-4 w-4" />
                  Bổ sung thêm {remainingQuestionsCount} câu còn lại để báo cáo đầy đủ hơn
                </button>
              )}
              {(isOwnerPreview || data.ownerPreview?.active) && survey && !hasRemainingQuestions && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentIndex(0);
                    setInSurvey(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-amber-900 hover:bg-amber-100 transition"
                >
                  <Eye className="h-4 w-4" />
                  Xem thử giao diện từng câu hỏi ({totalQ} câu — chỉ đọc)
                </button>
              )}
            </div>
          ) : !survey && (isOwnerPreview || data.ownerPreview?.active) ? (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200/90 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed">
              <strong>Tuần {windowStatus.weekKey} chưa có bộ câu hỏi sẵn sàng cho {staff.name}.</strong>{" "}
              (Chế độ xem thử không tự động sinh đề mới để tránh thay đổi dữ liệu trên Google Sheets;
              bạn có thể sinh bộ câu hỏi tại mục <strong>Quản lý &amp; Kiểm duyệt</strong> trước khi xem thử.)
            </div>
          ) : (
            <div className="space-y-3">
              {participantValue?.weeklyMission ? (
                <WeeklyMissionCard mission={participantValue.weeklyMission} />
              ) : (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Bộ <strong>{totalQ} tình huống thực tế</strong> cá nhân hóa theo lộ trình phát triển
                  của bạn đã sẵn sàng. Không tính điểm đúng/sai — chỉ mất khoảng 6–8 phút thao tác một
                  chạm.
                </p>
              )}
              <button
                type="button"
                onClick={openSurveyAtFirstUnanswered}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 active:scale-[0.99] transition"
              >
                <Sparkles className="h-4 w-4" />
                {answeredCount > 0
                  ? `Tiếp tục bản nháp (${answeredCount}/${totalQ} câu)`
                  : `Bắt đầu khảo sát cuối tuần (${totalQ} câu)`}
              </button>
              <p className="text-center text-[11px] text-slate-500">
                Khoảng 6–8 phút chạm 1 tay • Tự động lưu nháp • Có thể bỏ qua bất kỳ câu nào
              </p>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
              <Clock className="h-5 w-5 shrink-0 text-teal-600 mt-0.5" />
              <div className="text-xs sm:text-sm text-slate-700 space-y-1">
                <p className="font-semibold text-slate-900">{windowStatus.nextOpenLabel}</p>
                <p className="text-slate-600">
                  Khung giờ mở cổng định kỳ: <strong>{windowStatus.windowLabel}</strong>. Trong tuần,
                  bạn có thể theo dõi Lộ trình triển khai cá nhân, Đánh giá cá nhân và Biểu đồ Radar
                  diễn tiến ngay bên dưới
                  {!staff.isExternal && (
                    <>
                      {" "}
                      hoặc đọc{" "}
                      <Link href="/magazine" className="font-semibold text-teal-700 underline">
                        Tập san Điều dưỡng
                      </Link>
                    </>
                  )}
                  .
                </p>
              </div>
            </div>
            <Link
              href={relaxGardenHref}
              className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200/90 bg-gradient-to-r from-teal-50/90 via-emerald-50/70 to-white px-4 py-3 hover:border-teal-400 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                  <Sprout className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900">
                    Góc Giải Lao 1 phút • Tưới Cây Năng Lực
                  </p>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    Thư giãn giữa ca với thẻ quẹt nhanh, ghép cặp thuật ngữ & nhận mẹo tra cứu hôm nay
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-teal-600 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        )}
      </div>

      {/* [QWEN3] Điểm chạm 2 (Vừa hoàn tất): Mẹo thực hành mang về tuần tới + Đóng góp tức thì */}
      {viewPhase === "just_completed" && (
        <>
          {participantValue && participantValue.practicalTakeaways.length > 0 && (
            <PracticalTakeawaysCard takeaways={participantValue.practicalTakeaways} />
          )}
          {participantValue?.immediateContribution && (
            <ImmediateContributionCard contribution={participantValue.immediateContribution} />
          )}
        </>
      )}

      {/* [QWEN3] Điểm chạm 3 (Trong tuần): Tác động thực tế từ kỳ trước + Mẹo thực hành áp dụng tuần này */}
      {viewPhase === "midweek" && (
        <>
          {participantValue?.collectiveImpact && (
            <CollectiveImpactCard
              impact={participantValue.collectiveImpact}
              teamReportHref={teamReportHref}
              emphasized
            />
          )}
          {participantValue && participantValue.practicalTakeaways.length > 0 && (
            <PracticalTakeawaysCard
              takeaways={participantValue.practicalTakeaways}
              compactHeading
            />
          )}
        </>
      )}

      {/* Biểu đồ Radar 6 trục & Báo cáo Cá nhân theo diễn tiến */}
      {viewPhase === "before_survey" &&
        (isOwnerPreview || data.ownerPreview?.active ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              Vị trí hiển thị <strong>Thẻ Bật nhắc lịch Web Push trên điện thoại</strong> của người
              tham gia (tạm khóa khi Chủ dự án xem thử để không gán nhầm thiết bị).
            </span>
          </div>
        ) : (
          <MobilePushReminderCard accessToken={accessToken} />
        ))}

      {activeReport ? (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Bản đồ Năng lực &amp; Báo cáo Cá nhân
              </h3>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                  activeReport.isPartial
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                {activeReport.isPartial
                  ? `Sơ bộ • ${activeReport.answeredCount}/${activeReport.totalQuestions} câu (${activeReport.coveredDomains.length}/6 miền)`
                  : `Đầy đủ ${activeReport.answeredCount}/${activeReport.totalQuestions} câu • 6/6 miền`}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {activeReport.isPartial
                ? "Bản đồ được dựng ngay từ những tình huống bạn đã chia sẻ — giúp bạn nhìn thấy kết quả bước đầu mà không cần chờ hoàn tất toàn bộ."
                : activeReport.prevRadar && (activeReport.referenceWeeksCount ?? 0) >= 2
                  ? `Đường nét liền là góc nhìn tuần hiện tại đối chiếu với mặt bằng chung tích lũy qua ${activeReport.referenceWeeksCount} kỳ bạn đã tham gia.`
                  : "Bức ảnh khởi điểm góc nhìn thực hành của bạn trên cả 6 miền năng lực. Từ kỳ thứ 2 trở đi sẽ hiển thị thêm lớp mặt bằng chung tích lũy để bạn dễ đối chiếu."}
            </p>
          </div>

          <CompetencyRadarChart
            current={activeReport.radar}
            previous={activeReport.prevRadar}
            previousLabel={
              activeReport.referenceWeeksCount && activeReport.referenceWeeksCount >= 2
                ? `Mặt bằng chung các tuần (${activeReport.referenceWeeksCount} kỳ)`
                : "Mặt bằng chung các tuần"
            }
            focusDomains={participantValue?.personalGapMirror?.priorityGapDomains || []}
            missingDomains={activeReport.missingDomains}
            mode="nurse"
          />

          {activeReport.highlights.length > 0 && (
            <div className="rounded-2xl bg-white/85 border border-slate-200/80 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-800">
                Tóm tắt Báo cáo Cá nhân từ dữ liệu hiện có
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm leading-relaxed text-slate-700 list-disc pl-4">
                {activeReport.highlights.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-teal-50/75 border border-teal-100 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
              <Sparkles className="h-4 w-4 text-teal-600" />
              Nhận xét phát triển cá nhân (AI Nội viện)
            </div>
            <p className="text-sm leading-relaxed text-slate-700">
              {activeReport.aiNarrativeNurse}
            </p>
          </div>

          {activeReport.sixExpertMentors &&
            activeReport.sixExpertMentors.mentors.length > 0 && (
              <PersonalMentorPanel
                guidance={activeReport.sixExpertMentors}
                staffId={staff.id}
                weekKey={activeReport.weekKey}
                accessToken={accessToken}
                isOwnerPreview={Boolean(isOwnerPreview || data.ownerPreview?.active)}
              />
            )}

          {activeReport.isPartial && activeReport.completionBenefitNote && (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200/90 p-4 space-y-2.5">
              <div className="text-xs font-bold text-amber-900">
                Hoàn thành đầy đủ để kết quả đánh giá sát thực &amp; trọn vẹn hơn
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-amber-950/90">
                {activeReport.completionBenefitNote}
              </p>
              {windowStatus.isOpen && hasRemainingQuestions && (
                <button
                  type="button"
                  onClick={openSurveyAtFirstUnanswered}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Làm tiếp {remainingQuestionsCount} tình huống còn lại
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="glass-card rounded-3xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            Chưa có dữ liệu Biểu đồ Radar cá nhân
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Chỉ cần trả lời từ 1 tình huống trở lên trong kỳ khảo sát cuối tuần, hệ thống sẽ khởi
            tạo ngay bản đồ Radar và báo cáo cá nhân theo những gì bạn đã chia sẻ.
          </p>
        </div>
      )}

      {/* [QWEN3] Điểm vững & Điểm nên bồi đắp ưu tiên (soi gương gap trực tiếp cho cá nhân) */}
      {participantValue?.personalGapMirror && (
        <PersonalGapMirrorCard mirror={participantValue.personalGapMirror} />
      )}

      {/* [QWEN3] Nhìn lại 2–3 tình huống đắt giá kỳ này (góc nhìn mở rộng từ chính bài vừa làm) */}
      {participantValue?.scenarioReflections && participantValue.scenarioReflections.length > 0 && (
        <ScenarioReflectionsCard reflections={participantValue.scenarioReflections} />
      )}

      {/* [QWEN3] Đường tiến bộ định tính qua từng tuần tham gia */}
      {participantValue?.progressJourney && (
        <PersonalProgressTimelineCard timeline={participantValue.progressJourney} />
      )}

      {/* [QWEN3] Hành trình đồng hành nhẹ nhàng + Hẹn gặp bạn cuối tuần tới */}
      {participantValue?.companionJourney && (
        <CompanionJourneyCard
          journey={participantValue.companionJourney}
          weeklyTimeline={personalRoadmap?.weeklyTimeline || []}
          showNextWeekInvitation={viewPhase !== "before_survey"}
        />
      )}

      {/* [QWEN3] Cầu nối Tác động Thực tế từ kỳ trước (ở trạng thái Chưa làm & Vừa làm xong) */}
      {viewPhase !== "midweek" && participantValue?.collectiveImpact && (
        <CollectiveImpactCard
          impact={participantValue.collectiveImpact}
          teamReportHref={teamReportHref}
        />
      )}

      {/* Thẻ nhắc lịch Web Push đặt gọn phía dưới ở trạng thái Vừa làm xong & Trong tuần */}
      {viewPhase !== "before_survey" &&
        (isOwnerPreview || data.ownerPreview?.active ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              Vị trí hiển thị <strong>Thẻ Bật nhắc lịch Web Push trên điện thoại</strong> của người
              tham gia (tạm khóa khi Chủ dự án xem thử để không gán nhầm thiết bị).
            </span>
          </div>
        ) : (
          <MobilePushReminderCard accessToken={accessToken} />
        ))}
    </div>
  );
}
