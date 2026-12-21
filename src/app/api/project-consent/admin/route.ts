import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendProjectConsentInvitationEmail } from "@/lib/email-service";
import { readAppDataFromSheets } from "@/lib/google-sheets";
import {
  bulkUpsertProjectConsentInvites,
  listProjectConsents,
  markProjectConsentsInvitedBatch,
  upsertProjectConsentInvite,
  type UpsertProjectConsentInviteInput,
} from "@/lib/project-consent-store";
import { getUserContext } from "@/lib/session";

async function requireAdminRole() {
  const ctx = await getUserContext({ required: false });
  if (!ctx.user || ctx.user.role !== "admin") {
    throw new Error("Bạn không có quyền quản trị để thao tác danh sách xác thực.");
  }
  return ctx.user;
}

const inviteRequestSchema = z.object({
  mode: z.enum(["sync-existing", "single", "send-pending"]),
  email: z.string().email("Email không hợp lệ.").optional(),
  unit: z.string().trim().max(100).optional(),
  positionLabel: z.string().trim().max(120).optional(),
  sendEmail: z.boolean().default(false),
  deadlineText: z.string().trim().max(40).optional(),
  isTest: z.boolean().default(false),
});

function resolvePublicBaseUrl(request: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl.origin.replace(/\/+$/, "");
}

export async function GET() {
  try {
    await requireAdminRole();
    const list = await listProjectConsents();
    const summary = {
      total: list.length,
      confirmed: list.filter((i) => i.status === "confirmed").length,
      invited: list.filter((i) => i.status === "invited").length,
      withdrawn: list.filter((i) => i.status === "withdrawn").length,
    };

    return NextResponse.json({
      success: true,
      summary,
      records: list.map((item) => ({
        id: item.id,
        email: item.email,
        unit: item.unit,
        positionLabel: item.positionLabel,
        sourceType: item.sourceType,
        status: item.status,
        channels: item.channels,
        invitedAt: item.invitedAt,
        confirmedAt: item.confirmedAt,
        withdrawnAt: item.withdrawnAt,
        updatedAt: item.updatedAt,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không có quyền truy cập.";
    const status = message.toLowerCase().includes("quyền") ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminRole();
    const body = await request.json();
    const parsed = inviteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Yêu cầu không hợp lệ." },
        { status: 400 },
      );
    }

    const { mode, email, unit, positionLabel, sendEmail, deadlineText, isTest } = parsed.data;
    const baseUrl = resolvePublicBaseUrl(request);

    if (mode === "single") {
      if (!email) {
        return NextResponse.json(
          { success: false, error: "Cần cung cấp email khi mời cá nhân." },
          { status: 400 },
        );
      }

      const record = await upsertProjectConsentInvite({
        email,
        unit: unit || "Trường ĐHYK Phạm Ngọc Thạch",
        positionLabel: positionLabel || "",
        sourceType: "manual",
        markInvitedNow: sendEmail,
      });

      const verifyUrl = `${baseUrl}/xac-nhan-tham-gia?token=${record.token}`;
      let emailResult: { success: boolean; error?: string } | null = null;
      if (sendEmail) {
        emailResult = await sendProjectConsentInvitationEmail({
          to: record.email,
          verifyUrl,
          deadlineText: deadlineText || "07/12/2026",
          isTest,
        });
      }

      return NextResponse.json({
        success: true,
        record: {
          id: record.id,
          email: record.email,
          unit: record.unit,
          positionLabel: record.positionLabel,
          status: record.status,
        },
        verifyUrl,
        emailResult,
      });
    }

    if (mode === "sync-existing") {
      const appData = await readAppDataFromSheets();
      const positionMap = new Map((appData.positions || []).map((p) => [p.id, p.name]));
      const batchInputs: UpsertProjectConsentInviteInput[] = [];

      for (const s of appData.staff || []) {
        if (!s.active || !s.email || !s.email.includes("@")) continue;
        const primaryPos = (s.positionIds || [])
          .map((pid) => positionMap.get(pid))
          .filter(Boolean)
          .join(", ");
        batchInputs.push({
          email: s.email,
          unit: "Phòng khám Đa khoa",
          positionLabel: primaryPos || "Điều dưỡng Phòng khám",
          sourceType: "staff",
          markInvitedNow: false,
        });
      }

      for (const ext of appData.externalSubscribers || []) {
        if (ext.active === false || !ext.email || !ext.email.includes("@")) continue;
        batchInputs.push({
          email: ext.email,
          unit: ext.unit || "Đơn vị thuộc Trường",
          positionLabel: ext.notes || `Điều dưỡng (${ext.unit || "Trường"})`,
          sourceType: "external",
          markInvitedNow: false,
        });
      }

      const result = await bulkUpsertProjectConsentInvites(batchInputs, {
        skipExisting: false,
      });

      return NextResponse.json({
        success: true,
        syncedCount: result.addedCount + result.updatedCount,
        addedCount: result.addedCount,
        updatedCount: result.updatedCount,
      });
    }

    // mode === "send-pending": gửi cho các bản ghi đang ở trạng thái invited (ghi batch chống vượt Google Sheets quota)
    const list = await listProjectConsents();
    const targets = list.filter((item) => item.status === "invited");
    let sentCount = 0;
    const errors: string[] = [];
    const sentEmailsPendingFlush: string[] = [];

    const flushSentBatch = async () => {
      if (sentEmailsPendingFlush.length === 0) return;
      const batch = sentEmailsPendingFlush.splice(0, sentEmailsPendingFlush.length);
      await markProjectConsentsInvitedBatch(batch);
    };

    const EMAIL_SEND_INTERVAL_MS = 10_000;
    try {
      for (let idx = 0; idx < targets.length; idx++) {
        const item = targets[idx];
        const verifyUrl = `${baseUrl}/xac-nhan-tham-gia?token=${item.token}`;
        const res = await sendProjectConsentInvitationEmail({
          to: item.email,
          verifyUrl,
          deadlineText: deadlineText || "07/12/2026",
          isTest,
        });
        if (res.success) {
          sentCount++;
          sentEmailsPendingFlush.push(item.email);
          if (sentEmailsPendingFlush.length >= 10) {
            await flushSentBatch();
          }
        } else {
          errors.push(`${item.email}: ${res.error || "Lỗi không xác định"}`);
        }
        if (idx < targets.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, EMAIL_SEND_INTERVAL_MS));
        }
      }
    } finally {
      await flushSentBatch();
    }

    return NextResponse.json({
      success: sentCount > 0 || targets.length === 0,
      targetCount: targets.length,
      sentCount,
      failedCount: errors.length,
      errors,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi xử lý quản trị xác thực.";
    const status = message.toLowerCase().includes("quyền") ? 403 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
