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
  Loader2,
  Sparkles,
} from "lucide-react";
import { CompetencyRadarChart } from "@/components/competency/radar-chart";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  PublicCompetencyQuestion,
} from "@/lib/types";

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
  };
  survey: {
    id: string;
    weekKey: string;
    status: string;
    totalQuestions: number;
    questions: PublicCompetencyQuestion[];
  } | null;
  savedAnswers: Record<number, string>;
  accessMode?: "official" | "trial";
  consentGroup?: "accepted" | "pending" | "declined";
  latestSummary: {
    weekKey: string;
    radar: CompetencyRadarScores;
    prevRadar: CompetencyRadarScores | null;
    aiNarrativeNurse: string;
    completedAt: string;
  } | null;
  completedWeeksCount: number;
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
export function MobileSurveyRunner({ accessToken }: { accessToken?: string } = {}) {
  const [data, setData] = useState<SurveyApiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inSurvey, setInSurvey] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [anonymousFeedback, setAnonymousFeedback] = useState("");
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [trialNotRecorded, setTrialNotRecorded] = useState(false);

  const surveyEndpoint = accessToken
    ? `/api/competency/survey?t=${encodeURIComponent(accessToken)}`
    : "/api/competency/survey";

  async function fetchSurvey() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(surveyEndpoint, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể tải dữ liệu khảo sát.");
      }
      setData(json);
      setAnswers(json.savedAnswers || {});

      // Nếu đang làm dở thì nhảy tới câu chưa chọn đầu tiên
      if (json.survey && json.survey.status === "in_progress") {
        const firstUnanswered = json.survey.questions.findIndex(
          (q: PublicCompetencyQuestion) => !json.savedAnswers?.[q.index],
        );
        if (firstUnanswered >= 0) setCurrentIndex(firstUnanswered);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSurvey();
  }, []);

  async function handleSelectOption(questionIndex: number, optionId: string) {
    if (!data?.survey) return;
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionId }));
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

  async function handleSubmit(optInOfficial = false) {
    if (!data?.survey) return;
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
              completedWeeksCount: json.completedWeeksCount,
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

  const { windowStatus, staff, survey, latestSummary, completedWeeksCount } = data;
  const answeredCount = Object.keys(answers).length;
  const totalQ = survey?.totalQuestions || 24;
  const isCompletedThisWeek = survey?.status === "completed";

  // GIAO DIỆN LÀM BÀI KHẢO SÁT NÚT KHỐI (1 CÂU / MÀN HÌNH)
  if (inSurvey && survey && windowStatus.isOpen && !isCompletedThisWeek) {
    const q = survey.questions[currentIndex];
    const selectedId = answers[q.index];
    const progressPct = Math.round(((currentIndex + 1) / survey.questions.length) * 100);
    const isLast = currentIndex === survey.questions.length - 1;

    return (
      <div className="space-y-4">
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
              onClick={() => setInSurvey(false)}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-teal-700"
            >
              <ChevronLeft className="h-4 w-4" />
              Lưu nháp & Quay lại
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
              {SCOPE_LABELS[q.positionScope]} • {q.positionName}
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
              {q.scenario}
            </p>
            <p className="text-sm font-semibold text-teal-800">{q.prompt}</p>
            <div className="rounded-xl border border-teal-100 bg-teal-50/70 px-3 py-2 text-xs text-teal-900 flex items-start gap-2">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span>
                <strong className="font-semibold">Căn cứ chuyên môn của tình huống:</strong>{" "}
                {q.sourceRef}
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
                    <span className="break-words">{opt.text}</span>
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
            <p className="text-xs text-slate-600">
              Vị trí chính: <strong className="text-slate-800">{staff.primaryPositionName}</strong>
              {staff.totalHours > 0 ? ` • ${staff.totalHours} giờ tích lũy` : ""}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${
              windowStatus.isOpen
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {windowStatus.isOpen ? "Đang mở cổng" : "Ngoài khung giờ"}
          </span>
        </div>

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
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-4 flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
              <div className="text-xs sm:text-sm text-emerald-900">
                <p className="font-semibold">Bạn đã hoàn thành khảo sát cuối tuần này!</p>
                <p className="text-emerald-700 mt-0.5">
                  Biểu đồ Radar và nhận xét diễn tiến mới nhất đã được cập nhật bên dưới.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Bộ <strong>{totalQ} tình huống thực tế</strong> dành riêng cho vị trí{" "}
                <strong>{staff.primaryPositionName}</strong> và các khu vực lân cận đã sẵn sàng.
                Không tính điểm đúng/sai — chỉ mất khoảng 6–8 phút thao tác một chạm.
              </p>
              <button
                type="button"
                onClick={() => setInSurvey(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 active:scale-[0.99] transition"
              >
                <Sparkles className="h-4 w-4" />
                {answeredCount > 0
                  ? `Tiếp tục bản nháp (${answeredCount}/${totalQ} câu)`
                  : `Bắt đầu khảo sát cuối tuần (${totalQ} câu)`}
              </button>
            </div>
          )
        ) : (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
            <Clock className="h-5 w-5 shrink-0 text-teal-600 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">{windowStatus.nextOpenLabel}</p>
              <p className="text-slate-600">
                Khung giờ mở cổng định kỳ: <strong>{windowStatus.windowLabel}</strong>. Trong tuần,
                bạn có thể xem lại Biểu đồ Radar diễn tiến và đọc{" "}
                <Link href="/magazine" className="font-semibold text-teal-700 underline">
                  Tập san Điều dưỡng
                </Link>{" "}
                bên dưới.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Biểu đồ Radar 6 trục & Nhận xét diễn tiến theo thời gian */}
      {latestSummary ? (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              Bản đồ Năng lực Theo Diễn tiến
            </h3>
            <p className="text-xs text-slate-500">
              {completedWeeksCount > 1
                ? `Tổng hợp qua ${completedWeeksCount} kỳ cuối tuần — đường nét liền thể hiện sự mở rộng góc nhìn hiện tại so với giai đoạn trước.`
                : "Bức ảnh khởi điểm góc nhìn thực hành của bạn. Từ kỳ sau sẽ hiển thị thêm lớp đối chiếu theo thời gian."}
            </p>
          </div>

          <CompetencyRadarChart
            current={latestSummary.radar}
            previous={latestSummary.prevRadar}
            mode="nurse"
          />

          <div className="rounded-2xl bg-teal-50/75 border border-teal-100 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
              <Sparkles className="h-4 w-4 text-teal-600" />
              Nhận xét phát triển theo thời gian (AI Nội viện)
            </div>
            <p className="text-sm leading-relaxed text-slate-700">
              {latestSummary.aiNarrativeNurse}
            </p>
          </div>
        </div>
      ) : (
        <div className="glass-card rounded-3xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            Chưa có dữ liệu Biểu đồ Radar cá nhân
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Hoàn thành kỳ khảo sát cuối tuần đầu tiên để khởi tạo bản đồ 6 miền năng lực và nhận
            nhận xét diễn tiến cá nhân hóa từ AI nội viện.
          </p>
        </div>
      )}
    </div>
  );
}
