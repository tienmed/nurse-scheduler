/**
 * [QWEN3] Kịch bản tự động 20:00 Chủ Nhật hằng tuần (Local Windows Task Scheduler):
 * Chạy trực tiếp `runSundaySurveyPushReminders` qua `scripts/register-alias.mjs`
 * để gửi PWA Web Push tới điện thoại cá nhân của điều dưỡng còn bài khảo sát chưa hoàn thành.
 * Tuyệt đối KHÔNG gửi email.
 * Hỗ trợ: --dry-run, --week=YYYY-MM-DD, --email=abc@example.com
 */
import fs from "node:fs";
import path from "node:path";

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

async function main() {
  loadEnvFiles();
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const weekKey = args.find((a) => a.startsWith("--week="))?.split("=")[1]?.trim();
  const targetEmail = args.find((a) => a.startsWith("--email="))?.split("=")[1]?.trim();

  const { runSundaySurveyPushReminders } = await import("@/lib/push-service");
  console.log(
    `[SurveySundayPush] Bắt đầu kiểm tra & gửi PWA Web Push (dryRun=${dryRun}${weekKey ? `, week=${weekKey}` : ""}${targetEmail ? `, email=${targetEmail}` : ""})`,
  );

  const result = await runSundaySurveyPushReminders({
    weekKey,
    dryRun,
    targetEmail,
  });

  console.log("[SurveySundayPush] Kết quả:", JSON.stringify(result, null, 2));
  if (!result.success) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[SurveySundayPush] Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
