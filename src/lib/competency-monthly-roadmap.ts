/**
 * [QWEN3] Lộ trình Chiến lược Nhân sự theo Tháng (Chu kỳ 4 đợt khảo sát).
 * Module thuần (pure, 0đ token AI) gom dữ liệu tối đa 4 đợt khảo sát trong tháng,
 * phân nhóm chiến lược nhân sự (EBP Mentor / Mở rộng phạm vi / Bồi đắp nền tảng),
 * đề xuất nâng tầng targetTier và lập kế hoạch 4 đợt cho tháng tiếp theo.
 */

import {
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  classifyPositionGroup,
  isStrategicResponse,
  type PositionGroupKey,
} from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  CompetencyTier,
} from "@/lib/types";

export type MonthlyStrategyGroupKey =
  | "ebp_mentor_ready"
  | "cross_expansion_ready"
  | "foundation_support";

export interface MonthlyStaffHint {
  id: string;
  name: string;
  primaryPositionName?: string;
}

export interface MonthlyCycleSnapshot {
  cycleNumber: 1 | 2 | 3 | 4;
  weekKey: string | null;
  weekLabelVn: string;
  status: "completed" | "in_progress" | "planned";
  totalSurveys: number;
  participatedCount: number;
  completedCount: number;
  participationRate: number;
  avgBenner: number | null;
  domainAverages: Record<CompetencyDomainCode, number | null>;
  domainCoverageCount: number;
}

export interface MonthlyDomainOverview {
  code: CompetencyDomainCode;
  shortLabel: string;
  fullLabel: string;
  avgScore: number | null;
  firstCycleAvg: number | null;
  lastCycleAvg: number | null;
  delta: number | null;
  sampleCount: number;
}

export interface MonthlyStaffStrategyItem {
  staffId: string;
  staffName: string;
  primaryPositionName: string;
  primaryGroup: PositionGroupKey;
  cyclesParticipated: number;
  cyclesCompleted: number;
  avgBenner: number | null;
  primaryAvgBenner: number | null;
  crossAvgBenner: number | null;
  bennerTrend: number | null;
  weakDomains: CompetencyDomainCode[];
  strongDomains: CompetencyDomainCode[];
  strategyGroup: MonthlyStrategyGroupKey;
  currentTier: CompetencyTier;
  recommendedNextTier: CompetencyTier;
  suggestedExpansionPositions: string[];
  actionNote: string;
}

export interface NextMonthCyclePlan {
  cycleNumber: 1 | 2 | 3 | 4;
  weekKey: string;
  weekLabelVn: string;
  title: string;
  objective: string;
  focusDomains: CompetencyDomainCode[];
  targetGroups: string[];
  deliverables: string[];
}

export interface MonthlyStrategyRoadmap {
  monthKey: string;
  monthLabelVn: string;
  nextMonthKey: string;
  nextMonthLabelVn: string;
  completedCycles: number;
  totalPlannedCycles: 4;
  cycles: MonthlyCycleSnapshot[];
  overallParticipationRate: number;
  overallAvgBenner: number | null;
  bennerDeltaCycle1ToLatest: number | null;
  domainCoverageRate: number;
  domains: MonthlyDomainOverview[];
  strongestDomains: MonthlyDomainOverview[];
  priorityDomains: MonthlyDomainOverview[];
  groups: Record<MonthlyStrategyGroupKey, MonthlyStaffStrategyItem[]>;
  staffItems: MonthlyStaffStrategyItem[];
  nextMonthPlan: NextMonthCyclePlan[];
  generatedAtIso: string;
}

export interface BuildMonthlyStrategyRoadmapParams {
  monthKey: string;
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  summaries: CompetencySummary[];
  staffList?: MonthlyStaffHint[];
  now?: Date;
}

const SAFE_EXPANSION_SUGGESTIONS: Record<PositionGroupKey, string[]> = {
  tiep_nhan: ["Khám sức khỏe định kỳ", "Điều phối CSKH trước khám"],
  sinh_hieu: ["Phòng cấp cứu", "Đo ECG"],
  phong_kham: ["Phòng thủ thuật", "Phòng khám chuyên khoa cùng cụm"],
  thu_thuat: ["Phòng khám chuyên khoa cùng cụm", "Phòng cấp cứu"],
  sieu_am: ["Đo ECG", "Đo sinh hiệu"],
  ecg: ["Đo sinh hiệu", "Phòng siêu âm"],
  noi_soi_tmh: ["Phòng khám chuyên khoa cùng cụm", "Phòng thủ thuật"],
  cap_cuu: ["Đo sinh hiệu", "Phòng thủ thuật"],
  ksk: ["Tiếp nhận", "Đo sinh hiệu"],
  khnv: ["Giám sát chất lượng SYT v2.0 & BHYT liên khu vực"],
  dieu_duong_tong_quat: [],
  san_phu: [],
  // [QWEN3] Mở rộng định hướng cho Khu Thanh trùng
  thanh_trung: ["Phòng Thủ thuật / RHM", "Phòng Nội soi TMH", "Giám sát KSNK – TKTT cùng KHNV"],
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((acc, v) => acc + v, 0);
  return total / values.length;
}

export function isValidMonthKey(monthKey: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey);
}

/**
 * [QWEN3] Xác định tháng khảo sát (YYYY-MM) từ weekKey (Thứ Hai đầu tuần)
 * theo ngày mở cổng khảo sát cuối tuần (Thứ Bảy = weekKey + 5 ngày).
 * Ví dụ: tuần 2026-11-30 mở cổng Thứ Bảy 05/12/2026 → thuộc tháng 2026-12.
 */
export function getSurveyMonthKeyForWeek(weekKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const base = new Date(Date.UTC(year, month - 1, day));
  if (
    base.getUTCFullYear() !== year ||
    base.getUTCMonth() !== month - 1 ||
    base.getUTCDate() !== day
  ) {
    return null;
  }
  const saturday = new Date(Date.UTC(year, month - 1, day + 5));
  const mk = `${saturday.getUTCFullYear()}-${String(saturday.getUTCMonth() + 1).padStart(2, "0")}`;
  return isValidMonthKey(mk) ? mk : null;
}

export function formatMonthKeyVn(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  return `Tháng ${match[2]}/${match[1]}`;
}

function formatIsoDateVn(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getNextMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month === 12) return `${year + 1}-01`;
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function getCurrentVietnamMonthKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value || String(now.getUTCFullYear());
  const month = parts.find((p) => p.type === "month")?.value || String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * [QWEN3] Liệt kê danh sách các tháng khả dụng (YYYY-MM, giảm dần mới nhất trước)
 * dựa trên weekKey trong surveys, responses và summaries.
 */
export function listAvailableRoadmapMonths(params: {
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  summaries: CompetencySummary[];
  now?: Date;
}): string[] {
  const set = new Set<string>();
  const collect = (weekKey?: string) => {
    if (!weekKey) return;
    const mk = getSurveyMonthKeyForWeek(weekKey);
    if (mk) set.add(mk);
  };
  for (const s of params.surveys) collect(s.weekKey);
  for (const r of params.responses) collect(r.weekKey);
  for (const sm of params.summaries) collect(sm.weekKey);

  const currentMonth = getCurrentVietnamMonthKey(params.now);
  set.add(currentMonth);

  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * [QWEN3] Lấy 4 ngày Thứ Hai có Thứ Bảy mở cổng khảo sát nằm trong tháng (chuẩn tuần Thứ Hai VN).
 */
function getFourMondaysOfMonth(monthKey: string): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]); // 1..12
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const dayOfWeek = firstDay.getUTCDay(); // 0=CN, 1=T2..6=T7
  const offsetToSaturday = (6 - dayOfWeek + 7) % 7;
  const firstMondayDate = 1 + offsetToSaturday - 5;

  const mondays: string[] = [];
  for (let i = 0; i < 4; i++) {
    const dt = new Date(Date.UTC(year, month - 1, firstMondayDate + i * 7));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    mondays.push(`${y}-${m}-${d}`);
  }
  return mondays;
}

function inferTierFromBenner(avgBenner: number | null): CompetencyTier {
  if (avgBenner === null || avgBenner < 2.2) return 1;
  if (avgBenner < 3.0) return 2;
  if (avgBenner < 3.8) return 3;
  return 4;
}

function buildNextMonthPlan(params: {
  nextMonthKey: string;
  priorityDomains: MonthlyDomainOverview[];
  strongestDomains: MonthlyDomainOverview[];
  mentorCount: number;
  crossReadyCount: number;
  foundationCount: number;
}): NextMonthCyclePlan[] {
  const mondays = getFourMondaysOfMonth(params.nextMonthKey);
  const priorityCodes: CompetencyDomainCode[] =
    params.priorityDomains.length > 0
      ? params.priorityDomains.map((d) => d.code)
      : ["P1", "P3"];
  const priorityLabels = priorityCodes
    .map((c) => `${c} (${COMPETENCY_DOMAINS[c].shortLabel})`)
    .join(" và ");
  const strongLabels =
    params.strongestDomains.length > 0
      ? params.strongestDomains.map((d) => `${d.code} (${COMPETENCY_DOMAINS[d.code].shortLabel})`).join(", ")
      : "các miền nền tảng";

  const w1 = mondays[0] || `${params.nextMonthKey}-01`;
  const w2 = mondays[1] || `${params.nextMonthKey}-08`;
  const w3 = mondays[2] || `${params.nextMonthKey}-15`;
  const w4 = mondays[3] || `${params.nextMonthKey}-22`;

  return [
    {
      cycleNumber: 1,
      weekKey: w1,
      weekLabelVn: formatIsoDateVn(w1),
      title: "Đợt 1 — Củng cố nền tảng & Lấp khoảng trống ưu tiên",
      objective: `Tập trung củng cố ${priorityLabels} cho nhóm cần bồi đắp (${params.foundationCount} nhân sự) và rà soát lại các tình huống thực tế còn bỏ trống của tháng trước.`,
      focusDomains: priorityCodes,
      targetGroups: ["Nhóm cần bồi đắp nền tảng & Đồng hành 1-1", "Toàn bộ điều dưỡng nội bộ"],
      deliverables: [
        `Ưu tiên 40% câu hỏi Tầng 1–2 cho 2 miền ${priorityLabels}`,
        "Bám sát Tập san Điều dưỡng & rút kinh nghiệm sự cố thực tế tại từng khu vực",
        "Kèm cặp 1-1 theo bảng kiểm vị trí chính, giữ giọng điệu khích lệ",
      ],
    },
    {
      cycleNumber: 2,
      weekKey: w2,
      weekLabelVn: formatIsoDateVn(w2),
      title: "Đợt 2 — Thực hành EBP & An toàn chuyên sâu theo vị trí chính",
      objective: `Đẩy chiều sâu chuyên môn (Tầng 2–3) tại vị trí chính, phát huy thế mạnh ${strongLabels} và kích hoạt vai trò EBP Mentor (${params.mentorCount} nhân sự nòng cốt).`,
      focusDomains: ["P1", "P3", "C3"],
      targetGroups: ["Nhóm Nòng cốt & EBP Mentor tiềm năng", "Toàn bộ các vị trí lâm sàng"],
      deliverables: [
        "Lồng ghép tình huống an toàn người bệnh (IPSG), KSNK và phản vệ TT 51/2017",
        "Giao nhóm EBP Mentor tham gia góp ý tình huống thực chiến & kèm người mới vào làm",
        "Kiểm tra độ vững quy trình BHYT (QĐ 130) cho điều dưỡng nội bộ",
      ],
    },
    {
      cycleNumber: 3,
      weekKey: w3,
      weekLabelVn: formatIsoDateVn(w3),
      title: "Đợt 3 — Khảo sát chéo vị trí tiềm năng (Tầng 1–2 an toàn)",
      objective: `Đánh giá độ thích ứng đa vị trí cho nhóm sẵn sàng mở rộng phạm vi (${params.crossReadyCount} nhân sự) qua tình huống Tầng 1–2 đúng ranh giới nghiệp vụ.`,
      focusDomains: ["P2", "C2", "C1"],
      targetGroups: ["Nhóm Sẵn sàng mở rộng phạm vi / Đào tạo chéo", "Các cụm phòng khám lân cận"],
      deliverables: [
        "Lồng 2 câu khảo sát chéo Tầng 1–2 ở vị trí tiềm năng cùng cụm khu vực",
        "Đo khả năng phối hợp bàn giao SBAR và hỗ trợ quá tải liên phòng",
        "Ghi nhận nguyện vọng đào tạo chéo làm căn cứ điều phối lịch tháng sau",
      ],
    },
    {
      cycleNumber: 4,
      weekKey: w4,
      weekLabelVn: formatIsoDateVn(w4),
      title: "Đợt 4 — Tổng hợp tiến bộ cuối tháng & Rà soát nâng tầng",
      objective:
        "Đánh giá tổng hợp tiến bộ sau 4 đợt, chốt danh sách nâng tầng targetTier (1→4) và cập nhật đội ngũ EBP Mentor cho chu kỳ tháng kế tiếp.",
      focusDomains: ["C1", "C2", "C3", "P1", "P2", "P3"],
      targetGroups: ["Toàn bộ đội ngũ điều dưỡng", "Chủ dự án & Quản lý chuyên môn"],
      deliverables: [
        "Đối chiếu xu hướng Radar 6 miền từ Đợt 1 → Đợt 4",
        "Cập nhật targetTier từng nhân sự & danh sách EBP Mentor chính thức",
        "Chốt trọng tâm 2 miền ưu tiên cho kế hoạch 4 đợt tháng tiếp theo",
      ],
    },
  ];
}

/**
 * [QWEN3] Xây dựng Lộ trình Chiến lược theo Tháng (4 đợt khảo sát).
 */
export function buildMonthlyStrategyRoadmap(
  params: BuildMonthlyStrategyRoadmapParams,
): MonthlyStrategyRoadmap {
  const monthKey = isValidMonthKey(params.monthKey)
    ? params.monthKey
    : getCurrentVietnamMonthKey(params.now);
  const nextMonthKey = getNextMonthKey(monthKey);

  // 1. Gom các weekKey có ngày mở cổng khảo sát (Thứ Bảy) thuộc tháng này (tối đa 4 đợt tăng dần)
  const weekSet = new Set<string>();
  const belongsToMonth = (wk: string) => getSurveyMonthKeyForWeek(wk) === monthKey;
  for (const s of params.surveys) {
    if (belongsToMonth(s.weekKey)) weekSet.add(s.weekKey);
  }
  for (const r of params.responses) {
    if (belongsToMonth(r.weekKey)) weekSet.add(r.weekKey);
  }
  for (const sm of params.summaries) {
    if (belongsToMonth(sm.weekKey)) weekSet.add(sm.weekKey);
  }

  const monthWeekKeys = Array.from(weekSet)
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 4);

  const monthWeekSet = new Set(monthWeekKeys);
  const monthSurveys = params.surveys.filter((s) => monthWeekSet.has(s.weekKey));
  const monthResponses = params.responses.filter(
    (r) => monthWeekSet.has(r.weekKey) && !isStrategicResponse(r),
  );
  const monthSummaries = params.summaries.filter((sm) => monthWeekSet.has(sm.weekKey));

  // Index phụ trợ
  const surveysByWeek = new Map<string, CompetencySurvey[]>();
  const responsesByWeek = new Map<string, CompetencyResponse[]>();
  const summariesByWeek = new Map<string, CompetencySummary[]>();

  for (const s of monthSurveys) {
    const arr = surveysByWeek.get(s.weekKey) || [];
    arr.push(s);
    surveysByWeek.set(s.weekKey, arr);
  }
  for (const r of monthResponses) {
    const arr = responsesByWeek.get(r.weekKey) || [];
    arr.push(r);
    responsesByWeek.set(r.weekKey, arr);
  }
  for (const sm of monthSummaries) {
    const arr = summariesByWeek.get(sm.weekKey) || [];
    arr.push(sm);
    summariesByWeek.set(sm.weekKey, arr);
  }

  // 2. Xây dựng 4 đợt (Đợt 1 → Đợt 4)
  const cycles: MonthlyCycleSnapshot[] = ([1, 2, 3, 4] as const).map((cycleNumber) => {
    const weekKey = monthWeekKeys[cycleNumber - 1] || null;
    if (!weekKey) {
      return {
        cycleNumber,
        weekKey: null,
        weekLabelVn: "Chưa triển khai",
        status: "planned",
        totalSurveys: 0,
        participatedCount: 0,
        completedCount: 0,
        participationRate: 0,
        avgBenner: null,
        domainAverages: {
          C1: null,
          C2: null,
          C3: null,
          P1: null,
          P2: null,
          P3: null,
        },
        domainCoverageCount: 0,
      };
    }

    const wSurveys = surveysByWeek.get(weekKey) || [];
    const wResponses = responsesByWeek.get(weekKey) || [];
    const wSummaries = summariesByWeek.get(weekKey) || [];

    const respondedStaffIds = new Set(wResponses.map((r) => r.staffId));
    const summaryStaffIds = new Set(wSummaries.map((sm) => sm.staffId));

    const allStaffInWeek = new Set<string>([
      ...wSurveys.map((s) => s.staffId),
      ...respondedStaffIds,
      ...summaryStaffIds,
    ]);

    let completedCount = 0;
    let participatedCount = 0;
    for (const staffId of allStaffInWeek) {
      const survey = wSurveys.find((s) => s.staffId === staffId);
      const hasResponses = respondedStaffIds.has(staffId);
      const hasSummary = summaryStaffIds.has(staffId);
      const isCompleted = survey?.status === "completed" || hasSummary;
      const isParticipated =
        isCompleted || survey?.status === "in_progress" || hasResponses;
      if (isCompleted) completedCount += 1;
      if (isParticipated) participatedCount += 1;
    }

    const totalSurveys = allStaffInWeek.size;
    const participationRate =
      totalSurveys > 0 ? round1((participatedCount / totalSurveys) * 100) : 0;

    // Điểm theo miền trong đợt
    const domainValues: Record<CompetencyDomainCode, number[]> = {
      C1: [],
      C2: [],
      C3: [],
      P1: [],
      P2: [],
      P3: [],
    };

    if (wResponses.length > 0) {
      for (const r of wResponses) {
        if (domainValues[r.domainCode]) {
          domainValues[r.domainCode].push(r.bennerLevel);
        }
      }
      // Bổ sung từ summary cho những người chỉ có summary mà không có response chi tiết
      for (const sm of wSummaries) {
        if (respondedStaffIds.has(sm.staffId)) continue;
        for (const code of COMPETENCY_DOMAIN_CODES) {
          const score = sm.radar?.[code];
          if (typeof score === "number" && score > 0) {
            domainValues[code].push(score);
          }
        }
      }
    } else {
      for (const sm of wSummaries) {
        for (const code of COMPETENCY_DOMAIN_CODES) {
          const score = sm.radar?.[code];
          if (typeof score === "number" && score > 0) {
            domainValues[code].push(score);
          }
        }
      }
    }

    const domainAverages: Record<CompetencyDomainCode, number | null> = {
      C1: null,
      C2: null,
      C3: null,
      P1: null,
      P2: null,
      P3: null,
    };
    const validDomainScores: number[] = [];
    for (const code of COMPETENCY_DOMAIN_CODES) {
      const m = mean(domainValues[code]);
      if (m !== null) {
        domainAverages[code] = round2(m);
        validDomainScores.push(m);
      }
    }

    const avgBenner = validDomainScores.length > 0 ? round2(mean(validDomainScores)!) : null;
    const status: MonthlyCycleSnapshot["status"] =
      completedCount > 0
        ? "completed"
        : participatedCount > 0 || totalSurveys > 0
          ? "in_progress"
          : "planned";

    return {
      cycleNumber,
      weekKey,
      weekLabelVn: formatIsoDateVn(weekKey),
      status,
      totalSurveys,
      participatedCount,
      completedCount,
      participationRate,
      avgBenner,
      domainAverages,
      domainCoverageCount: validDomainScores.length,
    };
  });

  const activeCycles = cycles.filter((c) => c.weekKey !== null);
  const completedCycles = cycles.filter((c) => c.status === "completed").length;

  const totalSurveySlots = activeCycles.reduce((acc, c) => acc + c.totalSurveys, 0);
  const totalParticipatedSlots = activeCycles.reduce((acc, c) => acc + c.participatedCount, 0);
  const overallParticipationRate =
    totalSurveySlots > 0 ? round1((totalParticipatedSlots / totalSurveySlots) * 100) : 0;

  // 3. Tổng hợp 6 miền năng lực qua 4 đợt
  const domains: MonthlyDomainOverview[] = COMPETENCY_DOMAIN_CODES.map((code) => {
    const cycleScores = cycles
      .map((c) => c.domainAverages[code])
      .filter((v): v is number => v !== null);
    const firstCycleAvg = cycleScores.length > 0 ? cycleScores[0] : null;
    const lastCycleAvg = cycleScores.length > 0 ? cycleScores[cycleScores.length - 1] : null;
    const avgScore = cycleScores.length > 0 ? round2(mean(cycleScores)!) : null;
    const delta =
      firstCycleAvg !== null && lastCycleAvg !== null && cycleScores.length >= 2
        ? round2(lastCycleAvg - firstCycleAvg)
        : null;

    const sampleCount = monthResponses.filter((r) => r.domainCode === code).length +
      monthSummaries.filter((sm) => (sm.radar?.[code] ?? 0) > 0).length;

    return {
      code,
      shortLabel: COMPETENCY_DOMAINS[code].shortLabel,
      fullLabel: COMPETENCY_DOMAINS[code].fullLabel,
      avgScore,
      firstCycleAvg,
      lastCycleAvg,
      delta,
      sampleCount,
    };
  });

  const scoredDomains = domains.filter((d) => d.avgScore !== null);
  const domainCoverageRate = round1((scoredDomains.length / COMPETENCY_DOMAIN_CODES.length) * 100);

  const strongestDomains = [...scoredDomains]
    .sort((a, b) => (b.avgScore ?? 0) - (a.avgScore ?? 0))
    .slice(0, 2);
  const priorityDomains = [...scoredDomains]
    .sort((a, b) => (a.avgScore ?? 0) - (b.avgScore ?? 0))
    .slice(0, 2);

  const cyclesWithBenner = cycles
    .map((c) => c.avgBenner)
    .filter((v): v is number => v !== null);
  const overallAvgBenner =
    cyclesWithBenner.length > 0 ? round2(mean(cyclesWithBenner)!) : null;
  const bennerDeltaCycle1ToLatest =
    cyclesWithBenner.length >= 2
      ? round2(cyclesWithBenner[cyclesWithBenner.length - 1] - cyclesWithBenner[0])
      : null;

  // 4. Phân nhóm chiến lược từng nhân sự trong tháng
  const staffMetaMap = new Map<string, { name: string; primaryPositionName: string }>();
  for (const st of params.staffList || []) {
    staffMetaMap.set(st.id, {
      name: st.name,
      primaryPositionName: st.primaryPositionName || "Chưa phân vị trí",
    });
  }
  for (const s of monthSurveys) {
    const existing = staffMetaMap.get(s.staffId);
    staffMetaMap.set(s.staffId, {
      name: s.staffName || existing?.name || s.staffId,
      primaryPositionName: s.primaryPositionName || existing?.primaryPositionName || "Chưa phân vị trí",
    });
  }
  for (const sm of monthSummaries) {
    if (!staffMetaMap.has(sm.staffId)) {
      staffMetaMap.set(sm.staffId, {
        name: sm.staffName || sm.staffId,
        primaryPositionName: "Chưa phân vị trí",
      });
    }
  }
  for (const r of monthResponses) {
    if (!staffMetaMap.has(r.staffId)) {
      staffMetaMap.set(r.staffId, {
        name: r.staffId,
        primaryPositionName: "Chưa phân vị trí",
      });
    }
  }

  const staffItems: MonthlyStaffStrategyItem[] = [];
  for (const [staffId, meta] of staffMetaMap.entries()) {
    const sSurveys = monthSurveys.filter((s) => s.staffId === staffId);
    const sResponses = monthResponses.filter((r) => r.staffId === staffId);
    const sSummaries = monthSummaries.filter((sm) => sm.staffId === staffId);

    // Tính số đợt tham gia & hoàn tất
    const participatedWeeks = new Set<string>();
    const completedWeeks = new Set<string>();
    for (const s of sSurveys) {
      if (s.status === "completed") {
        completedWeeks.add(s.weekKey);
        participatedWeeks.add(s.weekKey);
      } else if (s.status === "in_progress") {
        participatedWeeks.add(s.weekKey);
      }
    }
    for (const r of sResponses) participatedWeeks.add(r.weekKey);
    for (const sm of sSummaries) {
      completedWeeks.add(sm.weekKey);
      participatedWeeks.add(sm.weekKey);
    }

    const cyclesParticipated = participatedWeeks.size;
    const cyclesCompleted = completedWeeks.size;

    // Điểm theo từng đợt để tính xu hướng
    const weekAverages: number[] = [];
    const perDomainAll: Record<CompetencyDomainCode, number[]> = {
      C1: [],
      C2: [],
      C3: [],
      P1: [],
      P2: [],
      P3: [],
    };
    const primaryScores: number[] = [];
    const crossScores: number[] = [];

    for (const wk of monthWeekKeys) {
      const wkResp = sResponses.filter((r) => r.weekKey === wk);
      const wkSum = sSummaries.find((sm) => sm.weekKey === wk);

      if (wkResp.length > 0) {
        const vals = wkResp.map((r) => r.bennerLevel);
        const m = mean(vals);
        if (m !== null) weekAverages.push(m);

        for (const r of wkResp) {
          if (perDomainAll[r.domainCode]) {
            perDomainAll[r.domainCode].push(r.bennerLevel);
          }
          if (r.positionScope === "primary") {
            primaryScores.push(r.bennerLevel);
          } else {
            crossScores.push(r.bennerLevel);
          }
        }
      } else if (wkSum) {
        const vals: number[] = [];
        for (const code of COMPETENCY_DOMAIN_CODES) {
          const score = wkSum.radar?.[code];
          if (typeof score === "number" && score > 0) {
            vals.push(score);
            perDomainAll[code].push(score);
            if (code === "P1") primaryScores.push(score);
            if (code === "P2" || code === "P3") crossScores.push(score);
          }
        }
        const m = mean(vals);
        if (m !== null) weekAverages.push(m);
      }
    }

    const avgBenner = weekAverages.length > 0 ? round2(mean(weekAverages)!) : null;
    const primaryAvgBenner = primaryScores.length > 0 ? round2(mean(primaryScores)!) : avgBenner;
    const crossAvgBenner = crossScores.length > 0 ? round2(mean(crossScores)!) : null;
    const bennerTrend =
      weekAverages.length >= 2
        ? round2(weekAverages[weekAverages.length - 1] - weekAverages[0])
        : null;

    const weakDomains: CompetencyDomainCode[] = [];
    const strongDomains: CompetencyDomainCode[] = [];
    for (const code of COMPETENCY_DOMAIN_CODES) {
      const m = mean(perDomainAll[code]);
      if (m === null) continue;
      if (m < 3.0) weakDomains.push(code);
      if (m >= 3.5) strongDomains.push(code);
    }

    const normalizedPosName = meta.primaryPositionName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
    const primaryGroup: PositionGroupKey =
      normalizedPosName.includes("tong quat") || normalizedPosName.includes("ngoai pk")
        ? "dieu_duong_tong_quat"
        : normalizedPosName.includes("nu ho sinh") || normalizedPosName.includes("san - phu")
          ? "san_phu"
          : classifyPositionGroup({
              id: "",
              name: meta.primaryPositionName,
              area: "",
            });
    const expansionSuggestions = SAFE_EXPANSION_SUGGESTIONS[primaryGroup] || [];
    const canExpandCrossPosition = expansionSuggestions.length > 0;

    // Phân nhóm chiến lược
    const minCyclesForMentor = completedCycles >= 2 ? 2 : 1;
    let strategyGroup: MonthlyStrategyGroupKey = "foundation_support";
    if (
      avgBenner !== null &&
      avgBenner >= 3.5 &&
      cyclesParticipated >= minCyclesForMentor &&
      weakDomains.length === 0
    ) {
      strategyGroup = "ebp_mentor_ready";
    } else if (
      canExpandCrossPosition &&
      avgBenner !== null &&
      (primaryAvgBenner ?? avgBenner) >= 3.0 &&
      cyclesParticipated >= 1 &&
      ((crossAvgBenner !== null && crossAvgBenner >= 3.0) ||
        (avgBenner >= 3.1 && weakDomains.length <= 1))
    ) {
      strategyGroup = "cross_expansion_ready";
    } else {
      strategyGroup = "foundation_support";
    }

    const currentTier = inferTierFromBenner(avgBenner);
    let recommendedNextTier: CompetencyTier = currentTier;
    let actionNote = "";

    if (strategyGroup === "ebp_mentor_ready") {
      recommendedNextTier = (
        avgBenner !== null && avgBenner >= 3.8 ? 4 : Math.max(3, currentTier)
      ) as CompetencyTier;
      actionNote =
        `Năng lực vững–thành thạo (${avgBenner?.toFixed(2)}/5 qua ${cyclesParticipated} đợt, không có miền dưới 3.0). ` +
        `Đề xuất giao vai trò EBP Mentor, kèm người mới vào làm hoặc hướng dẫn luân chuyển tại ${meta.primaryPositionName}.`;
    } else if (strategyGroup === "cross_expansion_ready") {
      recommendedNextTier = (
        avgBenner !== null && avgBenner >= 3.3 ? Math.min(4, currentTier + 1) : Math.max(2, currentTier)
      ) as CompetencyTier;
      const targetText = expansionSuggestions.slice(0, 2).join(" / ");
      actionNote =
        `Vững vị trí chính ${meta.primaryPositionName} (${(primaryAvgBenner ?? avgBenner)?.toFixed(2)}/5` +
        `${crossAvgBenner !== null ? `, thích ứng chéo ${crossAvgBenner.toFixed(2)}/5` : ""}). ` +
        `Đề xuất định hướng đào tạo chéo Tầng 1–2 sang ${targetText} trong tháng tới.`;
    } else {
      recommendedNextTier = (Math.min(2, currentTier) as CompetencyTier);
      if (cyclesParticipated === 0) {
        actionNote = `Chưa tham gia đợt khảo sát nào trong ${formatMonthKeyVn(monthKey)}. Đề xuất nhắc nhẹ nhàng, ưu tiên bộ Tầng 1–2 đúng vị trí chính ${meta.primaryPositionName}.`;
      } else if (weakDomains.length > 0) {
        const weakText = weakDomains
          .slice(0, 2)
          .map((c) => `${c} (${COMPETENCY_DOMAINS[c].shortLabel})`)
          .join(", ");
        actionNote = `Còn miền cần bồi đắp (${weakText}). Đề xuất giữ trọng tâm Tầng 1–2 đúng vị trí ${meta.primaryPositionName}, kèm cặp 1-1 và bám sát Tập san.`;
      } else {
        actionNote = `Mới tham gia ${cyclesParticipated} đợt (TB ${avgBenner?.toFixed(2) ?? "—"}/5). Đề xuất duy trì Tầng 1–2 tại ${meta.primaryPositionName} để tích lũy nền tảng ổn định.`;
      }
    }

    staffItems.push({
      staffId,
      staffName: meta.name,
      primaryPositionName: meta.primaryPositionName,
      primaryGroup,
      cyclesParticipated,
      cyclesCompleted,
      avgBenner,
      primaryAvgBenner,
      crossAvgBenner,
      bennerTrend,
      weakDomains,
      strongDomains,
      strategyGroup,
      currentTier,
      recommendedNextTier,
      suggestedExpansionPositions:
        strategyGroup === "cross_expansion_ready" || strategyGroup === "ebp_mentor_ready"
          ? expansionSuggestions
          : [],
      actionNote,
    });
  }

  // Sắp xếp nhân sự theo điểm giảm dần trong từng nhóm
  const sortStaff = (a: MonthlyStaffStrategyItem, b: MonthlyStaffStrategyItem) => {
    const scoreDiff = (b.avgBenner ?? -1) - (a.avgBenner ?? -1);
    if (scoreDiff !== 0) return scoreDiff;
    return a.staffName.localeCompare(b.staffName, "vi");
  };

  staffItems.sort(sortStaff);

  const groups: Record<MonthlyStrategyGroupKey, MonthlyStaffStrategyItem[]> = {
    ebp_mentor_ready: staffItems.filter((i) => i.strategyGroup === "ebp_mentor_ready"),
    cross_expansion_ready: staffItems.filter((i) => i.strategyGroup === "cross_expansion_ready"),
    foundation_support: staffItems.filter((i) => i.strategyGroup === "foundation_support"),
  };

  const nextMonthPlan = buildNextMonthPlan({
    nextMonthKey,
    priorityDomains,
    strongestDomains,
    mentorCount: groups.ebp_mentor_ready.length,
    crossReadyCount: groups.cross_expansion_ready.length,
    foundationCount: groups.foundation_support.length,
  });

  return {
    monthKey,
    monthLabelVn: formatMonthKeyVn(monthKey),
    nextMonthKey,
    nextMonthLabelVn: formatMonthKeyVn(nextMonthKey),
    completedCycles,
    totalPlannedCycles: 4,
    cycles,
    overallParticipationRate,
    overallAvgBenner,
    bennerDeltaCycle1ToLatest,
    domainCoverageRate,
    domains,
    strongestDomains,
    priorityDomains,
    groups,
    staffItems,
    nextMonthPlan,
    generatedAtIso: (params.now || new Date()).toISOString(),
  };
}
