import { NextRequest, NextResponse } from "next/server";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { getVietnamDateParts } from "@/lib/date";
import { sendProjectConsentInvitationEmail } from "@/lib/email-service";
import { readAppDataFromSheets } from "@/lib/google-sheets";
import {
  listProjectConsents,
  upsertProjectConsentInvite,
} from "@/lib/project-consent-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PROJECT_INVITE_TARGET_YEAR = 2026;
const DEFAULT_DEADLINE_TEXT = "07/12/2026";

function resolvePublicBaseUrl(req: NextRequest): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "")
  ).trim();
  if (configured) return configured.replace(/\/+$/, "");
  return req.nextUrl.origin.replace(/\/+$/, "");
}

/**
 * [QWEN3] Tác vụ chạy 1 lần lúc 12:00 trưa Thứ Sáu 04/12/2026:
 * Đồng bộ danh sách điều dưỡng từ Google Sheets vào tab `project_consents`
 * và gửi thư mời xác thực tự nguyện tham gia Dự án Điều dưỡng 2027 (chống gửi trùng).
 */
async function handleProjectInviteCron(req: NextRequest) {
  const auth = verifyCronRequest(req);
  if (!auth.authorized) {
    return createCronAuthErrorResponse(auth);
  }

  try {
    const queryDryRun = req.nextUrl.searchParams.get("dryRun");
    const queryForce = req.nextUrl.searchParams.get("force");
    let bodyDryRun = false;
    let bodyForce = false;
    let resendInvited = false;
    let deadlineText = DEFAULT_DEADLINE_TEXT;

    if (req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as {
        dryRun?: boolean;
        force?: boolean;
        resendInvited?: boolean;
        deadlineText?: string;
      };
      bodyDryRun = Boolean(body.dryRun);
      bodyForce = Boolean(body.force);
      resendInvited = Boolean(body.resendInvited);
      if (body.deadlineText && body.deadlineText.trim()) {
        deadlineText = body.deadlineText.trim();
      }
    }

    const dryRun = queryDryRun === "true" || queryDryRun === "1" || bodyDryRun;
    const force = queryForce === "true" || queryForce === "1" || bodyForce;

    // Bảo vệ cron 1 lần: tự động bỏ qua từ năm 2027 trở đi nếu quên xóa lịch trong workflow
    const vnNow = getVietnamDateParts();
    if (!force && !dryRun && vnNow.year !== PROJECT_INVITE_TARGET_YEAR) {
      return NextResponse.json({
        success: true,
        task: "project-invite",
        skipped: true,
        reason: `Chiến dịch gửi thư mời chỉ áp dụng cho năm ${PROJECT_INVITE_TARGET_YEAR} (hiện tại: ${vnNow.year}).`,
      });
    }

    const [appData, existingConsents] = await Promise.all([
      readAppDataFromSheets(),
      listProjectConsents(),
    ]);

    const existingEmailSet = new Set(
      existingConsents.map((item) => item.email.trim().toLowerCase()),
    );
    const positionMap = new Map((appData.positions || []).map((p) => [p.id, p.name]));

    let newlySyncedCount = 0;

    // Chỉ thêm mới các nhân sự chưa có trong tab project_consents để không ghi đè invitedAt
    if (!dryRun) {
      for (const s of appData.staff || []) {
        const normalized = s.email?.trim().toLowerCase() || "";
        if (!s.active || !normalized || !normalized.includes("@") || existingEmailSet.has(normalized)) {
          continue;
        }
        const primaryPos = (s.positionIds || [])
          .map((pid) => positionMap.get(pid))
          .filter(Boolean)
          .join(", ");
        await upsertProjectConsentInvite({
          email: normalized,
          unit: "Phòng khám Đa khoa",
          positionLabel: primaryPos || "Điều dưỡng Phòng khám",
          sourceType: "staff",
          markInvitedNow: false,
        });
        existingEmailSet.add(normalized);
        newlySyncedCount++;
      }

      for (const ext of appData.externalSubscribers || []) {
        const normalized = ext.email?.trim().toLowerCase() || "";
        if (ext.active === false || !normalized || !normalized.includes("@") || existingEmailSet.has(normalized)) {
          continue;
        }
        await upsertProjectConsentInvite({
          email: normalized,
          unit: ext.unit || "Đơn vị thuộc Trường",
          positionLabel: ext.notes || `Điều dưỡng (${ext.unit || "Trường"})`,
          sourceType: "external",
          markInvitedNow: false,
        });
        existingEmailSet.add(normalized);
        newlySyncedCount++;
      }
    }

    const latestConsents = dryRun ? existingConsents : await listProjectConsents();
    const targets = latestConsents.filter(
      (item) => item.status === "invited" && (resendInvited || !item.invitedAt),
    );

    if (dryRun) {
      const pendingNewStaffEmails: string[] = [];
      for (const s of appData.staff || []) {
        const normalized = s.email?.trim().toLowerCase() || "";
        if (s.active && normalized.includes("@") && !existingEmailSet.has(normalized)) {
          pendingNewStaffEmails.push(normalized);
        }
      }
      for (const ext of appData.externalSubscribers || []) {
        const normalized = ext.email?.trim().toLowerCase() || "";
        if (ext.active !== false && normalized.includes("@") && !existingEmailSet.has(normalized)) {
          pendingNewStaffEmails.push(normalized);
        }
      }

      return NextResponse.json({
        success: true,
        task: "project-invite",
        dryRun: true,
        existingConsentsCount: existingConsents.length,
        pendingToSendCount: targets.length + pendingNewStaffEmails.length,
        deadlineText,
        message: `[DRY RUN] Dự kiến gửi thư mời tới ${targets.length + pendingNewStaffEmails.length} nhân sự chưa được gửi.`,
      });
    }

    if (targets.length === 0) {
      return NextResponse.json({
        success: true,
        task: "project-invite",
        skipped: true,
        newlySyncedCount,
        sentCount: 0,
        reason: "Tất cả nhân sự hợp lệ đã được gửi thư mời trước đó (không gửi trùng).",
      });
    }

    const baseUrl = resolvePublicBaseUrl(req);
    let sentCount = 0;
    const errors: string[] = [];

    for (const item of targets) {
      const verifyUrl = `${baseUrl}/xac-nhan-tham-gia?token=${item.token}`;
      const res = await sendProjectConsentInvitationEmail({
        to: item.email,
        verifyUrl,
        deadlineText,
        isTest: false,
      });

      if (res.success) {
        sentCount++;
        await upsertProjectConsentInvite({
          email: item.email,
          unit: item.unit,
          positionLabel: item.positionLabel,
          sourceType: item.sourceType,
          channels: item.channels,
          markInvitedNow: true,
        });
      } else {
        errors.push(`${item.email}: ${res.error || "Lỗi gửi email"}`);
      }
    }

    return NextResponse.json({
      success: sentCount > 0 || errors.length === 0,
      task: "project-invite",
      newlySyncedCount,
      targetCount: targets.length,
      sentCount,
      failedCount: errors.length,
      errors,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi gửi thư mời Dự án Điều dưỡng 2027.";
    console.error("🚨 [Cron/project-invite] Lỗi:", error);
    return NextResponse.json(
      { success: false, task: "project-invite", error: message },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleProjectInviteCron(req);
}

export async function POST(req: NextRequest) {
  return handleProjectInviteCron(req);
}
