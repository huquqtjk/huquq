'use strict';
/* EXAM MASTER – гузаронидани имтиҳон, омӯзиш ва такрор */
let RUN = null, tick = null;
const runKey = () => 'run:' + S.user.id;
const saveRun = () => setKV(runKey(), RUN);
const same = (q, k) => k === q.a || (k !== null && k !== undefined && q.o[k] === q.o[q.a]);
const isTest = r => r.mode === 'exam' || r.mode === 'final';
const LAST = /^(ҳамаи ҷавобҳо|ҳамаи мақомоти дар боло|ҷавобҳо|ҷавоби дуруст)/i;
function optOrder(q, mix) { const a = q.o.map((_x, i) => i); if (!mix) return a; const tail = a.filter(i => LAST.test(q.o[i])); return shuffle(a.filter(i => !tail.includes(i))).concat(tail); }

async function startRun(mode, list, o = {}) {
  if (!list.length) return toast(_('Савол ёфт нашуд', 'Вопросов нет'));
  if (S.kv[runKey()] && !(await confirmBox(_('Кори нотамом ҳаст', 'Есть незавершённая работа'), _('Агар кори нав оғоз шавад, кори нотамоми пешина бекор мешавад.', 'Если начать новую работу, прежняя незавершённая будет отменена.'), _('Кори навро оғоз кардан', 'Начать новую')))) return;
  const mix = pref('shuffle'), now = Date.now();
  RUN = { id: uid('a'), mode, sid: o.sid || list[0].sid, tid: o.tid || null, ids: list.map(q => q.id), ord: list.map(q => optOrder(q, mix)), ans: list.map(() => null), done: list.map(() => false), mark: list.map(() => false), cur: 0, at: now, limit: o.limit || 0, end: o.limit ? now + o.limit * 1000 : 0 };
  await saveRun(); go('run');
}
async function resumeRun() { RUN = S.kv[runKey()]; if (!RUN) return go('home'); RUN.ids.some(i => !S.q.has(i)) ? (await setKV(runKey(), null), RUN = null, go('home')) : go('run'); }

function viewRun() {
  if (!RUN) { RUN = S.kv[runKey()]; if (!RUN || RUN.ids.some(i => !S.q.has(i))) { location.replace('#/home'); return ''; } }
  if (RUN.end && Date.now() >= RUN.end) { setTimeout(() => finishRun(true)); return ''; }
  const r = RUN, i = r.cur, q = S.q.get(r.ids[i]), n = r.ids.length, test = isTest(r), shown = !test && r.done[i], got = r.ans.filter(a => a !== null).length;
  clearInterval(tick); if (r.end) tick = setInterval(clock, 500);
  const head = `<header class="runbar"><button class="icb" data-act="run-exit" aria-label="${_('Баромадан', 'Выйти')}">${ic('x')}</button>
    <div class="rb-mid"><b>${i + 1} / ${n}</b><span>${modeName(r.mode)}</span></div>
    ${r.end ? `<span class="clock" id="clock" role="timer">${fmtClock((r.end - Date.now()) / 1000)}</span>` : `<span class="clock off">${got} / ${n}</span>`}
    <button class="icb" data-act="run-grid" aria-label="${_('Ҳамаи саволҳо', 'Все вопросы')}">${ic('grid')}</button></header>
    <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${got}"><i style="width:${got / n * 100}%"></i></div>`;
  const opts = r.ord[i].map((k, j) => {
    let c = r.ans[i] === k ? 'sel' : ''; if (shown) c = same(q, k) ? 'ok' : r.ans[i] === k ? 'no' : 'dim';
    return `<button class="opt ${c}" role="radio" aria-checked="${r.ans[i] === k}" data-act="run-ans" data-k="${k}" ${shown ? 'disabled' : ''}><span class="ol">${LAT[j]}</span><span class="ot">${esc(q.o[k])}</span>${shown && same(q, k) ? ic('check') : shown && r.ans[i] === k ? ic('x') : ''}</button>`;
  }).join('');
  const fb = shown ? `<div class="fb ${same(q, r.ans[i]) ? 'good' : 'bad'}" role="status"><b>${same(q, r.ans[i]) ? _('Дуруст!', 'Верно!') : _('Нодуруст.', 'Неверно.')} ${_('Ҷавоби дуруст', 'Правильный ответ')}: ${LAT[r.ord[i].indexOf(q.a)]}</b>${expl(q)}${srsLine(q)}</div>` : '';
  const last = i === n - 1, next = test ? (last ? `<button class="btn primary" data-act="run-finish">${_('Анҷом додан', 'Завершить')}</button>` : `<button class="btn primary" data-act="run-next">${_('Баъдӣ', 'Далее')}${ic('right')}</button>`)
    : shown ? (last ? `<button class="btn primary" data-act="run-finish">${_('Натиҷа', 'Результат')}</button>` : `<button class="btn primary" data-act="run-next">${_('Баъдӣ', 'Далее')}${ic('right')}</button>`) : `<button class="btn ghost" data-act="run-next" ${last ? 'disabled' : ''}>${_('Гузаштан', 'Пропустить')}${ic('right')}</button>`;
  return head + `<main class="run" tabindex="-1">${test ? '' : `<p class="crumb">${esc(topicName(q.tid))}</p>`}<h1 class="qt${q.q.length > 260 ? ' long' : ''}" id="qt">${esc(q.q)}</h1><div class="opts" role="radiogroup" aria-labelledby="qt">${opts}</div>${fb}</main>
  <footer class="runnav"><button class="btn ghost" data-act="run-prev" ${i ? '' : 'disabled'}>${ic('left')}${_('Пешина', 'Назад')}</button>${test ? `<button class="icb mk ${r.mark[i] ? 'on' : ''}" data-act="run-mark" aria-pressed="${r.mark[i]}" aria-label="${_('Қайд барои бозгашт', 'Отметить, чтобы вернуться')}">${ic('flag')}</button>` : ''}${next}</footer>`;
}
const expl = q => { const e = q.exp ? `<p>${esc(q.exp)}</p>` : '', f = q.flag && q.note ? `<p class="fl">${ic('warn')}<span>${esc(LANG === 'ru' && q.noteRu ? q.noteRu : q.note)}</span></p>` : ''; return e + f; };
const srsLine = q => { const p = P(q.id); if (!p) return ''; const d = p.due - Date.now(), w = d < 3600e3 ? _('баъди 10 дақиқа', 'через 10 минут') : _(`баъди ${Math.round(d / DAY)} рӯз`, `через ${plural(Math.round(d / DAY), '', 'день', 'дня', 'дней')}`); return `<p class="srs">${_('Такрори навбатӣ', 'Следующее повторение')}: ${w}. ${isMaster(p) ? _('Савол азхуд шудааст.', 'Вопрос усвоен.') : _(`То азхудкунӣ ${MASTER - p.lvl} ҷавоби дурусти дигар.`, `До усвоения ещё верных ответов: ${MASTER - p.lvl}.`)}</p>`; };
function clock() { if (!RUN || !RUN.end) return clearInterval(tick); const s = (RUN.end - Date.now()) / 1000, el = $('#clock'); if (s <= 0) return finishRun(true); if (el) { el.textContent = fmtClock(Math.ceil(s)); el.classList.toggle('low', s <= 60); } else clearInterval(tick); }

async function runAct(a, el) {
  const r = RUN; if (!r) return;
  if (a === 'run-ans') {
    const k = +el.dataset.k, i = r.cur, q = S.q.get(r.ids[i]);
    if (isTest(r)) { r.ans[i] = r.ans[i] === k ? null : k; await saveRun(); return render(true); }
    if (r.done[i]) return; r.ans[i] = k; r.done[i] = true; const ok = same(q, k); grade(q.id, ok); await saveProg([q.id]);
    // саволи хато дар охири ҳамин такрор боз меояд, то ҷавоби дуруст дода шавад
    if (!ok && r.mode === 'review') { r.ids.push(q.id); r.ord.push(optOrder(q, pref('shuffle'))); r.ans.push(null); r.done.push(false); r.mark.push(false); }
    await saveRun(); render(true); const f = $('.fb'); f && f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return;
  }
  if (a === 'run-next' && r.cur < r.ids.length - 1) { r.cur++; await saveRun(); return render(); }
  if (a === 'run-prev' && r.cur) { r.cur--; await saveRun(); return render(); }
  if (a === 'run-mark') { r.mark[r.cur] = !r.mark[r.cur]; await saveRun(); return render(true); }
  if (a === 'run-grid') {
    const v = await modal(`<h3>${_('Ҳамаи саволҳо', 'Все вопросы')}</h3><div class="qgrid">${r.ids.map((id, i) => { const t = isTest(r), c = r.ans[i] === null ? '' : t ? 'a' : same(S.q.get(id), r.ans[i]) ? 'g' : 'b'; return `<button data-val="${i}" class="${c} ${i === r.cur ? 'cur' : ''} ${r.mark[i] ? 'mk' : ''}" aria-label="${_('Савол', 'Вопрос')} ${i + 1}: ${r.ans[i] === null ? _('беҷавоб', 'без ответа') : _('ҷавоб дода шуд', 'есть ответ')}">${i + 1}</button>`; }).join('')}</div>
      <p class="legend">${isTest(r) ? `<i class="a"></i>${_('ҷавоб дода шуд', 'есть ответ')}` : `<i class="g"></i>${_('дуруст', 'верно')} <i class="b"></i>${_('нодуруст', 'неверно')}`} <i></i>${_('беҷавоб', 'без ответа')}${isTest(r) ? ` <i class="mk"></i>${_('қайдшуда', 'отмечен')}` : ''}</p>
      <div class="row end"><button class="btn ghost" data-val="">${_('Пӯшидан', 'Закрыть')}</button><button class="btn primary" data-val="fin">${_('Анҷом додан', 'Завершить')}</button></div>`);
    if (v === 'fin') return runAct('run-finish'); if (v) { r.cur = +v; await saveRun(); render(); } return;
  }
  if (a === 'run-finish') {
    const left = r.ans.filter(x => x === null).length;
    if (isTest(r)) { if (!(await confirmBox(_('Имтиҳонро анҷом медиҳед?', 'Завершить экзамен?'), left ? _(`${left} савол беҷавоб монд. Барои саволи беҷавоб хол дода намешавад.`, `Без ответа: ${left}. За вопрос без ответа баллы не начисляются.`) : _('Ба ҳамаи саволҳо ҷавоб дода шуд.', 'На все вопросы есть ответ.'), _('Анҷом додан', 'Завершить')))) return; }
    return finishRun();
  }
  if (a === 'run-exit') {
    const v = await modal(`<h3>${_('Баромадан аз саҳифа', 'Выйти со страницы')}</h3><p>${r.end ? _('Ҷавобҳо сабт шудаанд, вале вақт қатъ намешавад.', 'Ответы сохранены, но время продолжит идти.') : _('Ҷавобҳо сабт шудаанд, баъд идома додан мумкин аст.', 'Ответы сохранены, продолжить можно позже.')}</p><div class="col"><button class="btn primary" data-val="keep">${_('Баромадан ва баъд идома додан', 'Выйти и продолжить позже')}</button><button class="btn danger" data-val="drop">${_('Бекор кардани кор', 'Отменить работу')}</button><button class="btn ghost" data-val="">${_('Мондан', 'Остаться')}</button></div>`);
    if (v === 'drop') { await setKV(runKey(), null); RUN = null; clearInterval(tick); go('home'); } else if (v === 'keep') { clearInterval(tick); go('home'); }
  }
}
let finishing = false;
async function finishRun(timeUp) {
  if (finishing || !RUN) return; finishing = true; clearInterval(tick);
  try {
    const r = RUN, test = isTest(r), now = Math.min(Date.now(), r.end || Infinity); $$('dialog[open]').forEach(d => d.close());
    let items = r.ids.map((id, i) => ({ q: id, a: same(S.q.get(id), r.ans[i]) ? S.q.get(id).a : r.ans[i], c: S.q.get(id).a, ord: r.ord[i] }));
    if (!test) items = items.filter(x => x.a !== null);
    if (!items.length) { await setKV(runKey(), null); RUN = null; return go('home'); }
    const ok = items.filter(x => x.a === x.c).length, none = items.filter(x => x.a === null).length;
    if (test) { const ids = []; items.forEach(x => { if (x.a !== null) { grade(x.q, x.a === x.c, now); ids.push(x.q); } }); await saveProg(ids); }
    const at = { id: r.id, uid: S.user.id, mode: r.mode, sid: r.sid, subj: subjName(r.sid), tid: r.tid, at: r.at, sec: Math.round((now - r.at) / 1000), n: items.length, ok, none, bad: items.length - ok - none, score: pct(ok, items.length), items, timeUp: !!timeUp };
    S.attempts.push(at); await DB.put('attempts', at); await setKV(runKey(), null); RUN = null;
    if (timeUp) toast(_('Вақт ба охир расид', 'Время вышло')); location.replace('#/result/' + at.id);
  } finally { finishing = false; }
}
document.addEventListener('keydown', e => {
  if (!RUN || route()[0] !== 'run' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toUpperCase(), i = /^[1-8]$/.test(k) ? +k - 1 : LAT.indexOf(LOOK[e.key] || k);
  if (i >= 0 && k.length === 1) { const b = $$('.opt')[i]; if (b && !b.disabled) { e.preventDefault(); b.click(); } } else if (e.key === 'ArrowRight') runAct('run-next'); else if (e.key === 'ArrowLeft') runAct('run-prev');
});
