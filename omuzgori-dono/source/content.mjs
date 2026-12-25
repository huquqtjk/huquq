import fs from 'fs';const o={};let n=0;
for(const f of fs.readdirSync('content').filter(x=>x.endsWith('.txt'))){const k=f.slice(0,-4);o[k]=fs.readFileSync('content/'+f,'utf8').trim().split('\n').map((l,i)=>{n++;const p=l.split('#');const h=p[0].split('|');if(h.length!==3)console.log('HEAD',f,i+1);if(!h[2].includes('@')){if(p.length===1&&h[2].includes('^'))return l;if(p.length!==4)console.log('PARTS',f,i+1,p.length);
 for(const q of (p[3]||'').split(';')){const e=q.lastIndexOf('?=');const a=e>0?q.slice(e+2).split('/'):[];if(e<0||a.length!==3||new Set(a).size!==3)console.log('Q',f,i+1,q)}
 const s=(p[1]||'').split(/(?<=[\p{L}\d»)%]{2}[.!?])\s+/u);if(s.length<2)console.log('FEW',f,i+1);for(const x of s)if(x.length<12||!/[.!?]$/.test(x))console.log('SENT',f,i+1,x);
 const b=l.match(/[a-zA-Z]*[а-яӣӯқғҳҷ][a-zA-Z]+[а-я]*/g);if(b)console.log('MIX',f,i+1,b)}return l})}
fs.writeFileSync('src/content.json',JSON.stringify(o));console.log(n);
