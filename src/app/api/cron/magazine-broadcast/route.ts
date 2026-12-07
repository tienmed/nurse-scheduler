import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { sendMagazineIssueEmail } from "@/lib/email-service";
import { readAppDataFromSheets } from "@/lib/google-sheets";
import { getAllMagazineIssues, getMagazineIssueById, getNextIssueForBroadcast, saveMagazineIssue } from "@/lib/magazine-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleMagazineBroadcastCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryIssueId = req.nextUrl.searchParams.get("issueId") || undefined;
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    let bodyIssueId: string | undefined;
    let bodyDryRun = false;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        issueId?: string;
        dryRun?: boolean;
      };
      bodyIssueId = body.issueId;
      bodyDryRun = Boolean(body.dryRun);
    }

    const issueId = queryIssueId || bodyIssueId;
    const dryRun = queryDryRun === "true" || queryDryRun === "1" || bodyDryRun;

    const allIssues = getAllMagazineIssues();
    const targetIssue = issueId ? getMagazineIssueById(issueId) : getNextIssueForBroadcast(undefined, allIssues);

    if (!targetIssue) {
      return NextResponse.json(
        {
          success: false,
          task: "magazine-broadcast",
          error: issueId
            ? `Không tìm thấy số tạp chí với id: ${issueId}`
            : "Không tìm thấy số tạp chí nào để phát hành.",
        },
        { status: 404 },
      );
    }

    const appData = await readAppDataFromSheets();
    const recipientEmails: string[] = [];

    for (const s of appData.staff || []) {
      if (s.active && s.email && s.email.includes("@")) {
        recipientEmails.push(s.email.trim());
      }
    }

    for (const ext of appData.externalSubscribers || []) {
      const hasMagazine =
        !ext.channels ||
        ext.channels.length === 0 ||
        ext.channels.map((c) => c.toLowerCase()).includes("magazine");
      if (ext.active !== false && hasMagazine && ext.email && ext.email.includes("@")) {
        recipientEmails.push(ext.email.trim());
      }
    }

    const uniqueRecipients = Array.from(
      new Set(recipientEmails.map((email) => email.toLowerCase())),
    );

    if (uniqueRecipients.length === 0) {
      return NextResponse.json(
        {
          success: false,
          task: "magazine-broadcast",
          error: "Danh sách người nhận Tập san trống.",
        },
        { status: 400 },
      );
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        task: "magazine-broadcast",
        dryRun: true,
        issueId: targetIssue.id,
        issueNumber: targetIssue.issueNumber,
        issueTitle: targetIssue.title,
        recipientCount: uniqueRecipients.length,
        message: `[DRY RUN] Sẵn sàng phát hành Số ${targetIssue.issueNumber} tới ${uniqueRecipients.length} điều dưỡng viên.`,
      });
    }

    const result = await sendMagazineIssueEmail({
      issue: targetIssue,
      recipients: uniqueRecipients,
      isTest: false,
    });

    if (result.success) {
      targetIssue.status = "published";
      targetIssue.sentAt = new Date().toISOString();
      targetIssue.recipientCount = result.sentCount;
      saveMagazineIssue(targetIssue);
    }

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          task: "magazine-broadcast",
          issueId: targetIssue.id,
          sentCount: result.sentCount,
          failedCount: result.failedCount,
          errors: result.errors,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      task: "magazine-broadcast",
      issueId: targetIssue.id,
      issueNumber: targetIssue.issueNumber,
      issueTitle: targetIssue.title,
      recipientCount: uniqueRecipients.length,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      errors: result.errors,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi phát hành Tập san Điều dưỡng.";
    console.error("🚨 [Cron/magazine-broadcast] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "magazine-broadcast", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleMagazineBroadcastCron(req);
}

export async function POST(req: NextRequest) {
  return handleMagazineBroadcastCron(req);
}
