import nodemailer from "nodemailer";
import { buildDynamicWeeklyInviteCopy } from "@/lib/competency-invite-logic";
import { format, parseISO, addDays, isWithinInterval, startOfToday } from "date-fns";
import { vi } from "date-fns/locale";
import { LEAVE_REASON_LABELS, LEAVE_SHIFT_LABELS, SHIFT_LABELS, EOFFICE_PNT_CREATE_JOB_URL } from "@/lib/constants";
import type { LeaveReason, LeaveRecord, LeaveShift, StaffMember, ShiftType } from "@/lib/types";
import { type LeaveSubstitutionPlan, renderSubstitutionPlanHtml } from "@/lib/substitution-logic";
import {
  createLeaveCancelApproveToken,
  type ReturnToWorkPlan,
} from "@/lib/leave-cancel-logic";
import {
  consolidateSameDayLeaveRecords,
  mergeDistinctLeaveNotes,
} from "@/lib/leave-lifecycle";
import type { MagazineIssue } from "@/lib/magazine-types";
import { renderMagazineEmailHtml } from "@/lib/magazine-template";

export const ADMIN_APPROVER_EMAIL = "tienmed@gmail.com";
export const NOTIFY_BCC_EMAIL = "nghiadn.pk@pnt.edu.vn";
export const DAILY_LEAVE_DEFAULT_BCC = [
  "tienmed@gmail.com",
  "nghiadn.pk@pnt.edu.vn",
  "thientrang250392pnt@gmail.com",
  "blackplaybox@gmail.com",
];

function escapeEmailHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getSmtpTransporter(options?: { pool?: boolean }) {
  const smtpUser = process.env.SMTP_USER_NV;
  const smtpPass = process.env.SMTP_PASS_NV;
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!smtpUser || !smtpPass) {
    console.warn("⚠️ [EmailService] Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV trong môi trường.");
    return null;
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    family: 4,
    ...(options?.pool
      ? {
          pool: true,
          maxConnections: 1,
          maxMessages: 100,
        }
      : {}),
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  } as any);
}

function stripHtmlToPlainText(html: string): string {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&bull;", "•")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * [QWEN3] Tự động xác định Base URL của hệ thống:
 * - Ưu tiên AUTH_URL / NEXTAUTH_URL
 * - Tự động nhận diện domain Vercel Production nếu chạy trên cloud Vercel
 * - Mặc định localhost:3000 cho môi trường dev
 */
function getBaseUrl(): string {
  if (process.env.AUTH_URL) {
    return process.env.AUTH_URL.replace(/\/$/, "");
  }
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

export interface LeaveItemSummary {
  date: string;
  shift: LeaveShift;
  reason: LeaveReason;
  note?: string;
  isUrgent?: boolean;
  existingLeaveCount?: number;
  existingStaffNames?: string[];
  isQuotaExceeded?: boolean;
  status?: "approved" | "pending";
}

export interface UpcomingLeavePreviewItem {
  date: string;
  staffName: string;
  shift: LeaveShift;
  reason: LeaveReason;
}

/**
 * [QWEN3] Lọc danh sách nhân sự đã được duyệt nghỉ trong 7 ngày tới
 */
export function getUpcoming7DaysApprovedLeaves(
  leaveRequests: LeaveRecord[],
  staffList: StaffMember[],
): UpcomingLeavePreviewItem[] {
  const today = startOfToday();
  const next7Days = addDays(today, 7);

  const approvedInWindow = leaveRequests.filter((l) => {
    try {
      const d = parseISO(l.date);
      const isApproved = l.status === "approved" || !l.status;
      return isApproved && isWithinInterval(d, { start: today, end: next7Days });
    } catch {
      return false;
    }
  });

  return consolidateSameDayLeaveRecords(approvedInWindow)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((l) => {
      const person = staffList.find((s) => s.id === l.staffId);
      return {
        date: l.date,
        staffName: person?.name || l.staffId,
        shift: l.shift,
        reason: l.reason,
      };
    });
}

/**
 * [QWEN3] Render danh sách xem nhanh lịch nghỉ 7 ngày tới (Tối ưu 100% Responsive trên Mobile)
 * Không sử dụng min-width hay overflow-x: auto để tránh lỗi co nhỏ (auto-shrink) trên ứng dụng Gmail
 */
function renderUpcoming7DaysTableHtml(items?: UpcomingLeavePreviewItem[], baseUrl = ""): string {
  const today = startOfToday();
  const next7 = addDays(today, 7);
  const dateRangeText = `(${format(today, "dd/MM")} - ${format(next7, "dd/MM/yyyy")})`;
  const calendarUrl = `${baseUrl}/dang-ky-phep?tab=calendar`;

  let rows = "";
  if (!items || items.length === 0) {
    rows = `
      <tr>
        <td colspan="4" style="padding:12px;text-align:center;color:#64748b;font-style:italic;font-size:12px;">
          Hiện tại chưa có nhân sự nào được duyệt nghỉ trong 7 ngày sắp tới.
        </td>
      </tr>
    `;
  } else {
    rows = items
      .map((item, idx) => {
        let dStr = item.date;
        try {
          dStr = format(parseISO(item.date), "dd/MM (EEE)", { locale: vi });
        } catch {}

        const isMorning = item.shift === "morning";
        const isAfternoon = item.shift === "afternoon";
        const shiftCode = isMorning ? "S" : isAfternoon ? "C" : "CN";
        const shiftBg = isMorning ? "#f59e0b" : isAfternoon ? "#2563eb" : "#0f766e";
        const shiftDesc = isMorning ? "Sáng" : isAfternoon ? "Chiều" : "Cả ngày";

        let reasonBadge = `<span style="background-color:#dcfce7;color:#166534;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:bold;border:1px solid #bbf7d0;">Phép</span>`;
        if (item.reason === "om") {
          reasonBadge = `<span style="background-color:#fee2e2;color:#991b1b;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:bold;border:1px solid #fecaca;">Ốm</span>`;
        } else if (item.reason === "dihoc") {
          reasonBadge = `<span style="background-color:#e0e7ff;color:#3730a3;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:bold;border:1px solid #c7d2fe;">Đi học</span>`;
        } else if (item.reason === "khac") {
          reasonBadge = `<span style="background-color:#f1f5f9;color:#334155;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:bold;border:1px solid #e2e8f0;">Khác</span>`;
        }

        return `
          <tr style="border-bottom:1px solid #e2e8f0;${idx % 2 === 1 ? "background-color:#f8fafc;" : ""}">
            <td style="padding:7px 8px;font-weight:600;color:#0f172a;font-size:12px;white-space:nowrap;">${dStr}</td>
            <td style="padding:7px 8px;color:#1e293b;font-weight:bold;font-size:12px;">${item.staffName}</td>
            <td style="padding:7px 8px;white-space:nowrap;">${reasonBadge}</td>
            <td style="padding:7px 8px;text-align:center;white-space:nowrap;">
              <span style="background-color:${shiftBg};color:#ffffff;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:900;">
                ${shiftCode}
              </span>
              <span style="font-size:10px;color:#64748b;margin-left:2px;">(${shiftDesc})</span>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  return `
    <div style="margin-top:20px;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;background:#ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.03);">
      <!-- Header bảng 7 ngày -->
      <table role="presentation" style="width:100%;border-collapse:collapse;background-color:#0f172a;color:#ffffff;">
        <tr>
          <td style="padding:10px 12px;font-size:13px;font-weight:bold;text-align:left;">
            📋 Lịch nghỉ 7 ngày tới (Đã duyệt)
          </td>
          <td style="padding:10px 12px;font-size:11px;color:#94a3b8;text-align:right;">
            ${dateRangeText}
          </td>
        </tr>
      </table>

      <!-- Danh sách bảng 100% chiều rộng -->
      <table role="presentation" style="width:100%;border-collapse:collapse;text-align:left;font-size:12px;">
        <thead>
          <tr style="background-color:#f1f5f9;color:#475569;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;">
            <th style="padding:8px 8px;">Ngày</th>
            <th style="padding:8px 8px;">Nhân sự</th>
            <th style="padding:8px 8px;">Loại</th>
            <th style="padding:8px 8px;text-align:center;">Ca</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div style="padding:8px 12px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:right;">
        <a href="${calendarUrl}" target="_blank" style="font-size:11px;font-weight:bold;color:#0d9488;text-decoration:none;">
          Mở Cổng Portal xem toàn bộ lịch trên Web →
        </a>
      </div>
    </div>
  `;
}

export interface SendApprovalRequestEmailParams {
  staff: StaffMember;
  leaveItems: LeaveItemSummary[];
  yearlyStats: {
    totalDays: number;
    totalSessions: number;
    year: number;
  };
  approveToken: string;
  hasUrgent: boolean;
  urgentNote?: string;
  upcoming7DaysLeaves?: UpcomingLeavePreviewItem[];
  substitutionPlan?: LeaveSubstitutionPlan;
}

/**
 * [QWEN3] Gửi email yêu cầu phê duyệt đơn nghỉ phép tới tienmed@gmail.com
 * Thiết kế chuẩn Mobile Card Layout: Co giãn 100% tự nhiên trên mọi kích thước màn hình
 * Không sử dụng min-width hay overflow-x: auto, đảm bảo hiển thị hoàn hảo trên ứng dụng Gmail di động
 */
export async function sendLeaveApprovalRequestEmail(
  params: SendApprovalRequestEmailParams,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;

  if (!transporter || !smtpUser) {
    const errorMsg = "Chưa cấu hình tài khoản gửi SMTP.";
    console.error(`[EmailService] ${errorMsg}`);
    return { success: false, error: errorMsg };
  }

  const { staff, leaveItems, yearlyStats, approveToken, hasUrgent, urgentNote, upcoming7DaysLeaves, substitutionPlan } = params;
  const baseUrl = getBaseUrl();
  const approveUrl = `${baseUrl}/api/leave/approve?token=${encodeURIComponent(approveToken)}`;
  const calendarUrl = `${baseUrl}/dang-ky-phep?tab=calendar`;

  const hasSubstitutionItems = substitutionPlan?.hasIntraWeekSlots && substitutionPlan.items.length > 0;
  const subjectPrefix = hasUrgent
    ? (hasSubstitutionItems ? "🚨 [CẤP THIẾT & ĐIỀU PHỐI]" : "🚨 [CẤP THIẾT - CHỜ DUYỆT]")
    : (hasSubstitutionItems ? "📋 [CHỜ DUYỆT & ĐIỀU PHỐI]" : "📋 [CHỜ DUYỆT]");
  const subject = `${subjectPrefix} Đơn xin nghỉ phép của ĐD ${staff.name} (${staff.code}) - ${leaveItems.length} ca`;

  // Render từng ca xin nghỉ thành các Thẻ Khối (Cards) 100% width, tự thích ứng trên Mobile
  const leaveCardsHtml = leaveItems
    .map((item) => {
      let dateLabel = item.date;
      try {
        dateLabel = format(parseISO(item.date), "dd/MM/yyyy (EEEE)", { locale: vi });
      } catch {}

      const shiftLabel = LEAVE_SHIFT_LABELS[item.shift] || item.shift;
      const isMorning = item.shift === "morning";
      const isAfternoon = item.shift === "afternoon";
      const shiftCode = isMorning ? "S" : isAfternoon ? "C" : "CN";
      const shiftBg = isMorning ? "#f59e0b" : isAfternoon ? "#2563eb" : "#0f766e";

      const reasonLabel = LEAVE_REASON_LABELS[item.reason] || item.reason;
      let reasonBadge = `<span style="background-color:#dcfce7;color:#166534;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #bbf7d0;">${reasonLabel}</span>`;
      if (item.reason === "om") {
        reasonBadge = `<span style="background-color:#fee2e2;color:#991b1b;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #fecaca;">${reasonLabel}</span>`;
      } else if (item.reason === "dihoc") {
        reasonBadge = `<span style="background-color:#e0e7ff;color:#3730a3;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #c7d2fe;">${reasonLabel}</span>`;
      } else if (item.reason === "khac") {
        reasonBadge = `<span style="background-color:#f1f5f9;color:#334155;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #e2e8f0;">${reasonLabel}</span>`;
      }

      let statusBadge = "";
      if (item.status === "approved") {
        statusBadge = `<span style="background-color:#dcfce7;color:#166534;padding:3px 8px;border-radius:9999px;font-size:10px;font-weight:bold;border:1px solid #bbf7d0;white-space:nowrap;">✓ Đã tự động duyệt</span>`;
      } else if (item.isUrgent) {
        statusBadge = `<span style="background-color:#fee2e2;color:#991b1b;padding:3px 8px;border-radius:9999px;font-size:10px;font-weight:bold;border:1px solid #fecaca;white-space:nowrap;">🚨 Chờ duyệt cấp thiết</span>`;
      } else {
        statusBadge = `<span style="background-color:#fef3c7;color:#92400e;padding:3px 8px;border-radius:9999px;font-size:10px;font-weight:bold;border:1px solid #fde68a;white-space:nowrap;">⏳ Chờ Quản lý duyệt</span>`;
      }

      // Phân tích định mức và hiển thị cảnh báo
      const count = item.existingLeaveCount ?? 0;
      const names = item.existingStaffNames && item.existingStaffNames.length > 0
        ? item.existingStaffNames.join(", ")
        : "";

      const quotaLimit = item.reason === "dihoc" ? 3 : 2;
      let quotaHtml = "";
      if (item.isQuotaExceeded || count >= quotaLimit) {
        quotaHtml = `
          <div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:6px 10px;color:#991b1b;font-size:12px;font-weight:bold;margin-top:5px;">
            ⚠️ ${count}/${quotaLimit} (VƯỢT ĐỊNH MỨC NGHỈ/CA)
            ${names ? `<div style="font-weight:normal;font-size:11px;color:#7f1d1d;margin-top:2px;">Đã có: <strong>${names}</strong></div>` : ""}
          </div>
        `;
      } else if (count > 0) {
        quotaHtml = `
          <div style="background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:6px 10px;color:#1e40af;font-size:12px;font-weight:bold;margin-top:5px;">
            ℹ️ ${count}/${quotaLimit} (Đã có ${count} người - Còn trống ${quotaLimit - count} chỗ)
            ${names ? `<div style="font-weight:normal;font-size:11px;color:#1e3a8a;margin-top:2px;">Đã có: <strong>${names}</strong></div>` : ""}
          </div>
        `;
      } else {
        quotaHtml = `
          <div style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:6px 10px;color:#166534;font-size:12px;font-weight:bold;margin-top:5px;">
            ✓ 0/${quotaLimit} (Ca còn trống chỗ)
          </div>
        `;
      }

      return `
        <table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:12px;border:1px solid #cbd5e1;border-radius:10px;background-color:#ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.03);">
          <!-- Hàng Tiêu đề Thẻ -->
          <tr style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 12px;font-size:13px;font-weight:bold;color:#0f172a;text-align:left;">
              📅 ${dateLabel}
            </td>
            <td style="padding:10px 12px;text-align:right;white-space:nowrap;">
              <span style="background-color:${shiftBg};color:#ffffff;padding:3px 8px;border-radius:5px;font-size:11px;font-weight:900;display:inline-block;">
                ${shiftCode} · ${shiftLabel}
              </span>
              <span style="margin-left:4px;display:inline-block;">
                ${statusBadge}
              </span>
            </td>
          </tr>
          <!-- Hàng Chi tiết Thẻ -->
          <tr>
            <td colspan="2" style="padding:10px 12px;font-size:12px;line-height:1.5;color:#334155;">
              <div style="margin-bottom:6px;">
                <span style="color:#64748b;font-size:11px;font-weight:bold;text-transform:uppercase;">Loại nghỉ: </span>
                ${reasonBadge}
              </div>
              <div style="margin-bottom:6px;">
                <span style="color:#64748b;font-size:11px;font-weight:bold;text-transform:uppercase;">Tình trạng định mức ca:</span>
                ${quotaHtml}
              </div>
              ${item.note ? `
              <div style="background-color:#f1f5f9;border-left:3px solid #94a3b8;border-radius:4px;padding:6px 10px;margin-top:6px;font-size:12px;color:#475569;font-style:italic;">
                <strong>Ghi chú:</strong> ${item.note}
              </div>` : ""}
            </td>
          </tr>
        </table>
      `;
    })
    .join("");

  const urgentAlertHtml = hasUrgent
    ? `
    <div style="background-color:#fff7ed;border-left:4px solid #f97316;padding:12px 14px;margin-bottom:16px;border-radius:8px;">
      <p style="margin:0 0 4px 0;font-weight:bold;color:#9a3412;font-size:13px;">⚠️ Lưu ý: Đơn có ca vượt định mức (≥ 2 người/ca)</p>
      <p style="margin:0;font-size:12px;color:#7c2d12;line-height:1.5;">
        Nhân sự đã đánh dấu <strong>Cấp thiết</strong>.<br/>
        <strong>Giải trình:</strong> ${urgentNote || "Không có ghi chú thêm."}
      </p>
    </div>
  `
    : "";

  const substitutionPlanHtml = substitutionPlan
    ? renderSubstitutionPlanHtml(substitutionPlan, baseUrl)
    : "";

  const upcoming7DaysTableHtml = renderUpcoming7DaysTableHtml(upcoming7DaysLeaves, baseUrl);

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Yêu cầu duyệt nghỉ phép</title>
    </head>
    <body style="margin:0;padding:12px 6px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 auto;max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.06);border:1px solid #e2e8f0;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0f766e 0%,#0d9488 100%);padding:18px 16px;color:#ffffff;text-align:left;">
            <p style="margin:0 0 4px 0;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;opacity:0.85;">NurseFlow · Hệ thống phân công điều dưỡng</p>
            <h1 style="margin:0;font-size:18px;font-weight:bold;line-height:1.3;">Yêu cầu phê duyệt Đơn xin nghỉ phép</h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:16px 14px;">
            ${urgentAlertHtml}

            <!-- Thông tin nhân sự -->
            <table role="presentation" style="width:100%;border-collapse:collapse;background-color:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;margin-bottom:16px;">
              <tr>
                <td style="padding:10px 12px;font-size:13px;">
                  <table role="presentation" style="width:100%;border-collapse:collapse;">
                    <tr>
                      <td style="padding:3px 0;color:#64748b;width:110px;font-size:12px;">Điều dưỡng:</td>
                      <td style="padding:3px 0;font-weight:bold;color:#0f172a;font-size:13px;">${staff.name} (${staff.code})</td>
                    </tr>
                    <tr>
                      <td style="padding:3px 0;color:#64748b;font-size:12px;">Email:</td>
                      <td style="padding:3px 0;color:#0f172a;font-size:13px;">${staff.email}</td>
                    </tr>
                    <tr>
                      <td style="padding:3px 0;color:#64748b;font-size:12px;">Quỹ phép ${yearlyStats.year}:</td>
                      <td style="padding:3px 0;font-weight:bold;color:#0d9488;font-size:13px;">
                        Đã nghỉ: ${yearlyStats.totalDays} ngày (${yearlyStats.totalSessions} buổi)
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Tiêu đề danh sách ca -->
            <h2 style="font-size:14px;font-weight:bold;color:#0f172a;margin:0 0 10px 0;">
              Danh sách ca xin nghỉ phép (${leaveItems.length} ca):
            </h2>

            <!-- Khối Thẻ ca xin nghỉ - Tự động co giãn 100% trên Mobile & Desktop -->
            ${leaveCardsHtml}

            <!-- Khối gợi ý thay thế vị trí phép đột xuất trong tuần (nếu có) -->
            ${substitutionPlanHtml}

            <!-- Nút bấm phê duyệt 1 chạm Touch-Friendly -->
            <table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0 12px 0;">
              <tr>
                <td align="center">
                  <a href="${approveUrl}" target="_blank" style="display:block;width:100%;max-width:380px;box-sizing:border-box;background-color:#0d9488;color:#ffffff;text-decoration:none;padding:15px 18px;border-radius:12px;font-size:16px;font-weight:bold;text-align:center;box-shadow:0 4px 14px rgba(13,148,136,0.3);letter-spacing:0.3px;">
                    ✅ DUYỆT ĐƠN NGHỈ PHÉP (1 CHẠM)
                  </a>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-top:10px;">
                  <a href="${calendarUrl}" target="_blank" style="display:block;width:100%;max-width:380px;box-sizing:border-box;background-color:#f1f5f9;color:#0f766e;text-decoration:none;padding:11px 16px;border-radius:10px;font-size:12px;font-weight:bold;text-align:center;border:1px solid #ccfbf1;">
                    📅 Xem lịch đăng ký nghỉ phép trên Web →
                  </a>
                </td>
              </tr>
            </table>

            <!-- Khối xem nhanh lịch nghỉ 7 ngày tới -->
            ${upcoming7DaysTableHtml}

            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0 12px 0;" />
            <p style="margin:0;font-size:11px;color:#94a3b8;line-height:1.5;">
              Sau khi duyệt, dữ liệu sẽ được ghi nhận chính thức vào Google Sheets và tự động gửi email thông báo xác thực tới Điều dưỡng ${staff.name} (BCC tới ĐD Nghĩa và Quản lý tienmed), đồng thời hướng dẫn điều dưỡng lên hệ thống E-Office PNT làm phiếu nghỉ theo quy định (không thực hiện bảng giấy).
            </p>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  try {
    const mailOptions: nodemailer.SendMailOptions = {
      from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
      to: ADMIN_APPROVER_EMAIL,
      subject,
      html: htmlContent,
    };

    const staffEmail = (staff.email || "").trim().toLowerCase();
    const bccRecipients = [NOTIFY_BCC_EMAIL].filter(
      (email) =>
        email.toLowerCase() !== staffEmail &&
        email.toLowerCase() !== ADMIN_APPROVER_EMAIL.toLowerCase(),
    );
    if (bccRecipients.length > 0) {
      mailOptions.bcc = bccRecipients;
    }

    const info = await transporter.sendMail(mailOptions);

    console.log("✅ [EmailService] Gửi email yêu cầu duyệt thành công:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    console.error("❌ [EmailService] Lỗi khi gửi email duyệt:", err);
    return { success: false, error: err?.message || "Lỗi gửi email." };
  }
}

export interface SendApprovedNotificationEmailParams {
  staff: StaffMember;
  leaveItems: LeaveItemSummary[];
  approvedAt?: string;
  upcoming7DaysLeaves?: UpcomingLeavePreviewItem[];
  skipBcc?: boolean;
  isAutoApprovedStudy?: boolean;
  isAutoApproved?: boolean;
  substitutionPlan?: LeaveSubstitutionPlan;
}

/**
 * [QWEN3] Gửi email thông báo đơn đã duyệt tới người xin nghỉ phép
 * Đồng thời BCC tới ĐD Nghĩa (nghiadn.pk@pnt.edu.vn)
 * Thiết kế chuẩn Mobile Card Layout: Co giãn 100% tự nhiên trên mọi kích thước màn hình
 */
export async function sendLeaveApprovedNotificationEmail(
  params: SendApprovedNotificationEmailParams,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;

  if (!transporter || !smtpUser) {
    const errorMsg = "Chưa cấu hình tài khoản gửi SMTP.";
    console.error(`[EmailService] ${errorMsg}`);
    return { success: false, error: errorMsg };
  }

  const { staff, leaveItems, approvedAt, upcoming7DaysLeaves, skipBcc = false, isAutoApprovedStudy = false, isAutoApproved = false, substitutionPlan } = params;
  const approvedTimeStr = approvedAt || format(new Date(), "HH:mm dd/MM/yyyy");
  const baseUrl = getBaseUrl();
  const calendarUrl = `${baseUrl}/dang-ky-phep?tab=calendar`;

  const subject = isAutoApprovedStudy
    ? `[XÁC THỰC THÀNH CÔNG] Lịch nghỉ đi học của ĐD ${staff.name} đã được xác nhận`
    : isAutoApproved
      ? `[TỰ ĐỘNG DUYỆT] Đơn xin nghỉ phép của ĐD ${staff.name} đã được tự động phê duyệt (Định mức ≤ 2 người/buổi)`
      : `[XÁC THỰC ĐỒNG Ý] Đơn xin nghỉ phép của ĐD ${staff.name} đã được phê duyệt`;

  // Render từng ca đã duyệt thành các thẻ khối (Cards) 100% width trên Mobile
  const leaveCardsHtml = leaveItems
    .map((item) => {
      let dateLabel = item.date;
      try {
        dateLabel = format(parseISO(item.date), "dd/MM/yyyy (EEEE)", { locale: vi });
      } catch {}

      const shiftLabel = LEAVE_SHIFT_LABELS[item.shift] || item.shift;
      const isMorning = item.shift === "morning";
      const isAfternoon = item.shift === "afternoon";
      const shiftCode = isMorning ? "S" : isAfternoon ? "C" : "CN";
      const shiftBg = isMorning ? "#f59e0b" : isAfternoon ? "#2563eb" : "#0f766e";

      const reasonLabel = LEAVE_REASON_LABELS[item.reason] || item.reason;
      let reasonBadge = `<span style="background-color:#dcfce7;color:#166534;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #bbf7d0;">${reasonLabel}</span>`;
      if (item.reason === "om") {
        reasonBadge = `<span style="background-color:#fee2e2;color:#991b1b;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #fecaca;">${reasonLabel}</span>`;
      } else if (item.reason === "dihoc") {
        reasonBadge = `<span style="background-color:#e0e7ff;color:#3730a3;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #c7d2fe;">${reasonLabel}</span>`;
      } else if (item.reason === "khac") {
        reasonBadge = `<span style="background-color:#f1f5f9;color:#334155;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:bold;border:1px solid #e2e8f0;">${reasonLabel}</span>`;
      }

      return `
        <table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:10px;border:1px solid #cbd5e1;border-radius:10px;background-color:#ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.03);">
          <tr style="background-color:#f0fdf4;border-bottom:1px solid #dcfce7;">
            <td style="padding:10px 12px;font-size:13px;font-weight:bold;color:#0f172a;text-align:left;">
              📅 ${dateLabel}
            </td>
            <td style="padding:10px 12px;text-align:right;white-space:nowrap;">
              <span style="background-color:${shiftBg};color:#ffffff;padding:3px 8px;border-radius:5px;font-size:11px;font-weight:900;display:inline-block;">
                ${shiftCode} · ${shiftLabel}
              </span>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding:10px 12px;font-size:12px;line-height:1.5;color:#334155;">
              <div style="margin-bottom:4px;">
                <span style="color:#64748b;font-size:11px;font-weight:bold;text-transform:uppercase;">Loại nghỉ: </span>
                ${reasonBadge}
              </div>
              <div>
                <span style="color:#64748b;font-size:11px;font-weight:bold;text-transform:uppercase;">Trạng thái: </span>
                <span style="color:#059669;font-weight:bold;font-size:12px;">✓ ${isAutoApproved ? "Đã tự động phê duyệt (Người thứ 1-2 trong buổi)" : "Đã phê duyệt chính thức"}</span>
              </div>
            </td>
          </tr>
        </table>
      `;
    })
    .join("");

  const substitutionPlanHtml = substitutionPlan
    ? renderSubstitutionPlanHtml(substitutionPlan, baseUrl)
    : "";

  const upcoming7DaysTableHtml = renderUpcoming7DaysTableHtml(upcoming7DaysLeaves, baseUrl);

  const buildHtmlContent = (planHtml: string = "") => `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Đơn nghỉ phép đã được phê duyệt</title>
    </head>
    <body style="margin:0;padding:12px 6px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 auto;max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.06);border:1px solid #e2e8f0;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#059669 0%,#10b981 100%);padding:18px 16px;color:#ffffff;text-align:left;">
            <p style="margin:0 0 4px 0;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;opacity:0.85;">NurseFlow · Xác thực phê duyệt</p>
            <h1 style="margin:0;font-size:18px;font-weight:bold;line-height:1.3;">${
              isAutoApprovedStudy
                ? "Lịch nghỉ đi học đã được XÁC NHẬN"
                : isAutoApproved
                  ? "Đơn xin nghỉ phép đã được TỰ ĐỘNG DUYỆT"
                  : "Đơn xin nghỉ phép đã được PHÊ DUYỆT"
            }</h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:16px 14px;">
            <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#1e293b;">
              Kính gửi Điều dưỡng <strong>${staff.name}</strong> (${staff.code}),
            </p>
            <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#334155;">
              ${isAutoApprovedStudy
                ? `Lịch xin nghỉ đi học của bạn đã được hệ thống kiểm tra định mức (không quá 3 người nghỉ/buổi) và <strong>tự động xác nhận thành công</strong> vào lúc <strong>${approvedTimeStr}</strong>. Dữ liệu đã được cập nhật chính thức vào hệ thống.`
                : isAutoApproved
                  ? `Phiếu xin nghỉ phép của bạn thuộc chỉ tiêu người thứ 1 hoặc thứ 2 trong buổi nên đã được <strong>hệ thống tự động phê duyệt chính thức</strong> vào lúc <strong>${approvedTimeStr}</strong> (định mức ≤ 2 người/buổi). Dữ liệu đã được cập nhật chính thức vào hệ thống.`
                  : `Phiếu xin nghỉ phép của bạn đã được quản lý (<strong>tienmed@gmail.com</strong>) kiểm tra và <strong>chính thức phê duyệt</strong> vào lúc <strong>${approvedTimeStr}</strong>. Dữ liệu đã được cập nhật chính thức vào hệ thống.`}
            </p>

            <!-- Tiêu đề danh sách ca -->
            <h2 style="font-size:14px;font-weight:bold;color:#0f172a;margin:0 0 10px 0;">
              Danh sách ca nghỉ đã duyệt:
            </h2>

            <!-- Danh sách ca đã duyệt dạng Thẻ Card Mobile -->
            ${leaveCardsHtml}

            <!-- Khối kế hoạch gợi ý thay thế vị trí (nếu có cho Ban Quản lý) -->
            ${planHtml}

            <!-- LƯU Ý THỦ TỤC QUAN TRỌNG: LÀM PHIẾU TRÊN E-OFFICE PNT (KHÔNG DÙNG BẢNG GIẤY) -->
            <div style="background-color:#eff6ff;border:1px solid #bfdbfe;border-left:4px solid #2563eb;border-radius:10px;padding:14px 16px;margin:18px 0 16px 0;">
              <p style="margin:0 0 6px 0;font-weight:bold;color:#1e40af;font-size:13px;">
                📝 LƯU Ý QUY ĐỊNH DUYỆT KÝ QUA E-OFFICE PNT:
              </p>
              <p style="margin:0 0 10px 0;font-size:12px;color:#1e3a8a;line-height:1.6;">
                Sau khi phiếu nghỉ đã được phê duyệt trên hệ thống NurseFlow, <strong>bạn bắt buộc phải truy cập hệ thống E-Office PNT để làm phiếu nghỉ theo đúng quy định</strong>. Đơn vị <strong>KHÔNG thực hiện bảng giấy</strong>.
              </p>
              <div style="text-align:left;">
                <a href="${EOFFICE_PNT_CREATE_JOB_URL}" target="_blank" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;padding:9px 16px;border-radius:8px;font-size:12px;font-weight:bold;box-shadow:0 2px 6px rgba(37,99,235,0.25);">
                  👉 Mở E-Office PNT tạo phiếu nghỉ ngay →
                </a>
              </div>
            </div>

            <!-- NÚT XEM LỊCH TRÊN HỆ THỐNG (TOUCH-FRIENDLY) -->
            <table role="presentation" style="width:100%;border-collapse:collapse;margin:10px 0 14px 0;">
              <tr>
                <td align="center">
                  <a href="${calendarUrl}" target="_blank" style="display:block;width:100%;max-width:380px;box-sizing:border-box;background-color:#0f766e;color:#ffffff;text-decoration:none;padding:13px 20px;border-radius:12px;font-size:14px;font-weight:bold;text-align:center;box-shadow:0 3px 12px rgba(15,118,110,0.25);">
                    📅 XEM LỊCH ĐĂNG KÝ NGHỈ PHÉP TRÊN WEB →
                  </a>
                </td>
              </tr>
            </table>

            <!-- KHỐI XEM NHANH LỊCH NGHỈ 7 NGÀY TỚI TRỰC TIẾP TRONG EMAIL -->
            ${upcoming7DaysTableHtml}

            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0 12px 0;" />
            <p style="margin:0;font-size:11px;color:#94a3b8;line-height:1.5;">
              ${skipBcc
                ? "Email này được gửi tự động từ hệ thống NurseFlow riêng tới cá nhân người đăng ký để xác nhận lịch nghỉ thành công."
                : `Email này được gửi tự động từ hệ thống NurseFlow tới người gửi phiếu và được đồng gửi (BCC) tới ĐD Nghĩa (${NOTIFY_BCC_EMAIL}) và Quản lý tienmed (${ADMIN_APPROVER_EMAIL}) để theo dõi và đối soát.`}
            </p>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const htmlContent = buildHtmlContent("");

  try {
    const mailOptions: nodemailer.SendMailOptions = {
      from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
      to: staff.email,
      subject,
      html: htmlContent,
    };

    if (!skipBcc) {
      const staffEmail = (staff.email || "").trim().toLowerCase();
      const bccRecipients = Array.from(
        new Set(
          [NOTIFY_BCC_EMAIL, ADMIN_APPROVER_EMAIL].filter(
            (email) => email.toLowerCase() !== staffEmail
          )
        )
      );

      // Nếu có kế hoạch gợi ý thay thế vị trí trong tuần, gửi riêng bản có gợi ý cho ĐD Nghĩa & Quản lý
      if (substitutionPlanHtml && bccRecipients.length > 0) {
        const adminSubject = `[ĐIỀU PHỐI PHÉP ĐỘT XUẤT] Gợi ý thay thế ca nghỉ của ĐD ${staff.name} (${staff.code})`;
        const adminHtmlContent = buildHtmlContent(substitutionPlanHtml);

        // Gửi cho nhân sự trước
        if (staff.email) {
          await transporter.sendMail(mailOptions);
        }

        // Gửi riêng cho Ban Quản lý (ĐD Nghĩa & Tiến) bản có gợi ý thay thế
        const adminMailOptions: nodemailer.SendMailOptions = {
          from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
          to: bccRecipients,
          subject: adminSubject,
          html: adminHtmlContent,
        };
        const info = await transporter.sendMail(adminMailOptions);
        console.log("✅ [EmailService] Gửi email điều phối phép đột xuất thành công:", info.messageId);
        return { success: true, messageId: info.messageId };
      } else if (bccRecipients.length > 0) {
        mailOptions.bcc = bccRecipients;
      }
    }

    const info = await transporter.sendMail(mailOptions);

    console.log("✅ [EmailService] Gửi email xác nhận duyệt thành công:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    console.error("❌ [EmailService] Lỗi khi gửi email xác nhận duyệt:", err);
    return { success: false, error: err?.message || "Lỗi gửi email." };
  }
}

/**
 * [NurseFlow] Gửi email Bảng phân công Lịch tuần (gợi ý / chính thức) tới BS. Tiến và Đặng Nhân Nghĩa
 */
export async function sendWeeklyScheduleEmail(options?: {
  weekStart?: string;
  recipients?: string[];
}): Promise<{ success: boolean; messageId?: string; error?: string; stats?: any }> {
  try {
    const { getAppData } = await import("@/lib/repository");
    const {
      getAutoScheduleWeekStart,
      getNextWeekStart,
      getVietnamDateParts,
      getWeekStartFromInput,
    } = await import("@/lib/date");
    const { getWeeklyAssignments, buildSmartWeeklyAssignments } = await import("@/lib/schedule");
    const { fetchEffectivePositionRulesForWeek } = await import("@/lib/clinic-schedule-api");
    const { createScheduleConfirmToken } = await import("@/lib/schedule-confirm-token");
    const { buildWeeklyScheduleEmailHtml } = await import("@/lib/weekly-email-html");

    const vnToday = getVietnamDateParts();
    const targetWeekStart = options?.weekStart
      ? getWeekStartFromInput(options.weekStart)
      : vnToday.weekday === 0
        ? getAutoScheduleWeekStart()
        : getNextWeekStart();

    const data = await getAppData();

    // Đối chiếu với lịch mở phòng khám thực tế
    const clinicSync = await fetchEffectivePositionRulesForWeek(
      targetWeekStart,
      data.positions,
      data.positionRules || [],
      { weeklySchedule: data.weeklySchedule },
    );

    let targetAssignments = getWeeklyAssignments(data.weeklySchedule, targetWeekStart);
    if (targetAssignments.length === 0) {
      targetAssignments = buildSmartWeeklyAssignments({
        templateSchedule: data.templateSchedule,
        positions: data.positions,
        staff: data.staff,
        weeklySchedule: data.weeklySchedule,
        weekStart: targetWeekStart,
        leaveRequests: data.leaveRequests,
        scheduleRules: data.scheduleRules,
        positionRules: clinicSync.effectivePositionRules,
        holidays: data.holidays,
        initialStatus: "draft",
        forceOpenPositionSlots: clinicSync.forceOpenPositionSlots,
      });
    }

    const baseUrl = getBaseUrl();
    const confirmToken = createScheduleConfirmToken(targetWeekStart);

    const { subject, html, stats } = buildWeeklyScheduleEmailHtml({
      weekStart: targetWeekStart,
      positions: data.positions,
      staff: data.staff,
      assignments: targetAssignments,
      leaveRequests: data.leaveRequests,
      scheduleRules: data.scheduleRules,
      positionRules: clinicSync.effectivePositionRules,
      holidays: data.holidays,
      baseUrl,
      confirmToken,
      clinicSyncInfo: {
        synced: clinicSync.synced,
        totalActiveDoctorSlots: clinicSync.totalActiveDoctorSlots,
        fallbackSource: clinicSync.fallbackSource,
        sourceWeekStart: clinicSync.sourceWeekStart,
      },
    });

    const transporter = getSmtpTransporter();
    if (!transporter) {
      throw new Error("Chưa kết nối được SMTP. Vui lòng kiểm tra SMTP_USER_NV và SMTP_PASS_NV trên Vercel.");
    }

    const toRecipients =
      options?.recipients && options.recipients.length > 0
        ? options.recipients
        : [ADMIN_APPROVER_EMAIL, NOTIFY_BCC_EMAIL];

    const smtpUser = process.env.SMTP_USER_NV;
    const mailOptions: nodemailer.SendMailOptions = {
      from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
      to: toRecipients,
      subject,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(
      `✅ [EmailService] Đã gửi email lịch tuần (${targetWeekStart}) tới Tiến & Nghĩa thành công:`,
      info.messageId,
    );

    return {
      success: true,
      messageId: info.messageId,
      stats,
    };
  } catch (err: any) {
    console.error("❌ [EmailService] Lỗi khi gửi email lịch tuần:", err);
    return { success: false, error: err?.message || "Lỗi khi gửi email lịch tuần." };
  }
}

export interface SendSubstituteAssignedEmailParams {
  substituteStaff: StaffMember;
  vacatedStaffName: string;
  assignments: {
    date: string;
    shift: ShiftType;
    positionName: string;
    note?: string;
  }[];
}

/**
 * [QWEN3] Gửi email thông báo tới nhân sự được phân công nhận thêm vị trí thay thế do phép đột xuất
 * Thiết kế chuẩn Mobile Card Layout, giao diện y tế Teal/Slate, kèm link trực tiếp xem toàn bộ lịch vị trí cá nhân
 */
export async function sendSubstituteAssignedNotificationEmail(
  params: SendSubstituteAssignedEmailParams,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;

  if (!transporter || !smtpUser) {
    const errorMsg = "Chưa cấu hình tài khoản gửi SMTP.";
    console.error(`[EmailService] ${errorMsg}`);
    return { success: false, error: errorMsg };
  }

  const { substituteStaff, vacatedStaffName, assignments } = params;
  if (!substituteStaff.email) {
    return { success: false, error: `Nhân sự ${substituteStaff.name} không có email.` };
  }

  const baseUrl = getBaseUrl();
  const myScheduleUrl = `${baseUrl}/dang-ky-phep?tab=my-schedule`;
  const subject = `[ĐIỀU PHỐI VỊ TRÍ] Bạn được phân công hỗ trợ vị trí thay thế (${assignments.length} ca) - NurseFlow`;

  const assignmentCardsHtml = assignments
    .map((item) => {
      let dateLabel = item.date;
      try {
        dateLabel = format(parseISO(item.date), "dd/MM/yyyy (EEEE)", { locale: vi });
      } catch {}

      const isMorning = item.shift === "morning";
      const shiftBg = isMorning ? "#f59e0b" : "#2563eb";
      const shiftLabel = SHIFT_LABELS[item.shift] || item.shift;
      const shiftCode = isMorning ? "S" : "C";

      return `
        <table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:12px;border:1px solid #cbd5e1;border-radius:10px;background-color:#ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.03);">
          <tr style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 12px;font-size:13px;font-weight:bold;color:#0f172a;text-align:left;">
              📅 ${dateLabel}
            </td>
            <td style="padding:10px 12px;text-align:right;white-space:nowrap;">
              <span style="background-color:${shiftBg};color:#ffffff;padding:3px 8px;border-radius:5px;font-size:11px;font-weight:900;display:inline-block;">
                ${shiftCode} · ${shiftLabel}
              </span>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding:12px;">
              <div style="font-size:14px;font-weight:bold;color:#0f766e;margin-bottom:6px;">
                🏥 Vị trí phụ trách: ${item.positionName}
              </div>
              <div style="font-size:12px;color:#475569;line-height:1.5;">
                Nhận hỗ trợ thay thế cho: <strong style="color:#1e293b;">${vacatedStaffName}</strong> (nghỉ phép đột xuất).
              </div>
              ${
                item.note
                  ? `<div style="margin-top:6px;font-size:11px;color:#64748b;background:#f1f5f9;padding:4px 8px;border-radius:6px;">
                      Ghi chú: ${item.note}
                    </div>`
                  : ""
              }
            </td>
          </tr>
        </table>
      `;
    })
    .join("");

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
    </head>
    <body style="margin:0;padding:16px 8px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
      <table role="presentation" style="width:100%;max-width:560px;margin:0 auto;border-collapse:collapse;background-color:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 14px rgba(15,23,42,0.06);border:1px solid #e2e8f0;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0f766e 0%,#0d9488 100%);padding:22px 20px;text-align:left;color:#ffffff;">
            <div style="font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;opacity:0.9;">
              NurseFlow • Điều phối vị trí nhân sự
            </div>
            <div style="font-size:18px;font-weight:bold;margin-top:4px;">
              Thông báo phân công ca trực hỗ trợ
            </div>
          </td>
        </tr>

        <!-- Nội dung -->
        <tr>
          <td style="padding:20px;">
            <p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:#334155;">
              Chào Điều dưỡng <strong>${substituteStaff.name}</strong> (${substituteStaff.code}),
            </p>
            <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#334155;">
              Ban Quản lý / Điều phối viên vừa phân công bạn hỗ trợ đảm nhận thêm vị trí cho ca trực dưới đây do Điều dưỡng <strong>${vacatedStaffName}</strong> nghỉ phép đột xuất:
            </p>

            ${assignmentCardsHtml}

            <!-- CTA Xem toàn bộ lịch vị trí cá nhân -->
            <table role="presentation" style="width:100%;border-collapse:collapse;margin-top:16px;margin-bottom:12px;">
              <tr>
                <td align="center">
                  <a href="${myScheduleUrl}" target="_blank" style="display:block;width:100%;max-width:380px;box-sizing:border-box;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:13px;font-weight:bold;text-align:center;box-shadow:0 2px 8px rgba(15,118,110,0.25);">
                    📅 XEM TOÀN BỘ LỊCH VỊ TRÍ CỦA BẠN →
                  </a>
                </td>
              </tr>
            </table>

            <div style="background-color:#f0fdfa;border-left:4px solid #0d9488;padding:10px 14px;border-radius:0 8px 8px 0;margin-top:16px;">
              <div style="font-size:12px;color:#0f766e;font-weight:bold;margin-bottom:2px;">
                💡 Lưu ý phối hợp ca trực:
              </div>
              <div style="font-size:11px;color:#334155;line-height:1.5;">
                Bạn có thể mở liên kết trên để kiểm tra lại toàn bộ phân công các phòng trong tuần. Nếu có vướng mắc hoặc cần hỗ trợ chuyên môn, vui lòng báo lại ngay cho ĐD Điều phối.
              </div>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background-color:#f8fafc;padding:14px 20px;text-align:center;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;">
            Hệ thống Quản lý & Điều phối Phân phòng Điều dưỡng NurseFlow<br>
            Email được gửi tự động khi Điều phối viên xác nhận phân công thay thế.
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  try {
    const mailOptions: nodemailer.SendMailOptions = {
      from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
      to: substituteStaff.email,
      subject,
      html: htmlContent,
      bcc: [ADMIN_APPROVER_EMAIL, NOTIFY_BCC_EMAIL].filter(
        (e) => e.toLowerCase() !== (substituteStaff.email || "").toLowerCase()
      ),
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ [EmailService] Gửi email phân công thay thế tới ${substituteStaff.name} thành công:`, info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    console.error(`❌ [EmailService] Lỗi khi gửi email phân công thay thế tới ${substituteStaff.name}:`, err);
    return { success: false, error: err?.message || "Lỗi gửi email." };
  }
}

export interface SendMagazineIssueOptions {
  issue: MagazineIssue;
  recipients: string[];
  isTest?: boolean;
  customNote?: string;
  delayMs?: number;
}

/**
 * Gửi Bản tin Tạp chí Chuyên ngành Điều dưỡng qua Email
 * Hỗ trợ gửi thử nghiệm và gửi phát hành hàng loạt
 */
export async function sendMagazineIssueEmail({
  issue,
  recipients,
  isTest = false,
  customNote,
  delayMs = 10_000,
}: SendMagazineIssueOptions): Promise<{
  success: boolean;
  sentCount: number;
  failedCount: number;
  errors: string[];
}> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;

  if (!transporter || !smtpUser) {
    const msg = "Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV để gửi email bản tin tạp chí.";
    console.warn(`⚠️ [EmailService] ${msg}`);
    return {
      success: false,
      sentCount: 0,
      failedCount: recipients.length,
      errors: [msg],
    };
  }

  // Lọc danh sách email hợp lệ và loại bỏ trùng lặp
  const validRecipients = Array.from(
    new Set(
      recipients
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length > 5 && e.includes("@"))
    )
  );

  if (validRecipients.length === 0) {
    return {
      success: false,
      sentCount: 0,
      failedCount: 0,
      errors: ["Không có địa chỉ email người nhận hợp lệ."],
    };
  }

  const baseUrl = getBaseUrl();
  const htmlContent = renderMagazineEmailHtml(issue, {
    appBaseUrl: baseUrl,
    preview: false,
  });

  const prefix = isTest ? "[THỬ NGHIỆM] " : "";
  const subject = `${prefix}[Bản Tin Điều Dưỡng] Số ${issue.issueNumber} - ${issue.title}`;

  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  // Gửi email: Nếu là test (1-2 người) thì gửi trực tiếp, nếu là phát hành hàng loạt thì gửi bcc hoặc theo batch (giãn cách 10s chống spam)
  if (isTest) {
    for (let idx = 0; idx < validRecipients.length; idx++) {
      const email = validRecipients[idx];
      try {
        await transporter.sendMail({
          from: `"NurseFlow Bản Tin Điều Dưỡng" <${smtpUser}>`,
          to: email,
          subject,
          html: htmlContent,
        });
        sentCount++;
      } catch (err: any) {
        failedCount++;
        errors.push(`Gửi tới ${email} thất bại: ${err?.message || "Lỗi không xác định"}`);
      }
      if (idx < validRecipients.length - 1 && delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  } else {
    // Phát hành hàng loạt: gửi từng nhóm tối đa 20 người nhận, giãn cách 10s giữa các batch để tránh spam
    const BATCH_SIZE = 20;
    for (let i = 0; i < validRecipients.length; i += BATCH_SIZE) {
      const batch = validRecipients.slice(i, i + BATCH_SIZE);
      try {
        await transporter.sendMail({
          from: `"NurseFlow Bản Tin Điều Dưỡng" <${smtpUser}>`,
          to: smtpUser, // Để to chính hệ thống
          bcc: batch,    // Đặt người nhận vào BCC để bảo mật danh tính
          subject,
          html: htmlContent,
        });
        sentCount += batch.length;
      } catch (err: any) {
        failedCount += batch.length;
        errors.push(`Batch ${i / BATCH_SIZE + 1} (${batch.join(", ")}) thất bại: ${err?.message || "Lỗi không xác định"}`);
      }
      if (i + BATCH_SIZE < validRecipients.length && delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  console.log(
    `📢 [EmailService] Hoàn tất gửi Tạp chí Số ${issue.issueNumber}: ${sentCount} thành công, ${failedCount} thất bại.`
  );

  return {
    success: sentCount > 0,
    sentCount,
    failedCount,
    errors,
  };
}

export interface SendProjectConsentInvitationParams {
  to: string;
  verifyUrl: string;
  deadlineText?: string;
  isTest?: boolean;
}

/**
 * Tạo nội dung HTML ưu tiên hiển thị di động (Mobile-first) cho Thư mời tham gia
 * Dự án phát triển năng lực nghề nghiệp Điều dưỡng năm 2027.
 */
export function renderProjectConsentInvitationHtml({
  verifyUrl,
  deadlineText = "07/12/2026",
}: {
  verifyUrl: string;
  deadlineText?: string;
}): string {
  const safeUrl = verifyUrl.replace(/"/g, "&quot;");
  const safeDeadline = deadlineText.replace(/</g, "&lt;").replace(/>/g, "&gt;");

  return `<!DOCTYPE html>
<html lang="vi" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
  <title>Thư mời tham gia Dự án phát triển năng lực nghề nghiệp Điều dưỡng</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #f1f5f9; }
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .mobile-pad { padding: 20px 16px !important; }
      .mobile-header-pad { padding: 22px 16px !important; }
      .mobile-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
      .mobile-title { font-size: 19px !important; line-height: 1.35 !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <div style="display: none; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden; mso-hide: all;">
    Thư mời tham gia tự nguyện (100% qua email, 01 email/tuần, không hội họp, bảo mật tuyệt đối) trong Dự án phát triển năng lực nghề nghiệp Điều dưỡng năm 2027.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f5f9; margin: 0; padding: 0;">
    <tr>
      <td align="center" style="padding: 16px 8px;">
        <table role="presentation" class="email-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
          <tr>
            <td class="mobile-header-pad" style="background-color: #0d9488; padding: 24px 28px; text-align: left;">
              <p style="margin: 0 0 6px 0; font-size: 12px; line-height: 1.4; font-weight: 600; letter-spacing: 0.6px; text-transform: uppercase; color: #ccfbf1;">
                Phòng khám Đa khoa Trường ĐHYK Phạm Ngọc Thạch
              </p>
              <h1 class="mobile-title" style="margin: 0; font-size: 20px; line-height: 1.35; font-weight: 700; color: #ffffff;">
                THƯ MỜI THAM GIA DỰ ÁN PHÁT TRIỂN NĂNG LỰC NGHỀ NGHIỆP ĐIỀU DƯỠNG
              </h1>
              <p style="margin: 8px 0 0 0; font-size: 13px; line-height: 1.45; color: #e2e8f0;">
                Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng
              </p>
            </td>
          </tr>
          <tr>
            <td class="mobile-pad" style="padding: 26px 28px 20px 28px; font-size: 15px; line-height: 1.65; color: #1e293b;">
              <p style="margin: 0 0 14px 0;">
                <strong>Kính gửi:</strong> Quý Anh/Chị có bằng cấp nghề nghiệp Điều dưỡng đang công tác tại Phòng khám Đa khoa và các đơn vị thuộc Trường Đại học Y khoa Phạm Ngọc Thạch,
              </p>
              <p style="margin: 0 0 14px 0;">
                Hướng tới mục tiêu nâng cao chất lượng chuyên môn tại Phòng khám Đa khoa và từng bước chuẩn bị nguồn nhân lực nghề nghiệp vững vàng cho định hướng phát triển của Trường cũng như <strong>Bệnh viện Trường Đại học Y khoa Phạm Ngọc Thạch</strong> sắp triển khai, <strong>Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng</strong> đang tổ chức triển khai một dự án thiết thực về <strong>phát triển bản thân nghề nghiệp cho đội ngũ điều dưỡng theo suốt vòng đời công việc</strong>.
              </p>
              <p style="margin: 0 0 18px 0;">
                Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng trân trọng kính mời Quý Anh/Chị đồng hành cùng dự án với vai trò là <strong>nhân tố tích cực</strong>. Sự tham gia của Quý Anh/Chị — dù đang trực tiếp công tác chuyên môn tại Phòng khám hay đang đảm nhiệm vị trí công tác tại các khoa, phòng, bộ môn khác thuộc Trường — đều có ý nghĩa hết sức quan trọng, vừa giúp bản thân duy trì và phát triển liên tục năng lực nghề nghiệp gắn với công việc hiện tại, vừa chủ động tạo nền tảng vững chắc cho lộ trình phát triển tương lai tại Phòng khám, Trường và Bệnh viện Trường.
              </p>
              <p style="margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #0f766e;">
                Các nguyên tắc bảo đảm khi Quý Anh/Chị tham gia:
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 12px 0; background-color: #f8fafc; border-left: 4px solid #0d9488; border-radius: 6px;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 14.5px; line-height: 1.6; color: #334155;">
                    <strong style="color: #0f172a; display: block; margin-bottom: 4px;">1. Hoàn toàn tự nguyện (có xác thực)</strong>
                    Việc tham gia dựa trên tinh thần tự nguyện và được xác thực đơn giản bằng cách <strong>tick chọn nút xác nhận</strong> bên dưới. Quý Anh/Chị có toàn quyền tạm ngưng hoặc rút khỏi dự án bất cứ lúc nào mà không ảnh hưởng đến công việc hay đánh giá thi đua. Dù vậy, Phòng rất trân trọng và mong nhận được sự đồng ý đồng hành từ Quý Anh/Chị.
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 12px 0; background-color: #f0fdfa; border-left: 4px solid #0d9488; border-radius: 6px;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 14.5px; line-height: 1.6; color: #334155;">
                    <strong style="color: #0f172a; display: block; margin-bottom: 4px;">2. Bảo mật tuyệt đối – Không thu thập thông tin cá nhân, đời tư</strong>
                    Dự án <strong>hoàn toàn không thu thập thông tin cá nhân, đời tư</strong>; chỉ ghi nhận thông tin công việc tối thiểu (email và vị trí công tác hiện tại) phục vụ duy nhất mục tiêu phát triển vòng đời nghề nghiệp. Toàn bộ quá trình tham gia và tiến trình phát triển của từng cá nhân được <strong>bảo mật tuyệt đối</strong>, chỉ phục vụ riêng cho bản thân Quý Anh/Chị và bộ phận điều phối chuyên môn (Phòng KHNV–ĐT–ĐD) hỗ trợ nghề nghiệp; không chia sẻ sang khoa, phòng, đơn vị khác và không dùng cho đánh giá thi đua.
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 22px 0; background-color: #f8fafc; border-left: 4px solid #0d9488; border-radius: 6px;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 14.5px; line-height: 1.6; color: #334155;">
                    <strong style="color: #0f172a; display: block; margin-bottom: 4px;">3. Gọn nhẹ – Xuyên suốt năm 2027, 100% qua Email (01 email/tuần, hoàn toàn không hội họp)</strong>
                    Dự án triển khai kéo dài trong năm 2027. Toàn bộ quá trình tham gia được thực hiện linh hoạt <strong>qua email công vụ</strong> với tần suất <strong>01 email/tuần</strong> vào khung thời gian thuận tiện của mỗi cá nhân, <strong>hoàn toàn không hội họp</strong> và không ảnh hưởng đến ca trực hay công việc chuyên môn hàng ngày.
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px 0; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;">
                <tr>
                  <td style="padding: 18px 16px; text-align: center;">
                    <p style="margin: 0 0 12px 0; font-size: 14.5px; line-height: 1.55; color: #1e293b;">
                      Kính đề nghị Quý Anh/Chị nhấn vào nút bên dưới để <strong>tick xác nhận tự nguyện tham gia</strong> trước ngày <strong>${safeDeadline}</strong>:
                    </p>
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto;">
                      <tr>
                        <td align="center" bgcolor="#0d9488" style="border-radius: 8px;">
                          <a class="mobile-btn" href="${safeUrl}" target="_blank" style="display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 8px; background-color: #0d9488; mso-padding-alt: 0;">
                            &#9745; Xác nhận tự nguyện tham gia
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.5; color: #64748b; word-break: break-all;">
                      Nếu nút không hiển thị, vui lòng mở đường dẫn:<br>
                      <a href="${safeUrl}" target="_blank" style="color: #0d9488; text-decoration: underline;">${safeUrl}</a>
                    </p>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 18px 0; background-color: #fffbeb; border-left: 4px solid #d97706; border-radius: 6px;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 13.5px; line-height: 1.6; color: #78350f;">
                    <strong style="color: #92400e; display: block; margin-bottom: 4px;">Lưu ý về nút xác thực định danh:</strong>
                    Do email này có nút xác thực định danh riêng, kính mong Quý Anh/Chị <strong>vui lòng không chia sẻ hoặc chuyển tiếp email này cho người khác</strong>. Trường hợp cần đề xuất tham gia từ các nhân sự có bằng cấp Điều dưỡng thuộc Trường, vui lòng gửi email cho <strong>BS.CKII. Trịnh Trung Tiến</strong> (<a href="mailto:bstien@pnt.edu.vn" style="color: #92400e; font-weight: 600; text-decoration: underline;">bstien@pnt.edu.vn</a>).
                  </td>
                </tr>
              </table>
              <p style="margin: 0 0 14px 0; font-size: 14.5px; line-height: 1.6;">
                Nếu Quý Anh/Chị cần trao đổi thêm bất kỳ nội dung nào trước khi xác nhận, xin vui lòng phản hồi trực tiếp email này hoặc liên hệ đầu mối của Phòng: <strong>BS.CKII. Trịnh Trung Tiến</strong> (email: <a href="mailto:bstien@pnt.edu.vn" style="color: #0d9488; text-decoration: underline;">bstien@pnt.edu.vn</a>).
              </p>
              <p style="margin: 0 0 6px 0; font-size: 15px; line-height: 1.6;">
                Rất mong nhận được sự hưởng ứng và đồng hành quý báu từ Quý Anh/Chị.
              </p>
              <p style="margin: 0; font-size: 15px; line-height: 1.6;">
                Trân trọng kính chào./.
              </p>
            </td>
          </tr>
          <tr>
            <td class="mobile-pad" style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 28px; font-size: 13px; line-height: 1.6; color: #475569;">
              <p style="margin: 0 0 4px 0; font-weight: 700; color: #0f172a;">
                PHÒNG KẾ HOẠCH NGHIỆP VỤ – ĐÀO TẠO – ĐIỀU DƯỠNG
              </p>
              <p style="margin: 0;">
                Phòng khám Đa khoa Trường Đại học Y khoa Phạm Ngọc Thạch
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Gửi thư mời xác thực tự nguyện tham gia Dự án Điều dưỡng 2027 cho từng cá nhân
 * (gửi riêng lẻ vì mỗi email mang nút xác thực định danh token riêng).
 */
export async function sendProjectConsentInvitationEmail({
  to,
  verifyUrl,
  deadlineText = "07/12/2026",
  isTest = false,
}: SendProjectConsentInvitationParams): Promise<{
  success: boolean;
  error?: string;
}> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;

  if (!transporter || !smtpUser) {
    return {
      success: false,
      error: "Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV để gửi email mời tham gia dự án.",
    };
  }

  const recipient = to.trim().toLowerCase();
  if (!recipient || !recipient.includes("@")) {
    return { success: false, error: "Địa chỉ email người nhận không hợp lệ." };
  }

  const prefix = isTest ? "[THỬ NGHIỆM] " : "";
  const subject = `${prefix}Thư mời tham gia Dự án phát triển năng lực nghề nghiệp Điều dưỡng (Phòng khám – Trường – Bệnh viện)`;
  const html = renderProjectConsentInvitationHtml({ verifyUrl, deadlineText });

  try {
    await transporter.sendMail({
      from: `"Phòng KHNV - Đào tạo - Điều dưỡng" <${smtpUser}>`,
      to: recipient,
      replyTo: "bstien@pnt.edu.vn",
      subject,
      html,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email không xác định";
    return { success: false, error: message };
  }
}

function formatDailyLeaveReason(rawReason?: string) {
  const r = (rawReason || "").toLowerCase().trim();
  if (r === "personal" || r === "viec-rieng" || r === "rieng" || r === "khac") {
    return { text: "Việc riêng", bg: "#f1f5f9", color: "#334155" };
  }
  if (r === "sick" || r === "om" || r === "nghi-om") {
    return { text: "Nghỉ ốm", bg: "#fef2f2", color: "#991b1b" };
  }
  if (r === "vacation" || r === "phep" || r === "annual" || r === "phep-nam") {
    return { text: "Phép năm", bg: "#f0fdf4", color: "#166534" };
  }
  if (r === "dihoc" || r === "hoc" || r === "study") {
    return { text: "Đi học", bg: "#eff6ff", color: "#1d4ed8" };
  }
  return { text: rawReason || "Khác", bg: "#f8fafc", color: "#475569" };
}

function formatDailyLeaveShift(rawShift?: string) {
  const s = (rawShift || "").toLowerCase().trim();
  if (s === "morning" || s === "sang") {
    return { text: "Ca Sáng", bg: "#ecfdf5", color: "#065f46", border: "#a7f3d0" };
  }
  if (s === "afternoon" || s === "chieu") {
    return { text: "Ca Chiều", bg: "#f0f9ff", color: "#075985", border: "#bae6fd" };
  }
  return { text: "Cả Ngày", bg: "#fef3c7", color: "#92400e", border: "#fde68a" };
}

export interface SendDailyLeaveEmailResult {
  success: boolean;
  skipped?: boolean;
  reason?: string;
  date?: string;
  count?: number;
  messageId?: string;
  error?: string;
}

/**
 * [QWEN3] Gửi email báo cáo nhân sự nghỉ phép NGÀY MAI (19:00 hằng ngày, trừ tối Thứ 6 & Thứ 7).
 * Chuyển hóa hoàn toàn từ scripts/email-leaves.mjs để chạy trên Vercel Serverless.
 */
export async function sendDailyLeaveEmail(options?: {
  referenceDate?: Date;
  force?: boolean;
  bcc?: string[];
}): Promise<SendDailyLeaveEmailResult> {
  try {
    const { getAppData, getEffectiveLeaveRequests, generateWeekIfEmpty } = await import("@/lib/repository");
    const { getAutoScheduleWeekStart, getVietnamTomorrowInfo } = await import("@/lib/date");

    const refDate = options?.referenceDate ?? new Date();
    const tomorrowInfo = getVietnamTomorrowInfo(refDate);

    // Không gửi email vào tối Thứ 6 (5) và tối Thứ 7 (6) trừ khi ép chạy thủ công
    if (!options?.force && (tomorrowInfo.todayWeekday === 5 || tomorrowInfo.todayWeekday === 6)) {
      return {
        success: true,
        skipped: true,
        reason: "Bỏ qua gửi email vào tối Thứ 6 và Thứ 7 theo quy định vận hành.",
        date: tomorrowInfo.tomorrowIso,
        count: 0,
      };
    }

    // Đảm bảo lịch tuần mới đã được sinh nếu chưa có (tương đương bước gọi /api/schedule/generate cũ)
    try {
      const targetWeekStart = getAutoScheduleWeekStart(refDate);
      await generateWeekIfEmpty(targetWeekStart);
    } catch (genErr) {
      console.warn("⚠️ [EmailService] Không thể kiểm tra/sinh lịch tuần trước khi gửi email nghỉ phép:", genErr);
    }

    const data = await getAppData();
    const effectiveLeaves = getEffectiveLeaveRequests(data);
    const staffMap = new Map(data.staff.map((member) => [member.id, member.name]));

    const tomorrowRawLeaves = effectiveLeaves.filter(
      (leave) => leave.date === tomorrowInfo.tomorrowIso,
    );

    // [QWEN3] Gom theo từng nhân sự trong cùng ngày (kể cả khác lý do giữa ca sáng và ca chiều -> 1 thẻ duy nhất)
    const groupedByStaff = new Map<string, LeaveRecord[]>();
    for (const leave of tomorrowRawLeaves) {
      const list = groupedByStaff.get(leave.staffId);
      if (list) list.push(leave);
      else groupedByStaff.set(leave.staffId, [leave]);
    }

    const tomorrowLeavesList = Array.from(groupedByStaff.entries()).map(([staffId, items]) => {
      const hasFullDay =
        items.some((i) => i.shift === "full-day") ||
        (items.some((i) => i.shift === "morning") && items.some((i) => i.shift === "afternoon"));
      const effectiveShift: LeaveShift = hasFullDay ? "full-day" : items[0].shift;

      const distinctReasons = Array.from(new Set(items.map((i) => i.reason)));
      const reasonBadges =
        distinctReasons.length <= 1
          ? [formatDailyLeaveReason(items[0].reason)]
          : items.map((i) => {
              const info = formatDailyLeaveReason(i.reason);
              const prefix =
                i.shift === "morning" ? "Sáng: " : i.shift === "afternoon" ? "Chiều: " : "";
              return { ...info, text: `${prefix}${info.text}` };
            });

      return {
        name: staffMap.get(staffId) || "Nhân sự không xác định",
        shift: formatDailyLeaveShift(effectiveShift),
        reasons: reasonBadges,
        note: mergeDistinctLeaveNotes(items.map((i) => i.note)),
      };
    });

    if (tomorrowLeavesList.length === 0) {
      return {
        success: true,
        skipped: true,
        reason: `Ngày mai (${tomorrowInfo.tomorrowDisplay}) không có nhân sự nào nghỉ phép.`,
        date: tomorrowInfo.tomorrowIso,
        count: 0,
      };
    }

    const leaveCardsHtml = tomorrowLeavesList
      .map(
        (item) => `
        <div style="background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #0d9488;border-radius:8px;padding:12px 14px;margin-bottom:10px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:none;border-collapse:collapse;">
            <tr>
              <td style="font-size:15px;font-weight:600;color:#0f172a;vertical-align:middle;">
                ${escapeEmailHtml(item.name)}
              </td>
              <td style="text-align:right;vertical-align:middle;">
                <span style="display:inline-block;padding:3px 10px;font-size:12px;font-weight:600;border-radius:12px;background:${item.shift.bg};color:${item.shift.color};border:1px solid ${item.shift.border};white-space:nowrap;">
                  ${escapeEmailHtml(item.shift.text)}
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="padding-top:6px;font-size:13px;color:#475569;">
                ${item.reasons
                  .map(
                    (r) =>
                      `<span style="display:inline-block;padding:2px 8px;margin-right:4px;font-size:11px;font-weight:600;border-radius:4px;background:${r.bg};color:${r.color};">${escapeEmailHtml(r.text)}</span>`,
                  )
                  .join("")}
                ${
                  item.note
                    ? `<span style="margin-left:4px;color:#64748b;font-size:12px;font-style:italic;">💬 ${escapeEmailHtml(item.note)}</span>`
                    : ""
                }
              </td>
            </tr>
          </table>
        </div>
      `,
      )
      .join("");

    const htmlContent = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Thông báo nghỉ phép ngày mai (${escapeEmailHtml(tomorrowInfo.tomorrowDisplay)})</title>
  <style>
    body, table, td, p, a, li, blockquote {
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
    }
    table, td {
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
          <tr>
            <td style="background:linear-gradient(135deg, #0d9488 0%, #0f766e 100%);padding:22px 18px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.85);letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">
                HỆ THỐNG ĐIỀU PHỐI ĐIỀU DƯỠNG NUSRES
              </div>
              <h1 style="margin:0 0 10px 0;font-size:19px;font-weight:700;color:#ffffff;line-height:1.3;">
                Thông Báo Nghỉ Phép Ngày Mai
              </h1>
              <div style="display:inline-block;background:rgba(255,255,255,0.2);padding:4px 14px;border-radius:20px;font-size:13px;font-weight:500;color:#ffffff;">
                📅 ${escapeEmailHtml(tomorrowInfo.fullDateLabel)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 16px 10px 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;border-bottom:1px solid #f1f5f9;">
                <tr>
                  <td style="padding-bottom:10px;font-size:14px;font-weight:700;color:#0f766e;">
                    📋 Danh sách nghỉ phép (${tomorrowLeavesList.length} người)
                  </td>
                </tr>
              </table>
              ${leaveCardsHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:16px 18px 20px 18px;border-top:1px solid #f1f5f9;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#64748b;font-weight:500;">
                Nusres System &bull; Lịch trực &amp; Điều phối y tế
              </p>
              <p style="margin:0;font-size:11px;color:#94a3b8;font-style:italic;">
                Lưu ý: Đây là email tự động từ hệ thống, vui lòng không phản hồi.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const transporter = getSmtpTransporter();
    if (!transporter) {
      throw new Error("Chưa kết nối được SMTP. Vui lòng kiểm tra SMTP_USER_NV và SMTP_PASS_NV trên Vercel.");
    }

    const envBcc = process.env.DAILY_LEAVE_EMAIL_BCC
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const bccRecipients =
      options?.bcc && options.bcc.length > 0
        ? options.bcc
        : envBcc && envBcc.length > 0
          ? envBcc
          : DAILY_LEAVE_DEFAULT_BCC;

    const smtpUser = process.env.SMTP_USER_NV;
    const info = await transporter.sendMail({
      from: `"Nusres System" <${smtpUser}>`,
      bcc: bccRecipients,
      subject: `[Nusres] Danh sách nghỉ phép ngày mai - ${tomorrowInfo.tomorrowDayName} (${tomorrowInfo.tomorrowDisplay})`,
      html: htmlContent,
    });

    console.log(
      `✅ [EmailService] Đã gửi email nghỉ phép ngày ${tomorrowInfo.tomorrowDisplay} (${tomorrowLeavesList.length} lượt):`,
      info.messageId,
    );

    return {
      success: true,
      date: tomorrowInfo.tomorrowIso,
      count: tomorrowLeavesList.length,
      messageId: info.messageId,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi khi gửi email nghỉ phép hằng ngày.";
    console.error("❌ [EmailService] Lỗi khi gửi email nghỉ phép hằng ngày:", err);
    return { success: false, error: message };
  }
}

export interface SendMonthlyTimesheetEmailResult {
  success: boolean;
  monthKey?: string;
  recipients?: string[];
  messageId?: string;
  stats?: unknown;
  error?: string;
}

/**
 * [QWEN3] Xuất file Excel và gửi email Bảng chấm công tháng (08:00 ngày 1 hằng tháng).
 * Tái sử dụng toàn bộ module monthly-timesheet-excel và monthly-email-html trên Vercel Serverless.
 */
export async function sendMonthlyTimesheetEmail(options?: {
  monthKey?: string;
  recipients?: string[];
  referenceDate?: Date;
}): Promise<SendMonthlyTimesheetEmailResult> {
  try {
    const { getAppData, getEffectiveLeaveRequests } = await import("@/lib/repository");
    const { buildMonthlyTimesheet } = await import("@/lib/schedule");
    const { generateMonthlyTimesheetExcelBuffer } = await import("@/lib/monthly-timesheet-excel");
    const {
      buildMonthlyTimesheetEmailHtml,
      getMonthlyTimesheetRecipients,
      getPreviousMonthKey,
    } = await import("@/lib/monthly-email-html");

    const targetMonthKey =
      options?.monthKey && /^\d{4}-\d{2}$/.test(options.monthKey)
        ? options.monthKey
        : getPreviousMonthKey(options?.referenceDate);

    // Bắt buộc ignoreHorizon: true để bảo toàn toàn bộ dữ liệu tháng trước ([P0-LEAVE-01])
    const data = await getAppData({ ignoreHorizon: true });
    const effectiveLeaves = getEffectiveLeaveRequests(data);

    const timesheet = buildMonthlyTimesheet(
      data.weeklySchedule,
      effectiveLeaves,
      data.staff,
      data.positions,
      data.scheduleRules,
      data.positionRules || [],
      targetMonthKey,
      data.holidays || [],
    );

    const excelBuffer = await generateMonthlyTimesheetExcelBuffer({
      monthKey: targetMonthKey,
      timesheet,
      holidays: data.holidays || [],
    });

    const { subject, html, stats } = buildMonthlyTimesheetEmailHtml({
      monthKey: targetMonthKey,
      timesheet,
      holidays: data.holidays || [],
    });

    const recipients =
      options?.recipients && options.recipients.length > 0
        ? options.recipients
        : getMonthlyTimesheetRecipients();

    const transporter = getSmtpTransporter();
    if (!transporter) {
      throw new Error("Chưa kết nối được SMTP. Vui lòng kiểm tra SMTP_USER_NV và SMTP_PASS_NV trên Vercel.");
    }

    const smtpUser = process.env.SMTP_USER_NV;
    const excelFileName = `bao-cao-thang-${targetMonthKey}.xlsx`;

    const info = await transporter.sendMail({
      from: `"NurseFlow Hệ Thống" <${smtpUser}>`,
      to: recipients.join(", "),
      subject,
      html,
      attachments: [
        {
          filename: excelFileName,
          content: excelBuffer,
          contentType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      ],
    });

    console.log(
      `✅ [EmailService] Đã gửi email bảng chấm công tháng ${targetMonthKey} tới ${recipients.join(", ")}:`,
      info.messageId,
    );

    return {
      success: true,
      monthKey: targetMonthKey,
      recipients,
      messageId: info.messageId,
      stats,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi khi gửi email bảng chấm công tháng.";
    console.error("❌ [EmailService] Lỗi khi gửi email bảng chấm công tháng:", err);
    return { success: false, error: message };
  }
}

export interface SurveyReviewResultRow {
  staffName: string;
  status: string;
  generatedBy?: string;
}

export interface SendSurveyReviewReminderOptions {
  weekKey: string;
  totalProcessed: number;
  createdCount: number;
  results?: SurveyReviewResultRow[];
  recipient?: string;
}

function getIsoWeekNumberForSurvey(weekKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date();
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * [QWEN3] Gửi email nhắc duyệt bộ khảo sát năng lực cuối tuần (17:00 Thứ Sáu hằng tuần) tới BS. Tiến.
 */
export async function sendSurveyReviewReminderEmail(
  options: SendSurveyReviewReminderOptions,
): Promise<{ success: boolean; recipient?: string; messageId?: string; error?: string }> {
  try {
    const transporter = getSmtpTransporter();
    const smtpUser = process.env.SMTP_USER_NV;

    if (!transporter || !smtpUser) {
      throw new Error("Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV trên Vercel.");
    }

    const recipient = (
      options.recipient ||
      process.env.SURVEY_REVIEW_EMAIL ||
      ADMIN_APPROVER_EMAIL
    ).trim();

    const baseUrl = getBaseUrl();
    const reviewUrl = `${baseUrl}/phat-trien`;
    const isoWeek = getIsoWeekNumberForSurvey(options.weekKey);
    const isEvenWeek = isoWeek % 2 === 0;
    const strategicLabel = isEvenWeek
      ? "Tuần chẵn — Câu hỏi Định hướng phát triển nghề nghiệp (5 lộ trình)"
      : "Tuần lẻ — Câu hỏi Mức độ sẵn sàng mở rộng dịch vụ / Bệnh viện (thang 1–5)";

    const readyRows = (options.results || [])
      .slice(0, 30)
      .map((item) => {
        const badge =
          item.status === "created"
            ? '<span style="background:#ccfbf1;color:#0f766e;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;">Mới sinh</span>'
            : '<span style="background:#f1f5f9;color:#475569;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;">Đã sẵn sàng</span>';
        return `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">${escapeEmailHtml(item.staffName)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569;">${escapeEmailHtml(item.generatedBy || "chuẩn hóa")}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${badge}</td>
      </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:20px 24px;color:#ffffff;">
      <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Nhắc duyệt bộ khảo sát cuối tuần</p>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;">Bộ khảo sát cá nhân hóa tuần ${escapeEmailHtml(options.weekKey)} đã sẵn sàng rà soát</h1>
    </div>

    <div style="padding:20px 24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
        Kính chào BS. Tiến,<br/>
        Hệ thống đã tự động sinh sẵn <strong>${options.totalProcessed} bộ khảo sát cá nhân hóa</strong> (mỗi bộ <strong>25 câu</strong> = 24 câu năng lực Benner + 1 câu chiến lược xen kẽ) để anh rà soát, gắn cờ hoặc sinh lại câu chưa ưng ý trước khi cổng khảo sát tự động mở vào <strong>07:00 sáng Thứ 7</strong>.
      </p>

      <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
        <p style="margin:0 0 6px;font-size:13px;color:#0f766e;font-weight:700;">Tóm tắt kỳ tuần ${escapeEmailHtml(options.weekKey)} (Tuần ISO ${isoWeek})</p>
        <p style="margin:0 0 4px;font-size:13px;color:#1e293b;">• Tổng bộ đề đã sẵn sàng: <strong>${options.totalProcessed}</strong> điều dưỡng (tạo mới đợt này: <strong>${options.createdCount}</strong>)</p>
        <p style="margin:0;font-size:13px;color:#1e293b;">• Câu chiến lược lồng ghép tuần này: <strong>${escapeEmailHtml(strategicLabel)}</strong></p>
      </div>

      <div style="text-align:center;margin:20px 0;">
        <a href="${escapeEmailHtml(reviewUrl)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:12px;">
          Mở màn hình Xem trước &amp; Duyệt bộ câu hỏi →
        </a>
        <p style="margin:8px 0 0;font-size:12px;color:#64748b;">
          Chọn tab <strong>"Xem trước &amp; Gắn cờ câu hỏi"</strong> trên trang Quản trị Phát triển Đội ngũ.
        </p>
      </div>

      ${
        readyRows
          ? `<table style="width:100%;border-collapse:collapse;margin-top:16px;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Điều dưỡng</th>
            <th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Nguồn sinh</th>
            <th style="padding:8px 10px;text-align:right;font-size:11px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #cbd5e1;">Trạng thái</th>
          </tr>
        </thead>
        <tbody>${readyRows}</tbody>
      </table>`
          : ""
      }

      <p style="margin:18px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
        Email nhắc tự động lúc 17:00 Thứ 6 hằng tuần từ hệ thống NurseFlow.<br/>
        Cổng khảo sát điều dưỡng sẽ mở từ <strong>07:00 Thứ 7 đến 23:59 Chủ nhật</strong> (giờ Việt Nam).
      </p>
    </div>
  </div>
</body>
</html>`;

    const subject = `[NurseFlow] Nhắc duyệt bộ khảo sát cuối tuần ${options.weekKey} (${options.totalProcessed} bộ đề đã sẵn sàng)`;

    const info = await transporter.sendMail({
      from: `"NurseFlow Điều Phối" <${smtpUser}>`,
      to: recipient,
      subject,
      html,
    });

    console.log(
      `✅ [EmailService] Đã gửi email nhắc duyệt khảo sát tuần ${options.weekKey} tới ${recipient}:`,
      info.messageId,
    );

    return {
      success: true,
      recipient,
      messageId: info.messageId,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Lỗi khi gửi email nhắc duyệt khảo sát cuối tuần.";
    console.error("❌ [EmailService] Lỗi khi gửi email nhắc duyệt khảo sát:", err);
    return { success: false, error: message };
  }
}

export type WeekendSurveyConsentGroup = "accepted" | "pending" | "declined";

export interface WeekendSurveyRecipient {
  email: string;
  name?: string;
  consentGroup: WeekendSurveyConsentGroup;
  surveyUrl: string;
  hasParticipatedBefore?: boolean;
  priorWeeksCount?: number;
  priorStatus?: "completed" | "in_progress" | "none";
  participatedLastWeek?: boolean;
}

export interface SendWeekendSurveyInviteOptions {
  weekKey: string;
  programWeekNumber?: number;
  recipients?: string[];
  personalizedRecipients?: WeekendSurveyRecipient[];
  isTest?: boolean;
  /** Khoảng cách giữa 2 email liên tiếp (ms). Mặc định 10000ms (10 giây) để tránh bị bộ lọc spam Google Workspace. */
  delayMs?: number;
}

/**
 * [QWEN3] Dựng nội dung email mời khảo sát cá nhân hóa tự động theo từng tuần,
 * trạng thái sẵn sàng tham gia (accepted / pending / declined) và số tuần đã tham gia.
 */
export function buildWeekendSurveyEmailContent(params: {
  weekKey: string;
  programWeekNumber?: number;
  recipientName?: string;
  consentGroup: WeekendSurveyConsentGroup;
  surveyUrl: string;
  hasParticipatedBefore?: boolean;
  priorWeeksCount?: number;
  priorStatus?: "completed" | "in_progress" | "none";
  participatedLastWeek?: boolean;
  isTest?: boolean;
}): { subject: string; html: string; text: string } {
  const {
    weekKey,
    programWeekNumber = 1,
    recipientName,
    consentGroup,
    surveyUrl,
    hasParticipatedBefore = false,
    priorWeeksCount = hasParticipatedBefore ? 1 : 0,
    priorStatus = hasParticipatedBefore ? "completed" : "none",
    participatedLastWeek = false,
    isTest,
  } = params;

  const greetingName = recipientName?.trim()
    ? `Chào ${escapeEmailHtml(recipientName.trim())},`
    : "Chào bạn,";
  const safeUrl = escapeEmailHtml(surveyUrl);

  const copy = buildDynamicWeeklyInviteCopy({
    weekKey,
    programWeekNumber,
    consentGroup,
    hasParticipatedBefore,
    priorWeeksCount,
    priorStatus,
    participatedLastWeek,
    isTest,
  });

  const palette =
    copy.themeColor === "teal"
      ? {
          headerBg: "linear-gradient(135deg,#0d9488,#0f766e)",
          boxBg: "#f0fdfa",
          boxBorder: "#99f6e4",
          boxTitle: "#0f766e",
          boxText: "#1e293b",
          btnBg: "#0d9488",
          btnShadow: "rgba(13,148,136,0.25)",
        }
      : copy.themeColor === "sky"
        ? {
            headerBg: "linear-gradient(135deg,#0284c7,#0d9488)",
            boxBg: "#f0f9ff",
            boxBorder: "#bae6fd",
            boxTitle: "#0369a1",
            boxText: "#1e293b",
            btnBg: "#0d9488",
            btnShadow: "rgba(13,148,136,0.25)",
          }
        : {
            headerBg: "linear-gradient(135deg,#475569,#0f766e)",
            boxBg: "#fffbeb",
            boxBorder: "#fde68a",
            boxTitle: "#92400e",
            boxText: "#78350f",
            btnBg: "#0f766e",
            btnShadow: "rgba(15,118,110,0.22)",
          };

  const highlightsHtml = copy.highlights
    .map(
      (item, idx) =>
        `<p style="margin:${idx === copy.highlights.length - 1 ? "0" : "0 0 4px"};">• ${item}</p>`,
    )
    .join("\n        ");

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,0.05);">
    <div style="background:${palette.headerBg};padding:22px 24px;color:#ffffff;text-align:center;">
      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">
        ${escapeEmailHtml(copy.eyebrow)}
      </p>
      <h1 style="margin:8px 0 6px;font-size:20px;line-height:1.35;font-weight:700;">
        ${escapeEmailHtml(copy.headerTitle)}
      </h1>
      <span style="display:inline-block;background:rgba(255,255,255,0.2);padding:4px 14px;border-radius:999px;font-size:12px;font-weight:600;">
        ${escapeEmailHtml(copy.badgeText)}
      </span>
    </div>
    <div style="padding:22px 24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#334155;">
        ${greetingName}<br/>
        ${copy.introHtml}
      </p>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:#334155;">
        ${copy.bodyHtml}
      </p>
      <div style="background:${palette.boxBg};border:1px solid ${palette.boxBorder};border-radius:12px;padding:14px 16px;margin-bottom:18px;font-size:13px;line-height:1.65;color:${palette.boxText};">
        <p style="margin:0 0 6px;font-weight:700;color:${palette.boxTitle};">${escapeEmailHtml(copy.highlightTitle)}</p>
        ${highlightsHtml}
      </div>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:${palette.btnBg};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:12px;box-shadow:0 4px 12px ${palette.btnShadow};">
          ${escapeEmailHtml(copy.ctaText)}
        </a>
        <p style="margin:10px 0 0;font-size:12px;color:#64748b;">
          ${escapeEmailHtml(copy.footerHint)}
        </p>
      </div>
      <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;line-height:1.5;text-align:center;">
        Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng &bull; NurseFlow System
      </p>
    </div>
  </div>
</body>
</html>`;

  // Cá nhân hóa nhẹ tiêu đề theo tên người nhận để tránh 25 thư có Subject trùng 100% (dễ kích hoạt lọc spam nội bộ)
  const cleanRecipientName = recipientName?.trim();
  const personalizedSubject = cleanRecipientName
    ? copy.subject.includes(`(${weekKey})`)
      ? copy.subject.replace(`(${weekKey})`, `– ${cleanRecipientName} (${weekKey})`)
      : `${copy.subject} – ${cleanRecipientName}`
    : copy.subject;

  const plainGreeting = cleanRecipientName ? `Chào ${cleanRecipientName},` : "Chào bạn,";
  const text = [
    `${copy.eyebrow} — ${copy.headerTitle} (${copy.badgeText})`,
    "",
    plainGreeting,
    stripHtmlToPlainText(copy.introHtml),
    "",
    stripHtmlToPlainText(copy.bodyHtml),
    "",
    `${copy.highlightTitle}:`,
    ...copy.highlights.map((item) => `- ${stripHtmlToPlainText(item)}`),
    "",
    `${copy.ctaText}: ${surveyUrl}`,
    copy.footerHint,
    "",
    "Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng • NurseFlow System",
  ].join("\n");

  return { subject: personalizedSubject, html, text };
}

/**
 * [QWEN3] Gửi email mời điều dưỡng thực hiện Khảo sát Phát triển Năng lực cuối tuần.
 * - Nếu truyền personalizedRecipients: gửi riêng từng người theo đúng 3 mẫu đồng thuận + link mã hóa không cần đăng nhập.
 * - Nếu chỉ truyền recipients (tương thích ngược): gửi theo batch BCC mẫu chung.
 */
export async function sendWeekendSurveyInviteEmail(
  options: SendWeekendSurveyInviteOptions,
): Promise<{
  success: boolean;
  sentCount: number;
  failedCount: number;
  errors: string[];
  sentEmails: string[];
}> {
  const personalized = options.personalizedRecipients ?? [];
  const legacyRecipients = options.recipients ?? [];
  const usePool = personalized.length > 1;
  const transporter = getSmtpTransporter({ pool: usePool });
  const smtpUser = process.env.SMTP_USER_NV;
  const delayMs =
    typeof options.delayMs === "number" && Number.isFinite(options.delayMs) && options.delayMs >= 0
      ? options.delayMs
      : 10_000;

  if (!transporter || !smtpUser) {
    const msg = "Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV trên Vercel.";
    return {
      success: false,
      sentCount: 0,
      failedCount: personalized.length || legacyRecipients.length,
      errors: [msg],
      sentEmails: [],
    };
  }

  // Luồng mới: Gửi cá nhân hóa 3 mẫu email kèm đường dẫn mã hóa (?t=<token>) không cần đăng nhập
  if (personalized.length > 0) {
    const seen = new Set<string>();
    const validList = personalized.filter((item) => {
      const email = item.email.trim().toLowerCase();
      if (!email || email.length <= 5 || !email.includes("@") || seen.has(email)) return false;
      seen.add(email);
      return true;
    });

    if (validList.length === 0) {
      if (usePool) transporter.close();
      return {
        success: false,
        sentCount: 0,
        failedCount: 0,
        errors: ["Không có địa chỉ email người nhận hợp lệ."],
        sentEmails: [],
      };
    }

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];
    const sentEmails: string[] = [];

    try {
      // Gửi tuần tự 1 kết nối SMTP (pool: true) và giãn nhịp delayMs (mặc định 10s) để không bị lọc spam
      for (let i = 0; i < validList.length; i += 1) {
        const recipient = validList[i];
        const targetEmail = recipient.email.trim().toLowerCase();
        try {
          const { subject, html, text } = buildWeekendSurveyEmailContent({
            weekKey: options.weekKey,
            programWeekNumber: options.programWeekNumber,
            recipientName: recipient.name,
            consentGroup: recipient.consentGroup,
            surveyUrl: recipient.surveyUrl,
            hasParticipatedBefore: recipient.hasParticipatedBefore,
            priorWeeksCount: recipient.priorWeeksCount,
            priorStatus: recipient.priorStatus,
            participatedLastWeek: recipient.participatedLastWeek,
            isTest: options.isTest,
          });
          const info = await transporter.sendMail({
            from: `"Phòng KHNV - NurseFlow" <${smtpUser}>`,
            replyTo: smtpUser,
            to: targetEmail,
            subject,
            text,
            html,
          });
          if (Array.isArray(info.rejected) && info.rejected.length > 0) {
            throw new Error(`SMTP từ chối người nhận: ${info.rejected.join(", ")}`);
          }
          sentCount += 1;
          sentEmails.push(targetEmail);
          console.log(
            `✅ [EmailService] (${i + 1}/${validList.length}) Đã gửi tới ${targetEmail} | messageId=${info.messageId} | response=${info.response}`,
          );
        } catch (err) {
          failedCount += 1;
          const errMsg = err instanceof Error ? err.message : "Lỗi gửi email không xác định";
          errors.push(`${targetEmail}: ${errMsg}`);
          console.error(
            `❌ [EmailService] (${i + 1}/${validList.length}) Lỗi gửi tới ${targetEmail}: ${errMsg}`,
          );
        }

        if (i < validList.length - 1 && delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    } finally {
      if (usePool) {
        transporter.close();
      }
    }

    console.log(
      `✅ [EmailService] Hoàn tất gửi lời mời cá nhân hóa tuần ${options.weekKey}: ${sentCount} thành công, ${failedCount} thất bại (delay=${delayMs}ms).`,
    );

    return {
      success: sentCount > 0,
      sentCount,
      failedCount,
      errors,
      sentEmails,
    };
  }

  const validRecipients = Array.from(
    new Set(
      legacyRecipients
        .map((email) => email.trim().toLowerCase())
        .filter((email) => email.length > 5 && email.includes("@")),
    ),
  );

  if (validRecipients.length === 0) {
    return {
      success: false,
      sentCount: 0,
      failedCount: 0,
      errors: ["Không có địa chỉ email người nhận hợp lệ."],
      sentEmails: [],
    };
  }

  const baseUrl = getBaseUrl();
  const surveyUrl = `${baseUrl}/phat-trien`;
  const prefix = options.isTest ? "[THỬ NGHIỆM] " : "";
  const subject = `${prefix}[NurseFlow] Mời tham gia Khảo sát Phát triển Năng lực cuối tuần (${options.weekKey})`;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
</head>
<body style="margin:0;padding:16px;background:#f8fafc;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,0.05);">
    <div style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:22px 24px;color:#ffffff;text-align:center;">
      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">
        NurseFlow &bull; Phát Triển Năng Lực Điều Dưỡng
      </p>
      <h1 style="margin:8px 0 6px;font-size:20px;line-height:1.35;font-weight:700;">
        Cổng Khảo Sát Cuối Tuần Đã Mở
      </h1>
      <span style="display:inline-block;background:rgba(255,255,255,0.2);padding:4px 14px;border-radius:999px;font-size:12px;font-weight:600;">
        Tuần ${escapeEmailHtml(options.weekKey)} &bull; 07:00 Thứ 7 – 23:59 Chủ nhật
      </span>
    </div>

    <div style="padding:22px 24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#334155;">
        Chào Anh/Chị Điều dưỡng,<br/>
        Bộ câu hỏi <strong>tình huống thực hành cá nhân hóa tuần ${escapeEmailHtml(options.weekKey)}</strong> dành riêng cho vị trí công tác của Anh/Chị đã sẵn sàng trên hệ thống NurseFlow.
      </p>

      <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:14px 16px;margin-bottom:18px;font-size:13px;line-height:1.6;color:#1e293b;">
        <p style="margin:0 0 6px;font-weight:700;color:#0f766e;">Thông tin nhanh:</p>
        <p style="margin:0 0 4px;">• <strong>Thời lượng:</strong> Khoảng 3–5 phút (thao tác chạm trực tiếp trên điện thoại).</p>
        <p style="margin:0 0 4px;">• <strong>Tính chất:</strong> Hoàn toàn <strong>không chấm điểm đúng/sai</strong>, chỉ phục vụ đồng hành đào tạo và hỗ trợ phát triển chuyên môn.</p>
        <p style="margin:0;">• <strong>Thời gian mở cổng:</strong> Từ <strong>07:00 sáng Thứ 7</strong> và tự động đóng lúc <strong>00:00 Thứ Hai</strong> (23:59 Chủ nhật).</p>
      </div>

      <div style="text-align:center;margin:22px 0;">
        <a href="${escapeEmailHtml(surveyUrl)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:12px;box-shadow:0 4px 12px rgba(13,148,136,0.25);">
          Mở Cổng Khảo Sát Cuối Tuần →
        </a>
        <p style="margin:10px 0 0;font-size:12px;color:#64748b;">
          Đăng nhập bằng tài khoản Google công vụ/cá nhân đã đăng ký trên NurseFlow.
        </p>
      </div>

      <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;line-height:1.5;text-align:center;">
        Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng &bull; NurseFlow System<br/>
        <em>Email mời tự động lúc 07:00 sáng Thứ 7 hằng tuần.</em>
      </p>
    </div>
  </div>
</body>
</html>`;

  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];
  const sentEmails: string[] = [];

  const BATCH_SIZE = 20;
  for (let i = 0; i < validRecipients.length; i += BATCH_SIZE) {
    const batch = validRecipients.slice(i, i + BATCH_SIZE);
    try {
      await transporter.sendMail({
        from: `"NurseFlow Phát Triển Năng Lực" <${smtpUser}>`,
        to: smtpUser,
        bcc: batch,
        subject,
        html,
      });
      sentCount += batch.length;
      sentEmails.push(...batch);
    } catch (err: unknown) {
      failedCount += batch.length;
      const errMsg = err instanceof Error ? err.message : "Lỗi gửi email không xác định";
      errors.push(`Batch ${Math.floor(i / BATCH_SIZE) + 1}: ${errMsg}`);
    }
    if (i + BATCH_SIZE < validRecipients.length && delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  console.log(
    `✅ [EmailService] Hoàn tất gửi lời mời khảo sát cuối tuần ${options.weekKey}: ${sentCount} thành công, ${failedCount} thất bại.`,
  );

  return {
    success: sentCount > 0,
    sentCount,
    failedCount,
    errors,
    sentEmails,
  };
}

/**
 * [QWEN3] Gửi mã OTP 6 số xác thực đăng nhập trang cá nhân Dự án Phát triển Năng lực.
 */
export async function sendCompetencyOtpEmail(params: {
  to: string;
  staffName: string;
  otpCode: string;
  expiresMinutes?: number;
}): Promise<{ ok: boolean; error?: string }> {
  const transporter = getSmtpTransporter();
  const smtpUser = process.env.SMTP_USER_NV;
  if (!transporter || !smtpUser) {
    return {
      ok: false,
      error: "Hệ thống gửi email SMTP chưa được cấu hình trên máy chủ.",
    };
  }

  const expiresMinutes = params.expiresMinutes ?? 10;
  const nowParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const pMap: Record<string, string> = {};
  for (const part of nowParts) pMap[part.type] = part.value;
  const vnHour = pMap.hour === "24" ? "00" : pMap.hour || "00";
  const sentAtVn = `${pMap.day}/${pMap.month}/${pMap.year}, ${vnHour}:${pMap.minute}:${pMap.second}`;

  const safeName = escapeEmailHtml(params.staffName || "Anh/Chị");
  const safeOtp = escapeEmailHtml(params.otpCode);
  const portalUrl = `${getBaseUrl()}/phat-trien`;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px;background:#f0fdfa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #ccfbf1;overflow:hidden;">
    <tr>
      <td style="background:#0d9488;padding:20px 24px;color:#ffffff;">
        <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Dự án Phát triển Năng lực</div>
        <h1 style="margin:6px 0 0;font-size:18px;line-height:1.35;">Mã xác thực đăng nhập trang cá nhân</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Chào <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
          Đây là mã OTP 6 số để mở trang cá nhân Dự án Phát triển (xem Lộ trình triển khai cá nhân, Đánh giá cá nhân và Biểu đồ Radar của riêng bạn):
        </p>
        <div style="margin:0 0 18px;padding:16px;background:#f0fdfa;border:1.5px dashed #14b8a6;border-radius:14px;text-align:center;">
          <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0f766e;font-family:'Courier New',monospace;">${safeOtp}</div>
          <div style="margin-top:6px;font-size:12px;color:#475569;">Hiệu lực trong ${expiresMinutes} phút • Tạo lúc ${escapeEmailHtml(sentAtVn)} (GMT+7)</div>
        </div>
        <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#475569;">
          Sau khi nhập đúng mã, phiên đăng nhập của bạn sẽ được duy trì trong <strong>7 ngày</strong> trên thiết bị này. Vui lòng không chia sẻ mã OTP này cho người khác.
        </p>
        <p style="margin:0;font-size:12px;color:#64748b;">
          Truy cập lại bất kỳ lúc nào tại: <a href="${escapeEmailHtml(portalUrl)}" style="color:#0d9488;text-decoration:underline;">${escapeEmailHtml(portalUrl)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"NurseFlow Phát Triển Năng Lực" <${smtpUser}>`,
      to: params.to,
      subject: `[NurseFlow] Mã OTP đăng nhập trang cá nhân: ${params.otpCode}`,
      html,
    });
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email SMTP không xác định";
    console.error("❌ [EmailService] Lỗi gửi email OTP:", message);
    return { ok: false, error: "Không thể gửi email OTP qua SMTP lúc này." };
  }
}

/**
 * [QWEN3] 1. Gửi email xác nhận TỰ ĐỘNG HỦY PHÉP cho những ngày nghỉ ở các tuần sau.
 * CHỈ gửi cho cá nhân người hủy phép — TUYỆT ĐỐI KHÔNG gửi/BCC cho Tiến và Nghĩa.
 */
export async function sendFutureLeaveSelfCancelledEmail(params: {
  staff: StaffMember;
  date: string;
  cancelledShift: LeaveShift;
  remainingShift?: LeaveShift | null;
  reason: LeaveReason;
  cancelReason?: string;
}): Promise<{ success: boolean; error?: string }> {
  const transporter = getSmtpTransporter();
  if (!transporter) {
    return { success: false, error: "Thiếu cấu hình SMTP trên hệ thống." };
  }
  if (!params.staff.email) {
    return { success: false, error: "Nhân sự chưa có địa chỉ email." };
  }

  let dateLabel = params.date;
  try {
    dateLabel = format(parseISO(params.date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const cancelledShiftLabel = LEAVE_SHIFT_LABELS[params.cancelledShift] || params.cancelledShift;
  const reasonLabel = LEAVE_REASON_LABELS[params.reason] || params.reason;
  const remainingNote = params.remainingShift
    ? `<p style="margin:10px 0 0;font-size:13px;color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:10px 12px;">Bạn vẫn giữ lịch nghỉ cho <strong>${escapeEmailHtml(LEAVE_SHIFT_LABELS[params.remainingShift] || params.remainingShift)}</strong> cùng ngày.</p>`
    : "";
  const cancelReasonHtml = params.cancelReason
    ? `<p style="margin:8px 0 0;font-size:13px;color:#475569;"><strong>Lý do hủy:</strong> ${escapeEmailHtml(params.cancelReason)}</p>`
    : "";

  const portalUrl = `${getBaseUrl()}/dang-ky-phep?tab=my-schedule`;
  const smtpUser = process.env.SMTP_USER;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="background:linear-gradient(135deg,#0d9488 0%,#14b8a6 100%);padding:22px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Xác nhận tự động</div>
        <h1 style="margin:6px 0 0;font-size:19px;line-height:1.35;">Đã hủy phép thành công (Tuần sau)</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Chào <strong>${escapeEmailHtml(params.staff.name)}</strong>,</p>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
          Do ngày nghỉ thuộc <strong>tuần sau</strong>, hệ thống đã <strong>tự động hủy phép</strong> ngay lập tức cho bạn mà không cần chờ phê duyệt:
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
          <p style="margin:0;font-size:14px;color:#0f172a;"><strong>Ngày:</strong> ${escapeEmailHtml(dateLabel)}</p>
          <p style="margin:6px 0 0;font-size:14px;color:#0f172a;"><strong>Ca đã hủy (quay lại làm việc):</strong> ${escapeEmailHtml(cancelledShiftLabel)} (${escapeEmailHtml(reasonLabel)})</p>
          ${cancelReasonHtml}
          ${remainingNote}
        </div>
        <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#475569;">
          Nếu bạn đã tạo phiếu nghỉ trên <a href="${EOFFICE_PNT_CREATE_JOB_URL}" style="color:#0d9488;font-weight:600;">E-Office PNT</a>, vui lòng cập nhật lại trên E-Office cho đồng bộ.
        </p>
        <a href="${escapeEmailHtml(portalUrl)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:10px;font-size:13px;font-weight:700;">Xem lịch cá nhân của tôi</a>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0 10px;" />
        <p style="margin:0;font-size:11px;color:#94a3b8;">
          Email này chỉ gửi riêng tới cá nhân bạn (không gửi thông báo tới Tiến và Nghĩa theo quy chế tự hủy phép tuần sau).
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"NurseFlow Điều Phối" <${smtpUser}>`,
      to: params.staff.email,
      subject: `[NurseFlow] Xác nhận tự động hủy phép ngày ${params.date} (${cancelledShiftLabel})`,
      html,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email SMTP";
    console.error("❌ [EmailService] Lỗi gửi email tự hủy phép tuần sau:", message);
    return { success: false, error: message };
  }
}

/**
 * [QWEN3] 2. Gửi email yêu cầu ĐD Nghĩa duyệt HỦY PHÉP TRONG TUẦN kèm bảng gợi ý vị trí bố trí & nút duyệt 1 chạm.
 * Chỉ gửi cho ĐD Nghĩa (nghiadn.pk@pnt.edu.vn) — KHÔNG gửi cho Tiến ở bước yêu cầu này.
 */
export async function sendIntraWeekLeaveCancelRequestToNghiaEmail(params: {
  staff: StaffMember;
  date: string;
  cancelledShift: LeaveShift;
  originalReason: LeaveReason;
  cancelReason?: string;
  cancelToken: string;
  returnPlan: ReturnToWorkPlan;
}): Promise<{ success: boolean; error?: string }> {
  const transporter = getSmtpTransporter();
  if (!transporter) {
    return { success: false, error: "Thiếu cấu hình SMTP trên hệ thống." };
  }

  let dateLabel = params.date;
  try {
    dateLabel = format(parseISO(params.date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const cancelledShiftLabel = LEAVE_SHIFT_LABELS[params.cancelledShift] || params.cancelledShift;
  const reasonLabel = LEAVE_REASON_LABELS[params.originalReason] || params.originalReason;
  const baseUrl = getBaseUrl();

  const topAssignments = params.returnPlan.shifts
    .filter((s) => s.topSuggestion)
    .map((s) => ({
      shift: s.shift,
      positionId: s.topSuggestion!.positionId,
      replaceStaffId: s.topSuggestion!.relievableStaff?.staffId,
    }));

  const applySuggestionToken = createLeaveCancelApproveToken({
    cancelToken: params.cancelToken,
    mode: "apply_suggestion",
    assignments: topAssignments,
    createdAt: Date.now(),
  });
  const cancelOnlyToken = createLeaveCancelApproveToken({
    cancelToken: params.cancelToken,
    mode: "cancel_only",
    createdAt: Date.now(),
  });

  const applySuggestionUrl = `${baseUrl}/api/leave/cancel-approve?token=${encodeURIComponent(applySuggestionToken)}`;
  const cancelOnlyUrl = `${baseUrl}/api/leave/cancel-approve?token=${encodeURIComponent(cancelOnlyToken)}`;
  const webApprovalUrl = `${baseUrl}/dang-ky-phep?tab=approvals`;

  const suggestionsHtml = params.returnPlan.shifts
    .map((shiftPlan) => {
      const rows = shiftPlan.suggestions.slice(0, 3)
        .map((sug, idx) => {
          const badge = idx === 0
            ? `<span style="display:inline-block;background:#0d9488;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;">Gợi ý #1</span>`
            : `<span style="display:inline-block;background:#e2e8f0;color:#475569;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;">Phương án #${idx + 1}</span>`;
          const currentInfo = sug.currentStaffNames.length > 0
            ? `Đang trực: ${escapeEmailHtml(sug.currentStaffNames.join(", "))} (${sug.currentAssignedCount}/${sug.quota})`
            : `Đang trống (0/${sug.quota})`;
          return `
            <div style="border:1px solid ${idx === 0 ? "#5eead4" : "#e2e8f0"};background:${idx === 0 ? "#f0fdfa" : "#ffffff"};border-radius:10px;padding:10px 12px;margin-top:8px;">
              <div style="font-size:13px;font-weight:700;color:#0f172a;">${badge} ${escapeEmailHtml(sug.positionName)}</div>
              <div style="font-size:12px;color:#475569;margin-top:4px;">${currentInfo}</div>
              <div style="font-size:12px;color:#0f766e;margin-top:3px;">• ${escapeEmailHtml(sug.reasons.join(" · "))}</div>
            </div>
          `;
        })
        .join("");

      return `
        <div style="margin-top:12px;">
          <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:4px;">Ca ${escapeEmailHtml(shiftPlan.shiftLabel)} (${escapeEmailHtml(shiftPlan.dateLabel)}):</div>
          ${rows || `<p style="margin:4px 0;font-size:12px;color:#64748b;">Chưa có vị trí gợi ý cụ thể — ĐD Nghĩa có thể tự xếp phòng sau khi duyệt.</p>`}
        </div>
      `;
    })
    .join("");

  const smtpUser = process.env.SMTP_USER;
  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="background:linear-gradient(135deg,#d97706 0%,#f59e0b 100%);padding:22px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.95;">NurseFlow • Yêu cầu duyệt hủy phép trong tuần</div>
        <h1 style="margin:6px 0 0;font-size:19px;line-height:1.35;">ĐD ${escapeEmailHtml(params.staff.name)} xin hủy phép quay lại làm việc</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Chào <strong>ĐD Nghĩa</strong>,</p>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
          Nhân sự <strong>${escapeEmailHtml(params.staff.name)} (${escapeEmailHtml(params.staff.code)})</strong> gửi yêu cầu <strong>hủy phép trong tuần hiện tại</strong> để quay lại làm việc:
        </p>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
          <p style="margin:0;font-size:14px;"><strong>Ngày:</strong> ${escapeEmailHtml(dateLabel)}</p>
          <p style="margin:6px 0 0;font-size:14px;"><strong>Ca xin hủy:</strong> ${escapeEmailHtml(cancelledShiftLabel)} (${escapeEmailHtml(reasonLabel)})</p>
          ${params.cancelReason ? `<p style="margin:6px 0 0;font-size:13px;color:#78350f;"><strong>Lý do:</strong> ${escapeEmailHtml(params.cancelReason)}</p>` : ""}
        </div>

        <div style="margin-bottom:18px;">
          <div style="font-size:14px;font-weight:800;color:#0f172a;">Gợi ý vị trí bố trí khi quay lại làm việc:</div>
          ${suggestionsHtml}
        </div>

        <div style="margin-bottom:14px;">
          ${topAssignments.length > 0 ? `<a href="${escapeEmailHtml(applySuggestionUrl)}" style="display:block;text-align:center;background:#0d9488;color:#ffffff;text-decoration:none;padding:13px 18px;border-radius:12px;font-size:14px;font-weight:700;margin-bottom:10px;">✓ Duyệt hủy phép &amp; Bố trí theo Gợi ý #1</a>` : ""}
          <a href="${escapeEmailHtml(cancelOnlyUrl)}" style="display:block;text-align:center;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:12px;font-size:13px;font-weight:700;margin-bottom:10px;">Duyệt hủy phép (Tự xếp phòng sau)</a>
          <a href="${escapeEmailHtml(webApprovalUrl)}" style="display:block;text-align:center;background:#f8fafc;color:#0f766e;border:1px solid #cbd5e1;text-decoration:none;padding:11px 18px;border-radius:12px;font-size:13px;font-weight:700;">Mở Web để chọn vị trí khác hoặc Từ chối</a>
        </div>

        <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0 10px;" />
        <p style="margin:0;font-size:11px;color:#94a3b8;line-height:1.5;">
          Sau khi ĐD Nghĩa bấm duyệt, hệ thống mới chính thức xóa ca nghỉ, cập nhật lịch (nếu chọn) và tự động gửi email thông báo tới ĐD ${escapeEmailHtml(params.staff.name)} cùng Quản lý Tiến (${ADMIN_APPROVER_EMAIL}).
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"NurseFlow Điều Phối" <${smtpUser}>`,
      to: NOTIFY_BCC_EMAIL,
      subject: `[DUYỆT HỦY PHÉP TRONG TUẦN] ĐD ${params.staff.name} - ${params.date} (${cancelledShiftLabel})`,
      html,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email SMTP";
    console.error("❌ [EmailService] Lỗi gửi email yêu cầu duyệt hủy phép cho Nghĩa:", message);
    return { success: false, error: message };
  }
}

/**
 * [QWEN3] 3. Gửi email thông báo ĐÃ DUYỆT HỦY PHÉP TRONG TUẦN cho cá nhân và đồng gửi cho Tiến (tienmed@gmail.com).
 */
export async function sendIntraWeekLeaveCancelApprovedEmail(params: {
  staff: StaffMember;
  date: string;
  cancelledShift: LeaveShift;
  remainingShift?: LeaveShift | null;
  reason: LeaveReason;
  assignedPositionsSummary?: string[];
  approvedByName?: string;
}): Promise<{ success: boolean; error?: string }> {
  const transporter = getSmtpTransporter();
  if (!transporter) {
    return { success: false, error: "Thiếu cấu hình SMTP trên hệ thống." };
  }

  let dateLabel = params.date;
  try {
    dateLabel = format(parseISO(params.date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const cancelledShiftLabel = LEAVE_SHIFT_LABELS[params.cancelledShift] || params.cancelledShift;
  const reasonLabel = LEAVE_REASON_LABELS[params.reason] || params.reason;
  const approverLabel = params.approvedByName || "ĐD Nghĩa";
  const portalUrl = `${getBaseUrl()}/dang-ky-phep?tab=my-schedule`;
  const smtpUser = process.env.SMTP_USER;

  const positionBlock =
    params.assignedPositionsSummary && params.assignedPositionsSummary.length > 0
      ? `<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:12px 14px;margin-top:10px;">
           <div style="font-size:13px;font-weight:700;color:#0f766e;margin-bottom:4px;">Vị trí bố trí khi quay lại làm việc:</div>
           <ul style="margin:0;padding-left:18px;font-size:13px;color:#134e4a;">
             ${params.assignedPositionsSummary.map((line) => `<li>${escapeEmailHtml(line)}</li>`).join("")}
           </ul>
         </div>`
      : `<p style="margin:10px 0 0;font-size:13px;color:#475569;">ĐD Nghĩa đã duyệt hủy phép và sẽ điều phối vị trí cụ thể trên bảng phân phòng.</p>`;

  const remainingNote = params.remainingShift
    ? `<p style="margin:8px 0 0;font-size:13px;color:#0f766e;">Lịch nghỉ còn giữ lại: <strong>${escapeEmailHtml(LEAVE_SHIFT_LABELS[params.remainingShift] || params.remainingShift)}</strong>.</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="background:linear-gradient(135deg,#059669 0%,#10b981 100%);padding:22px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Đã phê duyệt hủy phép</div>
        <h1 style="margin:6px 0 0;font-size:19px;line-height:1.35;">Yêu cầu hủy phép trong tuần đã được duyệt</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Chào <strong>${escapeEmailHtml(params.staff.name)}</strong>,</p>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
          Yêu cầu hủy phép trong tuần hiện tại của bạn đã được <strong>${escapeEmailHtml(approverLabel)}</strong> phê duyệt chính thức:
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
          <p style="margin:0;font-size:14px;"><strong>Ngày:</strong> ${escapeEmailHtml(dateLabel)}</p>
          <p style="margin:6px 0 0;font-size:14px;"><strong>Ca đã hủy (quay lại làm việc):</strong> ${escapeEmailHtml(cancelledShiftLabel)} (${escapeEmailHtml(reasonLabel)})</p>
          ${remainingNote}
          ${positionBlock}
        </div>
        <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#475569;">
          Vui lòng cập nhật lại phiếu trên <a href="${EOFFICE_PNT_CREATE_JOB_URL}" style="color:#0d9488;font-weight:600;">E-Office PNT</a> nếu trước đó đã tạo phiếu nghỉ.
        </p>
        <a href="${escapeEmailHtml(portalUrl)}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:10px;font-size:13px;font-weight:700;">Xem lịch phân công tuần này</a>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0 10px;" />
        <p style="margin:0;font-size:11px;color:#94a3b8;">
          Email này được gửi tới ĐD ${escapeEmailHtml(params.staff.name)} và đồng thông báo tới Quản lý Tiến (${ADMIN_APPROVER_EMAIL}) sau khi ĐD Nghĩa phê duyệt.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const toEmail = params.staff.email || ADMIN_APPROVER_EMAIL;
  const ccList =
    params.staff.email && params.staff.email.toLowerCase() !== ADMIN_APPROVER_EMAIL.toLowerCase()
      ? [ADMIN_APPROVER_EMAIL]
      : undefined;

  try {
    await transporter.sendMail({
      from: `"NurseFlow Điều Phối" <${smtpUser}>`,
      to: toEmail,
      cc: ccList,
      subject: `[ĐÃ DUYỆT HỦY PHÉP] ĐD ${params.staff.name} quay lại làm việc ngày ${params.date} (${cancelledShiftLabel})`,
      html,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email SMTP";
    console.error("❌ [EmailService] Lỗi gửi email duyệt hủy phép trong tuần:", message);
    return { success: false, error: message };
  }
}

/**
 * [QWEN3] 4. Gửi email thông báo riêng cho cá nhân nếu ĐD Nghĩa từ chối yêu cầu hủy phép trong tuần.
 */
export async function sendIntraWeekLeaveCancelRejectedEmail(params: {
  staff: StaffMember;
  date: string;
  cancelledShift: LeaveShift;
  rejectReason?: string;
}): Promise<{ success: boolean; error?: string }> {
  const transporter = getSmtpTransporter();
  if (!transporter || !params.staff.email) {
    return { success: false, error: "Thiếu cấu hình SMTP hoặc email nhân sự." };
  }

  let dateLabel = params.date;
  try {
    dateLabel = format(parseISO(params.date), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {}

  const cancelledShiftLabel = LEAVE_SHIFT_LABELS[params.cancelledShift] || params.cancelledShift;
  const smtpUser = process.env.SMTP_USER;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="background:#dc2626;padding:20px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">NurseFlow • Phản hồi hủy phép trong tuần</div>
        <h1 style="margin:6px 0 0;font-size:18px;">Yêu cầu hủy phép chưa được chấp thuận</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <p style="margin:0 0 12px;font-size:14px;">Chào <strong>${escapeEmailHtml(params.staff.name)}</strong>,</p>
        <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
          Yêu cầu hủy phép ngày <strong>${escapeEmailHtml(dateLabel)}</strong> (<strong>${escapeEmailHtml(cancelledShiftLabel)}</strong>) hiện chưa được ĐD Nghĩa chấp thuận do đã ổn định phân công trong tuần.
        </p>
        ${params.rejectReason ? `<p style="margin:0 0 12px;font-size:13px;color:#991b1b;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 12px;"><strong>Ghi chú:</strong> ${escapeEmailHtml(params.rejectReason)}</p>` : ""}
        <p style="margin:0;font-size:13px;color:#475569;">Lịch nghỉ phép trước đó của bạn vẫn được giữ nguyên trên hệ thống.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"NurseFlow Điều Phối" <${smtpUser}>`,
      to: params.staff.email,
      subject: `[NurseFlow] Yêu cầu hủy phép ngày ${params.date} chưa được duyệt`,
      html,
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi gửi email SMTP";
    console.error("❌ [EmailService] Lỗi gửi email từ chối hủy phép:", message);
    return { success: false, error: message };
  }
}
