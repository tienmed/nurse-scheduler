import {
  COMPETENCY_DOMAIN_CODES,
  computeRadarCoverageFromResponses,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

export interface CurrentWeekRadarOverride {
  weekKey: string;
  radar: CompetencyRadarScores;
  coveredDomains: CompetencyDomainCode[];
  answeredCount: number;
  totalQuestions: number;
  isCompleted: boolean;
}

export interface StaffMedianRadarReferenceResult {
  /** Đường tham chiếu trung vị tích lũy (chỉ trả về khi có >= 2 tuần hợp lệ) */
  medianRadar: CompetencyRadarScores | null;
  /** Tổng số tuần hợp lệ đã tham gia tính trung vị (bao gồm tuần hiện tại nếu hợp lệ) */
  referenceWeeksCount: number;
  /** Số tuần thực sự có dữ liệu trả lời cho từng trục */
  domainWeekCounts: Record<CompetencyDomainCode, number>;
}

const WEEK_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function computeMedianValue(values: number[]): number {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return 2;
  const mid = Math.floor(sorted.length / 2);
  const raw =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(raw.toFixed(2));
}

/**
 * [QWEN3] Tính Biểu đồ Radar tham chiếu bằng TRUNG VỊ TÍCH LŨY trên tất cả các tuần hợp lệ
 * (bao gồm cả tuần hiện tại):
 * - Chỉ đưa vào tính toán các tuần đã hoàn tất (completed) HOẶC có >= 50% câu trả lời
 *   (đồng bộ quy chuẩn [P0-OPS-27], tránh nhiễu từ bản nháp dở dang).
 * - Tính trung vị độc lập theo từng trục chỉ trên những tuần thực sự có câu trả lời cho trục đó
 *   (loại bỏ hoàn toàn giá trị fallback của miền bị bỏ trống).
 * - Chỉ trả về `medianRadar` khi có >= 2 tuần hợp lệ (tuần đầu tiên ẩn lớp tham chiếu để tránh trùng khít).
 */
export function computeStaffMedianReferenceRadar(params: {
  staffId: string;
  surveys: CompetencySurvey[];
  summaries: CompetencySummary[];
  responses: CompetencyResponse[];
  upToWeekKey?: string;
  currentWeekOverride?: CurrentWeekRadarOverride | null;
}): StaffMedianRadarReferenceResult {
  const { staffId, surveys, summaries, responses, upToWeekKey, currentWeekOverride } = params;

  const staffSurveys = surveys.filter(
    (s) => s.staffId === staffId && WEEK_KEY_REGEX.test(s.weekKey),
  );
  const staffSummaries = summaries.filter(
    (sm) => sm.staffId === staffId && WEEK_KEY_REGEX.test(sm.weekKey),
  );
  const staffResponses = responses.filter(
    (r) => r.staffId === staffId && WEEK_KEY_REGEX.test(r.weekKey),
  );

  const surveyByWeek = new Map<string, CompetencySurvey>();
  for (const sv of staffSurveys) {
    surveyByWeek.set(sv.weekKey, sv);
  }

  const summaryByWeek = new Map<string, CompetencySummary>();
  for (const sm of staffSummaries) {
    summaryByWeek.set(sm.weekKey, sm);
  }

  const responsesByWeek = new Map<string, CompetencyResponse[]>();
  for (const r of staffResponses) {
    const list = responsesByWeek.get(r.weekKey) || [];
    list.push(r);
    responsesByWeek.set(r.weekKey, list);
  }

  const allWeeks = new Set<string>([
    ...surveyByWeek.keys(),
    ...summaryByWeek.keys(),
    ...responsesByWeek.keys(),
  ]);
  if (currentWeekOverride && WEEK_KEY_REGEX.test(currentWeekOverride.weekKey)) {
    allWeeks.add(currentWeekOverride.weekKey);
  }

  const orderedWeeks = Array.from(allWeeks)
    .filter((wk) => !upToWeekKey || wk <= upToWeekKey)
    .sort((a, b) => a.localeCompare(b));

  const domainSamples: Record<CompetencyDomainCode, number[]> = {
    C1: [],
    C2: [],
    C3: [],
    P1: [],
    P2: [],
    P3: [],
  };

  let referenceWeeksCount = 0;

  for (const wk of orderedWeeks) {
    if (currentWeekOverride && currentWeekOverride.weekKey === wk) {
      const safeTotal = Math.max(currentWeekOverride.totalQuestions, 1);
      const ratio = currentWeekOverride.answeredCount / safeTotal;
      const isEligible = currentWeekOverride.isCompleted || ratio >= 0.5;
      if (!isEligible || currentWeekOverride.coveredDomains.length === 0) continue;

      referenceWeeksCount += 1;
      for (const code of currentWeekOverride.coveredDomains) {
        const val = Number(currentWeekOverride.radar[code]);
        if (Number.isFinite(val) && val > 0) {
          domainSamples[code].push(val);
        }
      }
      continue;
    }

    const sv = surveyByWeek.get(wk);
    const sm = summaryByWeek.get(wk);
    const weekResponses = responsesByWeek.get(wk) || [];

    const totalQuestions = Math.max(sv?.questions.length || 24, 1);
    const uniqueQuestionCount = new Set(weekResponses.map((r) => r.questionIndex)).size;
    const isCompleted = Boolean(sm) || sv?.status === "completed";
    const ratio = uniqueQuestionCount / totalQuestions;
    const isEligible = isCompleted || (uniqueQuestionCount > 0 && ratio >= 0.5);

    if (!isEligible) continue;

    if (weekResponses.length > 0) {
      const coverage = computeRadarCoverageFromResponses(weekResponses, null);
      if (coverage.coveredDomains.length === 0) continue;
      referenceWeeksCount += 1;
      for (const code of coverage.coveredDomains) {
        const val = Number(coverage.radar[code]);
        if (Number.isFinite(val) && val > 0) {
          domainSamples[code].push(val);
        }
      }
    } else if (sm) {
      // Dữ liệu summary cũ chưa lưu responses chi tiết: dùng đủ 6 trục từ summary
      referenceWeeksCount += 1;
      for (const code of COMPETENCY_DOMAIN_CODES) {
        const val = Number(sm.radar[code]);
        if (Number.isFinite(val) && val > 0) {
          domainSamples[code].push(val);
        }
      }
    }
  }

  const domainWeekCounts: Record<CompetencyDomainCode, number> = {
    C1: domainSamples.C1.length,
    C2: domainSamples.C2.length,
    C3: domainSamples.C3.length,
    P1: domainSamples.P1.length,
    P2: domainSamples.P2.length,
    P3: domainSamples.P3.length,
  };

  if (referenceWeeksCount < 2) {
    return {
      medianRadar: null,
      referenceWeeksCount,
      domainWeekCounts,
    };
  }

  const fallbackRadar =
    currentWeekOverride?.radar ||
    staffSummaries.sort((a, b) => b.weekKey.localeCompare(a.weekKey))[0]?.radar ||
    null;

  const medianRadar: CompetencyRadarScores = {
    C1:
      domainSamples.C1.length > 0
        ? computeMedianValue(domainSamples.C1)
        : Number(fallbackRadar?.C1 ?? 2),
    C2:
      domainSamples.C2.length > 0
        ? computeMedianValue(domainSamples.C2)
        : Number(fallbackRadar?.C2 ?? 2),
    C3:
      domainSamples.C3.length > 0
        ? computeMedianValue(domainSamples.C3)
        : Number(fallbackRadar?.C3 ?? 2),
    P1:
      domainSamples.P1.length > 0
        ? computeMedianValue(domainSamples.P1)
        : Number(fallbackRadar?.P1 ?? 2),
    P2:
      domainSamples.P2.length > 0
        ? computeMedianValue(domainSamples.P2)
        : Number(fallbackRadar?.P2 ?? 2),
    P3:
      domainSamples.P3.length > 0
        ? computeMedianValue(domainSamples.P3)
        : Number(fallbackRadar?.P3 ?? 2),
  };

  return {
    medianRadar,
    referenceWeeksCount,
    domainWeekCounts,
  };
}
