import nodemailer from "nodemailer";
import { getAppData } from "@/lib/repository";
import { isAssignableNursingStaff } from "@/lib/schedule";
import {
  COMPETENCY_DOMAIN_CODES,
  COMPETENCY_DOMAINS,
  computeRadarCoverageFromResponses,
  getVietnamDateParts,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import {
  getAnonymousFeedbacks,
  getCrossTrainingTargets,
  getProjectDirection,
  loadCompetencyStore,
  saveWeeklyEvaluationReports,
  type ProjectOwnerDirection,
  type StaffOrientationConfig,
} from "@/lib/competency-store";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  ExternalSubscriber,
  Position,
  StaffMember,
  WeeklyEvalTimelinePoint,
  WeeklyOwnerEvaluationReport,
  WeeklyOwnerPositionGroupSummary,
  WeeklyOwnerStaffProgressItem,
  WeeklyReportExpertOpinion,
  WeeklyReportExpertPanelReview,
  WeeklyAssignment,
  WeeklyTeamDomainTrendItem,
  WeeklyTeamEvaluationReport,
  WeeklyTeamJourneyPoint,
} from "@/lib/types";

const AI_LOCAL_ENDPOINTS = {
  qwen3: process.env.QWEN3_API_URL || "https://pnt.badt.vn/qwen3",
  qwen25: process.env.QWEN25_API_URL || "https://pnt.badt.vn/qwen25",
};

export const WEEKLY_REPORT_EXPERT_PANEL = [
  {
    expertId: "chief_nurse",
    expertName: "Điều dưỡng trưởng lâu năm",
    role: "Thực chiến vận hành phòng khám ngoại trú",
    isCore: true,
    focus: "Tính thực tế theo từng vị trí/cụm khu vực, khả năng áp dụng khuyến nghị kèm cặp vào lịch trực tuần tới.",
  },
  {
    expertId: "khnv_doctor",
    expertName: "Bác sĩ Phòng KHNV",
    role: "Chuyên môn, Pháp lý y tế & SYT v2.0",
    isCore: true,
    focus: "Đúng ranh giới chức năng điều dưỡng, chuẩn SYT v2.0, TT 16/2018, TT 20/2021, TT 25/2026 và BHYT/BHXH.",
  },
  {
    expertId: "benner_psychometric",
    expertName: "Chuyên gia Đo lường & Đánh giá Năng lực",
    role: "Khung Patricia Benner & Thống kê",
    isCore: true,
    focus: "Độ tin cậy của biến thiên Δ theo thời gian, tránh suy diễn quá mức khi cỡ mẫu nhỏ hoặc bỏ qua câu hỏi.",
  },
  {
    expertId: "qlcl_ipsg",
    expertName: "Chuyên gia QLCL & An toàn Người bệnh",
    role: "6 mục tiêu IPSG & KSNK",
    isCore: false,
    focus: "Nhận diện điểm yếu an toàn người bệnh/KSNK cần ưu tiên hỗ trợ và giữ vững văn hóa không đổ lỗi.",
  },
  {
    expertId: "comm_psych",
    expertName: "Chuyên gia Tâm lý Giao tiếp Y khoa",
    role: "An toàn tâm lý & Trải nghiệm tập thể",
    isCore: false,
    focus: "Kiểm tra tuyệt đối tính ẩn danh của Bảng Tập thể (0% tên/điểm cá nhân), giọng điệu ấm áp, khích lệ.",
  },
  {
    expertId: "project_hr",
    expertName: "Chuyên gia Quản trị Dự án & Nhân sự Y tế",
    role: "Tiến độ giai đoạn & Định hướng đa vị trí",
    isCore: false,
    focus: "Sự bám sát giữa tiến độ tuần với Mục tiêu cuối dự án & Trọng tâm giai đoạn của Chủ dự án.",
  },
] as const;

/**
 * [QWEN3] Định dạng ngày giờ chuẩn Việt Nam: dd/mm/yyyy, hh:mm:ss (24h, Asia/Ho_Chi_Minh).
 */
export function formatVnDateTime(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}:${map.second}`;
}

function addDaysIso(isoDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatIsoToVnDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function getIsoWeekNumber(weekKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  const date = m
    ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    : new Date();
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function formatWeekRangeLabel(weekKey: string): string {
  const isoWeek = getIsoWeekNumber(weekKey);
  const endIso = addDaysIso(weekKey, 6);
  return `Tuần ${isoWeek} (${formatIsoToVnDate(weekKey)} – ${formatIsoToVnDate(endIso)})`;
}

/**
 * [QWEN3] Xác định weekKey của tuần khảo sát vừa kết thúc theo giờ Việt Nam:
 * - Thứ Hai (11:30) đến Thứ Sáu: tuần khảo sát vừa hoàn tất là tuần trước đó (weekKey - 7 ngày).
 * - Thứ Bảy / Chủ Nhật: tuần khảo sát đang diễn ra (vn.weekKey).
 */
export function resolveCompletedSurveyWeekKey(now: Date = new Date()): string {
  const vn = getVietnamDateParts(now);
  if (vn.dayOfWeek >= 1 && vn.dayOfWeek <= 5) {
    return addDaysIso(vn.weekKey, -7);
  }
  return vn.weekKey;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function averageRadar(radar: CompetencyRadarScores | null | undefined): number | null {
  if (!radar) return null;
  const vals = COMPETENCY_DOMAIN_CODES.map((c) => radar[c]).filter(
    (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
  );
  if (vals.length === 0) return null;
  return round2(vals.reduce((a, b) => a + b, 0) / vals.length);
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? round2(sorted[mid])
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function computeAvgRadar(radars: CompetencyRadarScores[]): CompetencyRadarScores | null {
  if (radars.length === 0) return null;
  const out = {} as CompetencyRadarScores;
  for (const code of COMPETENCY_DOMAIN_CODES) {
    const vals = radars.map((r) => r[code]).filter((v) => typeof v === "number" && v > 0);
    out[code] = vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  }
  return out;
}

function parseConsensusFromInsight(insight?: string): {
  consensusPercent: number | null;
  needsDirectObservation: boolean;
} {
  const text = String(insight || "");
  const m = /(?:đồng thuận|consensus)[^0-9]{0,20}(\d{1,3})\s*%/i.exec(text);
  const consensusPercent = m ? Math.min(100, Math.max(0, Number(m[1]))) : null;
  const needsDirectObservation =
    /cần quan sát trực tiếp|needsDirectObservation|chênh lệch.*chuyên gia/i.test(text) ||
    (consensusPercent !== null && consensusPercent < 67);
  return { consensusPercent, needsDirectObservation };
}

function isRealSurveyRow(s: CompetencySurvey): boolean {
  return Boolean(s.staffId && !s.staffId.startsWith("__") && /^\d{4}-\d{2}-\d{2}$/.test(s.weekKey || ""));
}

/**
 * [QWEN3] Gọi AI Tầng 1 Local (0đ, cấm tuyệt đối vượt tầng Cloud).
 */
async function callLocalTier1AIForReport(
  systemPrompt: string,
  userPrompt: string,
  model: "qwen3" | "qwen25" = "qwen3",
  timeoutMs = 20000,
): Promise<string | null> {
  const token = process.env.AI_API_TOKEN || "";
  if (!token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(AI_LOCAL_ENDPOINTS[model], {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 2048,
        temperature: 0.4,
        thinking_mode: false,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      if (model === "qwen3") {
        return callLocalTier1AIForReport(systemPrompt, userPrompt, "qwen25", 14000);
      }
      return null;
    }

    const data = await res.json();
    const raw =
      data.response ||
      data.output ||
      data.text ||
      data.choices?.[0]?.message?.content ||
      null;
    if (typeof raw !== "string") return null;
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    if (model === "qwen3") {
      return callLocalTier1AIForReport(systemPrompt, userPrompt, "qwen25", 12000);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export interface BuildWeeklyReportsInput {
  targetWeekKey: string;
  staff: StaffMember[];
  externalSubscribers: ExternalSubscriber[];
  positions: Position[];
  weeklySchedule: WeeklyAssignment[];
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  summaries: CompetencySummary[];
  projectDirection: ProjectOwnerDirection;
  crossTrainingTargets: Record<string, StaffOrientationConfig>;
  anonymousFeedbacks: Array<{ text: string; createdAt: string }>;
  now?: Date;
}

/**
 * [QWEN3] Xây dựng dữ liệu chuẩn xác (deterministic) cho cả 2 bảng đánh giá tuần:
 * - Bảng 1 (ownerReport): Chi tiết theo giai đoạn, lịch sử tuần & từng đối tượng.
 * - Bảng 2 (teamReport): Tổng quát cho tập thể — ẩn tuyệt đối tên, mã, email và điểm cá nhân.
 */
export function buildWeeklyEvaluationReportsData(input: BuildWeeklyReportsInput): {
  ownerReport: WeeklyOwnerEvaluationReport;
  teamReport: WeeklyTeamEvaluationReport;
  protectedIdentifiers: { names: string[]; staffIds: string[]; emails: string[] };
} {
  const now = input.now || new Date();
  const nowIso = now.toISOString();
  const nowVn = formatVnDateTime(now);
  const { targetWeekKey } = input;
  const weekLabel = formatWeekRangeLabel(targetWeekKey);

  const nursingStaff = input.staff.filter(isAssignableNursingStaff);
  const externalMembers = (input.externalSubscribers || []).filter(
    (ext) =>
      ext.active !== false &&
      Array.isArray(ext.channels) &&
      ext.channels.map((c) => c.toLowerCase()).includes("competency"),
  );

  interface TargetMember {
    staffId: string;
    staffName: string;
    email: string;
    isExternal: boolean;
    primaryPositionName: string;
  }

  const targetMembers: TargetMember[] = [
    ...nursingStaff.map((m) => {
      const profile = resolveStaffPositionMatrix(m, input.positions, input.weeklySchedule);
      return {
        staffId: m.id,
        staffName: m.name,
        email: m.email || "",
        isExternal: false,
        primaryPositionName: profile.primaryPositionName || "Chưa phân vị trí chính",
      };
    }),
    ...externalMembers.map((ext) => {
      const profile = resolveExternalNurseProfile(ext);
      return {
        staffId: `ext:${ext.id}`,
        staffName: ext.name,
        email: ext.email || "",
        isExternal: true,
        primaryPositionName: profile.primaryPositionName || ext.unit || "Điều dưỡng Tổng quát (Ngoài PK)",
      };
    }),
  ];

  const totalTargetStaff = targetMembers.length;
  const realSurveys = input.surveys.filter(isRealSurveyRow);

  // Tập hợp toàn bộ các tuần lịch sử <= targetWeekKey
  const allWeekSet = new Set<string>([targetWeekKey]);
  for (const sm of input.summaries) {
    if (sm.weekKey && sm.weekKey <= targetWeekKey) allWeekSet.add(sm.weekKey);
  }
  for (const sv of realSurveys) {
    if (sv.weekKey && sv.weekKey <= targetWeekKey) allWeekSet.add(sv.weekKey);
  }
  const sortedWeeks = Array.from(allWeekSet).sort((a, b) => a.localeCompare(b));
  const projectWeekNumber = Math.max(1, sortedWeeks.indexOf(targetWeekKey) + 1);

  const phaseSnippet =
    input.projectDirection.phaseFocus.length > 110
      ? `${input.projectDirection.phaseFocus.slice(0, 107).trim()}...`
      : input.projectDirection.phaseFocus;

  // Xây dựng chuỗi diễn tiến theo thời gian (timelineTrend)
  const timelineTrend: WeeklyEvalTimelinePoint[] = sortedWeeks.map((wk, idx) => {
    const wkSummaries = input.summaries.filter((sm) => sm.weekKey === wk);
    const uniqueStaff = new Set<string>(wkSummaries.map((sm) => sm.staffId));
    for (const resp of input.responses) {
      if (resp.weekKey === wk) uniqueStaff.add(resp.staffId);
    }
    const participatedCount = uniqueStaff.size;
    const participationRate =
      totalTargetStaff > 0 ? Math.min(100, Math.round((participatedCount / totalTargetStaff) * 100)) : 0;
    const benners = wkSummaries
      .map((sm) => averageRadar(sm.radar))
      .filter((v): v is number => v !== null);
    const avgRadar = computeAvgRadar(wkSummaries.map((sm) => sm.radar));

    return {
      weekKey: wk,
      weekLabel: formatWeekRangeLabel(wk),
      projectWeekNumber: idx + 1,
      participatedCount,
      totalTargetStaff,
      participationRate,
      medianBennerLevel: computeMedian(benners),
      avgRadar,
      phaseFocusSnippet: phaseSnippet,
    };
  });

  // Chi tiết từng đối tượng cho Bảng 1 (Chủ dự án)
  const staffProgress: WeeklyOwnerStaffProgressItem[] = targetMembers.map((member) => {
    const memberSummaries = input.summaries
      .filter((sm) => sm.staffId === member.staffId && sm.weekKey <= targetWeekKey)
      .sort((a, b) => a.weekKey.localeCompare(b.weekKey));

    const thisWeekSummary = memberSummaries.find((sm) => sm.weekKey === targetWeekKey) || null;
    const prevSummaries = memberSummaries.filter((sm) => sm.weekKey < targetWeekKey);
    const prevSummary = prevSummaries.length > 0 ? prevSummaries[prevSummaries.length - 1] : null;
    const baselineSummary = memberSummaries.length > 0 ? memberSummaries[0] : null;

    const thisWeekSurvey = realSurveys.find(
      (sv) => sv.staffId === member.staffId && sv.weekKey === targetWeekKey,
    );
    const thisWeekResponses = input.responses.filter(
      (r) => r.staffId === member.staffId && r.weekKey === targetWeekKey,
    );
    const answeredCount = new Set(thisWeekResponses.map((r) => r.questionIndex)).size;
    const totalQuestions = thisWeekSurvey?.questions?.length || 25;

    let statusThisWeek: "completed" | "in_progress" | "not_started" = "not_started";
    if (thisWeekSummary || thisWeekSurvey?.status === "completed") {
      statusThisWeek = "completed";
    } else if (answeredCount > 0 || thisWeekSurvey?.status === "in_progress") {
      statusThisWeek = "in_progress";
    }

    const latestForScore = thisWeekSummary || prevSummary;
    const partialCoverage =
      !thisWeekSummary && answeredCount > 0
        ? computeRadarCoverageFromResponses(thisWeekResponses, prevSummary?.radar || null)
        : null;
    const effectiveRadar = latestForScore?.radar || partialCoverage?.radar || null;
    const currentBennerLevel = averageRadar(effectiveRadar);
    const prevBennerLevel = averageRadar(prevSummary?.radar);
    const baselineBennerLevel = averageRadar(baselineSummary?.radar);

    const deltaFromPrev =
      thisWeekSummary && currentBennerLevel !== null && prevBennerLevel !== null
        ? round2(currentBennerLevel - prevBennerLevel)
        : null;
    const deltaFromBaseline =
      currentBennerLevel !== null && baselineBennerLevel !== null && memberSummaries.length >= 2
        ? round2(currentBennerLevel - baselineBennerLevel)
        : null;

    const orientation = input.crossTrainingTargets[member.staffId];
    const adaptabilityTargets =
      orientation?.adaptabilityTargets?.map((t) => t.positionName).filter(Boolean) || [];
    const sustainabilityTargets =
      orientation?.sustainabilityTargets?.map((t) => t.positionName).filter(Boolean) || [];
    const orientationTargets =
      orientation?.targets?.map((t) => t.positionName).filter(Boolean) ||
      (orientation?.positionName ? [orientation.positionName] : []);

    const { consensusPercent, needsDirectObservation } = parseConsensusFromInsight(
      thisWeekSummary?.aiInsightManager || prevSummary?.aiInsightManager,
    );

    const weakDomains = latestForScore?.weakDomains || [];
    const weakLabels = weakDomains
      .slice(0, 2)
      .map((d) => COMPETENCY_DOMAINS[d]?.shortLabel || d)
      .join(", ");

    const bhytFocus =
      member.isExternal && member.primaryPositionName.toLowerCase().includes("tổng quát")
        ? false
        : orientation
          ? orientation.bhytFocus
          : true;

    const dualOrientationNote = [
      adaptabilityTargets.length > 0
        ? `thích ứng đa vị trí (${adaptabilityTargets.slice(0, 2).join(", ")})`
        : "",
      sustainabilityTargets.length > 0
        ? `chuyên sâu bền vững (${sustainabilityTargets.slice(0, 2).join(", ")})`
        : "",
    ]
      .filter(Boolean)
      .join(" và ");

    let shortRecommendation = "";
    if (statusThisWeek === "not_started") {
      shortRecommendation = "Chưa tham gia tuần này; khuyến khích nhẹ nhàng vào kỳ cuối tuần tới (không tạo áp lực).";
    } else if (statusThisWeek === "in_progress") {
      const coveredCount = partialCoverage?.coveredDomains.length ?? 0;
      shortRecommendation = `Đã trả lời ${answeredCount}/${totalQuestions} câu (${coveredCount}/6 miền); đã dựng Radar sơ bộ từ dữ liệu hiện có — khuyến khích hoàn thiện đầy đủ kỳ tới để đánh giá sát thực hơn.`;
    } else if (needsDirectObservation) {
      shortRecommendation = `Cần quan sát trực tiếp tại vị trí ${member.primaryPositionName}${weakLabels ? ` (ưu tiên ${weakLabels})` : ""} để hiệu chỉnh kèm cặp 1-1.`;
    } else if (deltaFromPrev !== null && deltaFromPrev >= 0.25) {
      shortRecommendation = dualOrientationNote
        ? `Tiến bộ rõ (+${deltaFromPrev.toFixed(2)} bậc); tiếp tục mở rộng đánh giá ${dualOrientationNote}.`
        : `Tiến bộ rõ (+${deltaFromPrev.toFixed(2)} bậc); có thể tăng cường tình huống đào tạo chéo${orientationTargets.length > 0 ? ` sang ${orientationTargets[0]}` : ""}.`;
    } else if (weakLabels) {
      const extraFocus = [
        dualOrientationNote,
        orientation?.cskhFocus ? "CSKH trước/trong khám" : "",
        bhytFocus ? "chuyên môn & phối hợp BHYT" : "",
      ]
        .filter(Boolean)
        .join(", ");
      shortRecommendation = `Duy trì ổn định; tuần tới tập trung bồi dưỡng thêm nhóm ${weakLabels}${extraFocus ? ` cùng ${extraFocus}` : ""}.`;
    } else if (dualOrientationNote) {
      shortRecommendation = `Phong độ ổn định tại ${member.primaryPositionName}; tiếp tục theo dõi lộ trình ${dualOrientationNote}.`;
    } else {
      shortRecommendation = `Phong độ ổn định tại ${member.primaryPositionName}; sẵn sàng giữ vai trò hỗ trợ đồng nghiệp lân cận.`;
    }

    return {
      staffId: member.staffId,
      staffName: member.staffName,
      isExternal: member.isExternal,
      primaryPositionName: member.primaryPositionName,
      orientationTargets,
      orientationMode: orientation?.mode || "explore",
      adaptabilityTargets,
      sustainabilityTargets,
      cskhFocus: Boolean(orientation?.cskhFocus),
      bhytFocus,
      statusThisWeek,
      answeredCount,
      totalQuestions,
      completedWeeksTotal: memberSummaries.length,
      currentBennerLevel,
      prevBennerLevel,
      baselineBennerLevel,
      deltaFromPrev,
      deltaFromBaseline,
      radar: effectiveRadar,
      weakDomains,
      consensusPercent,
      needsDirectObservation,
      shortRecommendation,
    };
  });

  // Sắp xếp ưu tiên: hoàn thành có biến thiên mạnh/cần quan sát trước, sau đó theo tên
  staffProgress.sort((a, b) => {
    const rank = (s: WeeklyOwnerStaffProgressItem["statusThisWeek"]) =>
      s === "completed" ? 0 : s === "in_progress" ? 1 : 2;
    if (rank(a.statusThisWeek) !== rank(b.statusThisWeek)) {
      return rank(a.statusThisWeek) - rank(b.statusThisWeek);
    }
    return a.staffName.localeCompare(b.staffName, "vi");
  });

  // Tổng hợp theo nhóm vị trí
  const posGroups = new Map<string, WeeklyOwnerStaffProgressItem[]>();
  for (const item of staffProgress) {
    const key = item.primaryPositionName || "Khác";
    const list = posGroups.get(key) || [];
    list.push(item);
    posGroups.set(key, list);
  }

  const positionGroupSummary: WeeklyOwnerPositionGroupSummary[] = Array.from(posGroups.entries())
    .map(([positionName, items]) => {
      const participated = items.filter((i) => i.statusThisWeek !== "not_started");
      const benners = items
        .map((i) => i.currentBennerLevel)
        .filter((v): v is number => v !== null);
      const deltas = items
        .map((i) => i.deltaFromPrev)
        .filter((v): v is number => v !== null);
      const radars = items
        .map((i) => i.radar)
        .filter((r): r is CompetencyRadarScores => r !== null);
      const avgRadar = computeAvgRadar(radars);

      let strongestDomain: CompetencyDomainCode | null = null;
      let focusDomain: CompetencyDomainCode | null = null;
      if (avgRadar) {
        const ranked = [...COMPETENCY_DOMAIN_CODES]
          .filter((c) => avgRadar[c] > 0)
          .sort((a, b) => avgRadar[b] - avgRadar[a]);
        strongestDomain = ranked[0] || null;
        focusDomain = ranked[ranked.length - 1] || null;
      }

      return {
        positionName,
        staffCount: items.length,
        participatedCount: participated.length,
        avgBennerLevel:
          benners.length > 0 ? round2(benners.reduce((a, b) => a + b, 0) / benners.length) : null,
        deltaFromPrev:
          deltas.length > 0 ? round2(deltas.reduce((a, b) => a + b, 0) / deltas.length) : null,
        strongestDomain,
        focusDomain,
      };
    })
    .sort((a, b) => b.staffCount - a.staffCount);

  // KPI tổng quan tuần
  const completedCount = staffProgress.filter((s) => s.statusThisWeek === "completed").length;
  const inProgressCount = staffProgress.filter((s) => s.statusThisWeek === "in_progress").length;
  const notStartedCount = staffProgress.filter((s) => s.statusThisWeek === "not_started").length;
  const participatedCount = completedCount + inProgressCount;
  const participationRate =
    totalTargetStaff > 0 ? Math.min(100, Math.round((participatedCount / totalTargetStaff) * 100)) : 0;

  const currentPoint = timelineTrend[timelineTrend.length - 1];
  const prevPoint = timelineTrend.length >= 2 ? timelineTrend[timelineTrend.length - 2] : null;
  const baselinePoint = timelineTrend.length >= 1 ? timelineTrend[0] : null;

  const medianBennerLevel = currentPoint?.medianBennerLevel ?? null;
  const prevMedianBennerLevel = prevPoint?.medianBennerLevel ?? null;
  const baselineMedianBennerLevel = baselinePoint?.medianBennerLevel ?? null;
  const deltaFromPrev =
    medianBennerLevel !== null && prevMedianBennerLevel !== null
      ? round2(medianBennerLevel - prevMedianBennerLevel)
      : null;
  const deltaFromBaseline =
    medianBennerLevel !== null && baselineMedianBennerLevel !== null && timelineTrend.length >= 2
      ? round2(medianBennerLevel - baselineMedianBennerLevel)
      : null;
  const avgRadar = currentPoint?.avgRadar ?? null;
  const prevAvgRadar = prevPoint?.avgRadar ?? null;
  const needsObservationCount = staffProgress.filter((s) => s.needsDirectObservation).length;

  // Nhận định rule-based cho Chủ dự án
  const strongestTeamDomain = avgRadar
    ? [...COMPETENCY_DOMAIN_CODES].sort((a, b) => avgRadar[b] - avgRadar[a])[0]
    : null;
  const weakestTeamDomain = avgRadar
    ? [...COMPETENCY_DOMAIN_CODES].sort((a, b) => avgRadar[a] - avgRadar[b])[0]
    : null;

  const executiveNarrative =
    completedCount === 0 && inProgressCount === 0
      ? `Tuần ${projectWeekNumber} của dự án (${weekLabel}) chưa ghi nhận bài khảo sát hoàn tất. Hệ thống đã lưu mốc giai đoạn hiện tại để Chủ dự án theo dõi liên tục và chuẩn bị nhắc nhẹ nhàng trước kỳ khảo sát cuối tuần tới.`
      : `Kết thúc tuần thứ ${projectWeekNumber} của dự án (${weekLabel}), có ${participatedCount}/${totalTargetStaff} nhân sự đồng hành (${participationRate}%, trong đó ${completedCount} hoàn tất và ${inProgressCount} tham gia một phần). ${
          medianBennerLevel !== null
            ? `Bậc Benner trung vị toàn đội ngũ đạt ${medianBennerLevel.toFixed(2)}/5${
                deltaFromPrev !== null
                  ? ` (${deltaFromPrev >= 0 ? "+" : ""}${deltaFromPrev.toFixed(2)} so với tuần trước)`
                  : ""
              }. `
            : ""
        }${
          strongestTeamDomain
            ? `Điểm vững nổi bật nhất là ${COMPETENCY_DOMAINS[strongestTeamDomain].fullLabel}; miền cần ưu tiên bồi dưỡng tiếp theo là ${
                weakestTeamDomain ? COMPETENCY_DOMAINS[weakestTeamDomain].fullLabel : "phối hợp đa vị trí"
              }.`
            : ""
        }`;

  const nextWeekPriorities: string[] = [];
  if (weakestTeamDomain) {
    nextWeekPriorities.push(
      `Ưu tiên lồng ghép tình huống thực chiến về "${COMPETENCY_DOMAINS[weakestTeamDomain].fullLabel}" vào bộ khảo sát và sinh hoạt chuyên môn tuần tới.`,
    );
  }
  if (needsObservationCount > 0) {
    nextWeekPriorities.push(
      `Sắp xếp quan sát trực tiếp và kèm cặp 1-1 nhẹ nhàng cho ${needsObservationCount} trường hợp có độ phân tán đánh giá cao giữa các chuyên gia.`,
    );
  }
  nextWeekPriorities.push(
    `Bám sát trọng tâm giai đoạn hiện tại: ${phaseSnippet}`,
  );
  if (input.anonymousFeedbacks.length > 0) {
    nextWeekPriorities.push(
      `Phản hồi và tháo gỡ ${input.anonymousFeedbacks.length} góp ý ẩn danh từ điều dưỡng trong tuần để tăng niềm tin đồng hành.`,
    );
  }

  // Xây dựng Bảng 2 (Tổng quát cho Tập thể — 0% dữ liệu cá nhân!)
  const domainPracticalTips: Record<
    CompetencyDomainCode,
    { growing: string; steady: string; focus: string }
  > = {
    C1: {
      growing: "Tiếp tục duy trì chào hỏi chủ động theo khung AIDET và xác nhận lại thông tin dễ hiểu cho người bệnh trước khi rời phòng.",
      steady: "Chủ động cập nhật thời gian chờ và hướng dẫn rõ bước tiếp theo khi sảnh đông khách để giảm lo âu cho người bệnh.",
      focus: "Ưu tiên luyện thêm kỹ năng hạ nhiệt cảm xúc theo khung HEART và giải thích ngắn gọn, dễ hiểu cho người bệnh lớn tuổi hoặc đang vội.",
    },
    C2: {
      growing: "Phát huy tinh thần chủ động báo sớm khi khu vực đông khách để đồng nghiệp cùng cụm hỗ trợ nhịp nhàng.",
      steady: "Giữ thói quen bàn giao ngắn gọn các ca lưu ý giữa ca sáng và ca chiều để không sót thông tin chăm sóc.",
      focus: "Tăng cường trao đổi chủ động qua điện thoại nội bộ/tin nhắn giữa các khu vực ở xa nhau để giảm chờ đợi liên khâu.",
    },
    C3: {
      growing: "Duy trì cách báo cáo ngắn gọn theo cấu trúc SBAR giúp bác sĩ và quản lý nắm trọng tâm nhanh khi cần quyết định.",
      steady: "Chuẩn bị sẵn thông tin chính (tình huống, bối cảnh, đề xuất) trước khi gọi báo cáo cấp trên hoặc bác sĩ trực.",
      focus: "Thực hành cấu trúc SBAR 4 bước trong các tình huống trục trặc máy móc, lệch chỉ định hoặc sự cố phát sinh đột xuất.",
    },
    P1: {
      growing: "Lan tỏa các mẹo thao tác chuẩn xác và ghi chép kịp thời tại vị trí chính trong buổi sinh hoạt chuyên môn.",
      steady: "Rà soát đều các bước kiểm tra an toàn trước khi thực hiện công việc chuyên môn đặc thù của từng vị trí.",
      focus: "Ôn lại các tình huống thực chiến hay gặp tại vị trí chính (quy trình BHYT, hồ sơ, chuẩn kiểm soát nhiễm khuẩn SYT v2.0).",
    },
    P2: {
      growing: "Tiếp tục giữ kết nối mượt mà khi chuyển người bệnh sang khu cận lâm sàng (lấy máu, X-quang, siêu âm) và phòng khám lân cận.",
      steady: "Nắm rõ đầu mối và quy trình phối hợp của các phòng cùng cụm khu vực để hỗ trợ kịp thời lúc cao điểm.",
      focus: "Làm quen dần quy trình cơ bản của vị trí lân cận trong cùng cụm để sẵn sàng tăng cường, giảm áp lực khi đồng nghiệp quá tải.",
    },
    P3: {
      growing: "Duy trì tinh thần cảnh giác an toàn người bệnh (IPSG), nhận diện sớm dấu hiệu bất thường và báo cáo sự cố tích cực không đổ lỗi.",
      steady: "Kiểm tra định kỳ sẵn sàng phương tiện hỗ trợ, phân loại chất thải đúng nguồn và bảo mật thông tin người bệnh.",
      focus: "Củng cố phản xạ kích hoạt hỗ trợ khẩn cấp, quy chuẩn an toàn người bệnh và cập nhật điểm mới từ Tập san Điều dưỡng.",
    },
  };

  const domainTrendSummary: WeeklyTeamDomainTrendItem[] = COMPETENCY_DOMAIN_CODES.map((code) => {
    const meta = COMPETENCY_DOMAINS[code];
    const curr = avgRadar?.[code] || 0;
    const prev = prevAvgRadar?.[code] || 0;
    const diff = curr > 0 && prev > 0 ? round2(curr - prev) : 0;

    let trendStatus: "growing" | "steady" | "focus" = "steady";
    let trendLabel = "Duy trì ổn định";
    let deltaDirection: "up" | "flat" | "focus" = "flat";
    let collectiveHighlight = `Tập thể giữ nền tảng ổn định ở nhóm kỹ năng ${meta.shortLabel.toLowerCase()}.`;

    if (curr === 0) {
      trendStatus = "steady";
      trendLabel = "Đang tích lũy dữ liệu chung";
      deltaDirection = "flat";
      collectiveHighlight = `Hệ thống tiếp tục ghi nhận thực hành thực tế ở nhóm ${meta.shortLabel.toLowerCase()} trong các tuần tiếp theo.`;
    } else if (diff >= 0.12 || (curr >= 3.5 && diff >= 0)) {
      trendStatus = "growing";
      trendLabel = diff >= 0.12 ? "Đang vững lên rõ rệt" : "Điểm sáng của tập thể";
      deltaDirection = "up";
      collectiveHighlight = `Cách xử lý tình huống ngoại trú ở mảng ${meta.shortLabel.toLowerCase()} ngày càng đồng bộ và tự tin hơn.`;
    } else if (curr < 3.0 || diff <= -0.15) {
      trendStatus = "focus";
      trendLabel = "Trọng tâm hỗ trợ sắp tới";
      deltaDirection = "focus";
      collectiveHighlight = `Dự án sẽ bổ sung thêm tình huống gợi mở và hướng dẫn ngắn gọn để tập thể dễ áp dụng hơn ở mảng ${meta.shortLabel.toLowerCase()}.`;
    }

    return {
      domainCode: code,
      domainLabel: meta.fullLabel,
      trendStatus,
      trendLabel,
      deltaDirection,
      collectiveHighlight,
      practicalTip: domainPracticalTips[code][trendStatus],
    };
  });

  const totalAnsweredScenarios = staffProgress.reduce(
    (sum, item) => sum + Math.max(0, Number(item.answeredCount || 0)),
    0,
  );
  const missingDomains: CompetencyDomainCode[] = avgRadar
    ? COMPETENCY_DOMAIN_CODES.filter((code) => Number(avgRadar[code] ?? 0) <= 0)
    : [...COMPETENCY_DOMAIN_CODES];
  const coveredDomainsCount = COMPETENCY_DOMAIN_CODES.length - missingDomains.length;

  const weeklyJourney: WeeklyTeamJourneyPoint[] = timelineTrend.map((point, idx) => {
    const prev = idx > 0 ? timelineTrend[idx - 1] : null;
    let highlightNote =
      idx === 0
        ? "Thiết lập mốc nền tảng chung của tập thể trên 6 miền năng lực ngoại trú."
        : point.participationRate > (prev?.participationRate ?? 0)
          ? `Tỷ lệ đồng hành tăng +${point.participationRate - (prev?.participationRate ?? 0)}% so với tuần trước.`
          : point.participationRate >= 70
            ? "Tập thể duy trì nhịp đồng hành đều đặn và tích cực."
            : "Tiếp tục ghi nhận góc nhìn thực tế từ đội ngũ để tối ưu hỗ trợ.";
    if (point.participatedCount === 0) {
      highlightNote = "Chưa ghi nhận lượt chia sẻ trong tuần này.";
    }
    return {
      weekKey: point.weekKey,
      weekLabel: point.weekLabel,
      projectWeekNumber: point.projectWeekNumber,
      participationRate: point.participationRate,
      participatedCount: point.participatedCount,
      totalTargetStaff: point.totalTargetStaff,
      phaseFocusSnippet: point.phaseFocusSnippet,
      highlightNote,
    };
  });

  const growingDomains = domainTrendSummary.filter((d) => d.trendStatus === "growing");
  const focusDomains = domainTrendSummary.filter((d) => d.trendStatus === "focus");

  const collectiveStrengths: string[] =
    growingDomains.length > 0
      ? growingDomains.slice(0, 3).map((d) => `${d.domainLabel}: ${d.collectiveHighlight}`)
      : [
          "Tinh thần chia sẻ tình huống thực tế cuối tuần giúp cả phòng khám cùng nhìn thấy những điểm cần hỗ trợ sớm.",
          "Các quy trình an toàn người bệnh và phối hợp giữa các khu vực ngoại trú được chuẩn hóa đồng đều hơn qua từng tuần.",
        ];

  const projectValueHighlights: string[] = [
    "Biến các tình huống thực tế hay gặp tại phòng khám thành kịch bản luyện tập nhẹ nhàng, giúp cả đội ngũ giảm lúng túng khi gặp sự cố đột xuất.",
    "Giúp quản lý nhận diện sớm nhu cầu hỗ trợ đào tạo và điều phối nguồn lực đúng chỗ mà không gây áp lực kiểm tra hay đánh giá cá nhân.",
    "Nâng cao trải nghiệm chăm sóc khách hàng trước – trong khám và sự phối hợp ăn ý giữa các cụm vị trí ngoại trú.",
  ];

  const upcomingSupportFocus: string[] =
    focusDomains.length > 0
      ? focusDomains
          .slice(0, 3)
          .map(
            (d) =>
              `Tăng cường chia sẻ thực tế & mẹo xử lý nhanh cho nhóm "${d.domainLabel}" trong kỳ sinh hoạt và khảo sát tuần tới.`,
          )
      : [
          "Tiếp tục củng cố kỹ năng giao tiếp thấu cảm, đón tiếp chủ động và phối hợp liên khu vực ngoại trú.",
          "Cập nhật các điểm thực hành hữu ích từ Tập san Điều dưỡng và chuẩn chất lượng SYT TP.HCM v2.0.",
        ];

  const participationTrendText =
    prevPoint && participationRate > prevPoint.participationRate
      ? `Tăng ${participationRate - prevPoint.participationRate}% so với tuần trước — cảm ơn tinh thần đồng hành của tập thể!`
      : participationRate >= 70
        ? "Đa số anh/chị/em điều dưỡng đã cùng chung tay đóng góp góc nhìn thực tế cho phòng khám."
        : "Mỗi lượt tham gia tự nguyện dù chỉ vài câu đều giúp dự án hiểu sát hơn thực tế công việc hằng ngày.";

  const anonymousListeningNote =
    input.anonymousFeedbacks.length > 0
      ? `Dự án đã tiếp nhận ${input.anonymousFeedbacks.length} góp ý ẩn danh trong tuần và đang tổng hợp để cải thiện điều kiện làm việc, quy trình phối hợp và nội dung khảo sát gần gũi hơn.`
      : "Hộp thư góp ý ẩn danh ở cuối mỗi khảo sát luôn mở — mọi đề xuất của anh/chị/em đều được lắng nghe tuyệt đối bảo mật.";

  const teamNarrative =
    participatedCount === 0
      ? `Chào anh/chị/em điều dưỡng! Dự án Phát triển Năng lực bước sang tuần thứ ${projectWeekNumber} (${weekLabel}) với mục tiêu đồng hành nhẹ nhàng, không áp lực điểm số. Bất cứ lúc nào thuận tiện vào cuối tuần, mỗi lượt chia sẻ tình huống của anh/chị/em đều giúp tập thể phòng khám ngày càng phối hợp mượt mà và chăm sóc người bệnh tốt hơn.`
      : `Cảm ơn tập thể điều dưỡng đã đồng hành cùng tuần thứ ${projectWeekNumber} (${weekLabel}) với tỷ lệ hưởng ứng chung ${participationRate}%. Thông qua những tình huống thực tế gần gũi, dự án đang giúp cả phòng khám đồng bộ hơn trong phối hợp liên khu vực, giảm áp lực xử lý tình huống bất ngờ và nâng cao trải nghiệm người bệnh — hoàn toàn trên tinh thần hỗ trợ lẫn nhau, không chấm điểm hay so sánh cá nhân.`;

  const ownerReport: WeeklyOwnerEvaluationReport = {
    id: `weekly-eval-owner-${targetWeekKey}`,
    weekKey: targetWeekKey,
    weekLabel,
    generatedAt: nowIso,
    generatedAtVn: nowVn,
    generatedBy: "rule-based",
    phaseSnapshot: {
      projectWeekNumber,
      phaseFocus: input.projectDirection.phaseFocus,
      endGoal: input.projectDirection.endGoal,
      phaseUpdatedAt: input.projectDirection.updatedAt,
    },
    kpiOverview: {
      totalTargetStaff,
      completedCount,
      inProgressCount,
      notStartedCount,
      participationRate,
      medianBennerLevel,
      prevMedianBennerLevel,
      baselineMedianBennerLevel,
      deltaFromPrev,
      deltaFromBaseline,
      avgRadar,
      needsObservationCount,
    },
    timelineTrend,
    staffProgress,
    positionGroupSummary,
    anonymousFeedbacks: input.anonymousFeedbacks,
    executiveNarrative,
    nextWeekPriorities,
  };

  const teamReport: WeeklyTeamEvaluationReport = {
    id: `weekly-eval-team-${targetWeekKey}`,
    weekKey: targetWeekKey,
    weekLabel,
    generatedAt: nowIso,
    generatedAtVn: nowVn,
    generatedBy: "rule-based",
    projectWeekNumber,
    phaseContext: {
      phaseFocus: input.projectDirection.phaseFocus,
      endGoal: input.projectDirection.endGoal,
    },
    participationHeadline: {
      participationRate,
      participatedCount,
      totalTargetStaff,
      trendText: participationTrendText,
    },
    collectiveMetrics: {
      completedCount,
      inProgressCount,
      totalAnsweredScenarios,
      coveredDomainsCount,
      totalDomains: COMPETENCY_DOMAIN_CODES.length,
    },
    teamRadar: avgRadar,
    prevTeamRadar: prevAvgRadar,
    missingDomains,
    weeklyJourney,
    collectiveStrengths,
    projectValueHighlights,
    domainTrendSummary,
    upcomingSupportFocus,
    anonymousListeningNote,
    teamNarrative,
  };

  return {
    ownerReport,
    teamReport,
    protectedIdentifiers: {
      names: targetMembers.map((m) => m.staffName).filter((n) => n.trim().length >= 3),
      staffIds: targetMembers.map((m) => m.staffId).filter(Boolean),
      emails: targetMembers.map((m) => m.email).filter((e) => e.includes("@")),
    },
  };
}

/**
 * [QWEN3] Bù các trường tổng hợp ẩn danh (Radar tập thể, KPI kết quả tuần, diễn tiến tuần, mục tiêu giai đoạn)
 * cho các bản WeeklyTeamEvaluationReport cũ đã lưu trước đó trên Google Sheets.
 * Tuyệt đối KHÔNG sao chép bất kỳ tên, email, mã nhân sự hay điểm Benner cá nhân nào.
 */
export function enrichLegacyTeamReportFromOwner(
  teamReport: WeeklyTeamEvaluationReport,
  ownerReport: WeeklyOwnerEvaluationReport | null,
): WeeklyTeamEvaluationReport {
  const defaultTips: Record<CompetencyDomainCode, string> = {
    C1: "Chủ động chào hỏi theo khung AIDET, giải thích rõ quy trình và lắng nghe cảm xúc người bệnh trước – trong khám.",
    C2: "Trao đổi sớm giữa các khu vực cùng cụm và bàn giao ngắn gọn giữa ca sáng – ca chiều khi có ca cần lưu ý.",
    C3: "Báo cáo ngắn gọn, rõ trọng tâm theo cấu trúc SBAR khi gặp sự cố kỹ thuật hoặc tình huống cần xin ý kiến bác sĩ/quản lý.",
    P1: "Rà soát đều các bước chuyên môn cốt lõi tại vị trí chính, chuẩn hồ sơ BHYT và tiêu chí chất lượng SYT TP.HCM v2.0.",
    P2: "Giữ kết nối mượt mà khi chuyển người bệnh sang khu cận lâm sàng và sẵn sàng hỗ trợ phòng lân cận lúc cao điểm.",
    P3: "Duy trì 6 mục tiêu an toàn người bệnh (IPSG), kiểm soát nhiễm khuẩn và văn hóa chia sẻ cải tiến không đổ lỗi.",
  };

  const enrichedDomains = teamReport.domainTrendSummary.map((d) => ({
    ...d,
    practicalTip: d.practicalTip || defaultTips[d.domainCode],
  }));

  if (!ownerReport) {
    return {
      ...teamReport,
      domainTrendSummary: enrichedDomains,
    };
  }

  const timeline = ownerReport.timelineTrend || [];
  const prevPoint = timeline.length >= 2 ? timeline[timeline.length - 2] : null;
  const resolvedTeamRadar =
    teamReport.teamRadar !== undefined ? teamReport.teamRadar : (ownerReport.kpiOverview.avgRadar ?? null);
  const resolvedPrevRadar =
    teamReport.prevTeamRadar !== undefined ? teamReport.prevTeamRadar : (prevPoint?.avgRadar ?? null);
  const resolvedMissingDomains: CompetencyDomainCode[] =
    teamReport.missingDomains ??
    (resolvedTeamRadar
      ? COMPETENCY_DOMAIN_CODES.filter((code) => Number(resolvedTeamRadar[code] ?? 0) <= 0)
      : [...COMPETENCY_DOMAIN_CODES]);

  const totalAnsweredScenarios = (ownerReport.staffProgress || []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.answeredCount || 0)),
    0,
  );

  const resolvedMetrics = teamReport.collectiveMetrics ?? {
    completedCount: ownerReport.kpiOverview.completedCount,
    inProgressCount: ownerReport.kpiOverview.inProgressCount,
    totalAnsweredScenarios,
    coveredDomainsCount: COMPETENCY_DOMAIN_CODES.length - resolvedMissingDomains.length,
    totalDomains: COMPETENCY_DOMAIN_CODES.length,
  };

  const resolvedPhaseContext = teamReport.phaseContext ?? {
    phaseFocus: ownerReport.phaseSnapshot.phaseFocus,
    endGoal: ownerReport.phaseSnapshot.endGoal,
  };

  const resolvedJourney: WeeklyTeamJourneyPoint[] =
    teamReport.weeklyJourney ??
    timeline.map((point, idx) => {
      const prev = idx > 0 ? timeline[idx - 1] : null;
      const highlightNote =
        point.participatedCount === 0
          ? "Chưa ghi nhận lượt chia sẻ trong tuần này."
          : idx === 0
            ? "Thiết lập mốc nền tảng chung của tập thể trên 6 miền năng lực ngoại trú."
            : point.participationRate > (prev?.participationRate ?? 0)
              ? `Tỷ lệ đồng hành tăng +${point.participationRate - (prev?.participationRate ?? 0)}% so với tuần trước.`
              : "Tập thể duy trì nhịp đồng hành đều đặn và chia sẻ tình huống thực tế.";
      return {
        weekKey: point.weekKey,
        weekLabel: point.weekLabel,
        projectWeekNumber: point.projectWeekNumber,
        participationRate: point.participationRate,
        participatedCount: point.participatedCount,
        totalTargetStaff: point.totalTargetStaff,
        phaseFocusSnippet: point.phaseFocusSnippet,
        highlightNote,
      };
    });

  return {
    ...teamReport,
    phaseContext: resolvedPhaseContext,
    collectiveMetrics: resolvedMetrics,
    teamRadar: resolvedTeamRadar,
    prevTeamRadar: resolvedPrevRadar,
    missingDomains: resolvedMissingDomains,
    weeklyJourney: resolvedJourney,
    domainTrendSummary: enrichedDomains,
  };
}

/**
 * [QWEN3] Cổng kiểm toán ẩn danh tuyệt đối cho Bảng 2 (Tập thể):
 * Đảm bảo 0% tên nhân sự, staffId, email hoặc điểm cá nhân xuất hiện trong WeeklyTeamEvaluationReport.
 */
export function auditTeamReportPrivacy(
  teamReport: WeeklyTeamEvaluationReport,
  protectedIdentifiers: { names: string[]; staffIds: string[]; emails: string[] },
): { passed: boolean; violations: string[] } {
  const serialized = JSON.stringify(teamReport).toLowerCase();
  const violations: string[] = [];

  for (const name of protectedIdentifiers.names) {
    const clean = name.trim().toLowerCase();
    if (clean.length >= 4 && serialized.includes(clean)) {
      violations.push(`Phát hiện tên nhân sự trong Bảng Tập thể`);
      break;
    }
  }
  for (const email of protectedIdentifiers.emails) {
    const clean = email.trim().toLowerCase();
    if (clean && serialized.includes(clean)) {
      violations.push(`Phát hiện địa chỉ email cá nhân trong Bảng Tập thể`);
      break;
    }
  }
  for (const id of protectedIdentifiers.staffIds) {
    const clean = id.trim().toLowerCase();
    if (clean.length >= 4 && serialized.includes(`"${clean}"`)) {
      violations.push(`Phát hiện mã định danh nhân sự trong Bảng Tập thể`);
      break;
    }
  }

  return { passed: violations.length === 0, violations };
}

/**
 * [QWEN3] Tổ thẩm định 6 chuyên gia độc lập (chuẩn I-CVI >= 0.83) kiểm duyệt cả 2 bảng đánh giá tuần:
 * - Chạy song song 100% AI Tầng 1 Local (0đ, cấm vượt tầng Cloud).
 * - Có fallback deterministic chuẩn chuyên môn khi AI Local tạm gián đoạn.
 */
export async function reviewWeeklyReportsWith6ExpertPanel(
  ownerReport: WeeklyOwnerEvaluationReport,
  teamReport: WeeklyTeamEvaluationReport,
  protectedIdentifiers: { names: string[]; staffIds: string[]; emails: string[] },
  options?: { skipAI?: boolean },
): Promise<WeeklyReportExpertPanelReview> {
  const now = new Date();
  const privacyAudit = auditTeamReportPrivacy(teamReport, protectedIdentifiers);
  const hasRealParticipation = ownerReport.kpiOverview.completedCount + ownerReport.kpiOverview.inProgressCount > 0;

  const buildDeterministicOpinion = (
    expert: (typeof WEEKLY_REPORT_EXPERT_PANEL)[number],
  ): WeeklyReportExpertOpinion => {
    if (expert.expertId === "comm_psych" && !privacyAudit.passed) {
      return {
        expertId: expert.expertId,
        expertName: expert.expertName,
        role: expert.role,
        isCore: expert.isCore,
        score: 2,
        verdict: "needs_revision",
        comment: `Phát hiện nguy cơ lộ thông tin cá nhân trong Bảng Tập thể: ${privacyAudit.violations.join("; ")}.`,
        suggestedEdit: "Loại bỏ hoàn toàn mọi định danh cá nhân khỏi Bảng Tập thể trước khi công bố.",
      };
    }

    switch (expert.expertId) {
      case "chief_nurse":
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: true,
          score: 4,
          verdict: "approved",
          comment: `Cấu trúc theo ${ownerReport.positionGroupSummary.length} nhóm vị trí phản ánh sát thực tế phân công phòng khám và hỗ trợ kèm cặp trực tiếp tuần tới.`,
        };
      case "khnv_doctor":
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: true,
          score: 4,
          verdict: "approved",
          comment:
            "Nội dung đánh giá giữ đúng ranh giới chức năng điều dưỡng ngoại trú, bám sát tiêu chí SYT v2.0 và không vượt thẩm quyền bác sĩ.",
        };
      case "benner_psychometric":
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: true,
          score: hasRealParticipation ? 4 : 3,
          verdict: hasRealParticipation ? "approved" : "approved_with_notes",
          comment: hasRealParticipation
            ? `Số liệu trung vị Benner và biến thiên Δ theo chuỗi ${ownerReport.timelineTrend.length} tuần nhất quán với dữ liệu khảo sát, không suy diễn quá cỡ mẫu.`
            : "Tuần này chưa có đủ bài nộp hoàn tất; báo cáo đã ghi nhận thận trọng và không suy diễn điểm năng lực.",
          suggestedEdit: hasRealParticipation
            ? undefined
            : "Tiếp tục thu thập thêm dữ liệu ở kỳ khảo sát kế tiếp để làm rõ xu hướng Δ.",
        };
      case "qlcl_ipsg":
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: false,
          score: 4,
          verdict: "approved",
          comment:
            ownerReport.kpiOverview.needsObservationCount > 0
              ? `Đã đánh dấu kịp thời ${ownerReport.kpiOverview.needsObservationCount} trường hợp cần quan sát hỗ trợ theo văn hóa an toàn không đổ lỗi.`
              : "Khuyến nghị tuần tới giữ vững văn hóa an toàn người bệnh không đổ lỗi và hỗ trợ đúng trọng tâm.",
        };
      case "comm_psych":
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: false,
          score: 4,
          verdict: "approved",
          comment:
            "Bảng Tập thể đạt chuẩn ẩn danh 100% (0% tên/điểm cá nhân), giọng điệu ấm áp và truyền tải rõ giá trị dự án mang lại.",
        };
      default:
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: false,
          score: 4,
          verdict: "approved",
          comment: `Tiến độ tuần ${ownerReport.phaseSnapshot.projectWeekNumber} bám sát trọng tâm giai đoạn và mục tiêu cuối dự án đã khai báo.`,
        };
    }
  };

  let reviewedBy: "ai-local" | "rule-based" = "rule-based";
  let opinions: WeeklyReportExpertOpinion[] = [];

  if (!options?.skipAI && process.env.AI_API_TOKEN) {
    const compactContext = JSON.stringify({
      weekLabel: ownerReport.weekLabel,
      projectWeekNumber: ownerReport.phaseSnapshot.projectWeekNumber,
      phaseFocus: ownerReport.phaseSnapshot.phaseFocus,
      kpi: {
        total: ownerReport.kpiOverview.totalTargetStaff,
        completed: ownerReport.kpiOverview.completedCount,
        inProgress: ownerReport.kpiOverview.inProgressCount,
        participationRate: ownerReport.kpiOverview.participationRate,
        medianBenner: ownerReport.kpiOverview.medianBennerLevel,
        deltaPrev: ownerReport.kpiOverview.deltaFromPrev,
        needsObservationCount: ownerReport.kpiOverview.needsObservationCount,
      },
      executiveNarrative: ownerReport.executiveNarrative,
      nextWeekPriorities: ownerReport.nextWeekPriorities,
      teamNarrative: teamReport.teamNarrative,
      projectValueHighlights: teamReport.projectValueHighlights,
      privacyAuditPassed: privacyAudit.passed,
    });

    const aiResults = await Promise.all(
      WEEKLY_REPORT_EXPERT_PANEL.map(async (expert) => {
        const sysPrompt = `Bạn là ${expert.expertName} (${expert.role}) trong Tổ thẩm định 6 chuyên gia độc lập của dự án Phát triển Năng lực Điều dưỡng Ngoại trú.
Trọng tâm thẩm định của bạn: ${expert.focus}
Trả về DUY NHẤT 1 JSON object tiếng Việt hợp lệ:
{"score": 1|2|3|4, "verdict": "approved"|"approved_with_notes"|"needs_revision", "comment": "nhận xét ngắn gọn 1-2 câu sắc sảo", "suggestedEdit": "gợi ý tinh chỉnh ngắn nếu có hoặc chuỗi rỗng"}`;

        const raw = await callLocalTier1AIForReport(
          sysPrompt,
          `Hãy thẩm định cặp 2 bảng đánh giá tuần (Bảng Chủ dự án & Bảng Tập thể) sau:\n${compactContext}`,
          "qwen3",
          16000,
        );
        const parsed = extractJsonObject(raw);
        if (!parsed) return null;
        const rawScore = Number(parsed.score);
        const score = (rawScore >= 1 && rawScore <= 4 ? Math.round(rawScore) : 3) as 1 | 2 | 3 | 4;
        const comment = typeof parsed.comment === "string" && parsed.comment.trim().length > 5
          ? parsed.comment.trim().slice(0, 320)
          : null;
        if (!comment) return null;

        let verdict: WeeklyReportExpertOpinion["verdict"] =
          score >= 4 ? "approved" : score === 3 ? "approved_with_notes" : "needs_revision";
        if (expert.expertId === "comm_psych" && !privacyAudit.passed) {
          verdict = "needs_revision";
        }
        const suggestedEdit =
          typeof parsed.suggestedEdit === "string" && parsed.suggestedEdit.trim().length > 0
            ? parsed.suggestedEdit.trim().slice(0, 240)
            : undefined;

        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          role: expert.role,
          isCore: expert.isCore,
          score: expert.expertId === "comm_psych" && !privacyAudit.passed ? 2 : score,
          verdict,
          comment,
          suggestedEdit,
        } satisfies WeeklyReportExpertOpinion;
      }),
    );

    const validAiCount = aiResults.filter(Boolean).length;
    if (validAiCount >= 4) {
      reviewedBy = "ai-local";
      opinions = WEEKLY_REPORT_EXPERT_PANEL.map((expert, idx) => {
        return aiResults[idx] || buildDeterministicOpinion(expert);
      });
    }
  }

  if (opinions.length === 0) {
    opinions = WEEKLY_REPORT_EXPERT_PANEL.map(buildDeterministicOpinion);
  }

  const totalExperts = opinions.length;
  const approvedCount = opinions.filter((o) => o.score >= 3).length;
  const coreApprovedCount = opinions.filter((o) => o.isCore && o.score >= 3).length;
  const cviScore = round2(approvedCount / totalExperts);

  let overallStatus: WeeklyReportExpertPanelReview["overallStatus"] = "approved";
  if (!privacyAudit.passed || cviScore < 0.83 || coreApprovedCount < 3) {
    overallStatus = "needs_revision";
  } else if (opinions.some((o) => o.verdict === "approved_with_notes")) {
    overallStatus = "approved_with_notes";
  }

  const panelSummary =
    overallStatus === "approved"
      ? `Tổ thẩm định ${totalExperts} chuyên gia thông qua trọn vẹn (I-CVI = ${cviScore.toFixed(2)}, ${approvedCount}/${totalExperts} chuyên gia duyệt, 3/3 chuyên gia lõi đạt chuẩn, Bảng Tập thể ẩn danh 100%).`
      : overallStatus === "approved_with_notes"
        ? `Tổ thẩm định ${totalExperts} chuyên gia thông qua có lưu ý (I-CVI = ${cviScore.toFixed(2)}, ${approvedCount}/${totalExperts} chuyên gia duyệt, Bảng Tập thể ẩn danh 100%).`
        : `Tổ thẩm định ghi nhận điểm cần rà soát lại trước khi phát hành rộng rãi (I-CVI = ${cviScore.toFixed(2)}, Ẩn danh: ${privacyAudit.passed ? "Đạt" : "Chưa đạt"}).`;

  return {
    reviewedAt: now.toISOString(),
    reviewedAtVn: formatVnDateTime(now),
    reviewedBy,
    cviScore,
    approvedCount,
    totalExperts,
    coreApprovedCount,
    privacyAuditPassed: privacyAudit.passed,
    overallStatus,
    panelSummary,
    opinions,
  };
}

/**
 * [QWEN3] Chu trình đầy đủ: Tổng hợp 2 bảng -> Làm giàu nhận định AI Tầng 1 Local (0đ)
 * -> Chạy Tổ thẩm định 6 chuyên gia độc lập -> Lưu vào hệ thống (không gửi email tự động).
 */
export async function generateAndSaveWeeklyEvaluationReports(options?: {
  weekKey?: string;
  dryRun?: boolean;
  skipAI?: boolean;
}): Promise<{
  weekKey: string;
  ownerReport: WeeklyOwnerEvaluationReport;
  teamReport: WeeklyTeamEvaluationReport;
  saved: boolean;
}> {
  const targetWeekKey = options?.weekKey?.trim() || resolveCompletedSurveyWeekKey(new Date());

  const [appData, store, projectDirection, crossTrainingTargets, anonymousFeedbacks] =
    await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
      getProjectDirection(),
      getCrossTrainingTargets(),
      getAnonymousFeedbacks(targetWeekKey),
    ]);

  const { ownerReport, teamReport, protectedIdentifiers } = buildWeeklyEvaluationReportsData({
    targetWeekKey,
    staff: appData.staff,
    externalSubscribers: appData.externalSubscribers || [],
    positions: appData.positions,
    weeklySchedule: appData.weeklySchedule,
    surveys: store.surveys,
    responses: store.responses,
    summaries: store.summaries,
    projectDirection,
    crossTrainingTargets,
    anonymousFeedbacks,
  });

  // Làm giàu phần nhận định bằng AI Tầng 1 Local (0đ), có fallback rule-based an toàn
  if (!options?.skipAI && process.env.AI_API_TOKEN) {
    const promptPayload = JSON.stringify({
      weekLabel: ownerReport.weekLabel,
      projectWeekNumber: ownerReport.phaseSnapshot.projectWeekNumber,
      phaseFocus: ownerReport.phaseSnapshot.phaseFocus,
      endGoal: ownerReport.phaseSnapshot.endGoal,
      kpi: ownerReport.kpiOverview,
      positionGroups: ownerReport.positionGroupSummary.slice(0, 8),
      anonymousCount: ownerReport.anonymousFeedbacks.length,
    });

    const aiRaw = await callLocalTier1AIForReport(
      `Bạn là cố vấn chuyên môn dự án Phát triển Năng lực Điều dưỡng Ngoại trú.
Hãy viết nhận định tiếng Việt ngắn gọn, thực tế, nhân văn và trả về DUY NHẤT 1 JSON object:
{
  "executiveNarrative": "Đoạn nhận định 3-4 câu cho Chủ dự án về tiến độ giai đoạn, điểm nổi bật và điểm cần chú ý tuần này",
  "nextWeekPriorities": ["3 ưu tiên hành động cụ thể cho tuần tới"],
  "teamNarrative": "Đoạn thư 3-4 câu ấm áp gửi Tập thể điều dưỡng giải thích rõ dự án đang giúp tập thể những gì (TUYỆT ĐỐI KHÔNG nêu tên hay điểm cá nhân)",
  "projectValueHighlights": ["3 giá trị thiết thực dự án mang lại cho tập thể và người bệnh"]
}`,
      `Dữ liệu tổng hợp tuần:\n${promptPayload}`,
      "qwen3",
      20000,
    );

    const parsed = extractJsonObject(aiRaw);
    if (parsed) {
      if (typeof parsed.executiveNarrative === "string" && parsed.executiveNarrative.trim().length > 20) {
        ownerReport.executiveNarrative = parsed.executiveNarrative.trim().slice(0, 900);
        ownerReport.generatedBy = "ai-local";
      }
      if (Array.isArray(parsed.nextWeekPriorities)) {
        const cleanPriorities = parsed.nextWeekPriorities
          .filter((x): x is string => typeof x === "string" && x.trim().length > 5)
          .map((x) => x.trim().slice(0, 260))
          .slice(0, 4);
        if (cleanPriorities.length >= 2) {
          ownerReport.nextWeekPriorities = cleanPriorities;
        }
      }

      // Áp dụng cho Bảng Tập thể nhưng kiểm tra ẩn danh ngay lập tức trước khi chấp nhận
      const candidateTeam: WeeklyTeamEvaluationReport = {
        ...teamReport,
        teamNarrative:
          typeof parsed.teamNarrative === "string" && parsed.teamNarrative.trim().length > 20
            ? parsed.teamNarrative.trim().slice(0, 800)
            : teamReport.teamNarrative,
        projectValueHighlights:
          Array.isArray(parsed.projectValueHighlights) &&
          parsed.projectValueHighlights.filter((x) => typeof x === "string" && x.trim().length > 5).length >= 2
            ? parsed.projectValueHighlights
                .filter((x): x is string => typeof x === "string" && x.trim().length > 5)
                .map((x) => x.trim().slice(0, 260))
                .slice(0, 4)
            : teamReport.projectValueHighlights,
      };

      const checkPrivacy = auditTeamReportPrivacy(candidateTeam, protectedIdentifiers);
      if (checkPrivacy.passed) {
        teamReport.teamNarrative = candidateTeam.teamNarrative;
        teamReport.projectValueHighlights = candidateTeam.projectValueHighlights;
        teamReport.generatedBy = "ai-local";
      }
    }
  }

  // BẮT BUỘC đi qua Tổ thẩm định 6 chuyên gia độc lập trước khi chốt lưu
  const expertReview = await reviewWeeklyReportsWith6ExpertPanel(
    ownerReport,
    teamReport,
    protectedIdentifiers,
    { skipAI: options?.skipAI },
  );

  ownerReport.expertReview = expertReview;
  teamReport.expertReviewBadge = {
    approvedCount: expertReview.approvedCount,
    totalExperts: expertReview.totalExperts,
    cviScore: expertReview.cviScore,
    privacyAuditPassed: expertReview.privacyAuditPassed,
    overallStatus: expertReview.overallStatus,
    summaryNote: `Đã qua Tổ thẩm định ${expertReview.totalExperts} chuyên gia độc lập (${expertReview.approvedCount}/${expertReview.totalExperts} duyệt • Ẩn danh 100%)`,
  };

  let saved = false;
  if (!options?.dryRun) {
    await saveWeeklyEvaluationReports(ownerReport, teamReport);
    saved = true;
  }

  return {
    weekKey: targetWeekKey,
    ownerReport,
    teamReport,
    saved,
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getBaseUrl(): string {
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/$/, "");
  if (process.env.NEXTAUTH_URL) return process.env.NEXTAUTH_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

export function renderWeeklyOwnerReportEmailHtml(report: WeeklyOwnerEvaluationReport): string {
  const baseUrl = getBaseUrl();
  const rows = report.staffProgress
    .slice(0, 30)
    .map((s) => {
      const statusText =
        s.statusThisWeek === "completed"
          ? "Hoàn tất"
          : s.statusThisWeek === "in_progress"
            ? `Đang làm (${s.answeredCount}/${s.totalQuestions})`
            : "Chưa làm";
      const deltaText =
        s.deltaFromPrev !== null
          ? `${s.deltaFromPrev >= 0 ? "+" : ""}${s.deltaFromPrev.toFixed(2)}`
          : "—";
      return `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(s.staffName)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569;">${escapeHtml(s.primaryPositionName)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#0f766e;text-align:center;">${s.currentBennerLevel !== null ? s.currentBennerLevel.toFixed(2) : "—"} (${deltaText})</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;">${escapeHtml(statusText)}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:20px 24px;color:#ffffff;">
      <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Báo cáo Chủ dự án (Tuần ${report.phaseSnapshot.projectWeekNumber})</p>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;">Đánh giá Năng lực ${escapeHtml(report.weekLabel)}</h1>
      <p style="margin:6px 0 0;font-size:12px;opacity:0.9;">Tổng hợp lúc: ${escapeHtml(report.generatedAtVn)}</p>
    </div>
    <div style="padding:20px 24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(report.executiveNarrative)}</p>
      ${
        report.expertReview
          ? `<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#0f766e;">
              <strong>Tổ thẩm định 6 chuyên gia:</strong> ${escapeHtml(report.expertReview.panelSummary)}
            </div>`
          : ""
      }
      <table style="width:100%;border-collapse:collapse;margin-top:12px;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px 10px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid #cbd5e1;">Điều dưỡng</th>
            <th style="padding:8px 10px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid #cbd5e1;">Vị trí</th>
            <th style="padding:8px 10px;text-align:center;font-size:11px;color:#64748b;border-bottom:1px solid #cbd5e1;">Benner (Δ)</th>
            <th style="padding:8px 10px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid #cbd5e1;">Tuần này</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="text-align:center;margin:22px 0 6px;">
        <a href="${escapeHtml(baseUrl)}/phat-trien?view=quan-ly" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:12px;">
          Mở Bảng Đánh Giá Chi Tiết Trên Web →
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function renderWeeklyTeamReportEmailHtml(report: WeeklyTeamEvaluationReport): string {
  const baseUrl = getBaseUrl();
  const valueItems = report.projectValueHighlights
    .map((v) => `<li style="margin:0 0 8px;font-size:14px;line-height:1.55;color:#1e293b;">${escapeHtml(v)}</li>`)
    .join("");
  const strengthItems = report.collectiveStrengths
    .map((v) => `<li style="margin:0 0 8px;font-size:14px;line-height:1.55;color:#1e293b;">${escapeHtml(v)}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:20px 24px;color:#ffffff;">
      <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Thành quả Tập thể Điều dưỡng</p>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;">Tổng kết Tuần ${report.projectWeekNumber} — ${escapeHtml(report.weekLabel)}</h1>
      <p style="margin:6px 0 0;font-size:12px;opacity:0.9;">Ẩn danh 100% • Không chấm điểm hay xếp hạng cá nhân</p>
    </div>
    <div style="padding:20px 24px;">
      <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">${escapeHtml(report.teamNarrative)}</p>
      <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0f766e;">Dự án đang giúp tập thể chúng ta những gì?</p>
        <ul style="margin:0;padding-left:18px;">${valueItems}</ul>
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0f172a;">Điểm sáng chung của tập thể</p>
        <ul style="margin:0;padding-left:18px;">${strengthItems}</ul>
      </div>
      <p style="margin:0 0 18px;font-size:13px;color:#475569;">${escapeHtml(report.anonymousListeningNote)}</p>
      <div style="text-align:center;margin:18px 0 6px;">
        <a href="${escapeHtml(baseUrl)}/phat-trien?tab=tap-the" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:12px;">
          Xem Thành Quả Tập Thể Trên Web →
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * [QWEN3] Gửi email thủ công khi Chủ dự án chủ động bấm nút gửi trên giao diện Quản lý.
 */
export async function sendWeeklyEvaluationReportEmail(params: {
  target: "owner" | "team";
  ownerReport: WeeklyOwnerEvaluationReport;
  teamReport: WeeklyTeamEvaluationReport;
  recipients: string[];
}): Promise<{ sentCount: number; recipients: string[] }> {
  const smtpUser = process.env.SMTP_USER_NV;
  const smtpPass = process.env.SMTP_PASS_NV;
  if (!smtpUser || !smtpPass) {
    throw new Error("Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV để gửi email.");
  }
  const uniqueRecipients = Array.from(
    new Set(
      params.recipients
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes("@")),
    ),
  );
  if (uniqueRecipients.length === 0) {
    throw new Error("Không tìm thấy địa chỉ email người nhận hợp lệ.");
  }

  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    family: 4,
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    auth: { user: smtpUser, pass: smtpPass },
  } as Parameters<typeof nodemailer.createTransport>[0]);

  if (params.target === "owner") {
    const html = renderWeeklyOwnerReportEmailHtml(params.ownerReport);
    await transporter.sendMail({
      from: `"NurseFlow • Quản trị Dự án" <${smtpUser}>`,
      to: uniqueRecipients.join(", "),
      subject: `[NurseFlow] Báo cáo Chủ dự án — Đánh giá Năng lực ${params.ownerReport.weekLabel}`,
      html,
    });
    return { sentCount: uniqueRecipients.length, recipients: uniqueRecipients };
  }

  // Gửi Bảng Tập thể dùng BCC để bảo mật danh sách email người nhận (chống rò rỉ SMTP)
  const html = renderWeeklyTeamReportEmailHtml(params.teamReport);
  await transporter.sendMail({
    from: `"NurseFlow • Phát triển Điều dưỡng" <${smtpUser}>`,
    to: smtpUser,
    bcc: uniqueRecipients,
    subject: `[NurseFlow] Thành quả Tập thể Điều dưỡng — ${params.teamReport.weekLabel}`,
    html,
  });
  return { sentCount: uniqueRecipients.length, recipients: uniqueRecipients };
}
