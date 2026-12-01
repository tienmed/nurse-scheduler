/**
 * [QWEN3] Kịch bản tự động sinh sẵn bộ 24 câu hỏi khảo sát cuối tuần vào tối Thứ 6 (21:00 giờ VN).
 * Chạy qua Windows Task Scheduler (run-pregenerate-surveys.bat) hoặc cron thủ công.
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvFile() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadEnvFile();
  const baseUrl = (
    process.env.NURSEFLOW_BASE_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const token = process.env.CRON_SECRET || process.env.AI_API_TOKEN || "";

  const url = `${baseUrl}/api/competency/pregenerate`;
  console.log(`[CompetencyCron] Đang sinh sẵn bộ khảo sát cuối tuần qua ${url}...`);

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
    console.error("[CompetencyCron] Lỗi HTTP:", res.status, data);
    process.exit(1);
  }

  console.log(
    `[CompetencyCron] Hoàn tất tuần ${data.weekKey}: đã xử lý ${data.totalProcessed} điều dưỡng (tạo mới ${data.createdCount}).`,
  );
}

main().catch((err) => {
  console.error("[CompetencyCron] Lỗi ngoài ý muốn:", err);
  process.exit(1);
});
