import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import {
  generateAndSaveWeeklyEvaluationReports,
  resolveCompletedSurveyWeekKey,
} from "@/lib/competency-weekly-report";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * [QWEN3] POST /api/cron/survey-weekly-eval
 * Chạy tự động lúc 00:15 Thứ Hai hằng tuần (Windows Task Scheduler cục bộ — 100% Local):
 * - Tổng hợp 2 bảng đánh giá tuần (1 Chủ dự án, 1 Tập thể ẩn danh 100%).
 * - Đi qua Tổ thẩm định 6 chuyên gia độc lập (chuẩn I-CVI >= 0.83, AI Tầng 1 Local 0đ).
 * - Chỉ lưu lên hệ thống để hiển thị Web (KHÔNG gửi email tự động).
 */
export async function POST(req: NextRequest) {
  const authResult = verifyCronRequest(req);
  if (!authResult.authorized) {
    return createCronAuthErrorResponse(authResult);
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      weekKey?: string;
      dryRun?: boolean;
      skipAI?: boolean;
    };

    const weekKey = body.weekKey?.trim() || resolveCompletedSurveyWeekKey(new Date());
    const result = await generateAndSaveWeeklyEvaluationReports({
      weekKey,
      dryRun: Boolean(body.dryRun),
      skipAI: Boolean(body.skipAI),
    });

    return NextResponse.json({
      ok: true,
      weekKey: result.weekKey,
      weekLabel: result.ownerReport.weekLabel,
      saved: result.saved,
      dryRun: Boolean(body.dryRun),
      generatedAtVn: result.ownerReport.generatedAtVn,
      participationRate: result.ownerReport.kpiOverview.participationRate,
      completedCount: result.ownerReport.kpiOverview.completedCount,
      totalTargetStaff: result.ownerReport.kpiOverview.totalTargetStaff,
      expertReview: result.ownerReport.expertReview
        ? {
            cviScore: result.ownerReport.expertReview.cviScore,
            approvedCount: result.ownerReport.expertReview.approvedCount,
            totalExperts: result.ownerReport.expertReview.totalExperts,
            privacyAuditPassed: result.ownerReport.expertReview.privacyAuditPassed,
            overallStatus: result.ownerReport.expertReview.overallStatus,
            reviewedBy: result.ownerReport.expertReview.reviewedBy,
          }
        : null,
    });
  } catch (err) {
    console.error("[POST /api/cron/survey-weekly-eval] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Lỗi tổng hợp báo cáo tuần." },
      { status: 500 },
    );
  }
}
