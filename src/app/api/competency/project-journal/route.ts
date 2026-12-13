import { NextRequest, NextResponse } from "next/server";
import { getUserContext } from "@/lib/session";
import { loadCompetencySnapshot } from "@/lib/competency-store";
import { resolveCompletedSurveyWeekKey } from "@/lib/competency-weekly-report";
import {
  saveOwnerEditedProjectJournal,
  synthesizeAndSaveWeeklyProjectJournal,
  type ProjectJournalOwnerPatch,
} from "@/lib/project-journal-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

async function checkManagerAccess() {
  const { authEnabled, user } = await getUserContext({ required: false });
  if (!authEnabled) return { allowed: true, user };
  if (!user) return { allowed: false, user: null };
  const allowed =
    user.role === "admin" ||
    user.role === "coordinator" ||
    PRIVILEGED_EMAILS.has(user.email.toLowerCase());
  return { allowed, user };
}

/**
 * [QWEN3] GET /api/competency/project-journal?weekKey=YYYY-MM-DD
 * Chỉ đọc danh sách Nhật ký Đề án theo tuần & danh sách tuần khả dụng cho Chủ dự án.
 */
export async function GET(req: NextRequest) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Chỉ dành cho Chủ dự án / Quản lý." },
        { status: 403 },
      );
    }

    const requestedWeek = (req.nextUrl.searchParams.get("weekKey") || "").trim();
    const snapshot = await loadCompetencySnapshot();
    const suggestedWeekKey = resolveCompletedSurveyWeekKey(new Date());

    const weekSet = new Set<string>();
    for (const j of snapshot.projectJournals) weekSet.add(j.weekKey);
    for (const r of snapshot.weeklyOwnerReports) weekSet.add(r.weekKey);
    for (const sv of snapshot.surveys) {
      if (sv.weekKey) weekSet.add(sv.weekKey);
    }
    weekSet.add(suggestedWeekKey);

    const availableWeekKeys = Array.from(weekSet)
      .filter((wk) => /^\d{4}-\d{2}-\d{2}$/.test(wk))
      .sort((a, b) => b.localeCompare(a));

    const selectedWeekKey =
      requestedWeek || snapshot.projectJournals[0]?.weekKey || availableWeekKeys[0] || suggestedWeekKey;
    const selectedJournal =
      snapshot.projectJournals.find((j) => j.weekKey === selectedWeekKey) || null;

    return NextResponse.json({
      ok: true,
      suggestedWeekKey,
      selectedWeekKey,
      availableWeekKeys,
      journals: snapshot.projectJournals,
      selectedJournal,
    });
  } catch (err) {
    console.error("[project-journal GET]", err);
    return NextResponse.json(
      { ok: false, error: "Không thể tải Nhật ký Đề án theo tuần." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/project-journal
 * Hỗ trợ:
 * - action: "synthesize" — Tổng hợp/làm mới bản nháp từ dữ liệu thực tế tuần `weekKey`
 * - action: "save" — Lưu nội dung Chủ dự án chỉnh sửa / ghi chú thực tế
 * - action: "finalize" — Chốt minh chứng tuần `weekKey`
 * - action: "reopen" — Mở lại trạng thái bản nháp để tiếp tục cập nhật
 */
export async function POST(req: NextRequest) {
  try {
    const { allowed, user } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Chỉ dành cho Chủ dự án / Quản lý." },
        { status: 403 },
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      weekKey?: string;
      preserveOwnerEdits?: boolean;
      patch?: ProjectJournalOwnerPatch;
    };

    const action = String(body.action || "").trim();
    const weekKey = String(body.weekKey || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) {
      return NextResponse.json(
        { ok: false, error: "Thiếu hoặc sai định dạng weekKey (YYYY-MM-DD)." },
        { status: 400 },
      );
    }

    const editorLabel = user?.name || user?.email || "Chủ dự án";

    if (action === "synthesize") {
      const result = await synthesizeAndSaveWeeklyProjectJournal({
        weekKey,
        generatedBy: "manual_synthesis",
        preserveOwnerEdits: body.preserveOwnerEdits !== false,
      });
      return NextResponse.json({
        ok: true,
        action,
        journal: result.journal,
        saved: result.saved,
      });
    }

    if (action === "save") {
      const updated = await saveOwnerEditedProjectJournal({
        weekKey,
        patch: body.patch || {},
        editorLabel,
      });
      return NextResponse.json({
        ok: true,
        action,
        journal: updated,
      });
    }

    if (action === "finalize") {
      const updated = await saveOwnerEditedProjectJournal({
        weekKey,
        patch: { ...(body.patch || {}), status: "finalized" },
        editorLabel,
      });
      return NextResponse.json({
        ok: true,
        action,
        journal: updated,
      });
    }

    if (action === "reopen") {
      const updated = await saveOwnerEditedProjectJournal({
        weekKey,
        patch: { status: "draft" },
        editorLabel,
      });
      return NextResponse.json({
        ok: true,
        action,
        journal: updated,
      });
    }

    return NextResponse.json(
      { ok: false, error: `Hành động không hợp lệ: ${action}` },
      { status: 400 },
    );
  } catch (err) {
    console.error("[project-journal POST]", err);
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật Nhật ký Đề án." },
      { status: 500 },
    );
  }
}
