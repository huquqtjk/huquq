// public/ → версияи насбшаванда (PWA): node tools/site.mjs <папкаи web>
import fs from 'fs';import path from 'path';import {createHash} from 'crypto';
const out=process.argv[2],T='tools/site/';fs.rmSync(out,{recursive:true,force:true});fs.cpSync('public',out,{recursive:true});
for(const f of fs.readdirSync(T))if(f!=='sw.js')fs.cpSync(T+f,path.join(out,f),{recursive:true});
let h=fs.readFileSync('public/index.html','utf8');h=h.replace('</title>',`</title>
<meta name="description" content="Омӯзгори Доно: мактаби рақамии тоҷикӣ барои синфҳои 1–11 бо муаллими виртуалӣ.">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Омӯзгори Доно"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="format-detection" content="telephone=no">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/png" href="icons/icon-64.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png">`).replace('</body>',`<script>if('serviceWorker'in navigator&&location.protocol==='https:'&&!/appassets/.test(location.host))addEventListener('load',function(){navigator.serviceWorker.register('sw.js').then(function(){return navigator.serviceWorker.ready}).then(function(r){r.active&&r.active.postMessage('ensure')}).catch(function(){})});</script></body>`).replace(/<meta name="claude:search"[^>]*>\n?/,'');
fs.writeFileSync(out+'/index.html',h);
const L=[];const w=d=>{for(const f of fs.readdirSync(path.join(out,d))){const p=path.posix.join(d,f);if(fs.statSync(path.join(out,p)).isDirectory())w(p);else if(!/^(sw\.js|download\.html|qr\/)/.test(p))L.push(p)}};w('');L.sort();
const H=createHash('sha256');for(const f of L)H.update(f).update(fs.readFileSync(path.join(out,f)));
fs.writeFileSync(out+'/sw.js',fs.readFileSync(T+'sw.js','utf8').replace('__V__',H.digest('hex').slice(0,10)).replace('__FILES__',JSON.stringify(['./',...L.map(x=>'./'+x)])));console.log(L.length,'files')
