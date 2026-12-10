import { NextResponse } from "next/server";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import {
  listWebPushSubscriptions,
  removeWebPushSubscription,
  upsertWebPushSubscription,
} from "@/lib/push-subscription-store";
import { getVapidPublicKey, isWebPushConfigured } from "@/lib/push-service";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";

export const dynamic = "force-dynamic";

async function resolvePushActor(request: Request): Promise<{
  staffId: string;
  staffName: string;
  email: string;
} | null> {
  const reqUrl = new URL(request.url);
  const tokenPayload = verifyCompetencyAccessToken(reqUrl.searchParams.get("t"));
  const otpSession = await readCompetencySessionFromCookies();
  const { authEnabled, user } = await getUserContext({ required: false });

  if (authEnabled && !user && !tokenPayload && !otpSession) {
    return null;
  }

  const email = (tokenPayload?.email || otpSession?.email || user?.email || "").trim().toLowerCase();
  const appData = await getAppData({ ignoreHorizon: true });

  if (tokenPayload?.staffId) {
    const matchedStaff = appData.staff.find((s) => s.id === tokenPayload.staffId);
    if (matchedStaff) {
      return {
        staffId: matchedStaff.id,
        staffName: matchedStaff.name,
        email: matchedStaff.email?.trim().toLowerCase() || email,
      };
    }
    const matchedExt = (appData.externalSubscribers || []).find(
      (e) => e.id === tokenPayload.staffId,
    );
    if (matchedExt) {
      return {
        staffId: matchedExt.id,
        staffName: matchedExt.name,
        email: matchedExt.email.trim().toLowerCase(),
      };
    }
  }

  if (email) {
    const matchedStaff = appData.staff.find(
      (s) => s.email?.trim().toLowerCase() === email,
    );
    if (matchedStaff) {
      return {
        staffId: matchedStaff.id,
        staffName: matchedStaff.name,
        email: matchedStaff.email?.trim().toLowerCase() || email,
      };
    }
    const matchedExt = (appData.externalSubscribers || []).find(
      (e) => e.email.trim().toLowerCase() === email,
    );
    if (matchedExt) {
      return {
        staffId: matchedExt.id,
        staffName: matchedExt.name,
        email: matchedExt.email.trim().toLowerCase(),
      };
    }
  }

  if (user) {
    return {
      staffId: user.email?.toLowerCase() || "current-user",
      staffName: user.name || user.email || "Người dùng NurseFlow",
      email: user.email?.toLowerCase() || "",
    };
  }

  return null;
}

export async function GET(request: Request) {
  try {
    const actor = await resolvePushActor(request);
    if (!actor) {
      return NextResponse.json(
        { ok: false, error: "Chưa xác thực người dùng." },
        { status: 401 },
      );
    }

    const subscriptions = await listWebPushSubscriptions();
    const myEndpoints = subscriptions
      .filter(
        (s) =>
          s.staffId === actor.staffId ||
          (actor.email && s.email.trim().toLowerCase() === actor.email),
      )
      .map((s) => s.endpoint);

    return NextResponse.json({
      ok: true,
      configured: isWebPushConfigured(),
      vapidPublicKey: getVapidPublicKey(),
      subscribedCount: myEndpoints.length,
      endpoints: myEndpoints,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể kiểm tra trạng thái thông báo.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const actor = await resolvePushActor(request);
    if (!actor) {
      return NextResponse.json(
        { ok: false, error: "Chưa xác thực người dùng." },
        { status: 401 },
      );
    }

    if (!isWebPushConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Hệ thống chưa cấu hình khóa VAPID để bật Web Push.",
        },
        { status: 503 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      subscription?: {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
    };

    const sub = body.subscription;
    if (
      !sub ||
      typeof sub.endpoint !== "string" ||
      !sub.endpoint.startsWith("https://") ||
      !sub.keys?.p256dh ||
      !sub.keys?.auth
    ) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu PushSubscription không hợp lệ." },
        { status: 400 },
      );
    }

    const saved = await upsertWebPushSubscription({
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      staffId: actor.staffId,
      staffName: actor.staffName,
      email: actor.email,
      userAgent: request.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({
      ok: true,
      message: "Đã bật thông báo nhắc khảo sát vào 20:00 Chủ Nhật hàng tuần trên thiết bị này.",
      endpoint: saved.endpoint,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể lưu đăng ký thông báo.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await resolvePushActor(request);
    if (!actor) {
      return NextResponse.json(
        { ok: false, error: "Chưa xác thực người dùng." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { endpoint?: string };
    if (!body.endpoint || typeof body.endpoint !== "string") {
      return NextResponse.json(
        { ok: false, error: "Thiếu endpoint cần hủy đăng ký." },
        { status: 400 },
      );
    }

    await removeWebPushSubscription(body.endpoint);
    return NextResponse.json({
      ok: true,
      message: "Đã tắt thông báo nhắc khảo sát trên thiết bị này.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể tắt thông báo.",
      },
      { status: 500 },
    );
  }
}
