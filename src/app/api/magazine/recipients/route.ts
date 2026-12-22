import { NextResponse } from "next/server";
import { readAppDataFromSheets } from "@/lib/google-sheets";
import { checkCompetencyManagerAccess } from "@/lib/session";

export async function GET() {
  try {
    const { allowed } = await checkCompetencyManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Chỉ quản trị viên hoặc điều phối viên mới được xem danh sách người nhận." },
        { status: 403 },
      );
    }

    const appData = await readAppDataFromSheets();
    const staffList = appData.staff || [];
    const externalList = appData.externalSubscribers || [];

    // Lọc nhân viên phòng khám đang hoạt động và có email hợp lệ
    const activeStaff = staffList.filter((s) => s.active && s.email && s.email.includes("@"));
    const seenEmails = new Set<string>();

    const staffRecipients = activeStaff
      .filter((s) => {
        const key = s.email.trim().toLowerCase();
        if (seenEmails.has(key)) return false;
        seenEmails.add(key);
        return true;
      })
      .map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        email: s.email.trim(),
        role: s.role,
        source: "staff" as const,
        unit: "Phòng khám",
      }));

    // Lọc nhân sự đơn vị liên kết (VD: RHM) đăng ký kênh magazine
    const activeExternal = externalList.filter(
      (e) =>
        e.active !== false &&
        e.email &&
        e.email.includes("@") &&
        (!e.channels || e.channels.length === 0 || e.channels.includes("magazine")),
    );

    const externalRecipients = activeExternal
      .filter((e) => {
        const key = e.email.trim().toLowerCase();
        if (seenEmails.has(key)) return false;
        seenEmails.add(key);
        return true;
      })
      .map((e) => ({
        id: e.id,
        name: e.name,
        code: e.unit || "EXT",
        email: e.email.trim(),
        role: "viewer" as const,
        source: "external" as const,
        unit: e.unit || "Đơn vị liên kết",
      }));

    const recipients = [...staffRecipients, ...externalRecipients];
    const externalUnits = Array.from(new Set(externalRecipients.map((e) => e.unit).filter(Boolean)));

    return NextResponse.json({
      success: true,
      totalCount: recipients.length,
      staffCount: staffRecipients.length,
      externalCount: externalRecipients.length,
      externalUnits,
      recipients,
    });
  } catch (error: any) {
    console.error("❌ [API Magazine Recipients GET]", error);
    // Fallback nếu không kết nối được Google Sheets trong môi trường offline
    return NextResponse.json({
      success: true,
      totalCount: 0,
      staffCount: 0,
      externalCount: 0,
      externalUnits: [],
      recipients: [],
      warning: "Không thể kết nối Google Sheets hoặc chưa cấu hình biến môi trường.",
    });
  }
}
