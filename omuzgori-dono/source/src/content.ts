// Дарсҳои тайёр: ҳар мавзӯъ як сатр. Сохтор: §|саҳифа|ном # ҷумлаҳо # сатрҳои тахта # савол?=дуруст/нодуруст/нодуруст
import C from './content.json';
import type { Lesson, Q, Step } from './lessons';
const D=C as unknown as Record<string,string[]>;
export const lines=(g:number,s:string)=>D[`${g}-${s}`];
const sent=(t:string)=>t.split(/(?<=[\p{L}\d»)%]{2}[.!?])\s+/u).map(x=>x.trim()).filter(Boolean);
const bl=(x:string)=>/^([#>=~-] |@)/.test(x)?x:(/→|⇄/.test(x)||/^[\w()₀-₉²³· +×·:]+ = /.test(x)?'= ':'- ')+x;
const sh=<T,>(a:T[])=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const part=(l:string)=>{const p=l.split('#');return{t:(p[0].split('|')[2]||'').split(/[\^@]/)[0],s:sent(p[1]||''),b:(p[2]||'').split(';').filter(Boolean),q:(p[3]||'').split(';').filter(x=>x.includes('?='))}};
export function build(g:number,s:string,i:number):Lesson|null{const L=lines(g,s),l=L?.[i];if(!l||l.split('#').length<4)return null;const p=part(l);
 const qs:Q[]=p.q.map(x=>{const e=x.lastIndexOf('?='),a=x.slice(e+2).split('/');return{q:x.slice(0,e+1),o:a,a:0,why:`Ҷавоби дуруст: ${a[0]}.`}});
 const facts=p.b.filter(x=>/ — |: /.test(x)&&!/^[@~]/.test(x)&&x.length<60),oth=L.map((x,j)=>j===i||x.split('#').length<4?null:part(x)).filter(Boolean).flatMap(x=>x!.b.filter(y=>/ — |: /.test(y)&&!/^[@~]/.test(y)&&y.length<60&&!p.b.includes(y)));
 if(oth.length>=2)sh(facts).slice(0,5-qs.length).forEach(f=>qs.push({q:`Кадом маълумот ба мавзӯи «${p.t}» дахл дорад?`,o:[f,...sh(oth).slice(0,2)],a:0,why:`Дар ин дарс омӯхтем: ${f}.`}));
 const h=Math.ceil(p.s.length/2),k=Math.ceil(p.b.length/2),B=p.b.map(bl);const steps:Step[]=[{say:p.s.slice(0,h),board:['# '+p.t,...B.slice(0,k)]},{say:p.s.slice(h),board:B.slice(k).length?B.slice(k):B.slice(-1)}];
 const alt:Step={say:['Мавзӯъро бо саволу ҷавоб такрор мекунем.',...p.q.flatMap(x=>{const e=x.lastIndexOf('?=');return[x.slice(0,e+1),`Ҷавоб: ${x.slice(e+2).split('/')[0]}.`]})],board:['# Савол ва ҷавоб',...p.q.flatMap(x=>{const e=x.lastIndexOf('?=');return['- '+x.slice(0,e+1),'~ ['+x.slice(e+2).split('/')[0]+']']})]};
 return{id:'c',g,s,t:p.t,steps,alt,quiz:qs}}
export const COUNT=Object.values(D).reduce((a,x)=>a+x.filter(l=>l.split("#").length>3).length,0);

// Тоза кардани матн: аломатҳои markdown, HTML, LaTeX, ҳарфҳои лотинӣ дар дохили калимаи кириллӣ, эмоҷӣ ва ғ.
const LK:Record<string,string>={a:'а',e:'е',o:'о',p:'р',c:'с',x:'х',y:'у',A:'А',B:'В',E:'Е',K:'К',M:'М',H:'Н',O:'О',P:'Р',C:'С',T:'Т',X:'Х',i:'и',h:'ҳ',j:'ҷ'};
export function clean(t:string){let s=t.normalize('NFC').replace(/и\u0304/g,'ӣ').replace(/у\u0304/g,'ӯ').replace(/<\/?[a-z][^>]*>/gi,'').replace(/&(nbsp|amp|quot|lt|gt);/g,' ');
 s=s.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g,'$1/$2').replace(/\\(cdot|times)/g,'·').replace(/\\[a-zA-Z]+/g,'').replace(/([A-Za-z)])_\{?(\d+)\}?/g,(_,a,b)=>a+[...b].map(c=>'₀₁₂₃₄₅₆₇₈₉'[+c]).join('')).replace(/[{}$\\`]|\*\*|__|~~/g,'').replace(/(^|\s)\*(?=\S)|(\S)\*(?=\s|$)/g,'$1$2');
 s=s.replace(/[\u200B-\u200F\u2028\u2029\uFEFF\u00AD\uFFFD□■▪●◦•◆►]/g,'').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu,'');
 s=s.replace(/[А-Яа-яЁёӢӣӮӯҒғҚқҲҳҶҷ]*[A-Za-z][А-Яа-яЁёӢӣӮӯҒғҚқҲҳҶҷA-Za-z]*/g,w=>/[а-яёӣӯғқҳҷ]{2}/i.test(w)&&!/[A-Za-z]{3}/.test(w)?w.replace(/[A-Za-z]/g,c=>LK[c]||c):w);
 return s.replace(/_{2,}|-{3,}|\.{4,}/g,' ').replace(/\s+([,.;:!?])/g,'$1').replace(/([,;:])\1+/g,'$1').replace(/[ \t]+/g,' ').trim()}
export const cleanSay=(s:string)=>clean(s.replace(/^\s*([#>=~*-]|\d+[.)])\s+/,'')).replace(/[[\]#~|^<>]/g,'').trim();
export function cleanBoard(s:string){s=s.trim();if(s[0]==='@')return/^@[a-z]+/.test(s)?s:'';const m=/^([#>=~]|[-*•])\s*/.exec(s);let k=m?(/[*•]/.test(m[1])?'-':m[1]):'-';if(m&&m[1]==='-'&&/^-[а-яӣӯ]/i.test(s)){k='-';s='- '+s}let b=clean(s.replace(/^([#>=~]+|[-*•])\s*/,'')).replace(/[#~|^]/g,'');const o=(b.match(/\[/g)||[]).length,c=(b.match(/\]/g)||[]).length;if(o!==c)b=b.replace(/[[\]]/g,'');b=b.trim();return b?`${k} ${b}`:''}

// Ададҳо ва аломатҳоро барои овоз бо калима мегардонад.
const N1=['сифр','як','ду','се','чор','панҷ','шаш','ҳафт','ҳашт','нӯҳ','даҳ','ёздаҳ','дувоздаҳ','сенздаҳ','чордаҳ','понздаҳ','шонздаҳ','ҳабдаҳ','ҳаждаҳ','нуздаҳ'],N10=['','','бист','сӣ','чил','панҷоҳ','шаст','ҳафтод','ҳаштод','навад'],N10u=['','','бисту','сию','чилу','панҷоҳу','шасту','ҳафтоду','ҳаштоду','наваду'];
export function num(n:number):string{if(n<20)return N1[n];if(n<100)return n%10?`${N10u[Math.floor(n/10)]} ${N1[n%10]}`:N10[n/10];if(n<1000){const h=Math.floor(n/100),r=n%100;const a=(h>1?N1[h]+'сад':'сад');return r?`${h===1?'яксад':a}у ${num(r)}`:h===1?'сад':a}if(n<1e6){const t=Math.floor(n/1000),r=n%1000;return`${t===1?'ҳазор':num(t)+' ҳазор'}${r?'у '+num(r):''}`}if(n<1e9){const t=Math.floor(n/1e6),r=n%1e6;return`${num(t)} миллион${r?'у '+num(r):''}`}return String(n)}
const RM:Record<string,number>={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10,XI:11,XII:12,XIII:13,XIV:14,XV:15,XVI:16,XVII:17,XVIII:18,XIX:19,XX:20,XXI:21};
const ord=(n:number)=>{const w=num(n);return w.endsWith('се')?w+'юм':w.endsWith('ду')?w+'юм':w.endsWith('сӣ')?w.slice(0,-1)+'июм':w+'ум'};
const EL:Record<string,string>={H:'аш',C:'се',O:'о',N:'эн',S:'эс',P:'пе',K:'калий',Na:'натрий',Cl:'хлор',Ca:'калтсий',Fe:'оҳан',Al:'алюминий',Zn:'руҳ',Cu:'мис',Ag:'нуқра',Au:'тилло',Mg:'магний',Si:'силитсий',He:'гелий',Br:'бром',F:'фтор',I:'йод',X:'икс',Y:'игрек'};
const chem=(w:string)=>{const p=w.match(/[A-Z][a-z]?|[₀-₉]+/g)||[];return p.map(x=>/[₀-₉]/.test(x)?num(+[...x].map(c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).join('')):EL[x]||x).join(' ')};
export function spoken(s:string){return cleanSay(s).replace(/(?<![A-Za-z])XX(?![A-Za-z])/g,m=>/XY/.test(s)?'икс икс':m).replace(/[–-]?(?<![A-Za-z])(?=[A-Z][A-Za-z₀-₉()]*[₀-₉])(?:[A-Z][a-z]?[₀-₉]*|\([A-Za-z₀-₉]+\)[₀-₉]*)+|[–-]?(?<![A-Za-z])(?:HCl|NaCl|NaOH|KOH|CaO|OH|COOH|CO|XY|Zn|Cu|Fe|Cl|AgCl)(?![A-Za-z₀-₉])/g,w=>' '+chem(w)).replace(/п\. м\./g,'пеш аз милод').replace(/([IVX]+)[–-]([IVX]+)(?![A-Za-z])/g,(m,a,b)=>RM[a]&&RM[b]?`${ord(RM[a])} то ${ord(RM[b])}`:m).replace(/(?<![A-Za-z])[IVX]+(?![A-Za-z₀-₉])/g,m=>RM[m]?ord(RM[m]):m).replace(/(\d)[ \u00A0](?=\d{3}(?!\d))/g,'$1').replace(/(\d+)[–-](\d+)/g,(_,a,b)=>`${a} то ${b}`).replace(/(\d+)-(ум|юм|уми|юми)/g,(_,a)=>ord(+a)).replace(/(\d+),(\d+)/g,(_,a,b)=>`${num(+a)} бутуну ${num(+b)}`).replace(/\d+/g,m=>m.length<10?num(+m):m).replace(/°\s*С?/g,' дараҷа').replace(/%/g,' фоиз').replace(/ = /g,' баробар аст ба ').replace(/ \+ /g,' ҷамъи ').replace(/[·×]/g,' зарби ').replace(/→/g,', ').replace(/[«»()]/g,'').replace(/\s+/g,' ').trim()}

// Ҷавоби фаврӣ аз дарсҳои дарунсохт. Ҳарфҳои ӣ, ӯ, қ, ҳ, ғ, ҷ баробар карда мешаванд, зеро шинохти овоз онҳоро фарқ намекунад.
const nz=(t:string)=>t.toLowerCase().replace(/[ӣй]/g,'и').replace(/ӯ/g,'у').replace(/қ/g,'к').replace(/ҳ/g,'х').replace(/ғ/g,'г').replace(/[ҷ]/g,'ч').replace(/дж/g,'ч').replace(/[ъь]/g,'').replace(/ё/g,'е');
const STOP=new Set('ба ва бо аз то ки ин он ё як ман ту мо is an of to in чи ки кор чист кист кадом чанд куҷо кай чаро барои дар бораи маълумот деҳ бигӯ гӯй гуед фаҳмон шарҳ муаллим салом лутфан чӣ тавр хел гуна буд аст ҳаст шуд кард мешавад мекунад кучост кучо кадоманд киҳо чиҳо маъно маънои дорад what who when where which the does'.split(' ').map(nz));
const stem=(w:string)=>w.length<3?w+' ':w.length>6?w.slice(0,Math.max(5,w.length-3)):w.length>4?w.slice(0,w.length-1):w;
const words=(t:string)=>[...new Set((nz(t).match(/[\p{L}\d]{2,}/gu)||[]).filter(w=>!STOP.has(w)).map(stem))];
const sp=(t:string)=>' '+nz(t).replace(/[^\p{L}\d]+/gu,' ')+' ';
let IX:{k:string,i:number,t:string,x:string}[]|null=null;
export function lookup(q:string,g:number,s:string){const W=words(q);if(!W.length)return null;IX=IX||Object.entries(D).flatMap(([k,L])=>L.map((l,i)=>l.split('#').length<4?null:({k,i,t:sp(l.split('#')[0]),x:sp(l)})).filter(Boolean)) as any;
 const df=W.map(w=>IX!.reduce((n,y)=>n+(y.x.includes(' '+w)?1:0),0)),wt=df.map(n=>n?Math.log(1+IX!.length/n):0),un=W.filter((_,j)=>!df[j]).length;let b:any=null;
 for(const y of IX!){let c=0,h=0,r=0;W.forEach((w,j)=>{if(y.x.includes(' '+w)){h++;c+=wt[j]*(y.t.includes(' '+w)?1.8:1);r+=wt[j]}});if(!h)continue;if(y.k===`${g}-${s}`)c*=1.5;else if(y.k.endsWith('-'+s))c*=1.25;if(!b||c>b.c)b={y,c,h,r}}
 if(!b)return null;const p=part(D[b.y.k][b.y.i]);const sc=p.s.map(x=>{const n=sp(x);return W.reduce((a,w,j)=>a+(n.includes(' '+w)?wt[j]:0),0)});let k=sc.indexOf(Math.max(...sc));const tot=wt.reduce((a,x)=>a+(x||Math.log(1+IX!.length)),0),tl=W.some(w=>b.y.t.includes(' '+w));
 return{full:b.h===W.length&&!un&&tl,ok:b.r/tot>=.55,say:p.s.slice(k,k+3),board:['# '+p.t,...p.b.slice(0,5).map(bl)],src:`Аз дарси «${p.t}», синфи ${b.y.k.split('-')[0]}`}}
