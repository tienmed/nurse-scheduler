"use client";

import { useState } from "react";
import { AlertTriangle, Ban, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { SKIP_REASON_CODES, SKIP_REASON_LABELS } from "@/lib/competency-skip-analytics";
import type { ExcludedBankScenarioItem, FlaggedSkippedQuestionAlert } from "@/lib/types";

interface Props {
  alerts: FlaggedSkippedQuestionAlert[];
  excludedScenarios?: ExcludedBankScenarioItem[];
  onUpdated: () => Promise<void> | void;
  onNotice: (message: string) => void;
}

/**
 * [QWEN3] Bảng cảnh báo & duyệt tay chất lượng câu hỏi từ tín hiệu bỏ qua chọn lọc
 * (dành riêng cho Chủ dự án trên Dashboard Quản lý).
 */
export function FlaggedSkippedQuestionsPanel({
  alerts,
  excludedScenarios = [],
  onUpdated,
  onNotice,
}: Props) {
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if ((!alerts || alerts.length === 0) && excludedScenarios.length === 0) {
    return null;
  }

  async function handleToggleExclude(scenario: string, exclude: boolean, scenarioKey: string) {
    try {
      setBusyKey(`ex-${scenarioKey}`);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "exclude_bank_scenario",
          scenario,
          exclude,
          reason: exclude ? "Chủ dự án loại khỏi ngân hàng do tín hiệu bỏ qua bất thường" : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể cập nhật trạng thái ngân hàng.");
      }
      onNotice(
        exclude
          ? "Đã loại tình huống khỏi ngân hàng khảo sát cho các tuần sau."
          : "Đã khôi phục tình huống trở lại ngân hàng khảo sát.",
      );
      await onUpdated();
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Lỗi cập nhật ngân hàng câu hỏi.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRewrite(item: FlaggedSkippedQuestionAlert) {
    const sample = item.sampleSurveyRefs[0];
    if (!sample) {
      onNotice("Không tìm thấy bản ghi khảo sát mẫu để viết lại câu hỏi này.");
      return;
    }
    try {
      setBusyKey(`rw-${item.scenarioKey}`);
      const note = `Câu hỏi bị cảnh báo bỏ qua: ${item.triggerReasons.join("; ")}. Hãy viết lại ngắn gọn, dễ hiểu và sát đúng thực tế vị trí ${item.positionName}.`;
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rewrite_flagged_skipped_question",
          surveyId: sample.surveyId,
          questionIndex: sample.questionIndex,
          note,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể viết lại câu hỏi.");
      }
      onNotice("Đã viết lại câu hỏi bằng AI nội viện và thẩm định qua Hội đồng CVI 6 chuyên gia.");
      await onUpdated();
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Lỗi viết lại câu hỏi.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="pt-3 border-t border-slate-200/70 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Kiểm định Chất lượng Câu hỏi từ Tín hiệu Bỏ qua ({alerts.length} cảnh báo)
          </p>
          <p className="text-[11px] text-slate-500">
            Tự động gắn cờ khi tỷ lệ bỏ qua chọn lọc &ge; 30% (&ge; 3 người gặp) hoặc &ge; 2 phản hồi &ldquo;Không đúng vị trí / Câu hỏi chưa rõ&rdquo;.
          </p>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((item) => {
            const isRewriting = busyKey === `rw-${item.scenarioKey}`;
            const isToggling = busyKey === `ex-${item.scenarioKey}`;
            const reasonParts = SKIP_REASON_CODES.filter(
              (code) => (item.reasonBreakdown?.[code] || 0) > 0,
            ).map((code) => `${SKIP_REASON_LABELS[code]}: ${item.reasonBreakdown[code]}`);

            return (
              <div
                key={item.scenarioKey}
                className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-teal-600 px-2 py-0.5 font-semibold text-white">
                      {item.domainCode}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-700 border border-slate-200">
                      {item.positionName}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                      Bỏ qua {Math.round(item.selectiveSkipRate * 100)}% ({item.selectiveSkipCount}/{item.encounteredCount})
                    </span>
                    {item.excludedFromBank && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                        Đã loại khỏi ngân hàng
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleRewrite(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      {isRewriting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      Viết lại (AI + CVI)
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() =>
                        handleToggleExclude(item.scenario, !item.excludedFromBank, item.scenarioKey)
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border disabled:opacity-50 ${
                        item.excludedFromBank
                          ? "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                          : "bg-white text-rose-700 border-rose-200 hover:bg-rose-50"
                      }`}
                    >
                      {isToggling ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : item.excludedFromBank ? (
                        <RotateCcw className="h-3 w-3" />
                      ) : (
                        <Ban className="h-3 w-3" />
                      )}
                      {item.excludedFromBank ? "Khôi phục" : "Loại khỏi ngân hàng"}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-800 leading-relaxed">{item.scenario}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-900">
                  <span className="font-semibold">Cờ kích hoạt: {item.triggerReasons.join(" · ")}</span>
                  {reasonParts.length > 0 && (
                    <span className="text-slate-600">Chi tiết chip: {reasonParts.join(" · ")}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {excludedScenarios.length > 0 && (
        <details className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs">
          <summary className="cursor-pointer font-semibold text-slate-700">
            Danh sách tình huống đã loại khỏi ngân hàng ({excludedScenarios.length})
          </summary>
          <div className="mt-2 space-y-1.5">
            {excludedScenarios.map((ex) => (
              <div
                key={ex.scenarioKey}
                className="flex items-start justify-between gap-2 rounded-lg bg-white border border-slate-200/70 px-2.5 py-1.5"
              >
                <span className="text-[11px] text-slate-700 leading-relaxed">{ex.scenario}</span>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleToggleExclude(ex.scenario, false, ex.scenarioKey)}
                  className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Khôi phục
                </button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
