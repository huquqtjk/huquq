#!/usr/bin/env python3
"""Сохтани sw.js: рӯйхати ҳамаи файлҳои web/ барои кэши бе интернет (offline first)."""
import hashlib, os, sys
web = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
files, h = [], hashlib.sha256()
for root, _, names in os.walk(web):
    for n in sorted(names):
        p = os.path.join(root, n); rel = os.path.relpath(p, web).replace(os.sep, '/')
        if rel in ('sw.js',) or n.startswith('.'):
            continue
        files.append(rel)
        with open(p, 'rb') as f: h.update(rel.encode()); h.update(f.read())
files.sort()
ver = h.hexdigest()[:10]
lst = ',\n  '.join("'./" + f + "'" for f in files)
sw = f"""/* TAJIK INVENTOR ACADEMY — Service Worker (худкор сохта шудааст: tools/build_sw.py)
   Ҳамаи файлҳо ҳангоми насб ба кэш гирифта мешаванд → барнома пурра бе интернет кор мекунад. */
const CACHE = 'tia-{ver}';
const FILES = [
  './',
  {lst}
];
self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', (e) => {{
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tia-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', (e) => {{
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((r) => r || fetch(e.request).then((res) => {{
    if (res.ok) {{ const cp = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); }}
    return res;
  }}).catch(() => caches.match('./index.html'))));
}});
"""
open(os.path.join(web, 'sw.js'), 'w', encoding='utf-8').write(sw)
print(f'sw.js: {len(files)} файл, версия {ver}')
