import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { LEAVE_SHIFT_LABELS, SHIFT_LABELS } from "@/lib/constants";
import { getAppData, invalidateAppDataCache, writeAppDataKeysToSheets } from "@/lib/repository";
import {
  applyApprovedLeaveCancellation,
  applyReturnToWorkAssignments,
  isCancelRequestRecord,
  parsePendingCancelRequests,
  verifyLeaveCancelApproveToken,
} from "@/lib/leave-cancel-logic";
import { getVietnamCurrentWeekStart } from "@/lib/substitution-logic";
import { sendIntraWeekLeaveCancelApprovedEmail } from "@/lib/email-service";

export const dynamic = "force-dynamic";

function renderHtml(options: {
  title: string;
  subtitle: string;
  status: "success" | "warning" | "error";
  detailsHtml?: string;
  noticeHtml?: string;
}) {
  const { title, subtitle, status, detailsHtml, noticeHtml } = options;

  const headerGradient =
    status === "warning"
      ? "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)"
      : status === "error"
        ? "linear-gradient(135deg, #dc2626 0%, #ef4444 100%)"
        : "linear-gradient(135deg, #059669 0%, #10b981 100%)";

  const icon = status === "warning" ? "ℹ️" : status === "error" ? "❌" : "✅";

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | NurseFlow</title>
  <style>
    body { margin: 0; padding: 24px 16px; background: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #1e293b; display: flex; justify-content: center; align-items: center; min-height: 100vh; box-sizing: border-box; }
    .card { width: 100%; max-width: 560px; background: #fff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(15,23,42,0.08); border: 1px solid #e2e8f0; }
    .header { background: ${headerGradient}; padding: 28px 24px; text-align: center; color: #fff; }
    .icon { font-size: 38px; margin-bottom: 10px; line-height: 1; }
    .title { font-size: 20px; font-weight: 700; margin: 0 0 6px; }
    .subtitle { font-size: 13px; opacity: 0.94; margin: 0; line-height: 1.5; }
    .body { padding: 24px; }
    .box { background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; padding: 14px 16px; margin-bottom: 16px; font-size: 13px; line-height: 1.6; }
    .notice { background: #f0fdfa; border-left: 4px solid #0d9488; border-radius: 0 8px 8px 0; padding: 12px 14px; font-size: 13px; color: #134e4a; margin-bottom: 20px; line-height: 1.5; }
    .btn { display: block; text-align: center; background: #0f766e; color: #fff; text-decoration: none; padding: 13px 20px; border-radius: 12px; font-size: 14px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="icon">${icon}</div>
      <h1 class="title">${title}</h1>
      <p class="subtitle">${subtitle}</p>
    </div>
    <div class="body">
      ${detailsHtml || ""}
      ${noticeHtml || ""}
      <a href="/dang-ky-phep?tab=approvals" class="btn">Mở Cổng Quản Lý &amp; Duyệt Phép</a>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

/**
 * [QWEN3] Endpoint duyệt 1 chạm từ email gửi tới ĐD Nghĩa cho yêu cầu hủy phép trong tuần.
 * - Kiểm tra chữ ký HMAC + idempotent (nếu đã duyệt trước đó tuyệt đối không gửi lại email).
 * - Khi duyệt: chính thức hủy ca nghỉ, cập nhật lịch (nếu mode === "apply_suggestion") và gửi thông báo tới cá nhân + Tiến.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim();
  if (!token) {
    return renderHtml({
      title: "Thiếu mã xác thực",
      subtitle: "Liên kết duyệt hủy phép không chứa mã token hợp lệ.",
      status: "error",
    });
  }

  const tokenPayload = verifyLeaveCancelApproveToken(token);
  if (!tokenPayload) {
    return renderHtml({
      title: "Liên kết không hợp lệ hoặc đã hết hạn",
      subtitle: "Mã xác thực duyệt hủy phép đã hết hạn (sau 14 ngày) hoặc sai chữ ký bảo mật.",
      status: "error",
      noticeHtml: `<div class="notice">Vui lòng mở mục <strong>Duyệt phép</strong> trên Web để kiểm tra và thao tác trực tiếp.</div>`,
    });
  }

  try {
    const data = await getAppData();
    const pendingReq = parsePendingCancelRequests(data.leaveRequests).find(
      (r) => r.cancelToken === tokenPayload.cancelToken,
    );

    // Idempotent guard: đã xử lý trước đó -> KHÔNG gửi lại email
    if (!pendingReq) {
      return renderHtml({
        title: "Yêu cầu đã được xử lý trước đó",
        subtitle: "Yêu cầu hủy phép này đã được phê duyệt, từ chối hoặc không còn hiệu lực.",
        status: "warning",
        noticeHtml: `<div class="notice"><strong>Không gửi lại email:</strong> Hệ thống giữ nguyên trạng thái hiện tại để tránh gửi thông báo trùng lặp.</div>`,
      });
    }

    const { payload } = pendingReq;
    const targetStaff = data.staff.find((s) => s.id === payload.staffId);
    const staffName = targetStaff?.name || payload.staffName;

    const cancelResult = applyApprovedLeaveCancellation({
      leaveRequests: data.leaveRequests,
      leaveCancellations: data.leaveCancellations,
      leaveId: payload.leaveId,
      cancelType: payload.cancelType,
      cancelledAt: new Date().toISOString(),
      cancelTokenToRemove: tokenPayload.cancelToken,
    });

    if (!cancelResult.ok) {
      data.leaveRequests = data.leaveRequests.filter(
        (l) => !(isCancelRequestRecord(l) && l.approveToken === tokenPayload.cancelToken),
      );
      await writeAppDataKeysToSheets(data, ["leaveRequests"]);
      invalidateAppDataCache();

      return renderHtml({
        title: "Ca nghỉ đã được hủy trước đó",
        subtitle: cancelResult.error,
        status: "warning",
      });
    }

    data.leaveRequests = cancelResult.nextLeaveRequests;
    data.leaveCancellations = cancelResult.nextLeaveCancellations;

    const keysToWrite: Array<"leaveRequests" | "leaveCancellations" | "weeklySchedule"> = [
      "leaveRequests",
      "leaveCancellations",
    ];
    const assignedPositionsSummary: string[] = [];

    if (
      tokenPayload.mode === "apply_suggestion" &&
      Array.isArray(tokenPayload.assignments) &&
      tokenPayload.assignments.length > 0
    ) {
      const weekStart = getVietnamCurrentWeekStart(parseISO(payload.originalDate));
      const posMap = new Map(data.positions.map((p) => [p.id, p]));
      const scheduleRes = applyReturnToWorkAssignments({
        weeklySchedule: data.weeklySchedule,
        date: payload.originalDate,
        weekStart,
        staffId: payload.staffId,
        assignments: tokenPayload.assignments,
      });

      if (scheduleRes.appliedCount > 0) {
        data.weeklySchedule = scheduleRes.nextWeeklySchedule;
        keysToWrite.push("weeklySchedule");
      }

      for (const a of tokenPayload.assignments) {
        const posName = posMap.get(a.positionId)?.name || a.positionId;
        assignedPositionsSummary.push(`Ca ${SHIFT_LABELS[a.shift]}: ${posName}`);
      }
    }

    await writeAppDataKeysToSheets(data, keysToWrite);
    invalidateAppDataCache();

    ["/", "/schedule", "/leave", "/dang-ky-phep", "/room-assignment", "/reports"].forEach((p) => {
      revalidatePath(p);
    });

    if (targetStaff) {
      await sendIntraWeekLeaveCancelApprovedEmail({
        staff: targetStaff,
        date: payload.originalDate,
        cancelledShift: cancelResult.cancelledShift,
        remainingShift: cancelResult.remainingShift,
        reason: payload.originalReason,
        assignedPositionsSummary,
        approvedByName: "ĐD Nghĩa",
      });
    }

    let dateLabel = payload.originalDate;
    try {
      dateLabel = format(parseISO(payload.originalDate), "EEEE, dd/MM/yyyy", { locale: vi });
    } catch {}
    const shiftLabel = LEAVE_SHIFT_LABELS[cancelResult.cancelledShift] || cancelResult.cancelledShift;

    const posHtml =
      assignedPositionsSummary.length > 0
        ? `<div><strong>Bố trí vị trí:</strong> ${assignedPositionsSummary.join(" · ")}</div>`
        : `<div><strong>Bố trí vị trí:</strong> Tự xếp phòng sau trên Bảng phân phòng.</div>`;

    return renderHtml({
      title: "Đã duyệt hủy phép thành công",
      subtitle: `ĐD ${staffName} đã được xác nhận quay lại làm việc.`,
      status: "success",
      detailsHtml: `
        <div class="box">
          <div><strong>Nhân sự:</strong> ${staffName}</div>
          <div><strong>Ngày:</strong> ${dateLabel}</div>
          <div><strong>Ca hủy phép:</strong> ${shiftLabel}</div>
          ${posHtml}
        </div>
      `,
      noticeHtml: `
        <div class="notice">
          Hệ thống đã cập nhật Google Sheets và gửi email thông báo hoàn tất tới <strong>ĐD ${staffName}</strong> cùng <strong>Quản lý Tiến (tienmed@gmail.com)</strong>.
        </div>
      `,
    });
  } catch (error: unknown) {
    console.error("🚨 [/api/leave/cancel-approve] Lỗi:", error);
    return renderHtml({
      title: "Không thể hoàn tất phê duyệt",
      subtitle: error instanceof Error ? error.message : "Đã xảy ra lỗi hệ thống.",
      status: "error",
    });
  }
}
