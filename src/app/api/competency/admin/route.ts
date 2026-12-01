import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { isAssignableNursingStaff } from "@/lib/schedule";
import {
  COMPETENCY_DOMAIN_CODES,
  isWeekendSurveyWindowOpen,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import { loadCompetencyStore, saveCompetencySurvey } from "@/lib/competency-store";
import { regenerateSingleQuestionWithAI } from "@/lib/competency-ai";
import type { CompetencyDomainCode, CompetencyRadarScores } from "@/lib/types";

export const dynamic = "force-dynamic";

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
 * [QWEN3] GET /api/competency/admin
 * Dữ liệu Dashboard Quản lý:
 * - Bản đồ từng điều dưỡng (kèm cặp 1-1) + Tổng hợp toàn đội ngũ (chế độ ẩn tên họp giao ban)
 * - Danh sách bộ câu hỏi tối Thứ 6 / sáng Thứ 7 để xem trước & gắn cờ sửa
 */
export async function GET() {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Chỉ dành cho quản lý/điều phối." }, { status: 403 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    const [appData, store] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
    ]);

    const nursingStaff = appData.staff.filter(isAssignableNursingStaff);

    const staffReports = nursingStaff.map((member) => {
      const profile = resolveStaffPositionMatrix(
        member,
        appData.positions,
        appData.weeklySchedule,
      );
      const summaries = store.summaries
        .filter((sm) => sm.staffId === member.id)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const latest = summaries[0] || null;
      const currentSurvey = store.surveys.find(
        (s) => s.staffId === member.id && s.weekKey === windowStatus.weekKey,
      );

      return {
        staffId: member.id,
        staffName: member.name,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        totalHours: profile.totalHours,
        anchorBennerLevel: profile.anchorBennerLevel,
        completedWeeksCount: summaries.length,
        latestSummary: latest,
        currentSurvey: currentSurvey
          ? {
              id: currentSurvey.id,
              weekKey: currentSurvey.weekKey,
              status: currentSurvey.status,
              generatedBy: currentSurvey.generatedBy,
              focusDomains: currentSurvey.focusDomains,
              questions: currentSurvey.questions,
              updatedAt: currentSurvey.updatedAt,
            }
          : null,
      };
    });

    // Tính trung bình Radar toàn đội ngũ (cho chế độ họp giao ban ẩn tên)
    const completedReports = staffReports.filter((r) => r.latestSummary);
    const teamRadar: CompetencyRadarScores = {
      C1: 0,
      C2: 0,
      C3: 0,
      P1: 0,
      P2: 0,
      P3: 0,
    };
    const teamPrevRadar: CompetencyRadarScores = {
      C1: 0,
      C2: 0,
      C3: 0,
      P1: 0,
      P2: 0,
      P3: 0,
    };
    let prevCount = 0;

    for (const rep of completedReports) {
      const sm = rep.latestSummary!;
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamRadar[code] += Number(sm.radar?.[code] ?? 0);
      }
      if (sm.prevRadar) {
        prevCount++;
        for (const code of COMPETENCY_DOMAIN_CODES) {
          teamPrevRadar[code] += Number(sm.prevRadar?.[code] ?? 0);
        }
      }
    }

    if (completedReports.length > 0) {
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamRadar[code] = Math.round((teamRadar[code] / completedReports.length) * 10) / 10;
      }
    }
    if (prevCount > 0) {
      for (const code of COMPETENCY_DOMAIN_CODES) {
        teamPrevRadar[code] = Math.round((teamPrevRadar[code] / prevCount) * 10) / 10;
      }
    }

    const teamWeakDomains: CompetencyDomainCode[] =
      completedReports.length > 0
        ? [...COMPETENCY_DOMAIN_CODES].sort((a, b) => teamRadar[a] - teamRadar[b]).slice(0, 2)
        : [];

    return NextResponse.json({
      ok: true,
      windowStatus,
      teamOverview: {
        totalNurses: nursingStaff.length,
        participatedCount: completedReports.length,
        pregeneratedCount: staffReports.filter((r) => r.currentSurvey).length,
        teamRadar: completedReports.length > 0 ? teamRadar : null,
        teamPrevRadar: prevCount > 0 ? teamPrevRadar : null,
        teamWeakDomains,
      },
      staffReports,
    });
  } catch (error) {
    console.error("❌ [API competency/admin GET] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể tải báo cáo quản lý." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/admin
 * - action: "flag_question" -> Gắn cờ 1 câu hỏi chưa sát thực tế
 * - action: "regenerate_question" -> Gọi AI nội viện sinh lại ngay 1 câu hỏi cụ thể
 */
export async function POST(request: Request) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Chỉ dành cho quản lý/điều phối." }, { status: 403 });
    }

    const body = await request.json();
    const action = body?.action as "flag_question" | "regenerate_question";
    const surveyId = String(body?.surveyId || "");
    const questionIndex = Number(body?.questionIndex);
    const note = typeof body?.note === "string" ? body.note.trim() : "";

    const [appData, store] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
    ]);

    const survey = store.surveys.find((s) => s.id === surveyId);
    if (!survey) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy bộ câu hỏi." }, { status: 404 });
    }

    const qIdx = survey.questions.findIndex((q) => q.index === questionIndex);
    if (qIdx < 0) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy câu hỏi." }, { status: 404 });
    }

    if (action === "flag_question") {
      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = {
        ...updatedQuestions[qIdx],
        flagged: true,
        flagReason: note || "Cần điều chỉnh sát thực tế phòng khám hơn",
      };
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({ ok: true, question: updatedQuestions[qIdx] });
    }

    if (action === "regenerate_question") {
      const member = appData.staff.find((s) => s.id === survey.staffId);
      if (!member) {
        return NextResponse.json({ ok: false, error: "Không tìm thấy hồ sơ nhân sự." }, { status: 404 });
      }
      const profile = resolveStaffPositionMatrix(
        member,
        appData.positions,
        appData.weeklySchedule,
      );
      const newQuestion = await regenerateSingleQuestionWithAI(
        survey.questions[qIdx],
        profile,
        survey.weekKey,
        note,
      );

      const updatedQuestions = [...survey.questions];
      updatedQuestions[qIdx] = newQuestion;
      const updatedSurvey = {
        ...survey,
        questions: updatedQuestions,
        updatedAt: new Date().toISOString(),
      };
      await saveCompetencySurvey(updatedSurvey);
      return NextResponse.json({ ok: true, question: newQuestion });
    }

    return NextResponse.json({ ok: false, error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error) {
    console.error("❌ [API competency/admin POST] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật câu hỏi lúc này." },
      { status: 500 },
    );
  }
}
