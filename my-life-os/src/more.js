// ===== reports =====
function repRange(tab,d){if(tab==='week'){const w=weekDates(d);return[w[0],w[6]]}if(tab==='month'){const k=mk(d);return[k+'-01',k+'-'+pad(dim(k))]}return[d,d]}
function repData(tab,d){const p=P();const[a,b]=repRange(tab,d);const td=today(),nm=nowP().min;
 const tasks=rangeTasks(a,b).sort(byTime),tx=rangeTx(a,b).sort(byTime),meals=rangeOf('meals',a,b).sort(byTime),wos=rangeOf('workouts',a,b).sort(byTime);
 const hr=doc('health').recs.filter(x=>x.date>=a&&x.date<=b).sort((x,y)=>x.date.localeCompare(y.date));
 const done=tasks.filter(x=>x.done),past=tasks.filter(x=>!x.done&&(x.skip||x.date<td||(x.date===td&&hm2m(x.time)+num(x.dur)<=nm))),fut=tasks.filter(x=>!x.done&&!past.includes(x));
 const fs=finStats(tx);const nu=nutri(meals);const plan=tasks.reduce((s,x)=>s+num(x.dur),0),dm=done.reduce((s,x)=>s+num(x.dur),0);
 const wsAll=weights();const wIn=wsAll.filter(x=>x.date>=a&&x.date<=b);const wBefore=wsAll.filter(x=>x.date<a);const w0=wBefore.length?num(wBefore[wBefore.length-1].weight):wIn.length?num(wIn[0].weight):0;const w1=wIn.length?num(wIn[wIn.length-1].weight):0;
 const avg=(arr,k)=>{const v=arr.map(x=>num(x[k])).filter(x=>x>0);return v.length?r2(v.reduce((s,x)=>s+x,0)/v.length):0};
 const reasons={};for(const x of past)if(x.skip)reasons[x.skip]=(reasons[x.skip]||0)+1;const topR=Object.entries(reasons).sort((x,y)=>y[1]-x[1]);
 const days=daysBetween(a,b)+1;const kcalDays=new Set(meals.map(x=>x.date)).size||1;
 const goals=p.goals.filter(g=>g.start<=b&&g.end>=a).map(g=>({g,s:goalStats(g)}));
 const lim=[];for(const c in p.limits){const l=num(p.limits[c])*(tab==='month'?1:tab==='week'?7/dim(mk(a)):1/dim(mk(a)));const s=fs.by[c]||0;if(l>0&&s>l)lim.push({c,over:r2(s-l)})}
 const probs=[];if(topR.length)probs.push(t('reason_top',{r:topR[0][0]}));for(const x of lim)probs.push(t('over_limit',{c:catName(x.c),x:fmtM(x.over)}));
 const aw=avg(hr,'water'),as=avg(hr,'sleep');if(hr.length&&aw&&aw<p.water_goal*.8)probs.push(t('rec_water'));if(hr.length&&as&&as<p.sleep_goal-.5)probs.push(t('rec_sleep',{x:p.sleep_goal}));
 const doneP=pct(done.length,done.length+past.length);if(tasks.length&&doneP<60)probs.push(t('plan_pct')+': '+doneP+'%');
 const recs=[];if(tasks.length&&doneP<70)recs.push(t('rec_tasks',{p:doneP}));for(const x of lim)recs.push(t('rec_over',{c:catName(x.c),x:fmtM(x.over)}));
 if(fs.income>0&&fs.sv/fs.income<.1)recs.push(t('rec_save',{p:pct(fs.sv,fs.income)}));if(hr.length&&aw&&aw<p.water_goal*.8)recs.push(t('rec_water'));if(hr.length&&as&&as<p.sleep_goal-.5)recs.push(t('rec_sleep',{x:p.sleep_goal}));if(!recs.length)recs.push(t('rec_good'));
 return{a,b,tab,tasks,done,past,fut,doneP,fs,tx,meals,nu,wos,hr,plan,dm,w0,w1,aw,as,topR,goals,probs,recs,days,kcalAvg:r2(nu.kcal/kcalDays),bal:totalBalance()}}
function vReports(){const tab=ui.repTab,d=ui.repDate;const R=repData(tab,d);const lbl=tab==='day'?relDay(d):tab==='week'?fmtDate(R.a)+' – '+fmtDate(R.b):fmtMonth(mk(d));
 const kv=(k,v,c='')=>`<p><span>${esc(k)}</span><b class="${c}">${v}</b></p>`;const fs=R.fs;
 const catRows=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="lim"><div class="row sb"><span><i class="dot" style="background:${COL[c]}"></i>${esc(catName(c))}</span><b>${fmtM(v)}</b></div>${pbar(v/Math.max(...Object.values(o)),COL[c])}</div>`).join('');
 let body=`<div class="rhead"><img src="${ICON}" alt="" width="44" height="44"><div><b>MY LIFE OS — ${t('rep_'+tab)}</b><small>${esc(lbl)} · ${esc(P().name||'')}</small></div></div>
 <section class="card"><div class="sgrid s3">${kv(t('plan_pct'),R.doneP+'%',R.doneP>=70?'g':'r')}${kv(t('done'),R.done.length+' / '+R.tasks.length)}${kv(t('skipped'),R.past.length,'r')}
 ${kv(t('income'),fmtM(fs.income),'g')}${kv(t('expense'),fmtM(fs.expense),'r')}${kv(t('net'),fmtM(fs.net))}${kv(t('savings'),fmtM(fs.sv),'gold')}${kv(t('total_balance'),fmtM(R.bal))}${kv(t('efficiency'),pct(R.dm,R.plan)+'%')}</div></section>`;
 if(tab==='day'){body+=`<section class="card"><h3>${t('done')}</h3>${R.done.map(x=>`<p class="li"><span class="mut">${x.time}</span><b>${esc(x.title)}</b><span class="g">${ico('check',14)}</span></p>`).join('')||`<p class="mut">—</p>`}
  <h3>${t('skipped')}</h3>${R.past.map(x=>`<p class="li"><span class="mut">${x.time}</span><b>${esc(x.title)}</b><span class="r sm">${esc(x.skip||'—')}</span></p>`).join('')||`<p class="mut">—</p>`}</section>
  <section class="card"><h3>${t('m_food')} · ${t('m_workout')} · ${t('m_health')}</h3><div class="sgrid s3">${kv(t('calories'),fmtN(R.nu.kcal)+' / '+fmtN(P().kcal_goal))}${kv(t('protein'),fmt1(r2(R.nu.p))+' г')}${kv(t('food_cost'),fmtM(R.nu.price))}
  ${kv(t('m_workout'),R.wos.length+' · '+R.wos.reduce((s,x)=>s+num(x.dur),0)+' '+t('min'))}${kv(t('water'),fmt1(r2(num((R.hr[0]||{}).water)/1000))+' '+t('l'))}${kv(t('sleep'),((R.hr[0]||{}).sleep||'—')+' '+t('h'))}${kv(t('weight'),R.w1?fmt1(R.w1)+' '+t('kg'):'—')}${kv(t('mood'),(R.hr[0]||{}).mood||'—')}</div></section>`}
 else{body+=`<section class="card"><h3>${t('plan_vs')}</h3>${R.goals.map(x=>`<div class="lim"><div class="row sb"><b>${esc(x.g.title)}</b><b>${Math.round(x.s.p*100)}%</b></div>${pbar(x.s.p,x.s.p>=1?'var(--green)':'var(--blue)')}<small class="mut">${esc(x.s.txt)}</small></div>`).join('')||`<p class="mut">—</p>`}</section>
  <section class="card"><h3>${t('fin_analysis')}</h3><div class="sgrid s3">${kv(t('expense')+' / '+t('day_of'),fmtM(r2(fs.expense/R.days)))}${kv(t('savings')+' %',pct(fs.sv,fs.income)+'%')}${kv(t('top_cat'),Object.keys(fs.by).length?esc(catName(Object.entries(fs.by).sort((a,b)=>b[1]-a[1])[0][0])):'—')}</div>
  <h3>${t('expense')}</h3>${catRows(fs.by)||'<p class="mut">—</p>'}<h3>${t('income')}</h3>${catRows(fs.byIn)||'<p class="mut">—</p>'}</section>
  <section class="card"><h3>${t('health_prog')}</h3><div class="sgrid s3">${kv(t('weight_change'),R.w0&&R.w1?(R.w1-R.w0>0?'+':'')+fmt1(r2(R.w1-R.w0))+' '+t('kg'):'—',R.w1<=R.w0?'g':'r')}${kv(t('avg_sleep'),R.as?fmt1(R.as)+' '+t('h'):'—')}${kv(t('avg_water'),R.aw?fmt1(r2(R.aw/1000))+' '+t('l'):'—')}
  ${kv(t('calories')+' / '+t('day_of'),fmtN(R.kcalAvg))}${kv(t('m_workout'),R.wos.length+' · '+fmtN(R.wos.reduce((s,x)=>s+num(x.dur),0))+' '+t('min'))}${kv(t('w_kcal'),fmtN(R.wos.reduce((s,x)=>s+num(x.kcal),0)))}</div></section>
  <section class="card"><h3>${t('problems')}</h3>${R.probs.map(x=>`<p class="li">${ico('fire',14)} ${esc(x)}</p>`).join('')||`<p class="g">${t('no_problems')}</p>`}</section>`;
  if(tab==='month')body+=`<section class="card"><h3>${t('goals_done')}</h3>${R.goals.filter(x=>x.s.p>=1).map(x=>`<p class="li g">${ico('check',14)} ${esc(x.g.title)}</p>`).join('')||'<p class="mut">—</p>'}<h3>${t('goals_not')}</h3>${R.goals.filter(x=>x.s.p<1).map(x=>`<p class="li">${esc(x.g.title)} — ${Math.round(x.s.p*100)}%</p>`).join('')||'<p class="mut">—</p>'}</section>
   <section class="card"><h3>${t('recs')}</h3>${R.recs.map(x=>`<p class="li">${ico('spark',14)} ${esc(x)}</p>`).join('')}<div id="aiRep"></div></section>`}
 return`${tabs('repTab',tab,[['day',t('t_day')],['week',t('t_week')],['month',t('t_month')]])}${dateNav('repNav',d,lbl)}
 <div class="row gap"><button class="btn ghost" data-a="exportPdf">${ico('dl',18)} PDF</button><button class="btn ghost" data-a="exportXls">${ico('dl',18)} Excel</button>${tab==='month'?`<button class="btn ghost" data-a="aiReport">${ico('bot',18)} ${t('ai_analyze')}</button>`:''}</div>
 <div id="repBody">${body}</div>`}
// ===== AI =====
function vAI(){const p=P();const msgs=p.ai.slice(-30);
 return`<p class="note">${ico('lock',14)} ${t('ai_privacy')}</p>${aiAvailable()?'':`<div class="alert amb">${ico('bot',18)}<div>${t('ai_need_key')} <button class="lnk" data-a="go" data-v="options">${t('m_settings')} ${ico('right',14)}</button></div></div>`}<div class="chat" id="chat"><div class="msg a">${t('ai_hi')}</div>
 ${msgs.map(m=>`<div class="msg ${m.role==='user'?'u':'a'}"></div>`).join('')}<div id="stream"></div><div id="props">${propsHtml('chat')}</div></div>
 <div class="chips">${['q1','q2','q3','q4','q5','q6','q7'].map(q=>`<button class="chip" data-a="aiQ" data-v="${q}">${esc(t(q))}</button>`).join('')}</div>
 <form class="ask" data-f="ai"><textarea name="q" rows="2" placeholder="${esc(t('ai_ph'))}" required></textarea><button class="btn" aria-label="${t('send')}" ${ui.aiBusy?'disabled':''}>${ico('send',18)}</button></form>
 ${msgs.length?`<button class="lnk" data-a="aiClear">${t('clear_chat')}</button>`:''}`}
function fillChat(){const msgs=P().ai.slice(-30);const els=document.querySelectorAll('#chat .msg:not(:first-child)');els.forEach((el,i)=>{el.textContent=(msgs[i]||{}).text||''});const c=$('#chat');if(c)c.scrollTop=c.scrollHeight;window.scrollTo(0,document.body.scrollHeight)}
function propsHtml(kind='chat'){return ui.props.map((x,i)=>x.kind!==kind?'':`<div class="prop ${x.st||''}"><small>${ico('spark',14)} ${t('ai_proposal')}</small><b>${esc(x.label)}</b><ul>${x.lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>${x.st?`<p class="sm ${x.st==='ok'?'g':'mut'}">${x.st==='ok'?t('applied'):t('rejected')}</p>`:`<div class="row gap"><button class="btn sm grn" data-a="propOk" data-v="${i}">${t('confirm')}</button><button class="btn sm ghost" data-a="propNo" data-v="${i}">${t('reject')}</button></div>`}</div>`).join('')}
function aiContext(){const d=today(),n=nowP(),p=P();const L=[];const tl=x=>`[${x.id}] ${x.date} ${x.time} (${x.dur} мин) ${x.title} — ${x.done?'иҷро шуд':x.skip?'иҷро нашуд: '+x.skip:'дар нақша'}${num(x.cost)?' · '+x.cost+' TJS':''}`;
 L.push(`ҲОЗИР: ${d} (${DOWN[0][dow(d)]}), соат ${n.time}, минтақа Asia/Dushanbe. Асъор: сомонӣ (TJS). Номи корбар: ${p.name||'—'}.`);
 L.push('ВАЗИФАҲОИ ИМРӮЗ:\n'+(tasksOn(d).map(tl).join('\n')||'нест'));L.push('ВАЗИФАҲОИ ФАРДО:\n'+(tasksOn(addD(d,1)).map(tl).join('\n')||'нест'));
 const ws=weekDates(d);L.push('ҲАФТАИ ҶОРӢ (иҷро): '+ws.map(x=>{const s=dayStats(x);return`${x} ${s.done}/${s.total}${s.skipped?' (иҷронашуда '+s.skipped+')':''}`}).join('; '));
 const bi=budgetInfo(d),mf=monthFin(mk(d)),tf=finStats(txOn(d));
 L.push(`МОЛИЯИ ИМРӮЗ: даромад ${tf.income}, хароҷот ${tf.expense}. Амалиётҳо: ${txOn(d).map(x=>`${x.type==='in'?'+':'-'}${x.amount} ${x.title} (${x.cat})`).join('; ')||'нест'}`);
 L.push(`МОЛИЯИ МОҲ (${mk(d)}): даромад ${mf.income}, хароҷот ${mf.expense}, аз он пасандоз ${mf.sv}, буҷети моҳ ${bi.budget}, сарфшуда (бе пасандоз) ${bi.spent}, боқимондаи буҷет ${bi.remain}, рӯзҳои боқимонда ${bi.daysLeft}, имрӯз метавон харҷ кард ${bi.allow}. Бақияи умумӣ ${totalBalance()}. Пасандози умумӣ ${totalSavings()}.`);
 L.push('ХАРОҶОТ АЗ РӮИ КАТЕГОРИЯ / ЛИМИТ: '+EXP.map(c=>`${c}: ${mf.by[c]||0}/${num(p.limits[c])||'-'}`).join(', '));
 L.push('ҚАРЗҲО: '+(p.debts.filter(x=>!x.paid).map(x=>`${x.type==='owe'?'ман қарздорам':'ба ман қарздор'} ${x.person} ${x.amount}`).join('; ')||'нест'));
 L.push('ҲАДАФҲО: '+(p.goals.map(g=>{const s=goalStats(g);return`${g.title} (${g.start}..${g.end}, ${Math.round(s.p*100)}%, ${s.txt})`}).join('; ')||'нест'));
 const h=healthOn(d)||{};L.push(`САЛОМАТӢ ИМРӮЗ: об ${h.water||0} мл / ${p.water_goal}, хоб ${h.sleep||'-'} соат / ${p.sleep_goal}, қадам ${h.steps||'-'}, вазни охирин ${latestWeight()||'-'} кг, қад ${p.height||'-'} см.`);
 L.push('ВАЗН (охирин 10): '+weights().slice(-10).map(x=>x.date+' '+x.weight).join(', '));
 const nu=nutri(mealsOn(d));L.push(`ХӮРОКИ ИМРӮЗ: ${mealsOn(d).map(x=>x.name+' '+x.kcal+'ккал').join('; ')||'нест'}; ҳамагӣ ${nu.kcal} ккал аз ${p.kcal_goal}. Нақшаи хӯроки имрӯз: ${MEALT.map(k=>((p.meal_plan[dow(d)]||{})[k]||{}).name||'-').join(' / ')}`);
 L.push('МАШҚҲО (7 рӯз): '+(rangeOf('workouts',addD(d,-6),d).map(x=>`${x.date} ${x.name} ${x.dur}дақ`).join('; ')||'нест'));
 L.push('РӮЙХАТҲОИ ХАРИДИ КУШОДА: '+(Mo(d).shop.filter(s=>s.status==='open').map(s=>s.title+': '+s.items.map(i=>`${i.name} ${i.qty}${i.unit} ${i.plan}${i.bought?'✓':''}`).join(', ')).join(' | ')||'нест'));
 return L.join('\n')}
function aiTools(){const P_=()=>P();const q=(label,lines,fn)=>{ui.props.push({kind:'chat',label,lines,fn});return'Пешниҳод ба корбар нишон дода шуд; танҳо пас аз тасдиқи корбар татбиқ мешавад.'};
 return[
 {name:'get_tasks',description:'Get tasks between two dates (YYYY-MM-DD) inclusive.',inputSchema:{type:'object',properties:{from:{type:'string'},to:{type:'string'}},required:['from','to']},execute:i=>rangeTasks(i.from,i.to).slice(0,200).map(x=>({id:x.id,date:x.date,time:x.time,dur:x.dur,title:x.title,cat:x.cat,done:!!x.done,skip:x.skip||null}))},
 {name:'get_transactions',description:'Get money transactions between two dates inclusive. Amounts in TJS.',inputSchema:{type:'object',properties:{from:{type:'string'},to:{type:'string'}},required:['from','to']},execute:i=>rangeTx(i.from,i.to).slice(0,300).map(x=>({date:x.date,time:x.time,type:x.type,title:x.title,cat:x.cat,amount:x.amount}))},
 {name:'propose_tasks',description:'Propose new tasks for the schedule. The user must confirm. cat one of: '+TCAT.join(','),inputSchema:{type:'object',properties:{tasks:{type:'array',items:{type:'object',properties:{date:{type:'string'},time:{type:'string'},dur:{type:'number'},title:{type:'string'},cat:{type:'string'},cost:{type:'number'}},required:['date','time','title']}}},required:['tasks']},
  execute:i=>q(t('new_task'),(i.tasks||[]).map(x=>`${x.date} ${x.time} — ${x.title} (${x.dur||60} ${t('min')})`),()=>{for(const x of i.tasks||[])if(/^\d{4}-\d\d-\d\d$/.test(x.date))putItem('tasks',{id:uid(),date:x.date,time:/^\d\d:\d\d$/.test(x.time)?x.time:'09:00',dur:num(x.dur)||60,title:String(x.title).slice(0,120),cat:TCAT.includes(x.cat)?x.cat:'personal',cost:r2(x.cost),done:false,remind:true})})},
 {name:'propose_move_task',description:'Propose moving an existing task (by id) to a new date/time. User must confirm.',inputSchema:{type:'object',properties:{id:{type:'string'},date:{type:'string'},time:{type:'string'}},required:['id','date','time']},
  execute:i=>{const r=findIn('tasks',i.id);if(!r)throw new Error('task not found');return q(t('move'),[`${r.x.title}: ${r.x.date} ${r.x.time} → ${i.date} ${i.time}`],()=>moveTask(i.id,r.x.date,i.date,i.time))}},
 {name:'propose_delete_tasks',description:'Propose deleting tasks by id. User must confirm.',inputSchema:{type:'object',properties:{ids:{type:'array',items:{type:'string'}}},required:['ids']},
  execute:i=>q(t('del'),(i.ids||[]).map(id=>{const r=findIn('tasks',id);return r?r.x.date+' '+r.x.time+' '+r.x.title:id}),()=>{for(const id of i.ids||[])removeItem('tasks',id,null,true)})},
 {name:'propose_shopping_list',description:'Propose a shopping list with planned prices in TJS. unit one of pc,kg,g,l,pack. User must confirm.',inputSchema:{type:'object',properties:{title:{type:'string'},items:{type:'array',items:{type:'object',properties:{name:{type:'string'},qty:{type:'number'},unit:{type:'string'},price:{type:'number'}},required:['name','price']}}},required:['title','items']},
  execute:i=>q(t('new_list')+': '+i.title,(i.items||[]).map(x=>`${x.name} — ${x.qty||1} ${t('u_'+(UNITS.includes(x.unit)?x.unit:'pc'))} — ${fmtM(x.price)}`).concat([t('total')+': '+fmtM(sumM(i.items||[],x=>x.price))]),()=>{const d=today();const m=Mo(d);const l={id:uid(),title:String(i.title).slice(0,80),date:d,status:'open',items:(i.items||[]).map(x=>({id:uid(),name:String(x.name).slice(0,80),qty:num(x.qty)||1,unit:UNITS.includes(x.unit)?x.unit:'pc',plan:r2(x.price),real:null,bought:false}))};m.shop.push(l);ui.shopId=l.id;save('m-'+mk(d))})},
 {name:'propose_budget',description:'Propose a new monthly budget and/or per-category monthly limits (TJS). Categories: '+EXP.join(',')+'. User must confirm.',inputSchema:{type:'object',properties:{month_budget:{type:'number'},limits:{type:'object'}}},
  execute:i=>{const lim=i.limits||{};return q(t('limits'),[...(i.month_budget?[t('month_budget')+': '+fmtM(P_().month_budget)+' → '+fmtM(i.month_budget)]:[]),...Object.keys(lim).filter(c=>EXP.includes(c)).map(c=>`${catName(c)}: ${fmtM(num(P_().limits[c]))} → ${fmtM(lim[c])}`)],()=>{const p=P_();if(i.month_budget)p.month_budget=r2(i.month_budget);for(const c in lim)if(EXP.includes(c))p.limits[c]=r2(lim[c]);save('profile')})}},
 {name:'propose_transaction',description:'Propose recording an income (type in) or expense (type out) in TJS. User must confirm.',inputSchema:{type:'object',properties:{type:{type:'string'},title:{type:'string'},cat:{type:'string'},amount:{type:'number'},date:{type:'string'}},required:['type','title','amount']},
  execute:i=>q(i.type==='in'?t('new_inc'):t('new_exp'),[`${i.title} — ${fmtM(i.amount)} (${catName(i.cat||'other')})`],()=>{const d=/^\d{4}-\d\d-\d\d$/.test(i.date||'')?i.date:today();const type=i.type==='in'?'in':'out';const cats=type==='in'?INC:EXP;putItem('tx',{id:uid(),type,title:String(i.title).slice(0,120),cat:cats.includes(i.cat)?i.cat:(type==='in'?'other_in':'other'),price:r2(i.amount),qty:1,amount:r2(i.amount),date:d,time:nowP().time,pay:'cash'})})}]}
const AI_RULES=()=>`Ту ёрдамчии шахсии барномаи MY LIFE OS ҳастӣ. Ҷавобро ${lang==='ru'?'ба забони русӣ':'ба забони тоҷикии адабӣ (бо алифбои кириллӣ: ҳ, ҷ, ӣ, ӯ, қ, ғ)'} навис, кӯтоҳ ва фаҳмо.
Қоидаҳо: танҳо маълумоти воқеии зерро истифода бар; рақам аз худ насоз; агар маълумот набошад, рост бигӯ. Маблағҳо бо сомонӣ. Вақт аз рӯи Asia/Dushanbe.
Ҳеҷ гоҳ нагӯй, ки маълумотро тағйир додӣ: барои илова, интиқол, нест кардан ё тағйири маблағ танҳо асбобҳои propose_* -ро истифода бар — корбар худаш тасдиқ мекунад.
Дар масъалаҳои саломатӣ эҳтиёткор бош: ташхис нагузор, дору таъин накун, барои мушкилот ба духтур муроҷиат карданро маслиҳат деҳ.
Матнро бе Markdown-и мураккаб навис (рӯйхати оддӣ бо «•» мумкин).`;
let aiCtl=null;
// AI: дар Claude — sample; дар телефон — бо калиди шахсии Anthropic API (ихтиёрӣ, пулакӣ)
const hasOwnKey=()=>!window.claude&&!!LS.get('ai_key');
async function claudeApi(prompt,{tools,onText,max=1500}={}){const key=LS.get('ai_key');if(!key)throw{code:'not_granted'};
 const msgs=[{role:'user',content:prompt}],tdefs=(tools||[]).map(x=>({name:x.name,description:x.description,input_schema:x.inputSchema||{type:'object',properties:{}}}));let all='';
 for(let i=0;i<6;i++){const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
   body:JSON.stringify(Object.assign({model:LS.get('ai_model')||'claude-sonnet-5-5',max_tokens:max,messages:msgs},tdefs.length?{tools:tdefs}:{}))});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));
  const text=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');if(text){all=all?all+'\n'+text:text;if(onText)onText({text:all})}
  const uses=(j.content||[]).filter(c=>c.type==='tool_use');if(j.stop_reason!=='tool_use'||!uses.length)return all;
  msgs.push({role:'assistant',content:j.content});const results=[];
  for(const u of uses){const tl=(tools||[]).find(x=>x.name===u.name);let out;try{out=tl?await tl.execute(u.input||{}):'unknown tool'}catch(e){out='Error: '+(e.message||e)}results.push({type:'tool_result',tool_use_id:u.id,content:typeof out==='string'?out:JSON.stringify(out)})}
  msgs.push({role:'user',content:results})}
 return all||'…'}
async function llm(prompt,opts={}){const sample=window.claude?await claude.use('sample').catch(()=>null):null;
 if(sample){if(opts.json)return sample.json(prompt,{modelTier:'default',cache:false});const r=await sample(prompt,{tools:opts.tools,cache:false,signal:opts.signal,modelTier:'default',onText:opts.onText});return r.text}
 if(hasOwnKey()){const txt=await claudeApi(prompt+(opts.json?'\n\nОтветь ТОЛЬКО JSON, без пояснений и без ```.':''),opts);if(!opts.json)return txt;const m=txt.match(/\{[\s\S]*\}/);if(!m)throw new Error('JSON');return JSON.parse(m[0])}
 throw{code:'not_granted'}}
const aiAvailable=()=>!!window.claude||hasOwnKey()||syncMode==='api';
async function aiAsk(q){if(ui.aiBusy)return;const p=P();p.ai.push({role:'user',text:q,t:Date.now()});ui.aiBusy=true;save('profile');render();
 const st=$('#stream');if(st)st.innerHTML=`<div class="msg a typing">${t('ai_think')}</div>`;
 let answer='';try{
  if(window.claude||hasOwnKey()){const hist=p.ai.slice(-9,-1).map(m=>(m.role==='user'?'Корбар: ':'Ёрдамчӣ: ')+m.text).join('\n');aiCtl=new AbortController();
   answer=(await llm(`${AI_RULES()}\n\n=== МАЪЛУМОТИ КОРБАР ===\n${aiContext()}\n\n=== СУҲБАТИ ПЕШИНА ===\n${hist||'—'}\n\n=== САВОЛ ===\n${q}`,{tools:aiTools(),signal:aiCtl.signal,onText:({text})=>{const el=$('#stream .msg');if(el){el.classList.remove('typing');el.textContent=text}}}))||'…'}
  else if(syncMode==='api'){const r=await fetch(P().api.replace(/\/$/,'')+'/api/ai/ask/',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Token '+LS.get('token')},body:JSON.stringify({question:q,context:aiContext(),lang})});const j=await r.json();answer=j.answer||j.detail||'—'}
  else answer=t('ai_off')+'\n\n'+localAnswer(q)}
 catch(e){answer=e&&e.code==='not_granted'?t('ai_off')+'\n\n'+localAnswer(q):t('ai_err',{e:(e&&(e.message||e.code))||e})}
 p.ai.push({role:'assistant',text:answer,t:Date.now()});if(p.ai.length>40)p.ai.splice(0,p.ai.length-40);for(const m of p.ai)if(m.text.length>4000)m.text=m.text.slice(0,4000);
 ui.aiBusy=false;save('profile');render()}
async function aiPlan(){const txt=($('#planText').value||'').trim();ui.planText=txt;const from=$('#planFrom').value,to=$('#planTo').value,out=$('#planOut');if(!txt||!from||!to||to<from)return;
 if(!window.claude&&!hasOwnKey()){out.innerHTML=`<p class="alert amb">${t('ai_need_key')}</p>`;return}
 out.innerHTML=`<p class="mut">${t('ai_think')}</p>`;
 try{const v=await llm(`Ту барномарези касбӣ ҳастӣ. Нақшаи моҳонаи корбарро (матни зер) ба сохтори JSON табдил деҳ. Номҳоро ба забони ${lang==='ru'?'русӣ':'тоҷикӣ'} навис.
Давра: ${from} то ${to}. Реҷаи ҳозираи рӯз: ${P().template.map(x=>x.time+' '+x.title+' '+x.dur+'дақ').join('; ')||'нест'}.
Танҳо JSON баргардон бо ин шакл:
{"goals":[{"title":str,"desc":str,"cat":"study|reading|sport|health|finance|personal|work","prio":"high|mid|low","days":[0-6 (0=якшанбе)],"time":"HH:MM" ё "","dur":дақиқа,"metric":"sessions|weight|savings","mtarget":рақам ё 0}],
"template":[{"time":"HH:MM","dur":дақиқа,"title":str,"cat":"personal|meal|study|rest|sport|work","days":[0-6]}],"month_budget":рақам ё null}
Вақтҳоро тавре интихоб кун, ки бо ҳамдигар ва бо реҷаи ҳозира бархӯрд накунанд (06:00–22:30). template-ро танҳо агар корбар реҷаи рӯзро зикр карда бошад пур кун.
Матни корбар:\n${txt}`,{json:true});
  const goals=Array.isArray(v&&v.goals)?v.goals:[],tpl=Array.isArray(v&&v.template)?v.template:[];
  const lines=[...goals.map(g=>`${t('goal')}: ${g.title}${g.time?' · '+g.time+' · '+g.dur+' '+t('min'):''}${(g.days||[]).length?' · '+g.days.map(i=>DOWS[LI()][i]).join(' '):''}`),...tpl.map(x=>`${t('template')}: ${x.time} ${x.title}`),...(v&&v.month_budget?[t('month_budget')+': '+fmtM(v.month_budget)]:[])];
  ui.props.push({kind:'plan',label:t('ai_plan'),lines,fn:()=>{const p=P();for(const g of goals)p.goals.push({id:uid(),title:String(g.title||'').slice(0,120),desc:String(g.desc||''),cat:TCAT.includes(g.cat)?g.cat:'personal',prio:['high','mid','low'].includes(g.prio)?g.prio:'mid',days:(g.days||[]).map(Number).filter(x=>x>=0&&x<7),time:/^\d\d:\d\d$/.test(g.time||'')?g.time:'',dur:num(g.dur)||60,start:from,end:to,status:'active',metric:['weight','savings'].includes(g.metric)?g.metric:'sessions',mtarget:num(g.mtarget)});
   for(const x of tpl)if(/^\d\d:\d\d$/.test(x.time)&&!p.template.some(y=>y.time===x.time))p.template.push({id:uid(),time:x.time,dur:num(x.dur)||30,title:String(x.title).slice(0,80),cat:x.cat||'personal',days:(x.days||[0,1,2,3,4,5,6]).map(Number)});
   if(v.month_budget)p.month_budget=r2(v.month_budget);p.setup=true;save('profile');const n=generate(from<today()?today():from,to);toast(t('gen_done',{n}),'grn')}});
  render()}
 catch(e){out.innerHTML=`<p class="alert red">${esc(t('ai_err',{e:e.message||e.code||e}))}</p>`}}
async function aiReport(){const el=$('#aiRep');if(!window.claude&&!hasOwnKey()){el.innerHTML=`<p class="mut">${t('ai_need_key')}</p>`;return}
 const R=repData('month',ui.repDate);el.innerHTML=`<p class="mut">${t('ai_think')}</p>`;
 try{const res={text:await llm(`${AI_RULES()}\nДар асоси ҳисоботи моҳ 4–6 тавсияи мушаххас барои моҳи оянда деҳ (нақша, молия, саломатӣ). Ҳисобот:\nИҷрои нақша ${R.doneP}% (${R.done.length}/${R.tasks.length}); сабабҳо: ${R.topR.map(x=>x[0]+' '+x[1]).join(', ')||'-'}.\nДаромад ${R.fs.income}, хароҷот ${R.fs.expense}, пасандоз ${R.fs.sv}; аз рӯи категория: ${JSON.stringify(R.fs.by)}; лимитҳо: ${JSON.stringify(P().limits)}.\nВазн ${R.w0}→${R.w1}; хоби миёна ${R.as}; оби миёна ${R.aw} мл; машқҳо ${R.wos.length}.\nҲадафҳо: ${R.goals.map(x=>x.g.title+' '+Math.round(x.s.p*100)+'%').join('; ')}`,{onText:({text})=>{el.innerHTML='<div class="msg a"></div>';el.firstChild.textContent=text}})};
  el.innerHTML='<div class="msg a"></div>';el.firstChild.textContent=res.text}catch(e){el.innerHTML=`<p class="alert red">${esc(t('ai_err',{e:e.message||e.code||e}))}</p>`}}
// ===== files: downloads, exports =====
let DL=null;
async function saveFile(name,data,mime){if(window.claude){DL=DL||await claude.use('downloads').catch(()=>null);if(DL){try{await DL.save({filename:name,data});toast(t('saved_file'),'grn')}catch(e){if(e&&e.code!=='declined')toast(t('dl_fail')+' ('+(e.code||e)+')','red')}return}}
 const blob=data instanceof Blob?data:new Blob([data],{type:mime});
 if(window.AndroidBridge&&AndroidBridge.saveFile){const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(',')[1]||'');fr.readAsDataURL(blob)});AndroidBridge.saveFile(name,b64,mime);return}
 if(isIOS()){try{const file=new File([blob],name,{type:mime});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});return}}catch(e){if(e&&e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
const libs={};function loadLib(src){return libs[src]||(libs[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete libs[src];rej(new Error(t('lib_fail')))};document.head.append(s)}))}
const CDN='https://cdnjs.cloudflare.com/ajax/libs/';
// Дар версияи телефон китобхонаҳо аз папкаи vendor/ (бе интернет), вагарна аз CDN
async function lib(file,cdnPath){if(!window.claude){try{return await loadLib('vendor/'+file)}catch(e){}}return loadLib(CDN+cdnPath)}
function exportCsv(){const R=repData(ui.repTab,ui.repDate);const q=v=>{v=v==null?'':String(v);return/[",;\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};const rows=[];const sec=(title,head,list)=>{rows.push([],[title],head,...list)};
 rows.push(['MY LIFE OS',t('rep_'+R.tab),R.a+' — '+R.b],[t('plan_pct'),R.doneP+'%'],[t('income'),R.fs.income],[t('expense'),R.fs.expense],[t('savings'),R.fs.sv],[t('total_balance'),R.bal]);
 sec(t('m_plan'),[t('date'),t('time'),t('title'),t('dur'),t('status'),t('skip_reason')],R.tasks.map(x=>[x.date,x.time,x.title,x.dur,x.done?t('done'):x.skip?t('skipped'):t('inprog'),x.skip||'']));
 sec(t('transactions'),[t('date'),t('type'),t('title'),t('category'),t('amount')],R.tx.map(x=>[x.date,x.type==='in'?t('income'):t('expense'),x.title,catName(x.cat),x.type==='in'?x.amount:-x.amount]));
 sec(t('m_food'),[t('date'),t('title'),t('kcal'),t('price')],R.meals.map(x=>[x.date,x.name,x.kcal,x.price]));sec(t('m_health'),[t('date'),t('weight'),t('water'),t('sleep')],R.hr.map(x=>[x.date,x.weight||'',x.water||'',x.sleep||'']));
 sec(t('recs'),[],R.recs.map(x=>[x]));return saveFile(`MyLifeOS_${R.tab}_${R.a}.csv`,'\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n'),'text/csv')}
async function exportXls(){try{try{await lib('xlsx.full.min.js','xlsx/0.18.5/xlsx.full.min.js')}catch(e){toast(t('csv_note'),'amb');return exportCsv()}const R=repData(ui.repTab,ui.repDate);const X=window.XLSX;const wb=X.utils.book_new();
 const sum=[['MY LIFE OS',t('rep_'+R.tab)],[t('date'),R.a+' — '+R.b],[t('plan_pct'),R.doneP/100],[t('done'),R.done.length],[t('skipped'),R.past.length],[t('income'),R.fs.income],[t('expense'),R.fs.expense],[t('net'),R.fs.net],[t('savings'),R.fs.sv],[t('total_balance'),R.bal],[t('calories'),R.nu.kcal],[t('weight_change'),R.w0&&R.w1?r2(R.w1-R.w0):''],[t('avg_sleep'),R.as],[t('avg_water'),R.aw],[],[t('expense')+' — '+t('by_cat')],...Object.entries(R.fs.by).map(([c,v])=>[catName(c),v]),[],[t('recs')],...R.recs.map(x=>[x])];
 const add=(name,rows)=>{const ws=X.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map(()=>({wch:18}));X.utils.book_append_sheet(wb,ws,name.slice(0,31))};
 add(t('m_reports'),sum);add(t('m_plan'),[[t('date'),t('time'),t('title'),t('category'),t('dur'),t('status'),t('skip_reason'),t('cost')],...R.tasks.map(x=>[x.date,x.time,x.title,t('tc_'+x.cat),num(x.dur),x.done?t('done'):x.skip?t('skipped'):t('inprog'),x.skip||'',num(x.cost)])]);
 add(t('transactions'),[[t('date'),t('time'),t('type'),t('title'),t('category'),t('price'),t('qty'),t('amount'),t('pay'),t('note')],...R.tx.map(x=>[x.date,x.time,x.type==='in'?t('income'):t('expense'),x.title,catName(x.cat),num(x.price),num(x.qty),x.type==='in'?num(x.amount):-num(x.amount),t('pay_'+(x.pay||'cash')),x.note||''])]);
 add(t('m_food'),[[t('date'),t('time'),t('type'),t('title'),'г',t('kcal'),t('protein'),t('fat'),t('carbs'),t('price')],...R.meals.map(x=>[x.date,x.time,t(x.type),x.name,num(x.grams),num(x.kcal),num(x.p),num(x.f),num(x.c),num(x.price)])]);
 add(t('m_health'),[[t('date'),t('weight'),t('water')+' мл',t('sleep'),t('sleep_q'),t('steps'),t('activity'),t('mood')],...R.hr.map(x=>[x.date,num(x.weight)||'',num(x.water),num(x.sleep)||'',x.sleepq||'',num(x.steps)||'',num(x.activity)||'',x.mood||''])]);
 add(t('m_workout'),[[t('date'),t('w_name'),t('w_type'),t('dur'),t('w_weight'),t('sets'),t('reps'),t('kcal'),t('result')],...R.wos.map(x=>[x.date,x.name,t('wt_'+x.type),num(x.dur),num(x.weight),num(x.sets),num(x.reps),num(x.kcal),x.result||''])]);
 const buf=X.write(wb,{type:'array',bookType:'xlsx'});await saveFile(`MyLifeOS_${R.tab}_${R.a}.xlsx`,new Uint8Array(buf),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){toast(e.message||String(e),'red')}}
async function exportPdf(){try{try{await Promise.all([lib('html2canvas.min.js','html2canvas/1.4.1/html2canvas.min.js'),lib('jspdf.umd.min.js','jspdf/2.5.1/jspdf.umd.min.js')])}catch(e){if(window.AndroidBridge&&AndroidBridge.print){AndroidBridge.print('MY LIFE OS');return}if(!window.claude){window.print();return}throw e}const el=$('#repBody');el.classList.add('printing');
 const cv=await window.html2canvas(el,{scale:2,backgroundColor:'#0a1330',useCORS:true});el.classList.remove('printing');const{jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'mm',format:'a4'});
 const W=210,H=297,m=8,iw=W-2*m;const ph=Math.floor(cv.width*(H-2*m)/iw);let y=0,first=true;
 while(y<cv.height){const h=Math.min(ph,cv.height-y);const c=document.createElement('canvas');c.width=cv.width;c.height=h;c.getContext('2d').drawImage(cv,0,y,cv.width,h,0,0,cv.width,h);
  if(!first)pdf.addPage();pdf.setFillColor(10,19,48);pdf.rect(0,0,W,H,'F');pdf.addImage(c.toDataURL('image/jpeg',.88),'JPEG',m,m,iw,h*iw/cv.width);first=false;y+=h}
 const[a]=repRange(ui.repTab,ui.repDate);await saveFile(`MyLifeOS_${ui.repTab}_${a}.pdf`,pdf.output('arraybuffer'),'application/pdf')}catch(e){$('#repBody')&&$('#repBody').classList.remove('printing');toast(e.message||String(e),'red')}}
function icsExport(range){const p=P(),d=ui.route==='plan'?ui.date:today();const[a,b]=range==='week'?[weekDates(d)[0],weekDates(d)[6]]:range==='month'?[mk(d)+'-01',mk(d)+'-'+pad(dim(mk(d)))]:[d,d];
 const toUtc=(date,time)=>{const[y,mo,da]=date.split('-').map(Number);const[h,mi]=time.split(':').map(Number);const x=new Date(Date.UTC(y,mo-1,da,h-5,mi));return x.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'};
 const escI=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const ev=rangeTasks(a,b).filter(x=>!x.done&&!x.skip).map(x=>{const end=new Date(Date.UTC(...x.date.split('-').map((v,i)=>i===1?v-1:+v),0,hm2m(x.time)+num(x.dur)-300));
  return['BEGIN:VEVENT','UID:'+x.id+'@mylifeos','DTSTAMP:'+stamp,'DTSTART:'+toUtc(x.date,x.time),'DTEND:'+end.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','SUMMARY:'+escI(x.title),x.note?'DESCRIPTION:'+escI(x.note):'',
  ...(x.remind!==false?['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+escI(x.title),'TRIGGER:-PT'+(num(p.rem.before)||0)+'M','END:VALARM']:[]),'END:VEVENT'].filter(Boolean).join('\r\n')});
 if(!ev.length){toast(t('no_tasks'));return}
 saveFile(`MyLifeOS_${a}_${b}.ics`,['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MY LIFE OS//TJ','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n'),'text/calendar')}
function allKeys(){const p=P();const s=new Set(['profile','health',...(p.months||[]),...Object.keys(p.mt).map(k=>'m-'+k),...Object.keys(docs).filter(k=>k.startsWith('m-'))]);return[...s]}
async function backupData(){const p=P();p.lastBackup=Date.now();save('profile');const out={app:'mylifeos',ver:VER,at:new Date().toISOString(),docs:{}};for(const k of allKeys())out.docs[k]=doc(k);for(const k of Object.keys(IDB.cache))if(k.startsWith('rc-'))out.docs[k]=IDB.cache[k];await saveFile(`MyLifeOS_backup_${today()}.json`,JSON.stringify(out,null,1),'application/json')}
async function restoreData(file){try{const j=JSON.parse(await file.text());if(!j||j.app!=='mylifeos'||!j.docs)throw new Error('format');if(!await ask(t('restore_q'),t('confirm'),false))return;
 const union=(a=[],b=[])=>{const ids=new Set(a.map(x=>x.id));return a.concat(b.filter(x=>x&&!ids.has(x.id)))};
 for(const k in j.docs){if(/^rc-[\w-]+$/.test(k)&&!doc(k).img){docs[k]=norm(k,j.docs[k]);save(k);continue}if(!/^(profile|health|m-\d{4}-\d\d)$/.test(k))continue;const src=j.docs[k],cur=doc(k);
  if(k==='profile'){for(const f of['goals','template','debts','trash'])cur[f]=union(cur[f],src[f]);for(const f in src)if(!['goals','template','debts','trash','ai','mt','_ts'].includes(f)&&(cur[f]===undefined||cur[f]===''||cur[f]===0||!cur.setup))cur[f]=src[f];cur.months=[...new Set([...(cur.months||[]),...(src.months||[])])];cur.setup=true}
  else if(k==='health')cur.recs=union(cur.recs,src.recs);else for(const f of['tasks','tx','shop','meals','workouts'])cur[f]=union(cur[f],src[f]);save(k)}
 lang=P().lang||lang;toast(t('restored'),'grn');render()}catch(e){toast(t('dl_fail')+': '+(e.message||e),'red')}}
