import fs from "node:fs";
import path from "node:path";
import { google } from "googleapis";
import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/constants";
import {
  createProjectConsentToken,
  normalizeConsentEmail,
  verifyProjectConsentToken,
} from "@/lib/project-consent-token";
import type {
  ProjectConsentChannel,
  ProjectConsentRecord,
  ProjectConsentSource,
  ProjectConsentStatus,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const LOCAL_STORE_FILE = path.join(DATA_DIR, "project-consents.json");
const DEFAULT_CHANNELS: ProjectConsentChannel[] = ["magazine", "competency", "roadmap"];
const VALID_CHANNELS = new Set<ProjectConsentChannel>(DEFAULT_CHANNELS);

function nowVietnamIso(): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}+07:00`;
}

function getPrivateKey(): string {
  return (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "").replace(/\\n/g, "\n");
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

let ensuredTabPromise: Promise<void> | null = null;

async function ensureConsentTabExists(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
) {
  if (ensuredTabPromise) return ensuredTabPromise;

  ensuredTabPromise = (async () => {
    const tabName = SHEET_NAMES.projectConsents;
    const headers = [...SHEET_HEADERS.projectConsents];
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const existingTitles = new Set(
      (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean),
    );

    if (!existingTitles.has(tabName)) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title: tabName } } }],
        },
      });
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${tabName}!A1`,
        valueInputOption: "RAW",
        requestBody: { values: [headers] },
      });
    }
  })().catch((err) => {
    ensuredTabPromise = null;
    throw err;
  });

  return ensuredTabPromise;
}

function parseChannels(raw?: string): ProjectConsentChannel[] {
  if (!raw) return [...DEFAULT_CHANNELS];
  const parsed = raw
    .split(",")
    .map((item) => item.trim().toLowerCase() as ProjectConsentChannel)
    .filter((item) => VALID_CHANNELS.has(item));
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_CHANNELS];
}

function parseStatus(raw?: string): ProjectConsentStatus {
  const val = (raw ?? "").trim().toLowerCase();
  if (val === "confirmed" || val === "withdrawn" || val === "invited") {
    return val;
  }
  return "invited";
}

function parseSource(raw?: string): ProjectConsentSource {
  const val = (raw ?? "").trim().toLowerCase();
  if (val === "staff" || val === "external" || val === "manual") {
    return val;
  }
  return "manual";
}

function rowToRecord(headers: readonly string[], row: string[]): ProjectConsentRecord | null {
  const map: Record<string, string> = {};
  headers.forEach((h, idx) => {
    map[h] = (row[idx] ?? "").trim();
  });

  const email = normalizeConsentEmail(map.email ?? "");
  if (!email) return null;

  return {
    id: map.id || `consent-${email.replace(/[^a-z0-9]/g, "-")}`,
    email,
    unit: map.unit || "Phòng khám",
    positionLabel: map.positionLabel || "",
    sourceType: parseSource(map.sourceType),
    token: map.token || "",
    status: parseStatus(map.status),
    channels: parseChannels(map.channels),
    invitedAt: map.invitedAt || "",
    confirmedAt: map.confirmedAt || "",
    withdrawnAt: map.withdrawnAt || "",
    updatedAt: map.updatedAt || "",
  };
}

function recordToRow(record: ProjectConsentRecord): string[] {
  return [
    record.id,
    normalizeConsentEmail(record.email),
    record.unit.trim(),
    record.positionLabel.trim(),
    record.sourceType,
    record.token.trim(),
    record.status,
    record.channels.join(","),
    record.invitedAt,
    record.confirmedAt,
    record.withdrawnAt,
    record.updatedAt,
  ];
}

function readLocalConsents(): ProjectConsentRecord[] {
  try {
    if (!fs.existsSync(LOCAL_STORE_FILE)) return [];
    const raw = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectConsentRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalConsents(records: ProjectConsentRecord[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(records, null, 2), "utf8");
  } catch {
    // Bỏ qua nếu môi trường serverless read-only
  }
}

export async function listProjectConsents(): Promise<ProjectConsentRecord[]> {
  const client = getSheetsClient();
  if (!client) {
    return readLocalConsents();
  }

  await ensureConsentTabExists(client.sheets, client.spreadsheetId);
  const tabName = SHEET_NAMES.projectConsents;
  const response = await client.sheets.spreadsheets.values.get({
    spreadsheetId: client.spreadsheetId,
    range: `${tabName}!A1:L`,
  });

  const rows = response.data.values ?? [];
  if (rows.length <= 1) return [];

  const headers = rows[0].map((c) => `${c}`.trim());
  const records: ProjectConsentRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const rec = rowToRecord(headers, rows[i].map((c) => `${c ?? ""}`));
    if (rec) records.push(rec);
  }
  return records;
}

/**
 * [QWEN3] Ghi danh sách project_consents an toàn bằng 1 lệnh values.update duy nhất.
 * Tuyệt đối KHÔNG gọi values.clear toàn bảng trước khi update để tránh mất dữ liệu
 * khi chạm hạn mức 60 Write requests/phút của Google Sheets API.
 */
async function saveAllProjectConsents(
  records: ProjectConsentRecord[],
  previousRowCount?: number,
): Promise<void> {
  const client = getSheetsClient();
  if (!client) {
    writeLocalConsents(records);
    return;
  }

  await ensureConsentTabExists(client.sheets, client.spreadsheetId);
  const tabName = SHEET_NAMES.projectConsents;
  const headers = [...SHEET_HEADERS.projectConsents];
  const values = [headers, ...records.map(recordToRow)];

  await client.sheets.spreadsheets.values.update({
    spreadsheetId: client.spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: "RAW",
    requestBody: { values },
  });

  if (typeof previousRowCount === "number" && previousRowCount > values.length) {
    await client.sheets.spreadsheets.values.clear({
      spreadsheetId: client.spreadsheetId,
      range: `${tabName}!A${values.length + 1}:L${previousRowCount}`,
    });
  }
}

export async function findProjectConsentByEmail(
  email: string,
): Promise<ProjectConsentRecord | null> {
  const target = normalizeConsentEmail(email);
  const list = await listProjectConsents();
  return list.find((item) => normalizeConsentEmail(item.email) === target) ?? null;
}

export async function findProjectConsentByToken(
  token: string,
): Promise<ProjectConsentRecord | null> {
  const normalizedToken = token.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedToken)) return null;

  const list = await listProjectConsents();
  const match = list.find((item) => item.token.trim().toLowerCase() === normalizedToken);
  if (!match) return null;

  // Đối chiếu kép bằng HMAC-SHA256
  if (!verifyProjectConsentToken(match.email, normalizedToken)) {
    return null;
  }
  return match;
}

export interface UpsertProjectConsentInviteInput {
  email: string;
  unit?: string;
  positionLabel?: string;
  sourceType?: ProjectConsentSource;
  channels?: ProjectConsentChannel[];
  markInvitedNow?: boolean;
}

export async function upsertProjectConsentInvite(
  input: UpsertProjectConsentInviteInput,
): Promise<ProjectConsentRecord> {
  const email = normalizeConsentEmail(input.email);
  if (!email || !email.includes("@")) {
    throw new Error("Địa chỉ email không hợp lệ.");
  }

  const token = createProjectConsentToken(email);
  const now = nowVietnamIso();
  const list = await listProjectConsents();
  const previousRowCount = list.length + 1;
  const existingIdx = list.findIndex((item) => normalizeConsentEmail(item.email) === email);

  if (existingIdx >= 0) {
    const existing = list[existingIdx];
    const updated: ProjectConsentRecord = {
      ...existing,
      unit: input.unit?.trim() || existing.unit || "Phòng khám",
      positionLabel: input.positionLabel?.trim() || existing.positionLabel || "",
      sourceType: input.sourceType || existing.sourceType,
      token,
      channels: input.channels?.length ? input.channels : existing.channels,
      invitedAt: input.markInvitedNow ? now : existing.invitedAt,
      updatedAt: now,
    };
    list[existingIdx] = updated;
    await saveAllProjectConsents(list, previousRowCount);
    return updated;
  }

  const created: ProjectConsentRecord = {
    id: `consent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email,
    unit: input.unit?.trim() || "Phòng khám",
    positionLabel: input.positionLabel?.trim() || "",
    sourceType: input.sourceType || "manual",
    token,
    status: "invited",
    channels: input.channels?.length ? input.channels : [...DEFAULT_CHANNELS],
    invitedAt: input.markInvitedNow ? now : "",
    confirmedAt: "",
    withdrawnAt: "",
    updatedAt: now,
  };

  list.push(created);
  await saveAllProjectConsents(list, previousRowCount);
  return created;
}

/**
 * [QWEN3] Đồng bộ hàng loạt danh sách nhân sự vào tab project_consents chỉ bằng 1 lệnh ghi duy nhất
 * (tránh vượt hạn mức 60 Write requests/phút của Google Sheets API).
 */
export async function bulkUpsertProjectConsentInvites(
  inputs: UpsertProjectConsentInviteInput[],
  options?: { skipExisting?: boolean },
): Promise<{
  records: ProjectConsentRecord[];
  addedCount: number;
  updatedCount: number;
}> {
  const list = await listProjectConsents();
  const previousRowCount = list.length + 1;
  const skipExisting = Boolean(options?.skipExisting);
  const now = nowVietnamIso();

  const indexByEmail = new Map<string, number>();
  list.forEach((item, idx) => {
    indexByEmail.set(normalizeConsentEmail(item.email), idx);
  });

  let addedCount = 0;
  let updatedCount = 0;
  const seenInBatch = new Set<string>();

  for (const input of inputs) {
    const email = normalizeConsentEmail(input.email);
    if (!email || !email.includes("@") || seenInBatch.has(email)) {
      continue;
    }
    seenInBatch.add(email);

    const existingIdx = indexByEmail.get(email);
    if (existingIdx !== undefined) {
      if (skipExisting) {
        continue;
      }
      const existing = list[existingIdx];
      list[existingIdx] = {
        ...existing,
        unit: input.unit?.trim() || existing.unit || "Phòng khám",
        positionLabel: input.positionLabel?.trim() || existing.positionLabel || "",
        sourceType: input.sourceType || existing.sourceType,
        token: existing.token || createProjectConsentToken(email),
        channels: input.channels?.length ? input.channels : existing.channels,
        invitedAt: input.markInvitedNow ? now : existing.invitedAt,
        updatedAt: now,
      };
      updatedCount++;
      continue;
    }

    const created: ProjectConsentRecord = {
      id: `consent-${Date.now()}-${addedCount}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      unit: input.unit?.trim() || "Phòng khám",
      positionLabel: input.positionLabel?.trim() || "",
      sourceType: input.sourceType || "manual",
      token: createProjectConsentToken(email),
      status: "invited",
      channels: input.channels?.length ? input.channels : [...DEFAULT_CHANNELS],
      invitedAt: input.markInvitedNow ? now : "",
      confirmedAt: "",
      withdrawnAt: "",
      updatedAt: now,
    };

    indexByEmail.set(email, list.length);
    list.push(created);
    addedCount++;
  }

  if (addedCount > 0 || updatedCount > 0) {
    await saveAllProjectConsents(list, previousRowCount);
  }

  return {
    records: list,
    addedCount,
    updatedCount,
  };
}

/**
 * [QWEN3] Cập nhật mốc invitedAt hàng loạt cho nhóm email vừa gửi thành công
 * chỉ bằng 1 lệnh ghi Google Sheets duy nhất.
 */
export async function markProjectConsentsInvitedBatch(emails: string[]): Promise<number> {
  const normalizedSet = new Set(
    emails.map((email) => normalizeConsentEmail(email)).filter((email) => email.includes("@")),
  );
  if (normalizedSet.size === 0) return 0;

  const list = await listProjectConsents();
  const previousRowCount = list.length + 1;
  const now = nowVietnamIso();
  let markedCount = 0;

  for (let i = 0; i < list.length; i++) {
    const email = normalizeConsentEmail(list[i].email);
    if (normalizedSet.has(email)) {
      list[i] = {
        ...list[i],
        invitedAt: now,
        updatedAt: now,
      };
      markedCount++;
    }
  }

  if (markedCount > 0) {
    await saveAllProjectConsents(list, previousRowCount);
  }

  return markedCount;
}

export async function updateProjectConsentDecision(params: {
  token: string;
  action: "confirm" | "withdraw";
  positionLabel?: string;
}): Promise<ProjectConsentRecord | null> {
  const normalizedToken = params.token.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedToken)) return null;

  const list = await listProjectConsents();
  const idx = list.findIndex((item) => item.token.trim().toLowerCase() === normalizedToken);
  if (idx < 0) return null;

  const existing = list[idx];
  if (!verifyProjectConsentToken(existing.email, normalizedToken)) {
    return null;
  }

  const now = nowVietnamIso();
  const nextPosition =
    typeof params.positionLabel === "string" && params.positionLabel.trim().length > 0
      ? params.positionLabel.trim()
      : existing.positionLabel;

  const updated: ProjectConsentRecord =
    params.action === "confirm"
      ? {
          ...existing,
          positionLabel: nextPosition,
          status: "confirmed",
          confirmedAt: existing.confirmedAt || now,
          withdrawnAt: "",
          updatedAt: now,
        }
      : {
          ...existing,
          positionLabel: nextPosition,
          status: "withdrawn",
          withdrawnAt: now,
          updatedAt: now,
        };

  list[idx] = updated;
  await saveAllProjectConsents(list);
  return updated;
}

/**
 * [QWEN3] Cập nhật trạng thái đồng ý tham gia (confirmed) theo email khi điều dưỡng
 * chuyển từ chế độ trải nghiệm (trial / chưa đồng ý / không đồng ý) sang đồng ý tham gia chính thức.
 */
export async function confirmProjectConsentByEmail(params: {
  email: string;
  positionLabel?: string;
  unit?: string;
}): Promise<ProjectConsentRecord | null> {
  const email = normalizeConsentEmail(params.email);
  if (!email || !email.includes("@")) return null;

  const list = await listProjectConsents();
  const previousRowCount = list.length + 1;
  const now = nowVietnamIso();
  const idx = list.findIndex((item) => normalizeConsentEmail(item.email) === email);

  if (idx >= 0) {
    const existing = list[idx];
    const updated: ProjectConsentRecord = {
      ...existing,
      positionLabel: params.positionLabel?.trim() || existing.positionLabel,
      unit: params.unit?.trim() || existing.unit || "Phòng khám",
      status: "confirmed",
      confirmedAt: existing.confirmedAt || now,
      withdrawnAt: "",
      updatedAt: now,
    };
    list[idx] = updated;
    await saveAllProjectConsents(list, previousRowCount);
    return updated;
  }

  const created: ProjectConsentRecord = {
    id: `consent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    unit: params.unit?.trim() || "Phòng khám",
    positionLabel: params.positionLabel?.trim() || "",
    sourceType: "staff",
    token: createProjectConsentToken(email),
    status: "confirmed",
    channels: [...DEFAULT_CHANNELS],
    invitedAt: now,
    confirmedAt: now,
    withdrawnAt: "",
    updatedAt: now,
  };
  list.push(created);
  await saveAllProjectConsents(list, previousRowCount);
  return created;
}

/**
 * Căn cứ lọc danh sách điều dưỡng đã tự nguyện xác thực (status === "confirmed")
 * phục vụ gửi Tập san mỗi 2 tuần ("magazine"), Khảo sát cuối tuần ("competency")
 * và Phản hồi lộ trình phát triển cá nhân ("roadmap").
 */
export async function getConfirmedConsentRecipients(
  channel?: ProjectConsentChannel,
): Promise<ProjectConsentRecord[]> {
  const list = await listProjectConsents();
  return list.filter((item) => {
    if (item.status !== "confirmed") return false;
    if (!channel) return true;
    return item.channels.includes(channel);
  });
}
