// Offline copy of the web version. tool/build_site.py fills in the list of
// files and a version made from their contents. Grades are kept in IndexedDB,
// so an update never touches them.
const VERSION = 'mygpa-0d2e1529e7fb';
const FILES = [
  "./",
  "assets/AssetManifest.bin",
  "assets/AssetManifest.bin.json",
  "assets/AssetManifest.json",
  "assets/FontManifest.json",
  "assets/NOTICES",
  "assets/assets/fonts/FiraSans-Medium.ttf",
  "assets/assets/fonts/FiraSans-Regular.ttf",
  "assets/assets/fonts/FiraSans-SemiBold.ttf",
  "assets/assets/fonts/Montserrat-Bold.ttf",
  "assets/assets/fonts/Montserrat-SemiBold.ttf",
  "assets/assets/images/emblem.png",
  "assets/fonts/MaterialIcons-Regular.otf",
  "assets/shaders/ink_sparkle.frag",
  "canvaskit/canvaskit.js",
  "canvaskit/canvaskit.wasm",
  "flutter_bootstrap.js",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-64.png",
  "icons/maskable-512.png",
  "index.html",
  "main.dart.js",
  "manifest.webmanifest",
  "sqlite3.wasm",
  "start.js",
  "version.json"
];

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
