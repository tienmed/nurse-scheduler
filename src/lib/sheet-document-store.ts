/**
 * [QWEN3] SheetDocumentStore — Deep module đóng kín cơ chế lưu trữ 3 tab khảo sát & Marker-Row.
 *
 * Bảo toàn 100% tên tab và thứ tự cột SHEET_HEADERS trên Google Sheets,
 * đồng thời ẩn hoàn toàn quy ước `staffId: "__..."` và cách đóng gói JSON vào cột `questions`
 * khỏi mọi domain caller (`competency-store`, `vtyt-store`, `push-subscription-store`).
 */

import fs from "fs";
import path from "path";
import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/constants";
import {
  createGoogleSheetsTransport,
  type SheetTabSpec,
  type SheetTransportAdapter,
} from "@/lib/sheet-transport";
import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  CompetencySurveyStatus,
  PositionScope,
} from "@/lib/types";

export const COMPETENCY_SHEET_TABS: readonly SheetTabSpec[] = [
  { title: SHEET_NAMES.competencySurveys, headers: SHEET_HEADERS.competencySurveys },
  { title: SHEET_NAMES.competencyResponses, headers: SHEET_HEADERS.competencyResponses },
  { title: SHEET_NAMES.competencySummaries, headers: SHEET_HEADERS.competencySummaries },
];

export const EXPERT_PANEL_AUDIT_LOG_PREFIX = "expert-panel-log-";
export const EXPERT_PANEL_AUDIT_LOG_STAFF_ID = "__expert_panel_audit_log__";

const MARKER_SURVEY_ID_PREFIXES = [
  "hotspots-",
  "crosstrain-targets",
  "expert-consultations",
  "anon-fb-",
  "project-direction",
  "weekly-eval-owner-",
  "weekly-eval-team-",
  "push-subscriptions-global",
  "vtyt-room-",
] as const;

export interface RawCompetencyTables {
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  summaries: CompetencySummary[];
}

export interface SurveyMarkerDocumentSpec<TPayload> {
  id: string;
  weekKey: string;
  staffId: string;
  staffName: string;
  primaryPositionId: string;
  primaryPositionName: string;
  generatedBy: string;
  payload: TPayload;
  adjacentPositionIds?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Nguồn sự thật duy nhất xác định một dòng trên `competency_surveys` là Marker-Row hay khảo sát thật.
 */
export function isMarkerSurveyRow(survey: Pick<CompetencySurvey, "id" | "staffId">): boolean {
  if (!survey) return true;
  if (survey.staffId?.startsWith("__")) return true;
  for (const prefix of MARKER_SURVEY_ID_PREFIXES) {
    if (survey.id?.startsWith(prefix)) return true;
  }
  return false;
}

export function isRealCompetencySurveyRow(survey: CompetencySurvey): boolean {
  if (!survey || !survey.id) return false;
  return !isMarkerSurveyRow(survey);
}

/**
 * Nguồn sự thật duy nhất xác định một dòng trên `competency_summaries` là tổng hợp năng lực thật.
 */
export function isRealCompetencySummaryRow(sm: CompetencySummary): boolean {
  if (!sm || !sm.id) return false;
  if (sm.staffId?.startsWith("__")) return false;
  if (sm.id.startsWith(EXPERT_PANEL_AUDIT_LOG_PREFIX)) return false;
  return true;
}

const MAX_SURVEY_QUESTIONS_CELL_CHARS = 48000;

function serializeSurveyQuestionsPayload(
  primaryPositionName: string,
  questions: CompetencyQuestion[],
): string {
  const full = JSON.stringify({ primaryPositionName, questions });
  if (full.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return full;
  }

  // Bước 1: tinh gọn expertScores (rút gọn evidence, bỏ lặp expertName dài)
  const trimmedScores = questions.map((q) => {
    if (!q.cviAudit) return q;
    return {
      ...q,
      cviAudit: {
        ...q.cviAudit,
        rewrittenFromNotes: q.cviAudit.rewrittenFromNotes
          ? q.cviAudit.rewrittenFromNotes.slice(0, 80)
          : undefined,
        expertScores: (q.cviAudit.expertScores || []).map((es) => ({
          expertId: es.expertId,
          expertName: "",
          isCore: es.isCore,
          modelUsed: es.modelUsed,
          score: es.score,
          evidence: (es.evidence || "").slice(0, 28),
        })),
      },
    };
  });
  const compact1 = JSON.stringify({ primaryPositionName, questions: trimmedScores });
  if (compact1.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return compact1;
  }

  // Bước 2: giữ nguyên toàn bộ chỉ số tổng hợp I-CVI & cờ quyết định thủ công, chỉ lược bỏ chi tiết expertScores
  const summaryOnly = questions.map((q) => {
    if (!q.cviAudit) return q;
    return {
      ...q,
      cviAudit: {
        ...q.cviAudit,
        rewrittenFromNotes: q.cviAudit.manualReviewRequired
          ? q.cviAudit.rewrittenFromNotes?.slice(0, 60)
          : undefined,
        expertScores: [],
      },
    };
  });
  const compact2 = JSON.stringify({ primaryPositionName, questions: summaryOnly });
  if (compact2.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return compact2;
  }

  // Bước 3: bộ đề 25 câu có văn bản dài (>48k ký tự kể cả khi đã lược expertScores)
  // -> rút gọn metadata phụ (sourceRef, auditedAt, redTeamFlag, rewrittenFromNotes) nhưng giữ 100% câu hỏi, 5 phương án và chỉ số I-CVI
  const ultraCompact = summaryOnly.map((q) => ({
    ...q,
    sourceRef: q.sourceRef ? q.sourceRef.slice(0, 55) : q.sourceRef,
    redTeamFlag: q.redTeamFlag ? q.redTeamFlag.slice(0, 60) : undefined,
    cviAudit: q.cviAudit
      ? {
          iCvi: q.cviAudit.iCvi,
          passed: q.cviAudit.passed,
          approvedExperts: q.cviAudit.approvedExperts,
          totalResponded: q.cviAudit.totalResponded,
          coreAllApproved: q.cviAudit.coreAllApproved,
          status: q.cviAudit.status,
          redTeamSeverity: q.cviAudit.redTeamSeverity,
          redTeamBlocked: q.cviAudit.redTeamBlocked || undefined,
          redTeamResolution: q.cviAudit.redTeamResolution,
          borrowedFromGroup: q.cviAudit.borrowedFromGroup,
          borrowedFromPositionName: q.cviAudit.borrowedFromPositionName?.slice(0, 35),
          manualReviewRequired: q.cviAudit.manualReviewRequired || undefined,
          manualDecision: q.cviAudit.manualDecision,
          expertScores: [],
          auditedAt: q.cviAudit.auditedAt ? q.cviAudit.auditedAt.slice(0, 10) : "",
        }
      : undefined,
  }));
  return JSON.stringify({ primaryPositionName, questions: ultraCompact });
}

export function serializeSurveyRow(s: CompetencySurvey): string[] {
  return [
    s.id,
    s.weekKey,
    s.staffId,
    s.staffName,
    s.primaryPositionId,
    JSON.stringify(s.adjacentPositionIds || []),
    JSON.stringify(s.accumulatedHours || {}),
    JSON.stringify(s.focusDomains || []),
    serializeSurveyQuestionsPayload(s.primaryPositionName, s.questions || []),
    s.status,
    s.generatedBy,
    s.createdAt,
    s.updatedAt,
  ];
}

export function parseSurveyRow(row: readonly string[]): CompetencySurvey | null {
  const id = row[0]?.trim();
  if (!id) return null;
  const qPayload = safeJsonParse<
    CompetencyQuestion[] | { primaryPositionName?: string; questions?: CompetencyQuestion[] }
  >(row[8], []);
  const questions = Array.isArray(qPayload) ? qPayload : qPayload.questions || [];
  const primaryPositionName = Array.isArray(qPayload)
    ? row[4] || "Phòng khám ngoại trú"
    : qPayload.primaryPositionName || row[4] || "Phòng khám ngoại trú";

  return {
    id,
    weekKey: row[1] || "",
    staffId: row[2] || "",
    staffName: row[3] || "",
    primaryPositionId: row[4] || "",
    primaryPositionName,
    adjacentPositionIds: safeJsonParse<string[]>(row[5], []),
    accumulatedHours: safeJsonParse<Record<string, number>>(row[6], {}),
    focusDomains: safeJsonParse<CompetencyDomainCode[]>(row[7], []),
    questions,
    status: (row[9] as CompetencySurveyStatus) || "ready",
    generatedBy: row[10] || "fallback",
    createdAt: row[11] || "",
    updatedAt: row[12] || "",
  };
}

export function serializeResponseRow(r: CompetencyResponse): string[] {
  return [
    r.id,
    r.surveyId,
    r.weekKey,
    r.staffId,
    String(r.questionIndex),
    r.domainCode,
    r.positionScope,
    r.selectedOptionId,
    String(r.bennerLevel),
    r.sourceRef,
    r.answeredAt,
  ];
}

export function parseResponseRow(row: readonly string[]): CompetencyResponse | null {
  const id = row[0]?.trim();
  if (!id) return null;
  return {
    id,
    surveyId: row[1] || "",
    weekKey: row[2] || "",
    staffId: row[3] || "",
    questionIndex: Number(row[4] || 0),
    domainCode: (row[5] as CompetencyDomainCode) || "P1",
    positionScope: (row[6] as PositionScope) || "primary",
    selectedOptionId: row[7] || "",
    bennerLevel: Number(row[8] || 3) as BennerLevel,
    sourceRef: row[9] || "",
    answeredAt: row[10] || "",
  };
}

export function serializeSummaryRow(s: CompetencySummary): string[] {
  return [
    s.id,
    s.weekKey,
    s.staffId,
    JSON.stringify(s.radar),
    s.prevRadar ? JSON.stringify(s.prevRadar) : "",
    JSON.stringify(s.weakDomains || []),
    s.aiNarrativeNurse || "",
    s.aiInsightManager || "",
    s.completedAt || "",
  ];
}

export function parseSummaryRow(row: readonly string[]): CompetencySummary | null {
  const id = row[0]?.trim();
  if (!id) return null;
  const defaultRadar: CompetencyRadarScores = {
    C1: 2.5,
    C2: 2.5,
    C3: 2.5,
    P1: 2.5,
    P2: 2.5,
    P3: 2.5,
  };
  return {
    id,
    weekKey: row[1] || "",
    staffId: row[2] || "",
    radar: safeJsonParse<CompetencyRadarScores>(row[3], defaultRadar),
    prevRadar: row[4] ? safeJsonParse<CompetencyRadarScores | null>(row[4], null) : null,
    weakDomains: safeJsonParse<CompetencyDomainCode[]>(row[5], []),
    aiNarrativeNurse: row[6] || "",
    aiInsightManager: row[7] || "",
    completedAt: row[8] || "",
  };
}

function readLocalJsonStore(filePath: string | null): RawCompetencyTables {
  if (!filePath) return { surveys: [], responses: [], summaries: [] };
  try {
    if (!fs.existsSync(filePath)) {
      return { surveys: [], responses: [], summaries: [] };
    }
    const text = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(text) as Partial<RawCompetencyTables>;
    return {
      surveys: Array.isArray(parsed.surveys) ? parsed.surveys : [],
      responses: Array.isArray(parsed.responses) ? parsed.responses : [],
      summaries: Array.isArray(parsed.summaries) ? parsed.summaries : [],
    };
  } catch {
    return { surveys: [], responses: [], summaries: [] };
  }
}

function writeLocalJsonStore(filePath: string | null, store: RawCompetencyTables): void {
  if (!filePath) return;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Môi trường serverless (Vercel) có thể read-only filesystem -> bỏ qua ghi local
  }
}

function dedupeRawTables(raw: RawCompetencyTables): RawCompetencyTables {
  const surveyMap = new Map<string, CompetencySurvey>();
  for (const s of raw.surveys) surveyMap.set(s.id, s);

  const responseMap = new Map<string, CompetencyResponse>();
  for (const r of raw.responses) responseMap.set(`${r.surveyId}|${r.questionIndex}`, r);

  const summaryMap = new Map<string, CompetencySummary>();
  for (const sm of raw.summaries) summaryMap.set(sm.id, sm);

  return {
    surveys: Array.from(surveyMap.values()),
    responses: Array.from(responseMap.values()),
    summaries: Array.from(summaryMap.values()),
  };
}

export interface SheetDocumentStore {
  loadRawTables(): Promise<RawCompetencyTables>;
  saveSurveyRow(survey: CompetencySurvey): Promise<void>;
  saveResponseRow(response: CompetencyResponse): Promise<void>;
  saveSummaryRow(summary: CompetencySummary): Promise<void>;
  saveSurveyMarkerDocument<TPayload>(spec: SurveyMarkerDocumentSpec<TPayload>): Promise<void>;
  readSurveyMarkerPayload<TPayload>(survey: CompetencySurvey): TPayload | null;
  readSurveyMarkerArray<TItem>(survey: CompetencySurvey): TItem[];
}

export interface CreateSheetDocumentStoreOptions {
  /** Adapter truyền vào (GoogleSheetsAdapter hoặc MemorySheetAdapter). Nếu undefined sẽ tự đọc từ env. */
  transport?: SheetTransportAdapter | null;
  /** Đường dẫn file JSON local fallback/mirror. Truyền `null` để tắt hoàn toàn ghi đĩa (dùng trong test). */
  localFilePath?: string | null;
}

const DEFAULT_LOCAL_STORE_FILE = path.join(process.cwd(), "data", "competency-store.json");

export function createSheetDocumentStore(
  options?: CreateSheetDocumentStoreOptions,
): SheetDocumentStore {
  const hasExplicitTransport = options !== undefined && "transport" in options;
  const localFilePath =
    options !== undefined && "localFilePath" in options
      ? (options.localFilePath ?? null)
      : hasExplicitTransport && options?.transport?.kind === "memory"
        ? null
        : DEFAULT_LOCAL_STORE_FILE;

  let cachedEnvTransport: SheetTransportAdapter | null | undefined;
  function resolveTransport(): SheetTransportAdapter | null {
    if (hasExplicitTransport) {
      return options?.transport ?? null;
    }
    if (cachedEnvTransport === undefined) {
      cachedEnvTransport = createGoogleSheetsTransport();
    }
    return cachedEnvTransport;
  }

  return {
    async loadRawTables(): Promise<RawCompetencyTables> {
      const transport = resolveTransport();
      if (!transport) {
        return dedupeRawTables(readLocalJsonStore(localFilePath));
      }

      try {
        await transport.ensureTabs(COMPETENCY_SHEET_TABS);
        const [surveyRows, responseRows, summaryRows] = await transport.batchGetRows([
          `${SHEET_NAMES.competencySurveys}!A2:M`,
          `${SHEET_NAMES.competencyResponses}!A2:K`,
          `${SHEET_NAMES.competencySummaries}!A2:I`,
        ]);

        const surveys = (surveyRows || [])
          .map((r) => parseSurveyRow(r))
          .filter((x): x is CompetencySurvey => Boolean(x));
        const responses = (responseRows || [])
          .map((r) => parseResponseRow(r))
          .filter((x): x is CompetencyResponse => Boolean(x));
        const summaries = (summaryRows || [])
          .map((r) => parseSummaryRow(r))
          .filter((x): x is CompetencySummary => Boolean(x));

        return dedupeRawTables({ surveys, responses, summaries });
      } catch (err) {
        if (transport.kind === "memory") throw err;
        console.warn("⚠️ [SheetDocumentStore] Lỗi đọc Google Sheets, dùng local store:", err);
        return dedupeRawTables(readLocalJsonStore(localFilePath));
      }
    },

    async saveSurveyRow(survey: CompetencySurvey): Promise<void> {
      if (localFilePath) {
        const local = readLocalJsonStore(localFilePath);
        const idx = local.surveys.findIndex((s) => s.id === survey.id);
        if (idx >= 0) local.surveys[idx] = survey;
        else local.surveys.push(survey);
        writeLocalJsonStore(localFilePath, local);
      }

      const transport = resolveTransport();
      if (!transport) return;

      await transport.ensureTabs(COMPETENCY_SHEET_TABS);
      await transport.upsertRowById(
        SHEET_NAMES.competencySurveys,
        SHEET_HEADERS.competencySurveys.length,
        survey.id,
        serializeSurveyRow(survey),
      );
    },

    async saveResponseRow(response: CompetencyResponse): Promise<void> {
      if (localFilePath) {
        const local = readLocalJsonStore(localFilePath);
        const idx = local.responses.findIndex(
          (r) => r.surveyId === response.surveyId && r.questionIndex === response.questionIndex,
        );
        if (idx >= 0) local.responses[idx] = response;
        else local.responses.push(response);
        writeLocalJsonStore(localFilePath, local);
      }

      const transport = resolveTransport();
      if (!transport) return;

      await transport.ensureTabs(COMPETENCY_SHEET_TABS);
      await transport.upsertRowById(
        SHEET_NAMES.competencyResponses,
        SHEET_HEADERS.competencyResponses.length,
        response.id,
        serializeResponseRow(response),
      );
    },

    async saveSummaryRow(summary: CompetencySummary): Promise<void> {
      if (localFilePath) {
        const local = readLocalJsonStore(localFilePath);
        const idx = local.summaries.findIndex((s) => s.id === summary.id);
        if (idx >= 0) local.summaries[idx] = summary;
        else local.summaries.push(summary);
        writeLocalJsonStore(localFilePath, local);
      }

      const transport = resolveTransport();
      if (!transport) return;

      await transport.ensureTabs(COMPETENCY_SHEET_TABS);
      await transport.upsertRowById(
        SHEET_NAMES.competencySummaries,
        SHEET_HEADERS.competencySummaries.length,
        summary.id,
        serializeSummaryRow(summary),
      );
    },

    async saveSurveyMarkerDocument<TPayload>(
      spec: SurveyMarkerDocumentSpec<TPayload>,
    ): Promise<void> {
      const nowIso = new Date().toISOString();
      const packedQuestions = Array.isArray(spec.payload)
        ? (spec.payload as unknown as CompetencyQuestion[])
        : ([spec.payload] as unknown as CompetencyQuestion[]);

      const marker: CompetencySurvey = {
        id: spec.id,
        weekKey: spec.weekKey,
        staffId: spec.staffId,
        staffName: spec.staffName,
        primaryPositionId: spec.primaryPositionId,
        primaryPositionName: spec.primaryPositionName,
        adjacentPositionIds: spec.adjacentPositionIds || [],
        accumulatedHours: {},
        focusDomains: [],
        questions: packedQuestions,
        status: "ready",
        generatedBy: spec.generatedBy,
        createdAt: spec.createdAt || nowIso,
        updatedAt: spec.updatedAt || nowIso,
      };
      await this.saveSurveyRow(marker);
    },

    readSurveyMarkerPayload<TPayload>(survey: CompetencySurvey): TPayload | null {
      const raw = survey.questions as unknown;
      if (!Array.isArray(raw) || raw.length === 0) return null;
      const first = raw[0];
      if (first === undefined || first === null) return null;
      return first as TPayload;
    },

    readSurveyMarkerArray<TItem>(survey: CompetencySurvey): TItem[] {
      const raw = survey.questions as unknown;
      return Array.isArray(raw) ? (raw as TItem[]) : [];
    },
  };
}

let defaultStoreOverride: SheetDocumentStore | null = null;
let defaultProdStore: SheetDocumentStore | null = null;

export function getDefaultSheetDocumentStore(): SheetDocumentStore {
  if (defaultStoreOverride) return defaultStoreOverride;
  if (!defaultProdStore) {
    defaultProdStore = createSheetDocumentStore();
  }
  return defaultProdStore;
}

/**
 * Thay thế default store (chủ yếu cho kiểm thử với MemorySheetTransport).
 * Truyền `null` để khôi phục mặc định production.
 */
export function setDefaultSheetDocumentStore(store: SheetDocumentStore | null): void {
  defaultStoreOverride = store;
}
