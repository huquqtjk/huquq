/* TJ LAW UNIVERSITY — Service Worker: кор дар ҳолати офлайн.
 *  - Саҳифаҳо ва файлҳои статикӣ: stale-while-revalidate
 *  - GET-дархостҳои API (бе маълумоти шахсии ҳассос): network-first бо захираи офлайн
 *  - Аудио, PDF ва дархостҳои тағйирдиҳанда кэш намешаванд
 */
const VERSION = "tjlaw-v1";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const API = `${VERSION}-api`;
const PRECACHE = ["/", "/offline.html", "/logo.png", "/manifest.webmanifest", "/icons/icon-192.png", "/schedule", "/legislation", "/languages"];

// Маълумоте, ки дар дастгоҳ нигоҳ дошта намешавад (шахсӣ ё муваққатӣ)
const NO_CACHE_API = [/\/api\/v1\/auth\//, /\/attempts\//, /\/media-url\//, /\/files\//, /\/read\//, /\/stream\//, /\/download\//, /\/ai\//, /\/students\//, /\/core\/notifications\//, /\/audit-logs\//];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  // Ҳангоми баромад аз ҳисоб захираи API тоза мешавад
  if (e.data === "clear-api-cache") caches.delete(API);
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has("range")) return;

  if (url.pathname.startsWith("/api/")) {
    if (NO_CACHE_API.some((r) => r.test(url.pathname))) return;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(API).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || new Response(JSON.stringify({ detail: "Офлайн: маълумот дар захира нест." }), { status: 503, headers: { "Content-Type": "application/json" } }))),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|woff2?|css|js|mjs|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC).then(async (c) => {
        const hit = await c.match(req);
        const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); return res; })
        .catch(async () => (await caches.match(req)) || (await caches.match("/offline.html"))),
    );
  }
});
