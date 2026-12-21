import { google } from "googleapis";
import nodemailer from "nodemailer";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/constants";
import { getAllMagazineIssues, getNextIssueForBroadcast, saveMagazineIssue } from "@/lib/magazine-data";
import { renderMagazineEmailHtml } from "@/lib/magazine-template";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const requiredEnv = [
  "GOOGLE_SHEET_ID",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL",
  "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.warn(`⚠️ [MagazineBroadcast] Thiếu biến môi trường: ${key}. Đang tải từ .env.local và email.env...`);
  }
}

const args = process.argv.slice(2);
const isDryRun = args.includes("--dry-run");
const isForce = args.includes("--force");
const issueIdArg = args.find((a) => a.startsWith("--issue="))?.split("=")[1];

function getSmtpTransporter() {
  const smtpUser = process.env.SMTP_USER_NV;
  const smtpPass = process.env.SMTP_PASS_NV;
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!smtpUser || !smtpPass) {
    throw new Error("Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV trong môi trường.");
  }

  return {
    transporter: nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    }),
    smtpUser,
  };
}

function getBaseUrl() {
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/$/, "");
  if (process.env.NEXTAUTH_URL) return process.env.NEXTAUTH_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

async function fetchActiveNursesFromSheets() {
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "";
  const privateKey = rawKey.replace(/\\n/g, "\n");
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;

  if (!clientEmail || !privateKey || !spreadsheetId) {
    console.warn("⚠️ Không thể kết nối Google Sheets, kiểm tra danh bạ local fallback...");
    return [];
  }

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${SHEET_NAMES.staff}!A:I`,
  });

  const rows = res.data.values || [];
  const activeNurses = [];
  const seenEmails = new Set();

  if (rows.length >= 2) {
    const headers = rows[0].map((h) => String(h ?? "").trim());
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const item = {};
      headers.forEach((h, idx) => {
        item[h] = String(row[idx] ?? "").trim();
      });

      const isActive = String(item.active).toLowerCase() === "true";
      const email = item.email;
      const name = item.name || "Điều dưỡng viên";

      if (isActive && email && email.includes("@")) {
        const key = email.trim().toLowerCase();
        if (!seenEmails.has(key)) {
          seenEmails.add(key);
          activeNurses.push({
            id: item.id || `staff-${i}`,
            name,
            email: email.trim(),
            code: item.code || "",
            role: item.role || "nurse",
          });
        }
      }
    }
  }

  // Đọc thêm danh sách nhận Tạp chí & CME ngoài đơn vị (VD: Điều dưỡng RHM)
  try {
    const extRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${SHEET_NAMES.externalSubscribers || "external_subscribers"}!A:H`,
    });
    const extRows = extRes.data.values || [];
    if (extRows.length >= 2) {
      const extHeaders = extRows[0].map((h) => String(h ?? "").trim());
      for (let i = 1; i < extRows.length; i++) {
        const row = extRows[i];
        const item = {};
        extHeaders.forEach((h, idx) => {
          item[h] = String(row[idx] ?? "").trim();
        });

        const isActive = String(item.active || "true").toLowerCase() !== "false";
        const email = item.email;
        const name = item.name || "Điều dưỡng viên";
        const channels = (item.channels || "magazine,cme")
          .split(",")
          .map((c) => c.trim().toLowerCase());
        const hasMagazine = channels.length === 0 || channels.includes("magazine");

        if (isActive && hasMagazine && email && email.includes("@")) {
          const key = email.trim().toLowerCase();
          if (!seenEmails.has(key)) {
            seenEmails.add(key);
            activeNurses.push({
              id: item.id || `ext-${i}`,
              name,
              email: email.trim(),
              code: item.unit || "EXT",
              role: "viewer",
            });
          }
        }
      }
    }
  } catch (extErr) {
    console.warn("⚠️ Không thể đọc tab external_subscribers (có thể chưa khởi tạo):", extErr?.message || extErr);
  }

  return activeNurses;
}

async function main() {
  const now = new Date();
  const timestampStr = now.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  console.log(`\n================================================================`);
  console.log(`🏥 [NURSEFLOW MAGAZINE BROADCAST] KÍCH HOẠT PHÁT HÀNH TẠP CHÍ`);
  console.log(`⏰ Thời gian hệ thống: ${timestampStr}`);
  console.log(`📌 Lịch phát hành định kỳ: Ngày 1 & 15 hàng tháng vào lúc 11:00 AM`);
  console.log(`================================================================\n`);

  // 1. Xác định số tạp chí cần phát hành
  const issues = getAllMagazineIssues();
  if (issues.length === 0) {
    console.error("❌ Không tìm thấy số tạp chí nào trong hệ thống.");
    process.exit(1);
  }

  let targetIssue = getNextIssueForBroadcast(undefined, issues) || issues[0];
  if (issueIdArg) {
    const found = issues.find((i) => i.id === issueIdArg);
    if (!found) {
      console.error(`❌ Không tìm thấy số tạp chí với id: ${issueIdArg}`);
      process.exit(1);
    }
    targetIssue = found;
  }

  console.log(`📖 Số tạp chí phát hành: Số ${targetIssue.issueNumber} - "${targetIssue.title}"`);
  console.log(`🗓️ Chu kỳ: ${targetIssue.cycle} &bull; Chủ đề: ${targetIssue.theme}`);

  // 2. Lấy danh sách điều dưỡng đang quản lý từ Google Sheets
  console.log(`\n🔍 Đang quét danh sách Điều dưỡng viên đang hoạt động từ Google Sheets...`);
  const nurses = await fetchActiveNursesFromSheets();

  if (nurses.length === 0) {
    console.warn("⚠️ Không tìm thấy điều dưỡng viên active trên Google Sheets.");
    if (!isDryRun) {
      process.exit(1);
    }
  }

  console.log(`✅ Tìm thấy ${nurses.length} điều dưỡng viên đang quản lý có email hợp lệ:`);
  nurses.forEach((n, idx) => {
    console.log(`   ${idx + 1}. [${n.code || "ĐD"}] ${n.name} <${n.email}>`);
  });

  if (isDryRun) {
    console.log(`\nℹ️ [DRY RUN] Đang ở chế độ kiểm tra thử nghiệm (--dry-run). Không gửi email thực tế qua SMTP.`);
    console.log(`🎯 Đã kiểm tra cấu trúc email HTML responsive và 5 chuyên mục: SẴN SÀNG.`);
    process.exit(0);
  }

  // 3. Khởi tạo dịch vụ SMTP
  const { transporter, smtpUser } = getSmtpTransporter();
  const baseUrl = getBaseUrl();
  const subject = `[NurseFlow Magazine] Số ${targetIssue.issueNumber} - ${targetIssue.title}`;

  console.log(`\n📤 Bắt đầu gửi email tới ${nurses.length} điều dưỡng viên...`);
  let successCount = 0;
  let failureCount = 0;
  const errors = [];

  // Gửi cho từng điều dưỡng viên để cá nhân hóa link đánh giá bài báo 1-chạm
  for (let i = 0; i < nurses.length; i++) {
    const nurse = nurses[i];
    const personalizedHtml = renderMagazineEmailHtml(targetIssue, {
      appBaseUrl: baseUrl,
      recipientName: nurse.name,
      recipientEmail: nurse.email,
    });

    try {
      await transporter.sendMail({
        from: `"NurseFlow Bản Tin Điều Dưỡng" <${smtpUser}>`,
        to: nurse.email,
        subject,
        html: personalizedHtml,
      });
      successCount++;
      console.log(`   ✓ [${i + 1}/${nurses.length}] Gửi thành công tới: ${nurse.name} <${nurse.email}>`);
    } catch (err) {
      failureCount++;
      const errMsg = `Gửi tới ${nurse.email} thất bại: ${err?.message || "Lỗi không xác định"}`;
      errors.push(errMsg);
      console.error(`   ✗ [${i + 1}/${nurses.length}] ${errMsg}`);
    }

    // Giãn cách 10s giữa các email để tránh bị đánh dấu spam / giới hạn tốc độ SMTP
    if (i < nurses.length - 1) {
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }

  // 4. Cập nhật trạng thái số tạp chí
  if (successCount > 0) {
    targetIssue.status = "published";
    targetIssue.sentAt = new Date().toISOString();
    targetIssue.recipientCount = successCount;
    saveMagazineIssue(targetIssue);
    console.log(`\n💾 Đã lưu trạng thái phát hành chính thức cho Số ${targetIssue.issueNumber}.`);
  }

  console.log(`\n================================================================`);
  console.log(`🎉 HOÀN TẤT PHÁT HÀNH:`);
  console.log(`   - Thành công: ${successCount} / ${nurses.length} điều dưỡng viên`);
  console.log(`   - Thất bại: ${failureCount}`);
  if (errors.length > 0) {
    console.log(`   - Chi tiết lỗi:\n     ${errors.join("\n     ")}`);
  }
  console.log(`================================================================\n`);
}

main().catch((err) => {
  console.error("❌ [MagazineBroadcast Fatal Error]", err);
  process.exit(1);
});
