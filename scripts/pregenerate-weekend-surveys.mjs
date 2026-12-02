/**
 * [QWEN3] Kịch bản tự động tối Thứ 6 cho Khảo sát Năng lực cuối tuần:
 * - Pha 1 (16:45 Thứ 6, --mode=pregenerate): Sinh sẵn bộ 25 câu hỏi cá nhân hóa cho toàn bộ điều dưỡng.
 * - Pha 2 (17:00 Thứ 6, --mode=review-email): Đảm bảo 100% bộ đề đã sẵn sàng và gửi email nhắc duyệt
 *   tới tienmed@gmail.com kèm link mở nhanh màn hình Xem trước & Gắn cờ (/phat-trien).
 * - Hỗ trợ --dry-run để kiểm thử luồng mà không gọi API ghi hoặc gửi email thật.
 */
import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";

const DEFAULT_REVIEW_RECIPIENT = "tienmed@gmail.com";

function loadEnvFiles() {
  for (const filename of [".env.local", "email.env"]) {
    const envPath = path.join(process.cwd(), filename);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function getIsoWeekNumber(weekKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date();
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildReviewReminderHtml({ baseUrl, weekKey, totalProcessed, createdCount, results }) {
  const isoWeek = getIsoWeekNumber(weekKey);
  const isEvenWeek = isoWeek % 2 === 0;
  const strategicLabel = isEvenWeek
    ? "Tuần chẵn — Câu hỏi Định hướng phát triển nghề nghiệp (5 lộ trình)"
    : "Tuần lẻ — Câu hỏi Mức độ sẵn sàng mở rộng dịch vụ / Bệnh viện (thang 1–5)";
  const reviewUrl = `${baseUrl}/phat-trien`;
  const readyRows = (Array.isArray(results) ? results : [])
    .slice(0, 30)
    .map((item) => {
      const badge =
        item.status === "created"
          ? '<span style="background:#ccfbf1;color:#0f766e;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;">Mới sinh</span>'
          : '<span style="background:#f1f5f9;color:#475569;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;">Đã sẵn sàng</span>';
      return `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">${escapeHtml(item.staffName)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569;">${escapeHtml(item.generatedBy || "chuẩn hóa")}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${badge}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:20px 24px;color:#ffffff;">
      <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Nhắc duyệt bộ khảo sát cuối tuần</p>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;">Bộ khảo sát cá nhân hóa tuần ${escapeHtml(weekKey)} đã sẵn sàng rà soát</h1>
    </div>

    <div style="padding:20px 24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
        Kính chào BS. Tiến,<br/>
        Hệ thống đã tự động sinh sẵn <strong>${totalProcessed} bộ khảo sát cá nhân hóa</strong> (mỗi bộ <strong>25 câu</strong> = 24 câu năng lực Benner + 1 câu chiến lược xen kẽ) để anh rà soát, gắn cờ hoặc sinh lại câu chưa ưng ý trước khi cổng khảo sát tự động mở vào <strong>07:00 sáng Thứ 7</strong>.
      </p>

      <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
        <p style="margin:0 0 6px;font-size:13px;color:#0f766e;font-weight:700;">Tóm tắt kỳ tuần ${escapeHtml(weekKey)} (Tuần ISO ${isoWeek})</p>
        <p style="margin:0 0 4px;font-size:13px;color:#1e293b;">• Tổng bộ đề đã sẵn sàng: <strong>${totalProcessed}</strong> điều dưỡng (tạo mới đợt này: <strong>${createdCount}</strong>)</p>
        <p style="margin:0;font-size:13px;color:#1e293b;">• Câu chiến lược lồng ghép tuần này: <strong>${escapeHtml(strategicLabel)}</strong></p>
      </div>

      <div style="text-align:center;margin:20px 0;">
        <a href="${escapeHtml(reviewUrl)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:12px;">
          Mở màn hình Xem trước &amp; Duyệt bộ câu hỏi →
        </a>
        <p style="margin:8px 0 0;font-size:12px;color:#64748b;">
          Chọn tab <strong>"Xem trước &amp; Gắn cờ câu hỏi"</strong> trên trang Quản trị Phát triển Đội ngũ.
        </p>
      </div>

      ${
        readyRows
          ? `<table style="width:100%;border-collapse:collapse;margin-top:16px;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Điều dưỡng</th>
            <th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Nguồn sinh</th>
            <th style="padding:8px 10px;text-align:right;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Trạng thái</th>
          </tr>
        </thead>
        <tbody>${readyRows}</tbody>
      </table>`
          : ""
      }

      <p style="margin:18px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
        Email nhắc tự động lúc 17:00 Thứ 6 hằng tuần từ hệ thống NurseFlow.<br/>
        Cổng khảo sát điều dưỡng sẽ mở từ <strong>07:00 Thứ 7 đến 23:59 Chủ nhật</strong> (giờ Việt Nam).
      </p>
    </div>
  </div>
</body>
</html>`;
}

async function callPregenerate(baseUrl, token) {
  const url = `${baseUrl}/api/competency/pregenerate`;
  console.log(`[CompetencyCron] Đang đồng bộ / sinh sẵn bộ khảo sát cá nhân hóa qua ${url}...`);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ force: false }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Lỗi HTTP ${res.status}: ${JSON.stringify(data)}`);
  }

  console.log(
    `[CompetencyCron] Hoàn tất tuần ${data.weekKey}: đã xử lý ${data.totalProcessed} điều dưỡng (tạo mới ${data.createdCount}).`,
  );
  return data;
}

async function sendReviewReminderEmail({ baseUrl, data }) {
  const recipient = (process.env.SURVEY_REVIEW_EMAIL || DEFAULT_REVIEW_RECIPIENT).trim();
  const smtpUser = process.env.SMTP_USER_NV || process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS_NV || process.env.SMTP_PASS;
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!smtpUser || !smtpPass) {
    throw new Error("Thiếu SMTP_USER_NV hoặc SMTP_PASS_NV trong .env.local / email.env.");
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  const html = buildReviewReminderHtml({
    baseUrl,
    weekKey: data.weekKey,
    totalProcessed: data.totalProcessed ?? 0,
    createdCount: data.createdCount ?? 0,
    results: data.results || [],
  });

  const subject = `[NurseFlow] Nhắc duyệt bộ khảo sát cuối tuần ${data.weekKey} (${data.totalProcessed ?? 0} bộ đề đã sẵn sàng)`;

  const info = await transporter.sendMail({
    from: `"NurseFlow Điều Phối" <${smtpUser}>`,
    to: recipient,
    subject,
    html,
  });

  console.log(`[CompetencyCron] Đã gửi email nhắc duyệt tới ${recipient} (messageId: ${info.messageId}).`);
}

async function main() {
  loadEnvFiles();
  const args = process.argv.slice(2);
  const modeArg = args.find((a) => a.startsWith("--mode="))?.split("=")[1] || "all";
  const isDryRun = args.includes("--dry-run");

  const baseUrl = (
    process.env.NURSEFLOW_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "https://nurse-scheduler-flax.vercel.app"
  ).replace(/\/$/, "");
  const token =
    process.env.CRON_SECRET || process.env.AI_API_TOKEN || process.env.AUTH_SECRET || "";

  if (isDryRun) {
    const mockData = {
      weekKey: "2026-11-30",
      totalProcessed: 18,
      createdCount: 18,
      results: [
        { staffName: "Nguyễn Thị Minh Thư", status: "created", generatedBy: "qwen-local-hybrid" },
      ],
    };
    const html = buildReviewReminderHtml({
      baseUrl,
      weekKey: mockData.weekKey,
      totalProcessed: mockData.totalProcessed,
      createdCount: mockData.createdCount,
      results: mockData.results,
    });
    console.log(
      JSON.stringify(
        {
          ok: true,
          dryRun: true,
          mode: modeArg,
          baseUrl,
          hasToken: Boolean(token),
          recipient: (process.env.SURVEY_REVIEW_EMAIL || DEFAULT_REVIEW_RECIPIENT).trim(),
          hasSmtpUser: Boolean(process.env.SMTP_USER_NV || process.env.SMTP_USER),
          htmlLength: html.length,
        },
        null,
        2,
      ),
    );
    return;
  }

  const data = await callPregenerate(baseUrl, token);

  if (modeArg === "review-email" || modeArg === "all") {
    await sendReviewReminderEmail({ baseUrl, data });
  }
}

main().catch((err) => {
  console.error("[CompetencyCron] Lỗi ngoài ý muốn:", err);
  process.exit(1);
});
