/**
 * [QWEN3] CompetencyStore — Domain store cho hệ thống Khảo sát & Phát triển Năng lực Điều dưỡng.
 *
 * Xây dựng trên seam của SheetDocumentStore:
 * - Cung cấp `loadCompetencySnapshot()` (1 lượt batchGet duy nhất cho mỗi request),
 *   tách sạch dữ liệu khảo sát thật (`surveys`, `summaries`) khỏi mọi Marker-Row.
 * - Giữ 100% tương thích ngược với các hàm export hiện hữu và định dạng SHEET_HEADERS.
 */

import {
  buildOrientationConfigFromInput,
  normalizeOrientationEntry,
  type CrossTrainingTargetItem,
  type ExpertOrientationConsultation,
  type StaffOrientationConfig,
} from "@/lib/competency-orientation";
import {
  PUSH_SUBSCRIPTIONS_MARKER_ID,
  PUSH_SUBSCRIPTIONS_STAFF_ID,
  extractWebPushSubscriptions,
  listWebPushSubscriptions,
  pruneWebPushSubscriptions,
  removeWebPushSubscription,
  upsertWebPushSubscription,
} from "@/lib/push-subscription-store";
import {
  EXPERT_PANEL_AUDIT_LOG_PREFIX,
  EXPERT_PANEL_AUDIT_LOG_STAFF_ID,
  getDefaultSheetDocumentStore,
  isRealCompetencySummaryRow,
  isRealCompetencySurveyRow,
  safeJsonParse,
  type RawCompetencyTables,
  type SheetDocumentStore,
} from "@/lib/sheet-document-store";
import { migrateLegacyHotspotsIntoRegistry } from "@/lib/competency-practical-lessons";
import {
  classifySurveySkips,
  isValidSkipReasonCode,
  normalizeScenarioKey,
} from "@/lib/competency-skip-analytics";
import type {
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  ExcludedBankScenarioItem,
  ExpertPanelActivityLogEntry,
  ExpertPanelStage,
  IndividualExpertPanelReport,
  PracticalLessonItem,
  PracticalLessonsRegistry,
  PracticalLessonsSynthesisSummary,
  QuestionSkipMeta,
  SkipReasonCode,
  WeeklyOwnerEvaluationReport,
  WeeklyProjectJournal,
  WeeklyTeamEvaluationReport,
  WebPushSubscriptionRecord,
} from "@/lib/types";

export type {
  CrossTrainingTargetItem,
  ExpertOrientationConsultation,
  StaffOrientationConfig,
};

export {
  EXPERT_PANEL_AUDIT_LOG_PREFIX,
  EXPERT_PANEL_AUDIT_LOG_STAFF_ID,
  PUSH_SUBSCRIPTIONS_MARKER_ID,
  PUSH_SUBSCRIPTIONS_STAFF_ID,
  isRealCompetencySummaryRow,
  isRealCompetencySurveyRow,
  listWebPushSubscriptions,
  pruneWebPushSubscriptions,
  removeWebPushSubscription,
  upsertWebPushSubscription,
};

export interface ProjectOwnerDirection {
  endGoal: string;
  phaseFocus: string;
  updatedAt?: string;
}

export interface AnonymousFeedbackItem {
  text: string;
  createdAt: string;
}

export const WEEKLY_EVAL_OWNER_STAFF_ID = "__eval_owner__";
export const WEEKLY_EVAL_TEAM_STAFF_ID = "__eval_team__";
export const WEEKLY_EVAL_TEAM_EXTERNAL_STAFF_ID = "__eval_team_external__";
export const INVITE_LOG_STAFF_ID = "__invite_log__";
export const INDIVIDUAL_EVAL_PANEL_STAFF_ID = "__eval_panel_archive__";
export const INDIVIDUAL_EVAL_PANEL_PREFIX = "eval-panel-";
export const PRACTICAL_LESSONS_STAFF_ID = "__practical_lessons__";
export const PRACTICAL_LESSONS_MARKER_ID = "practical-lessons-registry";
export const SKIP_META_STAFF_ID = "__skip_meta__";
export const SKIP_META_PREFIX = "skip-meta-";
export const BANK_EXCLUDED_SCENARIOS_STAFF_ID = "__bank_excluded__";
export const BANK_EXCLUDED_SCENARIOS_MARKER_ID = "bank-excluded-scenarios";
export const PROJECT_JOURNAL_STAFF_ID = "__project_journal__";
export const PROJECT_JOURNAL_PREFIX = "project-journal-";

export type WeeklyInviteSource = "manual_single" | "manual_bulk" | "cron_saturday";

export interface WeeklyInviteSentRecord {
  staffId: string;
  email: string;
  name?: string;
  sentAt: string;
  source: WeeklyInviteSource;
}

const MAX_EXPERT_LOG_ENTRIES_PER_WEEK = 60;
const MAX_EXPERT_LOG_CELL_CHARS = 42_000;

const DEFAULT_PROJECT_DIRECTION: ProjectOwnerDirection = {
  endGoal:
    "Xây dựng đội ngũ điều dưỡng ngoại trú vững chuyên môn, thành thạo đào tạo chéo đa vị trí, hình thành mảng Chăm sóc khách hàng (CSKH) chuyên nghiệp do điều dưỡng thực hiện, đạt chuẩn chất lượng SYT TP.HCM v2.0 và sẵn sàng mở rộng mô hình Bệnh viện.",
  phaseFocus:
    "Phát triển mảng CSKH trước & trong khám (đón tiếp chủ động, nhận diện khách ưu tiên/lo âu, điều phối giảm chờ đợi, cập nhật minh bạch), đánh giá hiệu quả định hướng đa vị trí trước khi chuyên sâu, tuân thủ an toàn người bệnh & KSNK (TT 16/2018, TT 20/2021) và nâng chuẩn hồ sơ BHYT/BHXH/KSK (TT 25/2026).",
};

export interface CompetencySnapshot {
  /** CHỈ khảo sát năng lực thật — đã lọc sạch 100% Marker-Row (hotspots, VTYT, push, reports...). */
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  /** CHỈ tổng hợp năng lực thật — đã lọc sạch Marker-Row audit log Hội đồng chuyên gia. */
  summaries: CompetencySummary[];
  weeklyHotspotsByWeek: Record<string, string[]>;
  getWeeklyHotspots(weekKey: string): string[];
  crossTrainingTargets: Record<string, StaffOrientationConfig>;
  expertConsultations: Record<string, ExpertOrientationConsultation>;
  projectDirection: ProjectOwnerDirection;
  anonymousFeedbacksByWeek: Record<string, AnonymousFeedbackItem[]>;
  getAnonymousFeedbacks(weekKey: string): AnonymousFeedbackItem[];
  weeklyOwnerReports: WeeklyOwnerEvaluationReport[];
  weeklyTeamReports: WeeklyTeamEvaluationReport[];
  weeklyExternalTeamReports: WeeklyTeamEvaluationReport[];
  expertPanelAuditLogs: ExpertPanelActivityLogEntry[];
  webPushSubscriptions: WebPushSubscriptionRecord[];
  inviteLogsByWeek: Record<string, Record<string, WeeklyInviteSentRecord>>;
  getWeeklyInviteLogs(weekKey: string): Record<string, WeeklyInviteSentRecord>;
  individualExpertEvaluations: Record<string, IndividualExpertPanelReport>;
  getIndividualExpertEvaluation(weekKey: string, staffId: string): IndividualExpertPanelReport | null;
  practicalLessonsRegistry: PracticalLessonsRegistry;
  practicalLessons: PracticalLessonItem[];
  skipMetaBySurveyKey: Record<string, Record<number, QuestionSkipMeta>>;
  getSurveySkipMeta(weekKey: string, staffId: string): Record<number, QuestionSkipMeta>;
  excludedBankScenarios: ExcludedBankScenarioItem[];
  projectJournals: WeeklyProjectJournal[];
}

/**
 * [QWEN3] Kiểm tra một nhân sự (theo staffId hoặc email) đã được gửi email mời khảo sát
 * trong tuần hay chưa nhằm chống gửi trùng > 1 lần/tuần.
 */
export function hasAlreadySentWeeklyInvite(
  records: Record<string, WeeklyInviteSentRecord> | undefined | null,
  target: { staffId?: string; email?: string | null },
): WeeklyInviteSentRecord | null {
  if (!records) return null;
  const sid = (target.staffId || "").trim();
  if (sid && records[sid]) {
    return records[sid];
  }
  const normalizedEmail = (target.email || "").trim().toLowerCase();
  if (!normalizedEmail) return null;
  for (const item of Object.values(records)) {
    if (item && (item.email || "").trim().toLowerCase() === normalizedEmail) {
      return item;
    }
  }
  return null;
}

function parseAuditLogMarker(sm: CompetencySummary): ExpertPanelActivityLogEntry[] {
  if (
    sm.staffId !== EXPERT_PANEL_AUDIT_LOG_STAFF_ID &&
    !sm.id.startsWith(EXPERT_PANEL_AUDIT_LOG_PREFIX)
  ) {
    return [];
  }
  const parsed = safeJsonParse<unknown>(sm.aiInsightManager, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is ExpertPanelActivityLogEntry =>
      Boolean(item) && typeof item === "object" && "stage" in (item as Record<string, unknown>),
  );
}

function parseCrossTrainingTargetsFromRaw(
  rawSurveys: readonly CompetencySurvey[],
  docStore: SheetDocumentStore,
): Record<string, StaffOrientationConfig> {
  const rec = rawSurveys.find((s) => s.id === "crosstrain-targets");
  if (!rec) return {};
  const payload = docStore.readSurveyMarkerPayload<{ map?: Record<string, unknown> }>(rec);
  const raw = payload?.map;
  if (!raw || typeof raw !== "object") return {};
  const normalized: Record<string, StaffOrientationConfig> = {};
  for (const [staffId, val] of Object.entries(raw)) {
    const entry = normalizeOrientationEntry(val);
    if (entry) normalized[staffId] = entry;
  }
  return normalized;
}

function parseExpertConsultationsFromRaw(
  rawSurveys: readonly CompetencySurvey[],
  docStore: SheetDocumentStore,
): Record<string, ExpertOrientationConsultation> {
  const rec = rawSurveys.find((s) => s.id === "expert-consultations");
  if (!rec) return {};
  const payload =
    docStore.readSurveyMarkerPayload<{ map?: Record<string, ExpertOrientationConsultation> }>(rec);
  return payload?.map && typeof payload.map === "object" ? payload.map : {};
}

function parseProjectDirectionFromRaw(
  rawSurveys: readonly CompetencySurvey[],
  docStore: SheetDocumentStore,
): ProjectOwnerDirection {
  const rec = rawSurveys.find((s) => s.id === "project-direction");
  if (!rec) return { ...DEFAULT_PROJECT_DIRECTION };
  const raw = docStore.readSurveyMarkerPayload<Partial<ProjectOwnerDirection>>(rec);
  return {
    endGoal: raw?.endGoal?.trim() || DEFAULT_PROJECT_DIRECTION.endGoal,
    phaseFocus: raw?.phaseFocus?.trim() || DEFAULT_PROJECT_DIRECTION.phaseFocus,
    updatedAt: rec.updatedAt || rec.createdAt,
  };
}

function buildSnapshotFromRaw(
  raw: RawCompetencyTables,
  docStore: SheetDocumentStore,
): CompetencySnapshot {
  const surveys: CompetencySurvey[] = [];
  const weeklyHotspotsByWeek: Record<string, string[]> = {};
  const anonymousFeedbacksByWeek: Record<string, AnonymousFeedbackItem[]> = {};
  const weeklyOwnerReports: WeeklyOwnerEvaluationReport[] = [];
  const weeklyTeamReports: WeeklyTeamEvaluationReport[] = [];
  const weeklyExternalTeamReports: WeeklyTeamEvaluationReport[] = [];
  const inviteLogsByWeek: Record<string, Record<string, WeeklyInviteSentRecord>> = {};
  const individualExpertEvaluations: Record<string, IndividualExpertPanelReport> = {};
  const skipMetaBySurveyKey: Record<string, Record<number, QuestionSkipMeta>> = {};
  let excludedBankScenarios: ExcludedBankScenarioItem[] = [];
  let practicalLessonsRegistry: PracticalLessonsRegistry = {
    items: [],
    lastSynthesis: null,
    updatedAt: "",
  };

  for (const rec of raw.surveys) {
    if (isRealCompetencySurveyRow(rec)) {
      surveys.push(rec);
      continue;
    }

    if (rec.id.startsWith("hotspots-")) {
      const weekKey = rec.weekKey || rec.id.slice("hotspots-".length);
      weeklyHotspotsByWeek[weekKey] = Array.isArray(rec.adjacentPositionIds)
        ? rec.adjacentPositionIds.filter(Boolean)
        : [];
      continue;
    }

    if (rec.id.startsWith("anon-fb-")) {
      const weekKey = rec.weekKey || rec.id.slice("anon-fb-".length);
      const list = docStore.readSurveyMarkerArray<{ text?: string; createdAt?: string }>(rec);
      anonymousFeedbacksByWeek[weekKey] = list
        .filter((x) => typeof x?.text === "string" && x.text.trim().length > 0)
        .map((x) => ({
          text: x.text!.trim(),
          createdAt: x.createdAt || rec.updatedAt,
        }));
      continue;
    }

    if (rec.staffId === WEEKLY_EVAL_OWNER_STAFF_ID || rec.id.startsWith("weekly-eval-owner-")) {
      const payload = docStore.readSurveyMarkerPayload<WeeklyOwnerEvaluationReport>(rec);
      if (payload && typeof payload === "object" && payload.weekKey) {
        weeklyOwnerReports.push(payload);
      }
      continue;
    }

    if (
      rec.staffId === WEEKLY_EVAL_TEAM_EXTERNAL_STAFF_ID ||
      rec.id.startsWith("weekly-eval-team-external-")
    ) {
      const payload = docStore.readSurveyMarkerPayload<WeeklyTeamEvaluationReport>(rec);
      if (payload && typeof payload === "object" && payload.weekKey) {
        weeklyExternalTeamReports.push(payload);
      }
      continue;
    }

    if (rec.staffId === WEEKLY_EVAL_TEAM_STAFF_ID || rec.id.startsWith("weekly-eval-team-")) {
      const payload = docStore.readSurveyMarkerPayload<WeeklyTeamEvaluationReport>(rec);
      if (payload && typeof payload === "object" && payload.weekKey) {
        weeklyTeamReports.push(payload);
      }
      continue;
    }

    if (
      rec.staffId === INDIVIDUAL_EVAL_PANEL_STAFF_ID ||
      rec.id.startsWith(INDIVIDUAL_EVAL_PANEL_PREFIX)
    ) {
      const payload = docStore.readSurveyMarkerPayload<IndividualExpertPanelReport>(rec);
      if (payload && typeof payload === "object" && payload.weekKey && payload.staffId) {
        individualExpertEvaluations[`${payload.weekKey}::${payload.staffId}`] = payload;
      }
      continue;
    }

    if (
      rec.staffId === PRACTICAL_LESSONS_STAFF_ID ||
      rec.id === PRACTICAL_LESSONS_MARKER_ID
    ) {
      const payload = docStore.readSurveyMarkerPayload<PracticalLessonsRegistry>(rec);
      if (payload && typeof payload === "object" && Array.isArray(payload.items)) {
        practicalLessonsRegistry = {
          items: payload.items.filter((it) => Boolean(it && it.id && it.title)),
          lastSynthesis: payload.lastSynthesis ?? null,
          updatedAt: payload.updatedAt || rec.updatedAt || "",
        };
      }
      continue;
    }

    if (rec.staffId === INVITE_LOG_STAFF_ID || rec.id.startsWith("invite-log-")) {
      const wk = rec.weekKey || rec.id.slice("invite-log-".length);
      const payload = docStore.readSurveyMarkerPayload<{
        records?: Record<string, WeeklyInviteSentRecord>;
      }>(rec);
      if (wk && payload?.records && typeof payload.records === "object") {
        const cleaned: Record<string, WeeklyInviteSentRecord> = {};
        for (const [k, v] of Object.entries(payload.records)) {
          if (!v || typeof v !== "object" || !v.sentAt) continue;
          const sid = (v.staffId || k).trim();
          const email = (v.email || "").trim().toLowerCase();
          if (!sid || !email) continue;
          cleaned[sid] = {
            staffId: sid,
            email,
            name: v.name ? String(v.name).trim() : undefined,
            sentAt: String(v.sentAt),
            source:
              v.source === "manual_single" ||
              v.source === "manual_bulk" ||
              v.source === "cron_saturday"
                ? v.source
                : "manual_bulk",
          };
        }
        inviteLogsByWeek[wk] = cleaned;
      }
      continue;
    }

    if (rec.staffId === SKIP_META_STAFF_ID || rec.id.startsWith(SKIP_META_PREFIX)) {
      const payload = docStore.readSurveyMarkerPayload<{
        weekKey?: string;
        staffId?: string;
        items?: Record<string, QuestionSkipMeta>;
      }>(rec);
      const wk = payload?.weekKey || rec.weekKey;
      const sid = payload?.staffId || "";
      if (wk && sid && payload?.items && typeof payload.items === "object") {
        const cleaned: Record<number, QuestionSkipMeta> = {};
        for (const [k, v] of Object.entries(payload.items)) {
          const idx = Number(v?.questionIndex ?? k);
          if (!Number.isFinite(idx) || !isValidSkipReasonCode(v?.reason)) continue;
          cleaned[idx] = {
            questionIndex: idx,
            reason: v.reason,
            skippedAt: String(v.skippedAt || rec.updatedAt || ""),
          };
        }
        skipMetaBySurveyKey[`${wk}::${sid}`] = cleaned;
      }
      continue;
    }

    if (
      rec.staffId === BANK_EXCLUDED_SCENARIOS_STAFF_ID ||
      rec.id === BANK_EXCLUDED_SCENARIOS_MARKER_ID
    ) {
      const payload = docStore.readSurveyMarkerPayload<{
        items?: ExcludedBankScenarioItem[];
      }>(rec);
      if (Array.isArray(payload?.items)) {
        excludedBankScenarios = payload.items
          .filter((it) => Boolean(it && it.scenario && it.scenario.trim().length > 0))
          .map((it) => ({
            scenarioKey: it.scenarioKey || normalizeScenarioKey(it.scenario),
            scenario: it.scenario.trim(),
            excludedAt: String(it.excludedAt || rec.updatedAt || ""),
            excludedBy: String(it.excludedBy || "manager"),
            reason: it.reason ? String(it.reason).trim() : undefined,
          }));
      }
      continue;
    }
  }

  const summaries: CompetencySummary[] = [];
  const expertPanelAuditLogs: ExpertPanelActivityLogEntry[] = [];
  for (const sm of raw.summaries) {
    if (isRealCompetencySummaryRow(sm)) {
      summaries.push(sm);
    } else {
      const entries = parseAuditLogMarker(sm);
      for (const item of entries) {
        expertPanelAuditLogs.push({ ...item, weekKey: item.weekKey || sm.weekKey });
      }
    }
  }

  weeklyOwnerReports.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  weeklyTeamReports.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  weeklyExternalTeamReports.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  expertPanelAuditLogs.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));

  // [QWEN3] Hợp nhất tự động toàn bộ Kho Tư Liệu Trường Hợp Thực Tế (`hotspots-*`) các tuần cũ
  // vào Kho Kinh Nghiệm & Tình Huống Thực Tiễn 3 tầng PDCA (khử trùng lặp, bảo toàn trạng thái đã lưu).
  const migratedPractical = migrateLegacyHotspotsIntoRegistry(
    practicalLessonsRegistry,
    weeklyHotspotsByWeek,
  );
  practicalLessonsRegistry = migratedPractical.registry;

  return {
    surveys,
    responses: raw.responses,
    summaries,
    weeklyHotspotsByWeek,
    getWeeklyHotspots(weekKey: string): string[] {
      return weeklyHotspotsByWeek[weekKey] || [];
    },
    crossTrainingTargets: parseCrossTrainingTargetsFromRaw(raw.surveys, docStore),
    expertConsultations: parseExpertConsultationsFromRaw(raw.surveys, docStore),
    projectDirection: parseProjectDirectionFromRaw(raw.surveys, docStore),
    anonymousFeedbacksByWeek,
    getAnonymousFeedbacks(weekKey: string): AnonymousFeedbackItem[] {
      return anonymousFeedbacksByWeek[weekKey] || [];
    },
    weeklyOwnerReports,
    weeklyTeamReports,
    weeklyExternalTeamReports,
    expertPanelAuditLogs,
    webPushSubscriptions: extractWebPushSubscriptions(raw.surveys, docStore),
    inviteLogsByWeek,
    getWeeklyInviteLogs(weekKey: string): Record<string, WeeklyInviteSentRecord> {
      return inviteLogsByWeek[weekKey] || {};
    },
    individualExpertEvaluations,
    getIndividualExpertEvaluation(
      weekKey: string,
      staffId: string,
    ): IndividualExpertPanelReport | null {
      return individualExpertEvaluations[`${weekKey}::${staffId}`] || null;
    },
    practicalLessonsRegistry,
    practicalLessons: practicalLessonsRegistry.items,
    skipMetaBySurveyKey,
    getSurveySkipMeta(weekKey: string, staffId: string): Record<number, QuestionSkipMeta> {
      return skipMetaBySurveyKey[`${weekKey}::${staffId}`] || {};
    },
    excludedBankScenarios,
    projectJournals: parseProjectJournalsFromRaw(raw.surveys, docStore),
  };
}

/**
 * [QWEN3] Nạp Request-scoped Snapshot trong ĐÚNG 1 LƯỢT batchGet duy nhất.
 * Toàn bộ Marker-Row bị đóng kín và tách sạch khỏi `surveys` và `summaries`.
 */
export async function loadCompetencySnapshot(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<CompetencySnapshot> {
  const raw = await docStore.loadRawTables();
  return buildSnapshotFromRaw(raw, docStore);
}

/**
 * [QWEN3] Đọc 3 bảng khảo sát năng lực (chỉ trả về dữ liệu khảo sát & tổng hợp thật,
 * giữ tương thích với các caller hiện hữu).
 */
export async function loadCompetencyStore(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<RawCompetencyTables> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return {
    surveys: snapshot.surveys,
    responses: snapshot.responses,
    summaries: snapshot.summaries,
  };
}

export async function saveCompetencySurvey(
  survey: CompetencySurvey,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  await docStore.saveSurveyRow(survey);
}

export async function saveCompetencyResponse(
  response: CompetencyResponse,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  await docStore.saveResponseRow(response);
}

export async function saveCompetencySummary(
  summary: CompetencySummary,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  await docStore.saveSummaryRow(summary);
}

export async function getWeeklyHotspots(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<string[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.getWeeklyHotspots(weekKey);
}

export async function saveWeeklyHotspots(
  weekKey: string,
  hotspots: string[],
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const cleaned = hotspots.map((h) => h.trim()).filter((h) => h.length > 0).slice(0, 15);
  await docStore.saveSurveyMarkerDocument({
    id: `hotspots-${weekKey}`,
    weekKey,
    staffId: "__hotspots__",
    staffName: "Sự vụ nổi bật tuần",
    primaryPositionId: "hotspots",
    primaryPositionName: "Sự vụ nổi bật tuần",
    adjacentPositionIds: cleaned,
    generatedBy: "manager-hotspot",
    payload: [],
  });
}

export async function getCrossTrainingTargets(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, StaffOrientationConfig>> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.crossTrainingTargets;
}

export async function saveStaffOrientation(
  staffId: string,
  input: {
    adaptabilityTargets?: CrossTrainingTargetItem[];
    sustainabilityTargets?: CrossTrainingTargetItem[];
    autoSuggestedTargets?: CrossTrainingTargetItem[];
    dismissedSuggestedIds?: string[];
    retainedRedPositionIds?: string[];
    targets?: CrossTrainingTargetItem[];
    mode?: "explore" | "specialize";
    cskhFocus?: boolean;
    bhytFocus?: boolean;
    positionId?: string;
    positionName?: string;
  },
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, StaffOrientationConfig>> {
  const current = await getCrossTrainingTargets(docStore);
  const built = buildOrientationConfigFromInput(input, current[staffId] || null);
  if (!built) {
    delete current[staffId];
  } else {
    current[staffId] = built;
  }

  await docStore.saveSurveyMarkerDocument({
    id: "crosstrain-targets",
    weekKey: "global",
    staffId: "__crosstrain__",
    staffName: "Mục tiêu đào tạo chéo & định hướng",
    primaryPositionId: "crosstrain",
    primaryPositionName: "Mục tiêu đào tạo chéo & định hướng",
    generatedBy: "manager-crosstrain",
    payload: { map: current },
  });
  return current;
}

export async function saveCrossTrainingTarget(
  staffId: string,
  positionId: string,
  positionName: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, StaffOrientationConfig>> {
  return saveStaffOrientation(staffId, { positionId, positionName }, docStore);
}

export async function getExpertOrientationConsultations(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, ExpertOrientationConsultation>> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.expertConsultations;
}

export async function saveExpertOrientationConsultation(
  staffId: string,
  consultation: ExpertOrientationConsultation,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, ExpertOrientationConsultation>> {
  const current = await getExpertOrientationConsultations(docStore);
  current[staffId] = consultation;
  await docStore.saveSurveyMarkerDocument({
    id: "expert-consultations",
    weekKey: "global",
    staffId: "__expert_consult__",
    staffName: "Tham vấn chuyên gia định hướng nhân sự",
    primaryPositionId: "expert_consult",
    primaryPositionName: "Tham vấn chuyên gia định hướng nhân sự",
    generatedBy: "expert-panel-consultation",
    payload: { map: current },
  });
  return current;
}

export async function getAnonymousFeedbacks(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<AnonymousFeedbackItem[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.getAnonymousFeedbacks(weekKey);
}

export async function addAnonymousFeedback(
  weekKey: string,
  text: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  const existing = await getAnonymousFeedbacks(weekKey, docStore);
  const nowIso = new Date().toISOString();
  const updated = [...existing, { text: trimmed.slice(0, 600), createdAt: nowIso }].slice(-50);
  await docStore.saveSurveyMarkerDocument({
    id: `anon-fb-${weekKey}`,
    weekKey,
    staffId: "__anonymous__",
    staffName: "Góp ý ẩn danh",
    primaryPositionId: "anonymous",
    primaryPositionName: "Góp ý ẩn danh",
    generatedBy: "anonymous-feedback",
    payload: updated,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function getProjectDirection(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<ProjectOwnerDirection> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.projectDirection;
}

export async function saveProjectDirection(
  input: { endGoal: string; phaseFocus: string },
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<ProjectOwnerDirection> {
  const nowIso = new Date().toISOString();
  const cleaned: ProjectOwnerDirection = {
    endGoal: input.endGoal.trim().slice(0, 800) || DEFAULT_PROJECT_DIRECTION.endGoal,
    phaseFocus: input.phaseFocus.trim().slice(0, 800) || DEFAULT_PROJECT_DIRECTION.phaseFocus,
    updatedAt: nowIso,
  };
  await docStore.saveSurveyMarkerDocument({
    id: "project-direction",
    weekKey: "global",
    staffId: "__direction__",
    staffName: "Định hướng phát triển Chủ dự án",
    primaryPositionId: "direction",
    primaryPositionName: "Định hướng phát triển Chủ dự án",
    generatedBy: "project-owner-direction",
    payload: cleaned,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  return cleaned;
}

/**
 * [QWEN3] Đọc nhật ký các nhân sự đã được gửi email mời khảo sát trong tuần `weekKey`.
 */
export async function getWeeklyInviteLogs(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, WeeklyInviteSentRecord>> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.getWeeklyInviteLogs(weekKey);
}

/**
 * [QWEN3] Ghi nhận danh sách nhân sự đã gửi email mời khảo sát thành công trong tuần `weekKey`.
 * Tự động đọc lại mới nhất & gộp (merge) để không ghi đè mất các bản ghi đã gửi trước đó trong tuần.
 */
export async function recordWeeklyInviteSent(
  weekKey: string,
  entries: WeeklyInviteSentRecord[],
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<string, WeeklyInviteSentRecord>> {
  const existing = await getWeeklyInviteLogs(weekKey, docStore);
  const merged: Record<string, WeeklyInviteSentRecord> = { ...existing };

  for (const item of entries) {
    const sid = (item.staffId || "").trim();
    const email = (item.email || "").trim().toLowerCase();
    if (!sid || !email) continue;
    // Giữ nguyên mốc gửi đầu tiên nếu đã tồn tại để đảm bảo tính nhất quán nhật ký
    if (!merged[sid]) {
      merged[sid] = {
        staffId: sid,
        email,
        name: item.name ? String(item.name).trim() : undefined,
        sentAt: item.sentAt || new Date().toISOString(),
        source: item.source,
      };
    }
  }

  const nowIso = new Date().toISOString();
  await docStore.saveSurveyMarkerDocument({
    id: `invite-log-${weekKey}`,
    weekKey,
    staffId: INVITE_LOG_STAFF_ID,
    staffName: `Nhật ký gửi email mời khảo sát tuần ${weekKey}`,
    primaryPositionId: "invite-log",
    primaryPositionName: "Nhật ký gửi email tuần",
    generatedBy: "weekly-invite-log",
    payload: { records: merged },
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  return merged;
}

export function getStaffPreviousScenarios(
  surveys: CompetencySurvey[],
  staffId: string,
  excludeWeekKey?: string,
  options?: {
    responses?: CompetencyResponse[];
    skipMetaBySurveyKey?: Record<string, Record<number, QuestionSkipMeta>>;
    excludedBankScenarios?: ExcludedBankScenarioItem[];
  },
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const addScenario = (raw?: string) => {
    const sc = (raw || "").trim();
    if (sc && !seen.has(sc)) {
      seen.add(sc);
      result.push(sc);
    }
  };

  for (const ex of options?.excludedBankScenarios || []) {
    addScenario(ex.scenario);
  }

  const hasResponses = Array.isArray(options?.responses);
  const responsesBySurveyId = new Map<string, CompetencyResponse[]>();
  if (hasResponses) {
    for (const r of options!.responses!) {
      if (r.staffId !== staffId) continue;
      const list = responsesBySurveyId.get(r.surveyId) || [];
      list.push(r);
      responsesBySurveyId.set(r.surveyId, list);
    }
  }

  for (const s of surveys) {
    if (s.staffId !== staffId) continue;
    if (excludeWeekKey && s.weekKey === excludeWeekKey) continue;

    // Nếu có truyền responses, chỉ chặn lặp các câu ĐÃ TRẢ LỜI hoặc BỎ QUA CHỌN LỌC (selective).
    // Câu bỏ qua đoạn cuối do bận (drop_off) có thể tái dùng hợp lý ở tuần sau nếu điều dưỡng chưa xem tới.
    let dropOffIndexSet: Set<number> | null = null;
    if (hasResponses) {
      const svResps = responsesBySurveyId.get(s.id) || [];
      const metaMap = options?.skipMetaBySurveyKey?.[`${s.weekKey}::${s.staffId}`] || {};
      const skipProfile = classifySurveySkips(s, svResps, metaMap);
      dropOffIndexSet = new Set(
        skipProfile.skippedQuestions
          .filter((sk) => sk.pattern === "drop_off")
          .map((sk) => sk.questionIndex),
      );
    }

    for (const q of s.questions || []) {
      if (dropOffIndexSet && dropOffIndexSet.has(q.index)) continue;
      addScenario(q.scenario);
    }
  }
  return result;
}

export async function listWeeklyOwnerReports(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyOwnerEvaluationReport[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.weeklyOwnerReports;
}

export async function listWeeklyTeamReports(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyTeamEvaluationReport[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.weeklyTeamReports;
}

export async function listWeeklyExternalTeamReports(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyTeamEvaluationReport[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.weeklyExternalTeamReports;
}

export async function getWeeklyOwnerReport(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyOwnerEvaluationReport | null> {
  const list = await listWeeklyOwnerReports(docStore);
  return list.find((r) => r.weekKey === weekKey) || null;
}

export async function getWeeklyTeamReport(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyTeamEvaluationReport | null> {
  const list = await listWeeklyTeamReports(docStore);
  return list.find((r) => r.weekKey === weekKey) || null;
}

export async function getWeeklyExternalTeamReport(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyTeamEvaluationReport | null> {
  const list = await listWeeklyExternalTeamReports(docStore);
  return list.find((r) => r.weekKey === weekKey) || null;
}

export async function saveWeeklyEvaluationReports(
  ownerReport: WeeklyOwnerEvaluationReport,
  teamReport: WeeklyTeamEvaluationReport,
  teamExternalReport?: WeeklyTeamEvaluationReport | null,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const nowIso = new Date().toISOString();
  await docStore.saveSurveyMarkerDocument({
    id: `weekly-eval-owner-${ownerReport.weekKey}`,
    weekKey: ownerReport.weekKey,
    staffId: WEEKLY_EVAL_OWNER_STAFF_ID,
    staffName: `Đánh giá tuần Chủ dự án ${ownerReport.weekKey}`,
    primaryPositionId: "eval-owner",
    primaryPositionName: "Báo cáo Chủ dự án",
    generatedBy: `weekly-eval-owner:${ownerReport.generatedBy}`,
    payload: ownerReport,
    createdAt: ownerReport.generatedAt || nowIso,
    updatedAt: nowIso,
  });

  await docStore.saveSurveyMarkerDocument({
    id: `weekly-eval-team-${teamReport.weekKey}`,
    weekKey: teamReport.weekKey,
    staffId: WEEKLY_EVAL_TEAM_STAFF_ID,
    staffName: `Đánh giá tuần Tập thể Nội bộ ${teamReport.weekKey}`,
    primaryPositionId: "eval-team",
    primaryPositionName: "Báo cáo Tập thể Nội bộ",
    generatedBy: `weekly-eval-team:${teamReport.generatedBy}`,
    payload: teamReport,
    createdAt: teamReport.generatedAt || nowIso,
    updatedAt: nowIso,
  });

  if (teamExternalReport) {
    await docStore.saveSurveyMarkerDocument({
      id: `weekly-eval-team-external-${teamExternalReport.weekKey}`,
      weekKey: teamExternalReport.weekKey,
      staffId: WEEKLY_EVAL_TEAM_EXTERNAL_STAFF_ID,
      staffName: `Đánh giá tuần Tập thể Ngoài PK ${teamExternalReport.weekKey}`,
      primaryPositionId: "eval-team-external",
      primaryPositionName: "Báo cáo Tập thể Ngoài PK",
      generatedBy: `weekly-eval-team-external:${teamExternalReport.generatedBy}`,
      payload: teamExternalReport,
      createdAt: teamExternalReport.generatedAt || nowIso,
      updatedAt: nowIso,
    });
  }
}

function compactExpertLogEntry(
  entry: ExpertPanelActivityLogEntry,
): ExpertPanelActivityLogEntry {
  return {
    ...entry,
    subjectCode: String(entry.subjectCode || "HS-ANON").slice(0, 60),
    biasFlags: Array.isArray(entry.biasFlags)
      ? entry.biasFlags.map((f) => String(f).trim().slice(0, 120)).filter(Boolean).slice(0, 6)
      : undefined,
    dissentExcerpt: entry.dissentExcerpt
      ? String(entry.dissentExcerpt).trim().slice(0, 280)
      : undefined,
  };
}

function normalizeExpertLogDedupeKey(
  entry: Pick<ExpertPanelActivityLogEntry, "stage" | "weekKey" | "subjectCode">,
): string {
  const stage = String(entry.stage || "").trim();
  const weekKey = String(entry.weekKey || "").trim();
  const subjectCode = String(entry.subjectCode || "HS-ANON").trim().toUpperCase();
  return `${stage}|${weekKey}|${subjectCode}`;
}

export async function appendExpertPanelActivityLog(
  entry: ExpertPanelActivityLogEntry,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const weekKey = (entry.weekKey || "").trim() || new Date().toISOString().slice(0, 10);
  const markerId = `${EXPERT_PANEL_AUDIT_LOG_PREFIX}${weekKey}`;
  const raw = await docStore.loadRawTables();
  const existingRow = raw.summaries.find((sm) => sm.id === markerId);
  const existingEntries = existingRow ? parseAuditLogMarker(existingRow) : [];

  const compacted = compactExpertLogEntry({ ...entry, weekKey });
  const compactedKey = normalizeExpertLogDedupeKey(compacted);
  let nextEntries = [
    ...existingEntries.filter(
      (e) => e.id !== compacted.id && normalizeExpertLogDedupeKey(e) !== compactedKey,
    ),
    compacted,
  ];

  if (nextEntries.length > MAX_EXPERT_LOG_ENTRIES_PER_WEEK) {
    nextEntries = nextEntries.slice(-MAX_EXPERT_LOG_ENTRIES_PER_WEEK);
  }
  let serialized = JSON.stringify(nextEntries);
  while (serialized.length > MAX_EXPERT_LOG_CELL_CHARS && nextEntries.length > 1) {
    nextEntries = nextEntries.slice(1);
    serialized = JSON.stringify(nextEntries);
  }

  const markerSummary: CompetencySummary = {
    id: markerId,
    weekKey,
    staffId: EXPERT_PANEL_AUDIT_LOG_STAFF_ID,
    radar: { C1: 0, C2: 0, C3: 0, P1: 0, P2: 0, P3: 0 },
    prevRadar: null,
    weakDomains: [],
    aiNarrativeNurse: `expert-panel-audit-log:${nextEntries.length}`,
    aiInsightManager: serialized,
    completedAt: compacted.timestamp || new Date().toISOString(),
  };

  await docStore.saveSummaryRow(markerSummary);
}

export async function listExpertPanelActivityLogs(
  options?: {
    fromWeekKey?: string;
    toWeekKey?: string;
    stage?: ExpertPanelStage;
  },
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<ExpertPanelActivityLogEntry[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  const fromWk = options?.fromWeekKey?.trim() || "";
  const toWk = options?.toWeekKey?.trim() || "";
  const stageFilter = options?.stage;

  return snapshot.expertPanelAuditLogs.filter((item) => {
    const wk = item.weekKey || "";
    if (fromWk && wk < fromWk) return false;
    if (toWk && wk > toWk) return false;
    if (stageFilter && item.stage !== stageFilter) return false;
    return true;
  });
}

/**
 * [QWEN3] Lưu trữ cấu trúc đầy đủ kết quả đánh giá độc lập 6/6 chuyên gia + lý do bất đồng
 * vào Marker-Row trên tab `competency_surveys` (bảo toàn 100% SHEET_HEADERS, ẩn hoàn toàn phía Điều dưỡng).
 */
export async function saveIndividualExpertEvaluation(
  report: IndividualExpertPanelReport,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const nowIso = new Date().toISOString();
  const markerId = `${INDIVIDUAL_EVAL_PANEL_PREFIX}${report.weekKey}-${report.staffId}`;
  await docStore.saveSurveyMarkerDocument({
    id: markerId,
    weekKey: report.weekKey,
    staffId: INDIVIDUAL_EVAL_PANEL_STAFF_ID,
    staffName: `Đánh giá 6 chuyên gia độc lập — ${report.staffName}`,
    primaryPositionId: "eval-panel",
    primaryPositionName: report.primaryPositionName || "Hội đồng 6 Chuyên gia",
    generatedBy: report.consensusStatus,
    payload: { ...report, id: markerId },
    createdAt: report.evaluatedAt || nowIso,
    updatedAt: nowIso,
  });
}

export async function getIndividualExpertEvaluation(
  weekKey: string,
  staffId: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<IndividualExpertPanelReport | null> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.getIndividualExpertEvaluation(weekKey, staffId);
}

export async function listIndividualExpertEvaluations(
  weekKey?: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<IndividualExpertPanelReport[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  const all = Object.values(snapshot.individualExpertEvaluations);
  return weekKey ? all.filter((r) => r.weekKey === weekKey) : all;
}

const MAX_PRACTICAL_LESSONS_CELL_CHARS = 44_000;

function compactPracticalLessonsRegistryForSheet(
  registry: PracticalLessonsRegistry,
): PracticalLessonsRegistry {
  // Bảo toàn toàn bộ mục pinned & active trước; cắt dần mục dismissed/resolved cũ nhất nếu chạm ngưỡng ô Sheets
  const priorityOrder = (status: PracticalLessonItem["status"]): number => {
    if (status === "pinned") return 0;
    if (status === "active") return 1;
    if (status === "resolved") return 2;
    return 3;
  };
  let items = [...registry.items].sort((a, b) => {
    const diff = priorityOrder(a.status) - priorityOrder(b.status);
    if (diff !== 0) return diff;
    return (b.lastReinforcedWeekKey || b.weekKey || "").localeCompare(
      a.lastReinforcedWeekKey || a.weekKey || "",
    );
  });

  const buildCandidate = (list: PracticalLessonItem[]): PracticalLessonsRegistry => ({
    items: list,
    lastSynthesis: registry.lastSynthesis ?? null,
    updatedAt: registry.updatedAt,
  });

  let candidate = buildCandidate(items);
  while (items.length > 12 && JSON.stringify(candidate).length > MAX_PRACTICAL_LESSONS_CELL_CHARS) {
    items = items.slice(0, items.length - 1);
    candidate = buildCandidate(items);
  }
  return candidate;
}

/**
 * [QWEN3] Đọc toàn bộ Kho Kinh nghiệm Thực tiễn Đề án (3 tầng PDCA) từ Marker-Row.
 */
export async function getPracticalLessonsRegistry(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<PracticalLessonsRegistry> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.practicalLessonsRegistry;
}

/**
 * [QWEN3] Lưu Kho Kinh nghiệm Thực tiễn Đề án (3 tầng PDCA) vào Marker-Row trên `competency_surveys`
 * (bảo toàn 100% SHEET_HEADERS, ẩn tuyệt đối khỏi giao diện Điều dưỡng).
 */
export async function savePracticalLessonsRegistry(
  registry: PracticalLessonsRegistry,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<PracticalLessonsRegistry> {
  const nowIso = new Date().toISOString();
  const normalized = compactPracticalLessonsRegistryForSheet({
    ...registry,
    updatedAt: nowIso,
  });
  await docStore.saveSurveyMarkerDocument({
    id: PRACTICAL_LESSONS_MARKER_ID,
    weekKey: normalized.lastSynthesis?.weekKey || "global",
    staffId: PRACTICAL_LESSONS_STAFF_ID,
    staffName: "Kho Kinh nghiệm Thực tiễn Chuyên gia (PDCA)",
    primaryPositionId: "practical-lessons",
    primaryPositionName: "Kinh nghiệm Thực tiễn Đề án",
    generatedBy: normalized.lastSynthesis?.generatedBy || "deterministic",
    payload: normalized,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  return normalized;
}

/**
 * [QWEN3] Đánh dấu các bài học đã được nạp vào sinh đề cho tuần `weekKey` (bằng chứng PDCA Do/Act).
 */
export async function markPracticalLessonsAppliedForWeek(
  lessonIds: string[],
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  if (!lessonIds.length || !weekKey) return;
  const idSet = new Set(lessonIds);
  const current = await getPracticalLessonsRegistry(docStore);
  let changed = false;
  const nowIso = new Date().toISOString();
  const nextItems = current.items.map((item) => {
    if (!idSet.has(item.id)) return item;
    if (Array.isArray(item.appliedWeekKeys) && item.appliedWeekKeys.includes(weekKey)) {
      return item;
    }
    changed = true;
    return {
      ...item,
      appliedWeekKeys: [...(item.appliedWeekKeys || []), weekKey].sort(),
      updatedAt: nowIso,
    };
  });
  if (changed) {
    await savePracticalLessonsRegistry({ ...current, items: nextItems }, docStore);
  }
}

/**
 * [QWEN3] Lưu lý do bỏ qua 1-chạm (tùy chọn) vào Marker-Row `skip-meta-${weekKey}-${staffId}`
 * trên tab `competency_surveys` (bảo toàn 100% SHEET_HEADERS, không làm bẩn `competency_responses`).
 */
export async function saveSurveySkipMeta(
  weekKey: string,
  staffId: string,
  questionIndex: number,
  reason: SkipReasonCode,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<Record<number, QuestionSkipMeta>> {
  const snapshot = await loadCompetencySnapshot(docStore);
  const current = { ...snapshot.getSurveySkipMeta(weekKey, staffId) };
  const nowIso = new Date().toISOString();
  current[questionIndex] = {
    questionIndex,
    reason,
    skippedAt: nowIso,
  };
  const markerId = `${SKIP_META_PREFIX}${weekKey}-${staffId}`;
  await docStore.saveSurveyMarkerDocument({
    id: markerId,
    weekKey,
    staffId: SKIP_META_STAFF_ID,
    staffName: `Lý do bỏ qua câu hỏi — ${staffId}`,
    primaryPositionId: "skip-meta",
    primaryPositionName: "Tín hiệu bỏ qua khảo sát",
    generatedBy: "survey-runner",
    payload: {
      weekKey,
      staffId,
      items: current,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  return current;
}

/**
 * [QWEN3] Tự động xóa lý do bỏ qua nếu điều dưỡng quay lại chọn đáp án cho câu hỏi đó.
 */
export async function clearSurveySkipMetaForQuestion(
  weekKey: string,
  staffId: string,
  questionIndex: number,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<void> {
  const snapshot = await loadCompetencySnapshot(docStore);
  const current = snapshot.getSurveySkipMeta(weekKey, staffId);
  if (!current[questionIndex]) return;
  const next = { ...current };
  delete next[questionIndex];
  const nowIso = new Date().toISOString();
  const markerId = `${SKIP_META_PREFIX}${weekKey}-${staffId}`;
  await docStore.saveSurveyMarkerDocument({
    id: markerId,
    weekKey,
    staffId: SKIP_META_STAFF_ID,
    staffName: `Lý do bỏ qua câu hỏi — ${staffId}`,
    primaryPositionId: "skip-meta",
    primaryPositionName: "Tín hiệu bỏ qua khảo sát",
    generatedBy: "survey-runner",
    payload: {
      weekKey,
      staffId,
      items: next,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

/**
 * [QWEN3] Đọc danh sách tình huống bị Chủ dự án loại khỏi ngân hàng từ Marker-Row.
 */
export async function getExcludedBankScenarios(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<ExcludedBankScenarioItem[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.excludedBankScenarios;
}

/**
 * [QWEN3] Thêm hoặc gỡ một tình huống khỏi danh sách loại trừ ngân hàng (duyệt tay từ Chủ dự án).
 */
export async function setExcludedBankScenario(
  params: {
    scenario: string;
    exclude: boolean;
    excludedBy: string;
    reason?: string;
  },
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<ExcludedBankScenarioItem[]> {
  const scenarioClean = String(params.scenario || "").trim();
  const key = normalizeScenarioKey(scenarioClean);
  if (!key) return getExcludedBankScenarios(docStore);

  const snapshot = await loadCompetencySnapshot(docStore);
  const nowIso = new Date().toISOString();
  const existing = snapshot.excludedBankScenarios.filter((it) => it.scenarioKey !== key);
  const next: ExcludedBankScenarioItem[] = params.exclude
    ? [
        {
          scenarioKey: key,
          scenario: scenarioClean,
          excludedAt: nowIso,
          excludedBy: params.excludedBy || "manager",
          reason: params.reason?.trim() || undefined,
        },
        ...existing,
      ].slice(0, 120)
    : existing;

  await docStore.saveSurveyMarkerDocument({
    id: BANK_EXCLUDED_SCENARIOS_MARKER_ID,
    weekKey: "global",
    staffId: BANK_EXCLUDED_SCENARIOS_STAFF_ID,
    staffName: "Danh sách tình huống loại khỏi ngân hàng khảo sát",
    primaryPositionId: "bank-excluded",
    primaryPositionName: "Kiểm định chất lượng đề",
    generatedBy: "manager-review",
    payload: {
      items: next,
      updatedAt: nowIso,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  return next;
}

function parseProjectJournalsFromRaw(
  rawSurveys: readonly CompetencySurvey[],
  docStore: SheetDocumentStore,
): WeeklyProjectJournal[] {
  const byWeek = new Map<string, WeeklyProjectJournal>();
  for (const s of rawSurveys) {
    if (s.staffId !== PROJECT_JOURNAL_STAFF_ID && !s.id.startsWith(PROJECT_JOURNAL_PREFIX)) {
      continue;
    }
    const payload = docStore.readSurveyMarkerPayload<WeeklyProjectJournal>(s);
    if (!payload || !payload.weekKey) continue;
    const existing = byWeek.get(payload.weekKey);
    if (!existing || (payload.updatedAt || "") >= (existing.updatedAt || "")) {
      byWeek.set(payload.weekKey, payload);
    }
  }
  return Array.from(byWeek.values()).sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

/**
 * [QWEN3] Đọc danh sách toàn bộ Nhật ký Đề án theo tuần (mới nhất lên đầu).
 */
export async function listWeeklyProjectJournals(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyProjectJournal[]> {
  const snapshot = await loadCompetencySnapshot(docStore);
  return snapshot.projectJournals;
}

/**
 * [QWEN3] Đọc Nhật ký Đề án của 1 tuần cụ thể.
 */
export async function getWeeklyProjectJournal(
  weekKey: string,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyProjectJournal | null> {
  const list = await listWeeklyProjectJournals(docStore);
  return list.find((item) => item.weekKey === weekKey) || null;
}

/**
 * [QWEN3] Lưu Nhật ký Đề án tuần vào Marker-Row `project-journal-${weekKey}` trên `competency_surveys`
 * (bảo toàn 100% SHEET_HEADERS, ẩn tuyệt đối khỏi giao diện Điều dưỡng).
 */
export async function saveWeeklyProjectJournal(
  journal: WeeklyProjectJournal,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<WeeklyProjectJournal> {
  const nowIso = new Date().toISOString();
  const normalized: WeeklyProjectJournal = {
    ...journal,
    id: `${PROJECT_JOURNAL_PREFIX}${journal.weekKey}`,
    updatedAt: journal.updatedAt || nowIso,
  };
  await docStore.saveSurveyMarkerDocument({
    id: normalized.id,
    weekKey: normalized.weekKey,
    staffId: PROJECT_JOURNAL_STAFF_ID,
    staffName: `Nhật ký Đề án Tuần ${normalized.projectWeekNumber} (${normalized.dateRangeLabel})`,
    primaryPositionId: "project-journal",
    primaryPositionName: "Nhật ký Đề án Phát triển Điều dưỡng",
    generatedBy: normalized.generatedBy,
    payload: normalized,
    createdAt: normalized.createdAt || nowIso,
    updatedAt: normalized.updatedAt,
  });
  return normalized;
}
