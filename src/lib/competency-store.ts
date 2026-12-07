import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/constants";
import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
  CompetencySurveyStatus,
  ExpertPanelActivityLogEntry,
  ExpertPanelStage,
  PositionScope,
  WeeklyOwnerEvaluationReport,
  WeeklyTeamEvaluationReport,
  WebPushSubscriptionRecord,
} from "@/lib/types";

import {
  buildOrientationConfigFromInput,
  normalizeOrientationEntry,
  type CrossTrainingTargetItem,
  type ExpertOrientationConsultation,
  type StaffOrientationConfig,
} from "@/lib/competency-orientation";

export type {
  CrossTrainingTargetItem,
  ExpertOrientationConsultation,
  StaffOrientationConfig,
};

const DATA_DIR = path.join(process.cwd(), "data");
const LOCAL_STORE_FILE = path.join(DATA_DIR, "competency-store.json");

interface LocalCompetencyStore {
  surveys: CompetencySurvey[];
  responses: CompetencyResponse[];
  summaries: CompetencySummary[];
}

function getPrivateKey(): string {
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "";
  return rawKey.replace(/\\n/g, "\n");
}

function getSheetsClient() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = getPrivateKey();
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;

  if (!clientEmail || !privateKey || !spreadsheetId) {
    return null;
  }

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return {
    sheets: google.sheets({ version: "v4", auth }),
    spreadsheetId,
  };
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readLocalStore(): LocalCompetencyStore {
  try {
    if (!fs.existsSync(LOCAL_STORE_FILE)) {
      return { surveys: [], responses: [], summaries: [] };
    }
    const text = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
    const parsed = JSON.parse(text) as Partial<LocalCompetencyStore>;
    return {
      surveys: Array.isArray(parsed.surveys) ? parsed.surveys : [],
      responses: Array.isArray(parsed.responses) ? parsed.responses : [],
      summaries: Array.isArray(parsed.summaries) ? parsed.summaries : [],
    };
  } catch {
    return { surveys: [], responses: [], summaries: [] };
  }
}

function writeLocalStore(store: LocalCompetencyStore) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Môi trường serverless (Vercel) có thể read-only filesystem -> bỏ qua ghi local
  }
}

let ensuredTabsPromise: Promise<void> | null = null;

async function ensureCompetencyTabsExist(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
) {
  if (ensuredTabsPromise) return ensuredTabsPromise;

  ensuredTabsPromise = (async () => {
    try {
      const meta = await sheets.spreadsheets.get({ spreadsheetId });
      const existingTitles = new Set(
        (meta.data.sheets || []).map((s) => s.properties?.title).filter(Boolean),
      );

      const tabsToEnsure: Array<{ title: string; headers: readonly string[] }> = [
        { title: SHEET_NAMES.competencySurveys, headers: SHEET_HEADERS.competencySurveys },
        { title: SHEET_NAMES.competencyResponses, headers: SHEET_HEADERS.competencyResponses },
        { title: SHEET_NAMES.competencySummaries, headers: SHEET_HEADERS.competencySummaries },
      ];

      const missing = tabsToEnsure.filter((t) => !existingTitles.has(t.title));
      if (missing.length > 0) {
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missing.map((t) => ({
              addSheet: {
                properties: {
                  title: t.title,
                  gridProperties: { rowCount: 2000, columnCount: t.headers.length + 2 },
                },
              },
            })),
          },
        });

        for (const t of missing) {
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${t.title}!A1`,
            valueInputOption: "USER_ENTERED",
            requestBody: {
              values: [[...t.headers]],
            },
          });
        }
      }
    } catch (err) {
      ensuredTabsPromise = null;
      console.warn("⚠️ [CompetencyStore] Không thể khởi tạo tab Google Sheets:", err);
    }
  })();

  return ensuredTabsPromise;
}

function serializeSurveyRow(s: CompetencySurvey): string[] {
  return [
    s.id,
    s.weekKey,
    s.staffId,
    s.staffName,
    s.primaryPositionId,
    JSON.stringify(s.adjacentPositionIds || []),
    JSON.stringify(s.accumulatedHours || {}),
    JSON.stringify(s.focusDomains || []),
    JSON.stringify({
      primaryPositionName: s.primaryPositionName,
      questions: s.questions || [],
    }),
    s.status,
    s.generatedBy,
    s.createdAt,
    s.updatedAt,
  ];
}

function parseSurveyRow(row: string[]): CompetencySurvey | null {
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

function serializeResponseRow(r: CompetencyResponse): string[] {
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

function parseResponseRow(row: string[]): CompetencyResponse | null {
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
    bennerLevel: (Number(row[8] || 3) as BennerLevel),
    sourceRef: row[9] || "",
    answeredAt: row[10] || "",
  };
}

function serializeSummaryRow(s: CompetencySummary): string[] {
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

function parseSummaryRow(row: string[]): CompetencySummary | null {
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

/**
 * [QWEN3] Đọc toàn bộ dữ liệu khảo sát năng lực (ưu tiên Google Sheets, tự động fallback local JSON).
 */
export async function loadCompetencyStore(): Promise<LocalCompetencyStore> {
  const client = getSheetsClient();
  if (!client) {
    return readLocalStore();
  }

  try {
    await ensureCompetencyTabsExist(client.sheets, client.spreadsheetId);
    const res = await client.sheets.spreadsheets.values.batchGet({
      spreadsheetId: client.spreadsheetId,
      ranges: [
        `${SHEET_NAMES.competencySurveys}!A2:M`,
        `${SHEET_NAMES.competencyResponses}!A2:K`,
        `${SHEET_NAMES.competencySummaries}!A2:I`,
      ],
    });

    const ranges = res.data.valueRanges || [];
    const surveys = (ranges[0]?.values || [])
      .map((r) => parseSurveyRow(r as string[]))
      .filter((x): x is CompetencySurvey => Boolean(x));
    const responses = (ranges[1]?.values || [])
      .map((r) => parseResponseRow(r as string[]))
      .filter((x): x is CompetencyResponse => Boolean(x));
    const summaries = (ranges[2]?.values || [])
      .map((r) => parseSummaryRow(r as string[]))
      .filter((x): x is CompetencySummary => Boolean(x));

    // Khử trùng lặp giữ bản ghi mới nhất theo id
    const surveyMap = new Map<string, CompetencySurvey>();
    for (const s of surveys) surveyMap.set(s.id, s);

    const responseMap = new Map<string, CompetencyResponse>();
    for (const r of responses) responseMap.set(`${r.surveyId}|${r.questionIndex}`, r);

    const summaryMap = new Map<string, CompetencySummary>();
    for (const sm of summaries) summaryMap.set(sm.id, sm);

    return {
      surveys: Array.from(surveyMap.values()),
      responses: Array.from(responseMap.values()),
      summaries: Array.from(summaryMap.values()),
    };
  } catch (err) {
    console.warn("⚠️ [CompetencyStore] Lỗi đọc Google Sheets, dùng local store:", err);
    return readLocalStore();
  }
}

async function upsertRowInSheet(
  tabName: string,
  headersLength: number,
  id: string,
  rowValues: string[],
) {
  const client = getSheetsClient();
  if (!client) return false;

  try {
    await ensureCompetencyTabsExist(client.sheets, client.spreadsheetId);
    const colRes = await client.sheets.spreadsheets.values.get({
      spreadsheetId: client.spreadsheetId,
      range: `${tabName}!A2:A`,
    });
    const ids = (colRes.data.values || []).map((r) => String(r[0] || ""));
    const existingIdx = ids.findIndex((existingId) => existingId === id);

    if (existingIdx >= 0) {
      const rowNumber = existingIdx + 2;
      const lastCol = String.fromCharCode(64 + headersLength);
      await client.sheets.spreadsheets.values.update({
        spreadsheetId: client.spreadsheetId,
        range: `${tabName}!A${rowNumber}:${lastCol}${rowNumber}`,
        valueInputOption: "RAW",
        requestBody: { values: [rowValues] },
      });
    } else {
      await client.sheets.spreadsheets.values.append({
        spreadsheetId: client.spreadsheetId,
        range: `${tabName}!A:A`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [rowValues] },
      });
    }
    return true;
  } catch (err) {
    console.warn(`⚠️ [CompetencyStore] Lỗi upsert ${tabName}:`, err);
    return false;
  }
}

export async function saveCompetencySurvey(survey: CompetencySurvey): Promise<void> {
  const local = readLocalStore();
  const idx = local.surveys.findIndex((s) => s.id === survey.id);
  if (idx >= 0) local.surveys[idx] = survey;
  else local.surveys.push(survey);
  writeLocalStore(local);

  await upsertRowInSheet(
    SHEET_NAMES.competencySurveys,
    SHEET_HEADERS.competencySurveys.length,
    survey.id,
    serializeSurveyRow(survey),
  );
}

export async function saveCompetencyResponse(response: CompetencyResponse): Promise<void> {
  const local = readLocalStore();
  const idx = local.responses.findIndex(
    (r) => r.surveyId === response.surveyId && r.questionIndex === response.questionIndex,
  );
  if (idx >= 0) local.responses[idx] = response;
  else local.responses.push(response);
  writeLocalStore(local);

  await upsertRowInSheet(
    SHEET_NAMES.competencyResponses,
    SHEET_HEADERS.competencyResponses.length,
    response.id,
    serializeResponseRow(response),
  );
}

export async function saveCompetencySummary(summary: CompetencySummary): Promise<void> {
  const local = readLocalStore();
  const idx = local.summaries.findIndex((s) => s.id === summary.id);
  if (idx >= 0) local.summaries[idx] = summary;
  else local.summaries.push(summary);
  writeLocalStore(local);

  await upsertRowInSheet(
    SHEET_NAMES.competencySummaries,
    SHEET_HEADERS.competencySummaries.length,
    summary.id,
    serializeSummaryRow(summary),
  );
}

/**
 * [QWEN3] Lưu & đọc danh sách 2-3 sự vụ nổi bật trong tuần do Quản lý (KHNV / BS. Tiến) nhập nhanh
 * để AI nội viện tự động chuyển hóa thành tình huống ẩn danh vào tối Thứ 6.
 */
export async function getWeeklyHotspots(weekKey: string): Promise<string[]> {
  const store = await loadCompetencyStore();
  const rec = store.surveys.find((s) => s.id === `hotspots-${weekKey}`);
  if (!rec) return [];
  return Array.isArray(rec.adjacentPositionIds) ? rec.adjacentPositionIds.filter(Boolean) : [];
}

export async function saveWeeklyHotspots(weekKey: string, hotspots: string[]): Promise<void> {
  const cleaned = hotspots.map((h) => h.trim()).filter((h) => h.length > 0).slice(0, 15);
  const nowIso = new Date().toISOString();
  const marker: CompetencySurvey = {
    id: `hotspots-${weekKey}`,
    weekKey,
    staffId: "__hotspots__",
    staffName: "Sự vụ nổi bật tuần",
    primaryPositionId: "hotspots",
    primaryPositionName: "Sự vụ nổi bật tuần",
    adjacentPositionIds: cleaned,
    accumulatedHours: {},
    focusDomains: [],
    questions: [],
    status: "ready",
    generatedBy: "manager-hotspot",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveCompetencySurvey(marker);
}

/**
 * [QWEN3] Cấu hình 2 mảng định hướng độc lập (Đánh giá đa vị trí — Tính thích ứng & Chuyên sâu — Khả năng bền vững tương lai)
 * cùng mảng CSKH / BHYT do Quản lý / Chủ dự án chỉ định cho từng điều dưỡng.
 * Tương thích ngược hoàn toàn với dữ liệu cũ { positionId, positionName, targets, mode }.
 */

export async function getCrossTrainingTargets(): Promise<Record<string, StaffOrientationConfig>> {
  const store = await loadCompetencyStore();
  const rec = store.surveys.find((s) => s.id === "crosstrain-targets");
  if (!rec) return {};
  try {
    const raw = (rec.questions as unknown as Array<{ map?: Record<string, unknown> }>)[0]?.map;
    if (!raw || typeof raw !== "object") return {};
    const normalized: Record<string, StaffOrientationConfig> = {};
    for (const [staffId, val] of Object.entries(raw)) {
      const entry = normalizeOrientationEntry(val);
      if (entry) normalized[staffId] = entry;
    }
    return normalized;
  } catch {
    return {};
  }
}

export async function saveStaffOrientation(
  staffId: string,
  input: {
    adaptabilityTargets?: CrossTrainingTargetItem[];
    sustainabilityTargets?: CrossTrainingTargetItem[];
    targets?: CrossTrainingTargetItem[];
    mode?: "explore" | "specialize";
    cskhFocus?: boolean;
    bhytFocus?: boolean;
    positionId?: string;
    positionName?: string;
  },
): Promise<Record<string, StaffOrientationConfig>> {
  const current = await getCrossTrainingTargets();
  const built = buildOrientationConfigFromInput(input, current[staffId] || null);
  if (!built) {
    delete current[staffId];
  } else {
    current[staffId] = built;
  }

  const nowIso = new Date().toISOString();
  const marker: CompetencySurvey = {
    id: "crosstrain-targets",
    weekKey: "global",
    staffId: "__crosstrain__",
    staffName: "Mục tiêu đào tạo chéo & định hướng",
    primaryPositionId: "crosstrain",
    primaryPositionName: "Mục tiêu đào tạo chéo & định hướng",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [{ map: current } as unknown as CompetencyQuestion],
    status: "ready",
    generatedBy: "manager-crosstrain",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveCompetencySurvey(marker);
  return current;
}

export async function saveCrossTrainingTarget(
  staffId: string,
  positionId: string,
  positionName: string,
): Promise<Record<string, StaffOrientationConfig>> {
  return saveStaffOrientation(staffId, { positionId, positionName });
}

/**
 * [QWEN3] Lưu trữ & truy xuất bản Tham vấn Chuyên gia cho Chủ dự án về tố chất & định hướng dài hạn của từng nhân sự.
 */
export async function getExpertOrientationConsultations(): Promise<
  Record<string, ExpertOrientationConsultation>
> {
  const store = await loadCompetencyStore();
  const rec = store.surveys.find((s) => s.id === "expert-consultations");
  if (!rec) return {};
  try {
    const raw = (
      rec.questions as unknown as Array<{ map?: Record<string, ExpertOrientationConsultation> }>
    )[0]?.map;
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

export async function saveExpertOrientationConsultation(
  staffId: string,
  consultation: ExpertOrientationConsultation,
): Promise<Record<string, ExpertOrientationConsultation>> {
  const current = await getExpertOrientationConsultations();
  current[staffId] = consultation;
  const nowIso = new Date().toISOString();
  const marker: CompetencySurvey = {
    id: "expert-consultations",
    weekKey: "global",
    staffId: "__expert_consult__",
    staffName: "Tham vấn chuyên gia định hướng nhân sự",
    primaryPositionId: "expert_consult",
    primaryPositionName: "Tham vấn chuyên gia định hướng nhân sự",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [{ map: current } as unknown as CompetencyQuestion],
    status: "ready",
    generatedBy: "expert-panel-consultation",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveCompetencySurvey(marker);
  return current;
}

/**
 * [QWEN3] Góp ý ẩn danh hoàn toàn từ điều dưỡng ở cuối bài khảo sát (KHÔNG lưu staffId / staffName).
 */
export async function getAnonymousFeedbacks(weekKey: string): Promise<Array<{ text: string; createdAt: string }>> {
  const store = await loadCompetencyStore();
  const rec = store.surveys.find((s) => s.id === `anon-fb-${weekKey}`);
  if (!rec) return [];
  try {
    const list = rec.questions as unknown as Array<{ text?: string; createdAt?: string }>;
    return Array.isArray(list)
      ? list.filter((x) => typeof x?.text === "string" && x.text.trim().length > 0).map((x) => ({
          text: x.text!.trim(),
          createdAt: x.createdAt || rec.updatedAt,
        }))
      : [];
  } catch {
    return [];
  }
}

export interface ProjectOwnerDirection {
  endGoal: string;
  phaseFocus: string;
  updatedAt?: string;
}

const DEFAULT_PROJECT_DIRECTION: ProjectOwnerDirection = {
  endGoal:
    "Xây dựng đội ngũ điều dưỡng ngoại trú vững chuyên môn, thành thạo đào tạo chéo đa vị trí, hình thành mảng Chăm sóc khách hàng (CSKH) chuyên nghiệp do điều dưỡng thực hiện, đạt chuẩn chất lượng SYT TP.HCM v2.0 và sẵn sàng mở rộng mô hình Bệnh viện.",
  phaseFocus:
    "Phát triển mảng CSKH trước & trong khám (đón tiếp chủ động, nhận diện khách ưu tiên/lo âu, điều phối giảm chờ đợi, cập nhật minh bạch), đánh giá hiệu quả định hướng đa vị trí trước khi chuyên sâu, tuân thủ an toàn người bệnh & KSNK (TT 16/2018, TT 20/2021) và nâng chuẩn hồ sơ BHYT/BHXH/KSK (TT 25/2026).",
};

/**
 * [QWEN3] Định hướng phát triển & mục tiêu cuối dự án do Chủ dự án cấu hình.
 * Lưu dưới dạng marker trên tab competency_surveys (không thay đổi cấu trúc cột Google Sheets).
 */
export async function getProjectDirection(): Promise<ProjectOwnerDirection> {
  const store = await loadCompetencyStore();
  const rec = store.surveys.find((s) => s.id === "project-direction");
  if (!rec) return { ...DEFAULT_PROJECT_DIRECTION };
  try {
    const raw = (rec.questions as unknown as Array<Partial<ProjectOwnerDirection>>)[0];
    return {
      endGoal: raw?.endGoal?.trim() || DEFAULT_PROJECT_DIRECTION.endGoal,
      phaseFocus: raw?.phaseFocus?.trim() || DEFAULT_PROJECT_DIRECTION.phaseFocus,
      updatedAt: rec.updatedAt || rec.createdAt,
    };
  } catch {
    return { ...DEFAULT_PROJECT_DIRECTION };
  }
}

export async function saveProjectDirection(input: {
  endGoal: string;
  phaseFocus: string;
}): Promise<ProjectOwnerDirection> {
  const cleaned: ProjectOwnerDirection = {
    endGoal: input.endGoal.trim().slice(0, 800) || DEFAULT_PROJECT_DIRECTION.endGoal,
    phaseFocus: input.phaseFocus.trim().slice(0, 800) || DEFAULT_PROJECT_DIRECTION.phaseFocus,
    updatedAt: new Date().toISOString(),
  };
  const marker: CompetencySurvey = {
    id: "project-direction",
    weekKey: "global",
    staffId: "__direction__",
    staffName: "Định hướng phát triển Chủ dự án",
    primaryPositionId: "direction",
    primaryPositionName: "Định hướng phát triển Chủ dự án",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [cleaned as unknown as CompetencyQuestion],
    status: "ready",
    generatedBy: "project-owner-direction",
    createdAt: cleaned.updatedAt!,
    updatedAt: cleaned.updatedAt!,
  };
  await saveCompetencySurvey(marker);
  return cleaned;
}

/**
 * [QWEN3] Trích xuất toàn bộ tình huống (scenario) mà một nhân sự đã gặp ở các tuần trước
 * để đảm bảo chống trùng lặp xuyên suốt lộ trình phát triển nhiều tuần trên cùng 1 người.
 */
export function getStaffPreviousScenarios(
  surveys: CompetencySurvey[],
  staffId: string,
  excludeWeekKey?: string,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const s of surveys) {
    if (s.staffId !== staffId) continue;
    if (excludeWeekKey && s.weekKey === excludeWeekKey) continue;
    for (const q of s.questions || []) {
      const sc = (q.scenario || "").trim();
      if (sc && !seen.has(sc)) {
        seen.add(sc);
        result.push(sc);
      }
    }
  }
  return result;
}

export async function addAnonymousFeedback(weekKey: string, text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  const existing = await getAnonymousFeedbacks(weekKey);
  const nowIso = new Date().toISOString();
  const updated = [...existing, { text: trimmed.slice(0, 600), createdAt: nowIso }].slice(-50);
  const marker: CompetencySurvey = {
    id: `anon-fb-${weekKey}`,
    weekKey,
    staffId: "__anonymous__",
    staffName: "Góp ý ẩn danh",
    primaryPositionId: "anonymous",
    primaryPositionName: "Góp ý ẩn danh",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: updated as unknown as CompetencyQuestion[],
    status: "ready",
    generatedBy: "anonymous-feedback",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveCompetencySurvey(marker);
}

/**
 * [QWEN3] Lưu & đọc 2 bảng đánh giá tuần (Bảng 1: Chủ dự án, Bảng 2: Tập thể)
 * dưới dạng marker rows trên tab competency_surveys (giữ nguyên 100% SHEET_HEADERS).
 */
export const WEEKLY_EVAL_OWNER_STAFF_ID = "__eval_owner__";
export const WEEKLY_EVAL_TEAM_STAFF_ID = "__eval_team__";

export async function listWeeklyOwnerReports(): Promise<WeeklyOwnerEvaluationReport[]> {
  const store = await loadCompetencyStore();
  const reports: WeeklyOwnerEvaluationReport[] = [];
  for (const rec of store.surveys) {
    if (rec.staffId !== WEEKLY_EVAL_OWNER_STAFF_ID && !rec.id.startsWith("weekly-eval-owner-")) {
      continue;
    }
    const payload = (rec.questions as unknown as Array<WeeklyOwnerEvaluationReport>)[0];
    if (payload && typeof payload === "object" && payload.weekKey) {
      reports.push(payload);
    }
  }
  return reports.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

export async function listWeeklyTeamReports(): Promise<WeeklyTeamEvaluationReport[]> {
  const store = await loadCompetencyStore();
  const reports: WeeklyTeamEvaluationReport[] = [];
  for (const rec of store.surveys) {
    if (rec.staffId !== WEEKLY_EVAL_TEAM_STAFF_ID && !rec.id.startsWith("weekly-eval-team-")) {
      continue;
    }
    const payload = (rec.questions as unknown as Array<WeeklyTeamEvaluationReport>)[0];
    if (payload && typeof payload === "object" && payload.weekKey) {
      reports.push(payload);
    }
  }
  return reports.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

export async function getWeeklyOwnerReport(weekKey: string): Promise<WeeklyOwnerEvaluationReport | null> {
  const list = await listWeeklyOwnerReports();
  return list.find((r) => r.weekKey === weekKey) || null;
}

export async function getWeeklyTeamReport(weekKey: string): Promise<WeeklyTeamEvaluationReport | null> {
  const list = await listWeeklyTeamReports();
  return list.find((r) => r.weekKey === weekKey) || null;
}

export async function saveWeeklyEvaluationReports(
  ownerReport: WeeklyOwnerEvaluationReport,
  teamReport: WeeklyTeamEvaluationReport,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const ownerMarker: CompetencySurvey = {
    id: `weekly-eval-owner-${ownerReport.weekKey}`,
    weekKey: ownerReport.weekKey,
    staffId: WEEKLY_EVAL_OWNER_STAFF_ID,
    staffName: `Đánh giá tuần Chủ dự án ${ownerReport.weekKey}`,
    primaryPositionId: "eval-owner",
    primaryPositionName: "Báo cáo Chủ dự án",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [ownerReport as unknown as CompetencyQuestion],
    status: "ready",
    generatedBy: `weekly-eval-owner:${ownerReport.generatedBy}`,
    createdAt: ownerReport.generatedAt || nowIso,
    updatedAt: nowIso,
  };
  const teamMarker: CompetencySurvey = {
    id: `weekly-eval-team-${teamReport.weekKey}`,
    weekKey: teamReport.weekKey,
    staffId: WEEKLY_EVAL_TEAM_STAFF_ID,
    staffName: `Đánh giá tuần Tập thể ${teamReport.weekKey}`,
    primaryPositionId: "eval-team",
    primaryPositionName: "Báo cáo Tập thể",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: [teamReport as unknown as CompetencyQuestion],
    status: "ready",
    generatedBy: `weekly-eval-team:${teamReport.generatedBy}`,
    createdAt: teamReport.generatedAt || nowIso,
    updatedAt: nowIso,
  };

  await saveCompetencySurvey(ownerMarker);
  await saveCompetencySurvey(teamMarker);
}

/**
 * [QWEN3] Lưu & quản lý danh sách đăng ký PWA Web Push trên thiết bị di động cá nhân
 * dưới dạng 1 marker row duy nhất trên tab `competency_surveys` (giữ nguyên 100% SHEET_HEADERS).
 */
export const PUSH_SUBSCRIPTIONS_MARKER_ID = "push-subscriptions-global";
export const PUSH_SUBSCRIPTIONS_STAFF_ID = "__push_subscriptions__";

function extractPushSubscriptionsFromStore(
  surveys: CompetencySurvey[],
): WebPushSubscriptionRecord[] {
  const rec = surveys.find(
    (s) =>
      s.id === PUSH_SUBSCRIPTIONS_MARKER_ID ||
      s.staffId === PUSH_SUBSCRIPTIONS_STAFF_ID,
  );
  if (!rec || !Array.isArray(rec.questions)) return [];
  const raw = rec.questions as unknown as Array<Partial<WebPushSubscriptionRecord>>;
  return raw.filter(
    (item): item is WebPushSubscriptionRecord =>
      Boolean(
        item &&
          typeof item.endpoint === "string" &&
          item.endpoint.startsWith("http") &&
          item.keys &&
          typeof item.keys.p256dh === "string" &&
          typeof item.keys.auth === "string" &&
          typeof item.staffId === "string",
      ),
  );
}

async function savePushSubscriptionsMarker(
  records: WebPushSubscriptionRecord[],
): Promise<void> {
  const nowIso = new Date().toISOString();
  const marker: CompetencySurvey = {
    id: PUSH_SUBSCRIPTIONS_MARKER_ID,
    weekKey: "__global__",
    staffId: PUSH_SUBSCRIPTIONS_STAFF_ID,
    staffName: "PWA Web Push Subscriptions",
    primaryPositionId: "web-push",
    primaryPositionName: "PWA Web Push",
    adjacentPositionIds: [],
    accumulatedHours: {},
    focusDomains: [],
    questions: records as unknown as CompetencyQuestion[],
    status: "ready",
    generatedBy: "web-push-registry",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveCompetencySurvey(marker);
}

export async function listWebPushSubscriptions(): Promise<WebPushSubscriptionRecord[]> {
  const store = await loadCompetencyStore();
  return extractPushSubscriptionsFromStore(store.surveys);
}

export async function upsertWebPushSubscription(
  input: Omit<WebPushSubscriptionRecord, "createdAt" | "updatedAt">,
): Promise<WebPushSubscriptionRecord> {
  const current = await listWebPushSubscriptions();
  const nowIso = new Date().toISOString();
  const normalizedEndpoint = input.endpoint.trim();
  const existing = current.find((item) => item.endpoint === normalizedEndpoint);
  const record: WebPushSubscriptionRecord = {
    endpoint: normalizedEndpoint,
    keys: {
      p256dh: input.keys.p256dh.trim(),
      auth: input.keys.auth.trim(),
    },
    staffId: input.staffId.trim(),
    staffName: input.staffName.trim(),
    email: input.email.trim().toLowerCase(),
    userAgent: input.userAgent?.slice(0, 180),
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
  const next = [
    ...current.filter((item) => item.endpoint !== normalizedEndpoint),
    record,
  ];
  await savePushSubscriptionsMarker(next);
  return record;
}

export async function removeWebPushSubscription(endpoint: string): Promise<boolean> {
  const normalized = endpoint.trim();
  if (!normalized) return false;
  const current = await listWebPushSubscriptions();
  const next = current.filter((item) => item.endpoint !== normalized);
  if (next.length === current.length) return false;
  await savePushSubscriptionsMarker(next);
  return true;
}

export async function pruneWebPushSubscriptions(endpoints: string[]): Promise<number> {
  if (!endpoints.length) return 0;
  const toRemove = new Set(endpoints.map((e) => e.trim()).filter(Boolean));
  if (toRemove.size === 0) return 0;
  const current = await listWebPushSubscriptions();
  const next = current.filter((item) => !toRemove.has(item.endpoint));
  const removed = current.length - next.length;
  if (removed > 0) {
    await savePushSubscriptionsMarker(next);
  }
  return removed;
}

/**
 * [QWEN3] Nhật ký hoạt động Hội đồng 6 Chuyên gia Độc lập Ngoại viện (4 khâu).
 * Lưu qua marker rows `expert-panel-audit-log-${weekKey}` trên tab `Competency_Summaries`
 * (giữ nguyên 100% SHEET_HEADERS, giới hạn gọn <= 42.000 ký tự/ô Google Sheets).
 */
export const EXPERT_PANEL_AUDIT_LOG_PREFIX = "expert-panel-audit-log-";
export const EXPERT_PANEL_AUDIT_LOG_STAFF_ID = "__expert_panel_audit_log__";
const MAX_EXPERT_LOG_ENTRIES_PER_WEEK = 60;
const MAX_EXPERT_LOG_CELL_CHARS = 42000;

export function isRealCompetencySummaryRow(sm: CompetencySummary): boolean {
  if (!sm) return false;
  if (sm.staffId?.startsWith("__")) return false;
  if (sm.id?.startsWith(EXPERT_PANEL_AUDIT_LOG_PREFIX)) return false;
  return true;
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

export async function appendExpertPanelActivityLog(
  entry: ExpertPanelActivityLogEntry,
): Promise<void> {
  const weekKey = (entry.weekKey || "").trim() || new Date().toISOString().slice(0, 10);
  const markerId = `${EXPERT_PANEL_AUDIT_LOG_PREFIX}${weekKey}`;
  const store = await loadCompetencyStore();
  const existingRow = store.summaries.find((sm) => sm.id === markerId);
  const existingEntries = existingRow ? parseAuditLogMarker(existingRow) : [];

  const compacted = compactExpertLogEntry({ ...entry, weekKey });
  let nextEntries = [
    ...existingEntries.filter((e) => e.id !== compacted.id),
    compacted,
  ];

  // Giới hạn số lượng entry/tuần và độ dài chuỗi JSON dưới 42.000 ký tự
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

  await saveCompetencySummary(markerSummary);
}

export async function listExpertPanelActivityLogs(options?: {
  fromWeekKey?: string;
  toWeekKey?: string;
  stage?: ExpertPanelStage;
}): Promise<ExpertPanelActivityLogEntry[]> {
  const store = await loadCompetencyStore();
  const fromWk = options?.fromWeekKey?.trim() || "";
  const toWk = options?.toWeekKey?.trim() || "";
  const stageFilter = options?.stage;

  const allEntries: ExpertPanelActivityLogEntry[] = [];
  for (const sm of store.summaries) {
    if (
      sm.staffId !== EXPERT_PANEL_AUDIT_LOG_STAFF_ID &&
      !sm.id.startsWith(EXPERT_PANEL_AUDIT_LOG_PREFIX)
    ) {
      continue;
    }
    const entries = parseAuditLogMarker(sm);
    for (const item of entries) {
      const wk = item.weekKey || sm.weekKey;
      if (fromWk && wk < fromWk) continue;
      if (toWk && wk > toWk) continue;
      if (stageFilter && item.stage !== stageFilter) continue;
      allEntries.push({ ...item, weekKey: wk });
    }
  }

  return allEntries.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
}
