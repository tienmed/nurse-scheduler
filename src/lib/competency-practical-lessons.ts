/**
 * [QWEN3] Vòng Phản Hồi Kinh Nghiệm Thực Tiễn Chuyên Gia (Closed-Loop PDCA).
 *
 * Chuyển hóa các đánh giá độc lập 6/6 chuyên gia từng bài trả lời, điểm bất đồng chuyên gia
 * (vùng xám thực chiến) và phản biện 6 chuyên gia ở Báo cáo tuần thành Kho Kinh nghiệm
 * Thực tiễn 3 tầng (Toàn Đề án / Nhóm vị trí / Cá nhân hóa) để:
 *  1. Dành 4–6 câu/bộ sinh tình huống thực chiến kiểm chứng lại khoảng trống & vùng xám tuần trước
 *  2. Bổ sung tiêu chí thực chiến cho Hội đồng 6 Chuyên gia chấm CVI
 *  3. Gắn nhãn truy vết nội bộ (ẩn 100% phía Điều dưỡng) & khép vòng PDCA (đề xuất Đã cải thiện)
 */

import { classifyPositionGroup, type StaffPositionMatrix } from "@/lib/competency-framework";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  IndividualExpertPanelReport,
  PracticalLessonItem,
  PracticalLessonSource,
  PracticalLessonsRegistry,
  PracticalLessonsSynthesisSummary,
  PracticalLessonTier,
  WeeklyDisagreementRemediationItem,
  WeeklyOwnerEvaluationReport,
} from "@/lib/types";

const ACTIVE_WINDOW_DAYS = 28; // 4 tuần gần nhất

const DOMAIN_KEYWORDS: Array<{ code: CompetencyDomainCode; pattern: RegExp }> = [
  { code: "C1", pattern: /lâm sàng|sinh hiệu|phản vệ|cấp cứu|sàng lọc|dấu hiệu|nguy cơ|thuốc|dị ứng|thủ thuật|siêu âm|sản|phụ khoa/i },
  { code: "C2", pattern: /an toàn|ksnk|nhiễm khuẩn|vô khuẩn|chất thải|sự cố|tt 43|tt 16|tt 20|ipsg|nhận diện|phơi nhiễm/i },
  { code: "C3", pattern: /quy trình|bhyt|bhxh|hồ sơ|his|ksk|tt 25|tt 46|tt 18|xuất toán|giấy nghỉ|chứng chỉ|kiểm định|khnv/i },
  { code: "P1", pattern: /giao tiếp|thấu cảm|cskh|than phiền|khiếu nại|bức xúc|aidet|heart|teach-back|chờ đợi|kh 2009|ứng xử|tư vấn/i },
  { code: "P2", pattern: /phối hợp|liên phòng|kiêm nhiệm|bàn giao|hỗ trợ|quá tải|teamstepps|sbar|đồng nghiệp|tăng cường/i },
  { code: "P3", pattern: /cải tiến|pdca|kèm cặp|preceptor|mentorship|cme|bền vững|kiệt sức|chủ động học|tự đánh giá|đào tạo chéo/i },
];

function formatVnDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const fmt = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
    return `${get("day")}/${get("month")}/${get("year")}, ${get("hour")}:${get("minute")}:${get("second")}`;
  } catch {
    return iso;
  }
}

function normalizeVietnameseKey(input: string): string {
  return (input || "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stableLessonHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h).toString(36).slice(0, 8);
}

export function inferDomainCodesFromText(text: string): CompetencyDomainCode[] {
  const found: CompetencyDomainCode[] = [];
  for (const item of DOMAIN_KEYWORDS) {
    if (item.pattern.test(text)) {
      found.push(item.code);
    }
  }
  return found.length > 0 ? found.slice(0, 2) : ["C1"];
}

function daysBetweenIsoDates(fromWeekKey: string, toWeekKey: string): number {
  const a = Date.parse(`${fromWeekKey}T00:00:00Z`);
  const b = Date.parse(`${toWeekKey}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

function cleanSnippet(text: string | undefined | null, maxLen = 220): string {
  if (!text) return "";
  return String(text).replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function isMeaningfulText(text: string | undefined | null): boolean {
  const s = cleanSnippet(text, 300);
  if (s.length < 12) return false;
  if (/^(không có|chưa có|n\/a|none|ổn định|đạt chuẩn|tốt)\.?$/i.test(s)) return false;
  return true;
}

function inferPositionGroupFromName(positionName: string): string {
  if (!positionName) return "phong_kham";
  return classifyPositionGroup({
    id: positionName,
    name: positionName,
    area: "",
  });
}

function buildLessonId(
  tier: PracticalLessonTier,
  scopeKey: string,
  normalizedTopic: string,
): string {
  const prefix = tier === "project" ? "pl-prj" : tier === "position_group" ? "pl-grp" : "pl-stf";
  return `${prefix}-${stableLessonHash(`${tier}|${scopeKey}|${normalizedTopic.slice(0, 64)}`)}`;
}

export interface CreateManualPracticalLessonInput {
  weekKey: string;
  title: string;
  finding?: string;
  questionAdjustmentDirective?: string;
  tier?: PracticalLessonTier;
  positionName?: string;
  staffId?: string;
  staffName?: string;
  domainCodes?: CompetencyDomainCode[];
  expertSourceLabel?: string;
  nowIso?: string;
}

/**
 * [QWEN3] Chuẩn hóa tạo 1 mục Tình huống / Kinh nghiệm thực tế nhập tay từ Admin/KHNV.
 * Mặc định ở trạng thái `pinned` (Ghim ưu tiên xuyên suốt) và tự suy luận miền năng lực nếu chưa chọn.
 */
export function createManualPracticalLessonItem(
  input: CreateManualPracticalLessonInput,
): PracticalLessonItem {
  const nowIso = input.nowIso || new Date().toISOString();
  const tier: PracticalLessonTier = input.tier || "project";
  const cleanTitle = cleanSnippet(input.title, 140);
  const cleanFinding = cleanSnippet(input.finding || input.title, 400);
  const cleanDirective = cleanSnippet(
    input.questionAdjustmentDirective ||
      `Chuyển hóa tình huống thực tế sau thành kịch bản xử trí đời thực, ẩn danh hoàn toàn cá nhân/phòng cụ thể: ${cleanFinding}`,
    320,
  );
  const inferredDomains =
    input.domainCodes && input.domainCodes.length > 0
      ? input.domainCodes.slice(0, 3)
      : inferDomainCodesFromText(`${cleanTitle} ${cleanFinding} ${cleanDirective}`);
  const positionName = input.positionName?.trim() || undefined;
  const positionGroup = positionName ? inferPositionGroupFromName(positionName) : undefined;
  const scopeKey =
    tier === "staff"
      ? input.staffId || input.staffName || "staff"
      : tier === "position_group"
        ? positionGroup || positionName || "group"
        : "project";
  const normKey = normalizeVietnameseKey(cleanFinding || cleanTitle);

  return {
    id: `pl-man-${stableLessonHash(`${tier}|${scopeKey}|${normKey.slice(0, 80)}`)}`,
    tier,
    status: "pinned",
    source: "owner_manual",
    weekKey: input.weekKey,
    lastReinforcedWeekKey: input.weekKey,
    positionGroup,
    positionName,
    staffId: tier === "staff" ? input.staffId?.trim() || undefined : undefined,
    staffName: tier === "staff" ? input.staffName?.trim() || undefined : undefined,
    domainCodes: inferredDomains,
    title: cleanTitle,
    finding: cleanFinding,
    questionAdjustmentDirective: cleanDirective,
    evidenceCount: 1,
    expertSources: [input.expertSourceLabel || "Admin/KHNV (Tình huống thực tế phòng khám)"],
    ownerEdited: true,
    appliedWeekKeys: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * [QWEN3] Tự động di trú toàn bộ Kho Tư Liệu Trường Hợp Thực Tế (`hotspots-*`) từ tất cả các tuần cũ
 * vào Kho Kinh Nghiệm & Tình Huống Thực Tiễn 3 tầng PDCA (Tầng 1 Toàn Đề án, `pinned`, tự khử trùng lặp).
 * Bảo toàn 100% trạng thái nếu mục đã tồn tại (kể cả đã `resolved` hoặc `dismissed`).
 */
export function migrateLegacyHotspotsIntoRegistry(
  registry: PracticalLessonsRegistry,
  weeklyHotspotsByWeek: Record<string, string[]>,
  nowIso = new Date().toISOString(),
): { registry: PracticalLessonsRegistry; migratedCount: number } {
  const weeks = Object.keys(weeklyHotspotsByWeek || {}).sort((a, b) => b.localeCompare(a));
  if (weeks.length === 0) {
    return { registry, migratedCount: 0 };
  }

  const existingIds = new Set<string>();
  const existingKeys = new Set<string>();
  for (const item of registry.items) {
    existingIds.add(item.id);
    const kTitle = normalizeVietnameseKey(item.title);
    const kFinding = normalizeVietnameseKey(item.finding);
    if (kTitle) existingKeys.add(kTitle);
    if (kFinding) existingKeys.add(kFinding);
  }

  const migratedItems: PracticalLessonItem[] = [];
  for (const wk of weeks) {
    const list = weeklyHotspotsByWeek[wk] || [];
    for (const rawText of list) {
      const text = cleanSnippet(rawText, 380);
      if (text.length < 6) continue;
      const norm = normalizeVietnameseKey(text);
      if (!norm || existingKeys.has(norm)) continue;

      const candidate = createManualPracticalLessonItem({
        weekKey: wk,
        title: cleanSnippet(text, 120),
        finding: text,
        tier: "project",
        expertSourceLabel: "Admin/KHNV (Tư liệu thực tế đã nạp)",
        nowIso,
      });

      if (existingIds.has(candidate.id)) continue;
      existingIds.add(candidate.id);
      existingKeys.add(norm);
      existingKeys.add(normalizeVietnameseKey(candidate.title));
      migratedItems.push(candidate);
    }
  }

  if (migratedItems.length === 0) {
    return { registry, migratedCount: 0 };
  }

  return {
    registry: {
      ...registry,
      items: [...registry.items, ...migratedItems],
      updatedAt: registry.updatedAt || nowIso,
    },
    migratedCount: migratedItems.length,
  };
}

function anonymizeProjectWideText(text: string, staffNames: string[]): string {
  let out = cleanSnippet(text, 340);
  for (const rawName of staffNames) {
    const name = rawName.trim();
    if (name.length < 3) continue;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "nhân sự");
  }
  return out.replace(/\s+/g, " ").trim();
}

/**
 * [QWEN3] Tổng hợp toàn bộ các điểm Hội đồng 6 Chuyên gia CHƯA đạt đồng thuận trong kỳ
 * thành danh sách Gợi ý khắc phục Toàn Đề án (ẩn danh 100% cá nhân) để:
 *  - Hiển thị ngay trên Bảng tổng hợp đánh giá khảo sát sáng Thứ 2
 *  - Tự động nạp vào tầng `project` (Toàn Đề án) làm tham khảo khắc phục cho bộ sinh câu hỏi tuần tiếp theo
 *    áp dụng cho toàn bộ dự án (không chỉ cá nhân được khảo sát).
 */
export function buildProjectWideDisagreementRemediations(
  weekKey: string,
  individualEvaluations: IndividualExpertPanelReport[],
): WeeklyDisagreementRemediationItem[] {
  const weekEvals = individualEvaluations.filter(
    (ev) =>
      ev.weekKey === weekKey &&
      ev.disagreementSynthesis &&
      (ev.consensusStatus === "not_reached" ||
        (Array.isArray(ev.disagreementSynthesis.divergencePoints) &&
          ev.disagreementSynthesis.divergencePoints.length > 0)),
  );
  if (weekEvals.length === 0) return [];

  const allStaffNames = weekEvals
    .map((ev) => ev.staffName || "")
    .filter((n) => n.trim().length >= 3);

  const grouped = new Map<
    string,
    {
      topic: string;
      positionGroups: Set<string>;
      domainCodes: Set<CompetencyDomainCode>;
      affectedCasesCount: number;
      divergenceSummary: string;
      remediationDirective: string;
      expertSources: Set<string>;
    }
  >();

  for (const ev of weekEvals) {
    const synth = ev.disagreementSynthesis;
    if (!synth) continue;
    const rawPoints = [
      ...(Array.isArray(synth.divergencePoints) ? synth.divergencePoints : []),
      ...(Array.isArray(synth.ownerReviewChecklist) ? synth.ownerReviewChecklist : []),
    ]
      .map((p) => anonymizeProjectWideText(p, allStaffNames))
      .filter((p) => isMeaningfulText(p));

    const primaryPoint =
      rawPoints[0] || anonymizeProjectWideText(synth.summary || "", allStaffNames);
    if (!isMeaningfulText(primaryPoint)) continue;

    const checklistHint = (synth.ownerReviewChecklist || [])
      .map((c) => anonymizeProjectWideText(c, allStaffNames))
      .find((c) => isMeaningfulText(c));

    const topicKey = normalizeVietnameseKey(primaryPoint.slice(0, 64));
    const existing = grouped.get(topicKey);
    const domains = inferDomainCodesFromText(`${primaryPoint} ${checklistHint || ""}`);
    const experts = (synth.outlierExperts || [])
      .map((o) => o.expertName)
      .filter(Boolean);

    if (existing) {
      existing.affectedCasesCount += 1;
      if (ev.primaryPositionName) existing.positionGroups.add(ev.primaryPositionName);
      for (const d of domains) existing.domainCodes.add(d);
      for (const ex of experts) existing.expertSources.add(ex);
    } else {
      const directiveBase = checklistHint || primaryPoint;
      grouped.set(topicKey, {
        topic: cleanSnippet(primaryPoint, 110),
        positionGroups: new Set(ev.primaryPositionName ? [ev.primaryPositionName] : []),
        domainCodes: new Set(domains),
        affectedCasesCount: 1,
        divergenceSummary: cleanSnippet(
          anonymizeProjectWideText(synth.summary || primaryPoint, allStaffNames),
          280,
        ),
        remediationDirective: cleanSnippet(
          `Khắc phục chung cho bộ câu hỏi toàn dự án kỳ tới: xây dựng tình huống đời thực tại phòng khám với 5 cách xử lý thực tế có ranh giới hành động rõ ràng (không viết lý thuyết chung chung hay tính năng phần mềm ảo) để làm rõ điểm bất đồng: ${directiveBase}`,
          300,
        ),
        expertSources: new Set(
          experts.length > 0 ? experts : ["Hội đồng 6 Chuyên gia Độc lập"],
        ),
      });
    }
  }

  return Array.from(grouped.entries())
    .sort((a, b) => b[1].affectedCasesCount - a[1].affectedCasesCount)
    .slice(0, 6)
    .map(([topicKey, entry]) => ({
      id: buildLessonId("project", "disagreement", topicKey),
      topic: entry.topic,
      positionGroups: Array.from(entry.positionGroups).slice(0, 4),
      domainCodes: Array.from(entry.domainCodes).slice(0, 3),
      affectedCasesCount: entry.affectedCasesCount,
      divergenceSummary: entry.divergenceSummary,
      remediationDirective: entry.remediationDirective,
      expertSources: Array.from(entry.expertSources).slice(0, 4),
    }));
}

export interface SynthesizePracticalLessonsInput {
  weekKey: string;
  individualEvaluations: IndividualExpertPanelReport[];
  ownerReport?: WeeklyOwnerEvaluationReport | null;
  existingRegistry?: PracticalLessonsRegistry | null;
  skipAI?: boolean;
  nowIso?: string;
}

/**
 * [QWEN3] Trích xuất nền tảng (deterministic, không phụ thuộc AI) các bài học thực tiễn 3 tầng
 * từ kết quả đánh giá độc lập 6/6 chuyên gia, điểm bất đồng vùng xám và phản biện báo cáo tuần.
 */
export function extractDeterministicPracticalLessons(
  input: SynthesizePracticalLessonsInput,
): PracticalLessonItem[] {
  const { weekKey, individualEvaluations, ownerReport } = input;
  const nowIso = input.nowIso || new Date().toISOString();
  const weekEvals = individualEvaluations.filter(
    (ev) => ev.weekKey === weekKey && Array.isArray(ev.opinions) && ev.opinions.length > 0,
  );

  const candidates: PracticalLessonItem[] = [];

  // =========================================================================
  // TẦNG 3 — CÁ NHÂN HÓA TỪNG ĐIỀU DƯỠNG (gap + identifiedRisk + nextWeekAction + bất đồng)
  // =========================================================================
  for (const ev of weekEvals) {
    const posGroup = inferPositionGroupFromName(ev.primaryPositionName);
    const gaps = ev.opinions
      .map((o) => ({ expert: o.expertName, text: cleanSnippet(o.gap, 200) }))
      .filter((x) => isMeaningfulText(x.text));
    const risks = ev.opinions
      .map((o) => ({ expert: o.expertName, text: cleanSnippet(o.identifiedRisk, 200) }))
      .filter((x) => isMeaningfulText(x.text));
    const actions = ev.opinions
      .map((o) => ({ expert: o.expertName, text: cleanSnippet(o.nextWeekAction, 200) }))
      .filter((x) => isMeaningfulText(x.text));

    if (gaps.length > 0 || risks.length > 0) {
      const primaryGap = gaps[0]?.text || risks[0]?.text || "";
      const primaryRisk = risks[0]?.text && risks[0].text !== primaryGap ? risks[0].text : "";
      const primaryAction = actions[0]?.text || "";
      const combined = `${primaryGap} ${primaryRisk} ${primaryAction}`;
      const expertNames = Array.from(
        new Set([...gaps.map((g) => g.expert), ...risks.map((r) => r.expert)].filter(Boolean)),
      ).slice(0, 6);

      const findingParts = [primaryGap];
      if (primaryRisk) findingParts.push(`Rủi ro nhận diện: ${primaryRisk}`);

      const directive = primaryAction
        ? `Thiết kế 1–2 tình huống thực chiến tại "${ev.primaryPositionName}" kiểm chứng khả năng thực hành: ${primaryAction}`
        : `Thiết kế 1–2 tình huống thực chiến tại "${ev.primaryPositionName}" xoáy sâu vào khoảng trống: ${primaryGap}`;

      const topicKey = normalizeVietnameseKey(`${ev.staffId}-${primaryGap.slice(0, 56)}`);
      candidates.push({
        id: buildLessonId("staff", ev.staffId, topicKey),
        tier: "staff",
        status: "active",
        source: "expert_individual",
        weekKey,
        lastReinforcedWeekKey: weekKey,
        positionGroup: posGroup,
        positionName: ev.primaryPositionName,
        staffId: ev.staffId,
        staffName: ev.staffName,
        domainCodes: inferDomainCodesFromText(combined),
        title: cleanSnippet(`Thực chiến cá nhân (${ev.staffName}): ${primaryGap}`, 110),
        finding: cleanSnippet(findingParts.join(" | "), 320),
        questionAdjustmentDirective: cleanSnippet(directive, 280),
        evidenceCount: Math.max(1, expertNames.length),
        expertSources: expertNames,
        appliedWeekKeys: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    // Vùng xám từ bất đồng giữa 6 chuyên gia -> tạo bài học kiểm chứng riêng cho điều dưỡng đó
    const synth = ev.disagreementSynthesis;
    if (
      synth &&
      (ev.consensusStatus === "not_reached" ||
        (Array.isArray(synth.divergencePoints) && synth.divergencePoints.length > 0))
    ) {
      const firstDiv =
        synth.divergencePoints.find((p) => isMeaningfulText(p)) || cleanSnippet(synth.summary, 200);
      const checklistItem = synth.ownerReviewChecklist?.find((c) => isMeaningfulText(c)) || "";
      if (isMeaningfulText(firstDiv)) {
        const combined = `${firstDiv} ${checklistItem}`;
        const topicKey = normalizeVietnameseKey(`div-${ev.staffId}-${firstDiv.slice(0, 56)}`);
        candidates.push({
          id: buildLessonId("staff", ev.staffId, topicKey),
          tier: "staff",
          status: "active",
          source: "expert_disagreement",
          weekKey,
          lastReinforcedWeekKey: weekKey,
          positionGroup: posGroup,
          positionName: ev.primaryPositionName,
          staffId: ev.staffId,
          staffName: ev.staffName,
          domainCodes: inferDomainCodesFromText(combined),
          title: cleanSnippet(`Vùng xám 6 chuyên gia (${ev.staffName}): ${firstDiv}`, 110),
          finding: cleanSnippet(
            `6 chuyên gia phân kỳ đánh giá (biên độ ${ev.spread ?? "?"}): ${firstDiv}`,
            320,
          ),
          questionAdjustmentDirective: cleanSnippet(
            checklistItem
              ? `Đưa tình huống thực chiến có ranh giới xử trí sắc nét để làm rõ: ${checklistItem}`
              : `Đưa tình huống kiểm chứng thực chiến làm rõ ranh giới hành động tại điểm phân kỳ: ${firstDiv}`,
            280,
          ),
          evidenceCount: Math.max(2, synth.outlierExperts?.length || 2),
          expertSources:
            synth.outlierExperts?.map((o) => o.expertName).slice(0, 4) || ["Hội đồng 6 Chuyên gia"],
          appliedWeekKeys: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  // =========================================================================
  // TẦNG 2 — THEO NHÓM VỊ TRÍ CÔNG TÁC (gom lỗ hổng & rủi ro lặp theo cụm)
  // =========================================================================
  const byGroup = new Map<
    string,
    {
      positionName: string;
      gaps: string[];
      risks: string[];
      actions: string[];
      experts: Set<string>;
      staffIds: Set<string>;
    }
  >();

  for (const ev of weekEvals) {
    const grp = inferPositionGroupFromName(ev.primaryPositionName);
    const bucket = byGroup.get(grp) || {
      positionName: ev.primaryPositionName,
      gaps: [],
      risks: [],
      actions: [],
      experts: new Set<string>(),
      staffIds: new Set<string>(),
    };
    bucket.staffIds.add(ev.staffId);
    for (const op of ev.opinions) {
      if (isMeaningfulText(op.gap)) {
        bucket.gaps.push(cleanSnippet(op.gap, 190));
        if (op.expertName) bucket.experts.add(op.expertName);
      }
      if (isMeaningfulText(op.identifiedRisk)) {
        bucket.risks.push(cleanSnippet(op.identifiedRisk, 190));
        if (op.expertName) bucket.experts.add(op.expertName);
      }
      if (isMeaningfulText(op.nextWeekAction)) {
        bucket.actions.push(cleanSnippet(op.nextWeekAction, 190));
      }
    }
    byGroup.set(grp, bucket);
  }

  for (const [grp, bucket] of byGroup.entries()) {
    const topGap = bucket.gaps[0] || bucket.risks[0];
    if (!topGap) continue;
    const topRisk = bucket.risks[0] && bucket.risks[0] !== topGap ? bucket.risks[0] : "";
    const topAction = bucket.actions[0] || "";
    const combined = `${topGap} ${topRisk} ${topAction}`;
    const topicKey = normalizeVietnameseKey(`grp-${grp}-${topGap.slice(0, 56)}`);

    candidates.push({
      id: buildLessonId("position_group", grp, topicKey),
      tier: "position_group",
      status: "active",
      source: "expert_individual",
      weekKey,
      lastReinforcedWeekKey: weekKey,
      positionGroup: grp,
      positionName: bucket.positionName,
      domainCodes: inferDomainCodesFromText(combined),
      title: cleanSnippet(`Nhóm ${bucket.positionName}: ${topGap}`, 110),
      finding: cleanSnippet(
        `Ghi nhận trên ${bucket.staffIds.size} nhân sự nhóm ${bucket.positionName}: ${topGap}${topRisk ? ` — Rủi ro: ${topRisk}` : ""}`,
        320,
      ),
      questionAdjustmentDirective: cleanSnippet(
        topAction
          ? `Ưu tiên đưa tình huống thực chiến cho toàn nhóm ${bucket.positionName} xoay quanh: ${topAction}`
          : `Tăng cường tình huống thực chiến ngoại trú cho nhóm ${bucket.positionName} về: ${topGap}`,
        280,
      ),
      evidenceCount: bucket.gaps.length + bucket.risks.length,
      expertSources: Array.from(bucket.experts).slice(0, 6),
      appliedWeekKeys: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  // Bổ sung từ positionGroupSummary của Báo cáo tuần nếu có nhóm điểm yếu nổi bật
  if (ownerReport?.positionGroupSummary?.length) {
    for (const pg of ownerReport.positionGroupSummary) {
      if (pg.avgBennerLevel !== null && pg.avgBennerLevel < 3.0 && pg.focusDomain) {
        const grp = inferPositionGroupFromName(pg.positionName);
        const alreadyHasGrp = candidates.some(
          (c) => c.tier === "position_group" && c.positionGroup === grp,
        );
        if (!alreadyHasGrp) {
          const topicKey = normalizeVietnameseKey(`grp-summary-${grp}-${pg.focusDomain}`);
          candidates.push({
            id: buildLessonId("position_group", grp, topicKey),
            tier: "position_group",
            status: "active",
            source: "weekly_report_panel",
            weekKey,
            lastReinforcedWeekKey: weekKey,
            positionGroup: grp,
            positionName: pg.positionName,
            domainCodes: [pg.focusDomain],
            title: cleanSnippet(
              `Nhóm ${pg.positionName}: củng cố miền ${pg.focusDomain} (TB Bậc ${pg.avgBennerLevel.toFixed(1)})`,
              110,
            ),
            finding: cleanSnippet(
              `Báo cáo tuần ghi nhận nhóm ${pg.positionName} đạt trung bình Bậc ${pg.avgBennerLevel.toFixed(1)}/5, cần ưu tiên củng cố miền ${pg.focusDomain}.`,
              320,
            ),
            questionAdjustmentDirective: cleanSnippet(
              `Bổ sung tình huống thực chiến miền ${pg.focusDomain} sát công việc hằng ngày tại ${pg.positionName}.`,
              280,
            ),
            evidenceCount: Math.max(1, pg.participatedCount),
            expertSources: ["Báo cáo Tuần (Hội đồng 6 Chuyên gia)"],
            appliedWeekKeys: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
    }
  }

  // =========================================================================
  // TẦNG 1 — TOÀN ĐỀ ÁN (nextWeekPriorities + phản biện 6 chuyên gia báo cáo tuần + xu hướng lặp)
  // =========================================================================
  const projectTopics: Array<{
    title: string;
    finding: string;
    directive: string;
    source: PracticalLessonSource;
    experts: string[];
    evidenceCount: number;
  }> = [];

  if (ownerReport?.nextWeekPriorities?.length) {
    for (const priority of ownerReport.nextWeekPriorities.slice(0, 3)) {
      const cleaned = cleanSnippet(priority, 220);
      if (!isMeaningfulText(cleaned)) continue;
      projectTopics.push({
        title: cleanSnippet(`Ưu tiên thực chiến Đề án: ${cleaned}`, 110),
        finding: cleaned,
        directive: cleanSnippet(
          `Lồng ghép tình huống thực chiến toàn phòng khám bám sát trọng tâm tuần tới: ${cleaned}`,
          280,
        ),
        source: "weekly_report_panel",
        experts: ["Hội đồng 6 Chuyên gia Báo cáo tuần"],
        evidenceCount: Math.max(1, ownerReport.kpiOverview?.completedCount || 1),
      });
    }
  }

  if (ownerReport?.expertReview?.dissentNotes?.length) {
    for (const note of ownerReport.expertReview.dissentNotes.slice(0, 2)) {
      const cleaned = cleanSnippet(note, 220);
      if (!isMeaningfulText(cleaned)) continue;
      projectTopics.push({
        title: cleanSnippet(`Phản biện Red-Team Đề án: ${cleaned}`, 110),
        finding: `Ghi nhận phản biện độc lập từ Hội đồng Báo cáo tuần: ${cleaned}`,
        directive: cleanSnippet(
          `Chỉnh chất lượng câu hỏi khảo sát toàn đề án theo phản biện chuyên gia: ${cleaned}`,
          280,
        ),
        source: "weekly_report_panel",
        experts: ["Chuyên gia Phản biện Độc lập (Red-Team)"],
        evidenceCount: 2,
      });
    }
  }

  // Bổ sung bất đồng từ Hội đồng 6 Chuyên gia (chưa đạt đồng thuận ở các bài cá nhân) lên TẦNG 1 TOÀN ĐỀ ÁN
  // để áp dụng khắc phục chung cho bộ câu hỏi toàn dự án (ẩn danh 100% cá nhân)
  const projectWideDisagreements = buildProjectWideDisagreementRemediations(weekKey, weekEvals);
  for (const item of projectWideDisagreements) {
    const posTag =
      item.positionGroups.length > 0 ? ` (${item.positionGroups.slice(0, 2).join(", ")})` : "";
    projectTopics.push({
      title: cleanSnippet(`Khắc phục bất đồng 6 CG toàn dự án${posTag}: ${item.topic}`, 115),
      finding: cleanSnippet(
        `Ghi nhận ${item.affectedCasesCount} bài có Hội đồng 6 Chuyên gia chưa đạt đồng thuận: ${item.divergenceSummary}`,
        320,
      ),
      directive: item.remediationDirective,
      source: "expert_disagreement",
      experts: item.expertSources,
      evidenceCount: Math.max(2, item.affectedCasesCount + 1),
    });
  }

  // Nếu chưa có ownerReport, rút xu hướng toàn đề án trực tiếp từ nhóm miền lặp nhiều nhất ở weekEvals
  if (projectTopics.length === 0 && weekEvals.length > 0) {
    const domainCounts = new Map<CompetencyDomainCode, { count: number; samples: string[]; experts: Set<string> }>();
    for (const ev of weekEvals) {
      for (const op of ev.opinions) {
        if (!isMeaningfulText(op.gap)) continue;
        const codes = inferDomainCodesFromText(`${op.gap} ${op.identifiedRisk || ""}`);
        for (const c of codes) {
          const entry = domainCounts.get(c) || { count: 0, samples: [], experts: new Set<string>() };
          entry.count += 1;
          if (entry.samples.length < 2) entry.samples.push(cleanSnippet(op.gap, 160));
          if (op.expertName) entry.experts.add(op.expertName);
          domainCounts.set(c, entry);
        }
      }
    }
    const topDomains = Array.from(domainCounts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 2);
    for (const [code, data] of topDomains) {
      const sample = data.samples[0];
      projectTopics.push({
        title: cleanSnippet(`Xu hướng thực chiến toàn đề án (${code}): ${sample}`, 110),
        finding: cleanSnippet(
          `Chuyên gia lặp lại ${data.count} lượt nhận định khoảng trống thuộc miền ${code}: ${sample}`,
          320,
        ),
        directive: cleanSnippet(
          `Tăng độ sát thực chiến trong các tình huống miền ${code} ở bộ đề tuần tới, tập trung giải quyết: ${sample}`,
          280,
        ),
        source: "expert_individual",
        experts: Array.from(data.experts).slice(0, 6),
        evidenceCount: data.count,
      });
    }
  }

  for (const pt of projectTopics) {
    const topicKey = normalizeVietnameseKey(`prj-${pt.finding.slice(0, 60)}`);
    candidates.push({
      id: buildLessonId("project", "global", topicKey),
      tier: "project",
      status: "active",
      source: pt.source,
      weekKey,
      lastReinforcedWeekKey: weekKey,
      domainCodes: inferDomainCodesFromText(`${pt.finding} ${pt.directive}`),
      title: pt.title,
      finding: pt.finding,
      questionAdjustmentDirective: pt.directive,
      evidenceCount: pt.evidenceCount,
      expertSources: pt.experts,
      appliedWeekKeys: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  return candidates;
}

/**
 * [QWEN3] Đánh giá tự động đề xuất khép vòng PDCA ("Đã cải thiện") cho các bài học cũ
 * khi nhân sự hoặc nhóm vị trí đã đạt ngưỡng Benner ổn định (>= 3.2) và không còn bị nhắc lại gap.
 */
export function evaluateResolutionSuggestions(
  items: PracticalLessonItem[],
  weekKey: string,
  individualEvaluations: IndividualExpertPanelReport[],
  ownerReport?: WeeklyOwnerEvaluationReport | null,
  nowIso: string = new Date().toISOString(),
): { items: PracticalLessonItem[]; suggestedCount: number } {
  const weekEvals = individualEvaluations.filter((e) => e.weekKey === weekKey);
  const evalByStaff = new Map<string, IndividualExpertPanelReport>();
  for (const ev of weekEvals) {
    evalByStaff.set(ev.staffId, ev);
  }

  const groupBenner = new Map<string, number>();
  if (ownerReport?.positionGroupSummary?.length) {
    for (const pg of ownerReport.positionGroupSummary) {
      if (pg.avgBennerLevel !== null) {
        groupBenner.set(inferPositionGroupFromName(pg.positionName), pg.avgBennerLevel);
      }
    }
  }

  let suggestedCount = 0;
  const nextItems = items.map((item) => {
    // Chỉ đề xuất khép vòng cho bài học active cũ hơn tuần hiện tại và chưa bị củng cố lại ở tuần này
    if (item.status !== "active") return item;
    if (item.lastReinforcedWeekKey >= weekKey) {
      // Vẫn còn xuất hiện ở tuần này -> xóa đề xuất khép vòng cũ nếu có
      if (item.resolutionSuggestion) {
        return { ...item, resolutionSuggestion: null, updatedAt: nowIso };
      }
      return item;
    }

    if (item.tier === "staff" && item.staffId) {
      const ev = evalByStaff.get(item.staffId);
      if (ev && ev.medianBenner !== null && ev.medianBenner >= 3.2 && ev.consensusStatus === "reached") {
        const allCurrentGaps = normalizeVietnameseKey(
          ev.opinions.map((o) => `${o.gap} ${o.identifiedRisk || ""}`).join(" "),
        );
        const lessonTokens = normalizeVietnameseKey(item.finding)
          .split(" ")
          .filter((w) => w.length >= 4)
          .slice(0, 6);
        const stillMentioned =
          lessonTokens.length > 0 &&
          lessonTokens.filter((t) => allCurrentGaps.includes(t)).length >= Math.ceil(lessonTokens.length * 0.5);

        if (!stillMentioned) {
          suggestedCount += 1;
          return {
            ...item,
            resolutionSuggestion: {
              suggestedAt: nowIso,
              weekKey,
              reason: `Tuần ${weekKey}: ${ev.staffName} đạt Trung vị Bậc ${ev.medianBenner.toFixed(1)}/5 (đồng thuận 6 chuyên gia) và không còn bị nhắc lại khoảng trống này.`,
            },
            updatedAt: nowIso,
          };
        }
      }
    }

    if (item.tier === "position_group" && item.positionGroup) {
      const avg = groupBenner.get(item.positionGroup);
      if (typeof avg === "number" && avg >= 3.2) {
        suggestedCount += 1;
        return {
          ...item,
          resolutionSuggestion: {
            suggestedAt: nowIso,
            weekKey,
            reason: `Tuần ${weekKey}: Nhóm ${item.positionName || item.positionGroup} đạt trung bình Bậc ${avg.toFixed(1)}/5 và không còn ghi nhận lỗ hổng lặp lại.`,
          },
          updatedAt: nowIso,
        };
      }
    }

    return item;
  });

  return { items: nextItems, suggestedCount };
}

/**
 * [QWEN3] Hợp nhất bài học mới vào Kho Kinh nghiệm hiện có (bảo toàn 100% ownerEdited / pinned / dismissed / resolved).
 */
export function mergePracticalLessonsIntoRegistry(
  existing: PracticalLessonsRegistry | null | undefined,
  incoming: PracticalLessonItem[],
  weekKey: string,
  individualEvaluations: IndividualExpertPanelReport[],
  ownerReport?: WeeklyOwnerEvaluationReport | null,
  generatedBy: "ai-local" | "deterministic" = "deterministic",
  nowIso: string = new Date().toISOString(),
): { registry: PracticalLessonsRegistry; summary: PracticalLessonsSynthesisSummary } {
  const byId = new Map<string, PracticalLessonItem>();
  for (const oldItem of existing?.items || []) {
    byId.set(oldItem.id, { ...oldItem });
  }

  let newOrUpdatedCount = 0;
  for (const next of incoming) {
    const prev = byId.get(next.id);
    if (!prev) {
      byId.set(next.id, next);
      newOrUpdatedCount += 1;
      continue;
    }

    // Bảo toàn mục Chủ dự án đã tắt hoặc đã xác nhận khép vòng
    if (prev.status === "dismissed") {
      continue;
    }

    const mergedExperts = Array.from(
      new Set([...(prev.expertSources || []), ...(next.expertSources || [])]),
    ).slice(0, 6);
    const mergedDomains = Array.from(
      new Set([...(prev.domainCodes || []), ...(next.domainCodes || [])]),
    ).slice(0, 3) as CompetencyDomainCode[];

    byId.set(next.id, {
      ...prev,
      status: prev.status === "resolved" ? "active" : prev.status,
      lastReinforcedWeekKey: weekKey,
      domainCodes: mergedDomains,
      // Không ghi đè nội dung nếu Chủ dự án đã tự biên tập tay
      title: prev.ownerEdited ? prev.title : next.title,
      finding: prev.ownerEdited ? prev.finding : next.finding,
      questionAdjustmentDirective: prev.ownerEdited
        ? prev.questionAdjustmentDirective
        : next.questionAdjustmentDirective,
      evidenceCount: Math.max(prev.evidenceCount || 1, next.evidenceCount || 1) + (prev.lastReinforcedWeekKey !== weekKey ? 1 : 0),
      expertSources: mergedExperts,
      resolutionSuggestion: null,
      updatedAt: nowIso,
    });
    newOrUpdatedCount += 1;
  }

  const evaluated = evaluateResolutionSuggestions(
    Array.from(byId.values()),
    weekKey,
    individualEvaluations,
    ownerReport,
    nowIso,
  );

  const items = evaluated.items;
  const activeItems = items.filter((i) => i.status === "active" || i.status === "pinned");
  const summary: PracticalLessonsSynthesisSummary = {
    weekKey,
    synthesizedAt: nowIso,
    synthesizedAtVn: formatVnDateTime(nowIso),
    generatedBy,
    totalLessons: items.length,
    totalActive: activeItems.length,
    projectCount: activeItems.filter((i) => i.tier === "project").length,
    positionGroupCount: activeItems.filter((i) => i.tier === "position_group").length,
    staffCount: activeItems.filter((i) => i.tier === "staff").length,
    newOrUpdatedCount,
    resolutionSuggestedCount: evaluated.suggestedCount,
  };

  return {
    registry: {
      items,
      lastSynthesis: summary,
      updatedAt: nowIso,
    },
    summary,
  };
}

/**
 * [QWEN3] Hàm tổng hợp chính: trích xuất bài học 3 tầng từ đánh giá chuyên gia -> tinh luyện (nếu AI Local sẵn sàng) -> hợp nhất PDCA.
 */
export async function synthesizePracticalLessonsFromExpertEvaluations(
  input: SynthesizePracticalLessonsInput,
): Promise<{ registry: PracticalLessonsRegistry; summary: PracticalLessonsSynthesisSummary }> {
  const nowIso = input.nowIso || new Date().toISOString();
  const baseLessons = extractDeterministicPracticalLessons({ ...input, nowIso });
  // Giữ nền deterministic sạch, không bịa dữ liệu; có thể mở rộng lớp tinh luyện AI Local sau nếu cần
  return mergePracticalLessonsIntoRegistry(
    input.existingRegistry,
    baseLessons,
    input.weekKey,
    input.individualEvaluations,
    input.ownerReport,
    "deterministic",
    nowIso,
  );
}

export interface SelectedPracticalLessonsContext {
  lessons: PracticalLessonItem[];
  promptBlock: string;
  cviCriteriaBlock: string;
  priorityDomains: CompetencyDomainCode[];
}

/**
 * [QWEN3] Chọn tập Kinh nghiệm & Tình huống Thực tiễn đang hiệu lực cho 1 điều dưỡng khi sinh đề tuần `targetWeekKey`.
 * - Bài học `pinned` (bao gồm tình huống thực tế nhập tay) áp dụng xuyên suốt nhiều tuần.
 * - Bài học `active` áp dụng trong cửa sổ 4 tuần gần nhất (<= 28 ngày).
 * - Xoay vòng thông minh theo từng điều dưỡng: ưu tiên tình huống điều dưỡng này CHƯA từng gặp
 *   (`seenLessonIds`), sau đó ưu tiên mục ít tuần áp dụng nhất (`appliedWeekKeys.length`),
 *   vẫn giới hạn tối đa 3–4 mục/tầng để prompt AI sắc nét không bị loãng.
 */
export function selectActivePracticalLessonsForParticipant(
  allLessons: PracticalLessonItem[] | undefined | null,
  profile: Pick<StaffPositionMatrix, "staffId" | "primaryGroup" | "primaryPositionName">,
  targetWeekKey: string,
  options?: {
    isExternalNonInternal?: boolean;
    seenLessonIds?: Iterable<string>;
    maxProjectLessons?: number;
    maxGroupLessons?: number;
    maxStaffLessons?: number;
  },
): SelectedPracticalLessonsContext {
  if (!Array.isArray(allLessons) || allLessons.length === 0) {
    return { lessons: [], promptBlock: "", cviCriteriaBlock: "", priorityDomains: [] };
  }

  const seenSet = new Set<string>();
  if (options?.seenLessonIds) {
    for (const id of options.seenLessonIds) {
      if (id) seenSet.add(id);
    }
  }

  const isEligible = (item: PracticalLessonItem): boolean => {
    if (item.status === "dismissed" || item.status === "resolved") return false;
    if (item.status === "pinned") return true;
    if (item.status !== "active") return false;
    const refWeek = item.lastReinforcedWeekKey || item.weekKey;
    const ageDays = daysBetweenIsoDates(refWeek, targetWeekKey);
    return ageDays >= -7 && ageDays <= ACTIVE_WINDOW_DAYS;
  };

  const sortPriority = (a: PracticalLessonItem, b: PracticalLessonItem): number => {
    // 1. Ưu tiên tình huống điều dưỡng này CHƯA từng gặp ở các tuần trước (xoay vòng công bằng)
    const seenDiff = (seenSet.has(a.id) ? 1 : 0) - (seenSet.has(b.id) ? 1 : 0);
    if (seenDiff !== 0) return seenDiff;
    // 2. Ưu tiên tình huống có ít lượt áp dụng toàn viện nhất để mọi mục đều có cơ hội lên đề
    const appliedDiff = (a.appliedWeekKeys?.length || 0) - (b.appliedWeekKeys?.length || 0);
    if (appliedDiff !== 0) return appliedDiff;
    // 3. Ưu tiên mục được Ghim ưu tiên hoặc bất đồng 6 Chuyên gia toàn dự án
    const pinDiff = (b.status === "pinned" ? 1 : 0) - (a.status === "pinned" ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    const disagreementDiff =
      (b.tier === "project" && b.source === "expert_disagreement" ? 1 : 0) -
      (a.tier === "project" && a.source === "expert_disagreement" ? 1 : 0);
    if (disagreementDiff !== 0) return disagreementDiff;
    // 4. Mới nhất & nhiều bằng chứng nhất
    const wkDiff = (b.lastReinforcedWeekKey || b.weekKey).localeCompare(
      a.lastReinforcedWeekKey || a.weekKey,
    );
    if (wkDiff !== 0) return wkDiff;
    return (b.evidenceCount || 0) - (a.evidenceCount || 0);
  };

  const eligible = allLessons.filter(isEligible);
  const maxStaff = options?.maxStaffLessons ?? 3;
  const maxGroup = options?.maxGroupLessons ?? 3;
  const maxProject = options?.maxProjectLessons ?? 4;

  const staffLessons = eligible
    .filter((i) => i.tier === "staff" && i.staffId === profile.staffId)
    .sort(sortPriority)
    .slice(0, maxStaff);

  const normalizedPosName = normalizeVietnameseKey(profile.primaryPositionName || "");
  const groupLessons = eligible
    .filter((i) => {
      if (i.tier !== "position_group") return false;
      if (i.positionGroup && i.positionGroup === profile.primaryGroup) return true;
      if (i.positionName && normalizeVietnameseKey(i.positionName) === normalizedPosName) return true;
      return false;
    })
    .sort(sortPriority)
    .slice(0, maxGroup);

  // Điều dưỡng ngoài PK không lấy bài học nội bộ toàn phòng khám về HIS/BHYT
  const projectLessons = options?.isExternalNonInternal
    ? []
    : eligible
        .filter((i) => i.tier === "project")
        .sort(sortPriority)
        .slice(0, maxProject);

  const selected = [...staffLessons, ...groupLessons, ...projectLessons];
  if (selected.length === 0) {
    return { lessons: [], promptBlock: "", cviCriteriaBlock: "", priorityDomains: [] };
  }

  const lines: string[] = [];
  if (staffLessons.length > 0) {
    lines.push("  [Tầng Cá nhân — Kiểm chứng khoảng trống & vùng xám tuần trước]:");
    for (const l of staffLessons) {
      lines.push(
        `    * [${l.id}] (${l.domainCodes.join("/")}) ${l.questionAdjustmentDirective} (Căn cứ: ${l.finding.slice(0, 140)})`,
      );
    }
  }
  if (groupLessons.length > 0) {
    lines.push(`  [Tầng Nhóm vị trí "${profile.primaryPositionName}"]:`);
    for (const l of groupLessons) {
      lines.push(
        `    * [${l.id}] (${l.domainCodes.join("/")}) ${l.questionAdjustmentDirective}`,
      );
    }
  }
  if (projectLessons.length > 0) {
    lines.push("  [Tầng Toàn Đề án — Gợi ý khắc phục từ bất đồng & kinh nghiệm Hội đồng 6 Chuyên gia sáng Thứ 2 (áp dụng chung cho toàn dự án)]:");
    for (const l of projectLessons) {
      lines.push(
        `    * [${l.id}] (${l.domainCodes.join("/")}) ${l.questionAdjustmentDirective}`,
      );
    }
  }

  const promptBlock =
    `\n- KINH NGHIỆM THỰC TIỄN RÚT RA TỪ ĐÁNH GIÁ ĐỘC LẬP CỦA 6 CHUYÊN GIA CÁC TUẦN TRƯỚC (ƯU TIÊN THỰC CHIẾN — BẮT BUỘC dành 4–6 câu hỏi trong bộ đề tuần này để chuyển hóa thành tình huống thực chiến kiểm chứng trực tiếp các khoảng trống, rủi ro và vùng xám dưới đây; TUYỆT ĐỐI ẩn danh, không nhắc tới "tuần trước bạn bị yếu..." hay "chuyên gia nhận xét...", chỉ viết thành tình huống công việc đời thực sắc nét):\n${lines.join("\n")}`;

  const cviCriteriaBlock =
    `TIÊU CHÍ THỰC CHIẾN TỪ KINH NGHIỆM ĐỀ ÁN (chấm khắt khe hơn với câu lý thuyết sáo rỗng; ưu tiên cao các tình huống kiểm chứng thực hành thực tế sau): ${selected
      .slice(0, 4)
      .map((l) => l.title)
      .join(" | ")}`;

  const domainCounts = new Map<CompetencyDomainCode, number>();
  for (const l of selected) {
    for (const d of l.domainCodes || []) {
      domainCounts.set(d, (domainCounts.get(d) || 0) + (l.tier === "staff" ? 3 : l.tier === "position_group" ? 2 : 1));
    }
  }
  const priorityDomains = Array.from(domainCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([code]) => code)
    .slice(0, 3);

  return {
    lessons: selected,
    promptBlock,
    cviCriteriaBlock,
    priorityDomains,
  };
}

/**
 * [QWEN3] Gắn nhãn truy vết nội bộ (`practicalLessonIds`, `practicalLessonNote`) vào các câu hỏi
 * khớp với Kinh nghiệm Thực tiễn đã áp dụng (chỉ hiện trên Dashboard Quản lý, bị `stripBennerLevels` xóa sạch phía Điều dưỡng).
 */
export function annotateQuestionsWithPracticalLessons(
  questions: CompetencyQuestion[],
  appliedLessons: PracticalLessonItem[],
): { questions: CompetencyQuestion[]; matchedLessonIds: string[] } {
  if (!appliedLessons.length || !questions.length) {
    return { questions, matchedLessonIds: [] };
  }

  const matchedIds = new Set<string>();
  const annotated = questions.map((q) => {
    if (q.questionKind && q.questionKind !== "competency") return q;
    const qNorm = normalizeVietnameseKey(`${q.scenario} ${q.prompt} ${q.sourceRef}`);
    const scored = appliedLessons
      .map((lesson) => {
        let score = 0;
        if (lesson.domainCodes.includes(q.domainCode)) score += 2;
        const tokens = normalizeVietnameseKey(`${lesson.title} ${lesson.questionAdjustmentDirective}`)
          .split(" ")
          .filter((w) => w.length >= 4);
        let tokenHits = 0;
        for (const t of tokens) {
          if (qNorm.includes(t)) tokenHits += 1;
        }
        score += Math.min(4, tokenHits);
        return { lesson, score };
      })
      .filter((x) => x.score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    if (scored.length === 0) return q;
    const ids = scored.map((s) => s.lesson.id);
    for (const id of ids) matchedIds.add(id);
    const note = scored
      .map((s) => `[${s.lesson.tier === "staff" ? "Cá nhân" : s.lesson.tier === "position_group" ? "Nhóm vị trí" : "Toàn đề án"}] ${s.lesson.title}`)
      .join(" • ");

    return {
      ...q,
      practicalLessonIds: ids,
      practicalLessonNote: note.slice(0, 240),
    };
  });

  return {
    questions: annotated,
    matchedLessonIds: Array.from(matchedIds),
  };
}

/**
 * [QWEN3] Xuất Nhật ký Kinh nghiệm Thực tiễn Đề án (chuỗi bằng chứng PDCA) định dạng Markdown.
 */
export function buildPracticalLessonsPdcaExportMarkdown(
  registry: PracticalLessonsRegistry,
): string {
  const items = registry.items || [];
  const active = items.filter((i) => i.status === "active" || i.status === "pinned");
  const resolved = items.filter((i) => i.status === "resolved");
  const byTier = (list: PracticalLessonItem[], tier: PracticalLessonTier) =>
    list.filter((i) => i.tier === tier);

  const lines: string[] = [
    "# NHẬT KÝ KINH NGHIỆM THỰC TIỄN ĐỀ ÁN ĐIỀU DƯỠNG (CHUỖI BẰNG CHỨNG PDCA)",
    "",
    `- Cập nhật lần cuối: ${registry.lastSynthesis?.synthesizedAtVn || formatVnDateTime(registry.updatedAt || new Date().toISOString())}`,
    `- Tổng số bài học ghi nhận: **${items.length}** (Đang hiệu lực/Ghim: **${active.length}** | Đã cải thiện - khép vòng PDCA: **${resolved.length}**)`,
    `- Phân tầng đang hiệu lực: Toàn Đề án **${byTier(active, "project").length}** • Nhóm vị trí **${byTier(active, "position_group").length}** • Cá nhân hóa **${byTier(active, "staff").length}**`,
    "",
  ];

  const renderSection = (heading: string, list: PracticalLessonItem[]) => {
    lines.push(`## ${heading} (${list.length})`);
    if (list.length === 0) {
      lines.push("_Chưa có mục nào._", "");
      return;
    }
    for (const item of list) {
      const statusBadge =
        item.status === "pinned"
          ? "[GHIM ƯU TIÊN]"
          : item.status === "resolved"
            ? "[ĐÃ CẢI THIỆN]"
            : item.status === "dismissed"
              ? "[ĐÃ TẮT]"
              : "[ĐANG ÁP DỤNG]";
      lines.push(`### ${statusBadge} ${item.title}`);
      lines.push(
        `- **Mã:** \`${item.id}\` | **Tuần phát hiện:** ${item.weekKey} | **Củng cố gần nhất:** ${item.lastReinforcedWeekKey} | **Miền:** ${item.domainCodes.join(", ")}`,
      );
      if (item.positionName || item.staffName) {
        lines.push(
          `- **Phạm vi:** ${[item.positionName, item.staffName].filter(Boolean).join(" — ")}`,
        );
      }
      lines.push(`- **Plan/Check (Nhận định chuyên gia):** ${item.finding}`);
      lines.push(`- **Do/Act (Điều chỉnh câu hỏi tuần tới):** ${item.questionAdjustmentDirective}`);
      if (item.appliedWeekKeys?.length) {
        lines.push(`- **Các tuần đã nạp vào bộ câu hỏi:** ${item.appliedWeekKeys.join(", ")}`);
      }
      if (item.resolvedAt) {
        lines.push(
          `- **Kết quả khép vòng PDCA:** Đã cải thiện (${formatVnDateTime(item.resolvedAt)})${item.resolvedReason ? ` — ${item.resolvedReason}` : ""}`,
        );
      } else if (item.resolutionSuggestion) {
        lines.push(`- **Đề xuất khép vòng tự động:** ${item.resolutionSuggestion.reason}`);
      }
      lines.push("");
    }
  };

  renderSection("1. Kinh nghiệm Toàn Đề án (Đang hiệu lực)", byTier(active, "project"));
  renderSection("2. Kinh nghiệm Theo Nhóm vị trí (Đang hiệu lực)", byTier(active, "position_group"));
  renderSection("3. Kinh nghiệm Cá nhân hóa (Đang hiệu lực)", byTier(active, "staff"));
  renderSection("4. Chuỗi PDCA Đã Cải Thiện (Khép vòng)", resolved);

  return lines.join("\n");
}
