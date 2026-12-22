import { NextResponse } from "next/server";
import { getMagazineIssueById, saveMagazineIssue } from "@/lib/magazine-data";
import { sendMagazineIssueEmail } from "@/lib/email-service";
import { readAppDataFromSheets } from "@/lib/google-sheets";
import { checkCompetencyManagerAccess } from "@/lib/session";
import type { SendMagazinePayload } from "@/lib/magazine-types";

export async function POST(request: Request) {
  try {
    const { allowed } = await checkCompetencyManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Chỉ quản trị viên hoặc điều phối viên mới được gửi bản tin." },
        { status: 403 },
      );
    }

    const payload = (await request.json()) as SendMagazinePayload;

    if (!payload || !payload.issueId) {
      return NextResponse.json({ success: false, error: "Thiếu thông tin issueId" }, { status: 400 });
    }

    const issue = getMagazineIssueById(payload.issueId);
    if (!issue) {
      return NextResponse.json({ success: false, error: "Không tìm thấy số tạp chí tương ứng" }, { status: 404 });
    }

    const recipientEmails: string[] = [];

    // Nếu là gửi test
    if (payload.isTest) {
      if (!payload.testEmail || !payload.testEmail.includes("@")) {
        return NextResponse.json(
          { success: false, error: "Địa chỉ email gửi thử nghiệm không hợp lệ" },
          { status: 400 }
        );
      }
      recipientEmails.push(payload.testEmail.trim());
    } else {
      // Phát hành chính thức: lấy từ Google Sheets (staff + externalSubscribers kênh magazine) nếu bật includeStaffSheet (mặc định true)
      if (payload.includeStaffSheet !== false) {
        try {
          const appData = await readAppDataFromSheets();
          const activeStaff = (appData.staff || []).filter((s) => s.active && s.email && s.email.includes("@"));
          activeStaff.forEach((s) => recipientEmails.push(s.email.trim()));

          const activeExternal = (appData.externalSubscribers || []).filter(
            (e) =>
              e.active !== false &&
              e.email &&
              e.email.includes("@") &&
              (!e.channels || e.channels.length === 0 || e.channels.includes("magazine")),
          );
          activeExternal.forEach((e) => recipientEmails.push(e.email.trim()));
        } catch (sheetsErr) {
          console.warn("⚠️ [API Magazine Send] Không thể đọc danh sách từ Google Sheets:", sheetsErr);
        }
      }

      // Thêm danh sách email bổ sung nếu có
      if (payload.additionalEmails && Array.isArray(payload.additionalEmails)) {
        payload.additionalEmails.forEach((e) => {
          if (e && e.includes("@")) {
            recipientEmails.push(e.trim());
          }
        });
      }
    }

    // Loại bỏ email trùng lặp
    const uniqueRecipients = Array.from(new Set(recipientEmails.map((e) => e.toLowerCase())));

    if (uniqueRecipients.length === 0) {
      return NextResponse.json(
        { success: false, error: "Danh sách người nhận trống. Vui lòng kiểm tra lại email hoặc danh bạ nhân sự." },
        { status: 400 }
      );
    }

    // Gọi dịch vụ gửi email
    const result = await sendMagazineIssueEmail({
      issue,
      recipients: uniqueRecipients,
      isTest: payload.isTest,
      customNote: payload.customNote,
    });

    const nowIso = new Date().toISOString();

    if (payload.isTest) {
      issue.testSentAt = nowIso;
      saveMagazineIssue(issue);
    } else if (result.success) {
      const isSupplementalSend = payload.includeStaffSheet === false && issue.status === "published";
      issue.status = "published";
      issue.sentAt = nowIso;
      issue.recipientCount = isSupplementalSend
        ? (issue.recipientCount || 0) + result.sentCount
        : result.sentCount;
      saveMagazineIssue(issue);
    }

    return NextResponse.json({
      success: result.success,
      isTest: payload.isTest,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      errors: result.errors,
      recipientCount: uniqueRecipients.length,
      sentAt: nowIso,
      issue,
    });
  } catch (error: any) {
    console.error("❌ [API Magazine Send POST]", error);
    return NextResponse.json({ success: false, error: error?.message || "Lỗi máy chủ khi gửi email" }, { status: 500 });
  }
}
