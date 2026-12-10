import { NextResponse } from "next/server";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import {
  listWebPushSubscriptions,
  pruneWebPushSubscriptions,
} from "@/lib/push-subscription-store";
import {
  isWebPushConfigured,
  sendWebPushToSubscription,
} from "@/lib/push-service";
import { getUserContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const tokenRaw = reqUrl.searchParams.get("t");
    const tokenPayload = verifyCompetencyAccessToken(tokenRaw);
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });

    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json(
        { ok: false, error: "Chưa xác thực người dùng." },
        { status: 401 },
      );
    }

    if (!isWebPushConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Chưa cấu hình khóa VAPID trên máy chủ." },
        { status: 503 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { endpoint?: string };
    const endpoint = body.endpoint?.trim();
    if (!endpoint) {
      return NextResponse.json(
        { ok: false, error: "Thiếu thông tin thiết bị để gửi thử thông báo." },
        { status: 400 },
      );
    }

    const subs = await listWebPushSubscriptions();
    const targetSub = subs.find((s) => s.endpoint === endpoint);
    if (!targetSub) {
      return NextResponse.json(
        {
          ok: false,
          error: "Thiết bị chưa được đăng ký nhận thông báo. Hãy bấm Bật thông báo trước.",
        },
        { status: 404 },
      );
    }

    const targetUrl = tokenRaw
      ? `/phat-trien?t=${encodeURIComponent(tokenRaw)}`
      : "/phat-trien";

    const outcome = await sendWebPushToSubscription(targetSub, {
      title: "NurseFlow • Kiểm tra thông báo thành công",
      body: "Điện thoại của bạn đã sẵn sàng nhận lời nhắc khảo sát lúc 20:00 Chủ Nhật khi còn bài chưa làm.",
      url: targetUrl,
      tag: "nurseflow-push-test",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
    });

    if (!outcome.ok) {
      if (outcome.gone) {
        await pruneWebPushSubscriptions([endpoint]);
      }
      return NextResponse.json(
        {
          ok: false,
          error: outcome.gone
            ? "Đăng ký thông báo trên thiết bị đã hết hạn. Vui lòng bật lại."
            : outcome.error || "Không thể gửi thông báo thử.",
        },
        { status: outcome.gone ? 410 : 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Đã gửi thông báo thử tới điện thoại của bạn.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Lỗi gửi thông báo thử.",
      },
      { status: 500 },
    );
  }
}
