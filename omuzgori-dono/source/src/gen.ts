// Машқсоз: масъалаҳои математикӣ, ки ҷавобашон ҳисоб карда мешавад (бе зеҳни сунъӣ, бе интернет).
import type { Q } from './lessons';
const R=(a:number,b:number)=>a+Math.floor(Math.random()*(b-a+1));
const P=<T,>(a:T[])=>a[R(0,a.length-1)];
const gcd=(a:number,b:number):number=>b?gcd(b,a%b):Math.abs(a);
const lcm=(a:number,b:number)=>a*b/gcd(a,b);
const n=(x:number)=>String(+x.toFixed(4)).replace('.',',').replace('-','−');
const fr=(a:number,b:number)=>{const g=gcd(a,b);a/=g;b/=g;return b===1?n(a):`${n(a)}/${b}`};
const sg=(v:number,x='')=>v<0?`− ${Math.abs(v)===1&&x?'':Math.abs(v)}${x}`:`+ ${v===1&&x?'':v}${x}`;
const F=(q:string,a:string|number,why:string):Q=>({k:'f',q,a:typeof a==='number'?n(a):a,why});
export const shuffle=<T,>(a:T[])=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=R(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const C=(q:string,right:string,wrong:string[],why:string):Q=>{const o=shuffle([right,...[...new Set(wrong)].filter(x=>x!==right).slice(0,3)]);return{q,o,a:o.indexOf(right),why}};
const add=(m:number,lo=1)=>{const a=R(lo,m-lo),b=R(lo,Math.max(lo,m-a));return F(`${a} + ${b} = ?`,a+b,`${a} + ${b} = ${a+b}.`)};
const sub=(m:number)=>{const a=R(Math.min(4,m),m),b=R(1,a);return F(`${a} − ${b} = ?`,a-b,`Санҷиш: ${a-b} + ${b} = ${a}.`)};
const mul=(m:number,k=10)=>{const a=R(2,m),b=R(2,k);return F(`${a} · ${b} = ?`,a*b,`${a} · ${b} = ${a*b}.`)};
const div=(m:number,k=10)=>{const a=R(2,m),b=R(2,k);return F(`${a*b} : ${a} = ?`,b,`Санҷиш: ${b} · ${a} = ${a*b}.`)};
const G:Record<string,()=>Q>={
count:()=>{const a=R(1,9);return F(`Баъди адади ${a} кадом адад меояд?`,a+1,`${a}, ${a+1}.`)},
count20:()=>{const a=R(10,19);return Math.random()<.5?F(`Баъди ${a} кадом адад меояд?`,a+1,`${a}, ${a+1}.`):F(`Пеш аз ${a} кадом адад меистад?`,a-1,`${a-1}, ${a}.`)},
add10:()=>add(10),sub10:()=>sub(10),add20:()=>Math.random()<.5?add(20,2):sub(20),add100:()=>add(100,10),sub100:()=>sub(100),add1000:()=>Math.random()<.5?add(1000,100):sub(1000),
cmp:()=>{const a=R(10,999),b=P([a+R(1,40),a-R(1,9),a]);const s=a<b?'<':a>b?'>':'=';return{q:`${a} … ${b}. Кадом аломат дуруст аст?`,o:['<','=','>'],a:['<','=','>'].indexOf(s),why:`${a} ${s} ${b}.`}},
mul5:()=>mul(5),mul10:()=>mul(10),div5:()=>div(5),div10:()=>div(10),
mul2:()=>{const a=R(12,99),b=R(3,19);return F(`${a} · ${b} = ?`,a*b,b>10?`${a} · 10 + ${a} · ${b-10} = ${a*10} + ${a*(b-10)} = ${a*b}.`:`${Math.floor(a/10)*10} · ${b} + ${a%10} · ${b} = ${a*b}.`)},
div2:()=>{const a=R(3,19),b=R(12,60);return F(`${a*b} : ${a} = ?`,b,`Санҷиш: ${b} · ${a} = ${a*b}.`)},
order:()=>{const a=R(2,20),b=R(2,9),c=R(2,9);return Math.random()<.5?F(`${a} + ${b} · ${c} = ?`,a+b*c,`Аввал зарб: ${b} · ${c} = ${b*c}, баъд ҷамъ: ${a+b*c}.`):F(`(${a} + ${b}) · ${c} = ?`,(a+b)*c,`Аввал қавс: ${a+b}, баъд зарб: ${(a+b)*c}.`)},
area:()=>{const a=R(3,15),b=R(2,12);return F(`Росткунҷа: a = ${a} см, b = ${b} см. Масоҳат = ? см²`,a*b,`S = a · b = ${a} · ${b} = ${a*b}.`)},
perim:()=>{const a=R(3,15),b=R(2,12);return F(`Росткунҷа: a = ${a} см, b = ${b} см. Периметр = ? см`,2*(a+b),`P = 2 · (${a} + ${b}) = ${2*(a+b)}.`)},
triarea:()=>{const a=2*R(2,9),h=R(3,12);return F(`Секунҷа: асос ${a} см, баландӣ ${h} см. S = ? см²`,a*h/2,`S = a · h : 2 = ${a*h} : 2 = ${a*h/2}.`)},
speed:()=>{const v=R(4,90),t=R(2,8);return P([()=>F(`s = ${v*t} км, t = ${t} соат. v = ? км/соат`,v,`v = s : t = ${v*t} : ${t} = ${v}.`),()=>F(`v = ${v} км/соат, t = ${t} соат. s = ? км`,v*t,`s = v · t = ${v*t}.`),()=>F(`s = ${v*t} км, v = ${v} км/соат. t = ? соат`,t,`t = s : v = ${t}.`)])()},
fracsame:()=>{const d=R(5,12),a=R(1,d-2),b=R(1,d-a-1);return F(`${a}/${d} + ${b}/${d} = ? (ихтисор кун)`,fr(a+b,d),`Суратҳо ҷамъ мешаванд: ${a+b}/${d}${gcd(a+b,d)>1?' = '+fr(a+b,d):''}.`)},
fracadd:()=>{let a,b,c,d;do{b=R(2,9);d=R(2,9)}while(b===d);a=R(1,b-1);c=R(1,d-1);const l=lcm(b,d),s=a*l/b+c*l/d;return F(`${a}/${b} + ${c}/${d} = ? (касри ихтисоршуда)`,fr(s,l),`Махраҷи умумӣ ${l}: ${a*l/b}/${l} + ${c*l/d}/${l} = ${s}/${l}${gcd(s,l)>1?' = '+fr(s,l):''}.`)},
fracsub:()=>{let a,b,c,d;do{b=R(2,9);d=R(2,9);a=R(1,b-1);c=R(1,d-1)}while(b===d||a/b<=c/d);const l=lcm(b,d),s=a*l/b-c*l/d;return F(`${a}/${b} − ${c}/${d} = ?`,fr(s,l),`Махраҷи умумӣ ${l}: ${a*l/b}/${l} − ${c*l/d}/${l} = ${fr(s,l)}.`)},
fracmul:()=>{const b=R(2,9),d=R(2,9),a=R(1,b),c=R(1,d);return F(`${a}/${b} · ${c}/${d} = ?`,fr(a*c,b*d),`Сурат ба сурат, махраҷ ба махраҷ: ${a*c}/${b*d} = ${fr(a*c,b*d)}.`)},
fraccmp:()=>{const b=R(3,11),d=R(3,11),a=R(1,b-1),c=R(1,d-1);const s=a*d<c*b?'<':a*d>c*b?'>':'=';return{q:`${a}/${b} … ${c}/${d}`,o:['<','=','>'],a:['<','=','>'].indexOf(s),why:`${a} · ${d} = ${a*d}, ${c} · ${b} = ${c*b}. Пас ${a}/${b} ${s} ${c}/${d}.`}},
red:()=>{let a,b;do{a=R(1,7);b=R(a+1,12)}while(gcd(a,b)>1);const k=R(2,8);return F(`Касри ${a*k}/${b*k}-ро ихтисор кун.`,`${a}/${b}`,`Сурат ва махраҷро ба ${k} тақсим мекунем: ${a}/${b}.`)},
inv:()=>{let a,b;do{a=R(2,9);b=R(2,9)}while(gcd(a,b)>1);return F(`Адади ба ${a}/${b} чаппаро навис.`,`${b}/${a}`,`${a}/${b} · ${b}/${a} = 1.`)},
divs:()=>{const a=P([6,8,9,10,12,14,15,16,18,20,24,28,30]);let k=0;const l:number[]=[];for(let i=1;i<=a;i++)if(a%i===0){k++;l.push(i)}return F(`Адади ${a} чанд тақсимкунанда дорад?`,k,`Инҳоянд: ${l.join(', ')}.`)},
gcd:()=>{const k=R(2,9);let a,b;do{a=R(1,8);b=R(1,9)}while(gcd(a,b)>1||a===b);return F(`ТУК(${a*k}, ${b*k}) = ?`,k,`${a*k} = ${k} · ${a}, ${b*k} = ${k} · ${b}; ${a} ва ${b} байни ҳам содаанд.`)},
lcm:()=>{let a,b;do{a=R(3,15);b=R(3,15)}while(a===b);return F(`КУХ(${a}, ${b}) = ?`,lcm(a,b),`Хурдтарин ададе, ки ҳам ба ${a} ва ҳам ба ${b} тақсим мешавад — ${lcm(a,b)}.`)},
dvs:()=>{const d=P([2,3,5,9,10]),a=Math.random()<.5?d*R(11,99):R(100,999);const y=a%d===0,s=String(a).split('').reduce((x,c)=>x+ +c,0);return{q:`Адади ${a} ба ${d} бе бақия тақсим мешавад?`,o:['Ҳа','Не'],a:y?0:1,why:d===3||d===9?`Суммаи рақамҳо ${s} ${y?'':'ба '+d+' тақсим намешавад'}${y?'ба '+d+' тақсим мешавад':''}.`:`Рақами охираш ${a%10} аст.`}},
prime:()=>{const a=R(11,79);let f=0;for(let i=2;i*i<=a;i++)if(a%i===0){f=i;break}return{q:`Адади ${a} сода аст ё таркибӣ?`,o:['Сода','Таркибӣ'],a:f?1:0,why:f?`${a} = ${f} · ${a/f}.`:`${a} танҳо ба 1 ва ба худаш тақсим мешавад.`}},
dec:()=>{const a=R(11,99)/10,b=R(11,99)/10;return F(`${n(a)} + ${n(b)} = ?`,+(a+b).toFixed(1),`Вергулро зери вергул менависем: ${n(+(a+b).toFixed(1))}.`)},
pct:()=>{const p=P([5,10,20,25,30,40,50,75]),a=20*R(2,30);return F(`${p}% аз ${a} = ?`,p*a/100,`${a} : 100 · ${p} = ${n(p*a/100)}.`)},
lin1:()=>{const x=R(2,30),b=R(3,40);return F(`x + ${b} = ${x+b}. x = ?`,x,`x = ${x+b} − ${b} = ${x}.`)},
lin2:()=>{const x=R(-9,12),a=R(2,9),b=P([-1,1])*R(1,20);return F(`${a}x ${sg(b)} = ${n(a*x+b)}. x = ?`,x,`${a}x = ${n(a*x)}, x = ${n(a*x)} : ${a} = ${n(x)}.`)},
simp:()=>{const a=R(2,9),b=R(2,9),c=R(1,9);return F(`Содда кун: ${a}x + ${b}x − ${c} (мисли 5x−3 навис)`,`${a+b}x−${c}`,`Аъзоҳои монандро ҷамъ мекунем: (${a} + ${b})x − ${c}.`)},
mean:()=>{const m=R(5,30),d=R(1,4),e=R(1,4);const l=[m-d,m+d,m-e,m+e,m];return F(`Миёнаи арифметикии ${shuffle(l).join('; ')} = ?`,m,`Сумма ${5*m}, тақсим ба 5 = ${m}.`)},
func:()=>{const k=R(-5,6)||2,b=R(-9,9)||3,x=R(-4,6);return F(`y = ${n(k)}x ${sg(b)}. y(${n(x)}) = ?`,k*x+b,`y = ${n(k)} · (${n(x)}) ${sg(b)} = ${n(k*x+b)}.`)},
pow:()=>{const a=R(2,9),m=R(2,7),k=R(2,6);return C(`a${sup(m)} · a${sup(k)} = ?`,'a'+sup(m+k),['a'+sup(m*k),'a'+sup(Math.abs(m-k)||1),'2a'+sup(m+k)],`Нишондиҳандаҳо ҷамъ мешаванд: ${m} + ${k} = ${m+k}. (${a} мисол шуда метавонад.)`.replace(/ \(.*\)/,''))},
sqsum:()=>{const b=R(2,9),s=P(['+','−']);return C(`(a ${s} ${b})² = ?`,`a² ${s} ${2*b}a + ${b*b}`,[`a² + ${b*b}`,`a² ${s} ${b}a + ${b*b}`,`a² − ${b*b}`],`(a ${s} b)² = a² ${s} 2ab + b².`)},
diffsq:()=>{const b=R(2,12);return C(`a² − ${b*b} = ?`,`(a − ${b})(a + ${b})`,[`(a − ${b})²`,`(a + ${b})²`,`(a − ${b*b})(a + 1)`],'a² − b² = (a − b)(a + b).')},
sys:()=>{const x=R(1,9),y=R(1,9);return F(`x + y = ${x+y}, x − y = ${n(x-y)}. x = ?`,x,`Муодилаҳоро ҷамъ мекунем: 2x = ${2*x}, x = ${x}, y = ${y}.`)},
adj:()=>{const a=R(20,160);return F(`Яке аз кунҷҳои ҳамсоя ${a}° аст. Дигараш = ?°`,180-a,`Суммаи кунҷҳои ҳамсоя 180°: 180 − ${a} = ${180-a}.`)},
tri:()=>{const a=R(20,90),b=R(20,150-a);return F(`∠A = ${a}°, ∠B = ${b}°. ∠C = ?°`,180-a-b,`180 − (${a} + ${b}) = ${180-a-b}.`)},
dens:()=>{const p=P([800,1000,2700,7800,900]),v=R(2,9);return F(`m = ${p*v} кг, V = ${v} м³. ρ = ? кг/м³`,p,`ρ = m : V = ${p}.`)},
press:()=>{const p=R(20,400),s=R(2,9);return F(`F = ${p*s} Н, S = ${s} м². p = ? Па`,p,`p = F : S = ${p*s} : ${s} = ${p}.`)},
work:()=>{const f=R(5,200),s=R(2,20);return F(`F = ${f} Н, s = ${s} м. A = ? Ҷ`,f*s,`A = F · s = ${f*s}.`)},
bits:()=>{const a=R(2,20);return Math.random()<.5?F(`${a} байт = ? бит`,a*8,`1 байт = 8 бит: ${a} · 8 = ${a*8}.`):F(`${a} Кбайт = ? байт`,a*1024,`1 Кбайт = 1024 байт: ${a*1024}.`)},
sqrt:()=>{const a=R(2,20);return F(`√${a*a} = ?`,a,`${a}² = ${a*a}.`)},
quad:()=>{let a,b;do{a=R(-7,9);b=R(-7,9)}while(a===b||!a||!b);const big=Math.max(a,b),s=a+b,p=a*b;return F(`x² ${s?sg(-s,'x')+' ':''}${sg(p)} = 0. Решаи калонтар = ?`,big,`Аз рӯйи Виет: x₁ + x₂ = ${n(s)}, x₁ · x₂ = ${n(p)}. Решаҳо: ${n(a)} ва ${n(b)}.`)},
ineq:()=>{const a=R(2,8),x=R(1,9),b=R(1,12);return C(`${a}x + ${b} > ${a*x+b}`,`x > ${x}`,[`x < ${x}`,`x > ${x+b}`,`x < ${a*x}`],`${a}x > ${a*x}, пас x > ${x}.`)},
pyth:()=>{const [a,b,c]=P([[3,4,5],[6,8,10],[5,12,13],[8,15,17],[9,12,15],[7,24,25],[20,21,29]]);return Math.random()<.6?F(`Катетҳо ${a} ва ${b}. Гипотенуза = ?`,c,`√(${a*a} + ${b*b}) = √${c*c} = ${c}.`):F(`Гипотенуза ${c}, катет ${a}. Катети дигар = ?`,b,`√(${c*c} − ${a*a}) = √${b*b} = ${b}.`)},
heat:()=>{const m=R(1,5),d=R(5,50);return F(`m = ${m} кг об, Δt = ${d}°C, c = 4200 Ҷ/(кг·°C). Q = ? кҶ`,4.2*m*d,`Q = c·m·Δt = 4,2 · ${m} · ${d} = ${n(4.2*m*d)} кҶ.`)},
ohm:()=>{const i=R(1,9),r=R(2,40);return P([()=>F(`U = ${i*r} В, R = ${r} Ом. I = ? А`,i,`I = U : R = ${i}.`),()=>F(`I = ${i} А, R = ${r} Ом. U = ? В`,i*r,`U = I · R = ${i*r}.`)])()},
mol:()=>{const [f,m,w]=P<[string,number,string]>([['H₂O',18,'2·1 + 16'],['CO₂',44,'12 + 2·16'],['NaCl',58.5,'23 + 35,5'],['CaCO₃',100,'40 + 12 + 3·16'],['H₂SO₄',98,'2·1 + 32 + 4·16'],['O₂',32,'2·16'],['NH₃',17,'14 + 3·1'],['CH₄',16,'12 + 4·1'],['NaOH',40,'23 + 16 + 1'],['Fe₂O₃',160,'2·56 + 3·16']]);return F(`Массаи нисбии молекулавии ${f} = ?`,m,`Mr = ${w} = ${n(m)}.`)},
bin:()=>{const a=R(3,31);return Math.random()<.5?F(`Адади ${a}-ро дар системаи дуӣ навис.`,a.toString(2),`${a} = ${a.toString(2)}₂.`):F(`${a.toString(2)}₂ = ?₁₀`,a,`Дараҷаҳои 2-ро ҷамъ мекунем: ${a}.`)},
aprog:()=>{const a=R(1,12),d=R(2,9),k=R(5,15);return F(`a₁ = ${a}, d = ${d}. a${lo(k)} = ?`,a+d*(k-1),`aₙ = a₁ + d(n − 1) = ${a} + ${d} · ${k-1} = ${a+d*(k-1)}.`)},
gprog:()=>{const a=R(1,5),q=R(2,3),k=R(3,6);return F(`b₁ = ${a}, q = ${q}. b${lo(k)} = ?`,a*q**(k-1),`bₙ = b₁ · qⁿ⁻¹ = ${a} · ${q**(k-1)} = ${a*q**(k-1)}.`)},
prob:()=>{const r=R(1,8),b=R(1,8);return F(`Дар халта ${r} тӯби сурх ва ${b} тӯби кабуд. Эҳтимолияти гирифтани сурх = ? (каср)`,fr(r,r+b),`Ҳолатҳои мусоид ${r}, ҳамагӣ ${r+b}: ${fr(r,r+b)}.`)},
dist:()=>{const [a,b,c]=P([[3,4,5],[6,8,10],[5,12,13]]),x=R(-3,4),y=R(-3,4);return F(`A(${n(x)}; ${n(y)}), B(${n(x+a)}; ${n(y+b)}). AB = ?`,c,`√(${a}² + ${b}²) = ${c}.`)},
poly:()=>{const k=P([5,6,8,9,10,12]);return F(`Кунҷи дарунии ${k}-кунҷаи мунтазам = ?°`,180*(k-2)/k,`180° · (n − 2) : n = ${180*(k-2)/k}.`)},
circ:()=>{const r=R(1,10);return F(`r = ${r} см, π ≈ 3,14. Масоҳати доира = ? см²`,+(3.14*r*r).toFixed(2),`S = πr² = 3,14 · ${r*r} = ${n(3.14*r*r)}.`)},
accel:()=>{const a=R(1,6),t=R(2,10),v=R(0,8);return F(`v₀ = ${v} м/с, a = ${a} м/с², t = ${t} с. v = ? м/с`,v+a*t,`v = v₀ + at = ${v} + ${a*t} = ${v+a*t}.`)},
newton:()=>{const m=R(1,20),a=R(1,9);return F(`m = ${m} кг, a = ${a} м/с². F = ? Н`,m*a,`F = m · a = ${m*a}.`)},
energy:()=>{const m=2*R(1,6),v=R(2,12);return F(`m = ${m} кг, v = ${v} м/с. Eₖ = ? Ҷ`,m*v*v/2,`Eₖ = mv² : 2 = ${m*v*v/2}.`)},
deriv:()=>{const a=R(2,7),k=R(2,5),x=R(1,3);return Math.random()<.5?C(`(${a}x${sup(k)})′ = ?`,`${a*k}x${k===2?'':sup(k-1)}`,[`${a}x${sup(k)}`,`${a*k}x${sup(k)}`,`${a+k}x${sup(k-1)}`],`${k} пеш мебарояд: ${a} · ${k} = ${a*k}, дараҷа ${k-1}.`):F(`f(x) = ${a}x². f′(${x}) = ?`,2*a*x,`f′(x) = ${2*a}x; ${2*a} · ${x} = ${2*a*x}.`)},
integ:()=>{const a=R(1,5),b=R(1,4);return F(`∫ аз 0 то ${b} (${2*a}x) dx = ?`,a*b*b,`Функсияи ибтидоӣ ${a}x²; ${a} · ${b*b} = ${a*b*b}.`)},
expo:()=>{const a=R(2,5),x=R(2,4);return F(`${a}ˣ = ${a**x}. x = ?`,x,`${a}${sup(x)} = ${a**x}.`)},
log:()=>{const a=P([2,3,5,10]),x=R(1,4);return F(`log${lo(a)} ${a**x} = ?`,x,`${a}${sup(x)} = ${a**x}.`)},
vol:()=>{const a=R(2,9),b=R(2,9),h=R(2,9);return F(`Параллелепипеди росткунҷа ${a}×${b}×${h} см. V = ? см³`,a*b*h,`V = a·b·h = ${a*b*h}.`)},
mix:()=>G[P(['quad','deriv','log','pct','pyth','aprog','lin2','prob','sqrt'])]()};
function sup(x:number){return String(x).split('').map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('')}
function lo(x:number){return String(x).split('').map(c=>'₀₁₂₃₄₅₆₇₈₉'[+c]).join('')}
export const has=(g?:string)=>!!g&&g in G;
export const KEYS=Object.keys(G);
export function make(g:string,k:number):Q[]{const o:Q[]=[],s=new Set<string>();for(let i=0;o.length<k&&i<k*40;i++){const q=G[g]();if(!s.has(q.q)||i>k*20){s.add(q.q);o.push(q)}}return o}
export const norm=(s:string|number)=>String(s).toLowerCase().trim().replace(/\s+/g,'').replace(/[−–—]/g,'-').replace(/\./g,',').replace(/[«»"!?]/g,'').replace(/,$/,'').replace(/^x=/,'');
export function ok(q:Q,v:string|number):boolean{if(q.k==='f'){const a=norm(q.a),b=norm(v);if(a===b)return true;const f=(s:string)=>{const m=s.replace(/,/g,'.').split('/');const x=m.length===2?+m[0]/+m[1]:+m[0];return s&&isFinite(x)?x:NaN};
  if(/ихтисор/.test(q.q))return false;return Math.abs(f(a)-f(b))<1e-6}return q.a===v}

// Ҳалкунандаи оддии маҳаллӣ: ифодаҳои арифметикӣ ва муодилаҳои хаттии якномаълума.
type N={k:number,b:number};
function parse(src:string):N{const t=src.toLowerCase().replace(/х/g,'x').replace(/[−–—]/g,'-').replace(/[·×]/g,'*').replace(/[:÷]/g,'/').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,'');let i=0;
 const E=():N=>{let a=T();while(t[i]==='+'||t[i]==='-'){const o=t[i++],b=T();a=o==='+'?{k:a.k+b.k,b:a.b+b.b}:{k:a.k-b.k,b:a.b-b.b}}return a};
 const T=():N=>{let a=U();for(;;){const c=t[i];if(c==='*'||c==='/'){i++;const b=U();a=c==='*'?M(a,b):D(a,b)}else if(c==='('||c==='x')a=M(a,U());else return a}};
 const M=(a:N,b:N)=>{if(a.k&&b.k)throw 0;return{k:a.k*b.b+b.k*a.b,b:a.b*b.b}};const D=(a:N,b:N)=>{if(b.k||!b.b)throw 0;return{k:a.k/b.b,b:a.b/b.b}};
 const U=():N=>{if(t[i]==='-'){i++;const a=U();return{k:-a.k,b:-a.b}}if(t[i]==='('){i++;const a=E();if(t[i++]!==')')throw 0;return a}if(t[i]==='x'){i++;return{k:1,b:0}}const m=/^\d+(\.\d+)?/.exec(t.slice(i));if(!m)throw 0;i+=m[0].length;return{k:0,b:+m[0]}};
 const r=E();if(i!==t.length)throw 0;return r}
export function solve(s:string):{say:string[],board:string[]}|null{const m=s.replace(/[?=\s]+$/,'').match(/[-−(\dxх][\dxх\s+\-−–·×*:÷/().,=]*/gi);if(!m)return null;const e=m.sort((a,b)=>b.length-a.length)[0].trim().replace(/[.,:=]+$/,'');if(!/[+\-−–·×*:÷/(=xх]/i.test(e)||e.length<3)return null;
 try{const p=e.split('=');if(p.length===2){const l=parse(p[0]),r=parse(p[1]),k=l.k-r.k,b=r.b-l.b;if(!k)return null;const x=b/k;return{say:['Ин муодилаи хаттӣ аст.','Аввал аъзоҳои номаълумдорро ба як тараф ва ададҳоро ба тарафи дигар мегузаронем.','Баъд ҳар ду тарафро ба коэффитсиенти икс тақсим мекунем.','Дар охир ҷавобро месанҷем.'],board:['# Муодила','= '+e,`= ${n(k)}x = ${n(b)}`,`= x = ${n(b)} : ${k<0?'('+n(k)+')':n(k)}`,`= x = ${n(x)}`,`- Санҷиш: тарафи чап ${n(l.k*x+l.b)}, тарафи рост ${n(r.k*x+r.b)}`]}}
 if(p.length>2)return null;const v=parse(e);if(v.k)return{say:['Ифодаро содда мекунем.','Аъзоҳои монандро ҷамъ мекунем.'],board:['# Соддакунӣ','= '+e,`= ${n(v.k)}x ${v.b?sg(+v.b.toFixed(4)):''}`]};
 return{say:['Тартиби амалҳоро ба ёд меорем.','Аввал амалҳои дохили қавс, баъд зарб ва тақсим, дар охир ҷамъ ва тарҳ.'],board:['# Ҳисоб мекунем','- 1. Қавс','- 2. Зарб ва тақсим','- 3. Ҷамъ ва тарҳ',`= ${e} = ${n(v.b)}`]}}catch{return null}}
