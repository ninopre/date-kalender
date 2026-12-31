self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.title || "Date-Kalender", { body: m.body || "Es gibt etwas Neues.", tag: m.tag, renotify: !!m.tag, icon: "./pfirsich-192.png" }),
    self.clients.matchAll({ type: "window" }).then((l) => l.forEach((c) => c.postMessage("neu"))),
  ]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow("./"))));
});
// Immer zuerst nach der neuesten Version fragen, damit Änderungen sofort ankommen.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).catch(() => fetch(r)));
});
