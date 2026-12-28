// Toshi Bot service worker v3.15 rev E (28-12-2026: red number on the app icon = Haan cards + 🔴 problems) — was v3.10 rev A (04-12-2026): shows the app's own notifications; tap opens that bot's chat.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Toshi Bot', body: e.data ? e.data.text() : '' }; }
  if (typeof d.badge === 'number' && self.navigator && self.navigator.setAppBadge) { try { d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge(); } catch {} }
  e.waitUntil(self.registration.showNotification(d.title || 'Toshi Bot', {
    body: d.body || '', icon: d.icon || '/icon-180.png', badge: '/icon-180.png', tag: d.tag || 'toshi', renotify: true,
    requireInteraction: !!d.urgent, data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { try { await c.focus(); c.postMessage({ open: url }); return; } catch {} }
    await self.clients.openWindow(url);
  })());
});
