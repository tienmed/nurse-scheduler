import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { google } from "googleapis";
import nodemailer from "nodemailer";

/**
 * Script gửi Thư mời xác thực tự nguyện tham gia Dự án Điều dưỡng 2027 (định danh từng email)
 * và lưu trực tiếp bản ghi vào tab `project_consents` trên Google Sheets.
 *
 * Cách dùng:
 *   node --env-file=.env.local scripts/email-project-invite.mjs --preview
 *   node --env-file=.env.local scripts/email-project-invite.mjs --to=bstien@pnt.edu.vn
 *   node --env-file=.env.local scripts/email-project-invite.mjs --sync-and-send
 */

const TAB_NAME = "project_consents";
const HEADERS = [
  "id",
  "email",
  "unit",
  "positionLabel",
  "sourceType",
  "token",
  "status",
  "channels",
  "invitedAt",
  "confirmedAt",
  "withdrawnAt",
  "updatedAt",
];

function requiredEnv(name) {
  const value = (process.env[name] || "").trim();
  if (!value) {
    throw new Error(`Thiếu biến môi trường bắt buộc: ${name}`);
  }
  return value;
}

function nowVietnamIso() {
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
  const get = (t) => parts.find((p) => p.type === t)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}+07:00`;
}

function createConsentToken(email, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(`nurseflow:project-consent-2027:${email.trim().toLowerCase()}`)
    .digest("hex");
}

function resolveBaseUrl(useLocal = false) {
  if (useLocal) {
    return "http://localhost:3000";
  }
  const raw = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "https://nurse-scheduler-flax.vercel.app"
  ).trim();
  return raw.replace(/\/+$/, "");
}

function buildHtml(verifyUrl, deadlineText = "07/12/2026") {
  const templatePath = path.join(
    process.cwd(),
    "docs",
    "detai-dieuduong-2027",
    "email_moi_tham_gia_dieu_duong_mobile.html",
  );
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Không tìm thấy mẫu HTML email tại ${templatePath}`);
  }
  let html = fs.readFileSync(templatePath, "utf8");
  html = html.replaceAll("[CẦN BỔ SUNG: URL_XAC_THUC_TU_NGUYEN]", verifyUrl);
  html = html.replaceAll("[CẦN BỔ SUNG: ngày/tháng/2026]", deadlineText);
  if (deadlineText && deadlineText !== "07/12/2026") {
    html = html.replaceAll("07/12/2026", deadlineText);
  }
  return html;
}

async function getSheetsClient() {
  const email = requiredEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const key = requiredEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY").replace(/\\n/g, "\n");
  const spreadsheetId = requiredEnv("GOOGLE_SHEET_ID");
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return {
    sheets: google.sheets({ version: "v4", auth }),
    spreadsheetId,
  };
}

async function ensureTab(sheets, spreadsheetId) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existing = new Set((meta.data.sheets || []).map((s) => s.properties?.title));
  if (!existing.has(TAB_NAME)) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: TAB_NAME } } }] },
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${TAB_NAME}!A1`,
      valueInputOption: "RAW",
      requestBody: { values: [HEADERS] },
    });
  }
}

async function readSheetRows(sheets, spreadsheetId, tabName) {
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${tabName}!A1:Z`,
    });
    const rows = res.data.values || [];
    if (rows.length <= 1) return [];
    const headers = rows[0].map((c) => `${c}`.trim());
    return rows.slice(1).map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = `${row[i] ?? ""}`.trim();
      });
      return obj;
    });
  } catch {
    return [];
  }
}

async function main() {
  const args = process.argv.slice(2);
  const isPreview = args.includes("--preview");
  const useLocal = args.includes("--local");
  const syncAndSend = args.includes("--sync-and-send");
  const competencyOnly = args.includes("--competency-only");
  const toArg = args.find((a) => a.startsWith("--to="));
  const singleTo = toArg ? toArg.slice("--to=".length).trim().toLowerCase() : "";
  const deadlineArg = args.find((a) => a.startsWith("--deadline="));
  const deadlineText = deadlineArg ? deadlineArg.slice("--deadline=".length).trim() : "07/12/2026";

  const authSecret = requiredEnv("AUTH_SECRET");
  const baseUrl = resolveBaseUrl(useLocal);
  const { sheets, spreadsheetId } = await getSheetsClient();
  await ensureTab(sheets, spreadsheetId);

  const [staffRows, extRows, posRows, existingConsents] = await Promise.all([
    readSheetRows(sheets, spreadsheetId, "staff"),
    readSheetRows(sheets, spreadsheetId, "external_subscribers"),
    readSheetRows(sheets, spreadsheetId, "positions"),
    readSheetRows(sheets, spreadsheetId, TAB_NAME),
  ]);

  const posMap = new Map(posRows.map((p) => [p.id, p.name]));
  const consentByEmail = new Map();
  for (const r of existingConsents) {
    const em = (r.email || "").toLowerCase();
    if (em) consentByEmail.set(em, r);
  }

  const now = nowVietnamIso();

  // Gom danh sách ứng viên từ staff + external_subscribers
  const candidates = new Map();
  for (const s of staffRows) {
    const active = `${s.active}`.toLowerCase() !== "false";
    const em = (s.email || "").toLowerCase();
    if (!active || !em.includes("@")) continue;
    const posNames = (s.positionIds || "")
      .split(",")
      .map((id) => posMap.get(id.trim()))
      .filter(Boolean)
      .join(", ");
    candidates.set(em, {
      email: em,
      unit: "Phòng khám Đa khoa",
      positionLabel: posNames || "Điều dưỡng Phòng khám",
      sourceType: "staff",
    });
  }

  for (const e of extRows) {
    const active = `${e.active}`.toLowerCase() !== "false";
    const em = (e.email || "").toLowerCase();
    if (!active || !em.includes("@") || candidates.has(em)) continue;
    if (competencyOnly) {
      const channels = (e.channels || "")
        .split(",")
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      if (!channels.includes("competency")) continue;
    }
    candidates.set(em, {
      email: em,
      unit: e.unit || "Đơn vị thuộc Trường",
      positionLabel: e.notes || `Điều dưỡng (${e.unit || "Trường"})`,
      sourceType: "external",
    });
  }

  if (singleTo) {
    if (!candidates.has(singleTo)) {
      candidates.set(singleTo, {
        email: singleTo,
        unit: "Trường ĐHYK Phạm Ngọc Thạch",
        positionLabel: "Thử nghiệm xác thực",
        sourceType: "manual",
      });
    }
  }

  // Upsert vào map consentByEmail
  const targetsToSend = [];
  const iterEmails = singleTo ? [singleTo] : Array.from(candidates.keys());

  for (const em of iterEmails) {
    const cand = candidates.get(em);
    const token = createConsentToken(em, authSecret);
    const old = consentByEmail.get(em);
    const merged = {
      id: old?.id || `consent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email: em,
      unit: old?.unit || cand?.unit || "Phòng khám",
      positionLabel: old?.positionLabel || cand?.positionLabel || "",
      sourceType: old?.sourceType || cand?.sourceType || "manual",
      token,
      status: old?.status || "invited",
      channels: old?.channels || "magazine,competency,roadmap",
      invitedAt: old?.invitedAt || "",
      confirmedAt: old?.confirmedAt || "",
      withdrawnAt: old?.withdrawnAt || "",
      updatedAt: now,
    };
    consentByEmail.set(em, merged);

    if (singleTo || merged.status === "invited") {
      targetsToSend.push(merged);
    }
  }

  if (isPreview || (!singleTo && !syncAndSend)) {
    console.log(`=== PREVIEW (${targetsToSend.length} người nhận dự kiến) ===`);
    for (const t of targetsToSend) {
      console.log(`- ${t.email} [${t.unit}] (${t.status}) -> ${baseUrl}/xac-nhan-tham-gia?token=${t.token}`);
    }
    console.log("Gợi ý: Thêm --to=bstien@pnt.edu.vn để gửi thử 1 người, hoặc --sync-and-send để gửi toàn bộ.");
    return;
  }

  const smtpUser = requiredEnv("SMTP_USER_NV");
  const smtpPass = requiredEnv("SMTP_PASS_NV");
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: smtpUser, pass: smtpPass },
  });

  let sent = 0;
  let failed = 0;
  for (let i = 0; i < targetsToSend.length; i++) {
    const t = targetsToSend[i];
    const verifyUrl = `${baseUrl}/xac-nhan-tham-gia?token=${t.token}`;
    const html = buildHtml(verifyUrl, deadlineText);
    const prefix = singleTo ? "[THỬ NGHIỆM] " : "";
    const subject = `${prefix}Thư mời tham gia Dự án phát triển năng lực nghề nghiệp Điều dưỡng (Phòng khám – Trường – Bệnh viện)`;

    try {
      await transporter.sendMail({
        from: `"Phòng KHNV - Đào tạo - Điều dưỡng" <${smtpUser}>`,
        to: t.email,
        replyTo: "bstien@pnt.edu.vn",
        subject,
        html,
      });
      t.invitedAt = nowVietnamIso();
      t.updatedAt = t.invitedAt;
      consentByEmail.set(t.email, t);
      sent++;
      console.log(`✅ [${i + 1}/${targetsToSend.length}] Đã gửi tới ${t.email}`);
    } catch (sendErr) {
      failed++;
      console.error(`❌ [${i + 1}/${targetsToSend.length}] Gửi tới ${t.email} thất bại:`, sendErr?.message || sendErr);
    }

    // Giãn cách 10s giữa các email để tránh bị đánh dấu spam / giới hạn tốc độ SMTP
    if (i < targetsToSend.length - 1) {
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }

  // Ghi toàn bộ danh sách đã đồng bộ trở lại Google Sheet tab project_consents
  const allRows = [
    HEADERS,
    ...Array.from(consentByEmail.values()).map((r) => HEADERS.map((h) => r[h] ?? "")),
  ];

  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${TAB_NAME}!A1:L`,
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${TAB_NAME}!A1`,
    valueInputOption: "RAW",
    requestBody: { values: allRows },
  });

  console.log(`🎉 Hoàn tất: đã gửi ${sent}/${targetsToSend.length} email (lỗi: ${failed}) và cập nhật tab ${TAB_NAME} trên Google Sheets.`);
}

main().catch((err) => {
  console.error("❌ Lỗi thực thi email-project-invite:", err);
  process.exit(1);
});
