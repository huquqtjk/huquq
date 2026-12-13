// ===== constants =====
const TZ='Asia/Dushanbe',VER='1.0.0';
let lang='tj';
const LI=()=>lang==='ru'?1:0;
const t=(k,v)=>{let s=(D[k]||[k,k])[LI()];if(v)for(const x in v)s=s.split('{'+x+'}').join(v[x]);return s};
const EXP=['food','transport','internet','phone','clothes','health','sport','study','personal','leisure','savings','debt','other'];
const INC=['salary','business','received','gift','other_in'];
const TCAT=['study','reading','sport','meal','work','personal','rest','health','finance'];
const MEALT=['breakfast','lunch','dinner','snack'];
const PAY=['cash','card','transfer','wallet'];
const UNITS=['pc','kg','g','l','pack'];
const WTYPE={strength:5,cardio:8,walk:3.5,flex:2.5,sport:7,swim:6};
const COL={food:'#2ecc71',transport:'#4c7dff',internet:'#22c3e6',phone:'#8b7bff',clothes:'#ff7eb6',health:'#ff5a5f',sport:'#f5b83d',study:'#5d9cff',personal:'#c084fc',leisure:'#34d399',savings:'#e9b949',debt:'#fb923c',other:'#94a3b8',
 salary:'#2ecc71',business:'#22c3e6',received:'#4c7dff',gift:'#ff7eb6',other_in:'#94a3b8',
 meal:'#f5b83d',work:'#22c3e6',rest:'#64748b',finance:'#e9b949',reading:'#c084fc'};
// food library per 100 g: kcal, protein, fat, carbs (approximate)
const FOODS=[['Нон','Лепёшка',265,8,3,51],['Оши палав','Плов',210,6,10,24],['Шӯрбо','Шурпа',60,3,3,5],['Лағмон','Лагман',130,6,5,16],['Манту','Манты',220,10,11,20],
['Самбӯса','Самса',300,9,18,26],['Қурутоб','Курутоб',180,6,10,17],['Тухм','Яйцо',155,13,11,1],['Биринҷи пухта','Рис варёный',130,2.7,0.3,28],['Гӯшти гов','Говядина',250,26,15,0],
['Мурғ (сина)','Курица (грудка)',165,31,3.6,0],['Йогурт','Йогурт',60,3.5,3.3,4.7],['Кефир','Кефир',40,3,1,4],['Шир','Молоко',52,2.8,2.5,4.7],['Панир','Сыр',350,25,27,2],
['Себ','Яблоко',52,.3,.2,14],['Банан','Банан',89,1.1,.3,23],['Сабзавот / салат','Овощи / салат',25,1,.2,5],['Картошка','Картофель',87,2,.1,20],['Гречка','Гречка',110,4,1,21],
['Макарон','Макароны',158,6,1,31],['Нахӯд','Нут',164,9,2.6,27],['Чормағз','Грецкий орех',654,15,65,14],['Мавиз','Изюм',299,3,.5,79],['Чой бе шакар','Чай без сахара',1,0,0,0]];
// ===== utils =====
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=x=>{const n=parseFloat(String(x??'').replace(',','.').replace(/\s/g,''));return isFinite(n)?n:0};
const r2=x=>Math.round(num(x)*100)/100;
const cents=x=>Math.round(num(x)*100);
const sumM=(a,f)=>a.reduce((s,x)=>s+cents(f(x)),0)/100;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const pct=(a,b)=>b>0?Math.round(a/b*100):0;
const fmtN=(x,d=0)=>{const n=num(x);const s=Math.abs(n).toFixed(d).split('.');s[0]=s[0].replace(/\B(?=(\d{3})+(?!\d))/g,' ');return(n<0?'−':'')+s.join(d?',':'')};
const fmtM=x=>{const n=r2(x);return fmtN(n,n%1?2:0)+' '+t('cur')};
const fmt1=x=>fmtN(x,num(x)%1?1:0);
const pad=n=>String(n).padStart(2,'0');
const hm2m=s=>{const[a,b]=String(s||'0:0').split(':');return(+a||0)*60+(+b||0)};
const m2hm=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)};
const nowP=()=>{const o={};for(const p of new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()))o[p.type]=p.value;return{date:`${o.year}-${o.month}-${o.day}`,time:`${o.hour}:${o.minute}`,sec:+o.second,min:(+o.hour)*60+(+o.minute)}};
const today=()=>nowP().date;
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))};
const ds=dt=>dt.toISOString().slice(0,10);
const addD=(s,n)=>{const d=pd(s);d.setUTCDate(d.getUTCDate()+n);return ds(d)};
const dow=s=>pd(s).getUTCDay();
const mk=s=>s.slice(0,7);
const dim=k=>{const[y,m]=k.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate()};
const addMo=(k,n)=>{let[y,m]=k.split('-').map(Number);m+=n;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return y+'-'+pad(m)};
const weekStart=s=>addD(s,-((dow(s)+6)%7));
const weekDates=s=>{const a=weekStart(s);return[0,1,2,3,4,5,6].map(i=>addD(a,i))};
const daysBetween=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const fmtDate=(s,withDow)=>{const d=pd(s);const x=d.getUTCDate()+' '+MONG[LI()][d.getUTCMonth()];return withDow?DOWN[LI()][d.getUTCDay()]+', '+x:x};
const fmtMonth=k=>{const[y,m]=k.split('-').map(Number);return MONN[LI()][m-1]+' '+y};
const relDay=s=>{const td=today();return s===td?t('today'):s===addD(td,-1)?t('yesterday'):s===addD(td,1)?t('tomorrow'):fmtDate(s,true)};
const byTime=(a,b)=>(a.date||'').localeCompare(b.date||'')||hm2m(a.time)-hm2m(b.time);
const catName=c=>t((INC.includes(c)||EXP.includes(c))?'c_'+c:'tc_'+c);
const sel=(name,opts,val,lab)=>`<select name="${name}" id="f_${name}">${opts.map(o=>`<option value="${esc(o)}"${String(o)===String(val)?' selected':''}>${esc(lab?lab(o):o)}</option>`).join('')}</select>`;
const fld=(lab,inner,cls='')=>`<label class="fld ${cls}"><span>${esc(lab)}</span>${inner}</label>`;
const inp=(name,val,type='text',attrs='')=>`<input name="${name}" id="f_${name}" type="${type}" value="${esc(val??'')}" ${attrs}>`;
// ===== store =====
// Маълумот дар худи дастгоҳ: IndexedDB (ҳаҷми калон), агар набошад — localStorage
const IDB={db:null,cache:{},
 open(){return new Promise(res=>{try{if(!window.indexedDB)return res(false);const r=indexedDB.open('mylifeos',1);r.onupgradeneeded=()=>{try{r.result.createObjectStore('docs')}catch(e){}};r.onsuccess=()=>{IDB.db=r.result;res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false)}catch(e){res(false)}})},
 loadAll(){return new Promise(res=>{if(!IDB.db)return res();try{const rq=IDB.db.transaction('docs','readonly').objectStore('docs').openCursor();rq.onsuccess=()=>{const c=rq.result;if(c){IDB.cache[c.key]=c.value;c.continue()}else res()};rq.onerror=()=>res()}catch(e){res()}})},
 put(k,v){if(!IDB.db)return false;try{IDB.db.transaction('docs','readwrite').objectStore('docs').put(v,k);return true}catch(e){return false}},
 del(k){if(IDB.db)try{IDB.db.transaction('docs','readwrite').objectStore('docs').delete(k)}catch(e){}}};
const LS={get(k){if(k in IDB.cache)return JSON.parse(JSON.stringify(IDB.cache[k]));try{return JSON.parse(localStorage.getItem('mlos:'+k))}catch(e){return null}},
 set(k,v){IDB.cache[k]=v;if(!IDB.put(k,v))try{localStorage.setItem('mlos:'+k,JSON.stringify(v))}catch(e){}},
 del(k){delete IDB.cache[k];IDB.del(k);try{localStorage.removeItem('mlos:'+k)}catch(e){}}};
async function initLocalStore(){const lim=window.claude?1000:2500;const ok=await Promise.race([IDB.open(),new Promise(r=>setTimeout(()=>r(false),lim))]);if(!ok)return;await Promise.race([IDB.loadAll(),new Promise(r=>setTimeout(r,lim*1.6))]);
 try{for(let i=0;i<localStorage.length;i++){const lk=localStorage.key(i);if(!lk||!lk.startsWith('mlos:'))continue;const k=lk.slice(5);if(!(k in IDB.cache)){const v=JSON.parse(localStorage.getItem(lk));IDB.cache[k]=v;IDB.put(k,v)}}}catch(e){}
 try{if(!window.claude&&navigator.storage&&navigator.storage.persist){storagePersisted=await navigator.storage.persisted()||await navigator.storage.persist()}}catch(e){}}
let storagePersisted=false;
function defProfile(){return{_ts:0,setup:false,lang:'tj',name:'',height:0,birth:0,water_goal:2500,sleep_goal:8,kcal_goal:2200,steps_goal:8000,
 start_balance:0,month_budget:3000,savings_goal:0,limits:{food:1200,transport:200,internet:100,phone:50,clothes:300,health:150,sport:100,study:200,personal:200,leisure:150,other:150},
 goals:[],template:[],meal_plan:{},debts:[],mt:{},months:[],ai:[],trash:[],
 rem:{on:true,water:true,water_every:90,wake:'05:30',sleep:'23:00',expense:'21:30',before:5},pin:'',lock_min:5,api:''}}
function defaults(k){if(k==='profile')return defProfile();if(k==='health')return{_ts:0,recs:[]};if(k.startsWith('m-'))return{_ts:0,tasks:[],tx:[],shop:[],meals:[],workouts:[],skip:[]};return{_ts:0}}
function norm(k,o){const d=defaults(k);o=JSON.parse(JSON.stringify(o||{}));for(const x in d)if(o[x]===undefined)o[x]=d[x];if(k==='profile'){o.rem=Object.assign(defProfile().rem,o.rem);o.limits=o.limits||{}}return o}
const docs={};
let backend=null,syncMode='local';
const pending={},chains={};
let rerenderSoon=()=>{};
function doc(k){if(!docs[k]){docs[k]=norm(k,LS.get(k)||defaults(k));if(backend)attach(k)}return docs[k]}
const P=()=>doc('profile');
const Mo=s=>doc('m-'+mk(s));
function save(k){const o=doc(k);o._ts=Math.max(Date.now(),(o._ts||0)+1);LS.set(k,o);if(k.startsWith('m-')){const p=P();p.months=p.months||[];if(!p.months.includes(k)){p.months.push(k);p.months.sort();save('profile')}syncMt(k.slice(2))}push(k)}
function push(k){if(!backend)return;clearTimeout(pending[k]);pending[k]=setTimeout(()=>{const data=JSON.parse(JSON.stringify(docs[k]));chains[k]=(chains[k]||Promise.resolve()).then(()=>backend.save(k,data)).catch(e=>{console.warn('save',k,e);setSync('err')})},500)}
function syncMt(mkey){const m=doc('m-'+mkey),p=P();const v={in:sumM(m.tx.filter(x=>x.type==='in'),x=>x.amount),out:sumM(m.tx.filter(x=>x.type==='out'),x=>x.amount),sv:sumM(m.tx.filter(x=>x.type==='out'&&x.cat==='savings'),x=>x.amount)};
 const o=p.mt[mkey];if(!o||o.in!==v.in||o.out!==v.out||o.sv!==v.sv){if(!v.in&&!v.out&&!o)return;p.mt[mkey]=v;save('profile')}}
function apply(k,d){docs[k]=norm(k,d);LS.set(k,docs[k]);if(k==='profile'){lang=docs[k].lang||lang}if(k.startsWith('m-'))syncMt(k.slice(2));rerenderSoon()}
function attach(k){backend.watch(k,(d,auth)=>{const cur=docs[k];if(d){if((d._ts||0)>(cur._ts||0))apply(k,d);else if((cur._ts||0)>(d._ts||0))push(k)}else if(auth&&(cur._ts||0)>0)push(k);if(auth&&k==='profile')profileReady()})}
let onProfileReady=null;function profileReady(){if(onProfileReady){const f=onProfileReady;onProfileReady=null;f()}}
function setSync(s){syncMode=s;const el=$('#sync');if(el){el.dataset.s=s;el.title=s==='cloud'?t('sync_cloud'):s==='api'?t('sync_api'):s==='device'?t('local_data'):t('sync_local')}}
async function initBackend(){
 // 1) Claude artifact db (per-user private storage)
 if(window.claude&&claude.use){try{
  const[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
  if(db&&user){const id=await user.id();if(id){const base='data/users/'+id+'/';const subs={};
   backend={save:(k,v)=>db.doc(base+k).set(v),watch:(k,cb)=>{if(subs[k])return;subs[k]=db.doc(base+k).onSnapshot(s=>{const fc=!!(s.metadata&&s.metadata.fromCache);if(s.exists)cb(JSON.parse(JSON.stringify(s.data())),!fc);else cb(null,!fc)},e=>{console.warn('snap',k,e);setSync('err')})}};
   setSync('cloud');for(const k of Object.keys(docs))attach(k);return}}
 }catch(e){console.warn('db',e)}}
 // 2) Own server (Django REST API) if configured
 const api=(P().api||'').trim();
 if(api){const tok=LS.get('token');backend={save:(k,v)=>fetch(api.replace(/\/$/,'')+'/api/docs/'+k+'/',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Token '+tok},body:JSON.stringify(v)}).then(r=>{if(!r.ok)throw r.status}),
  watch:(k,cb)=>{fetch(api.replace(/\/$/,'')+'/api/docs/'+k+'/',{headers:{Authorization:'Token '+tok}}).then(r=>r.status===404?null:r.json()).then(d=>cb(d&&d.data?d.data:null,true)).catch(()=>setSync('err'))}};
  setSync('api');for(const k of Object.keys(docs))attach(k);return}
 setSync(window.claude?'local':'device');profileReady();
}
// ===== trash / delete =====
function trash(kind,key,item){const p=P();p.trash.unshift({id:uid(),kind,key,item,at:Date.now()});if(p.trash.length>150)p.trash.length=150;save('profile')}
function restoreTrash(id){const p=P();const i=p.trash.findIndex(x=>x.id===id);if(i<0)return;const e=p.trash[i];
 if(e.kind==='goal'||e.kind==='debt'){(e.kind==='goal'?p.goals:p.debts).push(e.item)}else if(e.kind==='health'){doc('health').recs.push(e.item);save('health')}else{const m=doc(e.key);(m[e.kind]||(m[e.kind]=[])).push(e.item);save(e.key)}
 p.trash.splice(i,1);save('profile')}
// ===== calculations =====
const tasksOn=d=>Mo(d).tasks.filter(x=>x.date===d).sort(byTime);
const txOn=d=>Mo(d).tx.filter(x=>x.date===d);
function dayStats(d){const ts=tasksOn(d);const done=ts.filter(x=>x.done),sk=ts.filter(x=>x.skip&&!x.done);
 return{total:ts.length,done:done.length,skipped:sk.length,left:ts.length-done.length-sk.length,pct:pct(done.length,ts.length),plan:ts.reduce((s,x)=>s+num(x.dur),0),doneMin:done.reduce((s,x)=>s+num(x.dur),0),cost:sumM(ts,x=>x.cost)}}
function rangeTasks(a,b){const out=[];let k=mk(a);const kb=mk(b);for(let i=0;i<36&&k<=kb;i++,k=addMo(k,1))out.push(...doc('m-'+k).tasks.filter(x=>x.date>=a&&x.date<=b));return out}
function rangeTx(a,b){const out=[];let k=mk(a);const kb=mk(b);for(let i=0;i<36&&k<=kb;i++,k=addMo(k,1))out.push(...doc('m-'+k).tx.filter(x=>x.date>=a&&x.date<=b));return out}
function rangeOf(kind,a,b){const out=[];let k=mk(a);const kb=mk(b);for(let i=0;i<36&&k<=kb;i++,k=addMo(k,1))out.push(...(doc('m-'+k)[kind]||[]).filter(x=>x.date>=a&&x.date<=b));return out}
function finStats(tx){const inn=tx.filter(x=>x.type==='in'),out=tx.filter(x=>x.type==='out');const by={};for(const x of out)by[x.cat]=(by[x.cat]||0)+cents(x.amount);const byIn={};for(const x of inn)byIn[x.cat]=(byIn[x.cat]||0)+cents(x.amount);
 for(const c in by)by[c]/=100;for(const c in byIn)byIn[c]/=100;const income=sumM(inn,x=>x.amount),expense=sumM(out,x=>x.amount),sv=sumM(out.filter(x=>x.cat==='savings'),x=>x.amount);
 return{income,expense,net:(cents(income)-cents(expense))/100,sv,spend:(cents(expense)-cents(sv))/100,by,byIn}}
function monthFin(k){return finStats(doc('m-'+k).tx)}
function totalBalance(){const p=P();let s=cents(p.start_balance);for(const k in p.mt)s+=cents(p.mt[k].in)-cents(p.mt[k].out);return s/100}
function totalSavings(){const p=P();let s=0;for(const k in p.mt)s+=cents(p.mt[k].sv);return s/100}
function budgetInfo(d){const p=P(),k=mk(d),f=monthFin(k);const days=dim(k),dayN=+d.slice(8);const left=days-dayN+1;
 const spentToday=sumM(txOn(d).filter(x=>x.type==='out'&&x.cat!=='savings'),x=>x.amount);const before=(cents(f.spend)-cents(spentToday))/100;
 const remain=(cents(p.month_budget)-cents(f.spend))/100;const allow=r2((num(p.month_budget)-before)/left-spentToday);
 return{budget:num(p.month_budget),spent:f.spend,remain,allow,daysLeft:left,spentToday}}
function limitAlerts(k){const p=P(),f=monthFin(k),out=[];for(const c in p.limits){const lim=num(p.limits[c]);const s=f.by[c]||0;if(lim>0&&s>lim)out.push({c,over:r2(s-lim),s,lim,lvl:'over'});else if(lim>0&&s>=lim*.8)out.push({c,s,lim,lvl:'near'})}return out}
const healthOn=d=>doc('health').recs.find(x=>x.date===d);
function healthRec(d){const h=doc('health');let r=h.recs.find(x=>x.date===d);if(!r){r={id:uid(),date:d,water:0};h.recs.push(r);h.recs.sort((a,b)=>a.date.localeCompare(b.date))}return r}
function weights(){return doc('health').recs.filter(x=>num(x.weight)>0).sort((a,b)=>a.date.localeCompare(b.date))}
function latestWeight(beforeOrOn){const w=weights().filter(x=>!beforeOrOn||x.date<=beforeOrOn);return w.length?num(w[w.length-1].weight):0}
function age(){const p=P();return p.birth?(+today().slice(0,4))-p.birth:0}
function mealsOn(d){return Mo(d).meals.filter(x=>x.date===d).sort(byTime)}
function nutri(list){const s={kcal:0,p:0,f:0,c:0,price:0};for(const m of list){s.kcal+=num(m.kcal);s.p+=num(m.p);s.f+=num(m.f);s.c+=num(m.c);s.price+=cents(m.price)}s.price/=100;return s}
function workoutsOn(d){return Mo(d).workouts.filter(x=>x.date===d)}
function goalStats(g){
 if(g.metric==='weight'){const ws=weights();const st=num(g.mstart)||(ws.find(x=>x.date>=g.start)||ws[0]||{}).weight||0;const cur=latestWeight();const tg=num(g.mtarget);
  if(!tg||!st||!cur||st===tg)return{p:0,txt:tg?'':t('set_target')};return{p:clamp((num(st)-cur)/(num(st)-tg)),txt:t('weight_left',{x:fmt1(Math.max(0,r2(cur-tg)))})}}
 if(g.metric==='savings'){const tg=num(g.mtarget);const s=sumM(rangeTx(g.start,g.end).filter(x=>x.type==='out'&&x.cat==='savings'),x=>x.amount);return{p:tg?clamp(s/tg):0,txt:fmtM(s)+' / '+(tg?fmtM(tg):t('set_target'))}}
 const ts=rangeTasks(g.start,g.end).filter(x=>x.goal===g.id);const d=ts.filter(x=>x.done).length;const mins=ts.reduce((s,x)=>s+num(x.dur),0);
 return{p:ts.length?d/ts.length:0,txt:t('sessions_n',{d,t:ts.length})+' · '+t('total_h',{x:fmt1(r2(mins/60))}),total:ts.length,done:d,mins}}
function goalState(g){if(g.status==='paused')return'paused';const s=goalStats(g);return s.p>=1||g.status==='done'?'done':'active'}
// ===== plan generator =====
function overlaps(ex,start,dur){return ex.some(x=>{const a=hm2m(x.time),b=a+Math.max(5,num(x.dur));return start<b&&a<start+dur})}
function findSlot(ex,pref,dur){const p=hm2m(pref||'09:00');const cand=[p];for(let i=30;i<=16*60;i+=30){cand.push(p+i,p-i)}for(const c of cand){if(c<360||c+dur>1410)continue;if(!overlaps(ex,c,dur))return m2hm(c)}return null}
function generate(from,to,onlyGoal){const p=P();let n=0;generate.miss=0;const touched=new Set();
 for(let d=from,i=0;d<=to&&i<400;d=addD(d,1),i++){const m=Mo(d),w=dow(d);const ex=m.tasks.filter(x=>x.date===d);
  if(!onlyGoal)for(const it of p.template){if(!(it.days||[]).includes(w))continue;const gen='t:'+it.id;if(ex.some(x=>x.gen===gen)||m.skip.includes(d+'|'+gen))continue;
   const tk={id:uid(),date:d,time:it.time,dur:num(it.dur)||30,title:it.title,cat:it.cat||'personal',cost:num(it.cost),gen,done:false,remind:true};m.tasks.push(tk);ex.push(tk);n++;touched.add(mk(d))}
  for(const g of p.goals){if(onlyGoal&&g.id!==onlyGoal)continue;if(g.status!=='active'||!g.time||d<g.start||d>g.end||!(g.days||[]).includes(w))continue;const gen='g:'+g.id;
   if(ex.some(x=>x.gen===gen)||m.skip.includes(d+'|'+gen))continue;const dur=num(g.dur)||60;const tm=findSlot(ex,g.time,dur);if(!tm){generate.miss++;continue}
   const tk={id:uid(),date:d,time:tm,dur,title:g.title,cat:g.cat||'study',cost:0,gen,goal:g.id,done:false,remind:true};m.tasks.push(tk);ex.push(tk);n++;touched.add(mk(d))}}
 for(const k of touched)save('m-'+k);if(generate.miss)setTimeout(()=>toast(t('no_slot',{n:generate.miss}),'amb'),400);return n}
function clearFuture(pred){const td=today(),nm=nowP().min;let k=mk(td);const touched=new Set();for(let i=0;i<3;i++,k=addMo(k,1)){const m=doc('m-'+k);const before=m.tasks.length;
 m.tasks=m.tasks.filter(x=>!(pred(x)&&!x.done&&!x.skip&&(x.date>td||(x.date===td&&hm2m(x.time)>nm))));if(m.tasks.length!==before)touched.add(k)}for(const k of touched)save('m-'+k)}
// ===== sample data =====
function seedSample(){const p=P(),td=today(),end=mk(td)+'-'+pad(dim(mk(td)));const W6=[1,2,3,4,5,6],ALL=[0,1,2,3,4,5,6];const T=(a,b)=>b?a[1]:a[0];const r=lang==='ru';
 const tp=[['05:30',15,['Бедоршавӣ','Подъём'],'personal',ALL],['06:00',20,['Машқи пагоҳирӯзӣ','Утренняя зарядка'],'sport',ALL],['06:30',30,['Наҳорӣ','Завтрак'],'meal',ALL],
  ['07:00',45,['Омодагӣ ба донишгоҳ','Сборы в университет'],'personal',W6],['08:00',300,['Дарсҳо','Занятия'],'study',W6],['13:30',30,['Хӯроки нисфирӯзӣ','Обед'],'meal',ALL],
  ['14:00',45,['Истироҳат','Отдых'],'rest',ALL],['19:00',30,['Шом','Ужин'],'meal',ALL],['22:00',15,['Ҷамъбасти рӯз','Итоги дня'],'personal',ALL],['23:00',390,['Хоб','Сон'],'rest',ALL]];
 p.template=tp.map(x=>({id:uid(),time:x[0],dur:x[1],title:T(x[2],r),cat:x[3],days:x[4]}));
 const gs=[[['Омӯзиши забони англисӣ','Изучение английского'],'study','high',W6,'16:00',60],[['Омӯзиши ҳуқуқ','Изучение права'],'study','high',W6,'15:00',60],
  [['Машқ дар толори варзиш','Тренировка в зале'],'sport','mid',[1,3,5],'17:00',90],[['Омӯзиши барномасозӣ','Изучение программирования'],'study','mid',[1,2,3,4,5],'20:00',60],
  [['Хондани китоб','Чтение книги'],'reading','mid',ALL,'21:00',45],[['Иҷрои корҳои шахсӣ','Личные дела'],'personal','low',[0],'10:00',120]];
 p.goals=gs.map(x=>({id:uid(),title:T(x[0],r),desc:'',cat:x[1],prio:x[2],days:x[3],time:x[4],dur:x[5],start:td,end,status:'active',metric:'sessions'}));
 p.goals.push({id:uid(),title:r?'Снижение веса':'Кам кардани вазн',desc:'',cat:'health',prio:'mid',days:[],time:'',dur:0,start:td,end,status:'active',metric:'weight',mtarget:0});
 p.goals.push({id:uid(),title:r?'Накопить 1 000 сомони':'Пасандози 1 000 сомонӣ',desc:'',cat:'finance',prio:'high',days:[],time:'',dur:0,start:td,end,status:'active',metric:'savings',mtarget:1000});
 const L=[[['Лағмон','Лагман'],600,20],[['Шӯрбо','Шурпа'],550,18],[['Оши палав','Плов'],750,22],[['Манту','Манты'],650,20],[['Оши палав','Плов'],750,22],[['Қурутоб','Курутоб'],600,18],[['Шӯрбо','Шурпа'],550,18]];
 p.meal_plan={};for(let w=0;w<7;w++)p.meal_plan[w]={breakfast:{name:r?'Яйца, лепёшка и чай':'Тухм, нон ва чой',kcal:450,price:8},lunch:{name:T(L[w][0],r),kcal:L[w][1],price:L[w][2]},dinner:{name:r?'Курица с рисом и салатом':'Мурғ бо биринҷ ва салат',kcal:650,price:20},snack:{name:r?'Фрукты и йогурт':'Мева ва йогурт',kcal:250,price:10}};
 const m=Mo(td);m.shop.push({id:uid(),title:r?'Продукты на неделю':'Хариди ҳафта',date:td,status:'open',items:[[['Тухм','Яйца'],10,'pc',15],[['Гӯшт','Мясо'],1,'kg',100],[['Биринҷ','Рис'],2,'kg',30],[['Мева','Фрукты'],1,'kg',20],[['Йогурт','Йогурт'],2,'pc',16]].map(x=>({id:uid(),name:T(x[0],r),qty:x[1],unit:x[2],plan:x[3],real:null,bought:false}))});
 save('m-'+mk(td));p.setup=true;save('profile');return generate(td,end)}
