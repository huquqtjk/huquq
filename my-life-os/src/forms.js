// ===== sheet, dialogs, toasts =====
function openSheet(title,body){$('#sh_t').textContent=title;$('#sh_b').innerHTML=body;const s=$('#sheet');s.hidden=false;requestAnimationFrame(()=>s.classList.add('open'));const f=$('#sh_b input:not([type=hidden]):not([type=checkbox]),#sh_b textarea');if(f&&matchMedia('(min-width:700px)').matches)f.focus()}
function closeSheet(){const s=$('#sheet');s.classList.remove('open');setTimeout(()=>{if(!s.classList.contains('open')){s.hidden=true;$('#sh_b').innerHTML='';if(deferRender){deferRender=false;render()}}},200)}
function ask(msg,ok=t('confirm'),danger=true){return new Promise(res=>{const d=$('#dlg');d.querySelector('p').textContent=msg;const b=d.querySelector('.ok');b.textContent=ok;b.className='btn ok'+(danger?' red':'');d.hidden=false;
 const done=v=>{d.hidden=true;b.onclick=c.onclick=null;res(v)};const c=d.querySelector('.no');c.textContent=t('cancel');b.onclick=()=>done(true);c.onclick=()=>done(false);b.focus()})}
function toast(msg,kind='',action){const el=document.createElement('div');el.className='toast '+kind;el.innerHTML=`<span></span>`;el.firstChild.textContent=msg;
 if(action){const b=document.createElement('button');b.textContent=action.label;b.onclick=()=>{action.fn();el.remove()};el.append(b)}const box=$('#toasts');box.append(el);while(box.children.length>2)box.firstChild.remove();setTimeout(()=>el.remove(),action?7000:kind==='rem'?15000:3200)}
const chkDays=(name,sel)=>`<div class="days">${[1,2,3,4,5,6,0].map(i=>`<label><input type="checkbox" name="${name}" value="${i}" ${sel.includes(i)?'checked':''}><span>${DOWS[LI()][i]}</span></label>`).join('')}</div>`;
const fdNum=(fd,k)=>num(fd.get(k));
// ===== find helpers =====
function findIn(kind,id,hint){const keys=new Set();if(hint)keys.add('m-'+mk(hint));let k=mk(today());for(let i=0;i<4;i++){keys.add('m-'+k);keys.add('m-'+addMo(k,i+1));k=addMo(k,-1)}for(const x of P().months||[])keys.add(x);
 for(const key of keys){const m=doc(key);const i=(m[kind]||[]).findIndex(x=>x.id===id);if(i>=0)return{m,key,i,x:m[kind][i]}}return null}
function removeItem(kind,id,hint,silent){const r=findIn(kind,id,hint);if(!r)return null;r.m[kind].splice(r.i,1);if(kind==='tasks'&&r.x.gen)r.m.skip.push(r.x.date+'|'+r.x.gen);trash(kind,r.key,r.x);save(r.key);
 if(!silent){const tid=P().trash[0].id;toast(t('deleted'),'',{label:t('undo'),fn:()=>{restoreTrash(tid);render()}})}return r.x}
function putItem(kind,item){const key='m-'+mk(item.date);const m=doc(key);(m[kind]=m[kind]||[]).push(item);save(key)}
// ===== task forms =====
function sheetTask(x,isNew){const gs=P().goals.filter(g=>!g.metric||g.metric==='sessions');
 openSheet(isNew?t('new_task'):t('task'),`<form data-f="task" data-id="${isNew?'':x.id}" data-d="${x.date}" class="fgrid">
 ${fld(t('title'),inp('title',x.title,'text','required maxlength="120"'),'full')}${fld(t('date'),inp('date',x.date,'date','required'))}${fld(t('time'),inp('time',x.time||'09:00','time','required'))}
 ${fld(t('dur'),inp('dur',x.dur||60,'number','min="5" step="5" inputmode="numeric"'))}${fld(t('category'),sel('cat',TCAT,x.cat||'personal',c=>t('tc_'+c)))}
 ${fld(t('goal'),sel('goal',['',...gs.map(g=>g.id)],x.goal||'',v=>v?(gs.find(g=>g.id===v)||{}).title:'—'))}${fld(t('cost'),inp('cost',x.cost||'','number','min="0" step="0.01" inputmode="decimal"'))}
 ${fld(t('note'),inp('note',x.note||''),'full')}<label class="sw full"><input type="checkbox" name="remind" ${x.remind!==false?'checked':''}> ${t('remind')}</label>
 <button class="btn full">${t('save')}</button></form>
 ${isNew?'':`<div class="acts"><button class="btn ${x.done?'ghost':'grn'}" data-a="toggleTask" data-id="${x.id}" data-d="${x.date}" data-close="1">${ico('check',16)} ${x.done?t('mark_undone'):t('mark_done')}</button><button class="btn ghost" data-a="skipTask" data-id="${x.id}" data-d="${x.date}">${ico('skip',16)} ${t('skip')}</button><button class="btn ghost" data-a="moveTask" data-id="${x.id}" data-d="${x.date}">${ico('move',16)} ${t('move')}</button><button class="btn ghost red" data-a="delTask" data-id="${x.id}" data-d="${x.date}">${ico('trash',16)} ${t('del')}</button></div>`}`)}
const REASONS=[['Вақт нарасид','Не хватило времени'],['Хаста будам','Устал'],['Фаромӯш кардам','Забыл'],['Кори дигар пеш омад','Появилось другое дело'],['Бемор будам','Болел'],['Ҳавас набуд','Не было желания']];
// ===== finance forms =====
function sheetTx(x,isNew){const out=x.type!=='in';openSheet(isNew?(out?t('new_exp'):t('new_inc')):(out?t('expense'):t('income')),`<form data-f="tx" data-id="${isNew?'':x.id}" data-d="${x.date}" class="fgrid">
 <div class="seg full"><label><input type="radio" name="type" value="out" data-c="txType" ${out?'checked':''}><span>${t('expense')}</span></label><label><input type="radio" name="type" value="in" data-c="txType" ${out?'':'checked'}><span>${t('income')}</span></label></div>
 ${fld(t('title'),inp('title',x.title,'text','required maxlength="120"'),'full')}
 ${fld(t('category'),sel('cat_out',EXP,out?x.cat:'food',c=>t('c_'+c)),'c-out'+(out?'':' hide'))}${fld(t('category'),sel('cat_in',INC,out?'salary':x.cat,c=>t('c_'+c)),'c-in'+(out?' hide':''))}
 ${fld(t('pay'),sel('pay',PAY,x.pay||'cash',c=>t('pay_'+c)))}
 ${fld(t('price'),inp('price',x.price??x.amount??'','number','required min="0" step="0.01" inputmode="decimal" data-c="txCalc"'))}${fld(t('qty'),inp('qty',x.qty||1,'number','min="0.001" step="any" inputmode="decimal" data-c="txCalc"'))}
 <p class="full tot">${t('total')}: <b id="txTotal">${fmtM(x.amount||0)}</b></p>
 ${fld(t('date'),inp('date',x.date,'date','required'))}${fld(t('time'),inp('time',x.time||nowP().time,'time'))}${fld(t('note'),inp('note',x.note||''),'full')}
 ${fld(t('receipt'),'<input type="file" name="receipt" accept="image/*">','full')}${x.receipt?`<button type="button" class="btn ghost sm full" data-a="viewReceipt" data-id="${x.id}">${ico('img',16)} ${t('open')}</button>`:''}
 <button class="btn full">${t('save')}</button></form>${isNew?'':`<div class="acts"><button class="btn ghost red" data-a="delTx" data-id="${x.id}" data-d="${x.date}">${ico('trash',16)} ${t('del')}</button></div>`}`)}
async function shrinkImage(file,max=900,q=.62){const url=URL.createObjectURL(file);try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});const s=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}finally{URL.revokeObjectURL(url)}}
function checkLimit(cat,d){const p=P();const lim=num(p.limits[cat]);if(!lim)return;const s=monthFin(mk(d)).by[cat]||0;if(s>lim)toast(t('over_limit',{c:catName(cat),x:fmtM(r2(s-lim))}),'red');else if(s>=lim*.8)toast(t('near_limit')+': '+catName(cat)+' '+fmtM(s)+' / '+fmtM(lim),'amb')}
// ===== AI-free answers (used when AI is unavailable) =====
function localAnswer(q){const s=q.toLowerCase(),d=today();
 if(/(чӣ кор|вазиф|задач|что у меня|дела)/.test(s)){const ts=tasksOn(d);return ts.length?ts.map(x=>`${x.done?'✓':x.skip?'✗':'•'} ${x.time} — ${x.title} (${fmtDur(x.dur)})`).join('\n'):t('no_tasks')}
 if(/(сарф|харҷ|потрат|расход)/.test(s)){const f=finStats(txOn(d));return`${t('expense')} (${t('today').toLowerCase()}): ${fmtM(f.expense)}\n${txOn(d).filter(x=>x.type==='out').map(x=>`• ${x.title} — ${fmtM(x.amount)}`).join('\n')}`}
 if(/(охири моҳ|боқӣ|конца месяца|останется)/.test(s)){const b=budgetInfo(d);return`${t('month_budget')}: ${fmtM(b.budget)}\n${t('spent')}: ${fmtM(b.spent)}\n${t('budget_left')}: ${fmtM(b.remain)}\n${t('can_spend')}: ${fmtM(Math.max(0,b.allow))} · ${b.daysLeft} ${t('day_of')}\n${t('total_balance')}: ${fmtM(totalBalance())}`}
 if(/(ақиб|отста)/.test(s)){const ws=weekDates(d).filter(x=>x<=d);const ts=ws.flatMap(tasksOn);const miss=ts.filter(x=>!x.done);const rs={};for(const x of miss)if(x.skip)rs[x.skip]=(rs[x.skip]||0)+1;
  return`${t('plan_pct')}: ${pct(ts.length-miss.length,ts.length)}%\n${t('skipped')}: ${miss.length}\n${Object.entries(rs).sort((a,b)=>b[1]-a[1]).map(([r,n])=>`• ${r}: ${n}`).join('\n')}`}
 return t('ai_off')}
