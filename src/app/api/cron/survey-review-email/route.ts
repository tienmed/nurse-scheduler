import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { sendSurveyReviewReminderEmail, type SurveyReviewResultRow } from "@/lib/email-service";
import { POST as pregenerateSurveysPost } from "@/app/api/competency/pregenerate/route";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface PregeneratePayload {
  ok?: boolean;
  weekKey?: string;
  totalProcessed?: number;
  createdCount?: number;
  results?: SurveyReviewResultRow[];
  error?: string;
}

async function handleSurveyReviewEmailCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    let bodyDryRun = false;
    let weekKeyOverride: string | undefined;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        weekKey?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      weekKeyOverride = body.weekKey;
    }

    const dryRun = queryDryRun === "true" || queryDryRun === "1" || bodyDryRun;

    // Đảm bảo 100% bộ đề tuần hiện tại đã sẵn sàng trước khi gửi email nhắc duyệt
    const cronSecret = process.env.CRON_SECRET?.trim() || "";
    const internalReq = new Request("https://internal.nurseflow.local/api/competency/pregenerate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cronSecret}`,
      },
      body: JSON.stringify({
        force: false,
        ...(weekKeyOverride ? { weekKey: weekKeyOverride } : {}),
      }),
    });

    const pregenRes = await pregenerateSurveysPost(internalReq);
    const pregenData = (await pregenRes.json().catch(() => ({}))) as PregeneratePayload;

    if (!pregenRes.ok || !pregenData.weekKey) {
      return NextResponse.json(
        {
          success: false,
          task: "survey-review-email",
          error: pregenData.error || `Không thể đồng bộ bộ câu hỏi trước khi nhắc duyệt (HTTP ${pregenRes.status}).`,
        },
        { status: 500 },
      );
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        task: "survey-review-email",
        dryRun: true,
        weekKey: pregenData.weekKey,
        totalProcessed: pregenData.totalProcessed ?? 0,
        createdCount: pregenData.createdCount ?? 0,
        message: `[DRY RUN] Bộ khảo sát tuần ${pregenData.weekKey} đã sẵn sàng (${pregenData.totalProcessed ?? 0} bộ đề).`,
      });
    }

    const mailRes = await sendSurveyReviewReminderEmail({
      weekKey: pregenData.weekKey,
      totalProcessed: pregenData.totalProcessed ?? 0,
      createdCount: pregenData.createdCount ?? 0,
      results: pregenData.results || [],
    });

    if (!mailRes.success) {
      return NextResponse.json(
        {
          success: false,
          task: "survey-review-email",
          weekKey: pregenData.weekKey,
          error: mailRes.error,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "survey-review-email",
      weekKey: pregenData.weekKey,
      totalProcessed: pregenData.totalProcessed ?? 0,
      createdCount: pregenData.createdCount ?? 0,
      recipient: mailRes.recipient,
      messageId: mailRes.messageId,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Lỗi gửi email nhắc duyệt khảo sát cuối tuần.";
    console.error("🚨 [Cron/survey-review-email] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "survey-review-email", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleSurveyReviewEmailCron(req);
}

export async function POST(req: NextRequest) {
  return handleSurveyReviewEmailCron(req);
}
