import { describe, expect, it } from "vitest";
import {
  auditProjectJournalPrivacy,
  buildWeeklyProjectJournalDraft,
  computeProjectWeekNumber,
  formatWeekDateRangeVn,
  getIsoWeekNumber,
  sanitizeProjectJournalForPrivacy,
} from "@/lib/project-journal";
import {
  buildConsolidatedProjectJournalMarkdown,
  buildConsolidatedProjectJournalWordHtml,
  buildProjectJournalMarkdown,
  buildProjectJournalWordHtml,
} from "@/lib/project-journal-export";
import type { PracticalLessonsRegistry } from "@/lib/types";

const EMPTY_LESSONS: PracticalLessonsRegistry = {
  items: [],
  lastSynthesis: null,
  updatedAt: "2026-12-12T00:00:00.000Z",
};

const PROTECTED = {
  names: ["Nguyễn Phú Thịnh", "Trần Thị Minh Thư", "Nguyễn Thị Kiều Trang"],
  emails: ["thinhnp@pnt.edu.vn", "thuttm@pnt.edu.vn"],
  staffIds: ["staff-thinh-01", "ext-kieutrang-01"],
};

describe("WeeklyProjectJournal core & privacy audit", () => {
  it("computes ISO week, project week number and Vietnamese date range accurately", () => {
    expect(getIsoWeekNumber("2026-11-30")).toBe(49);
    expect(getIsoWeekNumber("2026-12-07")).toBe(50);
    expect(computeProjectWeekNumber("2026-11-30")).toBe(1);
    expect(computeProjectWeekNumber("2026-12-07")).toBe(2);
    expect(formatWeekDateRangeVn("2026-11-30")).toBe("30/11/2026 – 06/12/2026");
    expect(formatWeekDateRangeVn("2026-12-07")).toBe("07/12/2026 – 13/12/2026");
  });

  it("builds non-technical 100% anonymous journal drafts for Week 49 and Week 50", () => {
    const w49 = buildWeeklyProjectJournalDraft({
      weekKey: "2026-11-30",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 16 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: {
        endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn hướng tới Bệnh viện 2030.",
        phaseFocus: "Phát triển CSKH & khảo sát năng lực ngoại trú.",
      },
      weeklyHotspots: [],
      magazineIssues: [
        {
          issueNumber: 1,
          title: "Khởi động Đề án Phát triển Điều dưỡng Ngoại trú",
          publishDate: "2026-12-01",
        },
      ],
      protectedIdentifiers: PROTECTED,
      generatedBy: "historical_backfill",
    });

    expect(w49.projectWeekNumber).toBe(1);
    expect(w49.weekNumber).toBe(49);
    expect(w49.privacyAudit.passed).toBe(true);
    expect(w49.metrics.consentConfirmedCount).toBe(16);
    expect(w49.metrics.magazineIssuesInWeek.length).toBe(1);

    const serialized = JSON.stringify(w49);
    expect(serialized).not.toMatch(/Google Sheets|TypeScript|marker-row|SHEET_HEADERS|git commit/i);
  });

  it("redacts any accidentally entered personal identifiers and passes privacy audit", () => {
    const draft = buildWeeklyProjectJournalDraft({
      weekKey: "2026-12-07",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 18 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: { endGoal: "Mục tiêu 2030", phaseFocus: "PDCA" },
      weeklyHotspots: ["Trao đổi với Nguyễn Phú Thịnh (thinhnp@pnt.edu.vn) về lịch đo sinh hiệu"],
      magazineIssues: [],
      protectedIdentifiers: PROTECTED,
      generatedBy: "manual_synthesis",
    });

    expect(draft.privacyAudit.passed).toBe(true);
    const fullText = JSON.stringify(draft);
    expect(fullText).not.toContain("Nguyễn Phú Thịnh");
    expect(fullText).not.toContain("thinhnp@pnt.edu.vn");

    const dirty = {
      ...draft,
      ownerFieldNotes: "Họp riêng với Trần Thị Minh Thư và mã staff-thinh-01",
    };
    const auditBefore = auditProjectJournalPrivacy(dirty, PROTECTED);
    expect(auditBefore.passed).toBe(false);
    expect(auditBefore.violations.length).toBeGreaterThan(0);

    const cleaned = sanitizeProjectJournalForPrivacy(dirty, PROTECTED);
    expect(cleaned.privacyAudit.passed).toBe(true);
    expect(cleaned.ownerFieldNotes).not.toContain("Trần Thị Minh Thư");
    expect(cleaned.ownerFieldNotes).not.toContain("staff-thinh-01");
  });

  it("preserves ownerFieldNotes and finalized status on re-synthesis", () => {
    const first = buildWeeklyProjectJournalDraft({
      weekKey: "2026-12-07",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 18 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: { endGoal: "Mục tiêu", phaseFocus: "Trọng tâm" },
      weeklyHotspots: [],
      magazineIssues: [],
      protectedIdentifiers: PROTECTED,
      generatedBy: "manual_synthesis",
    });

    const finalized = {
      ...first,
      status: "finalized" as const,
      finalizedAt: "2026-12-13T01:00:00.000Z",
      finalizedBy: "Chủ dự án",
      ownerFieldNotes: "Ban Giám đốc ghi nhận tinh thần tích cực của đội ngũ trong giao ban tuần.",
    };

    const resynthesized = buildWeeklyProjectJournalDraft({
      weekKey: "2026-12-07",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 19 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: { endGoal: "Mục tiêu", phaseFocus: "Trọng tâm" },
      weeklyHotspots: [],
      magazineIssues: [],
      protectedIdentifiers: PROTECTED,
      existingJournal: finalized,
      generatedBy: "auto_monday",
      preserveOwnerEdits: true,
    });

    expect(resynthesized.ownerFieldNotes).toBe(finalized.ownerFieldNotes);
    expect(resynthesized.status).toBe("finalized");
    expect(resynthesized.metrics.consentConfirmedCount).toBe(19);
  });

  it("exports valid Markdown and A4 Word HTML for single week and consolidated multi-week ledger", () => {
    const j1 = buildWeeklyProjectJournalDraft({
      weekKey: "2026-11-30",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 16 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: { endGoal: "Mục tiêu", phaseFocus: "Trọng tâm" },
      weeklyHotspots: [],
      magazineIssues: [],
      protectedIdentifiers: PROTECTED,
      generatedBy: "historical_backfill",
    });
    const j2 = buildWeeklyProjectJournalDraft({
      weekKey: "2026-12-07",
      ownerReport: null,
      teamReport: null,
      surveysInWeek: [],
      consentStats: { totalInvited: 24, confirmedCount: 18 },
      practicalLessonsRegistry: EMPTY_LESSONS,
      projectDirection: { endGoal: "Mục tiêu", phaseFocus: "Trọng tâm" },
      weeklyHotspots: [],
      magazineIssues: [],
      protectedIdentifiers: PROTECTED,
      generatedBy: "historical_backfill",
    });

    const mdSingle = buildProjectJournalMarkdown(j1);
    expect(mdSingle).toContain("## 1. Mục tiêu trọng tâm của tuần");
    expect(mdSingle).toContain("## 6. Ghi nhận thực tế của Chủ dự án");
    expect(mdSingle).toContain("30/11/2026 – 06/12/2026");

    const mdConsolidated = buildConsolidatedProjectJournalMarkdown([j2, j1]);
    expect(mdConsolidated).toContain("SỔ NHẬT KÝ TIẾN TRÌNH ĐỀ ÁN");
    expect(mdConsolidated.indexOf("Tuần 1")).toBeLessThan(mdConsolidated.indexOf("Tuần 2"));

    const htmlSingle = buildProjectJournalWordHtml(j1, false);
    expect(htmlSingle).toContain("@page { size: A4;");
    expect(htmlSingle).toContain("NGƯỜI LẬP NHẬT KÝ / CHỦ DỰ ÁN");

    const htmlConsolidated = buildConsolidatedProjectJournalWordHtml([j2, j1], true);
    expect(htmlConsolidated).toContain("SỔ NHẬT KÝ TIẾN TRÌNH ĐỀ ÁN");
    expect(htmlConsolidated).toContain("window.print()");
  });
});
