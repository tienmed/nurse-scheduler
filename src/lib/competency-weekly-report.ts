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
  appendExpertPanelActivityLog,
  getAnonymousFeedbacks,
  getCrossTrainingTargets,
  getProjectDirection,
  isRealCompetencySummaryRow,
  listExpertPanelActivityLogs,
  loadCompetencySnapshot,
  loadCompetencyStore,
  saveCompetencySummary,
  saveExpertOrientationConsultation,
  saveIndividualExpertEvaluation,
  savePracticalLessonsRegistry,
  saveStaffOrientation,
  saveWeeklyEvaluationReports,
  type ProjectOwnerDirection,
  type StaffOrientationConfig,
} from "@/lib/competency-store";
import { mergeAutoSuggestedTargets } from "@/lib/competency-orientation";
import {
  extractAutoSuggestedTargetItems,
  runOwnerStrategicAdvisoryPanel,
} from "@/lib/competency-owner-advisory-panel";
import {
  buildProjectWideDisagreementRemediations,
  synthesizePracticalLessonsFromExpertEvaluations,
} from "@/lib/competency-practical-lessons";
import { evaluateCompetencyWith6ExpertPanel } from "@/lib/competency-ai";
import {
  aggregateFlaggedSkippedQuestions,
  classifySurveySkips,
  MIN_COMPLETION_RATIO_FOR_TEAM_AVG,
} from "@/lib/competency-skip-analytics";
import {
  assertBlindingClean,
  buildEvidenceFirstSystemPrompt,
  buildPeriodicExpertGovernanceReport,
  extractJsonObjectSafe,
  INDEPENDENT_6_EXPERT_PANEL,
  NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
  PHASE1_EXPERTS,
  PHASE2_RED_TEAM_EXPERT,
  recordExpertModelUsage,
  runTwoPhaseIndependentPanel,
  sanitizeBlindedText,
} from "@/lib/independent-expert-panel";
import { callShopAIKeyExpertModels } from "@/lib/shopaikey-expert-gateway";
import { callLocalTier1Gateway } from "@/lib/local-tier1-ai-gateway";
import { synthesizeAndSaveWeeklyProjectJournal } from "@/lib/project-journal-service";
import type {
  CompetencyDomainCode,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  ExpertModelsUsageCount,
  ExpertPanelActivityLogEntry,
  ExternalSubscriber,
  IndividualExpertPanelReport,
  Position,
  PracticalLessonsSynthesisSummary,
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

export const WEEKLY_REPORT_EXPERT_PANEL = INDEPENDENT_6_EXPERT_PANEL;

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
 * [QWEN3] Gọi AI Tầng 1 Local (0đ, cấm tuyệt đối vượt tầng Cloud) qua LocalTier1AiGateway.
 * Primary: qwen3 (PNT_QWEN4_URL -> qwen4-35b-a3b), Fallback: qwen25 (PNT_QWEN_URL -> qwen2.5-7b).
 * Cụm nội viện không bắt buộc AI_API_TOKEN (gateway tự đính Authorization header nếu có).
 */
async function callLocalTier1AIForReport(
  systemPrompt: string,
  userPrompt: string,
  model: "qwen3" | "qwen25" = "qwen3",
  timeoutMs = 20000,
): Promise<string | null> {
  const result = await callLocalTier1Gateway({
    systemPrompt,
    userPrompt,
    preferredModel: model,
    fallbackModels: model === "qwen3" ? ["qwen25"] : [],
    maxTokens: 2048,
    temperature: 0.4,
    timeoutMs,
    fallbackTimeoutMs: 14000,
  });
  return result?.text ?? null;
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
  individualExpertEvaluations?: Record<string, IndividualExpertPanelReport>;
  skipMetaBySurveyKey?: Record<string, Record<number, import("@/lib/types").QuestionSkipMeta>>;
  excludedBankScenarios?: import("@/lib/types").ExcludedBankScenarioItem[];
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
        staffId: ext.id,
        staffName: ext.name,
        email: ext.email || "",
        isExternal: true,
        primaryPositionName: profile.primaryPositionName || ext.unit || "Điều dưỡng Tổng quát (Ngoài PK)",
      };
    }),
  ];

  const totalTargetStaff = targetMembers.length;
  const realSurveys = input.surveys.filter(isRealSurveyRow);
  const realSummaries = input.summaries.filter(isRealCompetencySummaryRow);

  // Tập hợp toàn bộ các tuần lịch sử <= targetWeekKey
  const allWeekSet = new Set<string>([targetWeekKey]);
  for (const sm of realSummaries) {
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
    const wkSummaries = realSummaries.filter((sm) => sm.weekKey === wk);
    const uniqueStaff = new Set<string>(wkSummaries.map((sm) => sm.staffId));
    for (const resp of input.responses) {
      if (resp.weekKey === wk) uniqueStaff.add(resp.staffId);
    }
    const participatedCount = uniqueStaff.size;
    const participationRate =
      totalTargetStaff > 0 ? Math.min(100, Math.round((participatedCount / totalTargetStaff) * 100)) : 0;

    // Lọc nhiễu thống kê tập thể: chỉ đưa vào trung bình/trung vị tập thể khi đạt >= 50% số câu hỏi
    const eligibleWkSummaries = wkSummaries.filter((sm) => {
      const sv = realSurveys.find((s) => s.staffId === sm.staffId && s.weekKey === wk);
      if (!sv || !Array.isArray(sv.questions) || sv.questions.length === 0) return true;
      const svResps = input.responses.filter(
        (r) => r.staffId === sm.staffId && r.weekKey === wk,
      );
      if (svResps.length === 0) return true;
      const answered = new Set(svResps.map((r) => r.questionIndex)).size;
      return answered / sv.questions.length >= MIN_COMPLETION_RATIO_FOR_TEAM_AVG;
    });

    const benners = eligibleWkSummaries
      .map((sm) => averageRadar(sm.radar))
      .filter((v): v is number => v !== null);
    const avgRadar = computeAvgRadar(eligibleWkSummaries.map((sm) => sm.radar));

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
    const memberSummaries = realSummaries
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
    const thisWeekSkipMeta =
      input.skipMetaBySurveyKey?.[`${targetWeekKey}::${member.staffId}`] || null;
    const skipProfile =
      thisWeekSurvey && (answeredCount > 0 || (thisWeekSkipMeta && Object.keys(thisWeekSkipMeta).length > 0))
        ? classifySurveySkips(thisWeekSurvey, thisWeekResponses, thisWeekSkipMeta)
        : null;
    const skipReasonSummary: Partial<Record<import("@/lib/types").SkipReasonCode, number>> | undefined =
      skipProfile
        ? Object.fromEntries(
            Object.entries(skipProfile.reasonCounts).filter(([, count]) => count > 0),
          )
        : undefined;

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

    const structuredEval =
      input.individualExpertEvaluations?.[`${targetWeekKey}::${member.staffId}`] || null;
    const parsedConsensus = parseConsensusFromInsight(
      thisWeekSummary?.aiInsightManager || prevSummary?.aiInsightManager,
    );
    const consensusPercent = structuredEval
      ? structuredEval.consensusPercent
      : parsedConsensus.consensusPercent;
    const consensusStatus = structuredEval ? structuredEval.consensusStatus : null;
    const expertRespondedCount = structuredEval ? structuredEval.respondedCount : null;
    const expertSpread = structuredEval ? structuredEval.spread : null;
    const disagreementSummary =
      structuredEval?.consensusStatus === "not_reached"
        ? structuredEval.disagreementSynthesis?.summary || null
        : null;
    const disagreementPoints =
      structuredEval?.consensusStatus === "not_reached"
        ? structuredEval.disagreementSynthesis?.divergencePoints || []
        : [];
    const needsDirectObservation = structuredEval
      ? structuredEval.needsDirectObservation
      : parsedConsensus.needsDirectObservation;

    const weakDomains = latestForScore?.weakDomains || [];
    const weakLabels = weakDomains
      .slice(0, 2)
      .map((d) => COMPETENCY_DOMAINS[d]?.shortLabel || d)
      .join(", ");

    const posNameLower = member.primaryPositionName.toLowerCase();
    const bhytFocus =
      member.isExternal &&
      (posNameLower.includes("tổng quát") ||
        posNameLower.includes("nữ hộ sinh") ||
        posNameLower.includes("sản - phụ"))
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
    } else if (consensusStatus === "not_reached") {
      shortRecommendation = `Hội đồng 6 chuyên gia chưa đạt đồng thuận (${consensusPercent ?? 0}%, biên độ ${expertSpread !== null ? expertSpread.toFixed(1) : "?"} bậc) — Chủ dự án xem lý do bất đồng tổng hợp và quan sát trực tiếp tại ${member.primaryPositionName}.`;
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
      confidenceLevel: skipProfile?.confidenceLevel,
      eligibleForTeamAverage: skipProfile ? skipProfile.eligibleForTeamAverage : statusThisWeek === "completed",
      dropOffSkipCount: skipProfile?.dropOffCount ?? 0,
      selectiveSkipCount: skipProfile?.selectiveSkipCount ?? 0,
      skipReasonSummary:
        skipReasonSummary && Object.keys(skipReasonSummary).length > 0
          ? skipReasonSummary
          : undefined,
      completedWeeksTotal: memberSummaries.length,
      currentBennerLevel,
      prevBennerLevel,
      baselineBennerLevel,
      deltaFromPrev,
      deltaFromBaseline,
      radar: effectiveRadar,
      weakDomains,
      consensusPercent,
      consensusStatus,
      expertRespondedCount,
      expertSpread,
      disagreementSummary,
      disagreementPoints,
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
      const eligibleItems = items.filter((i) => i.eligibleForTeamAverage !== false);
      const benners = eligibleItems
        .map((i) => i.currentBennerLevel)
        .filter((v): v is number => v !== null);
      const deltas = eligibleItems
        .map((i) => i.deltaFromPrev)
        .filter((v): v is number => v !== null);
      const radars = eligibleItems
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

  const projectWideDisagreementInsights = buildProjectWideDisagreementRemediations(
    targetWeekKey,
    Object.values(input.individualExpertEvaluations || {}),
  );

  const nextWeekPriorities: string[] = [];
  if (projectWideDisagreementInsights.length > 0) {
    nextWeekPriorities.push(
      `Áp dụng ${projectWideDisagreementInsights.length} gợi ý khắc phục từ các điểm chưa đạt đồng thuận của Hội đồng 6 Chuyên gia vào bộ sinh câu hỏi tuần tới cho toàn bộ dự án (ưu tiên tình huống & cách xử lý thực tế tại phòng khám).`,
    );
  }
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

  const domainInsightTemplates: Record<
    CompetencyDomainCode,
    { growing: string; steady: string; focus: string; supportAction: string }
  > = {
    C1: {
      growing: "Tập thể đang giao tiếp ngày càng điềm tĩnh và rõ ràng hơn với người bệnh, giúp giảm hẳn căng thẳng lúc đông khách.",
      steady: "Anh chị em giữ được thái độ đón tiếp tôn trọng và thân thiện với người bệnh trong nhịp khám hằng ngày.",
      focus: "Nhiều tình huống người bệnh lo âu, chờ lâu hoặc thắc mắc chi phí vẫn gây áp lực trong ca trực — dự án sẽ tổng hợp các câu nói giải thích gọn, dễ chạm để anh chị em dùng ngay.",
      supportAction: "Biên soạn ngắn các mẫu trao đổi hạ nhiệt khi người bệnh chờ lâu, lo âu hoặc hỏi về chi phí/BHYT để điều dưỡng áp dụng ngay tại sảnh và phòng khám.",
    },
    C2: {
      growing: "Sự ăn ý và chủ động đỡ đần nhau giữa các điều dưỡng trong ca là điểm tựa rất rõ giúp tập thể vượt qua giờ cao điểm nhẹ nhàng hơn.",
      steady: "Tinh thần tôn trọng và hỗ trợ đồng nghiệp trong ca làm việc đang là nền tảng gắn kết rất đáng quý của cả phòng khám.",
      focus: "Một số tình huống bàn giao ca hoặc góp ý thẳng thắn giữa đồng nghiệp vẫn còn e ngại — dự án sẽ chia sẻ cách trao đổi rõ việc, nhẹ lòng mà vẫn giữ hòa khí.",
      supportAction: "Chia sẻ cách bàn giao nhanh giữa ca sáng – ca chiều và cách nhắc nhau an toàn trên tinh thần đồng đội, không gây căng thẳng nội bộ.",
    },
    C3: {
      growing: "Cách báo cáo tình huống bất thường cho bác sĩ và quản lý ngày càng mạch lạc, giúp quyết định xử trí kịp thời hơn.",
      steady: "Điều dưỡng phối hợp đều nhịp với bác sĩ trong các chỉ định thường quy tại phòng khám.",
      focus: "Khi gặp ca bất thường, chỉ định lệch phạm vi hoặc cần báo gấp cho bác sĩ, nhiều anh chị em vẫn còn băn khoăn cách trình bày để vừa nhanh vừa đúng vai trò — dự án sẽ hỗ trợ mẫu báo cáo ngắn theo SBAR.",
      supportAction: "Cung cấp mẫu báo cáo nhanh SBAR (30 giây) khi cần trao đổi ca bất thường hoặc rà soát lại chỉ định với bác sĩ, giúp điều dưỡng tự tin và được bảo vệ đúng vai trò.",
    },
    P1: {
      growing: "Tay nghề và sự tự tin khi xử lý tình huống đặc thù tại vị trí chính của tập thể đang vững lên thấy rõ qua từng tuần.",
      steady: "Tập thể giữ vững nhịp chuyên môn cốt lõi tại từng vị trí phụ trách hằng ngày.",
      focus: "Khi bước sâu vào các tình huống khó ngay tại vị trí chính (lỗi HIS, máy trục trặc, hồ sơ nhạy cảm), tập thể cần thêm các bước xử lý chuẩn hóa để không phải tự xoay xở một mình.",
      supportAction: "Chuyển hóa các tình huống khó hay gặp ngay tại từng vị trí chính thành hướng dẫn ngắn gọn, rõ bước xử lý để điều dưỡng bớt lúng túng khi gặp sự cố đột xuất.",
    },
    P2: {
      growing: "Khả năng linh hoạt sang hỗ trợ phòng lân cận lúc quá tải đang tiến bộ rõ, giúp cả cụm phòng khám chia tải nhịp nhàng hơn.",
      steady: "Anh chị em sẵn sàng phối hợp cùng các khu vực kế bên khi lượng khách tăng đột biến.",
      focus: "Khi phải sang phụ một phòng khác trong cụm, việc chưa quen mặt bằng và quy trình riêng dễ tạo cảm giác chới với — dự án sẽ làm gọn các điểm cần nhớ nhất cho từng cụm phòng.",
      supportAction: "Rút gọn các điểm cần nhớ khi sang phụ phòng lân cận cùng cụm khu vực, giúp anh chị em bắt nhịp nhanh và không bị ngợp lúc tăng cường.",
    },
    P3: {
      growing: "Ý thức kiểm soát nhiễm khuẩn, an toàn người bệnh và rà soát hồ sơ BHYT/BHXH đang trở thành thói quen chắc chắn của tập thể.",
      steady: "Tập thể duy trì đều các nguyên tắc an toàn người bệnh và kiểm soát nhiễm khuẩn cơ bản trong ca trực.",
      focus: "Các quy định mới về BHYT, giấy nghỉ BHXH, KSK định kỳ và báo cáo sự cố dễ gây lo lắng nếu phải tự nhớ hết — dự án sẽ chắt lọc thành các lưu ý thực tế dễ tra cứu.",
      supportAction: "Tóm lược các điểm dễ sai sót nhất về hồ sơ BHYT/BHXH, kiểm soát nhiễm khuẩn và quy trình báo cáo sự cố không đổ lỗi để bảo vệ an toàn cho cả người bệnh lẫn điều dưỡng.",
    },
  };

  const domainTrendSummary: WeeklyTeamDomainTrendItem[] = COMPETENCY_DOMAIN_CODES.map((code) => {
    const meta = COMPETENCY_DOMAINS[code];
    const curr = avgRadar?.[code] || 0;
    const prev = prevAvgRadar?.[code] || 0;
    const diff = curr > 0 && prev > 0 ? round2(curr - prev) : 0;
    const tpl = domainInsightTemplates[code];

    let trendStatus: "growing" | "steady" | "focus" = "steady";
    let trendLabel = "Duy trì ổn định";
    let deltaDirection: "up" | "flat" | "focus" = "flat";
    let collectiveHighlight = tpl.steady;

    if (curr === 0) {
      trendStatus = "steady";
      trendLabel = "Đang tích lũy dữ liệu chung";
      deltaDirection = "flat";
      collectiveHighlight = `Hệ thống đang tiếp tục ghi nhận thêm trải nghiệm thực tế của tập thể ở mảng ${meta.fullLabel.toLowerCase()} trong các tuần tới.`;
    } else if (diff >= 0.12 || (curr >= 3.5 && diff >= 0)) {
      trendStatus = "growing";
      trendLabel = diff >= 0.12 ? "Đang vững lên rõ rệt" : "Điểm sáng của tập thể";
      deltaDirection = "up";
      collectiveHighlight = tpl.growing;
    } else if (curr < 3.0 || diff <= -0.15) {
      trendStatus = "focus";
      trendLabel = "Trọng tâm hỗ trợ sắp tới";
      deltaDirection = "focus";
      collectiveHighlight = tpl.focus;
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

  const sortedDomainsByScore = [...domainTrendSummary].sort((a, b) => {
    const scoreA = avgRadar?.[a.domainCode] ?? 0;
    const scoreB = avgRadar?.[b.domainCode] ?? 0;
    return scoreB - scoreA;
  });

  const collectiveStrengths: string[] =
    growingDomains.length > 0
      ? growingDomains.slice(0, 3).map((d) => `${d.domainLabel}: ${d.collectiveHighlight}`)
      : sortedDomainsByScore
          .filter((d) => d.trendStatus !== "focus" && (avgRadar?.[d.domainCode] ?? 0) > 0)
          .slice(0, 2)
          .map((d) => `${d.domainLabel}: ${d.collectiveHighlight}`);

  if (collectiveStrengths.length < 2) {
    collectiveStrengths.push(
      "Mỗi lượt chia sẻ thật vào cuối tuần đang giúp dự án nhìn sát vào áp lực thực tế của từng vị trí thay vì chỉ suy đoán trên giấy.",
    );
  }
  if (collectiveStrengths.length < 2) {
    collectiveStrengths.push(
      "Tập thể luôn giữ tinh thần sẵn sàng hỗ trợ nhau trong ca làm việc — đây là nền tảng quan trọng nhất để cùng nâng tay nghề.",
    );
  }

  const projectValueHighlights: string[] = [
    "Lắng nghe trực tiếp từ chính tình huống thật mà điều dưỡng đang gặp mỗi ngày để quay lại gỡ khó, không áp đặt lý thuyết xa rời phòng khám.",
    "Giúp mỗi điều dưỡng bớt cô đơn khi đối mặt với ca khó, người bệnh bức xúc hay quy định BHYT/pháp lý mới nhờ có hướng dẫn ngắn, rõ và được bảo vệ đúng vai trò.",
    "Từng bước xây dựng sự ăn ý giữa các phòng để lúc đông khách hay có người nghỉ phép, anh chị em sang phụ nhau vẫn thấy vững tay và nhẹ lòng.",
  ];

  const upcomingSupportFocus: string[] =
    focusDomains.length > 0
      ? focusDomains
          .slice(0, 3)
          .map((d) => domainInsightTemplates[d.domainCode].supportAction)
      : sortedDomainsByScore
          .slice(-2)
          .reverse()
          .map((d) => domainInsightTemplates[d.domainCode].supportAction);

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

  const topStrengthLabels = (
    growingDomains.length > 0 ? growingDomains : sortedDomainsByScore.slice(0, 2)
  )
    .slice(0, 2)
    .map((d) => d.domainLabel);
  const gapLabels = (
    focusDomains.length > 0 ? focusDomains : sortedDomainsByScore.slice(-2).reverse()
  )
    .slice(0, 2)
    .map((d) => d.domainLabel);
  const participationDeltaText = prevPoint
    ? participationRate > prevPoint.participationRate
      ? `tăng từ ${prevPoint.participationRate}% lên ${participationRate}%`
      : participationRate < prevPoint.participationRate
        ? `tạm chùng nhẹ từ ${prevPoint.participationRate}% xuống ${participationRate}%`
        : `giữ đều ở mức ${participationRate}%`
    : `đạt ${participationRate}% trong tuần đầu tiên`;

  const teamNarrative =
    participatedCount === 0
      ? `Chào anh chị em điều dưỡng! Dự án Phát triển Năng lực bước sang tuần thứ ${projectWeekNumber} (${weekLabel}) với mong muốn duy nhất là lắng nghe đúng những vướng mắc thật trong ca trực để cùng nhau tháo gỡ, tuyệt đối không chấm điểm hay tạo áp lực. Khi nào rảnh tay vào cuối tuần, mỗi lượt chia sẻ của anh chị em đều rất quý với cả tập thể.`
      : [
          `Cảm ơn anh chị em đã dành thời gian cuối tuần đồng hành cùng dự án qua ${timelineTrend.length} tuần theo dõi (${weekLabel}), đưa tỷ lệ hưởng ứng ${participationDeltaText}. Nhờ những câu trả lời thật của mọi người thay vì ngồi đoán trên giấy, dự án mới nhìn rõ đâu là việc cả tập thể đang làm rất vững và đâu là những lúc anh chị em đang phải tự xoay xở đầy áp lực.`,
          `Điểm đáng mừng nhất của tập thể mình là sự vững vàng ở ${topStrengthLabels.join(" và ")} — đây chính là chỗ dựa thực tế giúp các ca trực đông khách giữ được sự bình tĩnh và gắn kết.`,
          `Ở chiều ngược lại, khi đi sâu vào tình huống thực chiến tại phòng khám, dữ liệu chung cũng chỉ ra rõ hai khoảng trống cần được đỡ đần ngay là ${gapLabels.join(" và ")}. Dự án cam kết sẽ không dừng lại ở việc nêu vấn đề, mà chuyển thẳng những vướng mắc này thành hướng dẫn ngắn gọn, thiết thực và sát thực tế phòng khám nhất để bảo vệ và tiếp sức cho từng điều dưỡng trong các tuần tới.`,
        ].join("\n\n");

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
    projectWideDisagreementInsights,
    flaggedSkippedQuestions: aggregateFlaggedSkippedQuestions({
      surveys: realSurveys,
      responses: input.responses,
      skipMetaBySurveyKey: input.skipMetaBySurveyKey,
      excludedScenarioKeys: (input.excludedBankScenarios || []).map((e) => e.scenarioKey),
      weekKeys: sortedWeeks.slice(-4),
    }),
    skipOverview: {
      totalSelectiveSkips: staffProgress.reduce((sum, s) => sum + (s.selectiveSkipCount ?? 0), 0),
      totalDropOffSkips: staffProgress.reduce((sum, s) => sum + (s.dropOffSkipCount ?? 0), 0),
      lowConfidenceStaffCount: staffProgress.filter(
        (s) => s.statusThisWeek !== "not_started" && s.confidenceLevel === "low",
      ).length,
      excludedFromTeamAvgCount: staffProgress.filter(
        (s) => s.statusThisWeek !== "not_started" && s.eligibleForTeamAverage === false,
      ).length,
    },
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

const PARETO_WEEKLY_FALLBACK_MODELS: Record<string, readonly string[]> = {
  clinical_outpatient_auditor: ["gpt-4.1-mini", "gemini-3.1-flash-lite"],
  healthcare_legal_auditor: ["claude-haiku-5-5", "gpt-4.1-mini"],
  psychometric_benner_scholar: ["gemini-3.1-flash-lite", "gpt-4.1-mini"],
  patient_safety_qa_auditor: ["gemini-3.1-flash-lite", "gpt-4.1-mini"],
  org_psych_comm_specialist: ["claude-haiku-5-5", "gemini-3.1-flash-lite"],
  independent_red_team: ["gpt-4.1-mini", "claude-haiku-5-5"],
};

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const concurrency = Math.max(1, Math.min(limit, items.length));
  let cursor = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        await worker(items[idx]);
      }
    }),
  );
}

function createSheetWriteLock(): <R>(fn: () => Promise<R>) => Promise<R> {
  let chain: Promise<unknown> = Promise.resolve();
  return <R>(fn: () => Promise<R>): Promise<R> => {
    const next = chain.then(fn, fn);
    chain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
}

/**
 * [QWEN3] Tổ thẩm định 6 chuyên gia độc lập (chuẩn I-CVI >= 0.83) kiểm duyệt cả 2 bảng đánh giá tuần:
 * - Chạy song song 100% AI Tầng 1 Local (0đ, cấm vượt tầng Cloud).
 * - Khi Local trả về < 5 chuyên gia và prompt sạch Zero-PII, tự động gọi bù CHỈ chuyên gia thiếu qua ShopAIKey (Pareto).
 */
export async function reviewWeeklyReportsWith6ExpertPanel(
  ownerReport: WeeklyOwnerEvaluationReport,
  teamReport: WeeklyTeamEvaluationReport,
  protectedIdentifiers: { names: string[]; staffIds: string[]; emails: string[] },
  options?: { skipAI?: boolean; dryRun?: boolean; preferShopAIKeyFree?: boolean },
): Promise<WeeklyReportExpertPanelReview> {
  const now = new Date();
  const privacyAudit = auditTeamReportPrivacy(teamReport, protectedIdentifiers);
  const subjectCode = `WEEKLY-${ownerReport.weekKey}`;

  const forbiddenTerms = [
    ...protectedIdentifiers.names,
    ...protectedIdentifiers.emails,
  ];

  // Chuẩn bị payload mù đôi (KHÔNG truyền endGoal, phaseFocus hay định danh cá nhân)
  const rawCompactContext = JSON.stringify({
    weekLabel: ownerReport.weekLabel,
    projectWeekNumber: ownerReport.phaseSnapshot.projectWeekNumber,
    kpi: {
      total: ownerReport.kpiOverview.totalTargetStaff,
      completed: ownerReport.kpiOverview.completedCount,
      inProgress: ownerReport.kpiOverview.inProgressCount,
      participationRate: ownerReport.kpiOverview.participationRate,
      medianBenner: ownerReport.kpiOverview.medianBennerLevel,
      deltaPrev: ownerReport.kpiOverview.deltaFromPrev,
      needsObservationCount: ownerReport.kpiOverview.needsObservationCount,
    },
    positionGroups: ownerReport.positionGroupSummary.slice(0, 8),
    executiveNarrative: ownerReport.executiveNarrative,
    nextWeekPriorities: ownerReport.nextWeekPriorities,
    teamNarrative: teamReport.teamNarrative,
    projectValueHighlights: teamReport.projectValueHighlights,
    privacyAuditPassed: privacyAudit.passed,
    privacyViolations: privacyAudit.violations,
  });

  const blindedUserPrompt = sanitizeBlindedText(
    [
      NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
      "",
      `Dữ liệu cặp 2 bảng đánh giá tuần (${ownerReport.weekLabel}, ẩn danh nhân sự & mục tiêu nội bộ):`,
      rawCompactContext,
      "",
      "Hãy thẩm định độc lập theo chuẩn Evidence-First (bằng chứng trước -> rủi ro/hạn chế -> điểm/kết luận sau).",
    ].join("\n"),
    forbiddenTerms,
  );
  const blindingCheck = assertBlindingClean(blindedUserPrompt, forbiddenTerms);

  const persistLog = async (log: ExpertPanelActivityLogEntry) => {
    if (options?.dryRun) return;
    try {
      await appendExpertPanelActivityLog(log);
    } catch {
      // fail-safe
    }
  };

  // Không bao giờ giả lập duyệt (score=4, approved) khi skipAI; khi chạy thật không chặn AI_API_TOKEN vì cụm AI nội viện không bắt buộc token
  if (options?.skipAI) {
    const reason =
      "Phiên chạy cấu hình skipAI — chưa thực hiện thẩm định độc lập từ Hội đồng 6 Chuyên gia AI Local.";

    await persistLog({
      id: `wkrev-${ownerReport.weekKey}-${Date.now()}`,
      weekKey: ownerReport.weekKey,
      stage: "weekly_report_review",
      timestamp: now.toISOString(),
      timestampVn: formatVnDateTime(now),
      subjectCode,
      status: "pending_independent_review",
      respondedExperts: 0,
      totalExperts: 6,
      phase1Responded: 0,
      phase2Responded: 0,
      modelsUsed: { qwen3: 0, gemma4: 0 },
      blindingVerified: blindingCheck.clean,
      cviScore: 0,
      dissentExcerpt: reason,
    });

    return {
      reviewedAt: now.toISOString(),
      reviewedAtVn: formatVnDateTime(now),
      reviewedBy: "pending-independent-review",
      cviScore: 0,
      approvedCount: 0,
      totalExperts: 6,
      coreApprovedCount: 0,
      privacyAuditPassed: privacyAudit.passed,
      overallStatus: "pending_independent_review",
      panelSummary: `Chưa đủ thẩm định độc lập từ Hội đồng AI Local (0/6 phản hồi). ${reason}${!privacyAudit.passed ? ` Cảnh báo ẩn danh: ${privacyAudit.violations.join("; ")}.` : ""}`,
      opinions: [],
      blindingVerified: blindingCheck.clean,
      modelsUsed: { qwen3: 0, gemma4: 0 },
      dissentNotes: [reason],
    };
  }

  const buildWeeklyPhase1SystemPrompt = (expert: (typeof PHASE1_EXPERTS)[number]) =>
    buildEvidenceFirstSystemPrompt(
      expert,
      `NHIỆM VỤ KHÂU 4 (THẨM ĐỊNH CẶP 2 BẢNG ĐÁNH GIÁ TUẦN):
Trả về DUY NHẤT 1 JSON Object tiếng Việt hợp lệ theo chuẩn Evidence-First:
{
  "observedEvidence": "1 câu trích dẫn số liệu/chi tiết quan sát trực tiếp",
  "identifiedRisk": "1 câu chỉ rõ rủi ro, hạn chế cỡ mẫu hoặc điểm cần sửa (chuỗi rỗng nếu không có)",
  "score": 1 | 2 | 3 | 4,
  "verdict": "approved" | "approved_with_notes" | "needs_revision",
  "comment": "nhận xét ngắn gọn 1-2 câu sắc sảo",
  "suggestedEdit": "gợi ý tinh chỉnh ngắn nếu có hoặc chuỗi rỗng"
}`,
    );

  const parseWeeklyPhase1Response = (
    rawText: string,
    expert: (typeof PHASE1_EXPERTS)[number],
  ): WeeklyReportExpertOpinion | null => {
    const parsed = extractJsonObjectSafe(rawText);
    if (!parsed) return null;
    const rawScore = Number(parsed.score);
    if (!Number.isFinite(rawScore) || rawScore < 1 || rawScore > 4) return null;
    const score = Math.round(rawScore) as 1 | 2 | 3 | 4;
    const comment =
      typeof parsed.comment === "string" && parsed.comment.trim().length > 5
        ? parsed.comment.trim().slice(0, 320)
        : null;
    if (!comment) return null;

    let finalScore: 1 | 2 | 3 | 4 = score;
    let verdict: WeeklyReportExpertOpinion["verdict"] =
      score >= 4 ? "approved" : score === 3 ? "approved_with_notes" : "needs_revision";

    if (expert.expertId === "org_psych_comm_specialist" && !privacyAudit.passed) {
      finalScore = 2;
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
      phase: 1,
      score: finalScore,
      verdict,
      comment,
      suggestedEdit,
      observedEvidence:
        typeof parsed.observedEvidence === "string"
          ? parsed.observedEvidence.trim().slice(0, 240) || undefined
          : undefined,
      identifiedRisk:
        typeof parsed.identifiedRisk === "string"
          ? parsed.identifiedRisk.trim().slice(0, 240) || undefined
          : undefined,
    } satisfies WeeklyReportExpertOpinion;
  };

  // Luồng 2 Pha chuẩn Zero-Bias: Pha 1 (5 chuyên gia) -> Pha 2 (Chuyên gia #6 Red-Team)
  // Khi bật preferShopAIKeyFree & prompt sạch Zero-PII -> đi thẳng ShopAIKey Router tier economy (0đ FreeLLMAPI)
  const useDirectShopAIKeyFree = Boolean(options?.preferShopAIKeyFree && blindingCheck.clean);
  const panelRun = useDirectShopAIKeyFree
    ? {
        phase1Results: [] as Array<{
          expert: (typeof PHASE1_EXPERTS)[number];
          data: WeeklyReportExpertOpinion;
          modelUsed: "qwen3" | "gemma4";
        }>,
        redTeamAudit: null,
        respondedExperts: 0,
        modelsUsed: { qwen3: 0, gemma4: 0 },
      }
    : await runTwoPhaseIndependentPanel<WeeklyReportExpertOpinion>({
        stageName: `Thẩm định cặp 2 bảng đánh giá tuần ${ownerReport.weekKey}`,
        phase1UserPrompt: blindedUserPrompt,
        buildPhase1SystemPrompt: buildWeeklyPhase1SystemPrompt,
        parsePhase1Response: parseWeeklyPhase1Response,
        summarizePhase1ForRedTeam: (items) =>
          items
            .map(
              (it, idx) =>
                `Chuyên gia #${idx + 1} (${it.expert.expertId}, isCore=${it.expert.isCore}): score=${it.data.score}, verdict=${it.data.verdict}, evidence="${it.data.observedEvidence || ""}", risk="${it.data.identifiedRisk || ""}", comment="${it.data.comment}"`,
            )
            .join("\n"),
        rawEvidenceForRedTeam: blindedUserPrompt,
        timeoutPhase1Ms: 16000,
        timeoutPhase2Ms: 15000,
        minPhase1ToTriggerRedTeam: 2,
      });

  const opinions: WeeklyReportExpertOpinion[] = panelRun.phase1Results.map((item) => ({
    ...item.data,
    modelUsed: item.modelUsed,
  }));

  const modelsUsed: ExpertModelsUsageCount = {
    qwen3: panelRun.modelsUsed.qwen3,
    gemma4: panelRun.modelsUsed.gemma4,
    shopaikey: 0,
    byModel: {
      ...(panelRun.modelsUsed.qwen3 > 0 ? { qwen3: panelRun.modelsUsed.qwen3 } : {}),
      ...(panelRun.modelsUsed.gemma4 > 0 ? { gemma4: panelRun.modelsUsed.gemma4 } : {}),
    },
  };

  let redTeamAudit = panelRun.redTeamAudit;
  const dissentNotes: string[] = [];

  if (redTeamAudit) {
    if (redTeamAudit.dissentSummary) dissentNotes.push(redTeamAudit.dissentSummary);
    for (const arg of redTeamAudit.counterArguments) {
      dissentNotes.push(arg);
    }

    const rtScore: 1 | 2 | 3 | 4 =
      redTeamAudit.severity === "high"
        ? 2
        : redTeamAudit.severity === "medium" ||
            redTeamAudit.biasFlags.length > 0 ||
            redTeamAudit.groupthinkDetected
          ? 3
          : 4;
    const rtVerdict: WeeklyReportExpertOpinion["verdict"] =
      rtScore <= 2 ? "needs_revision" : rtScore === 3 ? "approved_with_notes" : "approved";

    opinions.push({
      expertId: PHASE2_RED_TEAM_EXPERT.expertId,
      expertName: PHASE2_RED_TEAM_EXPERT.expertName,
      role: PHASE2_RED_TEAM_EXPERT.role,
      isCore: false,
      phase: 2,
      modelUsed: redTeamAudit.modelUsed,
      score: rtScore,
      verdict: rtVerdict,
      comment: redTeamAudit.dissentSummary,
      suggestedEdit: redTeamAudit.counterArguments[0],
      biasFlags: redTeamAudit.biasFlags,
    });
  }

  // Nếu Local trả < 5 chuyên gia phản hồi (GPU nội viện bận/503) & prompt sạch Zero-PII -> gọi bù CHỈ chuyên gia thiếu qua ShopAIKey (Gói Pareto)
  if (panelRun.respondedExperts < 5 && !options?.skipAI && blindingCheck.clean) {
    const respondedPhase1Ids = new Set(
      opinions.filter((o) => o.phase !== 2).map((o) => o.expertId),
    );
    const missingPhase1 = PHASE1_EXPERTS.filter(
      (e) => !respondedPhase1Ids.has(e.expertId),
    );

    if (missingPhase1.length > 0) {
      const phase1Backfills = await Promise.all(
        missingPhase1.map(async (expert) => {
          const res = await callShopAIKeyExpertModels({
            systemPrompt: buildWeeklyPhase1SystemPrompt(expert),
            userPrompt: blindedUserPrompt,
            models: PARETO_WEEKLY_FALLBACK_MODELS[expert.expertId] || [
              "gemini-3.1-flash-lite",
              "gpt-4.1-mini",
            ],
            temperature: expert.temperature,
            maxTokens: useDirectShopAIKeyFree ? 2400 : 1200,
            timeoutMs: useDirectShopAIKeyFree ? 35000 : 22000,
            validateResponse: (txt) => Boolean(parseWeeklyPhase1Response(txt, expert)),
          });
          if (!res?.text) return null;
          const parsed = parseWeeklyPhase1Response(res.text, expert);
          if (!parsed) return null;
          return { opinion: parsed, modelUsed: res.modelUsed };
        }),
      );

      for (const item of phase1Backfills) {
        if (!item) continue;
        opinions.push({ ...item.opinion, modelUsed: item.modelUsed });
        recordExpertModelUsage(modelsUsed, item.modelUsed);
      }
    }

    const phase1CountAfter = opinions.filter((o) => o.phase !== 2).length;
    if (!redTeamAudit && phase1CountAfter >= 2) {
      const redTeamSys = buildEvidenceFirstSystemPrompt(
        PHASE2_RED_TEAM_EXPERT,
        `NHIỆM VỤ PHA 2 (KIỂM TOÁN PHẢN BIỆN — Thẩm định cặp 2 bảng đánh giá tuần ${ownerReport.weekKey}):
Đối chiếu bằng chứng thô với bảng tóm tắt ẩn danh kết luận của ${phase1CountAfter} chuyên gia Pha 1.
Tìm: (1) Thiên kiến xác nhận / lạc quan quá mức, (2) Đồng thuận giả (groupthink — mọi người khen giống nhau bất chấp thiếu dữ liệu), (3) Lỗi suy diễn vượt cỡ mẫu, (4) Dấu hiệu dẫn dắt (cueing) hoặc bỏ sót rủi ro.
Chỉ trả về DUY NHẤT 1 JSON Object viết 100% bằng TIẾNG VIỆT rõ ràng, dễ hiểu (tuyệt đối không viết câu/cụm từ tiếng Anh trong giá trị chuỗi):
{
  "biasFlags": ["danh sách cờ thiên kiến giải thích rõ bằng tiếng Việt nếu có, rỗng [] nếu sạch"],
  "severity": "none" | "low" | "medium" | "high",
  "groupthinkDetected": true | false,
  "dissentSummary": "1-2 câu tiếng Việt tóm lược phản biện trọng tâm hoặc xác nhận không phát hiện thiên kiến nghiêm trọng",
  "counterArguments": ["1-3 luận điểm phản biện cụ thể bằng tiếng Việt dựa trên bằng chứng thô"]
}`,
      );

      const phase1SummaryText = opinions
        .filter((o) => o.phase !== 2)
        .map(
          (o, idx) =>
            `Chuyên gia #${idx + 1} (${o.expertId}, isCore=${o.isCore}): score=${o.score}, verdict=${o.verdict}, evidence="${o.observedEvidence || ""}", risk="${o.identifiedRisk || ""}", comment="${o.comment}"`,
        )
        .join("\n");

      const redTeamUser = [
        "=== BẰNG CHỨNG THÔ ===",
        blindedUserPrompt.slice(0, 6500),
        "",
        `=== TÓM TẮT ẨN DANH KẾT LUẬN PHA 1 (${phase1CountAfter}/5 CHUYÊN GIA PHẢN HỒI) ===`,
        phase1SummaryText.slice(0, 4500),
      ].join("\n");

      const rtCloudRes = await callShopAIKeyExpertModels({
        systemPrompt: redTeamSys,
        userPrompt: redTeamUser,
        models: PARETO_WEEKLY_FALLBACK_MODELS.independent_red_team,
        temperature: PHASE2_RED_TEAM_EXPERT.temperature,
        maxTokens: useDirectShopAIKeyFree ? 2400 : 1200,
        timeoutMs: useDirectShopAIKeyFree ? 35000 : 22000,
        validateResponse: (txt) => Boolean(extractJsonObjectSafe(txt)),
      });

      if (rtCloudRes?.text) {
        const parsed = extractJsonObjectSafe(rtCloudRes.text);
        if (parsed) {
          recordExpertModelUsage(modelsUsed, rtCloudRes.modelUsed);
          const biasFlags = Array.isArray(parsed.biasFlags)
            ? parsed.biasFlags.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 8)
            : [];
          const counterArguments = Array.isArray(parsed.counterArguments)
            ? parsed.counterArguments
                .map((x) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 5)
            : [];
          const groupthinkDetected = Boolean(parsed.groupthinkDetected);
          const rawSev = String(parsed.severity || "").trim().toLowerCase();
          const severity: "none" | "low" | "medium" | "high" =
            rawSev === "none" || rawSev === "low" || rawSev === "medium" || rawSev === "high"
              ? rawSev === "none" && (biasFlags.length > 0 || groupthinkDetected)
                ? "low"
                : rawSev
              : groupthinkDetected && biasFlags.length >= 2
                ? "high"
                : groupthinkDetected || biasFlags.length >= 2
                  ? "medium"
                  : biasFlags.length === 1
                    ? "low"
                    : "none";
          const dissentSummary =
            typeof parsed.dissentSummary === "string" &&
            parsed.dissentSummary.trim().length > 0
              ? parsed.dissentSummary.trim().slice(0, 400)
              : biasFlags.length > 0
                ? `Phát hiện ${biasFlags.length} tín hiệu cần rà soát lại: ${biasFlags.join("; ")}.`
                : "Không phát hiện thiên kiến đáng kể trong kết luận Pha 1.";

          redTeamAudit = {
            expertId: PHASE2_RED_TEAM_EXPERT.expertId,
            expertName: PHASE2_RED_TEAM_EXPERT.expertName,
            modelUsed: rtCloudRes.modelUsed,
            biasFlags,
            severity,
            groupthinkDetected,
            dissentSummary,
            counterArguments,
          };

          if (redTeamAudit.dissentSummary) dissentNotes.push(redTeamAudit.dissentSummary);
          for (const arg of redTeamAudit.counterArguments) {
            dissentNotes.push(arg);
          }
          const rtScore: 1 | 2 | 3 | 4 =
            redTeamAudit.severity === "high"
              ? 2
              : redTeamAudit.severity === "medium" ||
                  redTeamAudit.biasFlags.length > 0 ||
                  redTeamAudit.groupthinkDetected
                ? 3
                : 4;
          const rtVerdict: WeeklyReportExpertOpinion["verdict"] =
            rtScore <= 2 ? "needs_revision" : rtScore === 3 ? "approved_with_notes" : "approved";

          opinions.push({
            expertId: PHASE2_RED_TEAM_EXPERT.expertId,
            expertName: PHASE2_RED_TEAM_EXPERT.expertName,
            role: PHASE2_RED_TEAM_EXPERT.role,
            isCore: false,
            phase: 2,
            modelUsed: rtCloudRes.modelUsed,
            score: rtScore,
            verdict: rtVerdict,
            comment: redTeamAudit.dissentSummary,
            suggestedEdit: redTeamAudit.counterArguments[0],
            biasFlags: redTeamAudit.biasFlags,
          });
        }
      }
    }
  }

  const phase1Responded = opinions.filter((o) => o.phase !== 2).length;
  const phase2Responded = redTeamAudit ? 1 : 0;
  const respondedExperts = phase1Responded + phase2Responded;
  const approvedCount = opinions.filter((o) => o.score >= 3).length;
  const coreApprovedCount = opinions.filter((o) => o.isCore && o.score >= 3).length;
  const cviScore =
    opinions.length > 0 ? round2(approvedCount / opinions.length) : 0;

  // Nếu < 4/6 chuyên gia (hoặc < 3/5 Pha 1) phản hồi hợp lệ -> pending_independent_review (không bịa ý kiến)
  if (respondedExperts < 4 || phase1Responded < 3) {
    const pendingMsg = `Chưa đủ thẩm định độc lập từ Hội đồng AI (${respondedExperts}/6 chuyên gia phản hồi thực tế; Pha 1: ${phase1Responded}/5, Pha 2 Red-Team: ${phase2Responded}/1). Cần chạy lại khi cụm AI ổn định.`;

    await persistLog({
      id: `wkrev-${ownerReport.weekKey}-${Date.now()}`,
      weekKey: ownerReport.weekKey,
      stage: "weekly_report_review",
      timestamp: now.toISOString(),
      timestampVn: formatVnDateTime(now),
      subjectCode,
      status: "pending_independent_review",
      respondedExperts,
      totalExperts: 6,
      phase1Responded,
      phase2Responded,
      modelsUsed,
      blindingVerified: blindingCheck.clean,
      cviScore,
      redTeamSeverity: redTeamAudit?.severity || "none",
      groupthinkDetected: redTeamAudit?.groupthinkDetected || false,
      biasFlags: redTeamAudit?.biasFlags || [],
      dissentExcerpt: redTeamAudit?.dissentSummary || pendingMsg,
    });

    return {
      reviewedAt: now.toISOString(),
      reviewedAtVn: formatVnDateTime(now),
      reviewedBy: "pending-independent-review",
      cviScore,
      approvedCount,
      totalExperts: 6,
      coreApprovedCount,
      privacyAuditPassed: privacyAudit.passed,
      overallStatus: "pending_independent_review",
      panelSummary: pendingMsg,
      opinions,
      blindingVerified: blindingCheck.clean,
      modelsUsed,
      redTeamAudit: redTeamAudit || undefined,
      dissentNotes: dissentNotes.length > 0 ? dissentNotes : [pendingMsg],
    };
  }

  const reviewedBy: WeeklyReportExpertPanelReview["reviewedBy"] =
    (modelsUsed.qwen3 > 0 && modelsUsed.gemma4 > 0) || (modelsUsed.shopaikey || 0) > 0
      ? "ai-local-multi-model"
      : "ai-local";

  const redTeamHasHighRisk = redTeamAudit?.severity === "high";
  const redTeamHasDissent = Boolean(
    redTeamAudit &&
      (redTeamAudit.biasFlags.length > 0 ||
        redTeamAudit.groupthinkDetected ||
        redTeamAudit.severity === "medium" ||
        redTeamAudit.severity === "low"),
  );

  let overallStatus: WeeklyReportExpertPanelReview["overallStatus"] = "approved";
  if (
    !privacyAudit.passed ||
    !blindingCheck.clean ||
    redTeamHasHighRisk ||
    cviScore < 0.8 ||
    coreApprovedCount < 3
  ) {
    overallStatus = "needs_revision";
  } else if (redTeamHasDissent) {
    // Chặn trạng thái "approved" khi Chuyên gia #6 Red-Team phát hiện thiên kiến/bất đồng
    overallStatus = "approved_with_dissent";
  } else if (opinions.some((o) => o.verdict === "approved_with_notes")) {
    overallStatus = "approved_with_notes";
  }

  const modelBadge =
    (modelsUsed.shopaikey || 0) > 0
      ? `qwen3:${modelsUsed.qwen3}/gemma4:${modelsUsed.gemma4}/shopaikey:${modelsUsed.shopaikey}`
      : `qwen3:${modelsUsed.qwen3}/gemma4:${modelsUsed.gemma4}`;
  const panelSummary =
    overallStatus === "approved"
      ? `Hội đồng 6 chuyên gia độc lập ngoại viện thông qua (${respondedExperts}/6 phản hồi thực tế • ${modelBadge} • I-CVI = ${cviScore.toFixed(2)}, 3/3 chuyên gia lõi đạt chuẩn, Mù đôi & Ẩn danh 100%).`
      : overallStatus === "approved_with_dissent"
        ? `Hội đồng thông qua có ghi nhận phản biện độc lập từ Chuyên gia #6 Red-Team (${respondedExperts}/6 phản hồi • ${modelBadge} • I-CVI = ${cviScore.toFixed(2)}): ${redTeamAudit?.dissentSummary || "Có cờ thiên kiến cần lưu ý."}`
        : overallStatus === "approved_with_notes"
          ? `Hội đồng thông qua có lưu ý (${respondedExperts}/6 phản hồi • ${modelBadge} • I-CVI = ${cviScore.toFixed(2)}, Ẩn danh 100%).`
          : `Hội đồng yêu cầu rà soát lại trước khi phát hành (${respondedExperts}/6 phản hồi • ${modelBadge} • I-CVI = ${cviScore.toFixed(2)}, Ẩn danh: ${privacyAudit.passed ? "Đạt" : "Chưa đạt"}, Mù đôi: ${blindingCheck.clean ? "Đạt" : "Vi phạm"}, Red-Team: ${redTeamAudit?.severity || "none"}).`;

  await persistLog({
    id: `wkrev-${ownerReport.weekKey}-${Date.now()}`,
    weekKey: ownerReport.weekKey,
    stage: "weekly_report_review",
    timestamp: now.toISOString(),
    timestampVn: formatVnDateTime(now),
    subjectCode,
    status: overallStatus,
    respondedExperts,
    totalExperts: 6,
    phase1Responded,
    phase2Responded,
    modelsUsed,
    blindingVerified: blindingCheck.clean,
    cviScore,
    redTeamSeverity: redTeamAudit?.severity || "none",
    groupthinkDetected: redTeamAudit?.groupthinkDetected || false,
    biasFlags: redTeamAudit?.biasFlags || [],
    dissentExcerpt: redTeamAudit?.dissentSummary,
  });

  return {
    reviewedAt: now.toISOString(),
    reviewedAtVn: formatVnDateTime(now),
    reviewedBy,
    cviScore,
    approvedCount,
    totalExperts: 6,
    coreApprovedCount,
    privacyAuditPassed: privacyAudit.passed,
    overallStatus,
    panelSummary,
    opinions,
    blindingVerified: blindingCheck.clean,
    modelsUsed,
    redTeamAudit: redTeamAudit || undefined,
    dissentNotes,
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
  preferShopAIKeyFree?: boolean;
}): Promise<{
  weekKey: string;
  ownerReport: WeeklyOwnerEvaluationReport;
  teamReport: WeeklyTeamEvaluationReport;
  saved: boolean;
  practicalLessonsSummary?: PracticalLessonsSynthesisSummary | null;
  ownerAdvisoryUpdatedCount?: number;
  projectJournalSaved?: boolean;
}> {
  const targetWeekKey = options?.weekKey?.trim() || resolveCompletedSurveyWeekKey(new Date());

  const [appData, snapshot] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
  ]);
  const store = snapshot;
  const projectDirection = snapshot.projectDirection;
  const crossTrainingTargets = snapshot.crossTrainingTargets;
  const anonymousFeedbacks = snapshot.getAnonymousFeedbacks(targetWeekKey);
  const individualExpertEvaluations: Record<string, IndividualExpertPanelReport> = {
    ...snapshot.individualExpertEvaluations,
  };

  const withSheetWriteLock = createSheetWriteLock();

  // Tự động chấm bù các bài đã hoàn tất 100% nhưng chưa đủ 6/6 chuyên gia (chỉ chấm chuyên gia còn thiếu, không định hướng lại)
  if (!options?.skipAI && !options?.dryRun) {
    const completedWeekSurveys = store.surveys.filter(
      (s) => s.weekKey === targetWeekKey && s.questions.length > 0,
    );
    await runWithConcurrency(completedWeekSurveys, 3, async (sv) => {
      const svResps = store.responses.filter((r) => r.surveyId === sv.id);
      if (svResps.length < sv.questions.length) return;
      const evalKey = `${targetWeekKey}::${sv.staffId}`;
      const existingEval = individualExpertEvaluations[evalKey];
      if (existingEval && existingEval.status === "completed" && existingEval.respondedCount >= 6) {
        return;
      }
      const member = appData.staff.find((st) => st.id === sv.staffId);
      const extMember = !member
        ? (appData.externalSubscribers || []).find((e) => e.id === sv.staffId)
        : null;
      const profile = member
        ? resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule)
        : extMember
          ? resolveExternalNurseProfile(extMember)
          : null;
      const primaryPositionName = profile?.primaryPositionName || sv.primaryPositionName;
      const staffSummaries = store.summaries
        .filter((sm) => sm.staffId === sv.staffId)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const currentSummary = staffSummaries.find((sm) => sm.weekKey === targetWeekKey) || null;
      const prevSummary = staffSummaries.find((sm) => sm.weekKey !== targetWeekKey) || null;
      const cov = computeRadarCoverageFromResponses(svResps, prevSummary?.radar || null);
      const currentRadar = currentSummary?.radar || cov.radar;
      const weakDomains: CompetencyDomainCode[] =
        currentSummary?.weakDomains ||
        [...COMPETENCY_DOMAIN_CODES]
          .sort((a, b) => currentRadar[a] - currentRadar[b])
          .slice(0, 2);
      const rawEvidence = sv.questions
        .map((q) => {
          const r = svResps.find((item) => item.questionIndex === q.index);
          if (!r) return null;
          const opt = q.options.find((o) => o.id === r.selectedOptionId);
          if (!opt) return null;
          return {
            positionName: q.positionName || primaryPositionName,
            domain: q.domainCode,
            scenario: q.scenario,
            chosenOptionText: opt.text,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      try {
        const svSkipMeta = snapshot.getSurveySkipMeta(targetWeekKey, sv.staffId);
        const svSkipProfile = classifySurveySkips(sv, svResps, svSkipMeta);
        const panelRes = await evaluateCompetencyWith6ExpertPanel({
          staffName: member?.name || extMember?.name || sv.staffName,
          staffId: sv.staffId,
          surveyId: sv.id,
          weekKey: targetWeekKey,
          primaryPositionName,
          adjacentPositionNames: profile?.adjacentPositionNames || [],
          currentRadar,
          prevRadar: prevSummary?.radar || null,
          weakDomains,
          completedWeeksCount: Math.max(1, staffSummaries.length),
          answeredCount: rawEvidence.length,
          totalQuestions: sv.questions.length,
          rawEvidence,
          skipProfile: svSkipProfile,
          existingOpinions: existingEval?.opinions || [],
        });
        const fullReport = panelRes?.fullReport;
        if (fullReport) {
          await withSheetWriteLock(async () => {
            individualExpertEvaluations[evalKey] = fullReport;
            await saveIndividualExpertEvaluation(fullReport);
            if (currentSummary) {
              const baseInsight = currentSummary.aiInsightManager
                .replace(/^\[[\s\S]*?\]\s*[\s\S]*?(?=\n\n|$)/, "")
                .trim();
              const updatedSummary: CompetencySummary = {
                ...currentSummary,
                aiInsightManager: baseInsight
                  ? `${panelRes.formattedManagerSummary}\n\n${baseInsight}`
                  : panelRes.formattedManagerSummary,
              };
              await saveCompetencySummary(updatedSummary);
              const idx = store.summaries.findIndex((sm) => sm.id === currentSummary.id);
              if (idx >= 0) store.summaries[idx] = updatedSummary;
            }
          });
        }
      } catch {
        // fail-safe: không chặn tổng hợp báo cáo tuần
      }
    });
  }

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
    individualExpertEvaluations,
    skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
    excludedBankScenarios: snapshot.excludedBankScenarios,
  });

  // Làm giàu phần nhận định bằng AI Tầng 1 Local (0đ), có fallback rule-based an toàn
  if (!options?.skipAI) {
    const promptPayload = JSON.stringify({
      weekLabel: ownerReport.weekLabel,
      projectWeekNumber: ownerReport.phaseSnapshot.projectWeekNumber,
      phaseFocus: ownerReport.phaseSnapshot.phaseFocus,
      endGoal: ownerReport.phaseSnapshot.endGoal,
      kpi: ownerReport.kpiOverview,
      timelineTrend: ownerReport.timelineTrend.map((t) => ({
        projectWeekNumber: t.projectWeekNumber,
        weekLabel: t.weekLabel,
        participationRate: t.participationRate,
        participatedCount: t.participatedCount,
        totalTargetStaff: t.totalTargetStaff,
        medianBennerLevel: t.medianBennerLevel,
      })),
      domainTrendSummary: teamReport.domainTrendSummary.map((d) => ({
        domain: d.domainCode,
        domainLabel: d.domainLabel,
        trendStatus: d.trendStatus,
        collectiveHighlight: d.collectiveHighlight,
      })),
      positionGroups: ownerReport.positionGroupSummary.slice(0, 8),
      anonymousCount: ownerReport.anonymousFeedbacks.length,
    });

    const narrativeSystemPrompt = `Bạn là người sáng lập đầy tâm huyết của dự án Phát triển Năng lực Điều dưỡng Ngoại trú tại Phòng khám Đa khoa (KHÔNG gọi là "toàn bệnh viện").
Mục tiêu cốt lõi của dự án không phải là kiểm tra hay chấm điểm, mà là lắng nghe thật những khó khăn điều dưỡng gặp mỗi ngày để cải thiện quy trình, bảo vệ chuyên môn và giúp cả tập thể vững tay nghề hơn sau từng tuần.
CẤM TUYỆT ĐỐI văn phong khẩu hiệu/sáo rỗng kiểu AI (cấm các cụm: "thể hiện sự đồng hành tích cực", "tạo tiền đề tốt", "biến thách thức thành cơ hội", "nền tảng vững chắc", "tuân thủ nghiêm ngặt", "đầy thử thách nhưng ý nghĩa", "toàn bệnh viện").

Hãy viết bằng tiếng Việt mộc mạc, chân thành, sâu sắc, đứng từ góc nhìn của chính người điều dưỡng ngoại trú và trả về DUY NHẤT 1 JSON object:
{
  "executiveNarrative": "Đoạn nhận định 3-4 câu khách quan cho Chủ dự án về tiến độ giai đoạn, điểm nổi bật và điểm cần chú ý tuần này (thận trọng không suy diễn quá cỡ mẫu nếu tỷ lệ tham gia chưa bao phủ hết các nhóm)",
  "nextWeekPriorities": ["3 ưu tiên hành động cụ thể cho tuần tới"],
  "teamNarrative": "Bức thư chân thành gửi Tập thể điều dưỡng gồm 3 đoạn ngắn ngăn cách bằng \\n\\n (~750-1250 ký tự): Đoạn 1: Ghi nhận sự trân quý đối với từng phút cuối tuần anh chị em đã đóng góp qua các tuần (nêu con số diễn tiến tỷ lệ tham gia thực tế) — nhấn mạnh nhờ sự thật lòng của tập thể mà dự án nhìn thấy rõ bức tranh thật thay vì đoán trên giấy; Đoạn 2: Chỉ rõ những mặt tập thể đang làm tốt và đáng tự hào (bám đúng các miền vững trong dữ liệu); Đoạn 3: Thẳng thắn chỉ ra những lúc anh chị em còn vướng/thiếu điểm tựa (bám đúng các miền đang cần hỗ trợ) và khẳng định quyết tâm của dự án sẽ quay lại tháo gỡ bằng hành động thiết thực để không điều dưỡng nào phải xoay xở một mình. TUYỆT ĐỐI KHÔNG nêu tên, email hay điểm số cá nhân.",
  "projectValueHighlights": ["3 giá trị thiết thực, gần gũi đứng từ góc nhìn lợi ích trực tiếp cho điều dưỡng (giảm áp lực ca trực, bảo vệ chuyên môn/pháp lý, đồng đội hỗ trợ nhau — KHÔNG viết khẩu hiệu hành chính)"]
}`;
    const narrativeUserPrompt = `Dữ liệu tổng hợp tuần:\n${promptPayload}`;

    let aiRaw: string | null = null;
    if (options?.preferShopAIKeyFree) {
      const freeRes = await callShopAIKeyExpertModels({
        systemPrompt: narrativeSystemPrompt,
        userPrompt: narrativeUserPrompt,
        models: ["gemini-3.1-flash-lite", "gpt-4.1-mini"],
        temperature: 0.4,
        maxTokens: 2400,
        timeoutMs: 35000,
        validateResponse: (txt) => Boolean(extractJsonObject(txt)),
      });
      aiRaw = freeRes?.text ?? null;
    }
    if (!aiRaw) {
      aiRaw = await callLocalTier1AIForReport(
        narrativeSystemPrompt,
        narrativeUserPrompt,
        "qwen3",
        20000,
      );
    }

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
            ? parsed.teamNarrative.trim().slice(0, 1400)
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

  // BẮT BUỘC đi qua Hội đồng 6 chuyên gia độc lập ngoại viện trước khi chốt lưu
  const expertReview = await reviewWeeklyReportsWith6ExpertPanel(
    ownerReport,
    teamReport,
    protectedIdentifiers,
    {
      skipAI: options?.skipAI,
      dryRun: options?.dryRun,
      preferShopAIKeyFree: options?.preferShopAIKeyFree,
    },
  );

  ownerReport.expertReview = expertReview;

  // Nhúng tóm lược quản trị hoạt động Hội đồng tuần hiện tại vào Bảng Chủ dự án
  try {
    const weekLogs = await listExpertPanelActivityLogs({
      fromWeekKey: targetWeekKey,
      toWeekKey: targetWeekKey,
    });
    const govReport = buildPeriodicExpertGovernanceReport(weekLogs, {
      scope: "week",
      fromWeekKey: targetWeekKey,
      toWeekKey: targetWeekKey,
    });
    ownerReport.expertGovernanceSummary = govReport.summary;
  } catch {
    // fail-safe
  }

  const badgeSummaryNote =
    expertReview.overallStatus === "pending_independent_review"
      ? `Đang chờ đủ thẩm định độc lập từ Hội đồng 6 chuyên gia AI Local (${expertReview.opinions.length}/6 phản hồi • Ẩn danh: ${expertReview.privacyAuditPassed ? "100%" : "Cần kiểm tra"})`
      : expertReview.overallStatus === "approved_with_dissent"
        ? `Hội đồng 6 chuyên gia thông qua kèm ghi nhận phản biện Red-Team (${expertReview.approvedCount}/${expertReview.totalExperts} duyệt • Ẩn danh 100%)`
        : expertReview.overallStatus === "needs_revision"
          ? `Hội đồng 6 chuyên gia yêu cầu rà soát lại trước khi công bố rộng rãi (${expertReview.approvedCount}/${expertReview.totalExperts} duyệt)`
          : `Đã qua Hội đồng ${expertReview.totalExperts} chuyên gia độc lập ngoại viện (${expertReview.approvedCount}/${expertReview.totalExperts} duyệt • Ẩn danh 100%)`;

  teamReport.expertReviewBadge = {
    approvedCount: expertReview.approvedCount,
    totalExperts: expertReview.totalExperts,
    cviScore: expertReview.cviScore,
    privacyAuditPassed: expertReview.privacyAuditPassed,
    overallStatus: expertReview.overallStatus,
    summaryNote: badgeSummaryNote,
  };

  let saved = false;
  if (!options?.dryRun) {
    await saveWeeklyEvaluationReports(ownerReport, teamReport);
    saved = true;
  }

  // [QWEN3] Tự động rút Kinh nghiệm Thực tiễn 3 tầng từ đánh giá độc lập 6 chuyên gia + Báo cáo tuần vừa duyệt
  let practicalLessonsSummary = null;
  try {
    const individualEvals = Object.values(snapshot.individualExpertEvaluations);
    const synth = await synthesizePracticalLessonsFromExpertEvaluations({
      weekKey: targetWeekKey,
      individualEvaluations: individualEvals,
      ownerReport,
      existingRegistry: snapshot.practicalLessonsRegistry,
      skipAI: options?.skipAI,
    });
    practicalLessonsSummary = synth.summary;
    if (!options?.dryRun) {
      await savePracticalLessonsRegistry(synth.registry);
    }
  } catch {
    // fail-safe: không làm gián đoạn việc xuất báo cáo tuần
  }

  // [QWEN3] Tự động chạy Tổ Thẩm định Chuyên môn 3 Chuyên gia Hỗ trợ Chủ dự án (tách biệt 6 chuyên gia CVI)
  // cho các nhân sự nội bộ có tham gia khảo sát tuần này -> cập nhật màu Xanh/Cam/Đỏ/Tím & gợi ý vị trí mới
  let ownerAdvisoryUpdatedCount = 0;
  if (!options?.dryRun && !options?.skipAI) {
    try {
      const participatedStaffIds = Array.from(
        new Set(
          store.surveys
            .filter((sv) => sv.weekKey === targetWeekKey)
            .map((sv) => sv.staffId),
        ),
      );
      await runWithConcurrency(participatedStaffIds, 3, async (staffId) => {
        const member = appData.staff.find((s) => s.id === staffId);
        if (!member) return;
        const staffResponses = store.responses.filter((r) => r.staffId === staffId);
        if (staffResponses.length === 0) return;
        const staffSummaries = store.summaries
          .filter((sm) => isRealCompetencySummaryRow(sm) && sm.staffId === staffId)
          .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
        if (staffSummaries.length === 0) return;
        const staffSurveys = store.surveys.filter((sv) => sv.staffId === staffId);
        const profile = resolveStaffPositionMatrix(member, appData.positions, appData.weeklySchedule);
        const ct = crossTrainingTargets[staffId] || null;
        try {
          const consultation = await runOwnerStrategicAdvisoryPanel({
            staffId,
            staffName: member.name,
            primaryPositionName: profile.primaryPositionName,
            weekKey: targetWeekKey,
            allPositions: appData.positions,
            orientation: ct,
            cskhFocus: Boolean(ct?.cskhFocus),
            bhytFocus: ct ? ct.bhytFocus : true,
            summaries: staffSummaries,
            surveys: staffSurveys,
            responses: staffResponses,
            projectDirection,
          });
          await withSheetWriteLock(async () => {
            await saveExpertOrientationConsultation(staffId, consultation);
            const autoSuggested = extractAutoSuggestedTargetItems(consultation);
            if (autoSuggested.length > 0) {
              const merged = mergeAutoSuggestedTargets(ct, autoSuggested, 2);
              if (merged) {
                await saveStaffOrientation(staffId, {
                  adaptabilityTargets: merged.adaptabilityTargets,
                  sustainabilityTargets: merged.sustainabilityTargets,
                  autoSuggestedTargets: merged.autoSuggestedTargets,
                  dismissedSuggestedIds: merged.dismissedSuggestedIds,
                  retainedRedPositionIds: merged.retainedRedPositionIds,
                  cskhFocus: merged.cskhFocus,
                  bhytFocus: merged.bhytFocus,
                });
              }
            }
            ownerAdvisoryUpdatedCount += 1;
          });
        } catch {
          // fail-safe cho từng nhân sự
        }
      });
    } catch {
      // fail-safe: không làm gián đoạn việc xuất báo cáo tuần
    }
  }

  // [QWEN3] Tự động tổng hợp bản nháp Nhật ký Đề án tuần (100% phi kỹ thuật, 100% ẩn danh)
  // Bảo toàn Ghi nhận thực tế của Chủ dự án và không ghi đè nếu tuần đã chốt minh chứng.
  let projectJournalSaved = false;
  if (!options?.dryRun) {
    try {
      const journalRes = await synthesizeAndSaveWeeklyProjectJournal({
        weekKey: targetWeekKey,
        generatedBy: "auto_monday",
        preserveOwnerEdits: true,
        dryRun: false,
      });
      projectJournalSaved = journalRes.saved;
    } catch {
      // fail-safe: không làm gián đoạn việc xuất báo cáo tuần
    }
  }

  return {
    weekKey: targetWeekKey,
    ownerReport,
    teamReport,
    saved,
    practicalLessonsSummary,
    ownerAdvisoryUpdatedCount,
    projectJournalSaved,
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
      <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;white-space:pre-line;">${escapeHtml(report.teamNarrative)}</p>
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
