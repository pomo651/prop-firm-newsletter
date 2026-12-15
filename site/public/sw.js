// BLA-32: minimal push service worker. Receives a Web Push event (sent by
// dispatch-alerts via lib/push/send.ts) and shows an OS-level notification --
// this fires even when no tab is open, which is the whole point of Web
// Push over an in-app toast (ADR-0005).
//
// Payload shape sent by the server (lib/push/types.ts's NotificationPayload):
// { title: string, body: string, url?: string }
// The old clock (/hidden/clock) always sets title and url. Trading Desk check-ins
// (WORK-9, app/api/desk/check-ins) also send tag (a newer check-in replaces the
// older one) and actions ("Still working", answered right from the notification
// where the browser shows buttons; Chrome does, Safari and iPhone don't).
// The fallbacks are Trading Desk's since the site became Trading Desk (2026-11-11).

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { title: "Trading Desk", body: event.data.text() };
    }
  }

  const title = payload.title || "Trading Desk";
  const options = {
    body: payload.body || "",
    data: { url: payload.url || "/desk/office" },
  };
  if (payload.tag) {
    options.tag = payload.tag;
    options.renotify = true;
  }
  if (Array.isArray(payload.actions)) options.actions = payload.actions;

  event.waitUntil(self.registration.showNotification(title, options));
});

// Clicking the notification focuses an existing tab if one is open, else
// opens a new one at the URL the push payload pointed at.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/desk/office";

  // "Still working" on a check-in: answer without opening the app; open it if that fails.
  if (event.action === "still-working") {
    event.waitUntil(
      fetch("/api/desk/still-working", { method: "POST", credentials: "include" })
        .then((res) => (res.ok ? undefined : self.clients.openWindow(url)))
        .catch(() => self.clients.openWindow(url)),
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
