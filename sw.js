// Mina HQ notification helper. It only shows notifications; it doesn't cache pages,
// so new uploads to GitHub show up right away.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) { data = { title: "Mina HQ", body: event.data ? event.data.text() : "" }; }
  const title = data.title || "Mina HQ";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    tag: data.tag || undefined,
    icon: "icon-192.png",
    badge: "icon-192.png",
    data: { url: data.url || "./" }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "./", self.registration.scope).href;
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of list) {
      if (client.url.startsWith(self.registration.scope)) {
        try { await client.navigate(url); } catch (_) { /* cross-origin or not allowed */ }
        return client.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});
