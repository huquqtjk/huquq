'use strict';
/* EXAM MASTER – саҳифаҳо */
const route = () => (location.hash.replace(/^#\//, '') || 'home').split('/').map(decodeURIComponent);
const go = p => { const h = '#/' + p; if (location.hash === h) render(); else location.hash = h; };
const F = {};   // ҳолати филтрҳо ва шаклҳо
const mainSid = () => (F.sid && S.subjects.some(s => s.id === F.sid) ? F.sid : (F.sid = (S.attempts.slice(-1)[0] || {}).sid && S.subjects.some(s => s.id === S.attempts.slice(-1)[0].sid) ? S.attempts.slice(-1)[0].sid : (S.subjects[0] || {}).id));

const NAV = () => [['home', 'home', _('Асосӣ', 'Главная')], ['exam', 'exam', _('Имтиҳон', 'Экзамен')], ['study', 'book', _('Омӯзиш', 'Обучение')], ['review', 'repeat', _('Такрор', 'Повтор')], ['more', 'more', _('Бештар', 'Ещё')]];
const SIDE = () => [...NAV().slice(0, 4), ['history', 'history', _('Таърихи имтиҳонҳо', 'История экзаменов')], ['stats', 'chart', _('Таҳлили натиҷаҳо', 'Анализ результатов')], ['subjects', 'folder', _('Фанҳо', 'Предметы')], ['admin', 'shield', _('Панели Admin', 'Панель Admin')], ['settings', 'gear', _('Танзимот', 'Настройки')]];
const foot = () => `<footer class="dev">DEVELOPED BY LAKIMOV</footer>`;
function shell(tab, title, body, { back, actions = '' } = {}) {
  const on = r => r === tab || (r === 'more' && !['home', 'exam', 'study', 'review'].includes(tab));
  return `<a class="skip" href="#main">${_('Ба мундариҷа', 'К содержанию')}</a><div class="app"><nav class="side" aria-label="${_('Менюи асосӣ', 'Главное меню')}"><a class="brand" href="#/home"><img src="icons/logo-360.webp" alt="" width="44" height="44"><span>EXAM<b>MASTER</b></span></a>${SIDE().map(x => `<a href="#/${x[0]}" class="${x[0] === tab ? 'on' : ''}" ${x[0] === tab ? 'aria-current="page"' : ''}>${ic(x[1])}${x[2]}</a>`).join('')}</nav>
  <div class="page">${title ? `<header class="top">${back ? `<a class="icb" href="#/${back}" aria-label="${_('Бозгашт', 'Назад')}">${ic('left')}</a>` : ''}<h1>${esc(title)}</h1>${actions}</header>` : ''}<main id="main" tabindex="-1">${body}</main>${foot()}</div>
  <nav class="tabs" aria-label="${_('Менюи поёнӣ', 'Нижнее меню')}">${NAV().map(x => `<a href="#/${x[0]}" class="${on(x[0]) ? 'on' : ''}">${ic(x[1])}<span>${x[2]}</span></a>`).join('')}</nav></div>`;
}
const card = (t, b, c = '') => `<section class="card ${c}">${t ? `<h2>${t}</h2>` : ''}${b}</section>`;
const stat = (v, l, c = '') => `<div class="stat ${c}"><b>${v}</b><span>${l}</span></div>`;
const pill = p => `<span class="pill ${tone(p)}">${_('Баҳо', 'Оценка')}: ${letter(p)}</span>`;
const subjSelect = (sid, act = 'sel-subj') => `<label class="fld">${_('Фан', 'Предмет')}<select data-ch="${act}">${S.subjects.map(s => `<option value="${esc(s.id)}" ${s.id === sid ? 'selected' : ''}>${esc(nm(s))}</option>`).join('')}</select></label>`;
function topicSelect(sid, tid, act, all = _('Ҳамаи мавзӯъҳо', 'Все темы')) {
  const ts = topicsOf(sid), sec = S.sections.filter(x => x.sid === sid), o = t => `<option value="${esc(t.id)}" ${t.id === tid ? 'selected' : ''}>${esc(nm(t))} (${inScope(sid, t.id).filter(ready).length})</option>`;
  return `<label class="fld">${_('Мавзӯъ', 'Тема')}<select data-ch="${act}"><option value="">${all} (${inScope(sid).filter(ready).length})</option>${sec.map(x => `<optgroup label="${esc(nm(x))}"><option value="${esc(x.id)}" ${x.id === tid ? 'selected' : ''}>${_('Тамоми бахш', 'Весь раздел')}: ${esc(nm(x))} (${inScope(sid, x.id).filter(ready).length})</option>${ts.filter(t => t.sec === x.id).map(o).join('')}</optgroup>`).join('')}${ts.filter(t => !sec.some(x => x.id === t.sec)).map(o).join('')}</select></label>`;
}
const seg = (act, val, opts) => `<div class="seg ${act}" role="radiogroup">${opts.map(([v, l, dis]) => `<button role="radio" aria-checked="${v === val}" class="${v === val ? 'on' : ''}" data-act="${act}" data-v="${v}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;

/* ── Воридшавӣ ── */
function viewLogin() {
  const first = !S.users.length, mode = first ? 'new' : F.login || 'list';
  const list = `<h2>${_('Ҳисобро интихоб кунед', 'Выберите аккаунт')}</h2><div class="ulist">${S.users.map(u => `<button data-act="login-pick" data-id="${u.id}"><span class="av">${esc(u.name.slice(0, 1).toUpperCase())}</span><span><b>${esc(u.name)}</b><small>${u.role === 'admin' ? 'Admin' : _('Донишҷӯ', 'Студент')}${u.hash ? ' · ' + _('бо парол', 'с паролем') : ''}</small></span>${ic(u.hash ? 'lock' : 'right')}</button>`).join('')}</div><button class="btn ghost wide" data-act="login-new">${ic('plus')}${_('Ҳисоби нав', 'Новый аккаунт')}</button>`;
  const form = `<h2>${first ? _('Ҳисоби худро созед', 'Создайте свой аккаунт') : _('Ҳисоби нав', 'Новый аккаунт')}</h2><form data-form="signup"><label class="fld">${_('Ном', 'Имя')}<input name="name" required maxlength="60" autocomplete="username"></label>
    <label class="fld">${_('Парол (ихтиёрӣ, на камтар аз 4 аломат)', 'Пароль (необязательно, не менее 4 символов)')}<input name="pw" type="password" minlength="4" maxlength="100" autocomplete="new-password"></label>
    <p class="hint">${first ? _('Ҳисоби якум ҳуқуқи Admin дорад: саволҳоро илова ва таҳрир мекунад. Маълумот танҳо дар ҳамин дастгоҳ нигоҳ дошта мешавад.', 'Первый аккаунт получает права Admin: добавляет и правит вопросы. Данные хранятся только на этом устройстве.') : _('Натиҷаҳои ҳар ҳисоб алоҳида нигоҳ дошта мешаванд.', 'Результаты каждого аккаунта хранятся отдельно.')}</p>
    <button class="btn primary wide">${_('Оғоз кардан', 'Начать')}</button></form>${first ? '' : `<button class="btn ghost wide" data-act="login-list">${_('Бозгашт ба рӯйхат', 'Назад к списку')}</button>`}`;
  return `<div class="login"><div class="lg-in"><img src="icons/logo-360.webp" width="168" height="168" alt="EXAM MASTER – Механизмҳои ҳимояи ҳуқуқи инсон"><h1>EXAM <b>MASTER</b></h1><p class="lead"><b>${_('Механизмҳои ҳимояи ҳуқуқи инсон', 'Механизмы защиты прав человека')}</b><br>${_('Мураббии шахсии омодагӣ ба имтиҳон', 'Личный тренер по подготовке к экзамену')}</p>
  <section class="card">${mode === 'new' ? form : list}</section><div class="row mid"><button class="link" data-act="lang-toggle">${LANG === 'tj' ? 'Русский' : 'Тоҷикӣ'}</button><button class="link" data-act="restore">${_('Барқарор кардан аз нусха', 'Восстановить из копии')}</button></div></div>${foot()}</div>`;
}

/* ── Саҳифаи асосӣ ── */
function viewHome() {
  const sid = mainSid(), ex = exams(), last = ex[ex.length - 1], best = ex.reduce((b, a) => !b || a.score > b.score ? a : b, null), all = live(), run = S.kv[runKey()], g = groups(), rd = readiness(), rq = reviewQueue().length;
  return shell('home', '', `<section class="hero"><img src="icons/logo-360.webp" alt="" width="96" height="96"><div><h1>EXAM <b>MASTER</b></h1><p><b>${_('Механизмҳои ҳимояи ҳуқуқи инсон', 'Механизмы защиты прав человека')}</b><br>${_('Салом', 'Здравствуйте')}, ${esc(S.user.name)}</p></div>${ring(rd, 104, _('омодагӣ', 'готовность'))}</section>
  ${run ? `<section class="card note"><div><b>${modeName(run.mode)}: ${_('кори нотамом', 'не завершено')}</b><p>${run.ans.filter(a => a !== null).length} / ${run.ids.length} ${_('ҷавоб дода шуд', 'отвечено')}</p></div><button class="btn primary" data-act="resume">${_('Идома додан', 'Продолжить')}</button></section>` : ''}
  <div class="acts"><button class="act main" data-act="final">${ic('trophy')}<span><b>${_('Санҷиши ниҳоӣ', 'Итоговая проверка')}</b><small>${_('25 савол · 100 хол', '25 вопросов · 100 баллов')}</small></span></button>
   <a class="act" href="#/exam">${ic('exam')}<span><b>${_('Имтиҳон', 'Экзамен')}</b><small>5–25 ${_('савол', 'вопросов')}</small></span></a><a class="act" href="#/study">${ic('book')}<span><b>${_('Омӯзиш', 'Обучение')}</b><small>${_('аз рӯйи мавзӯъ', 'по темам')}</small></span></a>
   <a class="act" href="#/review">${ic('repeat')}<span><b>${_('Такрор', 'Повторение')}</b><small>${rq ? nQ(rq) : _('ҳоло савол нест', 'пока пусто')}</small></span></a></div>
  <div class="stats">${stat(all.length, _('савол дар база', 'вопросов в базе'))}${stat(S.subjects.length, _('фан', 'предметов'))}${stat(ex.length, _('имтиҳони супоридашуда', 'сдано экзаменов'))}${stat(last ? last.score : '–', _('натиҷаи охирин', 'последний результат'), last ? tone(last.score) : '')}${stat(best ? best.score : '–', _('натиҷаи беҳтарин', 'лучший результат'), best ? tone(best.score) : '')}${stat(g.master.length, _('саволи азхудшуда', 'усвоено вопросов'))}</div>
  ${card(_('Пешрафти дониш', 'Прогресс знаний'), lineChart(ex.slice(-15).map(a => ({ v: a.score, at: a.at, label: fmtDate(a.at) }))) + (ex.length ? `<a class="more" href="#/stats">${_('Таҳлили муфассал', 'Подробный анализ')}${ic('right')}</a>` : ''))}
  ${sid ? card(_('Мавзӯъҳое, ки бояд такрор шаванд', 'Темы для повторения'), weakTopics(sid, 4)) : ''}`);
}
function weakTopics(sid, n) {
  const l = topicStats(sid).filter(x => x.answered >= 3 && x.acc < 75).sort((a, b) => a.acc - b.acc).slice(0, n);
  return l.length ? barList(l.map(x => ({ name: nm(x.t), v: x.acc, sub: `${x.wrong ? _(`${x.wrong} саволи хато`, `ошибок: ${x.wrong}`) + ' · ' : ''}${_('машқ кардан', 'тренировать')}`, act: `data-act="study-topic" data-sid="${esc(sid)}" data-tid="${esc(x.t.id)}"` }))) : `<p class="empty small">${S.prog.size ? _('Мавзӯи заиф ёфт нашуд.', 'Слабых тем не найдено.') : _('Баъди имтиҳон ё омӯзиш дар ин ҷо мавзӯъҳои заиф пайдо мешаванд.', 'После экзамена или обучения здесь появятся слабые темы.')}</p>`;
}

/* ── Имтиҳон ── */
function viewExam() {
  const sid = mainSid(), tid = F.etid || '', max = sid ? examSize(sid, tid) : 0, sizes = [5, 10, 15, 20, 25]; if (!sid) return shell('exam', _('Имтиҳони тестӣ', 'Тестовый экзамен'), noSubj());
  let n = F.en || 25; if (n > max) n = sizes.filter(x => x <= max).pop() || 0; const per = pref('perQ'); F.enow = n;
  return shell('exam', _('Имтиҳони тестӣ', 'Тестовый экзамен'), card('', `${subjSelect(sid)}${topicSelect(sid, tid, 'sel-etid')}
   <div class="fld">${_('Шумораи саволҳо', 'Количество вопросов')}${seg('set-en', n, sizes.map(x => [x, x, x > max]))}</div>
   ${max < 25 ? `<p class="hint warn">${ic('info')}<span>${_(`Дар ин интихоб ${max} савол ҳаст. Имтиҳонҳои калонтар баъди илова шудани саволҳо кушода мешаванд.`, `В этом выборе ${nQ(max)}. Экзамены большего объёма откроются, когда вопросов станет больше.`)}</span></p>` : ''}
   <div class="fld">${_('Вақт барои ҳар савол', 'Время на вопрос')}${seg('set-per', per, [[0, _('бе вақт', 'без времени')], [30, '30 ' + _('с', 'с')], [60, '1 ' + _('дақ', 'мин')], [90, '1,5 ' + _('дақ', 'мин')], [120, '2 ' + _('дақ', 'мин')]])}</div>
   <label class="sw"><input type="checkbox" data-ch="set-shuffle" ${pref('shuffle') ? 'checked' : ''}><span>${_('Ҷойи вариантҳоро омехта кардан', 'Перемешивать варианты ответа')}</span></label>
   <button class="btn primary wide big" data-act="exam-start" ${n ? '' : 'disabled'}>${_('Оғози имтиҳон', 'Начать экзамен')}${n && per ? ` · ${fmtClock(n * per)}` : ''}</button>
   <p class="hint">${_('Ҷавобҳои дуруст танҳо баъди анҷоми имтиҳон нишон дода мешаванд.', 'Правильные ответы видны только после завершения экзамена.')}</p>`) +
   card(_('Санҷиши ниҳоӣ', 'Итоговая проверка'), `<p>${_('25 саволи тасодуфӣ аз тамоми фан, ҳар ҷавоби дуруст 4 хол, ҳамагӣ 100 хол.', '25 случайных вопросов по всему предмету, 4 балла за верный ответ, всего 100 баллов.')}</p><button class="btn gold wide" data-act="final">${ic('trophy')}${_('Оғози санҷиши ниҳоӣ', 'Начать итоговую проверку')}</button>`));
}
const noSubj = () => `<p class="empty">${_('Ҳоло фан нест. Дар панели Admin фан ва саволҳо илова кунед.', 'Предметов пока нет. Добавьте предмет и вопросы в панели Admin.')}</p>`;

/* ── Омӯзиш ── */
function viewStudy() {
  const sid = mainSid(); if (!sid) return shell('study', _('Омӯзиши мавзӯӣ', 'Обучение по темам'), noSubj());
  const ts = topicStats(sid), sec = S.sections.filter(x => x.sid === sid), item = x => `<button class="titem" data-act="study-topic" data-sid="${esc(sid)}" data-tid="${esc(x.t.id)}" ${x.total ? '' : 'disabled'}><span><b>${esc(nm(x.t))}</b><small>${nQ(x.total)} · ${_('азхуд шуд', 'усвоено')}: ${x.master}</small></span><span class="mini"><i style="width:${x.ready}%"></i></span><em>${x.ready}%</em></button>`;
  const none = inScope(sid).filter(q => ready(q) && !S.topics.some(t => t.id === q.tid)).length;
  return shell('study', _('Омӯзиши мавзӯӣ', 'Обучение по темам'), card('', `${subjSelect(sid)}<button class="btn primary wide" data-act="study-topic" data-sid="${esc(sid)}" data-tid="">${ic('book')}${_('Омӯзиши тамоми фан', 'Весь предмет')} (${inScope(sid).filter(ready).length})</button>`) +
    sec.map(x => `<section class="tsec"><h2>${esc(nm(x))}</h2>${ts.filter(t => t.t.sec === x.id).map(item).join('')}</section>`).join('') + (ts.some(t => !sec.some(x => x.id === t.t.sec)) || none ? `<section class="tsec"><h2>${_('Мавзӯъҳо', 'Темы')}</h2>${ts.filter(t => !sec.some(x => x.id === t.t.sec)).map(item).join('')}${none ? `<p class="hint">${_('Бе мавзӯъ', 'Без темы')}: ${nQ(none)}</p>` : ''}</section>` : ''));
}
async function studySheet(sid, tid) {
  const l = inScope(sid, tid).filter(ready), fresh = l.filter(q => !P(q.id)), bad = l.filter(q => isWrong(P(q.id)));
  const v = await modal(`<h3>${esc(tid ? nm(S.topics.find(t => t.id === tid)) : subjName(sid))}</h3><p>${_('Баъди ҳар ҷавоб фавран нишон дода мешавад, ки он дуруст аст ё не.', 'После каждого ответа сразу видно, верный он или нет.')}</p><div class="col">
    <button class="btn primary" data-val="seq">${_('Ҳама, бо тартиб', 'Все по порядку')} (${l.length})</button><button class="btn ghost" data-val="rnd">${_('Ҳама, омехта', 'Все вперемешку')} (${l.length})</button>
    <button class="btn ghost" data-val="new" ${fresh.length ? '' : 'disabled'}>${_('Танҳо саволҳои нав', 'Только новые')} (${fresh.length})</button><button class="btn ghost" data-val="bad" ${bad.length ? '' : 'disabled'}>${_('Танҳо саволҳои хато', 'Только с ошибками')} (${bad.length})</button><button class="btn ghost" data-val="">${_('Пӯшидан', 'Закрыть')}</button></div>`);
  if (!v) return; const s = l.slice().sort((a, b) => (a.n || 0) - (b.n || 0)); startRun('study', v === 'seq' ? s : v === 'rnd' ? shuffle(l) : v === 'new' ? fresh.sort((a, b) => (a.n || 0) - (b.n || 0)) : shuffle(bad), { sid, tid });
}

/* ── Такрор ── */
function viewReview() {
  const sid = mainSid(); if (!sid) return shell('review', _('Такрор', 'Повторение'), noSubj());
  const g = groups(sid), q = reviewQueue(sid), tab = F.rtab || 'wrong', n = F.rn || 20, L = { wrong: g.wrong, learning: g.learning, master: g.master }[tab], lim = F.rlim || 30;
  return shell('review', _('Такрори саволҳо', 'Повторение вопросов'), card('', `${subjSelect(sid)}<div class="stats three">${stat(g.wrong.length, _('хато', 'с ошибками'), g.wrong.length ? 'bad' : '')}${stat(g.hard.length, _('душвор', 'сложных'))}${stat(g.due.length, _('вақташ расид', 'пора повторить'))}</div>
    <div class="fld">${_('Чанд савол', 'Сколько вопросов')}${seg('set-rn', n, [[10, 10], [20, 20], [50, 50], [999, _('ҳама', 'все')]])}</div>
    <button class="btn primary wide big" data-act="review-start" ${q.length ? '' : 'disabled'}>${ic('repeat')}${q.length ? `${_('Оғози такрор', 'Начать повторение')} (${Math.min(n, q.length)})` : _('Ҳоло саволи такрорӣ нест', 'Пока нечего повторять')}</button>
    <p class="hint">${_('Аввал саволҳои хато, баъд душвор, баъд саволҳое меоянд, ки вақти такрорашон расидааст. Саволи хато то се ҷавоби дурусти пайдарпай такрор мешавад.', 'Сначала идут вопросы с ошибками, затем сложные, затем те, чей срок повторения подошёл. Вопрос с ошибкой повторяется до трёх верных ответов подряд.')}</p>`) +
    `<div class="tabbar" role="tablist">${[['wrong', _('Хато', 'Ошибки'), g.wrong], ['learning', _('Азхуднашуда', 'Не усвоены'), g.learning], ['master', _('Азхудшуда', 'Усвоены'), g.master]].map(x => `<button role="tab" aria-selected="${x[0] === tab}" class="${x[0] === tab ? 'on' : ''}" data-act="set-rtab" data-v="${x[0]}">${x[1]} <i>${x[2].length}</i></button>`).join('')}</div>
    <div class="qlist">${L.slice(0, lim).map(x => { const p = P(x.id); return `<details class="qi"><summary><span>${esc(x.q)}</span><small>${_('хато', 'ошибок')}: ${p.bad} · ${_('дуруст', 'верно')}: ${p.ok} · ${_('сатҳ', 'уровень')} ${p.lvl}/6</small></summary>${qBody(x)}</details>`; }).join('') || `<p class="empty">${{ wrong: _('Саволи хато нест.', 'Вопросов с ошибками нет.'), learning: _('Дар ин рӯйхат савол нест.', 'В этом списке пусто.'), master: _('Ҳоло саволи азхудшуда нест.', 'Усвоенных вопросов пока нет.') }[tab]}</p>`}${L.length > lim ? `<button class="btn ghost wide" data-act="more-r">${_('Боз нишон додан', 'Показать ещё')} (${L.length - lim})</button>` : ''}</div>`);
}
const qBody = (q, chosen) => `<ol class="abc">${q.o.map((o, i) => `<li class="${i === q.a ? 'ok' : chosen === i ? 'no' : ''}"><b>${LAT[i]}</b><span>${esc(o)}</span>${i === q.a ? ic('check') : chosen === i ? ic('x') : ''}</li>`).join('')}</ol>${expl(q)}`;

/* ── Натиҷа ── */
function viewResult(id) {
  const a = S.attempts.find(x => x.id === id); if (!a) return shell('history', _('Натиҷа', 'Результат'), `<p class="empty">${_('Натиҷа ёфт нашуд.', 'Результат не найден.')}</p>`, { back: 'history' });
  const test = isTest(a), prev = test ? exams().filter(x => x.at < a.at && x.sid === a.sid).slice(-1)[0] : null, d = prev ? a.score - prev.score : null, by = {};
  a.items.forEach(x => { const q = S.q.get(x.q), k = q ? q.tid : ''; (by[k] = by[k] || { ok: 0, n: 0 }).n++; if (x.a === x.c) by[k].ok++; });
  const tp = Object.entries(by).map(([k, v]) => ({ k, ...v, p: v.ok / v.n * 100 })).sort((x, y) => x.p - y.p), weak = tp.filter(x => x.p < 60), good = tp.filter(x => x.p >= 80), f = F.rf || 'all';
  const items = a.items.map((x, i) => ({ ...x, i })).filter(x => f === 'all' || (f === 'bad' ? x.a !== null && x.a !== x.c : x.a === null));
  return shell(test ? 'exam' : a.mode, modeName(a.mode), `<section class="card res ${tone(a.score)}">${ring(a.score, 148)}<div><h2>${word(a.score)}</h2>${pill(a.score)}<p>${esc(a.subj || subjName(a.sid))}${a.tid ? ' · ' + esc(nm(S.topics.find(t => t.id === a.tid) || S.sections.find(t => t.id === a.tid))) : ''}</p>${d !== null ? `<p class="delta ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}">${d > 0 ? '+' : ''}${d} ${_('нисбат ба имтиҳони гузашта', 'к прошлому экзамену')}</p>` : ''}</div></section>
   <div class="stats">${stat(a.ok, _('дуруст', 'верно'), 'good')}${stat(a.bad, _('нодуруст', 'неверно'), a.bad ? 'bad' : '')}${stat(a.none, _('беҷавоб', 'без ответа'))}${stat(a.n === 25 ? a.ok * 4 : a.score, _('хол аз 100', 'баллов из 100'))}${stat(a.score + '%', _('фоизи дониш', 'процент знаний'))}${stat(fmtDur(a.sec), _('вақти сарфшуда', 'затрачено времени'), 'txt')}</div>
   ${a.timeUp ? `<p class="hint warn">${ic('clock')}<span>${_('Имтиҳон бо сабаби ба охир расидани вақт анҷом ёфт.', 'Экзамен завершён, потому что время вышло.')}</span></p>` : ''}
   ${card(_('Натиҷа аз рӯйи мавзӯъҳо', 'Результат по темам'), barList(tp.map(x => ({ name: topicName(x.k), v: x.p, sub: `${x.ok} / ${x.n}` }))) + (good.length ? `<p class="verd good">${ic('check')}<span><b>${_('Натиҷаи хуб', 'Хороший результат')}:</b> ${good.map(x => esc(topicName(x.k))).join('; ')}</span></p>` : '') + (weak.length ? `<p class="verd bad">${ic('warn')}<span><b>${_('Бояд такрор кунед', 'Нужно повторить')}:</b> ${weak.map(x => esc(topicName(x.k))).join('; ')}</span></p>` : ''))}
   <div class="row wrap">${a.bad + a.none ? `<button class="btn primary" data-act="redo-bad" data-id="${a.id}">${ic('repeat')}${_('Такрори хатоҳо', 'Повторить ошибки')} (${a.bad + a.none})</button>` : ''}<a class="btn ghost" href="#/${test ? 'exam' : a.mode}">${test ? _('Имтиҳони дигар', 'Другой экзамен') : _('Бозгашт', 'Назад')}</a><button class="btn ghost" data-act="exp-result" data-id="${a.id}">${ic('down')}Excel</button></div>
   <div class="tabbar">${[['all', _('Ҳама', 'Все'), a.n], ['bad', _('Нодуруст', 'Неверно'), a.bad], ['none', _('Беҷавоб', 'Без ответа'), a.none]].map(x => `<button class="${x[0] === f ? 'on' : ''}" data-act="set-rf" data-v="${x[0]}">${x[1]} <i>${x[2]}</i></button>`).join('')}</div>
   <div class="qlist">${items.map(x => { const q = S.q.get(x.q); return q ? `<details class="qi ${x.a === x.c ? 'g' : x.a === null ? 'e' : 'b'}" ${x.a === x.c ? '' : 'open'}><summary><span>${x.i + 1}. ${esc(q.q)}</span><small>${x.a === x.c ? _('дуруст', 'верно') : x.a === null ? _('беҷавоб', 'без ответа') : _('нодуруст', 'неверно')}</small></summary>${qBody({ ...q, a: x.c }, x.a)}</details>` : ''; }).join('') || `<p class="empty">${_('Дар ин рӯйхат савол нест.', 'В этом списке пусто.')}</p>`}</div>`, { back: 'history' });
}

/* ── Таърих ── */
function viewHistory() {
  const f = F.hf || 'test', l = (f === 'test' ? exams() : S.attempts).slice().reverse(), lim = F.hlim || 40;
  return shell('history', _('Таърихи имтиҳонҳо', 'История экзаменов'), `<div class="tabbar">${[['test', _('Имтиҳонҳо', 'Экзамены')], ['all', _('Ҳамаи машқҳо', 'Все занятия')]].map(x => `<button class="${x[0] === f ? 'on' : ''}" data-act="set-hf" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
  ${l.length ? `<div class="hist">${l.slice(0, lim).map(a => `<a class="hi" href="#/result/${a.id}"><span class="sc ${tone(a.score)}">${a.score}</span><span><b>${modeName(a.mode)} · ${esc(a.subj || subjName(a.sid))}</b><small>${fmtDate(a.at)}</small><small>${nQ(a.n)} · ${_('дуруст', 'верно')} ${a.ok} · ${a.score}% · ${fmtDur(a.sec)}</small></span>${ic('right')}</a>`).join('')}</div>${l.length > lim ? `<button class="btn ghost wide" data-act="more-h">${_('Боз нишон додан', 'Показать ещё')}</button>` : ''}<button class="btn ghost wide" data-act="exp-history">${ic('down')}${_('Содироти натиҷаҳо ба Excel', 'Выгрузить результаты в Excel')}</button>` : `<div class="empty"><p>${_('Ҳоло имтиҳон супорида нашудааст.', 'Пока нет сданных экзаменов.')}</p><a class="btn primary" href="#/exam">${_('Оғози имтиҳон', 'Начать экзамен')}</a></div>`}`, { back: 'more' });
}

/* ── Таҳлил ── */
function viewStats() {
  const sid = mainSid(); if (!sid) return shell('stats', _('Таҳлили натиҷаҳо', 'Анализ результатов'), noSubj(), { back: 'more' });
  const ex = exams().filter(a => a.sid === sid), avg = a => a.length ? Math.round(a.reduce((s, x) => s + x.score, 0) / a.length) : null, l5 = avg(ex.slice(-5)), p5 = avg(ex.slice(-10, -5)), ts = topicStats(sid), seen = ts.filter(x => x.answered >= 3).sort((a, b) => a.acc - b.acc);
  const miss = inScope(sid).filter(q => P(q.id) && P(q.id).bad).sort((a, b) => P(b.id).bad - P(a.id).bad || P(a.id).ok - P(b.id).ok).slice(0, 10), strong = seen.filter(x => x.acc >= 80), weak = seen.filter(x => x.acc < 60);
  return shell('stats', _('Таҳлили натиҷаҳо', 'Анализ результатов'), card('', subjSelect(sid) + `<div class="stats three">${stat(readiness(sid) + '%', _('омодагӣ', 'готовность'))}${stat(l5 === null ? '–' : l5, _('миёнаи 5 имтиҳони охирин', 'среднее за 5 последних'))}${stat(l5 === null || p5 === null ? '–' : (l5 - p5 > 0 ? '+' : '') + (l5 - p5), _('нисбат ба 5 имтиҳони пешина', 'к прошлым 5'), l5 !== null && p5 !== null ? (l5 >= p5 ? 'good' : 'bad') : '')}</div>`) +
   card(_('Натиҷаи имтиҳонҳо', 'Результаты экзаменов'), lineChart(ex.slice(-30).map(a => ({ v: a.score, at: a.at, label: fmtDate(a.at) })), 220)) +
   card(_('Хулоса', 'Выводы'), seen.length ? `${strong.length ? `<p class="verd good">${ic('check')}<span><b>${_('Хуб азхуд шудаанд', 'Хорошо усвоены')}:</b> ${strong.map(x => esc(nm(x.t))).join('; ')}</span></p>` : ''}${weak.length ? `<p class="verd bad">${ic('warn')}<span><b>${_('Дониш нокифоя аст, такрор кунед', 'Знаний не хватает, повторите')}:</b> ${weak.map(x => esc(nm(x.t))).join('; ')}</span></p>` : `<p class="verd good">${ic('check')}<span>${_('Мавзӯи заиф ёфт нашуд.', 'Слабых тем не найдено.')}</span></p>`}` : `<p class="empty small">${_('Барои хулоса дар ҳар мавзӯъ на камтар аз 3 ҷавоб лозим аст.', 'Для выводов нужно не менее 3 ответов по теме.')}</p>`) +
   card(_('Ҷавобҳои дуруст аз рӯйи мавзӯъ', 'Верные ответы по темам'), barList([...seen, ...ts.filter(x => x.answered < 3)].map(x => ({ name: nm(x.t), v: x.acc, sub: x.answered ? `${_('ҷавобҳо', 'ответов')}: ${x.answered} · ${_('азхуд шуд', 'усвоено')}: ${x.master} / ${x.total}` : _('ҳоло ҷавоб нест', 'пока нет ответов'), act: `data-act="study-topic" data-sid="${esc(sid)}" data-tid="${esc(x.t.id)}"` })))) +
   card(_('Саволҳое, ки бештар хато мешаванд', 'Вопросы с частыми ошибками'), miss.length ? `<div class="qlist flat">${miss.map(q => `<details class="qi"><summary><span>${esc(q.q)}</span><small>${_('хато', 'ошибок')}: ${P(q.id).bad} / ${P(q.id).seen}</small></summary>${qBody(q)}</details>`).join('')}</div>` : `<p class="empty small">${_('Ҳоло хато нест.', 'Ошибок пока нет.')}</p>`), { back: 'more' });
}

/* ── Фанҳо ── */
function viewSubjects() {
  return shell('subjects', _('Фанҳо', 'Предметы'), `${S.subjects.map(s => `<a class="titem" href="#/subject/${encodeURIComponent(s.id)}"><span><b>${esc(nm(s))}</b><small>${nQ(inScope(s.id).length)} · ${topicsOf(s.id).length} ${_('мавзӯъ', 'тем')}</small></span><span class="mini"><i style="width:${readiness(s.id)}%"></i></span><em>${readiness(s.id)}%</em></a>`).join('') || noSubj()}${isAdmin() ? `<button class="btn primary wide" data-act="subj-add">${ic('plus')}${_('Илова кардани фан', 'Добавить предмет')}</button>` : ''}`, { back: 'more' });
}
function viewSubject(id) {
  const s = S.subjects.find(x => x.id === id); if (!s) return viewSubjects(); const ad = isAdmin();
  return shell('subjects', nm(s), `<div class="stats three">${stat(inScope(id).length, _('савол', 'вопросов'))}${stat(topicsOf(id).length, _('мавзӯъ', 'тем'))}${stat(readiness(id) + '%', _('омодагӣ', 'готовность'))}</div>${ad ? `<div class="row wrap"><button class="btn ghost" data-act="subj-ren" data-id="${esc(id)}">${ic('edit')}${_('Таҳрири ном', 'Переименовать')}</button><button class="btn ghost" data-act="topic-add" data-id="${esc(id)}">${ic('plus')}${_('Мавзӯъ', 'Тема')}</button><button class="btn ghost danger" data-act="subj-del" data-id="${esc(id)}">${ic('trash')}${_('Нест кардан', 'Удалить')}</button></div>` : ''}
   <section class="tsec"><h2>${_('Мавзӯъҳо', 'Темы')}</h2>${topicsOf(id).map(t => `<div class="titem"><span><b>${esc(nm(t))}</b><small>${nQ(inScope(id, t.id).length)}</small></span>${ad ? `<button class="icb" data-act="topic-ren" data-id="${esc(t.id)}" aria-label="${_('Таҳрири ном', 'Переименовать')}">${ic('edit')}</button><button class="icb" data-act="topic-del" data-id="${esc(t.id)}" aria-label="${_('Нест кардан', 'Удалить')}">${ic('trash')}</button>` : `<em>${readiness(id, t.id)}%</em>`}</div>`).join('') || `<p class="empty small">${_('Мавзӯъ нест.', 'Тем нет.')}</p>`}</section>`, { back: 'subjects' });
}

/* ── Бештар ── */
const viewMore = () => shell('more', _('Бештар', 'Ещё'), `<div class="menu">${SIDE().slice(4).map(x => `<a href="#/${x[0]}">${ic(x[1])}<span>${x[2]}</span>${ic('right')}</a>`).join('')}<a href="#/about">${ic('info')}<span>${_('Дар бораи барнома', 'О программе')}</span>${ic('right')}</a><button data-act="logout">${ic('out')}<span>${_('Баромадан аз ҳисоб', 'Выйти из аккаунта')} (${esc(S.user.name)})</span></button></div>`);

/* ── Танзимот ── */
function viewSettings() {
  const u = S.user, th = pref('theme');
  return shell('settings', _('Танзимот', 'Настройки'), card(_('Намуд ва забон', 'Вид и язык'), `<div class="fld">${_('Забон', 'Язык')}${seg('set-lang', LANG, [['tj', 'Тоҷикӣ'], ['ru', 'Русский']])}</div><div class="fld">${_('Режим', 'Тема')}${seg('set-theme', th, [['auto', _('Худкор', 'Авто')], ['light', _('Равшан', 'Светлая')], ['dark', _('Торик', 'Тёмная')]])}</div><label class="sw"><input type="checkbox" data-ch="set-shuffle" ${pref('shuffle') ? 'checked' : ''}><span>${_('Ҷойи вариантҳоро омехта кардан', 'Перемешивать варианты ответа')}</span></label>`) +
   card(_('Ҳисоб', 'Аккаунт'), `<p><b>${esc(u.name)}</b> · ${u.role === 'admin' ? 'Admin' : _('Донишҷӯ', 'Студент')}</p><div class="row wrap"><button class="btn ghost" data-act="name-ch">${ic('edit')}${_('Иваз кардани ном', 'Изменить имя')}</button><button class="btn ghost" data-act="pw-ch">${ic('lock')}${u.hash ? _('Иваз кардани парол', 'Сменить пароль') : _('Гузоштани парол', 'Поставить пароль')}</button><button class="btn ghost" data-act="logout">${ic('out')}${_('Баромадан', 'Выйти')}</button></div>`) +
   card(_('Нусхаи эҳтиётӣ', 'Резервная копия'), `<p>${_('Маълумот дар хотираи доимии ҳамин дастгоҳ аст. Пеш аз иваз кардани телефон ё нест кардани барнома нусха гиред.', 'Данные лежат в постоянной памяти этого устройства. Перед сменой телефона или удалением приложения сделайте копию.')}</p><div class="row wrap"><button class="btn primary" data-act="backup">${ic('down')}${_('Гирифтани нусха', 'Сделать копию')}</button><button class="btn ghost" data-act="restore">${ic('up')}${_('Барқарор кардан', 'Восстановить')}</button><button class="btn ghost" data-act="snaps">${ic('history')}${_('Нусхаҳои худкор', 'Автокопии')}</button></div><p class="hint">${S.persisted ? _('Хотираи доимӣ фаъол аст.', 'Постоянное хранение включено.') : _('Барномаро ба экрани асосӣ насб кунед, то маълумот беҳтар ҳифз шавад.', 'Установите приложение на главный экран: так данные защищены лучше.')}</p>`), { back: 'more' });
}
const viewAbout = () => shell('about', _('Дар бораи барнома', 'О программе'), `<section class="card about"><img src="icons/logo-360.webp" alt="EXAM MASTER" width="180" height="180"><h2>EXAM MASTER</h2><p><b>${_('Механизмҳои ҳимояи ҳуқуқи инсон', 'Механизмы защиты прав человека')}</b></p><p>${_('Версияи', 'Версия')} ${VERSION} · ${nQ(live().length)}</p><p>Developer: <b>LAKIMOV</b></p></section>` +
  card(_('Такрор чӣ тавр кор мекунад', 'Как работает повторение'), `<p>${_('Ҳар савол сатҳи азхудкунӣ дорад: аз 0 то 6. Ҷавоби дуруст сатҳро баланд мекунад, ҷавоби нодуруст онро ба 0 мебарад. Аз сатҳи 3 савол азхудшуда ҳисоб мешавад.', 'У каждого вопроса есть уровень усвоения: от 0 до 6. Верный ответ повышает уровень, неверный возвращает его к 0. С уровня 3 вопрос считается усвоенным.')}</p><p>${_('Такрори навбатӣ вобаста ба сатҳ: 10 дақиқа, 1, 3, 7, 16, 35 ё 90 рӯз.', 'Следующее повторение зависит от уровня: 10 минут, 1, 3, 7, 16, 35 или 90 дней.')}</p>`) +
  card(_('Баҳогузорӣ', 'Оценки'), `<table class="tb"><tr><th>${_('Хол', 'Баллы')}</th><th>${_('Баҳо', 'Оценка')}</th></tr>${GRADES.map((g, i) => `<tr><td>${g[0]}–${i ? GRADES[i - 1][0] - 1 : 100}</td><td>${g[1]} · ${word(g[0])}</td></tr>`).join('')}</table>`), { back: 'more' });
