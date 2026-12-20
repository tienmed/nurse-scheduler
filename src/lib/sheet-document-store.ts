/**
 * [QWEN3] SheetDocumentStore — Deep module đóng kín cơ chế lưu trữ 3 tab khảo sát & Marker-Row.
 *
 * Bảo toàn 100% tên tab và thứ tự cột SHEET_HEADERS trên Google Sheets,
 * đồng thời ẩn hoàn toàn quy ước `staffId: "__..."` và cách đóng gói JSON vào cột `questions`
 * khỏi mọi domain caller (`competency-store`, `vtyt-store`, `push-subscription-store`).
 */

import fs from "fs";
import path from "path";
import { gunzipSync, gzipSync } from "zlib";
import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/constants";
import {
  createGoogleSheetsTransport,
  type SheetTabSpec,
  type SheetTransportAdapter,
} from "@/lib/sheet-transport";
import { INDEPENDENT_6_EXPERT_PANEL } from "@/lib/independent-expert-panel";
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
  QuestionCviAudit,
} from "@/lib/types";

export const COMPETENCY_SHEET_TABS: readonly SheetTabSpec[] = [
  { title: SHEET_NAMES.competencySurveys, headers: SHEET_HEADERS.competencySurveys },
  { title: SHEET_NAMES.competencyResponses, headers: SHEET_HEADERS.competencyResponses },
  { title: SHEET_NAMES.competencySummaries, headers: SHEET_HEADERS.competencySummaries },
];

export const EXPERT_PANEL_AUDIT_LOG_PREFIX = "expert-panel-log-";
export const EXPERT_PANEL_AUDIT_LOG_STAFF_ID = "__expert_panel_audit_log__";
export const CVI_AUDIT_MARKER_PREFIX = "cvi-audit-";
export const CVI_AUDIT_MARKER_STAFF_ID = "__cvi_audit_archive__";

const EXPERT_NAME_BY_ID: Record<string, string> = Object.fromEntries(
  INDEPENDENT_6_EXPERT_PANEL.map((e) => [e.expertId, e.expertName]),
);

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
  "eval-panel-",
  "skip-meta-",
  "bank-excluded-scenarios",
  "project-journal-",
  "relax-garden-",
  "osce-registry-",
  CVI_AUDIT_MARKER_PREFIX,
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
const MAX_CVI_AUDIT_CHUNK_CHARS = 42000;

interface CviAuditArchiveEntry {
  questionId: string;
  questionIndex: number;
  redTeamFlag?: string;
  cviAudit: QuestionCviAudit;
}

interface CviAuditArchiveChunkPayload {
  surveyId: string;
  chunkIndex: number;
  totalChunks: number;
  entries: CviAuditArchiveEntry[];
}

function restoreExpertNamesOnAudit(audit: QuestionCviAudit | undefined): QuestionCviAudit | undefined {
  if (!audit) return audit;
  if (!Array.isArray(audit.expertScores) || audit.expertScores.length === 0) return audit;
  let changed = false;
  const restored = audit.expertScores.map((es) => {
    if (es.expertName && es.expertName.trim().length > 0) return es;
    const fallbackName = EXPERT_NAME_BY_ID[es.expertId];
    if (!fallbackName) return es;
    changed = true;
    return { ...es, expertName: fallbackName };
  });
  return changed ? { ...audit, expertScores: restored } : audit;
}

function restoreExpertNamesOnSurvey(survey: CompetencySurvey): CompetencySurvey {
  if (!isRealCompetencySurveyRow(survey) || !Array.isArray(survey.questions)) {
    return survey;
  }
  let changed = false;
  const nextQuestions = survey.questions.map((q) => {
    const nextAudit = restoreExpertNamesOnAudit(q.cviAudit);
    if (nextAudit !== q.cviAudit) {
      changed = true;
      return { ...q, cviAudit: nextAudit };
    }
    return q;
  });
  return changed ? { ...survey, questions: nextQuestions } : survey;
}

function buildCviAuditArchiveChunks(
  survey: CompetencySurvey,
): CviAuditArchiveChunkPayload[] {
  const entries: CviAuditArchiveEntry[] = [];
  for (const q of survey.questions || []) {
    if (!q.cviAudit) continue;
    entries.push({
      questionId: q.id,
      questionIndex: q.index,
      redTeamFlag: q.redTeamFlag,
      cviAudit: restoreExpertNamesOnAudit(q.cviAudit) || q.cviAudit,
    });
  }
  if (entries.length === 0) return [];

  const groups: CviAuditArchiveEntry[][] = [];
  let currentGroup: CviAuditArchiveEntry[] = [];
  // Ước lượng overhead bọc ngoài của marker payload
  const baseOverhead = 220;

  for (const entry of entries) {
    const candidate = [...currentGroup, entry];
    const candidateLen = JSON.stringify(candidate).length + baseOverhead;
    if (currentGroup.length > 0 && candidateLen > MAX_CVI_AUDIT_CHUNK_CHARS) {
      groups.push(currentGroup);
      currentGroup = [entry];
    } else {
      currentGroup = candidate;
    }
  }
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  const totalChunks = groups.length;
  return groups.map((groupEntries, idx) => ({
    surveyId: survey.id,
    chunkIndex: idx + 1,
    totalChunks,
    entries: groupEntries,
  }));
}

function hydrateSurveysWithCviAuditArchives(
  surveys: CompetencySurvey[],
): CompetencySurvey[] {
  const chunksBySurveyId = new Map<string, CviAuditArchiveChunkPayload[]>();

  for (const row of surveys) {
    if (!row.id?.startsWith(CVI_AUDIT_MARKER_PREFIX)) continue;
    const raw = row.questions as unknown;
    const payload = (
      Array.isArray(raw) && raw.length > 0 ? raw[0] : null
    ) as CviAuditArchiveChunkPayload | null;
    if (!payload || typeof payload !== "object" || !payload.surveyId || !Array.isArray(payload.entries)) {
      continue;
    }
    const list = chunksBySurveyId.get(payload.surveyId) || [];
    list.push(payload);
    chunksBySurveyId.set(payload.surveyId, list);
  }

  return surveys.map((survey) => {
    if (!isRealCompetencySurveyRow(survey)) return survey;
    const chunks = chunksBySurveyId.get(survey.id);
    if (!chunks || chunks.length === 0) {
      return restoreExpertNamesOnSurvey(survey);
    }

    const sortedChunks = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const p1 = sortedChunks.find((c) => c.chunkIndex === 1) || sortedChunks[0];
    const expectedTotal = p1?.totalChunks || sortedChunks.length;
    const activeChunks = sortedChunks.filter(
      (c) => c.chunkIndex >= 1 && c.chunkIndex <= expectedTotal,
    );

    const byQuestionId = new Map<string, CviAuditArchiveEntry>();
    const byQuestionIndex = new Map<number, CviAuditArchiveEntry>();
    for (const chunk of activeChunks) {
      for (const entry of chunk.entries) {
        if (entry.questionId) byQuestionId.set(entry.questionId, entry);
        if (typeof entry.questionIndex === "number") {
          byQuestionIndex.set(entry.questionIndex, entry);
        }
      }
    }

    const hydratedQuestions = (survey.questions || []).map((q) => {
      const archived = byQuestionId.get(q.id) || byQuestionIndex.get(q.index);
      if (!archived) {
        const restored = restoreExpertNamesOnAudit(q.cviAudit);
        return restored !== q.cviAudit ? { ...q, cviAudit: restored } : q;
      }
      return {
        ...q,
        redTeamFlag: archived.redTeamFlag ?? q.redTeamFlag,
        cviAudit: restoreExpertNamesOnAudit(archived.cviAudit) || archived.cviAudit,
      };
    });

    return {
      ...survey,
      questions: hydratedQuestions,
    };
  });
}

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
  const compact3 = JSON.stringify({ primaryPositionName, questions: ultraCompact });
  if (compact3.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return compact3;
  }

  // Bước 4: bộ đề 25 câu cực dài (>48k ký tự kể cả sau bước 3)
  // -> lược bỏ các trường lặp lại/phụ trợ có thể khôi phục khi đọc (positionName trùng primary, sourceRef dài, auditedAt, redTeamFlag)
  // nhưng giữ nguyên 100% scenario, prompt, 5 phương án và toàn bộ chỉ số I-CVI.
  const maxCompact = ultraCompact.map((q) => ({
    ...q,
    positionName: q.positionName === primaryPositionName ? "" : q.positionName,
    sourceRef: q.sourceRef ? q.sourceRef.slice(0, 28) : "",
    redTeamFlag: undefined,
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
          manualReviewRequired: q.cviAudit.manualReviewRequired || undefined,
          manualDecision: q.cviAudit.manualDecision,
          expertScores: [],
          auditedAt: "",
        }
      : undefined,
  }));
  const compact4 = JSON.stringify({ primaryPositionName, questions: maxCompact });
  if (compact4.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return compact4;
  }

  // Bước 5: nén gzip+base64 khi 25 câu vẫn vượt ngưỡng 48k ký tự (giữ nguyên 100% nội dung câu hỏi & chỉ số CVI)
  const gzFromCompact2 = JSON.stringify({
    __gz_survey_v1: gzipSync(Buffer.from(compact2, "utf8")).toString("base64"),
  });
  if (gzFromCompact2.length <= MAX_SURVEY_QUESTIONS_CELL_CHARS) {
    return gzFromCompact2;
  }
  return JSON.stringify({
    __gz_survey_v1: gzipSync(Buffer.from(compact4, "utf8")).toString("base64"),
  });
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
  let qPayload = safeJsonParse<
    | CompetencyQuestion[]
    | { primaryPositionName?: string; questions?: CompetencyQuestion[]; __gz_survey_v1?: string }
  >(row[8], []);
  if (
    !Array.isArray(qPayload) &&
    qPayload &&
    typeof qPayload.__gz_survey_v1 === "string"
  ) {
    try {
      const inflated = gunzipSync(Buffer.from(qPayload.__gz_survey_v1, "base64")).toString("utf8");
      qPayload = safeJsonParse<{ primaryPositionName?: string; questions?: CompetencyQuestion[] }>(
        inflated,
        { questions: [] },
      );
    } catch {
      qPayload = { questions: [] };
    }
  }
  const rawQuestions = Array.isArray(qPayload) ? qPayload : qPayload.questions || [];
  const primaryPositionName = Array.isArray(qPayload)
    ? row[4] || "Phòng khám ngoại trú"
    : qPayload.primaryPositionName || row[4] || "Phòng khám ngoại trú";
  const questions = rawQuestions.map((q) =>
    q.positionName ? q : { ...q, positionName: primaryPositionName },
  );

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
        const localDeduped = dedupeRawTables(readLocalJsonStore(localFilePath));
        return {
          ...localDeduped,
          surveys: hydrateSurveysWithCviAuditArchives(localDeduped.surveys),
        };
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

        const deduped = dedupeRawTables({ surveys, responses, summaries });
        return {
          ...deduped,
          surveys: hydrateSurveysWithCviAuditArchives(deduped.surveys),
        };
      } catch (err) {
        if (transport.kind === "memory") throw err;
        console.warn("⚠️ [SheetDocumentStore] Lỗi đọc Google Sheets, dùng local store:", err);
        const fallbackDeduped = dedupeRawTables(readLocalJsonStore(localFilePath));
        return {
          ...fallbackDeduped,
          surveys: hydrateSurveysWithCviAuditArchives(fallbackDeduped.surveys),
        };
      }
    },

    async saveSurveyRow(survey: CompetencySurvey): Promise<void> {
      const normalizedSurvey = restoreExpertNamesOnSurvey(survey);
      if (localFilePath) {
        const local = readLocalJsonStore(localFilePath);
        const idx = local.surveys.findIndex((s) => s.id === normalizedSurvey.id);
        if (idx >= 0) local.surveys[idx] = normalizedSurvey;
        else local.surveys.push(normalizedSurvey);
        writeLocalJsonStore(localFilePath, local);
      }

      const transport = resolveTransport();
      if (!transport) return;

      await transport.ensureTabs(COMPETENCY_SHEET_TABS);
      const serializedMainRow = serializeSurveyRow(normalizedSurvey);
      await transport.upsertRowById(
        SHEET_NAMES.competencySurveys,
        SHEET_HEADERS.competencySurveys.length,
        normalizedSurvey.id,
        serializedMainRow,
      );

      // Nếu khảo sát thật có cviAudit và payload đầy đủ vượt ngưỡng ô 48.000 ký tự của Google Sheets,
      // tách toàn bộ hồ sơ thẩm định 6 chuyên gia nguyên văn (không cắt chữ) sang Marker-Row chia chunk.
      if (isRealCompetencySurveyRow(normalizedSurvey)) {
        const fullLen = JSON.stringify({
          primaryPositionName: normalizedSurvey.primaryPositionName,
          questions: normalizedSurvey.questions || [],
        }).length;
        const hasAnyAudit = (normalizedSurvey.questions || []).some((q) => Boolean(q.cviAudit));
        if (hasAnyAudit && fullLen > MAX_SURVEY_QUESTIONS_CELL_CHARS) {
          const chunks = buildCviAuditArchiveChunks(normalizedSurvey);
          const nowIso = normalizedSurvey.updatedAt || new Date().toISOString();
          for (const chunk of chunks) {
            const chunkId = `${CVI_AUDIT_MARKER_PREFIX}${normalizedSurvey.id}-p${chunk.chunkIndex}`;
            const markerSurvey: CompetencySurvey = {
              id: chunkId,
              weekKey: normalizedSurvey.weekKey,
              staffId: CVI_AUDIT_MARKER_STAFF_ID,
              staffName: `Lưu trữ Minh chứng CVI (${normalizedSurvey.staffName})`,
              primaryPositionId: normalizedSurvey.primaryPositionId,
              primaryPositionName: normalizedSurvey.primaryPositionName,
              adjacentPositionIds: [],
              accumulatedHours: {},
              focusDomains: [],
              questions: [chunk] as unknown as CompetencyQuestion[],
              status: "ready",
              generatedBy: `cvi-audit-archive:${chunk.chunkIndex}/${chunk.totalChunks}`,
              createdAt: normalizedSurvey.createdAt || nowIso,
              updatedAt: nowIso,
            };
            await transport.upsertRowById(
              SHEET_NAMES.competencySurveys,
              SHEET_HEADERS.competencySurveys.length,
              chunkId,
              serializeSurveyRow(markerSurvey),
            );
          }
        }
      }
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
      const rawPacked = Array.isArray(spec.payload)
        ? (spec.payload as unknown as CompetencyQuestion[])
        : ([spec.payload] as unknown as CompetencyQuestion[]);

      // Bảo vệ giới hạn 50.000 ký tự/ô Google Sheets (ngưỡng guard 49.000): tự động nén gzip+base64 khi > 42.000 ký tự
      let packedQuestions = rawPacked;
      const serializedRaw = JSON.stringify(rawPacked);
      if (serializedRaw.length > 42000) {
        const gzBase64 = gzipSync(Buffer.from(serializedRaw, "utf8")).toString("base64");
        packedQuestions = [
          { __gz_marker_v1: gzBase64 } as unknown as CompetencyQuestion,
        ];
      }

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
      const raw = unpackMarkerArray(survey.questions as unknown);
      if (raw.length === 0) return null;
      const first = raw[0];
      if (first === undefined || first === null) return null;
      return first as TPayload;
    },

    readSurveyMarkerArray<TItem>(survey: CompetencySurvey): TItem[] {
      return unpackMarkerArray(survey.questions as unknown) as TItem[];
    },
  };
}

function unpackMarkerArray(raw: unknown): unknown[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const first = raw[0];
  if (
    raw.length === 1 &&
    first &&
    typeof first === "object" &&
    "__gz_marker_v1" in first &&
    typeof (first as { __gz_marker_v1?: unknown }).__gz_marker_v1 === "string"
  ) {
    try {
      const inflated = gunzipSync(
        Buffer.from((first as { __gz_marker_v1: string }).__gz_marker_v1, "base64"),
      ).toString("utf8");
      const parsed = JSON.parse(inflated) as unknown;
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [];
    }
  }
  return raw;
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
