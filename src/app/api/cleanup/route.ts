import { NextRequest, NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/cron-auth";
import { readAppDataFromSheets, writeAppDataToSheets } from "@/lib/google-sheets";
import { checkCompetencyManagerAccess } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const cronAuth = verifyCronRequest(req);
    if (!cronAuth.authorized) {
        const { allowed } = await checkCompetencyManagerAccess();
        if (!allowed) {
            return NextResponse.json(
                { success: false, error: "Chỉ dành cho quản trị viên hoặc tác vụ hệ thống." },
                { status: 403 },
            );
        }
    }

    try {
        console.log("🧹 Đang thực hiện Clean-up Data (Xoá dòng trống)...");

        // 1. Phục hồi và load lại toàn bộ App Data 
        // Cơ chế của readAppDataFromSheets ĐÃ lọc ra validRows và tự xoá lỗ hổng trong bộ nhớ
        const data = await readAppDataFromSheets();

        // 2. Gọi hàm ghi đè. Hàm ghi đè (writeAppDataToSheets) có logic xoá dòng thừa phía dưới (`deleteDimension`)
        // VÀ xoá các holes bên trong mảng (`clearRanges`)
        await writeAppDataToSheets(data);

        return NextResponse.json({ success: true, message: "Xóa rác và nén dòng thành công!" });
    } catch (error: unknown) {
        console.error(error);
        const message = error instanceof Error ? error.message : "Lỗi dọn dữ liệu";
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
