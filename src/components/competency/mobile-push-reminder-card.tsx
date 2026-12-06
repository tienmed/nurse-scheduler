"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
  Smartphone,
} from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

type PushUiStatus =
  | "loading"
  | "unsupported"
  | "ios_browser_only"
  | "not_configured"
  | "denied"
  | "ready"
  | "subscribed";

/**
 * [QWEN3] Thẻ bật/tắt PWA Web Push nhắc khảo sát lúc 20:00 Chủ Nhật trên điện thoại cá nhân.
 * - Tự nhận diện iPhone/iOS mở trên Safari thường để hướng dẫn Thêm vào Màn hình chính.
 * - Hoạt động với cả đăng nhập Google lẫn đường dẫn mã hóa (?t=...).
 */
export function MobilePushReminderCard({ accessToken }: { accessToken?: string } = {}) {
  const [status, setStatus] = useState<PushUiStatus>("loading");
  const [vapidPublicKey, setVapidPublicKey] = useState<string>("");
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const subscribeUrl = accessToken
    ? `/api/push/subscribe?t=${encodeURIComponent(accessToken)}`
    : "/api/push/subscribe";
  const testUrl = accessToken
    ? `/api/push/test?t=${encodeURIComponent(accessToken)}`
    : "/api/push/test";

  useEffect(() => {
    let active = true;

    async function init() {
      if (typeof window === "undefined") return;

      const ua = window.navigator.userAgent || "";
      const isIos = /iPad|iPhone|iPod/i.test(ua);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)")?.matches ||
        Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);

      if (isIos && !isStandalone) {
        if (active) setStatus("ios_browser_only");
        return;
      }

      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (active) setStatus("unsupported");
        return;
      }

      try {
        const res = await fetch(subscribeUrl, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!active) return;

        if (!res.ok || !json.ok || !json.configured || !json.vapidPublicKey) {
          setStatus("not_configured");
          return;
        }

        setVapidPublicKey(String(json.vapidPublicKey));

        if (Notification.permission === "denied") {
          setStatus("denied");
          return;
        }

        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const existingSub = await reg.pushManager.getSubscription();
        if (!active) return;

        if (existingSub && Array.isArray(json.endpoints) && json.endpoints.includes(existingSub.endpoint)) {
          setCurrentEndpoint(existingSub.endpoint);
          setStatus("subscribed");
        } else {
          setCurrentEndpoint(existingSub?.endpoint || null);
          setStatus("ready");
        }
      } catch {
        if (active) setStatus("not_configured");
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [subscribeUrl]);

  async function handleEnablePush() {
    if (!vapidPublicKey) return;
    setBusy(true);
    setFeedback(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "ready");
        setFeedback({
          type: "err",
          text: "Bạn chưa cấp quyền hiển thị thông báo trên thiết bị này.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const subJson = sub.toJSON();
      const res = await fetch(subscribeUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subJson }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể đăng ký thông báo.");
      }

      setCurrentEndpoint(sub.endpoint);
      setStatus("subscribed");
      setFeedback({
        type: "ok",
        text: "Đã bật! Điện thoại sẽ tự nhắc vào 20:00 Chủ Nhật nếu bạn còn bài khảo sát chưa làm.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể bật thông báo lúc này.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisablePush() {
    setBusy(true);
    setFeedback(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      const endpoint = sub?.endpoint || currentEndpoint;

      if (sub) {
        await sub.unsubscribe().catch(() => undefined);
      }

      if (endpoint) {
        await fetch(subscribeUrl, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
      }

      setCurrentEndpoint(null);
      setStatus("ready");
      setFeedback({
        type: "ok",
        text: "Đã tắt thông báo nhắc khảo sát trên thiết bị này.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể tắt thông báo.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSendTestPush() {
    if (!currentEndpoint) return;
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch(testUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: currentEndpoint }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể gửi thông báo thử.");
      }
      setFeedback({
        type: "ok",
        text: "Đã gửi thông báo thử! Kiểm tra thanh thông báo trên điện thoại của bạn.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi gửi thông báo thử.",
      });
    } finally {
      setTesting(false);
    }
  }

  if (status === "loading" || status === "not_configured") {
    return null;
  }

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
              status === "subscribed"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-teal-50 text-teal-700 border border-teal-100"
            }`}
          >
            {status === "subscribed" ? (
              <BellRing className="h-4 w-4" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900">
              Nhắc khảo sát lúc 20:00 Chủ Nhật
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Chỉ hiện thông báo trực tiếp trên điện thoại khi bạn còn bài khảo sát tuần chưa làm
              (không gửi thêm email).
            </p>
          </div>
        </div>

        {status === "subscribed" && (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            Đang bật
          </span>
        )}
      </div>

      {status === "ios_browser_only" && (
        <div className="rounded-2xl border border-teal-100 bg-teal-50/70 p-3.5 text-xs text-teal-950 space-y-1.5">
          <p className="font-semibold flex items-center gap-1.5 text-teal-800">
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            Hướng dẫn 2 bước để bật thông báo trên iPhone:
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-teal-900/90 leading-relaxed">
            <li>
              Bấm nút <strong>Chia sẻ (Share)</strong> ở thanh dưới Safari → chọn{" "}
              <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
            </li>
            <li>
              Mở lại biểu tượng <strong>NurseFlow</strong> vừa tạo trên màn hình chính rồi bấm{" "}
              <strong>Bật thông báo</strong>.
            </li>
          </ol>
        </div>
      )}

      {status === "unsupported" && (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Trình duyệt trên thiết bị này chưa hỗ trợ Web Push Notification. Hãy mở bằng Chrome/Edge
          (Android) hoặc cài ra Màn hình chính từ Safari (iOS 16.4+).
        </p>
      )}

      {status === "denied" && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 leading-relaxed">
          Quyền thông báo đang bị chặn trên trình duyệt. Hãy vào{" "}
          <strong>Cài đặt trình duyệt / Cài đặt điện thoại → Thông báo → NurseFlow</strong> để cho
          phép, rồi tải lại trang.
        </p>
      )}

      {status === "ready" && (
        <button
          type="button"
          disabled={busy}
          onClick={handleEnablePush}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm shadow-teal-600/20 hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang kích hoạt thông báo...
            </>
          ) : (
            <>
              <Bell className="h-4 w-4" />
              Bật thông báo trên điện thoại này
            </>
          )}
        </button>
      )}

      {status === "subscribed" && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={testing || busy}
            onClick={handleSendTestPush}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/80 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100/80 disabled:opacity-50 transition cursor-pointer"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Gửi thử thông báo ngay
          </button>
          <button
            type="button"
            disabled={busy || testing}
            onClick={handleDisablePush}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
          >
            <BellOff className="h-3.5 w-3.5" />
            Tắt thông báo
          </button>
        </div>
      )}

      {feedback && (
        <p
          className={`rounded-xl px-3 py-2 text-xs font-medium leading-relaxed ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
              : "bg-rose-50 text-rose-700 border border-rose-200/80"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
