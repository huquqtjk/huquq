// MY LIFE OS — service worker: барнома бе интернет кушода мешавад.
// Маълумоти шумо дар IndexedDB-и телефон аст, на дар кэш — навсозии барнома ба он дахл намекунад.
const CACHE = 'mylifeos-v2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const OPTIONAL = ['./download.html', './vendor/fonts.css', './vendor/xlsx.full.min.js', './vendor/html2canvas.min.js', './vendor/jspdf.umd.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() => Promise.all(OPTIONAL.map(u => c.add(u).catch(() => {}))))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mylifeos-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !fonts) return;
  if (u.pathname.includes('/api/') || u.pathname.includes('/admin')) return;
  // Аз кэш фавран, дар замина навсозӣ (stale-while-revalidate)
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; })
      .catch(() => hit || (req.mode === 'navigate' ? c.match('./index.html') : undefined));
    return hit || net;
  })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
