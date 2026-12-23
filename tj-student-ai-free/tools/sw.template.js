// Service Worker: барнома пас аз кушодани аввал пурра бе интернет кор мекунад
const V='__V__',CORE=__CORE__,C='tj-core-'+V,X='tj-engine-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('tj-core-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Барномаҳои дигари ҳамин суроға метавонанд кэшро тоза кунанд: файлҳои гумшударо аз нав мегирад
let healing;const heal=()=>healing??=(async()=>{const c=await caches.open(C);for(const u of CORE)if(!await c.match(u))try{await c.add(new Request(u,{cache:'reload'}))}catch{}})().finally(()=>{healing=undefined});
self.addEventListener('message',e=>{if(e.data==='heal')e.waitUntil(heal())});
// COOP/COEP: AI-и маҳаллӣ чанд ядрои просессорро истифода барад
const iso=r=>{if(!r||r.status===0||r.type==='opaque')return r;const h=new Headers(r.headers);h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');h.set('Cross-Origin-Resource-Policy','same-origin');return new Response(r.status===204||r.status===304?null:r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('/download.html')||u.pathname.includes('/qr/'))return;e.respondWith((async()=>{
  const nav=q.mode==='navigate';if(nav)e.waitUntil(heal());const own=await caches.open(C),eng=await caches.open(X);const k=nav?'./index.html':q;const hit=await own.match(k,{ignoreSearch:true})||await eng.match(k,{ignoreSearch:true});if(hit)return iso(hit);
  const r=await fetch(q);if(r.ok&&r.status===200&&/\.(wasm|dic|aff|png)$/.test(u.pathname)){const c=eng;try{await c.put(q,r.clone())}catch{}}return iso(r)})().catch(()=>new Response('offline',{status:503})))});
