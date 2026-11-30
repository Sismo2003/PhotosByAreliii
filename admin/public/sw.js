// Studio's service worker (docs/notificaciones.md): shows the push notifications and opens the
// right screen when one is tapped. No caching: the admin always loads from the network.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const adminWindows = async () => {
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return all.filter((c) => c.url.startsWith(self.registration.scope));
};

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    /* not ours: still show something, browsers require it */
  }
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(data.title || "Studio", {
        body: data.body || "",
        tag: data.tag,
        icon: new URL("icon-192.png", self.registration.scope).href,
        data: { path: data.path || "/" },
      });
      // An open admin refreshes its lists right away.
      (await adminWindows()).forEach((c) => c.postMessage({ type: "pba:push" }));
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path || "/"; // inside the admin: "/mail/inbox/42"
  event.waitUntil(
    (async () => {
      const open = await adminWindows();
      const target = open.find((c) => c.focused) ?? open[0];
      if (!target) return self.clients.openWindow(new URL(path.slice(1), self.registration.scope).href);
      await target.focus();
      target.postMessage({ type: "pba:navigate", path }); // the app navigates without reloading
    })(),
  );
});
