/**
 * [QWEN3] Kịch bản tự động 07:00 sáng Thứ Bảy hằng tuần (Local Windows Task Scheduler):
 * Gọi endpoint POST /api/cron/survey-saturday-invite với CRON_SECRET từ .env.local
 * để gửi email mời khảo sát cuối tuần theo 3 nhóm đồng thuận kèm link HMAC-SHA256.
 * Hỗ trợ: --dry-run, --week=YYYY-MM-DD, --exclude-declined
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
  const excludeDeclined = args.includes("--exclude-declined");
  const weekArg = args.find((a) => a.startsWith("--week="))?.split("=")[1]?.trim();

  const baseUrl = (
    process.env.NURSEFLOW_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "https://nurse-scheduler-flax.vercel.app"
  ).replace(/\/+$/, "");

  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) {
    throw new Error("Thiếu biến môi trường CRON_SECRET trong .env.local.");
  }

  const endpoint = `${baseUrl}/api/cron/survey-saturday-invite`;
  const payload = {
    dryRun,
    includeDeclined: !excludeDeclined,
    ...(weekArg ? { weekKey: weekArg } : {}),
  };

  console.log(`[SurveySaturdayInvite] POST ${endpoint} (dryRun=${dryRun})`);
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cronSecret}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(65_000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
  }

  console.log("[SurveySaturdayInvite] Hoàn tất:", JSON.stringify(data));
}

main().catch((err) => {
  console.error("[SurveySaturdayInvite] Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
