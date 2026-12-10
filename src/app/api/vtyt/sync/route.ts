import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createCronAuthErrorResponse, verifyCronRequest } from "@/lib/cron-auth";
import { saveVtytMonthlyRooms } from "@/lib/vtyt-store";
import type { VtytRoomMonthlyReport } from "@/lib/vtyt-assignments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const alertSchema = z.object({
  type: z.enum(["expired", "near_expiry", "low_stock"]),
  severity: z.enum(["critical", "warning"]),
  label: z.string(),
  detail: z.string(),
});

const detailSchema = z.object({
  dateVn: z.string(),
  dateIso: z.string(),
  mayte: z.string(),
  qty: z.number(),
  source: z.enum(["phauthuat", "tutruc"]),
  enteredBy: z.string().optional(),
  serviceName: z.string().optional(),
});

const lotSchema = z.object({
  lotNo: z.string(),
  expiryVn: z.string(),
  expiryIso: z.string().optional(),
  daysLeft: z.number().nullable(),
  qty: z.number(),
});

const itemSchema = z.object({
  duocId: z.number(),
  code: z.string(),
  name: z.string(),
  unit: z.string(),
  tonDauKy: z.number(),
  nhapBuThang: z.number(),
  daNhapThang: z.number(),
  tonCon: z.number(),
  usageCount: z.number(),
  alerts: z.array(alertSchema),
  lots: z.array(lotSchema),
  details: z.array(detailSchema),
});

const roomSchema = z.object({
  roomCode: z.string().min(1),
  roomName: z.string().min(1),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  staffId: z.string(),
  staffShortName: z.string(),
  staffFullName: z.string(),
  staffEmail: z.string(),
  suspended: z.boolean().optional(),
  note: z.string().optional(),
  syncedAtIso: z.string(),
  syncedAtVn: z.string(),
  summary: z.object({
    totalItems: z.number(),
    itemsUsedInMonth: z.number(),
    totalUsageEntries: z.number(),
    expiredCount: z.number(),
    nearExpiryCount: z.number(),
    lowStockCount: z.number(),
  }),
  items: z.array(itemSchema),
});

const syncPayloadSchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  rooms: z.array(roomSchema).min(1),
});

/**
 * [QWEN3] POST /api/vtyt/sync
 * Nhận dữ liệu VTYT tổng hợp theo tháng & từng phòng từ script cục bộ đọc HIS (100% read-only)
 * và lưu vào Google Sheets marker rows (xác thực qua CRON_SECRET).
 */
export async function POST(req: NextRequest) {
  const authResult = verifyCronRequest(req);
  if (!authResult.authorized) {
    return createCronAuthErrorResponse(authResult);
  }

  try {
    const body = await req.json();
    const parsed = syncPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Dữ liệu đồng bộ VTYT không hợp lệ",
          details: parsed.error.issues.slice(0, 5),
        },
        { status: 400 },
      );
    }

    const { monthKey, rooms } = parsed.data;
    const { savedCount } = await saveVtytMonthlyRooms(
      monthKey,
      rooms as VtytRoomMonthlyReport[],
    );

    return NextResponse.json({
      ok: true,
      monthKey,
      savedCount,
    });
  } catch (err) {
    console.error("[api/vtyt/sync] error:", err);
    return NextResponse.json(
      { ok: false, error: "Không thể lưu dữ liệu đồng bộ VTYT" },
      { status: 500 },
    );
  }
}
