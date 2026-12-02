import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  findProjectConsentByToken,
  updateProjectConsentDecision,
} from "@/lib/project-consent-store";

const verifyDecisionSchema = z.object({
  token: z.string().trim().min(32, "Mã xác thực không hợp lệ."),
  action: z.enum(["confirm", "withdraw"]),
  accepted: z.boolean().optional(),
  positionLabel: z.string().trim().max(120, "Vị trí công tác tối đa 120 ký tự.").optional(),
});

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
    if (!token) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã xác thực định danh trong đường dẫn." },
        { status: 400 },
      );
    }

    const record = await findProjectConsentByToken(token);
    if (!record) {
      return NextResponse.json(
        {
          success: false,
          error: "Đường dẫn xác thực không hợp lệ hoặc chưa được cấp phát. Vui lòng liên hệ BS.CKII. Trịnh Trung Tiến (bstien@pnt.edu.vn).",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        email: record.email,
        unit: record.unit,
        positionLabel: record.positionLabel,
        status: record.status,
        confirmedAt: record.confirmedAt,
        withdrawnAt: record.withdrawnAt,
      },
    });
  } catch (error) {
    console.error("[API project-consent/verify GET]", error);
    return NextResponse.json(
      { success: false, error: "Không thể kiểm tra mã xác thực lúc này. Vui lòng thử lại sau." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifyDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Dữ liệu xác thực không hợp lệ.",
        },
        { status: 400 },
      );
    }

    const { token, action, accepted, positionLabel } = parsed.data;
    if (action === "confirm" && accepted !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "Vui lòng tick vào ô xác nhận tự nguyện tham gia trước khi lưu.",
        },
        { status: 400 },
      );
    }

    const updated = await updateProjectConsentDecision({
      token,
      action,
      positionLabel,
    });

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          error: "Mã xác thực không hợp lệ hoặc không tồn tại trên hệ thống.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "confirm"
          ? "Đã ghi nhận xác nhận tự nguyện tham gia của Quý Anh/Chị."
          : "Đã ghi nhận yêu cầu tạm ngưng / rút khỏi dự án của Quý Anh/Chị.",
      data: {
        email: updated.email,
        unit: updated.unit,
        positionLabel: updated.positionLabel,
        status: updated.status,
        confirmedAt: updated.confirmedAt,
        withdrawnAt: updated.withdrawnAt,
      },
    });
  } catch (error) {
    console.error("[API project-consent/verify POST]", error);
    return NextResponse.json(
      { success: false, error: "Lỗi hệ thống khi lưu xác thực. Vui lòng thử lại sau." },
      { status: 500 },
    );
  }
}
