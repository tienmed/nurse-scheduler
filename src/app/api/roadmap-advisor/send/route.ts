import { NextResponse } from "next/server";
import { z } from "zod";
import { getProjectOwnerContext } from "@/lib/session";
import {
  appendRoadmapEmailLog,
  getRoadmapDashboardData,
} from "@/lib/roadmap-store";
import { detectLeakWarnings } from "@/lib/roadmap-ai";
import { sendStealthEmailAndPurge } from "@/lib/email-stealth-service";

/**
 * [QWEN3] POST /api/roadmap-advisor/send
 * Kiểm duyệt cuối -> Kiểm tra Leak Guard -> Gửi qua nghiepvupk@pnt.edu.vn
 * -> Tự động xóa ngay khỏi [Gmail]/Sent Mail & [Gmail]/Trash qua IMAP -> Lưu nhật ký kín.
 */

const sendSchema = z.object({
  profileId: z.string().min(1),
  draftId: z.string().optional(),
  mode: z.enum(["initial-survey", "followup-guidance"]).default("followup-guidance"),
  toEmail: z.string().email("Địa chỉ email người nhận không hợp lệ."),
  subject: z.string().min(3, "Tiêu đề email quá ngắn.").max(240),
  bodyText: z.string().min(15, "Nội dung email quá ngắn.").max(12000),
  senderDisplayName: z.string().max(120).optional().default(""),
  testToOwner: z.boolean().optional().default(false),
  confirmIgnoreWarnings: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const ctx = await getProjectOwnerContext();
  if (!ctx.allowed) {
    return NextResponse.json(
      { ok: false, error: "Không có quyền truy cập tài nguyên này." },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu gửi email không hợp lệ.", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const dashboard = await getRoadmapDashboardData();
    const profile = dashboard.profiles.find((p) => p.id === input.profileId);

    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy hồ sơ nhân sự tương ứng." },
        { status: 404 },
      );
    }

    const leakWarnings = detectLeakWarnings(
      input.subject,
      input.bodyText,
      profile.forbiddenKeywords,
    );

    if (leakWarnings.length > 0 && !input.confirmIgnoreWarnings && !input.testToOwner) {
      return NextResponse.json(
        {
          ok: false,
          blockedByLeakGuard: true,
          leakWarnings,
          error: `Bộ lọc Leak Guard phát hiện từ khóa có nguy cơ lộ ý đồ: ${leakWarnings.join(", ")}. Vui lòng chỉnh sửa lại nội dung trước khi gửi.`,
        },
        { status: 422 },
      );
    }

    const targetRecipient = input.testToOwner ? ctx.user.email : input.toEmail.trim();
    const finalSubject = input.testToOwner ? `[KIỂM THỬ CHỦ TRÌ] ${input.subject.trim()}` : input.subject.trim();

    const sendResult = await sendStealthEmailAndPurge({
      to: targetRecipient,
      subject: finalSubject,
      bodyText: input.bodyText,
      senderDisplayName: input.senderDisplayName,
    });

    const now = new Date().toISOString();
    const existingDraft = input.draftId
      ? profile.recentLogs.find((l) => l.id === input.draftId)
      : undefined;

    const savedLog = await appendRoadmapEmailLog({
      id: input.testToOwner
        ? `rm-test-${Date.now()}`
        : input.draftId || `rm-sent-${Date.now()}`,
      profileId: profile.id,
      staffId: profile.staffId,
      staffName: input.testToOwner ? `${profile.staffName} (Gửi thử)` : profile.staffName,
      staffEmail: targetRecipient,
      mode: input.mode,
      status: sendResult.sentOk ? "sent" : "failed",
      subject: finalSubject,
      bodyText: input.bodyText,
      advisorAnalysis: existingDraft?.advisorAnalysis ?? null,
      leakWarnings,
      sentBy: ctx.user.email,
      messageId: sendResult.messageId,
      sentDeletedFromMailbox: sendResult.sentDeletedFromMailbox,
      mailboxPurgeNote: sendResult.mailboxPurgeNote || sendResult.error || "",
      createdAt: existingDraft?.createdAt ?? now,
      sentAt: sendResult.sentOk ? now : "",
    });

    if (!sendResult.sentOk) {
      return NextResponse.json(
        {
          ok: false,
          error: sendResult.error || "Không thể gửi email qua SMTP nghiepvu.",
          log: savedLog,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      log: savedLog,
      sentDeletedFromMailbox: sendResult.sentDeletedFromMailbox,
      mailboxPurgeNote: sendResult.mailboxPurgeNote,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Lỗi hệ thống khi gửi email.",
      },
      { status: 500 },
    );
  }
}
