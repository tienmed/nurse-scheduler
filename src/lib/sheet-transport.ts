/**
 * [QWEN3] SheetTransport — Deep module hạ tầng vận chuyển dữ liệu bảng tính.
 *
 * Tập trung tại 1 chỗ duy nhất:
 * - Xác thực Google Service Account (JWT)
 * - Khởi tạo tab tự động theo SHEET_HEADERS (cache theo instance)
 * - Retry / exponential backoff cho lỗi quota/network (429, 5xx, timeout)
 * - Kiểm soát giới hạn kích thước ô Google Sheets (<= 49.000 ký tự/ô)
 * - Seam cho 2+ adapter thật: GoogleSheetsAdapter (production) và MemorySheetAdapter (test)
 */

import { google } from "googleapis";

export const MAX_SHEET_CELL_CHARS = 49_000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_INITIAL_RETRY_DELAY_MS = 400;
const RETRYABLE_HTTP_STATUS = new Set([429, 500, 502, 503, 504]);

export interface SheetTabSpec {
  title: string;
  headers: readonly string[];
  rowCount?: number;
}

export interface SheetTransportAdapter {
  readonly kind: "google-sheets" | "memory";
  ensureTabs(tabs: readonly SheetTabSpec[]): Promise<void>;
  batchGetRows(ranges: readonly string[]): Promise<string[][][]>;
  upsertRowById(
    tabName: string,
    headersLength: number,
    id: string,
    rowValues: string[],
  ): Promise<void>;
}

export class SheetCellOverflowError extends Error {
  readonly tabName: string;
  readonly rowId: string;
  readonly columnIndex: number;
  readonly length: number;
  readonly limit: number;

  constructor(params: {
    tabName: string;
    rowId: string;
    columnIndex: number;
    length: number;
    limit: number;
  }) {
    super(
      `[SheetTransport] Ô cột #${params.columnIndex + 1} của dòng "${params.rowId}" trên tab "${params.tabName}" vượt giới hạn Google Sheets (${params.length}/${params.limit} ký tự).`,
    );
    this.name = "SheetCellOverflowError";
    this.tabName = params.tabName;
    this.rowId = params.rowId;
    this.columnIndex = params.columnIndex;
    this.length = params.length;
    this.limit = params.limit;
  }
}

export function assertSheetRowCellLimits(
  tabName: string,
  rowId: string,
  rowValues: readonly string[],
  limit = MAX_SHEET_CELL_CHARS,
): void {
  for (let i = 0; i < rowValues.length; i += 1) {
    const val = rowValues[i] ?? "";
    if (val.length > limit) {
      throw new SheetCellOverflowError({
        tabName,
        rowId,
        columnIndex: i,
        length: val.length,
        limit,
      });
    }
  }
}

export function columnIndexToLetter(columnCount: number): string {
  let n = Math.max(1, columnCount);
  let result = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function parseSheetRangeTabName(range: string): string {
  const bangIdx = range.indexOf("!");
  const raw = bangIdx >= 0 ? range.slice(0, bangIdx) : range;
  return raw.replace(/^'+|'+$/g, "").trim();
}

export function isRetryableSheetsError(error: unknown): boolean {
  const status =
    (error as { status?: number; code?: number; response?: { status?: number } })?.status ??
    (error as { code?: number })?.code ??
    (error as { response?: { status?: number } })?.response?.status;
  if (typeof status === "number" && RETRYABLE_HTTP_STATUS.has(status)) {
    return true;
  }

  const message = `${(error as { message?: string })?.message ?? ""}`.toLowerCase();
  return (
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("timed out") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("socket hang up")
  );
}

export interface RetryOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withSheetsRetry<T>(
  label: string,
  action: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const initialDelayMs = options?.initialDelayMs ?? DEFAULT_INITIAL_RETRY_DELAY_MS;
  const sleepFn = options?.sleep ?? defaultSleep;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      const isLastAttempt = attempt === maxRetries;
      if (!isRetryableSheetsError(error) || isLastAttempt) {
        throw error;
      }

      const jitter = Math.floor(Math.random() * 200);
      const delayMs = initialDelayMs * 2 ** attempt + jitter;
      if (options?.onRetry) {
        options.onRetry(attempt + 1, delayMs, error);
      } else {
        console.warn(
          `⚠️ [SheetTransport] ${label} thất bại lần ${attempt + 1}, thử lại sau ${delayMs}ms.`,
        );
      }
      await sleepFn(delayMs);
    }
  }

  throw new Error(`[SheetTransport] Hết số lần thử lại cho ${label}`);
}

export interface GoogleSheetsTransportConfig {
  clientEmail?: string;
  privateKey?: string;
  spreadsheetId?: string;
  retryOptions?: RetryOptions;
}

export interface GoogleSheetsClient {
  sheets: ReturnType<typeof google.sheets>;
  spreadsheetId: string;
}

export function createGoogleSheetsClient(
  config?: Pick<GoogleSheetsTransportConfig, "clientEmail" | "privateKey" | "spreadsheetId">,
): GoogleSheetsClient | null {
  const clientEmail = (config?.clientEmail ?? process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "").trim();
  const rawPrivateKey = config?.privateKey ?? process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ?? "";
  const privateKey = rawPrivateKey.replace(/\\n/g, "\n").trim();
  const spreadsheetId = (config?.spreadsheetId ?? process.env.GOOGLE_SHEET_ID ?? "").trim();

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

export async function ensureSheetTabExists(
  client: GoogleSheetsClient,
  options: {
    title: string;
    headers: readonly string[];
    valueInputOption?: "RAW" | "USER_ENTERED";
    gridProperties?: { rowCount?: number; columnCount?: number };
  },
): Promise<boolean> {
  const meta = await client.sheets.spreadsheets.get({
    spreadsheetId: client.spreadsheetId,
    fields: "sheets.properties.title",
  });
  const exists = (meta.data.sheets ?? []).some((s) => s.properties?.title === options.title);
  if (exists) return false;

  await client.sheets.spreadsheets.batchUpdate({
    spreadsheetId: client.spreadsheetId,
    requestBody: {
      requests: [
        {
          addSheet: {
            properties: {
              title: options.title,
              ...(options.gridProperties ? { gridProperties: options.gridProperties } : {}),
            },
          },
        },
      ],
    },
  });

  await client.sheets.spreadsheets.values.update({
    spreadsheetId: client.spreadsheetId,
    range: `${options.title}!A1`,
    valueInputOption: options.valueInputOption ?? "RAW",
    requestBody: { values: [[...options.headers]] },
  });
  return true;
}

export function createGoogleSheetsTransport(
  config?: GoogleSheetsTransportConfig,
): SheetTransportAdapter | null {
  const client = createGoogleSheetsClient(config);
  if (!client) {
    return null;
  }

  const { sheets, spreadsheetId } = client;
  const ensuredTitles = new Set<string>();
  let ensureInFlight: Promise<void> | null = null;
  const retryOpts = config?.retryOptions;

  return {
    kind: "google-sheets",

    async ensureTabs(tabs: readonly SheetTabSpec[]): Promise<void> {
      const pendingTabs = tabs.filter((t) => !ensuredTitles.has(t.title));
      if (pendingTabs.length === 0) return;

      if (ensureInFlight) {
        await ensureInFlight;
        const stillPending = tabs.filter((t) => !ensuredTitles.has(t.title));
        if (stillPending.length === 0) return;
      }

      ensureInFlight = (async () => {
        try {
          const meta = await withSheetsRetry(
            "spreadsheets.get",
            () => sheets.spreadsheets.get({ spreadsheetId }),
            retryOpts,
          );
          const existingTitles = new Set(
            (meta.data.sheets || [])
              .map((s) => s.properties?.title)
              .filter((t): t is string => Boolean(t)),
          );

          const missing = tabs.filter((t) => !existingTitles.has(t.title));
          if (missing.length > 0) {
            await withSheetsRetry(
              "spreadsheets.batchUpdate:addSheet",
              () =>
                sheets.spreadsheets.batchUpdate({
                  spreadsheetId,
                  requestBody: {
                    requests: missing.map((t) => ({
                      addSheet: {
                        properties: {
                          title: t.title,
                          gridProperties: {
                            rowCount: t.rowCount ?? 2000,
                            columnCount: t.headers.length + 2,
                          },
                        },
                      },
                    })),
                  },
                }),
              retryOpts,
            );

            for (const tab of missing) {
              await withSheetsRetry(
                `values.update:headers:${tab.title}`,
                () =>
                  sheets.spreadsheets.values.update({
                    spreadsheetId,
                    range: `${tab.title}!A1`,
                    valueInputOption: "USER_ENTERED",
                    requestBody: {
                      values: [[...tab.headers]],
                    },
                  }),
                retryOpts,
              );
            }
          }

          for (const t of tabs) {
            ensuredTitles.add(t.title);
          }
        } finally {
          ensureInFlight = null;
        }
      })();

      await ensureInFlight;
    },

    async batchGetRows(ranges: readonly string[]): Promise<string[][][]> {
      if (ranges.length === 0) return [];
      const res = await withSheetsRetry(
        `values.batchGet(${ranges.length})`,
        () =>
          sheets.spreadsheets.values.batchGet({
            spreadsheetId,
            ranges: [...ranges],
          }),
        retryOpts,
      );
      const valueRanges = res.data.valueRanges || [];
      return ranges.map((_, idx) =>
        ((valueRanges[idx]?.values || []) as unknown[][]).map((row) =>
          row.map((cell) => (cell === undefined || cell === null ? "" : String(cell))),
        ),
      );
    },

    async upsertRowById(
      tabName: string,
      headersLength: number,
      id: string,
      rowValues: string[],
    ): Promise<void> {
      assertSheetRowCellLimits(tabName, id, rowValues);

      const colRes = await withSheetsRetry(
        `values.get:${tabName}!A2:A`,
        () =>
          sheets.spreadsheets.values.get({
            spreadsheetId,
            range: `${tabName}!A2:A`,
          }),
        retryOpts,
      );

      const ids = (colRes.data.values || []).map((r) => String(r[0] || ""));
      const existingIdx = ids.findIndex((existingId) => existingId === id);

      if (existingIdx >= 0) {
        const rowNumber = existingIdx + 2;
        const lastCol = columnIndexToLetter(headersLength);
        await withSheetsRetry(
          `values.update:${tabName}!A${rowNumber}`,
          () =>
            sheets.spreadsheets.values.update({
              spreadsheetId,
              range: `${tabName}!A${rowNumber}:${lastCol}${rowNumber}`,
              valueInputOption: "RAW",
              requestBody: { values: [rowValues] },
            }),
          retryOpts,
        );
      } else {
        await withSheetsRetry(
          `values.append:${tabName}`,
          () =>
            sheets.spreadsheets.values.append({
              spreadsheetId,
              range: `${tabName}!A:A`,
              valueInputOption: "RAW",
              insertDataOption: "INSERT_ROWS",
              requestBody: { values: [rowValues] },
            }),
          retryOpts,
        );
      }
    },
  };
}

export interface MemorySheetTransportStats {
  ensureTabsCount: number;
  batchGetCount: number;
  upsertCount: number;
}

export interface MemorySheetTransport extends SheetTransportAdapter {
  readonly kind: "memory";
  readonly stats: MemorySheetTransportStats;
  readonly ensuredTabTitles: ReadonlySet<string>;
  getRows(tabName: string): string[][];
  setRows(tabName: string, rows: string[][]): void;
  resetStats(): void;
}

export function createMemorySheetTransport(
  initialTabs?: Record<string, string[][]>,
): MemorySheetTransport {
  const tabs = new Map<string, string[][]>();
  const ensured = new Set<string>();
  const stats: MemorySheetTransportStats = {
    ensureTabsCount: 0,
    batchGetCount: 0,
    upsertCount: 0,
  };

  if (initialTabs) {
    for (const [tabName, rows] of Object.entries(initialTabs)) {
      tabs.set(
        tabName,
        rows.map((r) => [...r]),
      );
    }
  }

  return {
    kind: "memory",
    stats,
    ensuredTabTitles: ensured,

    getRows(tabName: string): string[][] {
      return (tabs.get(tabName) || []).map((r) => [...r]);
    },

    setRows(tabName: string, rows: string[][]): void {
      tabs.set(
        tabName,
        rows.map((r) => [...r]),
      );
    },

    resetStats(): void {
      stats.ensureTabsCount = 0;
      stats.batchGetCount = 0;
      stats.upsertCount = 0;
    },

    async ensureTabs(specs: readonly SheetTabSpec[]): Promise<void> {
      stats.ensureTabsCount += 1;
      for (const spec of specs) {
        ensured.add(spec.title);
        if (!tabs.has(spec.title)) {
          tabs.set(spec.title, []);
        }
      }
    },

    async batchGetRows(ranges: readonly string[]): Promise<string[][][]> {
      stats.batchGetCount += 1;
      return ranges.map((range) => {
        const tabName = parseSheetRangeTabName(range);
        return (tabs.get(tabName) || []).map((r) => [...r]);
      });
    },

    async upsertRowById(
      tabName: string,
      _headersLength: number,
      id: string,
      rowValues: string[],
    ): Promise<void> {
      assertSheetRowCellLimits(tabName, id, rowValues);
      stats.upsertCount += 1;
      const existingRows = tabs.get(tabName) || [];
      const idx = existingRows.findIndex((r) => (r[0] || "") === id);
      const copy = [...rowValues];
      if (idx >= 0) {
        existingRows[idx] = copy;
      } else {
        existingRows.push(copy);
      }
      tabs.set(tabName, existingRows);
    },
  };
}
