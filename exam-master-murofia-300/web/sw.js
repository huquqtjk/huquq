// EXAM MASTER: Мурофиаи маданӣ (1–300) – service worker: барнома пурра дар дастгоҳ нигоҳ дошта мешавад ва бе интернет кор мекунад.
// Маълумоти корбар дар IndexedDB аст: навсозии барнома ба он дахл намекунад.
// Ҳангоми ҳар тағйири файлҳо рақами версияро зиёд кунед.
const CACHE = 'em-murofia300-cfdc79d307';
const FILES = ['./', './index.html', './app.css', './manifest.webmanifest', './data/murofia-1-300.js',
  './js/util.js', './js/store.js', './js/import.js', './js/charts.js', './js/run.js', './js/ui.js', './js/admin.js', './js/app.js',
  './icons/icon-64.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/logo-360.webp',
  './vendor/pdf.min.js', './vendor/pdf.worker.min.js'];
const fresh = u => new Request(u, { cache: 'reload' });
async function ensure() {
  const c = await caches.open(CACHE); let n = 0;
  for (const u of FILES) if (!(await c.match(u))) { const r = await fetch(fresh(u)); if (!r.ok) throw new Error(u); await c.put(u, r); n++; }
  return n;
}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('em-murofia300-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'ensure') e.waitUntil(ensure().then(() => e.source && e.source.postMessage('updated')).catch(() => {})); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  if (page && /download\.html$/.test(u.pathname)) return;           // саҳифаи насб ҳамеша аз шабака
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request).catch(async () => page ? (await caches.open(CACHE)).match('./index.html') : Response.error())));
});
