import { NextResponse } from "next/server";
import { readAppDataFromSheets } from "@/lib/google-sheets";

export async function GET() {
  try {
    const appData = await readAppDataFromSheets();
    const staffList = appData.staff || [];

    // Lọc nhân viên đang hoạt động và có email hợp lệ
    const activeStaff = staffList.filter((s) => s.active && s.email && s.email.includes("@"));

    const recipients = activeStaff.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      email: s.email,
      role: s.role,
    }));

    return NextResponse.json({
      success: true,
      totalCount: recipients.length,
      recipients,
    });
  } catch (error: any) {
    console.error("❌ [API Magazine Recipients GET]", error);
    // Fallback nếu không kết nối được Google Sheets trong môi trường offline
    return NextResponse.json({
      success: true,
      totalCount: 0,
      recipients: [],
      warning: "Không thể kết nối Google Sheets hoặc chưa cấu hình biến môi trường.",
    });
  }
}
