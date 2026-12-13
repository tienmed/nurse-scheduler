/**
 * [QWEN3] Đồng bộ & Truy hồi Nhật ký Đề án theo tuần lên Google Sheets
 * và xuất bản hồ sơ minh chứng (.md + .doc chuẩn A4) vào `docs/detai-dieuduong-2027/nhat-ky-tuan/`.
 *
 * Cách chạy:
 *   node --import ./scripts/register-alias.mjs scripts/sync-project-journals.mjs
 *   node --import ./scripts/register-alias.mjs scripts/sync-project-journals.mjs --weeks=2026-11-30,2026-12-07
 *   node --import ./scripts/register-alias.mjs scripts/sync-project-journals.mjs --dry-run
 */

import fs from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  loadEnvFile(envPath);
}
// Chạy 100% local, không áp chế độ Vercel serverless
delete process.env.VERCEL;

const { synthesizeAndSaveWeeklyProjectJournal } = await import(
  "../src/lib/project-journal-service.ts"
);
const { listWeeklyProjectJournals } = await import("../src/lib/competency-store.ts");
const {
  buildConsolidatedProjectJournalMarkdown,
  buildConsolidatedProjectJournalWordHtml,
  buildProjectJournalMarkdown,
  buildProjectJournalWordHtml,
} = await import("../src/lib/project-journal-export.ts");

function parseArg(prefix) {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : "";
}

const dryRun = process.argv.includes("--dry-run");
const weeksArg = parseArg("--weeks=");
const targetWeeks = weeksArg
  ? weeksArg
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))
  : ["2026-11-30", "2026-12-07"];

const outDir = path.join(process.cwd(), "docs", "detai-dieuduong-2027", "nhat-ky-tuan");
fs.mkdirSync(outDir, { recursive: true });

console.log(`[sync-project-journals] Bắt đầu đồng bộ ${targetWeeks.length} tuần: ${targetWeeks.join(", ")} (dryRun=${dryRun})`);

const syncedJournals = [];
for (const weekKey of targetWeeks) {
  const res = await synthesizeAndSaveWeeklyProjectJournal({
    weekKey,
    generatedBy: "historical_backfill",
    preserveOwnerEdits: true,
    dryRun,
  });
  syncedJournals.push(res.journal);
  console.log(
    `  ✓ Tuần ${res.journal.projectWeekNumber} (${res.journal.dateRangeLabel}) | ` +
      `Nội bộ: ${res.journal.metrics.internalParticipated}/${res.journal.metrics.internalTotal} (${res.journal.metrics.internalRatePercent}%) | ` +
      `Ngoài PK: ${res.journal.metrics.externalParticipated}/${res.journal.metrics.externalTotal} (${res.journal.metrics.externalRatePercent}%) | ` +
      `CVI: ${res.journal.metrics.cviPassedQuestions}/${res.journal.metrics.cviTotalQuestions} | ` +
      `Ẩn danh: ${res.journal.privacyAudit.passed ? "PASS" : "FAIL"} | saved=${res.saved}`,
  );
}

const allJournals = dryRun ? syncedJournals : await listWeeklyProjectJournals();
const sorted = [...allJournals].sort((a, b) => a.weekKey.localeCompare(b.weekKey));

for (const j of sorted) {
  const slug = `Tuan_${String(j.projectWeekNumber).padStart(2, "0")}_${j.weekKey}`;
  const mdPath = path.join(outDir, `${slug}.md`);
  const docPath = path.join(outDir, `${slug}.doc`);
  fs.writeFileSync(mdPath, buildProjectJournalMarkdown(j), "utf8");
  fs.writeFileSync(docPath, `\ufeff${buildProjectJournalWordHtml(j, false)}`, "utf8");
  console.log(`  → Đã xuất: docs/detai-dieuduong-2027/nhat-ky-tuan/${slug}.{md,doc}`);
}

if (sorted.length > 0) {
  const consolidatedMdPath = path.join(outDir, "So_Nhat_Ky_De_An_Tong_Hop.md");
  const consolidatedDocPath = path.join(outDir, "So_Nhat_Ky_De_An_Tong_Hop.doc");
  fs.writeFileSync(
    consolidatedMdPath,
    buildConsolidatedProjectJournalMarkdown(sorted),
    "utf8",
  );
  fs.writeFileSync(
    consolidatedDocPath,
    `\ufeff${buildConsolidatedProjectJournalWordHtml(sorted, false)}`,
    "utf8",
  );
  console.log(`  → Đã xuất Sổ tổng hợp (${sorted.length} tuần): docs/detai-dieuduong-2027/nhat-ky-tuan/So_Nhat_Ky_De_An_Tong_Hop.{md,doc}`);
}

console.log("[sync-project-journals] Hoàn tất.");
