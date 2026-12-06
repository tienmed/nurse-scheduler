/**
 * [QWEN3] Service Worker PWA NurseFlow — Xử lý thông báo đẩy Web Push nhắc khảo sát cuối tuần.
 */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "NurseFlow • Nhắc khảo sát cuối tuần",
    body: "Bạn còn bài khảo sát năng lực tuần này chưa hoàn thành. Chạm để mở nhanh trên điện thoại.",
    url: "/phat-trien",
    tag: "nurseflow-survey-reminder",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...(parsed && typeof parsed === "object" ? parsed : {}),
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || "/icons/icon-192.png",
    badge: payload.badge || "/icons/icon-192.png",
    tag: payload.tag || "nurseflow-survey-reminder",
    renotify: true,
    vibrate: [180, 80, 180],
    data: {
      url: payload.url || "/phat-trien",
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    "/phat-trien";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      const absoluteTarget = new URL(targetUrl, self.location.origin).href;
      for (const client of windowClients) {
        if (client.url === absoluteTarget && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteTarget);
      }
      return undefined;
    }),
  );
});
