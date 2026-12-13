import crypto from "crypto";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { getVietnamDateParts } from "./date";
import { suggestStaffForSlot } from "./schedule";
import { SHIFT_LABELS } from "./constants";
import type {
  StaffMember,
  Position,
  WeeklyAssignment,
  TemplateAssignment,
  LeaveRecord,
  LeaveShift,
  ShiftType,
} from "./types";

export interface SubstituteCandidate {
  staffId: string;
  staffName: string;
  staffCode: string;
  reasons: string[];
  score: number;
  isFree: boolean;
  email?: string;
}

export interface VacatedPositionItem {
  date: string;
  dateLabel: string;
  shift: ShiftType;
  shiftLabel: string;
  positionId: string;
  positionName: string;
  vacatedStaffId: string;
  vacatedStaffName: string;
  vacatedStaffCode: string;
  assignedSubstitute?: SubstituteCandidate | null;
  candidates: SubstituteCandidate[];
}

export interface LeaveSubstitutionPlan {
  hasIntraWeekSlots: boolean;
  weekStart: string;
  items: VacatedPositionItem[];
}

export interface SubstituteAssignmentItem {
  date: string;
  shift: ShiftType;
  positionId: string;
  positionName: string;
  vacatedStaffId: string;
  vacatedStaffName: string;
  substituteStaffId: string;
  substituteStaffName: string;
  substituteStaffCode: string;
  substituteEmail?: string;
}

export interface SubstituteConfirmPayload {
  weekStart: string;
  vacatedStaffId: string;
  vacatedStaffName: string;
  assignments: SubstituteAssignmentItem[];
  createdAt: number;
}

/**
 * Sinh mã Token bảo mật có chữ ký HMAC để ĐD Nghĩa bấm 1-click xác nhận phân công thay thế từ email
 */
export function createSubstituteConfirmToken(payload: SubstituteConfirmPayload): string {
  const secret = process.env.AUTH_SECRET || "nurseflow-substitute-secret-key-2026";
  const jsonStr = JSON.stringify(payload);
  const b64Payload = Buffer.from(jsonStr, "utf-8").toString("base64url");
  const hmac = crypto.createHmac("sha256", secret).update(b64Payload).digest("base64url");
  return `${b64Payload}.${hmac}`;
}

/**
 * Xác thực và giải mã Token 1-click xác nhận thay thế
 */
export function verifySubstituteConfirmToken(token: string): SubstituteConfirmPayload | null {
  try {
    const secret = process.env.AUTH_SECRET || "nurseflow-substitute-secret-key-2026";
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [b64Payload, hmac] = parts;
    const expectedHmac = crypto.createHmac("sha256", secret).update(b64Payload).digest("base64url");
    if (hmac !== expectedHmac) return null;

    const jsonStr = Buffer.from(b64Payload, "base64url").toString("utf-8");
    const payload = JSON.parse(jsonStr) as SubstituteConfirmPayload;

    // Hạn sử dụng trong 14 ngày (14 * 24 * 3600 * 1000)
    if (Date.now() - payload.createdAt > 14 * 24 * 3600 * 1000) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * [QWEN3] Lấy ngày Thứ Hai đầu tuần hiện tại (yyyy-MM-dd) theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 * Độc lập hoàn toàn với múi giờ hệ điều hành server (UTC trên Vercel/GitHub Actions).
 */
export function getVietnamCurrentWeekStart(referenceDate: Date = new Date()): string {
  const vn = getVietnamDateParts(referenceDate);
  const baseUtc = new Date(Date.UTC(vn.year, vn.month - 1, vn.day, 12, 0, 0));
  const diffToMonday = vn.weekday === 0 ? -6 : -(vn.weekday - 1);
  baseUtc.setUTCDate(baseUtc.getUTCDate() + diffToMonday);

  const y = baseUtc.getUTCFullYear();
  const m = String(baseUtc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(baseUtc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * [QWEN3] Kiểm tra xem ngày nghỉ có thuộc tuần hiện tại (từ Thứ Hai đến Thứ Sáu) theo giờ Việt Nam hay không.
 * - Chỉ trả về true khi ngày nghỉ nằm trong đúng tuần hiện tại (so với referenceDate tại Asia/Ho_Chi_Minh)
 *   VÀ rơi vào Thứ Hai (1) đến Thứ Sáu (5).
 * - Không kích hoạt cho tuần sau, tuần trước, Thứ Bảy (6) hoặc Chủ Nhật (0).
 */
export function isIntraWeekDate(dateStr: string, referenceDate: Date = new Date()): boolean {
  try {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const slotUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

    // Xác nhận ngày lịch hợp lệ (chống overflow kiểu 2026-02-31)
    if (
      slotUtc.getUTCFullYear() !== year ||
      slotUtc.getUTCMonth() !== month - 1 ||
      slotUtc.getUTCDate() !== day
    ) {
      return false;
    }

    const slotWeekday = slotUtc.getUTCDay(); // 0 = CN, 1 = T2, ..., 5 = T6, 6 = T7
    if (slotWeekday < 1 || slotWeekday > 5) {
      return false;
    }

    const slotMondayUtc = new Date(slotUtc.getTime());
    slotMondayUtc.setUTCDate(slotMondayUtc.getUTCDate() - (slotWeekday - 1));
    const slotWeekStart = `${slotMondayUtc.getUTCFullYear()}-${String(slotMondayUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(slotMondayUtc.getUTCDate()).padStart(2, "0")}`;

    const refWeekStart = getVietnamCurrentWeekStart(referenceDate);
    return slotWeekStart === refWeekStart;
  } catch {
    return false;
  }
}

/**
 * Tạo kế hoạch gợi ý nhân sự thay thế cho các vị trí bị khuyết do nghỉ phép đột xuất trong tuần hiện tại (T2–T6).
 * - Chỉ áp dụng cho các ca nghỉ rơi vào tuần hiện tại từ Thứ Hai đến Thứ Sáu (không gợi ý cho tuần sau dù đã có lịch tuần)
 * - Tự động đối chiếu với weekly_schedule (lịch tuần đã chốt/dự thảo); nếu chưa có lịch tuần đó thì fallback sang lịch tuần gần nhất cùng thứ/ca
 * - Tận dụng suggestStaffForSlot để xếp hạng ứng viên theo chuyên môn, thứ tự ưu tiên phòng và tính sẵn sàng
 */
export function generateLeaveSubstitutionPlan(params: {
  slots: { date: string; shift: LeaveShift }[];
  targetStaff: StaffMember;
  staff: StaffMember[];
  positions: Position[];
  weeklySchedule: WeeklyAssignment[];
  /** @deprecated Đã bỏ lịch nền; giữ optional để tương thích ngược */
  templateSchedule?: TemplateAssignment[];
  leaveRequests: LeaveRecord[];
  referenceDate?: Date;
}): LeaveSubstitutionPlan {
  const {
    slots,
    targetStaff,
    staff,
    positions,
    weeklySchedule,
    leaveRequests,
    referenceDate = new Date(),
  } = params;

  const currentWeekStart = getVietnamCurrentWeekStart(referenceDate);
  const posMap = new Map(positions.map((p) => [p.id, p]));

  const items: VacatedPositionItem[] = [];
  let hasIntraWeekSlots = false;

  for (const slot of slots) {
    // [QWEN3] Chỉ gợi ý thay thế khi ngày nghỉ nằm trong tuần hiện tại (từ Thứ Hai đến Thứ Sáu)
    if (!isIntraWeekDate(slot.date, referenceDate)) {
      continue;
    }

    hasIntraWeekSlots = true;

    const shiftsToInspect: ShiftType[] =
      slot.shift === "full-day" ? ["morning", "afternoon"] : [slot.shift];

    for (const shift of shiftsToInspect) {
      // 1. Tìm vị trí nhân sự đang đảm nhiệm trên weeklySchedule
      let assignedPositions = weeklySchedule.filter(
        (a) => a.date === slot.date && a.shift === shift && a.staffId === targetStaff.id,
      );

      // 2. Nếu trên weeklySchedule của ngày đó chưa có thì fallback sang lịch tuần gần nhất cùng thứ & ca
      if (assignedPositions.length === 0 && weeklySchedule.length > 0) {
        try {
          const dow = parseISO(slot.date).getDay();
          const recentMatches = weeklySchedule
            .filter((a) => {
              if (a.staffId !== targetStaff.id || a.shift !== shift || !a.date) return false;
              if (a.date >= slot.date) return false;
              return parseISO(a.date).getDay() === dow;
            })
            .sort((a, b) => b.date.localeCompare(a.date));

          if (recentMatches.length > 0) {
            const latestDate = recentMatches[0].date;
            assignedPositions = recentMatches
              .filter((a) => a.date === latestDate)
              .map((a) => ({
                ...a,
                id: `recent-${a.id}`,
                weekStart: currentWeekStart,
                date: slot.date,
                status: "draft" as const,
              }));
          }
        } catch {
          // Bỏ qua lỗi parse
        }
      }

      // Khử trùng lặp theo positionId
      const uniquePosIds = Array.from(new Set(assignedPositions.map((a) => a.positionId)));

      for (const posId of uniquePosIds) {
        const targetPos = posMap.get(posId);
        const positionName = targetPos?.name || posId;

        // Tính toán gợi ý nhân sự thay thế
        const rawSuggestions = suggestStaffForSlot(
          staff,
          positions,
          slot.date,
          shift,
          posId,
          leaveRequests,
          [],
          weeklySchedule,
        );

        // Loại trừ chính nhân sự đang xin nghỉ phép
        const validSuggestions = rawSuggestions.filter((s) => s.staff.id !== targetStaff.id);

        const topCandidates: SubstituteCandidate[] = validSuggestions.slice(0, 3).map((s) => ({
          staffId: s.staff.id,
          staffName: s.staff.name,
          staffCode: s.staff.code,
          reasons: s.reasons,
          score: s.score,
          isFree: s.reasons.includes("Rảnh chưa có ca"),
          email: s.staff.email,
        }));

        const assignedSubstitute = topCandidates[0] || null;

        let dateLabel = slot.date;
        try {
          dateLabel = format(parseISO(slot.date), "dd/MM (EEEE)", { locale: vi });
        } catch {}

        items.push({
          date: slot.date,
          dateLabel,
          shift,
          shiftLabel: SHIFT_LABELS[shift] || shift,
          positionId: posId,
          positionName,
          vacatedStaffId: targetStaff.id,
          vacatedStaffName: targetStaff.name,
          vacatedStaffCode: targetStaff.code,
          assignedSubstitute,
          candidates: topCandidates,
        });
      }
    }
  }

  return {
    hasIntraWeekSlots,
    weekStart: currentWeekStart,
    items,
  };
}

/**
 * Tạo khối HTML hiển thị kế hoạch gợi ý thay thế vị trí cho Email gửi ĐD Nghĩa và Quản lý Tiến.
 * Thiết kế giao diện y tế chuẩn (Zero Purple, dùng tone Teal/Slate), tương thích 100% Mobile & Desktop.
 */
export function renderSubstitutionPlanHtml(plan: LeaveSubstitutionPlan, baseUrl: string): string {
  if (!plan.hasIntraWeekSlots || plan.items.length === 0) {
    return "";
  }

  const adjustUrl = `${baseUrl}/room-assignment?week=${plan.weekStart}&openAdjust=1`;

  // Xây dựng danh sách các vị trí có người thay thế mặc định (#1)
  const substituteAssignments: SubstituteAssignmentItem[] = [];
  plan.items.forEach((item) => {
    if (item.assignedSubstitute) {
      substituteAssignments.push({
        date: item.date,
        shift: item.shift,
        positionId: item.positionId,
        positionName: item.positionName,
        vacatedStaffId: item.vacatedStaffId,
        vacatedStaffName: item.vacatedStaffName,
        substituteStaffId: item.assignedSubstitute.staffId,
        substituteStaffName: item.assignedSubstitute.staffName,
        substituteStaffCode: item.assignedSubstitute.staffCode,
        substituteEmail: item.assignedSubstitute.email,
      });
    }
  });

  let oneClickSectionHtml = "";
  if (substituteAssignments.length > 0) {
    const firstItem = plan.items[0];
    const payload: SubstituteConfirmPayload = {
      weekStart: plan.weekStart,
      vacatedStaffId: firstItem.vacatedStaffId,
      vacatedStaffName: firstItem.vacatedStaffName,
      assignments: substituteAssignments,
      createdAt: Date.now(),
    };

    const confirmToken = createSubstituteConfirmToken(payload);
    const confirmUrl = `${baseUrl}/api/schedule/substitute-confirm?token=${encodeURIComponent(confirmToken)}`;

    const assignmentRows = substituteAssignments
      .map((asg, idx) => {
        const origItem = plan.items.find(
          (it) => it.date === asg.date && it.shift === asg.shift && it.positionId === asg.positionId
        );
        const isFree = origItem?.assignedSubstitute?.isFree ?? false;
        const shiftBg = asg.shift === "morning" ? "#f59e0b" : "#2563eb";
        const shiftCode = asg.shift === "morning" ? "S" : "C";
        const statusBadge = isFree
          ? `<span style="background-color:#dcfce7;color:#166534;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;border:1px solid #bbf7d0;">Rảnh ca</span>`
          : `<span style="background-color:#fef3c7;color:#92400e;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;border:1px solid #fde68a;">Kiêm nhiệm</span>`;

        let dateStr = asg.date;
        try {
          dateStr = format(parseISO(asg.date), "dd/MM (EEEE)", { locale: vi });
        } catch {}

        return `
          <tr style="border-bottom:1px solid #e2e8f0;${idx % 2 === 1 ? "background-color:#f8fafc;" : ""}">
            <td style="padding:8px;font-size:11px;color:#1e293b;white-space:nowrap;">
              <span style="background-color:${shiftBg};color:#ffffff;padding:2px 5px;border-radius:3px;font-size:10px;font-weight:900;margin-right:4px;">${shiftCode}</span>
              <strong>${dateStr}</strong>
            </td>
            <td style="padding:8px;font-size:12px;font-weight:bold;color:#0f766e;">
              🏥 ${asg.positionName}
            </td>
            <td style="padding:8px;font-size:12px;color:#b91c1c;white-space:nowrap;">
              ${asg.vacatedStaffName}
            </td>
            <td style="padding:8px;font-size:12px;font-weight:bold;color:#047857;white-space:nowrap;">
              👉 ${asg.substituteStaffName} <span style="font-size:10px;color:#64748b;font-weight:normal;">(${asg.substituteStaffCode})</span>
              <div style="margin-top:2px;">${statusBadge}</div>
            </td>
          </tr>
        `;
      })
      .join("");

    oneClickSectionHtml = `
      <div style="margin-bottom:16px;border:2px solid #10b981;border-radius:10px;background:#ffffff;padding:12px;box-shadow:0 3px 10px rgba(16,185,129,0.12);">
        <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#047857;letter-spacing:0.5px;margin-bottom:6px;">
          ⚡ Đề xuất phân công thay thế (1-Click duyệt nhanh)
        </div>
        <p style="margin:0 0 10px 0;font-size:12px;color:#334155;line-height:1.5;">
          Hệ thống đã tự động lựa chọn nhân sự thay thế phù hợp nhất (ưu tiên người rảnh ca, chuyên môn phù hợp) cho từng vị trí bị khuyết:
        </p>

        <div style="overflow-x:auto;">
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px;border:1px solid #e2e8f0;">
            <thead>
              <tr style="background-color:#f1f5f9;color:#475569;font-size:10px;text-transform:uppercase;border-bottom:1px solid #cbd5e1;">
                <th style="padding:6px 8px;text-align:left;">Ca trực</th>
                <th style="padding:6px 8px;text-align:left;">Vị trí cần thay thế</th>
                <th style="padding:6px 8px;text-align:left;">Người nghỉ</th>
                <th style="padding:6px 8px;text-align:left;">Người thay thế (#1)</th>
              </tr>
            </thead>
            <tbody>
              ${assignmentRows}
            </tbody>
          </table>
        </div>

        <!-- Nút bấm 1-Click Duyệt nhanh -->
        <table role="presentation" style="width:100%;border-collapse:collapse;">
          <tr>
            <td align="center">
              <a href="${confirmUrl}" target="_blank" style="display:block;width:100%;max-width:440px;box-sizing:border-box;background:linear-gradient(135deg,#059669 0%,#10b981 100%);color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:13px;font-weight:bold;text-align:center;box-shadow:0 4px 12px rgba(16,185,129,0.3);letter-spacing:0.3px;">
                ✅ 1-CLICK: ĐỒNG Ý CÁC VỊ TRÍ THAY THẾ & BÁO NHÂN SỰ →
              </a>
              <div style="font-size:11px;color:#64748b;margin-top:6px;line-height:1.4;">
                (Bấm nút trên để tự động gán lịch tuần và gửi email thông báo kèm link lịch cá nhân tới các nhân sự nhận ca)
              </div>
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  const itemsHtml = plan.items
    .map((item) => {
      const shiftBg = item.shift === "morning" ? "#f59e0b" : "#2563eb";
      const shiftCode = item.shift === "morning" ? "S" : "C";

      const candidatesRows = item.candidates
        .map((cand, idx) => {
          const rank = idx + 1;
          const statusBadge = cand.isFree
            ? `<span style="background-color:#dcfce7;color:#166534;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;border:1px solid #bbf7d0;">Rảnh ca</span>`
            : `<span style="background-color:#fef3c7;color:#92400e;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;border:1px solid #fde68a;">Kiêm nhiệm</span>`;

          const reasonsSummary = cand.reasons.slice(0, 2).join(" · ");
          const isSelected = item.assignedSubstitute?.staffId === cand.staffId;

          return `
            <tr style="border-bottom:1px solid #e2e8f0;${isSelected ? "background-color:#f0fdf4;" : idx % 2 === 1 ? "background-color:#f8fafc;" : ""}">
              <td style="padding:6px 8px;font-weight:bold;color:#0f766e;font-size:11px;text-align:center;width:24px;">
                #${rank}
              </td>
              <td style="padding:6px 8px;font-weight:bold;color:#1e293b;font-size:12px;">
                ${cand.staffName} <span style="font-size:10px;color:#64748b;font-weight:normal;">(${cand.staffCode})</span>
                ${isSelected ? `<span style="margin-left:4px;font-size:10px;color:#16a34a;font-weight:bold;">★ Đề xuất #1</span>` : ""}
              </td>
              <td style="padding:6px 8px;text-align:center;white-space:nowrap;width:70px;">
                ${statusBadge}
              </td>
              <td style="padding:6px 8px;font-size:11px;color:#475569;">
                ${reasonsSummary || "Sẵn sàng hỗ trợ"}
              </td>
            </tr>
          `;
        })
        .join("");

      return `
        <div style="margin-bottom:12px;border:1px solid #ccfbf1;border-radius:8px;overflow:hidden;background-color:#ffffff;">
          <!-- Tiêu đề vị trí bị khuyết -->
          <div style="background-color:#f0fdfa;padding:8px 10px;border-bottom:1px solid #ccfbf1;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <span style="background-color:${shiftBg};color:#ffffff;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:900;margin-right:6px;">
                ${shiftCode} · ${item.shiftLabel}
              </span>
              <strong style="font-size:12px;color:#0f172a;">${item.dateLabel}</strong>
            </div>
            <div style="font-size:11px;color:#0f766e;font-weight:bold;">
              🏥 ${item.positionName}
            </div>
          </div>

          <!-- Bảng ứng viên thay thế -->
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:11px;text-align:left;">
            <thead>
              <tr style="background-color:#f8fafc;color:#64748b;border-bottom:1px solid #e2e8f0;font-size:10px;text-transform:uppercase;">
                <th style="padding:5px 8px;text-align:center;">#</th>
                <th style="padding:5px 8px;">Nhân sự gợi ý</th>
                <th style="padding:5px 8px;text-align:center;">Trạng thái</th>
                <th style="padding:5px 8px;">Lý do / Kinh nghiệm</th>
              </tr>
            </thead>
            <tbody>
              ${candidatesRows || `<tr><td colspan="4" style="padding:8px;text-align:center;color:#94a3b8;">Chưa tìm thấy ứng viên phù hợp trong ca</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    })
    .join("");

  return `
    <div style="margin-top:20px;border:1px solid #0d9488;border-radius:12px;overflow:hidden;background:#ffffff;box-shadow:0 2px 8px rgba(13,148,136,0.08);">
      <!-- Header khối Kế hoạch điều chỉnh -->
      <table role="presentation" style="width:100%;border-collapse:collapse;background:linear-gradient(135deg,#0f766e 0%,#0d9488 100%);color:#ffffff;">
        <tr>
          <td style="padding:10px 14px;text-align:left;">
            <div style="font-size:10px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;opacity:0.9;">
              Dành riêng cho ĐD Nghĩa & Quản lý
            </div>
            <div style="font-size:14px;font-weight:bold;margin-top:2px;">
              🔄 Kế hoạch gợi ý thay thế vị trí phép đột xuất (Tuần này)
            </div>
          </td>
        </tr>
      </table>

      <!-- Nội dung chi tiết các vị trí bị khuyết -->
      <div style="padding:12px 14px;background-color:#fafafa;">
        ${oneClickSectionHtml}

        <div style="margin-top:14px;margin-bottom:8px;font-size:11px;font-weight:bold;text-transform:uppercase;color:#475569;">
          📋 Chi tiết xếp hạng các ứng viên thay thế dự phòng
        </div>

        ${itemsHtml}

        <!-- Nút mở phân phòng để điều chỉnh nếu muốn đổi người khác -->
        <table role="presentation" style="width:100%;border-collapse:collapse;margin-top:10px;">
          <tr>
            <td align="center">
              <a href="${adjustUrl}" target="_blank" style="display:inline-block;color:#0f766e;text-decoration:underline;font-size:12px;font-weight:bold;padding:6px 12px;">
                ⚙️ Muốn chọn người khác? Mở bảng phân phòng để điều chỉnh thủ công →
              </a>
            </td>
          </tr>
        </table>
      </div>
    </div>
  `;
}
