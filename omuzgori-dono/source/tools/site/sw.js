// Омӯзгори Доно: service worker. Барнома пурра дар дастгоҳ нигоҳ дошта мешавад ва бе интернет кор мекунад.
// Пешрафти хонанда дар localStorage ва IndexedDB аст, навсозӣ ба он дахл намекунад. Рақами версия худкор ҳисоб мешавад.
const CACHE='omuzgori-dono-__V__',FILES=__FILES__;
const get=async(c,u)=>{const r=await fetch(new Request(u,{cache:'reload'}));if(!r.ok)throw new Error(u);await c.put(u,r)};
const core=FILES.filter(f=>!/voice\/|pdf\./.test(f));
async function ensure(){const c=await caches.open(CACHE);for(const u of FILES)if(!(await c.match(u)))await get(c,u)}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(core.map(u=>get(c,u)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('omuzgori-dono-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='ensure')e.waitUntil(ensure().catch(()=>{}))});
// Safari аудиоро қисм-қисм (Range) мепурсад: аз кеш ҷавоби 206 месозем
async function part(req,res){const m=/bytes=(\d+)-(\d*)/.exec(req.headers.get('range')||'');if(!m)return res;const b=await res.arrayBuffer(),s=+m[1],n=m[2]?Math.min(+m[2],b.byteLength-1):b.byteLength-1;if(s>=b.byteLength)return new Response('',{status:416,headers:{'Content-Range':`bytes */${b.byteLength}`}});
 return new Response(b.slice(s,n+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${s}-${n}/${b.byteLength}`,'Content-Length':String(n-s+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;const page=e.request.mode==='navigate';if(/\/(download\.html|qr\/.*)$/.test(u.pathname))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(e.request.url.split(/[?#]/)[0],{ignoreVary:true});if(hit)return part(e.request,hit);try{return await fetch(e.request)}catch{return page?(await c.match('./index.html'))||Response.error():Response.error()}})())});
