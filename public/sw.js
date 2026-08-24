/* KUBIFO PWA Service Worker V1 */

const CACHE_NAME = "kubifo-shell-v1";
const FALLBACK_URL = "/";

self.addEventListener("install", (event) => {
  self.skipWaiting();

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll([
          FALLBACK_URL,
          "/icons/kubifo-192.png",
          "/icons/kubifo-512.png",
        ]),
      )
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key !== CACHE_NAME)
              .map((key) => caches.delete(key)),
          ),
        ),
    ]),
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "KUBIFO",
    body: "Yeni bir bildiriminiz var.",
    href: "/bildirimler",
    tag: "kubifo-notification",
  };

  if (event.data) {
    try {
      payload = {
        ...payload,
        ...event.data.json(),
      };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/kubifo-192.png",
      badge: "/icons/kubifo-192.png",
      tag: payload.tag,
      data: {
        href: payload.href || "/bildirimler",
      },
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl =
    event.notification.data?.href || "/bildirimler";

  event.waitUntil(
    self.clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then(async (clients) => {
        for (const client of clients) {
          if ("focus" in client) {
            await client.focus();

            if ("navigate" in client) {
              await client.navigate(targetUrl);
            }

            return;
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});