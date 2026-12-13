/**
 * [QWEN3] Dịch vụ tổng hợp, lưu trữ và cập nhật Nhật ký Đề án theo tuần từ dữ liệu thực tế.
 */

import fs from "node:fs";
import path from "node:path";
import { getAppData } from "@/lib/repository";
import { listProjectConsents } from "@/lib/project-consent-store";
import {
  getWeeklyProjectJournal,
  loadCompetencySnapshot,
  saveWeeklyProjectJournal,
} from "@/lib/competency-store";
import {
  buildWeeklyProjectJournalDraft,
  sanitizeProjectJournalForPrivacy,
  type MagazineIssueSummaryInput,
  type ProtectedIdentityList,
} from "@/lib/project-journal";
import type {
  ProjectJournalActivityGroup,
  ProjectJournalSource,
  WeeklyProjectJournal,
} from "@/lib/types";

function loadMagazineIssuesSummary(): MagazineIssueSummaryInput[] {
  try {
    const filePath = path.join(process.cwd(), "data", "magazine-issues.json");
    if (!fs.existsSync(filePath)) return [];
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item) => ({
        issueNumber: Number(item.issueNumber || 0),
        title: String(item.title || "").trim(),
        publishDate: String(item.publishDate || "").trim(),
        status: String(item.status || "").trim(),
      }))
      .filter((item) => item.issueNumber > 0 && item.title.length > 0 && item.publishDate.length > 0);
  } catch {
    return [];
  }
}

async function buildProtectedIdentifiers(): Promise<{
  protectedIdentifiers: ProtectedIdentityList;
  consentStats: { totalInvited: number; confirmedCount: number };
}> {
  const [appData, consents] = await Promise.all([
    getAppData(),
    listProjectConsents().catch(() => []),
  ]);

  const names = new Set<string>();
  const emails = new Set<string>();
  const staffIds = new Set<string>();

  for (const s of appData.staff || []) {
    if (s.name) names.add(s.name);
    if (s.email) emails.add(s.email);
    if (s.id) staffIds.add(s.id);
  }
  for (const ext of appData.externalSubscribers || []) {
    if (ext.name) names.add(ext.name);
    if (ext.email) emails.add(ext.email);
    if (ext.id) staffIds.add(ext.id);
  }
  for (const c of consents) {
    if (c.email) emails.add(c.email);
  }

  const confirmedCount = consents.filter((c) => c.status === "confirmed").length;

  return {
    protectedIdentifiers: {
      names: Array.from(names),
      emails: Array.from(emails),
      staffIds: Array.from(staffIds),
    },
    consentStats: {
      totalInvited: consents.length,
      confirmedCount,
    },
  };
}

/**
 * [QWEN3] Tổng hợp tự động (và tùy chọn lưu) Nhật ký Đề án cho 1 tuần `weekKey`.
 * - Bảo toàn Ghi nhận Chủ dự án và trạng thái `finalized` khi chạy tự động định kỳ.
 * - Luôn qua cổng kiểm toán 100% ẩn danh nhân sự trước khi lưu.
 */
export async function synthesizeAndSaveWeeklyProjectJournal(params: {
  weekKey: string;
  generatedBy?: ProjectJournalSource;
  preserveOwnerEdits?: boolean;
  dryRun?: boolean;
}): Promise<{ journal: WeeklyProjectJournal; saved: boolean; skippedFinalized: boolean }> {
  const {
    weekKey,
    generatedBy = "manual_synthesis",
    preserveOwnerEdits = true,
    dryRun = false,
  } = params;

  const [snapshot, identityBundle] = await Promise.all([
    loadCompetencySnapshot(),
    buildProtectedIdentifiers(),
  ]);

  const existingJournal =
    snapshot.projectJournals.find((j) => j.weekKey === weekKey) || null;

  // Nếu chạy tự động Thứ Hai mà Chủ dự án đã chốt minh chứng tuần này, không tự ghi đè
  if (generatedBy === "auto_monday" && existingJournal?.status === "finalized") {
    return { journal: existingJournal, saved: false, skippedFinalized: true };
  }

  const ownerReport =
    snapshot.weeklyOwnerReports.find((r) => r.weekKey === weekKey) || null;
  const teamReport =
    snapshot.weeklyTeamReports.find((r) => r.weekKey === weekKey) || null;
  const teamExternalReport =
    snapshot.weeklyExternalTeamReports.find((r) => r.weekKey === weekKey) || null;
  const surveysInWeek = snapshot.surveys.filter((s) => s.weekKey === weekKey);
  const weeklyHotspots = snapshot.getWeeklyHotspots(weekKey);
  const magazineIssues = loadMagazineIssuesSummary();

  const journal = buildWeeklyProjectJournalDraft({
    weekKey,
    ownerReport,
    teamReport,
    teamExternalReport,
    surveysInWeek,
    consentStats: identityBundle.consentStats,
    practicalLessonsRegistry: snapshot.practicalLessonsRegistry,
    projectDirection: snapshot.projectDirection,
    weeklyHotspots,
    magazineIssues,
    protectedIdentifiers: identityBundle.protectedIdentifiers,
    existingJournal,
    generatedBy,
    preserveOwnerEdits,
  });

  if (dryRun) {
    return { journal, saved: false, skippedFinalized: false };
  }

  const savedJournal = await saveWeeklyProjectJournal(journal);
  return { journal: savedJournal, saved: true, skippedFinalized: false };
}

export interface ProjectJournalOwnerPatch {
  title?: string;
  projectPhase?: string;
  objectives?: string[];
  activities?: ProjectJournalActivityGroup[];
  quantitativeHighlights?: string[];
  challengesAndAdjustments?: string[];
  lessonsAndNextWeekPlan?: string[];
  ownerFieldNotes?: string;
  status?: "draft" | "finalized";
}

/**
 * [QWEN3] Lưu chỉnh sửa trực tiếp của Chủ dự án (luôn lọc ẩn danh trước khi lưu).
 */
export async function saveOwnerEditedProjectJournal(params: {
  weekKey: string;
  patch: ProjectJournalOwnerPatch;
  editorLabel: string;
}): Promise<WeeklyProjectJournal> {
  const { weekKey, patch, editorLabel } = params;
  const [existing, identityBundle] = await Promise.all([
    getWeeklyProjectJournal(weekKey),
    buildProtectedIdentifiers(),
  ]);

  let base = existing;
  if (!base) {
    const synthesized = await synthesizeAndSaveWeeklyProjectJournal({
      weekKey,
      generatedBy: "manual_synthesis",
      dryRun: true,
    });
    base = synthesized.journal;
  }

  const nowIso = new Date().toISOString();
  const nextStatus = patch.status ?? base.status;
  const nextFinalizedAt =
    nextStatus === "finalized"
      ? base.finalizedAt || nowIso
      : null;
  const nextFinalizedBy =
    nextStatus === "finalized"
      ? base.finalizedBy || editorLabel
      : null;

  const merged: WeeklyProjectJournal = {
    ...base,
    title: typeof patch.title === "string" && patch.title.trim() ? patch.title.trim() : base.title,
    projectPhase:
      typeof patch.projectPhase === "string" && patch.projectPhase.trim()
        ? patch.projectPhase.trim()
        : base.projectPhase,
    objectives: Array.isArray(patch.objectives)
      ? patch.objectives.map((s) => s.trim()).filter(Boolean)
      : base.objectives,
    activities: Array.isArray(patch.activities)
      ? patch.activities
          .map((g) => ({
            category: String(g.category || "").trim(),
            items: Array.isArray(g.items)
              ? g.items.map((it) => String(it || "").trim()).filter(Boolean)
              : [],
          }))
          .filter((g) => g.category.length > 0 && g.items.length > 0)
      : base.activities,
    quantitativeHighlights: Array.isArray(patch.quantitativeHighlights)
      ? patch.quantitativeHighlights.map((s) => s.trim()).filter(Boolean)
      : base.quantitativeHighlights,
    challengesAndAdjustments: Array.isArray(patch.challengesAndAdjustments)
      ? patch.challengesAndAdjustments.map((s) => s.trim()).filter(Boolean)
      : base.challengesAndAdjustments,
    lessonsAndNextWeekPlan: Array.isArray(patch.lessonsAndNextWeekPlan)
      ? patch.lessonsAndNextWeekPlan.map((s) => s.trim()).filter(Boolean)
      : base.lessonsAndNextWeekPlan,
    ownerFieldNotes:
      typeof patch.ownerFieldNotes === "string" ? patch.ownerFieldNotes : base.ownerFieldNotes,
    status: nextStatus,
    finalizedAt: nextFinalizedAt,
    finalizedBy: nextFinalizedBy,
    generatedBy: "owner_edited",
    updatedAt: nowIso,
  };

  const sanitized = sanitizeProjectJournalForPrivacy(
    merged,
    identityBundle.protectedIdentifiers,
  );
  return saveWeeklyProjectJournal(sanitized);
}
