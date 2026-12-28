/**
 * [QWEN3] CLI nạp tức thì câu hỏi khảo sát đạt chuẩn CVI 6 Chuyên gia Độc lập vào Ngân hàng bền vững
 * (`data/cvi-verified-question-bank.json`) ngay trong ngày thay vì dồn tải vào tối Thứ 6.
 *
 * Cách chạy:
 *   node --import ./scripts/register-alias.mjs scripts/ingest-verified-question-bank.mjs --stats
 *   node --import ./scripts/register-alias.mjs scripts/ingest-verified-question-bank.mjs --idea "Tình huống..." --group=phong_kham [--domain=C1] [--tier=2] [--source="..."]
 *   node --import ./scripts/register-alias.mjs scripts/ingest-verified-question-bank.mjs --from-ebp [--limit=5] [--group=phong_kham] [--tier=2]
 *   node --import ./scripts/register-alias.mjs scripts/ingest-verified-question-bank.mjs --from-qd4036 [--limit=30] [--group=phong_kham]
 *   node --import ./scripts/register-alias.mjs scripts/ingest-verified-question-bank.mjs --from-file=path/to/ideas.json
 */
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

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

function getArgValue(args, name) {
  const prefix = `--${name}=`;
  const eqArg = args.find((a) => a.startsWith(prefix));
  if (eqArg) return eqArg.slice(prefix.length).trim();
  const flagIdx = args.indexOf(`--${name}`);
  if (flagIdx >= 0 && flagIdx + 1 < args.length && !args[flagIdx + 1].startsWith("--")) {
    return args[flagIdx + 1].trim();
  }
  return "";
}

function parseTier(raw) {
  const n = Number(raw);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : undefined;
}

function printStats(stats) {
  console.log("=== THỐNG KÊ NGÂN HÀNG CÂU HỎI ĐẠT CVI 6/6 CHUYÊN GIA ===");
  console.log(`Tổng số câu đạt chuẩn CVI 6/6: ${stats.total}`);
  console.log(`Cập nhật gần nhất: ${stats.updatedAt || "(chưa có dữ liệu)"}`);
  console.log("\nTheo nhóm vị trí (primaryGroup):");
  const groups = Object.entries(stats.byGroup).sort((a, b) => b[1] - a[1]);
  if (groups.length === 0) {
    console.log("  (trống)");
  } else {
    for (const [g, count] of groups) {
      console.log(`  - ${g}: ${count} câu`);
    }
  }
  console.log("\nTheo miền năng lực (domainCode):");
  const domains = Object.entries(stats.byDomain).sort((a, b) => a[0].localeCompare(b[0]));
  if (domains.length === 0) {
    console.log("  (trống)");
  } else {
    for (const [d, count] of domains) {
      console.log(`  - ${d}: ${count} câu`);
    }
  }
  console.log("\nTheo tầng năng lực (targetTier):");
  console.log(
    `  - Tier 1 (Nền tảng): ${stats.byTier[1] || 0} | Tier 2 (Vững tay nghề): ${stats.byTier[2] || 0} | Tier 3 (Thành thạo): ${stats.byTier[3] || 0} | Tier 4 (Chuyên gia/Cố vấn): ${stats.byTier[4] || 0}`,
  );
}

async function main() {
  loadEnvFiles();
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;

  const args = process.argv.slice(2);
  if (args.includes("--local-only")) {
    process.env.EXPERT_PANEL_SHOPAIKEY_ENABLED = "0";
  }

  const showStats = args.includes("--stats");
  const ideaText = getArgValue(args, "idea");
  const fromEbp = args.includes("--from-ebp");
  const fromLuatKbcb = args.includes("--from-luat-kbcb");
  const fromLuatBhxh = args.includes("--from-luat-bhxh");
  const fromQd4036 = args.includes("--from-qd4036");
  const fromFile = getArgValue(args, "from-file");
  const groupArg = getArgValue(args, "group");
  const domainArg = getArgValue(args, "domain");
  const sourceArg = getArgValue(args, "source");
  const tierArg = parseTier(getArgValue(args, "tier"));
  const limitRaw = Number(getArgValue(args, "limit"));
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 50;

  const [
    {
      ALL_POSITION_GROUP_KEYS,
      buildSyntheticProfileForGroup,
      getVerifiedBankStats,
      isValidPositionGroupKey,
      readVerifiedQuestionBank,
      verifyAndIngestQuestion,
    },
    { normalizeCviText },
    { EBP_MENTOR_COMPETENCY_TEMPLATES },
    { LUAT_KBCB_2026_COMPETENCY_TEMPLATES },
    { LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES },
    { QD4036_2026_COMPETENCY_TEMPLATES },
    { hydrateText },
    { COMPETENCY_DOMAIN_CODES, shuffleOptionsDeterministic },
  ] = await Promise.all([
    import("@/lib/cvi-verified-bank"),
    import("@/lib/cvi-audit-cache"),
    import("@/lib/competency-ebp-bank"),
    import("@/lib/competency-luat-kbcb-bank"),
    import("@/lib/competency-luat-bhxh-bhyt-bank"),
    import("@/lib/competency-qd4036-bank"),
    import("@/lib/competency-fallback-bank"),
    import("@/lib/competency-framework"),
  ]);

  if (showStats && !ideaText && !fromEbp && !fromLuatKbcb && !fromLuatBhxh && !fromQd4036 && !fromFile) {
    printStats(getVerifiedBankStats());
    return;
  }

  if (ideaText) {
    if (!isValidPositionGroupKey(groupArg)) {
      console.error(
        `❌ Thiếu hoặc sai --group. Giá trị hợp lệ: ${ALL_POSITION_GROUP_KEYS.join(", ")}`,
      );
      process.exit(1);
    }
    const domainCode =
      domainArg && COMPETENCY_DOMAIN_CODES.includes(domainArg) ? domainArg : undefined;

    console.log(
      `[VerifiedBank] Đang sinh & kiểm định CVI 6 chuyên gia cho ý tưởng (group=${groupArg}, tier=${tierArg ?? "auto"}, domain=${domainCode ?? "auto"})...`,
    );
    const res = await verifyAndIngestQuestion({
      primaryGroup: groupArg,
      idea: ideaText,
      domainCode,
      sourceRef: sourceArg || undefined,
      targetTier: tierArg,
      origin: "idea",
    });
    if (res.ingested) {
      console.log(
        `✅ ĐÃ NẠP NGÂN HÀNG CVI 6/6: id=${res.entry?.id} | I-CVI=${res.entry?.iCvi} | Tier=${res.entry?.targetTier} | lượt=${res.attempts}`,
      );
    } else {
      console.log(
        `❌ KHÔNG ĐẠT CVI 6/6 (đã loại bỏ sau ${res.attempts} lượt): ${res.reason}`,
      );
      process.exitCode = 1;
    }
    return;
  }

  if (fromEbp || fromLuatKbcb || fromLuatBhxh || fromQd4036) {
    const bank = readVerifiedQuestionBank();
    const existingKeys = new Set(
      bank.entries.map((e) => `${e.primaryGroup}::${e.normalizedScenario}`),
    );
    const targetGroupFilter = groupArg && isValidPositionGroupKey(groupArg) ? groupArg : null;
    const sourceTemplates = fromQd4036
      ? QD4036_2026_COMPETENCY_TEMPLATES
      : fromLuatBhxh
        ? LUAT_BHXH_BHYT_2026_COMPETENCY_TEMPLATES
        : fromLuatKbcb
          ? LUAT_KBCB_2026_COMPETENCY_TEMPLATES
          : EBP_MENTOR_COMPETENCY_TEMPLATES;
    const tag = fromQd4036
      ? "QD4036"
      : fromLuatBhxh
        ? "LUAT_BHXH"
        : fromLuatKbcb
          ? "LUAT_KBCB"
          : "EBP";
    const idPrefix = fromQd4036
      ? "qd4036"
      : fromLuatBhxh
        ? "bhxh"
        : fromLuatKbcb
          ? "kbcb"
          : "ebp";
    const originKind = fromQd4036
      ? "qd4036_bank"
      : fromLuatBhxh
        ? "luat_bhxh_bank"
        : fromLuatKbcb
          ? "luat_kbcb_bank"
          : "ebp_bank";

    let processed = 0;
    let ingested = 0;
    let skipped = 0;
    let rejected = 0;

    for (const tpl of sourceTemplates) {
      if (processed >= limit) break;
      const groups = Array.isArray(tpl.onlyGroups) && tpl.onlyGroups.length > 0
        ? tpl.onlyGroups
        : ALL_POSITION_GROUP_KEYS.filter(
            (g) => !(tpl.excludeGroups || []).includes(g),
          );
      const selectedGroups = targetGroupFilter
        ? groups.includes(targetGroupFilter)
          ? [targetGroupFilter]
          : []
        : fromQd4036
          ? groups
          : groups.slice(0, 1);

      for (const selectedGroup of selectedGroups) {
        if (processed >= limit) break;
        const profile = buildSyntheticProfileForGroup(
          selectedGroup,
          undefined,
          tierArg ?? tpl.targetTier,
        );
        const scenario = hydrateText(tpl.scenario, profile, "Phòng khám lân cận");
        const prompt = hydrateText(tpl.prompt, profile, "Phòng khám lân cận");
        const normKey = `${selectedGroup}::${normalizeCviText(scenario)}`;
        if (existingKeys.has(normKey)) {
          skipped += 1;
          continue;
        }

        processed += 1;
        const rawOptions = [1, 2, 3, 4, 5].map((lvl) => ({
          id: `${tpl.key}-opt-${lvl}`,
          text: hydrateText(tpl.levels[lvl], profile, "Phòng khám lân cận"),
          bennerLevel: lvl,
        }));
        const draftQuestion = {
          id: `${idPrefix}-${tpl.key}-${selectedGroup}`,
          index: 0,
          domainCode: tpl.domainCode,
          positionScope: tpl.defaultScope,
          positionName: profile.primaryPositionName,
          scenario,
          prompt,
          sourceRef: tpl.sourceRef,
          targetTier: tierArg ?? tpl.targetTier ?? 2,
          options: shuffleOptionsDeterministic(rawOptions, `${tpl.key}:${selectedGroup}`),
        };

        console.log(
          `[VerifiedBank][${tag} ${processed}/${limit}] Kiểm định ${tpl.key} (${selectedGroup}, Tier=${draftQuestion.targetTier})...`,
        );
        const res = await verifyAndIngestQuestion({
          primaryGroup: selectedGroup,
          draftQuestion,
          targetTier: draftQuestion.targetTier,
          origin: originKind,
        });
        if (res.ingested) {
          ingested += 1;
          existingKeys.add(normKey);
          console.log(`  ✅ ĐẠT CVI 6/6 (I-CVI=${res.entry?.iCvi}, lượt=${res.attempts})`);
        } else {
          rejected += 1;
          console.log(`  ❌ LOẠI (${res.attempts} lượt): ${res.reason}`);
        }
      }
    }

    console.log(
      `\n[VerifiedBank][${tag}] Hoàn tất: nạp=${ingested}, loại=${rejected}, bỏ qua (đã có)=${skipped}.`,
    );
    printStats(getVerifiedBankStats());
    return;
  }

  if (fromFile) {
    const absPath = path.isAbsolute(fromFile)
      ? fromFile
      : path.join(process.cwd(), fromFile);
    if (!fs.existsSync(absPath)) {
      console.error(`❌ Không tìm thấy file: ${absPath}`);
      process.exit(1);
    }
    const raw = JSON.parse(fs.readFileSync(absPath, "utf8"));
    const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    if (items.length === 0) {
      console.error("❌ File JSON không chứa danh sách mục hợp lệ.");
      process.exit(1);
    }

    let ingested = 0;
    let rejected = 0;
    for (let i = 0; i < items.length && i < limit; i++) {
      const item = items[i];
      const pg = item.primaryGroup || item.group || groupArg;
      if (!isValidPositionGroupKey(pg)) {
        console.warn(`⚠️ Bỏ qua mục #${i + 1}: primaryGroup không hợp lệ (${pg})`);
        continue;
      }
      const res = await verifyAndIngestQuestion({
        primaryGroup: pg,
        primaryPositionName: item.primaryPositionName,
        idea: item.idea,
        draftQuestion: item.draftQuestion,
        domainCode: item.domainCode,
        sourceRef: item.sourceRef,
        targetTier: parseTier(item.targetTier) ?? tierArg,
        origin: item.origin || (item.draftQuestion ? "manual_draft" : "idea"),
      });
      if (res.ingested) {
        ingested += 1;
        console.log(`  ✅ Mục #${i + 1} ĐẠT CVI 6/6 (${pg}, I-CVI=${res.entry?.iCvi})`);
      } else {
        rejected += 1;
        console.log(`  ❌ Mục #${i + 1} LOẠI (${pg}): ${res.reason}`);
      }
    }
    console.log(`\n[VerifiedBank][File] Hoàn tất: nạp=${ingested}, loại=${rejected}.`);
    printStats(getVerifiedBankStats());
    return;
  }

  console.log("Hướng dẫn sử dụng:");
  console.log("  --stats                                       Xem thống kê ngân hàng CVI 6/6");
  console.log('  --idea "..." --group=<nhóm> [--domain=C1] [--tier=1..4] [--source="..."]');
  console.log("  --from-ebp [--limit=5] [--group=<nhóm>] [--tier=1..4]");
  console.log("  --from-luat-kbcb [--limit=14] [--group=<nhóm>] [--tier=1..4]");
  console.log("  --from-luat-bhxh [--limit=12] [--group=<nhóm>] [--tier=1..4]");
  console.log("  --from-file=<path.json> [--limit=20]");
}

main().catch((err) => {
  console.error("❌ [VerifiedBank CLI] Lỗi:", err);
  process.exit(1);
});
