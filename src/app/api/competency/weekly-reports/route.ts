import { NextRequest, NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { isAssignableNursingStaff } from "@/lib/schedule";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import {
  getWeeklyOwnerReport,
  getWeeklyTeamReport,
  listWeeklyOwnerReports,
  listWeeklyTeamReports,
} from "@/lib/competency-store";
import {
  enrichLegacyTeamReportFromOwner,
  generateAndSaveWeeklyEvaluationReports,
  resolveCompletedSurveyWeekKey,
  sendWeeklyEvaluationReportEmail,
} from "@/lib/competency-weekly-report";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PRIVILEGED_EMAILS = new Set([
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
]);

const DEFAULT_OWNER_EMAILS = ["tienmed@gmail.com"];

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
 * [QWEN3] GET /api/competency/weekly-reports?scope=team|owner&weekKey=YYYY-MM-DD
 * - scope=team: CHỈ trả về WeeklyTeamEvaluationReport (ẩn 100% dữ liệu cá nhân ở tầng server).
 * - scope=owner: Yêu cầu quyền Quản lý/Chủ dự án; trả về cả OwnerReport + TeamReport và danh sách tuần.
 * - Tuyệt đối không ghi/biến đổi dữ liệu trên GET.
 */
export async function GET(req: NextRequest) {
  try {
    const scope = (req.nextUrl.searchParams.get("scope") || "team").toLowerCase();
    const requestedWeek = (req.nextUrl.searchParams.get("weekKey") || "").trim();
    const token = (req.nextUrl.searchParams.get("t") || "").trim();
    const suggestedWeekKey = resolveCompletedSurveyWeekKey(new Date());

    if (scope === "owner") {
      const { allowed } = await checkManagerAccess();
      if (!allowed) {
        return NextResponse.json(
          { ok: false, error: "Chỉ dành cho Chủ dự án / Quản lý." },
          { status: 403 },
        );
      }

      const [ownerReports, teamReports] = await Promise.all([
        listWeeklyOwnerReports(),
        listWeeklyTeamReports(),
      ]);

      const availableWeeks = ownerReports.map((r) => ({
        weekKey: r.weekKey,
        weekLabel: r.weekLabel,
        projectWeekNumber: r.phaseSnapshot.projectWeekNumber,
        generatedAtVn: r.generatedAtVn,
        cviScore: r.expertReview?.cviScore ?? null,
        overallStatus: r.expertReview?.overallStatus ?? null,
      }));

      const selectedWeekKey = requestedWeek || ownerReports[0]?.weekKey || suggestedWeekKey;
      const ownerReport = ownerReports.find((r) => r.weekKey === selectedWeekKey) || null;
      const rawTeamReport = teamReports.find((r) => r.weekKey === selectedWeekKey) || null;
      const teamReport = rawTeamReport
        ? enrichLegacyTeamReportFromOwner(rawTeamReport, ownerReport)
        : null;

      return NextResponse.json({
        ok: true,
        scope: "owner",
        suggestedWeekKey,
        selectedWeekKey,
        availableWeeks,
        ownerReport,
        teamReport,
      });
    }

    // scope === "team": Cho phép mọi nhân sự đã đăng nhập (Google / OTP 7 ngày) hoặc có token khảo sát hợp lệ
    const { authEnabled, user } = await getUserContext({ required: false });
    const tokenPayload = token ? verifyCompetencyAccessToken(token) : null;
    const otpSession = await readCompetencySessionFromCookies();
    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng đăng nhập để xem Báo cáo Tập thể." },
        { status: 401 },
      );
    }

    const teamReports = await listWeeklyTeamReports();
    const availableWeeks = teamReports.map((r) => ({
      weekKey: r.weekKey,
      weekLabel: r.weekLabel,
      projectWeekNumber: r.projectWeekNumber,
      generatedAtVn: r.generatedAtVn,
    }));

    const selectedWeekKey = requestedWeek || teamReports[0]?.weekKey || suggestedWeekKey;
    const rawTeamReport = teamReports.find((r) => r.weekKey === selectedWeekKey) || null;

    let teamReport = rawTeamReport;
    if (
      rawTeamReport &&
      (rawTeamReport.teamRadar === undefined ||
        !rawTeamReport.collectiveMetrics ||
        !rawTeamReport.weeklyJourney ||
        !rawTeamReport.phaseContext)
    ) {
      // Chỉ trích xuất chỉ số tổng hợp ẩn danh ở tầng server (tuyệt đối không trả ownerReport ra ngoài)
      const matchingOwner = await getWeeklyOwnerReport(selectedWeekKey);
      teamReport = enrichLegacyTeamReportFromOwner(rawTeamReport, matchingOwner);
    } else if (rawTeamReport) {
      teamReport = enrichLegacyTeamReportFromOwner(rawTeamReport, null);
    }

    return NextResponse.json({
      ok: true,
      scope: "team",
      suggestedWeekKey,
      selectedWeekKey,
      availableWeeks,
      teamReport,
    });
  } catch (err) {
    console.error("[GET /api/competency/weekly-reports] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lỗi tải báo cáo tuần." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/weekly-reports
 * - action="generate": Tổng hợp 2 bảng + chạy Tổ thẩm định 6 chuyên gia độc lập + lưu lên web (KHÔNG gửi email).
 * - action="send-email": Gửi email thủ công (target: "owner" | "team") khi Chủ dự án chủ động bấm nút.
 */
export async function POST(req: NextRequest) {
  try {
    const { allowed } = await checkManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "Chỉ dành cho Chủ dự án / Quản lý." },
        { status: 403 },
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: "generate" | "send-email";
      weekKey?: string;
      target?: "owner" | "team";
      skipAI?: boolean;
    };

    const action = body.action || "generate";
    const weekKey = body.weekKey?.trim() || resolveCompletedSurveyWeekKey(new Date());

    if (action === "generate") {
      const result = await generateAndSaveWeeklyEvaluationReports({
        weekKey,
        dryRun: false,
        skipAI: Boolean(body.skipAI),
      });

      return NextResponse.json({
        ok: true,
        action: "generate",
        weekKey: result.weekKey,
        saved: result.saved,
        ownerReport: result.ownerReport,
        teamReport: result.teamReport,
      });
    }

    if (action === "send-email") {
      const target = body.target === "team" ? "team" : "owner";
      const [ownerReport, teamReport] = await Promise.all([
        getWeeklyOwnerReport(weekKey),
        getWeeklyTeamReport(weekKey),
      ]);

      if (!ownerReport || !teamReport) {
        return NextResponse.json(
          {
            ok: false,
            error: `Chưa có báo cáo tuần ${weekKey}. Vui lòng bấm "Tổng hợp tuần này" trước khi gửi email.`,
          },
          { status: 404 },
        );
      }

      let recipients: string[] = [];
      if (target === "owner") {
        recipients = DEFAULT_OWNER_EMAILS;
      } else {
        const appData = await getAppData({ ignoreHorizon: true });
        const nursingEmails = appData.staff
          .filter(isAssignableNursingStaff)
          .map((s) => s.email || "")
          .filter(Boolean);
        const externalEmails = (appData.externalSubscribers || [])
          .filter(
            (ext) =>
              ext.active !== false &&
              Array.isArray(ext.channels) &&
              ext.channels.map((c) => c.toLowerCase()).includes("competency"),
          )
          .map((ext) => ext.email || "")
          .filter(Boolean);
        recipients = [...nursingEmails, ...externalEmails];
      }

      const sent = await sendWeeklyEvaluationReportEmail({
        target,
        ownerReport,
        teamReport,
        recipients,
      });

      return NextResponse.json({
        ok: true,
        action: "send-email",
        target,
        weekKey,
        sentCount: sent.sentCount,
      });
    }

    return NextResponse.json({ ok: false, error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/competency/weekly-reports] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lỗi xử lý báo cáo tuần." },
      { status: 500 },
    );
  }
}
