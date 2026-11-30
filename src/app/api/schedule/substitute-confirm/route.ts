import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { SHIFT_LABELS } from "@/lib/constants";
import { getAppData, invalidateAppDataCache, writeAppDataKeysToSheets } from "@/lib/repository";
import { verifySubstituteConfirmToken } from "@/lib/substitution-logic";
import { sendSubstituteAssignedNotificationEmail } from "@/lib/email-service";
import type { WeeklyAssignment, ShiftType } from "@/lib/types";

export const dynamic = "force-dynamic";

function generateSimpleId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function renderResultHtml(options: {
  title: string;
  subtitle: string;
  status: "success" | "warning" | "error";
  detailsHtml?: string;
  noticeHtml?: string;
  actionUrl?: string;
  actionText?: string;
}) {
  const { title, subtitle, status, detailsHtml, noticeHtml, actionUrl = "/room-assignment", actionText = "Xem Bảng Phân Phòng" } = options;

  let headerGradient = "linear-gradient(135deg, #059669 0%, #10b981 100%)";
  let iconHtml = "✅";

  if (status === "warning") {
    headerGradient = "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)";
    iconHtml = "ℹ️";
  } else if (status === "error") {
    headerGradient = "linear-gradient(135deg, #dc2626 0%, #ef4444 100%)";
    iconHtml = "❌";
  }

  const html = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title} | NurseFlow</title>
      <style>
        body {
          margin: 0;
          padding: 24px 16px;
          background-color: #f1f5f9;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          box-sizing: border-box;
        }
        .card {
          width: 100%;
          max-width: 600px;
          background: #ffffff;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
          border: 1px solid #e2e8f0;
        }
        .header {
          background: ${headerGradient};
          padding: 30px 24px;
          text-align: center;
          color: #ffffff;
        }
        .icon {
          font-size: 40px;
          margin-bottom: 10px;
          line-height: 1;
        }
        .title {
          font-size: 20px;
          font-weight: 700;
          margin: 0 0 6px 0;
        }
        .subtitle {
          font-size: 13px;
          opacity: 0.94;
          margin: 0;
          line-height: 1.5;
        }
        .body {
          padding: 24px;
        }
        .details-box {
          background: #f8fafc;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
          margin-bottom: 20px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        th {
          background: #f1f5f9;
          color: #475569;
          text-align: left;
          padding: 10px 12px;
          font-weight: 600;
          font-size: 11px;
          text-transform: uppercase;
          border-bottom: 1px solid #e2e8f0;
        }
        td {
          padding: 10px 12px;
          border-bottom: 1px solid #e2e8f0;
        }
        tr:last-child td {
          border-bottom: none;
        }
        .notice {
          background-color: #f0fdfa;
          border-left: 4px solid #0d9488;
          padding: 12px 16px;
          border-radius: 0 8px 8px 0;
          font-size: 12px;
          line-height: 1.5;
          color: #134e4a;
          margin-bottom: 20px;
        }
        .btn-action {
          display: block;
          width: 100%;
          box-sizing: border-box;
          background: #0f766e;
          color: #ffffff;
          text-align: center;
          padding: 12px 20px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          transition: background 0.2s;
        }
        .btn-action:hover {
          background: #115e59;
        }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <div class="icon">${iconHtml}</div>
          <h1 class="title">${title}</h1>
          <p class="subtitle">${subtitle}</p>
        </div>
        <div class="body">
          ${detailsHtml || ""}
          ${noticeHtml || ""}
          <a href="${actionUrl}" class="btn-action">${actionText} →</a>
        </div>
      </div>
    </body>
    </html>
  `;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) {
    return renderResultHtml({
      title: "Thiếu mã xác nhận",
      subtitle: "Yêu cầu không chứa mã xác thực hợp lệ.",
      status: "error",
      noticeHtml: `<div class="notice">Vui lòng kiểm tra lại liên kết trong email gửi từ NurseFlow.</div>`,
    });
  }

  const payload = verifySubstituteConfirmToken(token);
  if (!payload) {
    return renderResultHtml({
      title: "Mã xác thực không hợp lệ hoặc đã hết hạn",
      subtitle: "Liên kết xác nhận đã hết hạn (sau 14 ngày) hoặc không khớp chữ ký bảo mật.",
      status: "error",
      noticeHtml: `<div class="notice">Vui lòng truy cập Bảng phân phòng để điều chỉnh lịch trực tiếp.</div>`,
    });
  }

  try {
    const data = await getAppData();
    const { weekStart, vacatedStaffName, assignments } = payload;

    if (!assignments || assignments.length === 0) {
      return renderResultHtml({
        title: "Không có vị trí cần thay thế",
        subtitle: "Đơn nghỉ phép này không phát sinh vị trí khuyết nào cần bổ sung.",
        status: "warning",
      });
    }

    // Kiểm tra xem toàn bộ các vị trí đã được gán người thay thế từ trước chưa (idempotent)
    let alreadyAssignedCount = 0;
    const newlyUpdatedAssignments: typeof assignments = [];

    // Bản đồ staff và position để lấy tên chính xác
    const staffMap = new Map(data.staff.map((s) => [s.id, s]));
    const posMap = new Map(data.positions.map((p) => [p.id, p]));

    for (const asg of assignments) {
      // 1. Tìm bản ghi hiện có trên weeklySchedule
      const existingIdx = data.weeklySchedule.findIndex(
        (w) =>
          w.date === asg.date &&
          w.shift === asg.shift &&
          w.positionId === asg.positionId &&
          (w.staffId === asg.vacatedStaffId || w.staffId === asg.substituteStaffId)
      );

      if (existingIdx >= 0) {
        const currentRecord = data.weeklySchedule[existingIdx];
        if (currentRecord.staffId === asg.substituteStaffId) {
          // Đã gán nhân sự này rồi
          alreadyAssignedCount++;
          continue;
        }

        // Cập nhật người nghỉ thành người thay thế
        data.weeklySchedule[existingIdx] = {
          ...currentRecord,
          staffId: asg.substituteStaffId,
          source: "manual",
          status: "adjusted",
          note: `Thay thế ĐD ${vacatedStaffName} (phép đột xuất)`,
        };
        newlyUpdatedAssignments.push(asg);
      } else {
        // 2. Nếu chưa có trên weeklySchedule (đang chạy templateSchedule hoặc chưa phân công)
        // Tạo mới bản ghi phân công cho người thay thế
        const newAssignment: WeeklyAssignment = {
          id: generateSimpleId("wk-asg"),
          weekStart: weekStart,
          date: asg.date,
          shift: asg.shift as ShiftType,
          positionId: asg.positionId,
          staffId: asg.substituteStaffId,
          source: "manual",
          status: "adjusted",
          note: `Thay thế ĐD ${vacatedStaffName} (phép đột xuất)`,
        };
        data.weeklySchedule.push(newAssignment);
        newlyUpdatedAssignments.push(asg);
      }
    }

    // Nếu tất cả các vị trí đã được xác nhận trước đó (bấm lại link lần 2)
    if (newlyUpdatedAssignments.length === 0 && alreadyAssignedCount > 0) {
      const rowsHtml = assignments
        .map((asg) => {
          let dateStr = asg.date;
          try {
            dateStr = format(parseISO(asg.date), "dd/MM/yyyy (EEEE)", { locale: vi });
          } catch {}
          const shiftLabel = SHIFT_LABELS[asg.shift] || asg.shift;
          return `
            <tr>
              <td><strong>${dateStr}</strong> (${shiftLabel})</td>
              <td>${asg.positionName}</td>
              <td><span style="color:#059669;font-weight:bold;">✓ Đã được gán cho ${asg.substituteStaffName} trước đó</span></td>
            </tr>
          `;
        })
        .join("");

      return renderResultHtml({
        title: "Kế hoạch đã được xác nhận trước đó",
        subtitle: `Các vị trí thay thế cho ĐD ${vacatedStaffName} đã được cập nhật thành công vào lịch tuần từ trước.`,
        status: "warning",
        detailsHtml: `
          <div class="details-box">
            <table>
              <thead><tr><th>Ca trực</th><th>Vị trí</th><th>Trạng thái</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `,
        noticeHtml: `
          <div class="notice">
            <strong>Không gửi lại email:</strong> Do các vị trí này đã được xác nhận và thông báo trước đó, hệ thống không gửi lại email để tránh trùng lặp.
          </div>
        `,
        actionUrl: `/room-assignment?week=${weekStart}`,
        actionText: "Mở Bảng Phân Phòng",
      });
    }

    // Ghi nhận chính thức vào Google Sheets
    await writeAppDataKeysToSheets(data, ["weeklySchedule"]);
    invalidateAppDataCache();

    // Revalidate paths
    ["/", "/room-assignment", "/schedule", "/leave", "/dang-ky-phep"].forEach((p) => {
      revalidatePath(p);
    });

    // Nhóm các ca mới theo substituteStaffId để gửi email riêng cho từng người nhận
    const substituteGroupMap = new Map<string, typeof newlyUpdatedAssignments>();
    newlyUpdatedAssignments.forEach((asg) => {
      const list = substituteGroupMap.get(asg.substituteStaffId) || [];
      list.push(asg);
      substituteGroupMap.set(asg.substituteStaffId, list);
    });

    // Gửi email thông báo cho các nhân sự nhận ca (chạy background không chặn render)
    Array.from(substituteGroupMap.entries()).forEach(([staffId, asgs]) => {
      const substituteStaff = staffMap.get(staffId);
      if (substituteStaff && substituteStaff.email) {
        sendSubstituteAssignedNotificationEmail({
          substituteStaff,
          vacatedStaffName,
          assignments: asgs.map((a) => ({
            date: a.date,
            shift: a.shift,
            positionName: a.positionName,
            note: `Thay thế ĐD ${vacatedStaffName} (phép đột xuất)`,
          })),
        }).catch((err) => {
          console.error(`🚨 [SubstituteConfirmRoute] Lỗi gửi email tới ${substituteStaff.name}:`, err);
        });
      }
    });

    // Render kết quả duyệt thành công
    const rowsHtml = assignments
      .map((asg) => {
        let dateStr = asg.date;
        try {
          dateStr = format(parseISO(asg.date), "dd/MM/yyyy (EEEE)", { locale: vi });
        } catch {}
        const shiftLabel = SHIFT_LABELS[asg.shift] || asg.shift;
        const isNewly = newlyUpdatedAssignments.some(
          (n) => n.date === asg.date && n.shift === asg.shift && n.positionId === asg.positionId
        );
        const statusBadge = isNewly
          ? `<span style="color:#059669;font-weight:bold;">✅ Đã gán cho ${asg.substituteStaffName} (${asg.substituteStaffCode})</span>`
          : `<span style="color:#64748b;">✓ Đã xác nhận trước đó</span>`;

        return `
          <tr>
            <td><strong>${dateStr}</strong> (${shiftLabel})</td>
            <td>🏥 ${asg.positionName}</td>
            <td>${statusBadge}</td>
          </tr>
        `;
      })
      .join("");

    return renderResultHtml({
      title: "Xác nhận thay thế thành công! ✅",
      subtitle: `Đã cập nhật ${newlyUpdatedAssignments.length} vị trí thay thế vào lịch tuần cho ĐD ${vacatedStaffName}.`,
      status: "success",
      detailsHtml: `
        <div class="details-box">
          <table>
            <thead><tr><th>Ca trực</th><th>Vị trí</th><th>Kết quả phân công</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `,
      noticeHtml: `
        <div class="notice">
          <strong>Đã gửi email thông báo:</strong> Hệ thống đã tự động cập nhật bảng phân công tuần trên Google Sheets và gửi email thông báo phân công ca trực kèm liên kết xem lịch cá nhân tới các điều dưỡng nhận ca.
        </div>
      `,
      actionUrl: `/room-assignment?week=${weekStart}`,
      actionText: "Mở Bảng Phân Phòng",
    });
  } catch (error: any) {
    console.error("🚨 [SubstituteConfirmRoute] Lỗi khi xử lý xác nhận thay thế:", error);
    return renderResultHtml({
      title: "Lỗi xử lý xác nhận thay thế",
      subtitle: error instanceof Error ? error.message : "Đã có lỗi xảy ra trong quá trình cập nhật lịch.",
      status: "error",
    });
  }
}
