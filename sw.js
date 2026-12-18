// 漁港海產店 service worker：頁面走網路優先，音樂與音效快取起來
const C = "seaside-v4", M = "seaside-media";
const CORE = ["./", "index.html", "account.js", "push.js", "firebase-config.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())) });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/\/(music|snd)\//.test(u.pathname)) {
    e.respondWith(caches.open(M).then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r }));
    return;
  }
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)) } return r }).catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
});

// 推播通知：GitHub Actions 透過 Firebase Cloud Messaging 送來的訊息（data 裡有 title / body / tag / url）
self.addEventListener("push", e => {
  let p = {}; try { p = e.data ? e.data.json() : {} } catch (x) { p = { data: { body: e.data && e.data.text() } } }
  const d = p.data || {}, n = p.notification || {};
  const title = d.title || n.title || "漁港海產店";
  const opt = { body: d.body || n.body || "", icon: "icons/icon-192.png", badge: "icons/badge-96.png", tag: d.tag || n.tag || "seaside", renotify: !!(d.tag || n.tag), data: { url: d.url || "./" }, lang: "zh-TW" };
  e.waitUntil(self.registration.showNotification(title, opt));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && "focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
