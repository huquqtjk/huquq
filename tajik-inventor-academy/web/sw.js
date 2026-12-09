/* TAJIK INVENTOR ACADEMY — Service Worker (худкор сохта шудааст: tools/build_sw.py)
   Ҳамаи файлҳо ҳангоми насб ба кэш гирифта мешаванд → барнома пурра бе интернет кор мекунад. */
const CACHE = 'tia-76ca48137c';
const FILES = [
  './',
  './css/app.css',
  './download.html',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-32.png',
  './icons/icon-512.png',
  './icons/icon-64.png',
  './icons/icon-maskable-512.png',
  './icons/logo-640.jpg',
  './index.html',
  './js/app.js',
  './js/data/calcs.js',
  './js/data/code-course.js',
  './js/data/core.js',
  './js/data/dict.js',
  './js/data/extra.js',
  './js/data/lessons.js',
  './js/data/projects-a.js',
  './js/data/projects-b.js',
  './js/data/projects-c.js',
  './js/figs.js',
  './js/i18n.js',
  './js/lab.js',
  './js/store.js',
  './js/svg.js',
  './manifest.webmanifest',
  './qr/qr_android.png',
  './qr/qr_download.png',
  './qr/qr_iphone.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tia-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
