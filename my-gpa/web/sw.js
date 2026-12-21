// Offline copy of the web version. tool/build_site.py fills in the list of
// files and a version made from their contents. Grades are kept in IndexedDB,
// so an update never touches them.
const VERSION = 'mygpa-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Other apps share this address, so only our own old copies are removed.
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('mygpa-') && k !== VERSION).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  const isPage = event.request.mode === 'navigate';
  // The install page always comes fresh from the network.
  if (isPage && url.pathname.endsWith('/download.html')) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(event.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(event.request);
    } catch (error) {
      if (isPage) return cache.match('index.html');
      throw error;
    }
  })());
});
