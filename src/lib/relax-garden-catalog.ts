/**
 * [QWEN3] Kho Tra Cứu Nhanh 0đ phía Server cho Góc Giải Lao (/phat-trien).
 * Tách riêng khỏi `relax-garden.ts` để client bundle không bao giờ kéo `fs` từ `magazine-data.ts`.
 */

import { FOREIGN_ACRONYM_GLOSSARY } from "@/lib/acronym-glossary";
import { ISSUE_01_LAUNCH } from "@/lib/magazine-data";
import { PLANNED_ISSUES_02_TO_07 } from "@/lib/magazine-issues-2026-2027";
import {
  EXTRA_MATCH_PAIRS,
  inferAcronymDomain,
  isInternalAcronym,
  normalizeSearchKey,
  type RelaxLookupItem,
} from "@/lib/relax-garden";

export function buildQuickLookupCatalog(isExternalOnly: boolean): RelaxLookupItem[] {
  const items: RelaxLookupItem[] = [];

  for (const entry of FOREIGN_ACRONYM_GLOSSARY) {
    const internalOnly = isInternalAcronym(entry.term);
    if (isExternalOnly && internalOnly) continue;
    items.push({
      id: `lk-acr-${normalizeSearchKey(entry.term).replace(/\s+/g, "-")}`,
      kind: "acronym",
      title: entry.term,
      subtitle: entry.fullEn,
      summary: entry.meaningVi,
      domainCode: inferAcronymDomain(entry.term),
      keywords: [entry.term, entry.fullEn, entry.meaningVi],
      internalOnly,
    });
  }

  for (const reg of EXTRA_MATCH_PAIRS) {
    if (isExternalOnly && reg.internalOnly) continue;
    items.push({
      id: `lk-${reg.id}`,
      kind: "regulation",
      title: reg.left,
      subtitle: reg.sourceRef,
      summary: reg.right,
      domainCode: reg.domainCode,
      keywords: [reg.left, reg.right, reg.sourceRef],
      internalOnly: reg.internalOnly,
    });
  }

  const allIssues = [ISSUE_01_LAUNCH, ...PLANNED_ISSUES_02_TO_07];
  for (const issue of allIssues) {
    for (const sec of issue.sections || []) {
      for (const art of sec.articles || []) {
        const textBlob = `${art.title} ${art.subtitle || ""} ${art.summary || ""}`;
        const isBhytHis = /\b(bhyt|his|xuất toán|giám định)\b/i.test(textBlob);
        if (isExternalOnly && isBhytHis) continue;
        items.push({
          id: `lk-mag-${issue.id}-${art.id}`,
          kind: "magazine",
          title: art.title,
          subtitle: `Tập san Kỳ ${issue.issueNumber} • ${art.badge || sec.title}`,
          summary: art.keyTakeaways?.[0] || art.summary,
          domainCode: sec.category === "policy" ? "P3" : sec.category === "clinical" ? "P1" : "C1",
          keywords: [art.title, art.subtitle || "", art.summary, ...(art.keyTakeaways || [])],
          href: isExternalOnly ? undefined : `/magazine/${issue.id}`,
          internalOnly: isBhytHis,
        });
      }
    }
  }

  return items;
}

export function pickDailyLookupSuggestion(
  vnDateIso: string,
  isExternalOnly: boolean,
): RelaxLookupItem {
  const catalog = buildQuickLookupCatalog(isExternalOnly);
  const concise = catalog.filter((i) => i.kind === "acronym" || i.kind === "regulation");
  const pool = concise.length > 0 ? concise : catalog;
  let hash = 0;
  for (let i = 0; i < vnDateIso.length; i++) {
    hash = (hash * 31 + vnDateIso.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}
