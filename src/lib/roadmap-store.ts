import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { loadCompetencyStore } from "@/lib/competency-store";

const ROADMAP_SHEET_NAMES = {
  roadmapProfiles: "roadmap_profiles",
  roadmapEmailLogs: "roadmap_email_logs",
} as const;

const ROADMAP_SHEET_HEADERS = {
  roadmapProfiles: [
    "id",
    "staffId",
    "staffName",
    "staffEmail",
    "trackGroup",
    "trackLabel",
    "hiddenGoal",
    "currentStage",
    "nextStepHint",
    "forbiddenKeywordsJson",
    "latestSurveyNotes",
    "progressNotes",
    "updatedAt",
  ],
  roadmapEmailLogs: [
    "id",
    "profileId",
    "staffId",
    "staffName",
    "staffEmail",
    "mode",
    "status",
    "subject",
    "bodyText",
    "advisorAnalysisJson",
    "leakWarningsJson",
    "sentBy",
    "messageId",
    "sentDeletedFromMailbox",
    "mailboxPurgeNote",
    "createdAt",
    "sentAt",
  ],
} as const;
import { getAppData } from "@/lib/repository";
import type { StaffMember } from "@/lib/types";
import type {
  RoadmapAdvisorAnalysis,
  RoadmapEmailLog,
  RoadmapProfile,
  RoadmapProfileView,
  RoadmapTrackGroup,
  StaffSurveyDigest,
} from "@/lib/roadmap-types";

/**
 * [QWEN3] Kho lưu trữ kín cho Module Lộ trình & Email Cá nhân hóa.
 * Dual-storage: Google Sheets (tab riêng roadmap_profiles, roadmap_email_logs) + Local JSON fallback.
 * Không đụng vào bất kỳ tab công khai nào hiện có.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const LOCAL_STORE_FILE = path.join(DATA_DIR, "roadmap-private-store.json");

interface LocalRoadmapStore {
  profiles: RoadmapProfile[];
  emailLogs: RoadmapEmailLog[];
}

export const GLOBAL_FORBIDDEN_KEYWORDS: string[] = [
  "quy hoạch quản lý",
  "kế hoạch ẩn",
  "kế hoạch nội bộ",
  "lộ trình 2027",
  "lộ trình kín",
  "kế thừa",
  "bàn giao trước nghỉ hưu",
  "cố vấn không lương",
  "không có ngân sách",
  "xoay tua bắt buộc",
  "ép đa vị trí",
  "hạt nhân đào tạo",
  "lọc ngầm",
  "đọc tín hiệu",
];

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

function readLocalStore(): LocalRoadmapStore {
  try {
    if (!fs.existsSync(LOCAL_STORE_FILE)) {
      return { profiles: [], emailLogs: [] };
    }
    const text = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
    const parsed = JSON.parse(text) as Partial<LocalRoadmapStore>;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : [],
    };
  } catch {
    return { profiles: [], emailLogs: [] };
  }
}

function writeLocalStore(store: LocalRoadmapStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch (err) {
    console.warn("⚠️ [RoadmapStore] Không thể ghi local JSON fallback:", err);
  }
}

async function ensureSheetTab(tabName: string, headers: readonly string[]): Promise<boolean> {
  const client = getSheetsClient();
  if (!client) return false;
  try {
    const meta = await client.sheets.spreadsheets.get({
      spreadsheetId: client.spreadsheetId,
      fields: "sheets.properties.title",
    });
    const exists = (meta.data.sheets ?? []).some((s) => s.properties?.title === tabName);
    if (!exists) {
      await client.sheets.spreadsheets.batchUpdate({
        spreadsheetId: client.spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title: tabName } } }],
        },
      });
      await client.sheets.spreadsheets.values.update({
        spreadsheetId: client.spreadsheetId,
        range: `${tabName}!A1`,
        valueInputOption: "RAW",
        requestBody: { values: [[...headers]] },
      });
    }
    return true;
  } catch (err) {
    console.warn(`⚠️ [RoadmapStore] Không thể kiểm tra/tạo tab ${tabName}:`, err);
    return false;
  }
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function findStaffByKeyword(staffList: StaffMember[], keywords: string[]): StaffMember | undefined {
  return staffList.find((s) => {
    const normName = normalizeVietnamese(s.name);
    return keywords.every((kw) => normName.includes(normalizeVietnamese(kw)));
  });
}

function buildDefaultSeedProfiles(staffList: StaffMember[]): RoadmapProfile[] {
  const now = new Date().toISOString();
  const tuTrang = findStaffByKeyword(staffList, ["tu", "trang"]) ?? findStaffByKeyword(staffList, ["trang"]);
  const nghia = findStaffByKeyword(staffList, ["nghia"]);
  const hanh = findStaffByKeyword(staffList, ["hanh"]);

  return [
    {
      id: "rm-tu-trang",
      staffId: tuTrang?.id ?? "seed-tu-trang",
      staffName: tuTrang?.name ?? "ĐD Tú Trang",
      staffEmail: tuTrang?.email ?? "",
      trackGroup: "senior-advisor",
      trackLabel: "Thâm niên sắp nghỉ hưu (< 90 ngày) — Chuyển giao & Cố vấn danh dự",
      hiddenGoal:
        "Trích xuất tối đa kinh nghiệm quản lý & vận hành điều dưỡng thực chiến trong < 90 ngày trước khi nghỉ hưu (nhẹ nhàng, không bắt tự soạn văn bản); thiết lập kênh cố vấn danh dự tự nguyện sau nghỉ hưu (không ngân sách riêng).",
      currentStage: "Chặng 1 (< 30 ngày): Khảo sát tự nhiên đo mức sẵn lòng chia sẻ",
      nextStepHint:
        "Mời 1 buổi trà chiều nhẹ 30 phút kể chuyện vận hành (để Nghĩa & Hạnh tự ghi chép), tôn vinh di sản nghề nghiệp, tuyệt đối không gây áp lực cam kết dài hạn.",
      forbiddenKeywords: [
        "nghỉ hưu",
        "bàn giao",
        "cố vấn miễn phí",
        "không có thù lao",
        "nghĩa vụ",
      ],
      latestSurveyNotes: "",
      progressNotes: "Ưu tiên số 1 trong < 90 ngày vàng.",
      updatedAt: now,
    },
    {
      id: "rm-nghia",
      staffId: nghia?.id ?? "seed-nghia",
      staffName: nghia?.name ?? "ĐD Nghĩa",
      staffEmail: nghia?.email ?? "nghiadn.pk@pnt.edu.vn",
      trackGroup: "management-bhyt",
      trackLabel: "Định hướng Quản lý Điều dưỡng — Trụ cột Chất lượng & BHYT",
      hiddenGoal:
        "Nâng tầm từ giám sát/bắt lỗi BHYT sự vụ lên tư duy quản lý hệ thống & phòng ngừa sai sót; đồng hành tiếp nhận kinh nghiệm ĐD Tú Trang, chuẩn hóa SOP 1 trang hồ sơ KSK/Răng FPT HIS và liên thông dữ liệu với ĐD Hạnh.",
      currentStage: "Chặng 1: Khảo sát góc nhìn nguyên nhân gốc & định hướng 2026–2027",
      nextStepHint:
        "Ghi nhận phân tích lỗi gốc, mời tham gia ghi nhận kinh nghiệm từ anh/chị đi trước và chủ trì rà soát góc độ chuẩn hồ sơ/BHYT cho bộ hướng dẫn 1 trang Lầu 2.",
      forbiddenKeywords: ["quy hoạch", "lên chức", "quản lý kế thừa", "so sánh với Hạnh"],
      latestSurveyNotes: "",
      progressNotes: "Đang theo dõi giám sát hoạt động BHYT thông qua các lỗi sai sót.",
      updatedAt: now,
    },
    {
      id: "rm-hanh",
      staffId: hanh?.id ?? "seed-hanh",
      staffName: hanh?.name ?? "ĐD Hạnh",
      staffEmail: hanh?.email ?? "",
      trackGroup: "management-vtyt",
      trackLabel: "Định hướng Quản lý Dài hạn (2027) — Trụ cột VTYT Thủ thuật",
      hiddenGoal:
        "Phát triển chiến lược quản lý điều dưỡng dài hạn mục tiêu 2027 đi lên từ quản trị nhập/định mức VTYT thủ thuật; đồng hành tiếp nhận kinh nghiệm ĐD Tú Trang, chuẩn hóa VTYT cho Sản Phụ khoa/ECG và liên thông BHYT với ĐD Nghĩa.",
      currentStage: "Chặng 1: Khảo sát nút thắt VTYT thủ thuật & nguyện vọng 2026–2027",
      nextStepHint:
        "Khích lệ góc nhìn quản trị nguồn lực, mời tham gia tổng hợp kinh nghiệm vận hành và chủ trì bảng chuẩn VTYT/dụng cụ cho thủ thuật Lầu 2 (Sản, ECG).",
      forbiddenKeywords: ["lộ trình 2027", "quy hoạch quản lý", "chức danh", "so sánh với Nghĩa"],
      latestSurveyNotes: "",
      progressNotes: "Đang theo dõi hoạt động nhập vật tư y tế cho các thủ thuật.",
      updatedAt: now,
    },
    {
      id: "rm-floor2-sample",
      staffId: "floor2-group",
      staffName: "Nhóm Lầu 2 / KSK (Mẫu đa vị trí)",
      staffEmail: "",
      trackGroup: "floor2-multiskill",
      trackLabel: "Đa vị trí Lầu 2 / KSK (6 vị trí chuẩn)",
      hiddenGoal:
        "Xây dựng năng lực đa vị trí cho 6 vị trí Lầu 2/KSK (Mắt đo thị lực KSK, Răng ghi sơ đồ 32 răng FDI trên FPT HIS, Sản Phụ khoa PARA/chu kỳ kinh/phết TB CTC/HPV, Đo ECG tế nhị chống nhiễu, Đo Sinh hiệu nghỉ ngơi/tránh căng bàng quang/áo choàng trắng, Điều phối luồng KSK); lọc ngầm 1–2 hạt nhân đào tạo chéo.",
      currentStage: "Chặng 1: Khảo sát mức độ quen tay (1–4) & điểm ngại thực tế",
      nextStepHint:
        "Nếu nhiều mức 4 & sẵn lòng hỗ trợ → mời góp mẹo làm tờ hướng dẫn 1 trang & kèm nhẹ bạn mới. Nếu mức 1–2 → trấn an, hứa cấp SOP 1 trang & bám cặp lúc vắng khách.",
      forbiddenKeywords: ["ép xoay tua", "bắt buộc đa vị trí", "chỉ định tổ trưởng", "đánh giá yếu"],
      latestSurveyNotes: "",
      progressNotes: "Có thể tạo hồ sơ riêng cho từng điều dưỡng Lầu 2 ngay trong giao diện.",
      updatedAt: now,
    },
  ];
}

export async function loadRoadmapStore(): Promise<LocalRoadmapStore> {
  const client = getSheetsClient();
  if (!client) {
    return readLocalStore();
  }

  try {
    const [profilesRes, logsRes] = await Promise.all([
      client.sheets.spreadsheets.values
        .get({
          spreadsheetId: client.spreadsheetId,
          range: `${ROADMAP_SHEET_NAMES.roadmapProfiles}!A2:M`,
        })
        .catch(() => null),
      client.sheets.spreadsheets.values
        .get({
          spreadsheetId: client.spreadsheetId,
          range: `${ROADMAP_SHEET_NAMES.roadmapEmailLogs}!A2:Q`,
        })
        .catch(() => null),
    ]);

    if (!profilesRes && !logsRes) {
      return readLocalStore();
    }

    const profiles: RoadmapProfile[] = (profilesRes?.data.values ?? [])
      .filter((row) => row[0])
      .map((row) => ({
        id: String(row[0] ?? ""),
        staffId: String(row[1] ?? ""),
        staffName: String(row[2] ?? ""),
        staffEmail: String(row[3] ?? ""),
        trackGroup: (row[4] as RoadmapTrackGroup) || "custom",
        trackLabel: String(row[5] ?? ""),
        hiddenGoal: String(row[6] ?? ""),
        currentStage: String(row[7] ?? ""),
        nextStepHint: String(row[8] ?? ""),
        forbiddenKeywords: safeJsonParse<string[]>(row[9], []),
        latestSurveyNotes: String(row[10] ?? ""),
        progressNotes: String(row[11] ?? ""),
        updatedAt: String(row[12] ?? ""),
      }));

    const emailLogs: RoadmapEmailLog[] = (logsRes?.data.values ?? [])
      .filter((row) => row[0])
      .map((row) => ({
        id: String(row[0] ?? ""),
        profileId: String(row[1] ?? ""),
        staffId: String(row[2] ?? ""),
        staffName: String(row[3] ?? ""),
        staffEmail: String(row[4] ?? ""),
        mode: (row[5] as RoadmapEmailLog["mode"]) || "followup-guidance",
        status: (row[6] as RoadmapEmailLog["status"]) || "draft",
        subject: String(row[7] ?? ""),
        bodyText: String(row[8] ?? ""),
        advisorAnalysis: safeJsonParse<RoadmapAdvisorAnalysis | null>(row[9], null),
        leakWarnings: safeJsonParse<string[]>(row[10], []),
        sentBy: String(row[11] ?? ""),
        messageId: String(row[12] ?? ""),
        sentDeletedFromMailbox: String(row[13] ?? "").toLowerCase() === "true",
        mailboxPurgeNote: String(row[14] ?? ""),
        createdAt: String(row[15] ?? ""),
        sentAt: String(row[16] ?? ""),
      }));

    const local = readLocalStore();
    // Nếu sheet mới tạo còn trống thì ưu tiên dữ liệu local nếu có
    if (profiles.length === 0 && local.profiles.length > 0) {
      return local;
    }

    return { profiles, emailLogs };
  } catch (err) {
    console.warn("⚠️ [RoadmapStore] Lỗi đọc Google Sheets, dùng local fallback:", err);
    return readLocalStore();
  }
}

async function persistRoadmapProfiles(profiles: RoadmapProfile[]): Promise<void> {
  const local = readLocalStore();
  writeLocalStore({ ...local, profiles });

  const client = getSheetsClient();
  if (!client) return;

  const ready = await ensureSheetTab(
    ROADMAP_SHEET_NAMES.roadmapProfiles,
    ROADMAP_SHEET_HEADERS.roadmapProfiles,
  );
  if (!ready) return;

  const rows = profiles.map((p) => [
    p.id,
    p.staffId,
    p.staffName,
    p.staffEmail,
    p.trackGroup,
    p.trackLabel,
    p.hiddenGoal,
    p.currentStage,
    p.nextStepHint,
    JSON.stringify(p.forbiddenKeywords),
    p.latestSurveyNotes,
    p.progressNotes,
    p.updatedAt,
  ]);

  try {
    await client.sheets.spreadsheets.values.clear({
      spreadsheetId: client.spreadsheetId,
      range: `${ROADMAP_SHEET_NAMES.roadmapProfiles}!A2:M`,
    });
    if (rows.length > 0) {
      await client.sheets.spreadsheets.values.update({
        spreadsheetId: client.spreadsheetId,
        range: `${ROADMAP_SHEET_NAMES.roadmapProfiles}!A2`,
        valueInputOption: "RAW",
        requestBody: { values: rows },
      });
    }
  } catch (err) {
    console.warn("⚠️ [RoadmapStore] Không thể đồng bộ roadmap_profiles lên Sheets:", err);
  }
}

async function persistRoadmapEmailLogs(emailLogs: RoadmapEmailLog[]): Promise<void> {
  const local = readLocalStore();
  writeLocalStore({ ...local, emailLogs });

  const client = getSheetsClient();
  if (!client) return;

  const ready = await ensureSheetTab(
    ROADMAP_SHEET_NAMES.roadmapEmailLogs,
    ROADMAP_SHEET_HEADERS.roadmapEmailLogs,
  );
  if (!ready) return;

  const rows = emailLogs.map((log) => [
    log.id,
    log.profileId,
    log.staffId,
    log.staffName,
    log.staffEmail,
    log.mode,
    log.status,
    log.subject,
    log.bodyText,
    JSON.stringify(log.advisorAnalysis),
    JSON.stringify(log.leakWarnings),
    log.sentBy,
    log.messageId,
    String(log.sentDeletedFromMailbox),
    log.mailboxPurgeNote,
    log.createdAt,
    log.sentAt,
  ]);

  try {
    await client.sheets.spreadsheets.values.clear({
      spreadsheetId: client.spreadsheetId,
      range: `${ROADMAP_SHEET_NAMES.roadmapEmailLogs}!A2:Q`,
    });
    if (rows.length > 0) {
      await client.sheets.spreadsheets.values.update({
        spreadsheetId: client.spreadsheetId,
        range: `${ROADMAP_SHEET_NAMES.roadmapEmailLogs}!A2`,
        valueInputOption: "RAW",
        requestBody: { values: rows },
      });
    }
  } catch (err) {
    console.warn("⚠️ [RoadmapStore] Không thể đồng bộ roadmap_email_logs lên Sheets:", err);
  }
}

export async function upsertRoadmapProfile(
  input: Omit<RoadmapProfile, "updatedAt"> & { updatedAt?: string },
): Promise<RoadmapProfile> {
  const store = await loadRoadmapStore();
  const next: RoadmapProfile = {
    ...input,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };
  const idx = store.profiles.findIndex((p) => p.id === next.id);
  const profiles = [...store.profiles];
  if (idx >= 0) {
    profiles[idx] = next;
  } else {
    profiles.push(next);
  }
  await persistRoadmapProfiles(profiles);
  return next;
}

export async function appendRoadmapEmailLog(log: RoadmapEmailLog): Promise<RoadmapEmailLog> {
  const store = await loadRoadmapStore();
  const emailLogs = [log, ...store.emailLogs.filter((item) => item.id !== log.id)].slice(0, 200);
  await persistRoadmapEmailLogs(emailLogs);
  return log;
}

function buildSurveyDigest(
  staffId: string,
  competency: Awaited<ReturnType<typeof loadCompetencyStore>>,
): StaffSurveyDigest {
  const staffSummaries = competency.summaries
    .filter((s) => s.staffId === staffId)
    .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
  const staffResponses = competency.responses
    .filter((r) => r.staffId === staffId)
    .sort((a, b) => (b.answeredAt || "").localeCompare(a.answeredAt || ""));
  const staffSurveys = competency.surveys.filter(
    (s) => s.staffId === staffId && s.status === "completed",
  );

  const latestSummary = staffSummaries[0];
  const recentLines = staffResponses.slice(0, 6).map(
    (r) => `[Tuần ${r.weekKey} | ${r.domainCode} | Mức ${r.bennerLevel}] Chọn phương án ${r.selectedOptionId}`,
  );

  return {
    completedSurveysCount: staffSurveys.length || staffSummaries.length,
    latestWeekKey: latestSummary?.weekKey ?? staffResponses[0]?.weekKey ?? null,
    latestCompletedAt: latestSummary?.completedAt ?? staffResponses[0]?.answeredAt ?? null,
    weakDomains: latestSummary?.weakDomains ?? [],
    aiInsightManager: latestSummary?.aiInsightManager ?? "",
    recentAnswersSummary: recentLines.join("\n"),
  };
}

export async function getRoadmapDashboardData(): Promise<{
  profiles: RoadmapProfileView[];
  staffList: Array<{ id: string; name: string; email: string; code: string; active: boolean }>;
}> {
  const [appData, competency, rawStore] = await Promise.all([
    getAppData(),
    loadCompetencyStore(),
    loadRoadmapStore(),
  ]);

  let profiles = rawStore.profiles;
  if (profiles.length === 0) {
    profiles = buildDefaultSeedProfiles(appData.staff);
    await persistRoadmapProfiles(profiles);
  }

  const views: RoadmapProfileView[] = profiles.map((p) => ({
    ...p,
    surveyDigest: buildSurveyDigest(p.staffId, competency),
    recentLogs: rawStore.emailLogs
      .filter((log) => log.profileId === p.id)
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .slice(0, 10),
  }));

  const staffList = appData.staff
    .filter((s) => s.active)
    .map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email ?? "",
      code: s.code,
      active: s.active,
    }));

  return { profiles: views, staffList };
}
