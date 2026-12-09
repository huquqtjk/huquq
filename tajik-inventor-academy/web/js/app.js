/* TAJIK INVENTOR ACADEMY — ядрои барнома: роутер ва ҳамаи саҳифаҳо.
   Таҳиягар: Лакимов Абдураҳмон. Ҳамаи маълумот дар дастгоҳ (offline first). */
'use strict';
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = SVG.esc, I = SVG.icon;
  const S = () => Store.s;
  const view = $('#view');
  let cleanups = [];
  let QZ = null; // ҳолати саволҳои ҷорӣ (дар хотира, на дар localStorage)
  const NATIVE = /TIAApp/.test(navigator.userAgent) || location.protocol === 'file:';

  /* ---------- Индексҳо ---------- */
  const PJ = DB.projects, PJM = Object.fromEntries(PJ.map((p) => [p.id, p]));
  const CAT = Object.fromEntries(DB.categories.map((c) => [c.id, c]));
  const LES = DB.lessons, LESM = Object.fromEntries(LES.map((l) => [l.id, l]));
  const CALC = Object.fromEntries(DB.calcs.map((c) => [c.id, c]));
  const CODE = Object.fromEntries(DB.code.map((c) => [c.id, c]));
  const usage = {}; PJ.forEach((p) => p.parts.forEach(([k]) => { (usage[k] = usage[k] || []); if (!usage[k].includes(p.id)) usage[k].push(p.id); }));
  const PLAN_TOTAL = DB.categories.reduce((a, c) => a + c.plan, 0);

  /* ---------- Ёрирасонҳо ---------- */
  const nf = (x, d = 2) => { if (x == null || !isFinite(x)) return '—'; const a = Math.abs(x); if (a !== 0 && (a < 1e-3 || a >= 1e8)) return x.toExponential(2).replace('.', ','); return x.toLocaleString('ru-RU', { maximumFractionDigits: a < 1 ? 4 : d }); };
  const money = (a, b) => (b == null || a === b ? nf(a, 0) : `${nf(a, 0)}–${nf(b, 0)}`) + ' ' + (LANG === 'ru' ? 'с.' : 'с.');
  const projCost = (p) => p.parts.reduce((a, [k, q]) => { const pp = DB.parts[k]; return [a[0] + pp.p[0] * (q || 1), a[1] + pp.p[1] * (q || 1)]; }, [0, 0]);
  const stars = (n) => '●'.repeat(n) + '○'.repeat(5 - n);
  const statusChip = (n) => `<span class="status st${n}"><i></i>${T('st' + n)}</span>`;
  const lvlName = (n) => T('level_names')[n - 1];
  const go = (hsh) => { location.hash = hsh; };
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 2400); }
  const empty = (txt, ic = 'folder') => `<div class="empty">${I(ic)}<p>${h(txt)}</p></div>`;
  const secTitle = (t, link) => `<div class="sec-title"><h2>${h(t)}</h2>${link || ''}</div>`;
  const back = (href, txt) => `<a class="btn ghost sm no-print" href="${href}">${I('back')} ${h(txt || T('back'))}</a>`;
  const langNote = () => (LANG === 'ru' && T('lang_note') ? `<div class="note">${h(T('lang_note'))}</div>` : '');

  function doPrint(title) {
    try {
      if (window.AndroidBridge && AndroidBridge.print) return AndroidBridge.print(title || 'TIA');
      if (window.webkit && webkit.messageHandlers && webkit.messageHandlers.print) return webkit.messageHandlers.print.postMessage(title || 'TIA');
    } catch (e) { /* ба чопи браузер мегузарем */ }
    window.print();
  }
  function b64utf8(text) { const bytes = new TextEncoder().encode(text); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); }
  function saveFile(name, text, mime = 'text/plain') {
    try {
      if (window.AndroidBridge && AndroidBridge.saveFile) return AndroidBridge.saveFile(name, b64utf8(text), mime);
      if (window.webkit && webkit.messageHandlers && webkit.messageHandlers.save) return webkit.messageHandlers.save.postMessage({ name, b64: b64utf8(text) });
    } catch (e) { /* браузер */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  async function copyText(t) { try { await navigator.clipboard.writeText(t); toast(T('copied')); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(T('copied')); } catch (e2) { /* — */ } ta.remove(); } }
  function pickImage() { return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return res(null); try { res(await Store.compress(f)); } catch (e) { res(null); } }; i.click(); }); }

  /* Рангкунии код */
  function hl(src, lang) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const kw = lang === 'py' ? /\b(from|import|while|True|False|if|else|elif|for|in|def|return|None|and|or|not)\b/ : /\b(const|int|void|float|bool|long|unsigned|char|return|if|else|for|while|switch|case|break|true|false|enum|String|static|auto|include)\b/;
    const cm = lang === 'py' ? '#' : lang === 'gcode' ? ';' : '//';
    return src.split('\n').map((line) => {
      let code = line, com = '';
      let inS = false;
      for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"') inS = !inS; if (!inS && line.startsWith(cm, i)) { code = line.slice(0, i); com = line.slice(i); break; } }
      code = esc(code).replace(new RegExp('("(?:[^"\\\\]|\\\\.)*")|' + kw.source + '|\\b(\\d+(?:\\.\\d+)?)\\b', 'g'), (m, s, k, n) => (s ? `<span class="s">${s}</span>` : n ? `<span class="n">${n}</span>` : `<span class="k">${m}</span>`));
      return code + (com ? `<span class="c">${esc(com)}</span>` : '');
    }).join('\n');
  }

  /* ---------- Ҳолати корбар ---------- */
  const userLevel = () => { let l = 1; for (let n = 1; n <= 5; n++) { if (S().exams[n] && S().exams[n].pass) l = Math.min(5, n + 1); else break; } return l; };
  const lessonsDone = () => Object.keys(S().lessons).length;
  const builtCount = () => Object.values(S().builds).filter((b) => b.done).length;
  function streak() { let n = 0; const d = new Date(); for (;;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (S().act[k]) { n++; d.setDate(d.getDate() - 1); } else break; } return n; }
  function earned() {
    const s = S(), e = new Set();
    if (lessonsDone() >= 1) e.add('first_lesson'); if (lessonsDone() >= 10) e.add('lessons_10'); if (lessonsDone() >= LES.length) e.add('all_lessons');
    if (Object.values(s.lq).some((v) => v >= 3)) e.add('perfect');
    for (let n = 1; n <= 5; n++) if (s.exams[n] && s.exams[n].pass) e.add('exam_' + n);
    if (Object.values(s.builds).some((b) => (b.s || []).length)) e.add('first_build');
    if (builtCount() >= 1) e.add('built_1'); if (builtCount() >= 5) e.add('built_5');
    if (s.inv.length) e.add('inventor'); if (s.calcN >= 10) e.add('calc_10'); if (s.simN >= 1) e.add('lab');
    if (Object.keys(s.codeSeen).length >= 5) e.add('coder'); if (s.notes.length >= 5) e.add('notes_5'); if (streak() >= 7) e.add('streak_7');
    return e;
  }
  const planToday = () => { const t = Store.today(); S().plan[t] = S().plan[t] || {}; return S().plan[t]; };

  /* ---------- Меню ---------- */
  const MENU = [
    ['home', 'home', 'p_home'], ['academy', 'academy', 'p_academy'], ['library', 'library', 'p_library'], ['categories', 'grid', 'p_categories'],
    ['lab', 'flask', 'p_lab'], ['sec/robo', 'robot', 'p_robo'], ['sec/elec', 'chip', 'p_elec'], ['sec/auto', 'car', 'p_auto'], ['sec/aero', 'rocket', 'p_aero'],
    ['sec/energy', 'sun', 'p_energy'], ['calc', 'calc', 'p_calc'], ['schemes', 'scheme', 'p_schemes'], ['parts', 'parts', 'p_parts'], ['my', 'folder', 'p_my'],
    ['ach', 'trophy', 'p_ach'], ['exam', 'quiz', 'p_exam'], ['dict', 'book', 'p_dict'], ['settings', 'gear', 'p_settings'],
    ['invent', 'bulb', 'p_invent'], ['code', 'code', 'p_code'], ['notebook', 'note', 'p_notebook'], ['about', 'info', 'p_about'],
  ];
  function renderChrome() {
    document.documentElement.lang = LANG === 'ru' ? 'ru' : 'tg';
    $('#brandTitle').textContent = 'TAJIK INVENTOR ACADEMY';
    $('#brandSub').textContent = T('academy_short').toUpperCase();
    $('#langBtn').textContent = LANG === 'ru' ? 'TJ' : 'RU';
    $('#drawerNav').innerHTML = `<div class="dhead"><img src="icons/icon-192.png" alt=""><div><b>TAJIK INVENTOR ACADEMY</b><div class="tiny muted">${h(T('author'))}</div></div></div>` +
      MENU.map(([r, ic, k], i) => `<a href="#/${r}" data-r="${r}">${I(ic)}<span>${h(T(k))}</span>${i < 18 ? `<span class="num">${String(i + 1).padStart(2, '0')}</span>` : ''}</a>`).join('');
    $('#bottomNav').innerHTML = [['home', 'home', 'nav_home'], ['academy', 'academy', 'nav_academy'], ['library', 'library', 'nav_library'], ['calc', 'calc', 'nav_calc'], ['my', 'folder', 'nav_my']]
      .map(([r, ic, k]) => `<a href="#/${r}" data-r="${r}">${I(ic)}<span>${h(T(k))}</span></a>`).join('');
  }
  function setActive(route) {
    const top = route.split('/')[0];
    $$('#drawerNav a, #bottomNav a').forEach((a) => { const r = a.dataset.r; a.classList.toggle('active', r === route || r === top || (top === 'project' && r === 'library') || (top === 'lesson' && r === 'academy') || (top === 'level' && r === 'academy')); });
  }
  const drawer = { open() { $('#drawer').classList.add('open'); $('#scrim').classList.remove('hidden'); }, close() { $('#drawer').classList.remove('open'); $('#scrim').classList.add('hidden'); } };

  /* ---------- Саҳифаи асосӣ ---------- */
  function pHome() {
    const s = S(), lvl = userLevel(), today = planToday();
    const nextL = LES.find((l) => !s.lessons[l.id]);
    const buildE = Object.entries(s.builds).find(([, b]) => !b.done && (b.s || []).length);
    const proj = buildE ? PJM[buildE[0]] : PJ.find((p) => p.lvl <= lvl && !s.builds[p.id]) || PJ[0];
    const nextStep = buildE ? (proj.steps.findIndex((_, i) => !(buildE[1].s || []).includes(i)) + 1) : 1;
    const planItems = [
      nextL && { done: s.lessons[nextL.id] === Store.today(), ic: 'book', t: [`Дарс: ${L(nextL.t)}`, `Урок: ${L(nextL.t)}`], href: `#/lesson/${nextL.id}`, sub: `${nextL.min} ${LANG === 'ru' ? 'мин' : 'дақ'}` },
      { done: !!today.review, ic: 'quiz', t: ['Такрор: 5 савол', 'Повторение: 5 вопросов'], href: '#/review', sub: T('quiz') },
      proj && { done: !!today.project, ic: 'parts', t: [`Лоиҳа: ${L(proj.t)} — қадами ${nextStep}`, `Проект: ${L(proj.t)} — шаг ${nextStep}`], href: `#/project/${proj.id}#build`, sub: proj.id },
      { done: !!today.calc, ic: 'calc', t: ['Як ҳисоби муҳандисӣ', 'Один инженерный расчёт'], href: '#/calc', sub: T('p_calc') },
    ].filter(Boolean);
    const doneN = planItems.filter((x) => x.done).length;
    const tiles = [['academy', 'academy', 'p_academy', `${lessonsDone()}/${LES.length} ${T('lessons')}`], ['library', 'library', 'p_library', `${PJ.length} ${T('ready')} · ${PLAN_TOTAL} ${T('planned')}`], ['lab', 'flask', 'p_lab', `${LAB.sims.length} ${T('sim').toLowerCase()}`], ['calc', 'calc', 'p_calc', `${DB.calcs.length}`],
      ['sec/robo', 'robot', 'p_robo', ''], ['sec/elec', 'chip', 'p_elec', ''], ['sec/auto', 'car', 'p_auto', ''], ['sec/aero', 'rocket', 'p_aero', ''], ['sec/energy', 'sun', 'p_energy', ''], ['code', 'code', 'p_code', `${DB.code.length}`], ['invent', 'bulb', 'p_invent', `${s.inv.length}`], ['exam', 'quiz', 'p_exam', '']];
    return `
    <section class="hero"><div class="grid-bg"></div>
      <div class="row" style="position:relative;gap:14px;align-items:center">
        <img class="logo" src="icons/logo-640.jpg" alt="TAJIK INVENTOR ACADEMY">
        <div style="flex:1;min-width:180px"><h1>TAJIK INVENTOR ACADEMY</h1><div class="small" style="color:#B9C7DA">${h(T('academy_short'))}</div><div class="slogan">${h(T('slogan'))}</div></div>
      </div>
      <div class="stats" style="position:relative">
        <div class="stat"><b>${PJ.length}</b><span>${LANG === 'ru' ? 'проектов готово' : 'лоиҳаи тайёр'}</span></div>
        <div class="stat"><b>${LES.length}</b><span>${LANG === 'ru' ? 'уроков' : 'дарс'}</span></div>
        <div class="stat"><b>${DB.calcs.length}</b><span>${LANG === 'ru' ? 'калькуляторов' : 'ҳисобкунак'}</span></div>
        <div class="stat"><b>${lvl}</b><span>${h(T('your_level'))}</span></div>
      </div>
      <div class="row" style="position:relative;margin-top:12px"><span class="offline-pill" id="offPill">…</span><span class="tiny" style="color:#9FB0C8">${h(T('author'))}</span><span class="spacer"></span><button class="btn sm orange hidden" id="installBtn">${I('download')} ${h(T('install'))}</button></div>
    </section>
    <div class="card"><div class="row between"><h3 style="margin:0">${I('clock', 'ic')} ${h(T('daily_plan'))}</h3><span class="chip ${doneN === planItems.length ? 'green' : 'orange'}">${doneN}/${planItems.length}</span></div>
      <div class="bar orange" style="margin:8px 0 4px"><i style="width:${Math.round(doneN / planItems.length * 100)}%"></i></div>
      <ul class="clean">${planItems.map((x) => `<li><a class="row" href="${x.href}" style="color:inherit">${x.done ? `<span style="color:var(--green)">${I('check')}</span>` : `<span style="color:var(--blue-2)">${I(x.ic)}</span>`}<span style="flex:1">${h(L(x.t))}<br><span class="tiny muted">${h(x.sub)}</span></span>${I('back', 'flip')}</a></li>`).join('')}</ul>
      <div class="row small muted" style="margin-top:6px">${I('star')} ${streak()} ${h(T('streak'))} · ${h(T('your_level'))}: <span class="pill-level">${lvl} — ${h(lvlName(lvl))}</span></div>
    </div>
    ${secTitle(T('sections'))}
    <div class="grid g4">${tiles.map(([r, ic, k, sub]) => `<a class="tile" href="#/${r}"><span class="ic">${I(ic)}</span><b>${h(T(k))}</b><small>${h(sub)}</small></a>`).join('')}</div>
    ${secTitle(LANG === 'ru' ? 'Проекты для начала' : 'Лоиҳаҳо барои оғоз', `<a href="#/library">${h(T('see_all'))}</a>`)}
    <div class="grid g3">${PJ.filter((p) => p.lvl <= Math.max(2, lvl)).slice(0, 6).map(pCard).join('')}</div>
    <div class="card" style="margin-top:14px"><div class="row"><span class="ic" style="color:var(--orange)">${I('bulb')}</span><div style="flex:1"><b>${h(T('p_invent'))}</b><div class="small muted">${LANG === 'ru' ? 'Запишите свою идею, детали, этапы и испытания — и сохраните в PDF.' : 'Ғояи худ, қисмҳо, марҳилаҳо ва озмоишро сабт кунед ва ба PDF содир кунед.'}</div></div><a class="btn orange sm" href="#/invent/new">${I('plus')} ${h(T('new'))}</a></div></div>`;
  }
  function afterHome() {
    const pill = $('#offPill');
    const setP = (ok) => { if (!pill) return; pill.textContent = ok ? T('offline_ok') : T('offline_no'); pill.classList.toggle('off', !ok); };
    if (NATIVE) setP(true); else if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => setP(!!(r && r.active))).catch(() => setP(false)); else setP(false);
    const ib = $('#installBtn'); if (ib && window.__bip) { ib.classList.remove('hidden'); ib.onclick = () => { window.__bip.prompt(); window.__bip = null; ib.classList.add('hidden'); }; }
  }

  /* ---------- Корти лоиҳа ---------- */
  function pCard(p) {
    const c = projCost(p), b = S().builds[p.id];
    return `<a class="pcard" href="#/project/${p.id}"><div class="thumb">${fig(p.id)}<span class="id">${p.id}</span></div>
      <div class="body"><b>${h(L(p.t))}</b><span class="small muted">${h(L(CAT[p.cat].t))}</span>
      <div class="meta"><span class="chip orange">${T('level')} ${p.lvl}</span><span class="chip">${money(c[0], c[1])}</span>${b && b.done ? `<span class="chip green">${I('check')} ${h(T('built'))}</span>` : b && (b.s || []).length ? `<span class="chip blue">${h(T('in_progress'))}</span>` : ''}${S().favs.includes(p.id) ? `<span class="chip orange">★</span>` : ''}</div></div></a>`;
  }

  /* ---------- Академия ---------- */
  function pAcademy() {
    return `<h1>${h(T('p_academy'))}</h1><p class="muted">${LANG === 'ru' ? 'Пять уровней — от физики с нуля до профессионального инженерного проектирования.' : 'Панҷ сатҳ — аз физикаи сифр то тарроҳии касбии муҳандисӣ.'}</p>
      ${DB.levels.map((lv) => { const ls = LES.filter((l) => l.lvl === lv.n), d = ls.filter((l) => S().lessons[l.id]).length, ex = S().exams[lv.n];
        return `<a class="card lvl-card" href="#/level/${lv.n}" style="color:inherit"><span class="lv">${lv.n}</span><div><b>${h(L(lv.t))}</b> ${ex && ex.pass ? `<span class="chip green">${I('medal')} ${h(T('certificate'))}</span>` : ''}<div class="small muted">${h(L(lv.d))}</div><div class="row small" style="margin-top:6px"><div class="bar" style="flex:1"><i style="width:${Math.round(d / ls.length * 100)}%"></i></div><span class="mono">${d}/${ls.length}</span></div></div></a>`; }).join('')}
      <div class="grid g2"><a class="tile" href="#/code"><span class="ic">${I('code')}</span><b>${h(T('p_code'))}</b><small>Arduino · MicroPython · ESP32 · Pico</small></a><a class="tile" href="#/exam"><span class="ic">${I('quiz')}</span><b>${h(T('p_exam'))}</b><small>${h(T('min_pass'))}</small></a></div>`;
  }
  function pLevel(n) {
    n = +n; const lv = DB.levels[n - 1]; if (!lv) return pNotFound();
    const ls = LES.filter((l) => l.lvl === n), projs = PJ.filter((p) => p.lvl === n);
    const tasks = ls.map((l) => l.b.find((b) => b[0] === 'task')).filter(Boolean);
    return `${back('#/academy', T('p_academy'))}<h1>${T('level')} ${n}: ${h(L(lv.t))}</h1><p class="muted">${h(L(lv.d))}</p>
      ${secTitle(LANG === 'ru' ? 'Уроки' : 'Дарсҳо')}
      <div class="card"><ul class="clean">${ls.map((l, i) => `<li><a class="row" href="#/lesson/${l.id}" style="color:inherit">${S().lessons[l.id] ? `<span style="color:var(--green)">${I('check')}</span>` : `<span class="mono muted">${String(i + 1).padStart(2, '0')}</span>`}<span style="flex:1">${h(L(l.t))}<br><span class="tiny muted">${l.id} · ${l.min} ${LANG === 'ru' ? 'мин' : 'дақ'}${S().lq[l.id] != null ? ` · ${T('score')} ${S().lq[l.id]}/3` : ''}</span></span></a></li>`).join('')}</ul></div>
      <a class="btn orange block" href="#/exam/${n}">${I('quiz')} ${h(T('exam_level'))} ${n}</a>
      ${tasks.length ? secTitle(T('practical')) + `<div class="card"><ul class="dots">${tasks.map((t) => `<li>${h(t[1])}</li>`).join('')}</ul></div>` : ''}
      ${projs.length ? secTitle(T('related_projects')) + `<div class="grid g3">${projs.map(pCard).join('')}</div>` : ''}`;
  }
  function blocks(bs) {
    return bs.map((b) => {
      switch (b[0]) {
        case 'p': return `<p>${h(b[1])}</p>`;
        case 'h': return `<h3>${h(b[1])}</h3>`;
        case 'f': return `<div class="formula">${h(b[1])}${b[2] ? `<small>${h(b[2])}</small>` : ''}</div>`;
        case 'ul': return `<ul class="dots">${b[1].map((x) => `<li>${h(x)}</li>`).join('')}</ul>`;
        case 'note': return `<div class="note">${h(b[1])}</div>`;
        case 'task': return `<div class="ok-box"><b>${I('pen')} ${h(T('practical'))}:</b> ${h(b[1])}</div>`;
        case 'proj': { const p = PJM[b[1]]; return p ? `<a class="card tight row" href="#/project/${p.id}" style="color:inherit">${I('parts')} <span style="flex:1">${h(T('open_project'))}: <b>${h(L(p.t))}</b></span><span class="mono tiny">${p.id}</span></a>` : ''; }
        default: return '';
      }
    }).join('');
  }
  function quizBlock(qs, key) {
    return `<div class="qa-wrap" data-key="${key}">${qs.map((q, qi) => `<div class="card" data-q="${qi}"><b>${qi + 1}. ${h(q[0])}</b><div class="qa" style="margin-top:8px">${q[1].map((o, oi) => `<button data-act="answer" data-qi="${qi}" data-oi="${oi}">${h(o)}</button>`).join('')}</div><div class="small muted expl hidden" style="margin-top:6px"></div></div>`).join('')}<div class="res"></div></div>`;
  }
  function pLesson(id) {
    const l = LESM[id]; if (!l) return pNotFound();
    const ls = LES.filter((x) => x.lvl === l.lvl), i = ls.indexOf(l), nx = ls[i + 1], pv = ls[i - 1];
    QZ = { key: 'lq:' + id, qs: l.q, ans: {} };
    return `${back('#/level/' + l.lvl, T('level') + ' ' + l.lvl)}<div class="row small muted" style="margin:8px 0">${l.id} · ${l.min} ${LANG === 'ru' ? 'мин' : 'дақ'}</div>
      <h1>${h(L(l.t))}</h1>${langNote()}<div class="card lesson-body">${blocks(l.b)}</div>
      ${secTitle(T('quiz'))}${quizBlock(l.q, 'lq:' + id)}
      <button class="btn block ${S().lessons[id] ? 'ghost' : ''}" data-act="lessonDone" data-id="${id}">${I('check')} ${h(S().lessons[id] ? T('lesson_done') : T('mark_done'))}</button>
      <div class="row between" style="margin-top:12px">${pv ? `<a class="btn ghost sm" href="#/lesson/${pv.id}">${I('back')} ${pv.id}</a>` : '<span></span>'}${nx ? `<a class="btn sm" href="#/lesson/${nx.id}">${nx.id} ›</a>` : `<a class="btn orange sm" href="#/exam/${l.lvl}">${h(T('exam_level'))} ${l.lvl} ›</a>`}</div>`;
  }

  /* ---------- Санҷиш ва имтиҳон ---------- */
  function pExamList() {
    return `<h1>${h(T('p_exam'))}</h1><p class="muted">${h(T('min_pass'))}. ${LANG === 'ru' ? 'Вопросы берутся из уроков уровня в случайном порядке.' : 'Саволҳо аз дарсҳои сатҳ бо тартиби тасодуфӣ гирифта мешаванд.'}</p>
      ${DB.levels.map((lv) => { const ex = S().exams[lv.n], n = LES.filter((l) => l.lvl === lv.n).reduce((a, l) => a + l.q.length, 0);
        return `<div class="card row"><span class="lv pill-level" style="font-size:1.3rem;width:36px">${lv.n}</span><div style="flex:1"><b>${h(L(lv.t))}</b><div class="small muted">${Math.min(12, n)} ${h(T('questions'))} · ${ex ? `${T('score')}: ${ex.best}%` : h(T('not_yet'))}</div></div>${ex && ex.pass ? `<a class="btn sm ghost" href="#/cert/${lv.n}">${I('medal')}</a>` : ''}<a class="btn sm" href="#/exam/${lv.n}">${h(T('start'))}</a></div>`; }).join('')}
      <a class="card row" href="#/review" style="color:inherit">${I('quiz')}<span style="flex:1"><b>${LANG === 'ru' ? 'Ежедневное повторение' : 'Такрори ҳаррӯза'}</b><br><span class="small muted">5 ${h(T('questions'))}</span></span>›</a>`;
  }
  function pExam(n, review) {
    let pool;
    if (review) { const done = LES.filter((l) => S().lessons[l.id]); pool = (done.length ? done : LES.filter((l) => l.lvl === 1)).flatMap((l) => l.q); pool = shuffle(pool).slice(0, 5); }
    else { n = +n; if (!DB.levels[n - 1]) return pNotFound(); pool = shuffle(LES.filter((l) => l.lvl === n).flatMap((l) => l.q)).slice(0, 12); }
    QZ = { key: review ? 'review' : 'exam:' + n, qs: pool, ans: {} };
    return `${back(review ? '#/home' : '#/exam', review ? T('p_home') : T('p_exam'))}<h1>${review ? (LANG === 'ru' ? 'Повторение' : 'Такрор') : h(T('exam_level')) + ' ' + n}</h1>
      <p class="muted small">${pool.length} ${h(T('questions'))} · ${h(T('min_pass'))}</p>${quizBlock(pool, QZ.key)}`;
  }
  function onAnswer(btn) {
    const q = QZ; if (!q) return;
    const qi = +btn.dataset.qi, oi = +btn.dataset.oi; if (q.ans[qi] != null) return;
    q.ans[qi] = oi; const item = q.qs[qi], card = btn.closest('[data-q]');
    $$('button', card).forEach((b, i) => { if (i === item[2]) b.classList.add('right'); else if (i === oi) b.classList.add('wrong'); });
    const ex = $('.expl', card); ex.classList.remove('hidden'); ex.innerHTML = `<b style="color:${oi === item[2] ? 'var(--green)' : 'var(--red)'}">${h(oi === item[2] ? T('correct') : T('wrong'))}.</b> ${h(item[3] || '')}`;
    if (Object.keys(q.ans).length === q.qs.length) {
      const score = q.qs.reduce((a, it, i) => a + (q.ans[i] === it[2] ? 1 : 0), 0), pct = Math.round(score / q.qs.length * 100);
      const res = $('.res', btn.closest('.qa-wrap')); const s = S();
      if (q.key.startsWith('lq:')) { const id = q.key.slice(3); s.lq[id] = Math.max(s.lq[id] || 0, score); }
      if (q.key === 'review') planToday().review = true;
      let extra = '';
      if (q.key.startsWith('exam:')) { const n = +q.key.slice(5), old = s.exams[n] || {}; const pass = pct >= 70; s.exams[n] = { best: Math.max(old.best || 0, pct), pass: !!(old.pass || pass), date: pass ? Store.today() : old.date }; extra = pass ? `<a class="btn orange" href="#/cert/${n}">${I('medal')} ${h(T('get_cert'))}</a>` : `<a class="btn ghost" href="#/level/${n}">${h(T('p_academy'))}</a>`; }
      Store.touch();
      res.innerHTML = `<div class="${pct >= 70 ? 'ok-box' : 'warn'}"><h3>${h(T('result'))}: ${score}/${q.qs.length} (${pct}%) — ${h(pct >= 70 ? T('pass') : T('fail'))}</h3><div class="row">${extra}<button class="btn ghost" data-act="reload">${h(T('retry'))}</button></div></div>`;
      res.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  function pCert(n) {
    n = +n; const ex = S().exams[n];
    if (!ex || !ex.pass) return `${back('#/exam')}<div class="warn" style="margin-top:12px">${LANG === 'ru' ? 'Сначала сдайте экзамен этого уровня (≥ 70%).' : 'Аввал имтиҳони ин сатҳро супоред (≥ 70%).'}</div><a class="btn" href="#/exam/${n}">${h(T('start'))}</a>`;
    return `<div class="no-print">${back('#/exam')}<label class="f">${h(T('name_ph'))}</label><div class="row"><input type="text" id="certName" value="${h(S().name)}" placeholder="${h(T('name_ph'))}" style="flex:1"><button class="btn" data-act="certPrint">${I('print')} ${h(T('print_pdf'))}</button></div><div style="height:14px"></div></div>
      <div class="cert"><img src="icons/logo-640.jpg" alt=""><h1 style="margin-top:10px">${h(T('certificate')).toUpperCase()}</h1><div>TAJIK INVENTOR ACADEMY · ${h(T('academy_short'))}</div>
      <div class="who" id="certWho">${h(S().name || '—')}</div><p>${h(T('cert_text'))}</p><h2>${T('level')} ${n} — ${h(lvlName(n))}</h2><p>${T('score')}: ${ex.best}% · ${h(T('date'))}: ${h(ex.date || '')}</p>
      <p style="margin-top:18px;font-weight:700;color:#FF7A1A">${h(T('slogan'))}</p><p class="small">${h(T('author'))}</p>
      <p class="tiny" style="color:#555">${LANG === 'ru' ? 'Сертификат учебного приложения; не является государственным документом.' : 'Сертификати барномаи таълимӣ; ҳуҷҷати давлатӣ нест.'}</p></div>`;
  }

  /* ---------- Китобхонаи ихтироот ---------- */
  function pLibrary(q) {
    const cat = q.get('cat') || '', lvl = q.get('lvl') || '', srt = q.get('s') || 'id', term = (q.get('q') || '').trim().toLowerCase();
    let list = PJ.filter((p) => (!cat || p.cat === cat) && (!lvl || p.lvl === +lvl));
    if (term) list = list.filter((p) => (L(p.t) + ' ' + p.t.join(' ') + ' ' + p.goal.join(' ') + ' ' + p.id + ' ' + p.parts.map(([k]) => DB.parts[k].t.join(' ')).join(' ')).toLowerCase().includes(term));
    if (srt === 'price') list.sort((a, b) => projCost(a)[0] - projCost(b)[0]); else if (srt === 'lvl') list.sort((a, b) => a.lvl - b.lvl || a.diff - b.diff);
    const qs = (o) => '#/library?' + new URLSearchParams(Object.assign({ cat, lvl, s: srt, q: term }, o)).toString();
    return `<h1>${h(T('p_library'))}</h1>
      <div class="card tight small">${LANG === 'ru' ? `Готово с полными инструкциями: <b>${PJ.length}</b> из <b>${PLAN_TOTAL}</b> запланированных. Каждый проект имеет статус проверки; непроверенные не выдаются за работающие изобретения.` : `Бо дастури пурра тайёр: <b>${PJ.length}</b> аз <b>${PLAN_TOTAL}</b> лоиҳаи нақшавӣ. Ҳар лоиҳа статуси санҷиш дорад; лоиҳаҳои санҷиданашуда ҳамчун ихтирои пурра амалкунанда нишон дода намешаванд.`}</div>
      <form class="searchbox" id="libSearch">${I('search')}<input type="search" name="q" value="${h(term)}" placeholder="${h(T('search_ph'))}"></form>
      <div class="chips hscroll" style="margin:10px 0"><a class="chip ${!cat ? 'sel' : ''}" href="${qs({ cat: '' })}">${h(T('all'))}</a>${DB.categories.map((c) => `<a class="chip ${cat === c.id ? 'sel' : ''}" href="${qs({ cat: c.id })}">${h(L(c.t))}</a>`).join('')}</div>
      <div class="chips" style="margin-bottom:10px"><a class="chip ${!lvl ? 'sel' : ''}" href="${qs({ lvl: '' })}">${h(T('level'))}: ${h(T('all'))}</a>${[1, 2, 3, 4, 5].map((n) => `<a class="chip ${+lvl === n ? 'sel' : ''}" href="${qs({ lvl: n })}">${n}</a>`).join('')}
        <span class="spacer"></span><a class="chip ${srt === 'id' ? 'sel' : ''}" href="${qs({ s: 'id' })}">ID</a><a class="chip ${srt === 'lvl' ? 'sel' : ''}" href="${qs({ s: 'lvl' })}">${h(T('level'))}</a><a class="chip ${srt === 'price' ? 'sel' : ''}" href="${qs({ s: 'price' })}">${h(T('price'))}</a></div>
      <div class="small muted" style="margin-bottom:8px">${list.length} ${h(T('found'))}</div>
      ${list.length ? `<div class="grid g3">${list.map(pCard).join('')}</div>` : empty(T('nothing'), 'search')}`;
  }
  function pCategories() {
    return `<h1>${h(T('p_categories'))}</h1><p class="muted small">${LANG === 'ru' ? `12 направлений, ${PLAN_TOTAL} проектов в плане.` : `12 самт, ${PLAN_TOTAL} лоиҳа дар нақша.`}</p>
      <div class="grid g3">${DB.categories.map((c) => { const n = PJ.filter((p) => p.cat === c.id).length; return `<a class="tile" href="#/cat/${c.id}"><span class="ic">${I(c.icon)}</span><b>${h(L(c.t))}</b><small>${n} ${h(T('ready'))} / ${c.plan} ${h(T('planned'))}</small><div class="bar"><i style="width:${Math.max(3, Math.round(n / c.plan * 100))}%"></i></div></a>`; }).join('')}</div>`;
  }
  function pCat(id) {
    const c = CAT[id]; if (!c) return pNotFound();
    const list = PJ.filter((p) => p.cat === id), rm = DB.roadmap[id] || [];
    return `${back('#/categories', T('p_categories'))}<h1>${h(L(c.t))}</h1><p class="muted">${list.length} ${h(T('ready'))} · ${c.plan} ${h(T('planned'))}</p>
      <div class="grid g3">${list.map(pCard).join('')}</div>
      ${rm.length ? secTitle(LANG === 'ru' ? 'В разработке (статус 1)' : 'Дар ҳоли таҳия (статуси 1)') + `<div class="card"><ul class="clean">${rm.map((r) => `<li class="row">${statusChip(1)}<span>${h(L(r))}</span></li>`).join('')}</ul><p class="tiny muted" style="margin:8px 0 0">${LANG === 'ru' ? 'Эти проекты ещё не имеют инструкций и не проверены.' : 'Ин лоиҳаҳо ҳанӯз дастур надоранд ва санҷида нашудаанд.'}</p></div>` : ''}`;
  }

  /* ---------- Саҳифаи лоиҳа (30 банд) ---------- */
  function wiringHTML(w) {
    if (!w) return `<p class="muted">${LANG === 'ru' ? 'Электрической схемы нет — механическое устройство.' : 'Схемаи барқӣ нест — дастгоҳи механикӣ.'}</p>`;
    let d = '';
    if (w.type === 'loop') d = SVG.loop(w.items, { flow: true });
    else if (w.type === 'block') d = SVG.block(w.nodes);
    else if (w.type === 'wire') d = SVG.wiring(w);
    let tbl = '';
    if (w.type === 'wire') tbl = `<div class="tblwrap"><table class="tbl"><thead><tr><th>${h(w.mcu)}</th><th>${LANG === 'ru' ? 'Модуль' : 'Модул'}</th><th>${LANG === 'ru' ? 'Вывод' : 'Пин'}</th></tr></thead><tbody>${w.c.map(([a, m, b]) => `<tr><td class="mono">${h(a)}</td><td>${h(L((w.mods.find((x) => (Array.isArray(x.n) ? x.n[0] : x.n) === m) || {}).n || m))}</td><td class="mono">${h(b)}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="figure">${d}<div class="cap">${h(T('schematic_note'))}</div></div>${tbl}`;
  }
  function pProject(id) {
    const p = PJM[id]; if (!p) return pNotFound();
    const s = S(), b = s.builds[id] || {}, done = b.s || [], cost = projCost(p), pr = b.pr || {};
    const fav = s.favs.includes(id);
    const myTotal = p.parts.reduce((a, [k, q]) => a + (pr[k] != null ? +pr[k] : (DB.parts[k].p[0] + DB.parts[k].p[1]) / 2) * (q || 1), 0);
    const toc = [['goal', 'Мақсад', 'Цель'], ['phys', 'Физика', 'Физика'], ['scheme', 'Нақша', 'Чертёж'], ['parts', 'Қисмҳо', 'Детали'], ['tools', 'Асбобҳо', 'Инструменты'], ['safety', 'Бехатарӣ', 'Безопасность'], ['build', 'Сохтан', 'Сборка'], ['wiring', 'Схема', 'Схема'], ['code', 'Код', 'Код'], ['test', 'Санҷиш', 'Проверка'], ['faults', 'Нуқсонҳо', 'Неисправности'], ['cost', 'Арзиш', 'Стоимость'], ['improve', 'Такмил', 'Улучшения'], ['quality', 'Сифат', 'Качество']];
    const sec = (key, n, tg, ru, body) => `<section class="card psec" id="s-${key}"><h2><span class="n">${n}</span>${h(LANG === 'ru' ? ru : tg)}</h2>${body}</section>`;
    const srcList = (k) => DB.parts[k].src.map((x) => `<span class="chip">${h(L(DB.sources[x].t).split('(')[0].trim())}</span>`).join(' ');
    return `
    <div class="no-print row between">${back('#/library', T('p_library'))}<div class="row"><button class="btn sm ghost" data-act="fav" data-id="${id}">${I(fav ? 'starf' : 'star')} ${h(fav ? T('fav_rm') : T('fav_add'))}</button><button class="btn sm ghost" data-act="print" data-t="${h(p.id + ' ' + L(p.t))}">${I('print')} PDF</button></div></div>
    <div class="phead" style="margin-top:10px">
      <div>
        <div class="row small"><span class="mono muted">${p.id}</span>${statusChip(p.st)}</div>
        <h1 style="margin-top:6px">1. ${h(L(p.t))}</h1>
        <div class="muted small">${h(LANG === 'ru' ? p.t[0] : p.t[1])}</div>
        <div class="chips" style="margin:10px 0"><a class="chip" href="#/cat/${p.cat}">${h(L(CAT[p.cat].t))}</a><span class="chip orange">${T('level')} ${p.lvl} — ${h(lvlName(p.lvl))}</span><span class="chip">${h(T('difficulty'))}: ${stars(p.diff)}</span><span class="chip">${I('clock')} ${h(L(p.time))}</span><span class="chip blue">${money(cost[0], cost[1])}</span></div>
        ${langNote()}
      </div>
      <div class="figure"><div id="heroPhoto">${fig(p.id)}</div><div class="cap">2. ${LANG === 'ru' ? 'Готовое изделие' : 'Маҳсулоти тайёр'} — ${h(T('schematic_note'))} · <a href="#" data-act="heroPhoto" data-id="${id}">${I('camera')} ${h(T('add_photo'))}</a></div></div>
    </div>
    <nav class="toc no-print">${toc.map(([k, tg, ru]) => `<a class="chip" href="#" data-act="toc" data-k="${k}">${h(LANG === 'ru' ? ru : tg)}</a>`).join('')}</nav>
    ${sec('video', 3, 'Видеои омӯзишӣ', 'Обучающее видео', `<p class="muted small">${LANG === 'ru' ? 'Видео пока нет. Пошаговые иллюстрации и полный текст доступны без интернета ниже.' : 'Видео ҳоло нест. Расмҳои қадам ба қадам ва матни пурра дар поён бе интернет дастрасанд.'}</p>`)}
    ${sec('goal', 4, 'Мақсади сохтан', 'Цель', `<p>${h(L(p.goal))}</p>${p.local ? `<div class="note">${I('globe')} ${h(p.local)}</div>` : ''}`)}
    ${sec('phys', 5, 'Принсипи физикии кор', 'Физический принцип', `<p>${h(p.principle)}</p><h3>6. ${LANG === 'ru' ? 'Физические законы' : 'Қонунҳои физикӣ'}</h3><ul class="dots">${p.laws.map((x) => `<li>${h(x)}</li>`).join('')}</ul>
      <h3>7. ${LANG === 'ru' ? 'Формулы' : 'Формулаҳо'}</h3>${p.formulas.map(([f, d]) => `<div class="formula">${h(f)}<small>${h(d)}</small></div>`).join('')}
      <div class="calcbox"><b>${I('calc')} ${h(p.calc.t)}</b>${p.calc.l.map((x) => `<div class="ln">${h(x)}</div>`).join('')}<div class="res">→ ${h(p.calc.r)}</div></div>`)}
    ${sec('scheme', 8, 'Нақшаи техникӣ', 'Технический чертёж', `<div class="figure">${fig(p.id)}<div class="cap">${h(T('schematic_note'))}</div></div>`)}
    ${sec('parts', '9–17', 'Рӯйхати қисмҳо', 'Список деталей', `<p class="small muted">${h(T('my_cost'))}. ${h(T('price_date'))}: ${DB.meta.priceDate} (${h(T('est_range'))}).</p>
      ${p.parts.map(([k, q, note]) => { const pp = DB.parts[k]; return `<div class="part-row"><a class="part-ic" href="#/part/${k}" title="${h(T('schematic_note'))}">${SVG.partIcon(pp.ic)}</a><div><b>${h(pp.t[0])}</b><div class="ru">${h(pp.t[1])}</div><div class="spec">${h(pp.s)}${note ? ' · ' + h(note) : ''}</div><div class="spec">${I('globe')} ${srcList(k)}</div>${pp.alt ? `<div class="spec" style="color:var(--green)">↓ ${h(T('cheap_alt'))}: ${h(L(pp.alt))}</div>` : ''}</div>
        <div class="pr">× ${q || 1}<br>${money(pp.p[0], pp.p[1])}<br><input type="number" min="0" step="0.5" inputmode="decimal" data-act="myPrice" data-id="${id}" data-k="${k}" value="${pr[k] != null ? pr[k] : ''}" placeholder="${nf((pp.p[0] + pp.p[1]) / 2, 0)}" aria-label="${h(T('price'))}"></div></div>`; }).join('')}
      <div class="note">${h(T('unverified_src'))} <a href="#/parts">${h(T('p_parts'))} ›</a></div>`)}
    ${sec('tools', 18, 'Асбобҳои зарурӣ', 'Необходимые инструменты', `<div class="chips">${p.tools.map((t) => `<span class="chip">${I('parts')} ${h(L(DB.tools[t] || [t, t]))}</span>`).join('')}</div>`)}
    ${sec('safety', 19, 'Қоидаҳои бехатарӣ', 'Правила безопасности', `<div class="danger-box"><ul class="dots">${p.safety.map((x) => `<li>${h(x)}</li>`).join('')}</ul></div>`)}
    <section class="build-frame psec" id="s-build" style="margin-bottom:12px"><h2>20–21. ${h(T('how_to_build'))}:</h2>
      <div class="row small muted" style="margin-bottom:10px"><div class="bar" style="flex:1"><i style="width:${Math.round(done.length / p.steps.length * 100)}%"></i></div><span class="mono">${done.length}/${p.steps.length}</span></div>
      <div class="steps-grid">${p.steps.map(([a, t, d], i) => `<div class="step ${done.includes(i) ? 'done' : ''}" id="st-${i}"><div class="pic" data-pic="${i}">${SVG.actionPic(a)}<span class="n">${i + 1}</span><span class="badge">${LANG === 'ru' ? 'схема' : 'схема'}</span></div>
        <div class="txt"><b>${h(t)}</b><p>${h(d)}</p></div><div class="acts no-print"><button class="${done.includes(i) ? 'on' : ''}" data-act="step" data-id="${id}" data-i="${i}">${I('check')} ${h(T('step_done'))}</button><button data-act="stepPhoto" data-id="${id}" data-i="${i}">${I('camera')}</button></div></div>`).join('')}</div>
    </section>
    ${sec('wiring', 22, 'Схемаи пайвастшавӣ', 'Схема подключения', wiringHTML(p.wiring) + (p.wiringNote ? `<div class="note">${h(p.wiringNote)}</div>` : ''))}
    ${sec('code', 23, 'Коди барнома', 'Программный код', p.code ? `<div class="codehead no-print"><span class="chip blue mono">${h(p.code.file)}</span><span class="spacer"></span><button class="btn sm ghost" data-act="copyCode">${I('list')} ${h(T('copy'))}</button><button class="btn sm ghost" data-act="dlCode" data-id="${id}">${I('download')}</button></div><pre class="code" id="codeBox">${hl(p.code.src, p.code.lang)}</pre><p class="tiny muted">${LANG === 'ru' ? 'Синтаксис проверен компилятором; на реальной плате не испытан.' : 'Синтаксис бо компилятор санҷида шуд; дар платаи воқеӣ санҷида нашудааст.'}</p>` : `<p class="muted">${LANG === 'ru' ? 'Программа не нужна.' : 'Барнома лозим нест.'}</p>`)}
    ${sec('run', 24, 'Тарзи ба кор даровардан', 'Как запустить', `<p>${h(p.run)}</p>`)}
    ${sec('test', 25, 'Санҷиши кори ихтироъ', 'Проверка работы', `<ul class="dots">${p.test.map((x) => `<li>${h(x)}</li>`).join('')}</ul><h3>26. ${LANG === 'ru' ? 'Ожидаемый результат' : 'Натиҷаи интизоршаванда'}</h3><div class="ok-box">${h(p.expected)}</div>`)}
    ${sec('faults', '27–28', 'Сабабҳои кор накардан ва ислоҳ', 'Причины неработы и исправление', `<div class="tblwrap"><table class="tbl"><thead><tr><th>${LANG === 'ru' ? 'Проблема' : 'Мушкил'}</th><th>${LANG === 'ru' ? 'Как исправить' : 'Тарзи ислоҳ'}</th></tr></thead><tbody>${p.faults.map(([a, c]) => `<tr><td>${h(a)}</td><td>${h(c)}</td></tr>`).join('')}</tbody></table></div>`)}
    ${sec('cost', 29, 'Ҳисоби арзиши ниҳоӣ', 'Итоговая стоимость', `<div class="tblwrap"><table class="tbl"><thead><tr><th>${h(T('part_name'))}</th><th class="num">${h(T('qty'))}</th><th class="num">${h(T('est_range'))}</th><th class="num">${LANG === 'ru' ? 'Моё' : 'Аз ман'}</th></tr></thead><tbody>
      ${p.parts.map(([k, q]) => { const pp = DB.parts[k], my = pr[k] != null ? +pr[k] : (pp.p[0] + pp.p[1]) / 2; return `<tr><td>${h(L(pp.t))}</td><td class="num">${q || 1}</td><td class="num">${money(pp.p[0] * (q || 1), pp.p[1] * (q || 1))}</td><td class="num">${nf(my * (q || 1), 0)}</td></tr>`; }).join('')}</tbody>
      <tfoot><tr><td>${h(T('total'))}</td><td></td><td class="num">${money(cost[0], cost[1])}</td><td class="num" id="myTotal">${nf(myTotal, 0)} с.</td></tr></tfoot></table></div>
      <p class="tiny muted">${LANG === 'ru' ? 'Без учёта инструментов. Цены ориентировочные; курс ~' : 'Бе асбобҳо. Нархҳо тахминӣ; қурб ~'}${DB.meta.usdRate} TJS/USD.</p>`)}
    ${sec('improve', 30, 'Идеяҳо барои такмил', 'Идеи для улучшения', `<ul class="dots">${p.improve.map((x) => `<li>${h(x)}</li>`).join('')}</ul>`)}
    ${sec('quality', '✓', 'Санҷиш ва сифат', 'Проверка и качество', `<div class="row" style="margin-bottom:8px">${T('status')}: ${statusChip(p.st)}</div>
      <ul class="clean">${[['Тасдиқи ҳисобҳои физикӣ', 'Проверка физических расчётов', 1, T('auto_checked')], ['Санҷиши нақшаи техникӣ', 'Проверка чертежа', 1, LANG === 'ru' ? 'логическая' : 'мантиқӣ'], ['Санҷиши мутобиқати қисмҳо (шиддат, ҷараён)', 'Совместимость деталей', 1, LANG === 'ru' ? 'логическая' : 'мантиқӣ'], ['Санҷиши пайдарпайии васлкунӣ', 'Порядок сборки', 1, LANG === 'ru' ? 'логическая' : 'мантиқӣ'], ['Санҷиши бехатарӣ', 'Проверка безопасности', 1, LANG === 'ru' ? 'правила добавлены' : 'қоидаҳо илова шудаанд'], ['Санҷиши амалӣ', 'Практическая проверка', 0, T('not_yet')], ['Натиҷаи озмоиш', 'Результат испытаний', 0, LANG === 'ru' ? 'нет' : 'нест']].map(([a, c, ok, n]) => `<li class="row"><span style="color:${ok ? 'var(--green)' : 'var(--muted)'}">${ok ? I('check') : I('x')}</span><span style="flex:1">${h(LANG === 'ru' ? c : a)}</span><span class="tiny muted">${h(n)}</span></li>`).join('')}</ul>
      <div class="note">${LANG === 'ru' ? 'Статус «Расчёты проверены» означает: формулы и числа пересчитаны программно, схема проверена логически. Прототип ещё не собран и не испытан. Если вы собрали проект — запишите результат ниже.' : 'Статуси «Ҳисобҳо санҷида шудаанд» маънои онро дорад, ки формулаҳо ва рақамҳо бо барнома аз нав ҳисоб шудаанд ва нақша мантиқан санҷида шудааст. Намунаи воқеӣ ҳанӯз сохта ва озмоиш нашудааст. Агар шумо сохтед — натиҷаро дар поён нависед.'}</div>
      <label class="f">${LANG === 'ru' ? 'Мой результат испытания' : 'Натиҷаи озмоиши ман'}</label><textarea data-act="myResult" data-id="${id}" placeholder="${LANG === 'ru' ? 'Что получилось, измерения, фото…' : 'Чӣ натиҷа шуд, ченакҳо…'}">${h(s.myResults[id] || '')}</textarea>`)}
    <div class="row no-print" style="margin:12px 0"><button class="btn orange" data-act="markBuilt" data-id="${id}">${I('check')} ${h(b.done ? T('built') : (LANG === 'ru' ? 'Отметить как собранный' : 'Ҳамчун сохташуда қайд кардан'))}</button><a class="btn ghost" href="#/invent/new?from=${id}">${I('bulb')} ${LANG === 'ru' ? 'Своя версия' : 'Версияи худ'}</a></div>`;
  }
  async function afterProject(id) {
    const hp = await Store.media.get('hero:' + id); if (hp && $('#heroPhoto')) $('#heroPhoto').innerHTML = `<img src="${hp}" alt="" style="width:100%;border-radius:10px">`;
    const p = PJM[id];
    for (let i = 0; i < p.steps.length; i++) { const ph = await Store.media.get(`step:${id}:${i}`); const el = $(`[data-pic="${i}"]`); if (ph && el) { el.querySelector('svg').outerHTML = `<img src="${ph}" alt="">`; const bd = el.querySelector('.badge'); if (bd) bd.textContent = LANG === 'ru' ? 'моё фото' : 'акси ман'; } }
    const hash = location.hash.split('#')[2]; if (hash) { const el = $('#s-' + hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
  }

  /* ---------- Лаборатория, бахшҳо ---------- */
  function pLab(sim) {
    if (sim) { const s = LAB.sims.find((x) => x.id === sim); if (!s) return pNotFound(); return `${back('#/lab', T('p_lab'))}<h1>${h(L(s.t))}</h1><p class="muted">${h(L(s.d))}</p><div class="formula">${h(s.f)}</div><div class="card" id="simBox"></div>`; }
    return `<h1>${h(T('p_lab'))}</h1><p class="muted">${LANG === 'ru' ? 'Интерактивные опыты работают без интернета. Меняйте параметры и сравнивайте с формулами.' : 'Таҷрибаҳои интерактивӣ бе интернет кор мекунанд. Параметрҳоро иваз карда, бо формулаҳо муқоиса кунед.'}</p>
      <div class="grid g2">${LAB.sims.map((s) => `<a class="tile" href="#/lab/${s.id}"><span class="ic">${I(s.ic)}</span><b>${h(L(s.t))}</b><small>${h(L(s.d))}</small><span class="mono small" style="color:var(--orange-2)">${h(s.f)}</span></a>`).join('')}</div>
      ${secTitle(T('p_exam'))}<a class="card row" href="#/level/1" style="color:inherit">${I('academy')}<span style="flex:1">${h(T('level'))} 1 — ${h(lvlName(1))}: ${LANG === 'ru' ? 'физика с нуля' : 'физика аз сифр'}</span>›</a>
      ${secTitle(L(CAT.phys.t))}<div class="grid g3">${PJ.filter((p) => p.cat === 'phys').map(pCard).join('')}</div>`;
  }
  function pSection(id) {
    const s = DB.sections[id]; if (!s) return pNotFound();
    const projs = PJ.filter((p) => s.cats.includes(p.cat));
    return `<h1>${I(s.ic)} ${h(L(s.t))}</h1><p class="muted">${h(L(s.intro))}</p>
      ${secTitle(T('related_lessons'))}<div class="card"><ul class="clean">${s.lessons.map((lid) => { const l = LESM[lid]; return `<li><a class="row" href="#/lesson/${lid}" style="color:inherit">${S().lessons[lid] ? `<span style="color:var(--green)">${I('check')}</span>` : I('book')}<span style="flex:1">${h(L(l.t))}</span><span class="mono tiny muted">${lid}</span></a></li>`; }).join('')}</ul></div>
      ${s.sims ? secTitle(T('p_lab')) + `<div class="grid g2">${s.sims.map((sid) => { const x = LAB.sims.find((y) => y.id === sid); return `<a class="tile" href="#/lab/${sid}"><span class="ic">${I(x.ic)}</span><b>${h(L(x.t))}</b><small class="mono">${h(x.f)}</small></a>`; }).join('')}</div>` : ''}
      ${secTitle(T('related_calc'))}<div class="chips">${s.calcs.map((c) => `<a class="chip blue" href="#/calc/${c}">${I('calc')} ${h(L(CALC[c].t))}</a>`).join('')}</div>
      ${s.code ? secTitle(T('p_code')) + `<div class="chips">${DB.code.map((c) => `<a class="chip" href="#/code/${c.id}">${c.id} · ${h(L(c.t))}</a>`).join('')}</div>` : ''}
      ${secTitle(T('projects_cap'))}<div class="grid g3">${projs.map(pCard).join('')}</div>`;
  }

  /* ---------- Ҳисобкунакҳо ---------- */
  function pCalcList() {
    const req = DB.calcs.filter((c) => c.req), ext = DB.calcs.filter((c) => !c.req);
    const tile = (c) => `<a class="tile" href="#/calc/${c.id}"><span class="ic">${I(c.ic)}</span><b>${h(L(c.t))}</b><small>${h(L(c.d))}</small></a>`;
    return `<h1>${h(T('p_calc'))}</h1><div class="grid g4">${req.map(tile).join('')}</div>${secTitle(LANG === 'ru' ? 'Дополнительно' : 'Иловагӣ')}<div class="grid g4">${ext.map(tile).join('')}</div>`;
  }
  function pCalc(id, q) {
    const c = CALC[id]; if (!c) return pNotFound();
    const mi = Math.min(+(q.get('m') || 0), c.modes.length - 1), m = c.modes[mi];
    return `${back('#/calc', T('p_calc'))}<h1>${h(L(c.t))}</h1><p class="muted">${h(L(c.d))}</p>
      ${c.modes.length > 1 ? `<div class="seg">${c.modes.map((x, i) => `<a class="chip ${i === mi ? 'sel' : ''}" href="#/calc/${id}?m=${i}">${h(L(x.t))}</a>`).join('')}</div>` : ''}
      <div class="formula">${h(m.f)}</div>
      <div class="card" id="calcForm">${m.in.map(([k, lab, unit, def, opts]) => unit === 'sel' ? `<label class="f">${h(L(lab))}</label><select data-k="${k}">${opts.map((o, i) => `<option value="${i}" ${i === def ? 'selected' : ''}>${h(L(o))}</option>`).join('')}</select>` : `<label class="f">${h(L(lab))}${unit ? ` (${h(unit)})` : ''}</label><input type="text" inputmode="decimal" data-k="${k}" value="${String(def).replace('.', ',')}">`).join('')}
        <div class="calc-out" id="calcOut"></div></div>
      ${m.ex ? `<div class="note"><b>${h(T('example'))}:</b> ${h(L(m.ex))}</div>` : ''}
      <p class="tiny muted">${LANG === 'ru' ? 'Десятичный разделитель: запятая или точка. g = 9,81 м/с².' : 'Ҷудокунандаи даҳӣ: вергул ё нуқта. g = 9,81 м/с².'}</p>`;
  }
  function calcRun(id, mi) {
    const c = CALC[id], m = c.modes[mi], v = {};
    $$('#calcForm [data-k]').forEach((el) => { v[el.dataset.k] = el.tagName === 'SELECT' ? +el.value : parseFloat(String(el.value).replace(',', '.').replace(/\s/g, '')); });
    let rows; try { rows = m.out(v); } catch (e) { rows = []; }
    $('#calcOut').innerHTML = rows.map(([n, val, u]) => `<div>${h(L(n))} = <b>${nf(val, 3)}</b> ${h(u)}</div>`).join('') || '—';
  }

  /* ---------- Схемаҳо ва қисмҳо ---------- */
  function pSchemes() {
    const symNames = { res: ['Резистор', 'Резистор'], led: ['LED', 'Светодиод'], diode: ['Диод', 'Диод'], lamp: ['Лампа', 'Лампа'], motor: ['Муҳаррик', 'Двигатель'], gen: ['Генератор', 'Генератор'], amm: ['Амперметр', 'Амперметр'], volt: ['Вольтметр', 'Вольтметр'], sw: ['Калид', 'Выключатель'], btn: ['Тугма', 'Кнопка'], coil: ['Ғалтак бо ӯзак', 'Катушка с сердечником'], cap: ['Конденсатор', 'Конденсатор'], fuse: ['Сақмоқ', 'Предохранитель'], buzz: ['Зангзанак', 'Зуммер'], pv: ['Панели офтобӣ', 'Солнечная панель'], bat: ['Батарея', 'Батарея'], ldr: ['Фоторезистор', 'Фоторезистор'], pump: ['Насос', 'Насос'] };
    return `<h1>${h(T('p_schemes'))}</h1><p class="muted small">${h(T('schematic_note'))}.</p>
      ${secTitle(LANG === 'ru' ? 'Условные обозначения' : 'Аломатҳои шартӣ')}
      <div class="grid g4">${Object.keys(symNames).map((k) => `<div class="card tight center"><svg viewBox="-40 -34 80 60" style="width:100%;max-width:120px;background:#071223;border-radius:8px" fill="none" stroke-width="2"><path d="M-40 0H40" stroke="#E7F2FF" stroke-width="2"/>${SVG.SYM[k]()}</svg><div class="small">${h(L(symNames[k]))}</div></div>`).join('')}</div>
      ${secTitle(LANG === 'ru' ? 'Чертежи и схемы проектов' : 'Нақшаҳо ва схемаҳои лоиҳаҳо')}
      <div class="grid g3">${PJ.map((p) => `<a class="pcard" href="#/project/${p.id}#wiring"><div class="thumb">${p.wiring && p.wiring.type !== 'block' ? (p.wiring.type === 'loop' ? SVG.loop(p.wiring.items) : SVG.wiring(p.wiring)) : fig(p.id)}<span class="id">${p.id}</span></div><div class="body"><b>${h(L(p.t))}</b></div></a>`).join('')}</div>`;
  }
  function pParts(q) {
    const term = (q.get('q') || '').toLowerCase();
    const keys = Object.keys(DB.parts).filter((k) => !term || (DB.parts[k].t.join(' ') + ' ' + DB.parts[k].s).toLowerCase().includes(term));
    return `<h1>${h(T('p_parts'))}</h1><p class="muted small">${Object.keys(DB.parts).length} ${LANG === 'ru' ? 'деталей и материалов; названия на двух языках.' : 'қисм ва мавод; номҳо бо ду забон.'} ${h(T('price_date'))}: ${DB.meta.priceDate}.</p>
      <form class="searchbox" id="partSearch">${I('search')}<input type="search" name="q" value="${h(term)}" placeholder="${h(T('search_ph'))}"></form>
      <div class="card" style="margin-top:10px">${keys.map((k) => { const pp = DB.parts[k]; return `<a class="part-row" href="#/part/${k}" style="color:inherit"><span class="part-ic">${SVG.partIcon(pp.ic)}</span><div><b>${h(pp.t[0])}</b><div class="ru">${h(pp.t[1])}</div><div class="spec">${h(pp.s)}</div></div><div class="pr">${money(pp.p[0], pp.p[1])}<br><span class="tiny muted">${(usage[k] || []).length} ${h(T('projects'))}</span></div></a>`; }).join('') || empty(T('nothing'), 'search')}</div>
      ${secTitle(T('where_buy'))}<div class="warn small">${h(T('unverified_src'))}</div>
      ${Object.values(DB.sources).map((s) => `<div class="card tight"><b>${h(L(s.t))}</b><div class="small muted">${h(L(s.note))}</div><div class="tiny muted">${LANG === 'ru' ? 'Статус: не подтверждён' : 'Статус: тасдиқ нашудааст'}</div></div>`).join('')}`;
  }
  function pPart(k) {
    const pp = DB.parts[k]; if (!pp) return pNotFound();
    return `${back('#/parts', T('p_parts'))}<div class="card row" style="margin-top:10px"><span class="part-ic" style="width:96px;height:96px">${SVG.partIcon(pp.ic)}</span><div style="flex:1"><h1 style="margin:0">${h(pp.t[0])}</h1><div class="muted">${h(pp.t[1])}</div><div class="small">${h(pp.s)}</div></div></div>
      <div class="card"><div class="row between"><span>${h(T('price_est'))}</span><b>${money(pp.p[0], pp.p[1])}</b></div><div class="tiny muted">${h(T('price_date'))}: ${DB.meta.priceDate} · ${h(T('verified_no'))}</div>${pp.alt ? `<div class="ok-box small" style="margin-top:8px">${h(T('alt_cheaper'))}: ${h(L(pp.alt))}</div>` : ''}<p class="tiny muted" style="margin:8px 0 0">${h(T('schematic_note'))}</p></div>
      ${secTitle(T('where_buy'))}${pp.src.map((x) => `<div class="card tight"><b>${h(L(DB.sources[x].t))}</b><div class="small muted">${h(L(DB.sources[x].note))}</div></div>`).join('')}
      ${secTitle(T('parts_used_in'))}<div class="grid g3">${(usage[k] || []).map((id) => pCard(PJM[id])).join('') || empty(T('no_items'))}</div>`;
  }

  /* ---------- Лоиҳаҳои ман, дастовардҳо ---------- */
  function pMy() {
    const s = S();
    const inprog = Object.entries(s.builds).filter(([, b]) => !b.done && (b.s || []).length).map(([id]) => PJM[id]).filter(Boolean);
    const built = Object.entries(s.builds).filter(([, b]) => b.done).map(([id]) => PJM[id]).filter(Boolean);
    const favs = s.favs.map((id) => PJM[id]).filter(Boolean);
    const grid = (arr) => (arr.length ? `<div class="grid g3">${arr.map(pCard).join('')}</div>` : empty(T('no_items')));
    return `<h1>${h(T('p_my'))}</h1>
      <div class="grid g2"><a class="tile" href="#/invent"><span class="ic">${I('bulb')}</span><b>${h(T('p_invent'))}</b><small>${s.inv.length}</small></a><a class="tile" href="#/notebook"><span class="ic">${I('note')}</span><b>${h(T('p_notebook'))}</b><small>${s.notes.length}</small></a></div>
      ${secTitle(T('in_progress'))}${grid(inprog)}${secTitle(T('favorites'))}${grid(favs)}${secTitle(T('built'))}${grid(built)}`;
  }
  function pAch() {
    const e = earned(), s = S();
    const per = DB.levels.map((lv) => { const ls = LES.filter((l) => l.lvl === lv.n); return [lv.n, ls.filter((l) => s.lessons[l.id]).length, ls.length]; });
    const days = []; const d = new Date(); for (let i = 13; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); const k = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); days.push([k.slice(8), s.act[k] || 0]); }
    const mx = Math.max(1, ...days.map((x) => x[1]));
    const chart = `<svg viewBox="0 0 340 150" role="img"><g font-family="sans-serif" font-size="10" fill="#9FB0C8">${per.map(([n, a, b], i) => `<text x="${10 + i * 66 + 22}" y="144" text-anchor="middle">${T('level')} ${n}</text><rect x="${10 + i * 66}" y="20" width="44" height="110" rx="6" fill="#16304F"/><rect x="${10 + i * 66}" y="${20 + 110 * (1 - a / b)}" width="44" height="${110 * a / b}" rx="6" fill="#1E90FF"/><text x="${10 + i * 66 + 22}" y="14" text-anchor="middle" fill="#E7F2FF">${a}/${b}</text>`).join('')}</g></svg>`;
    const act = `<svg viewBox="0 0 340 90" role="img"><g font-family="sans-serif" font-size="9" fill="#9FB0C8">${days.map(([dd, v], i) => `<rect x="${6 + i * 24}" y="${70 - 60 * v / mx}" width="16" height="${Math.max(2, 60 * v / mx)}" rx="3" fill="${v ? '#FF7A1A' : '#16304F'}"/><text x="${14 + i * 24}" y="84" text-anchor="middle">${dd}</text>`).join('')}</g></svg>`;
    return `<h1>${h(T('p_ach'))}</h1><div class="row small muted">${e.size}/${DB.badges.length} · ${I('star')} ${streak()} ${h(T('streak'))} · ${h(T('your_level'))}: ${userLevel()}</div>
      <div class="grid g4" style="margin-top:10px">${DB.badges.map((b) => `<div class="badge-card ${e.has(b.id) ? 'got' : ''}"><div class="medal">${I(b.ic)}</div><b>${h(L(b.t))}</b><small>${h(L(b.d))}</small></div>`).join('')}</div>
      ${secTitle(T('progress'))}<div class="card chart">${chart}</div>
      ${secTitle(LANG === 'ru' ? 'Активность за 14 дней' : 'Фаъолият дар 14 рӯз')}<div class="card chart">${act}</div>
      ${secTitle(T('certificate'))}<div class="chips">${[1, 2, 3, 4, 5].map((n) => s.exams[n] && s.exams[n].pass ? `<a class="chip green" href="#/cert/${n}">${I('medal')} ${T('level')} ${n}</a>` : `<span class="chip">${T('level')} ${n}: ${h(T('not_yet'))}</span>`).join('')}</div>`;
  }

  /* ---------- Ихтирои ман ---------- */
  const newInv = (from) => ({ id: 'INV-' + Date.now().toString(36).toUpperCase(), name: '', idea: '', desc: '', cat: from ? PJM[from].cat : 'phys', from: from || '', created: Store.today(), updated: Store.today(), parts: from ? PJM[from].parts.map(([k, q]) => ({ n: DB.parts[k].t[0], q: q || 1, p: Math.round((DB.parts[k].p[0] + DB.parts[k].p[1]) / 2) })) : [{ n: '', q: 1, p: 0 }], stages: [{ t: LANG === 'ru' ? 'Идея и эскиз' : 'Ғоя ва эскиз', d: false }, { t: LANG === 'ru' ? 'Покупка деталей' : 'Харидани қисмҳо', d: false }, { t: LANG === 'ru' ? 'Сборка прототипа' : 'Сохтани прототип', d: false }, { t: LANG === 'ru' ? 'Испытания' : 'Озмоиш', d: false }], tests: [] });
  function pInventList() {
    const s = S();
    return `<h1>${h(T('p_invent'))}</h1><p class="muted">${LANG === 'ru' ? 'Ваши собственные изобретения: идея, фото, эскиз, детали, стоимость, этапы и испытания. Всё хранится на устройстве.' : 'Ихтирооти худи шумо: ғоя, акс, нақша, қисмҳо, арзиш, марҳилаҳо ва озмоиш. Ҳама дар дастгоҳ нигоҳ дошта мешавад.'}</p>
      <a class="btn orange block" href="#/invent/new">${I('plus')} ${h(T('new'))}</a><div style="height:10px"></div>
      ${s.inv.length ? s.inv.map((v) => { const tot = v.parts.reduce((a, x) => a + (+x.q || 0) * (+x.p || 0), 0), st = v.stages.filter((x) => x.d).length; return `<a class="card row" href="#/invent/${v.id}" style="color:inherit">${I('bulb')}<div style="flex:1"><b>${h(v.name || (LANG === 'ru' ? 'Без названия' : 'Бе ном'))}</b><div class="small muted">${h(v.id)} · ${h(v.updated)} · ${nf(tot, 0)} с. · ${st}/${v.stages.length}</div></div>›</a>`; }).join('') : empty(T('no_items'), 'bulb')}`;
  }
  function pInvent(id, q) {
    const s = S(); let v;
    if (id === 'new') { v = newInv(q.get('from')); s.inv.unshift(v); Store.save(); history.replaceState(null, '', '#/invent/' + v.id); }
    else v = s.inv.find((x) => x.id === id);
    if (!v) return pNotFound();
    const tot = v.parts.reduce((a, x) => a + (+x.q || 0) * (+x.p || 0), 0);
    return `${back('#/invent', T('p_invent'))}<div class="row between" style="margin:8px 0"><span class="mono small muted">${h(v.id)}${v.from ? ' · ' + h(v.from) : ''}</span><div class="row"><a class="btn sm" href="#/invent/${v.id}/print">${I('print')} PDF</a><button class="btn sm danger" data-act="invDel" data-id="${v.id}">${I('trash')}</button></div></div>
      <div class="card" id="invForm" data-id="${v.id}">
        <label class="f">${h(T('title'))}</label><input type="text" data-f="name" value="${h(v.name)}" placeholder="${LANG === 'ru' ? 'Название изобретения' : 'Номи ихтироъ'}">
        <label class="f">${h(T('idea'))}</label><textarea data-f="idea" placeholder="${LANG === 'ru' ? 'Какую проблему решает?' : 'Кадом мушкилро ҳал мекунад?'}">${h(v.idea)}</textarea>
        <label class="f">${h(T('description'))}</label><textarea data-f="desc">${h(v.desc)}</textarea>
        <label class="f">${h(T('category'))}</label><select data-f="cat">${DB.categories.map((c) => `<option value="${c.id}" ${v.cat === c.id ? 'selected' : ''}>${h(L(c.t))}</option>`).join('')}</select>
      </div>
      ${secTitle(T('photos'))}<div class="photos" id="invPhotos"><button class="addph" data-act="invPhoto" data-id="${v.id}">${I('camera')}<br>${h(T('add'))}</button></div>
      ${secTitle(T('sketch'))}<div class="sketch-wrap"><canvas class="sketch" id="sketch" width="900" height="560"></canvas></div>
      <div class="row" style="margin-top:8px"><button class="btn sm ghost" data-act="skClear">${I('trash')} ${h(T('clear'))}</button><button class="btn sm ghost" data-act="skUpload">${I('upload')} ${h(T('upload_img'))}</button><span class="spacer"></span><button class="btn sm" data-act="skSave" data-id="${v.id}">${I('check')} ${h(T('save'))}</button></div>
      ${secTitle(T('parts_list') + ' · ' + T('cost'))}<div class="card"><div class="tblwrap"><table class="tbl" id="invParts"><thead><tr><th>${h(T('part_name'))}</th><th class="num">${h(T('qty'))}</th><th class="num">${h(T('price'))}</th><th></th></tr></thead><tbody>
        ${v.parts.map((x, i) => `<tr><td><input type="text" data-pi="${i}" data-pf="n" value="${h(x.n)}"></td><td class="num"><input type="number" min="0" data-pi="${i}" data-pf="q" value="${h(x.q)}" style="width:64px"></td><td class="num"><input type="number" min="0" step="0.5" data-pi="${i}" data-pf="p" value="${h(x.p)}"></td><td><button class="iconbtn" style="color:var(--red)" data-act="invPartDel" data-i="${i}">${I('x')}</button></td></tr>`).join('')}
      </tbody><tfoot><tr><td>${h(T('total'))}</td><td></td><td class="num" id="invTotal">${nf(tot, 0)} с.</td><td></td></tr></tfoot></table></div><button class="btn sm ghost" data-act="invPartAdd">${I('plus')} ${h(T('add'))}</button></div>
      ${secTitle(T('stages'))}<div class="card">${v.stages.map((x, i) => `<div class="stage-row"><input type="checkbox" data-si="${i}" ${x.d ? 'checked' : ''}><input type="text" data-st="${i}" value="${h(x.t)}"><button class="iconbtn" style="color:var(--red)" data-act="invStageDel" data-i="${i}">${I('x')}</button></div>`).join('')}<button class="btn sm ghost" data-act="invStageAdd" style="margin-top:8px">${I('plus')} ${h(T('add'))}</button></div>
      ${secTitle(T('tests'))}<div class="card">${v.tests.map((x, i) => `<div class="card tight"><div class="row between"><span class="mono small">${h(x.date)}</span><span class="chip ${x.ok ? 'green' : 'red'}">${h(x.ok ? T('test_ok') : T('test_bad'))}</span></div><div class="small">${h(x.t)}</div></div>`).join('') || `<p class="muted small">${h(T('no_items'))}</p>`}
        <label class="f">${LANG === 'ru' ? 'Новое испытание' : 'Озмоиши нав'}</label><textarea id="testText" placeholder="${LANG === 'ru' ? 'Что проверяли, измерения, вывод' : 'Чиро санҷидед, ченакҳо, хулоса'}"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="invTest" data-ok="1">${I('check')} ${h(T('test_ok'))}</button><button class="btn sm danger" data-act="invTest" data-ok="0">${I('x')} ${h(T('test_bad'))}</button></div></div>
      <p class="tiny muted center">${h(T('saved'))}: ${LANG === 'ru' ? 'изменения сохраняются автоматически' : 'тағйирот худкор сабт мешаванд'}</p>`;
  }
  let sketchState = null;
  async function afterInvent(id) {
    const v = S().inv.find((x) => x.id === id) || S().inv[0]; if (!v) return;
    const box = $('#invPhotos');
    const keys = await Store.media.keys('inv:' + v.id + ':');
    for (const k of keys.sort()) { const src = await Store.media.get(k); if (!src) continue; const d = document.createElement('div'); d.className = 'ph'; d.innerHTML = `<img src="${src}" alt=""><button data-act="invPhotoDel" data-k="${h(k)}" aria-label="x">×</button>`; box.insertBefore(d, box.firstChild); }
    const cv = $('#sketch'); if (!cv) return; const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = '#E3ECF7'; ctx.lineWidth = 1; for (let x = 0; x < cv.width; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, cv.height); ctx.stroke(); } for (let y = 0; y < cv.height; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cv.width, y); ctx.stroke(); }
    const saved = await Store.media.get('invsk:' + v.id);
    if (saved) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, cv.width, cv.height); img.src = saved; }
    let drawing = false;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = (e) => { drawing = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.strokeStyle = '#0A1628'; ctx.lineWidth = 3; ctx.lineCap = 'round'; };
    cv.onpointermove = (e) => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); };
    cv.onpointerup = () => { drawing = false; };
    sketchState = { v, cv, ctx };
  }
  function invSave() {
    const f = $('#invForm'); if (!f) return; const v = S().inv.find((x) => x.id === f.dataset.id); if (!v) return;
    $$('[data-f]', f).forEach((el) => { v[el.dataset.f] = el.value; });
    $$('#invParts [data-pi]').forEach((el) => { const x = v.parts[+el.dataset.pi]; if (x) x[el.dataset.pf] = el.dataset.pf === 'n' ? el.value : +el.value || 0; });
    $$('[data-st]').forEach((el) => { const x = v.stages[+el.dataset.st]; if (x) x.t = el.value; });
    $$('[data-si]').forEach((el) => { const x = v.stages[+el.dataset.si]; if (x) x.d = el.checked; });
    v.updated = Store.today(); Store.save();
    const tot = v.parts.reduce((a, x) => a + (+x.q || 0) * (+x.p || 0), 0); const t = $('#invTotal'); if (t) t.textContent = nf(tot, 0) + ' с.';
    return v;
  }
  function pInventPrint(id) {
    const v = S().inv.find((x) => x.id === id); if (!v) return pNotFound();
    const tot = v.parts.reduce((a, x) => a + (+x.q || 0) * (+x.p || 0), 0);
    return `<div class="no-print row between">${back('#/invent/' + id)}<button class="btn" data-act="print" data-t="${h(v.name || v.id)}">${I('print')} ${h(T('print_pdf'))}</button></div>
      <div class="card" style="background:#fff;color:#0A1628">
        <div class="row" style="border-bottom:3px solid #FF7A1A;padding-bottom:8px"><img src="icons/icon-192.png" alt="" style="width:56px;height:56px;border-radius:12px"><div style="flex:1"><b>TAJIK INVENTOR ACADEMY</b><div class="small">${h(T('p_invent'))} · ${h(v.id)}</div></div><div class="small">${h(v.updated)}</div></div>
        <h1 style="color:#0A1628;margin-top:12px">${h(v.name || '—')}</h1><div class="small">${h(L(CAT[v.cat].t))}${S().name ? ' · ' + h(S().name) : ''}</div>
        <h3>${h(T('idea'))}</h3><p>${h(v.idea || '—')}</p><h3>${h(T('description'))}</h3><p style="white-space:pre-wrap">${h(v.desc || '—')}</p>
        <h3>${h(T('photos'))} / ${h(T('sketch'))}</h3><div class="photos" id="prPhotos"></div>
        <h3>${h(T('parts_list'))}</h3><table class="tbl" style="color:#0A1628"><thead><tr><th>${h(T('part_name'))}</th><th class="num">${h(T('qty'))}</th><th class="num">${h(T('price'))}</th><th class="num">${h(T('total'))}</th></tr></thead><tbody>${v.parts.map((x) => `<tr><td>${h(x.n)}</td><td class="num">${h(x.q)}</td><td class="num">${nf(+x.p, 2)}</td><td class="num">${nf((+x.q || 0) * (+x.p || 0), 2)}</td></tr>`).join('')}</tbody><tfoot><tr><td>${h(T('total'))}</td><td></td><td></td><td class="num">${nf(tot, 2)} ${h(T('somoni'))}</td></tr></tfoot></table>
        <h3>${h(T('stages'))}</h3><ul>${v.stages.map((x) => `<li>${x.d ? '☑' : '☐'} ${h(x.t)}</li>`).join('')}</ul>
        <h3>${h(T('tests'))}</h3>${v.tests.length ? `<ul>${v.tests.map((x) => `<li>${h(x.date)} — ${h(x.ok ? T('test_ok') : T('test_bad'))}: ${h(x.t)}</li>`).join('')}</ul>` : '<p>—</p>'}
        <p class="tiny" style="margin-top:16px;border-top:1px solid #ccc;padding-top:6px">${h(T('slogan'))} · ${h(T('author'))}</p></div>`;
  }
  async function afterInventPrint(id) {
    const box = $('#prPhotos'); if (!box) return;
    const keys = (await Store.media.keys('inv:' + id + ':')).sort(); const sk = await Store.media.get('invsk:' + id);
    const srcs = []; for (const k of keys) { const s = await Store.media.get(k); if (s) srcs.push(s); } if (sk) srcs.push(sk);
    box.innerHTML = srcs.map((s) => `<div class="ph"><img src="${s}" alt=""></div>`).join('') || '<p>—</p>';
  }

  /* ---------- Луғат, код, дафтар ---------- */
  function pDict(q) {
    const term = (q.get('q') || '').toLowerCase();
    const list = DB.dict.filter((d) => !term || d.join(' ').toLowerCase().includes(term)).sort((a, b) => a[0].localeCompare(b[0], 'tg'));
    return `<h1>${h(T('p_dict'))}</h1><p class="muted small">${DB.dict.length} ${LANG === 'ru' ? 'терминов: таджикский — русский' : 'истилоҳ: тоҷикӣ — русӣ'}</p>
      <form class="searchbox" id="dictSearch">${I('search')}<input type="search" name="q" value="${h(term)}" placeholder="${h(T('search_ph'))}"></form>
      <div class="card" style="margin-top:10px">${list.map(([a, b, c]) => `<div class="term"><b>${h(a)}</b> — <span class="ru">${h(b)}</span><p>${h(c)}</p></div>`).join('') || empty(T('nothing'), 'search')}</div>`;
  }
  function pCodeList() {
    return `<h1>${h(T('p_code'))}</h1><p class="muted">${LANG === 'ru' ? 'Пошагово: Arduino C/C++, MicroPython, ESP32 и Raspberry Pi Pico. Каждая строка с комментарием.' : 'Қадам ба қадам: Arduino C/C++, MicroPython, ESP32 ва Raspberry Pi Pico. Ҳар сатр бо шарҳ.'}</p>
      <div class="card"><ul class="clean">${DB.code.map((c) => `<li><a class="row" href="#/code/${c.id}" style="color:inherit">${S().codeSeen[c.id] ? `<span style="color:var(--green)">${I('check')}</span>` : I('code')}<span style="flex:1"><b>${c.id}.</b> ${h(L(c.t))}<br><span class="tiny muted">${h(c.plat)} · ${c.lang === 'py' ? 'MicroPython' : 'C/C++'}</span></span>›</a></li>`).join('')}</ul></div>
      ${secTitle(T('related_projects'))}<div class="grid g3">${PJ.filter((p) => p.code).map(pCard).join('')}</div>`;
  }
  function pCode(id) {
    const c = CODE[id]; if (!c) return pNotFound(); S().codeSeen[id] = Store.today(); Store.save();
    const i = DB.code.indexOf(c), nx = DB.code[i + 1];
    return `${back('#/code', T('p_code'))}<h1>${c.id}. ${h(L(c.t))}</h1><div class="chips"><span class="chip blue">${h(c.plat)}</span><span class="chip">${c.lang === 'py' ? 'MicroPython' : 'Arduino C/C++'}</span></div>${langNote()}
      <p style="margin-top:10px">${h(c.d)}</p><div class="note"><b>${LANG === 'ru' ? 'Подключение' : 'Пайвастшавӣ'}:</b> ${h(c.wiring)}</div>
      <div class="codehead"><span class="spacer"></span><button class="btn sm ghost" data-act="copyCode">${I('list')} ${h(T('copy'))}</button><button class="btn sm ghost" data-act="dlCourse" data-id="${c.id}">${I('download')}</button></div>
      <pre class="code" id="codeBox">${hl(c.src, c.lang)}</pre><div class="ok-box"><b>${h(T('practical'))}:</b> ${h(c.task)}</div>
      ${nx ? `<div class="row" style="justify-content:flex-end;margin-top:10px"><a class="btn sm" href="#/code/${nx.id}">${nx.id} ›</a></div>` : ''}`;
  }
  function pNotebook() {
    const s = S();
    return `<h1>${h(T('p_notebook'))}</h1><p class="muted small">${LANG === 'ru' ? 'Личные заметки: идеи, измерения, вопросы.' : 'Қайдҳои шахсӣ: ғояҳо, ченакҳо, саволҳо.'}</p>
      <div class="card"><input type="text" id="noteT" placeholder="${h(T('title'))}"><div style="height:8px"></div><textarea id="noteX" placeholder="${h(T('text'))}"></textarea><button class="btn" data-act="noteAdd" style="margin-top:8px">${I('plus')} ${h(T('note_new'))}</button></div>
      ${s.notes.map((n, i) => `<div class="card"><div class="row between"><b>${h(n.t || '—')}</b><span class="tiny muted">${h(n.d)}</span></div><p style="white-space:pre-wrap;margin:6px 0">${h(n.x)}</p><button class="btn sm danger" data-act="noteDel" data-i="${i}">${I('trash')}</button></div>`).join('') || empty(T('no_items'), 'note')}`;
  }

  /* ---------- Танзимот, дар бораи, ҷустуҷӯ ---------- */
  function pSettings() {
    const s = S();
    return `<h1>${h(T('p_settings'))}</h1>
      <div class="card"><label class="f">${h(T('language'))}</label><div class="seg"><button class="chip ${LANG === 'tg' ? 'sel' : ''}" data-act="setLang" data-v="tg">Тоҷикӣ</button><button class="chip ${LANG === 'ru' ? 'sel' : ''}" data-act="setLang" data-v="ru">Русский</button></div>
        <label class="f">${h(T('theme'))}</label><div class="seg"><button class="chip ${s.theme === 'dark' ? 'sel' : ''}" data-act="setTheme" data-v="dark">${h(T('dark'))}</button><button class="chip ${s.theme === 'light' ? 'sel' : ''}" data-act="setTheme" data-v="light">${h(T('light'))}</button></div>
        <label class="f">${h(T('font_size'))}: <span id="fsv">${s.fs}</span> px</label><input type="range" min="14" max="20" step="1" value="${s.fs}" data-act="fs" style="width:100%;accent-color:var(--orange)">
        <label class="f">${h(T('name_ph'))}</label><input type="text" id="userName" value="${h(s.name)}"></div>
      <div class="card"><h3>${h(T('offline'))}</h3><p class="small" id="offInfo">…</p><button class="btn sm orange hidden" id="installBtn2">${I('download')} ${h(T('install'))}</button> <a class="btn sm ghost" href="download.html">${I('download')} ${LANG === 'ru' ? 'Страница установки' : 'Саҳифаи насб'}</a></div>
      <div class="card"><h3>${h(T('backup'))}</h3><p class="small muted">${LANG === 'ru' ? 'Прогресс, заметки, изобретения и фото в один файл JSON.' : 'Пешрафт, қайдҳо, ихтироот ва аксҳо дар як файли JSON.'}</p><div class="row"><button class="btn sm" data-act="export">${I('download')} ${h(T('export_data'))}</button><button class="btn sm ghost" data-act="import">${I('upload')} ${h(T('import_data'))}</button></div></div>
      <div class="card"><button class="btn danger" data-act="reset">${I('trash')} ${h(T('reset'))}</button></div>
      ${pAboutBody()}`;
  }
  function pAboutBody() {
    return `<div class="card center"><img src="icons/logo-640.jpg" alt="" style="width:120px;border-radius:24px"><h2 style="margin-top:10px">TAJIK INVENTOR ACADEMY</h2><div class="muted">${h(T('academy_short'))}</div><p style="color:var(--orange-2);font-weight:800;margin-top:8px">${h(T('slogan'))}</p><p><b>${h(T('author'))}</b></p><p class="small muted">${h(T('version'))} ${DB.meta.version} · ${DB.meta.dataDate}</p></div>
      <div class="card small"><h3>${LANG === 'ru' ? 'Честность данных' : 'Ростқавлии маълумот'}</h3><ul class="dots">
        <li>${LANG === 'ru' ? `Проектов с полными инструкциями: ${PJ.length}; в плане: ${PLAN_TOTAL}. Остальные помечены «В разработке».` : `Лоиҳаҳо бо дастури пурра: ${PJ.length}; дар нақша: ${PLAN_TOTAL}. Боқимонда «Таҳияшаванда» қайд шудаанд.`}</li>
        <li>${LANG === 'ru' ? 'Все проекты имеют статус «Расчёты проверены»: прототипы ещё не собраны и не испытаны.' : 'Ҳамаи лоиҳаҳо статуси «Ҳисобҳо санҷида шудаанд» доранд: намунаҳо ҳанӯз сохта ва озмоиш нашудаанд.'}</li>
        <li>${LANG === 'ru' ? 'Изображения — схемы, а не фотографии. Свои фото можно добавить к каждому шагу.' : 'Тасвирҳо — схема ҳастанд, на акс. Акси худро ба ҳар қадам илова кардан мумкин аст.'}</li>
        <li>${LANG === 'ru' ? 'Цены ориентировочные (12.2026); магазины и адреса не подтверждены.' : 'Нархҳо тахминӣ (12.2026); мағозаҳо ва суроғаҳо тасдиқ нашудаанд.'}</li>
        <li>${LANG === 'ru' ? 'Ракетные проекты — только водяные учебные модели без топлива.' : 'Лоиҳаҳои мушакӣ — танҳо моделҳои таълимии обӣ бе сӯзишворӣ.'}</li></ul></div>
      <div class="card small"><h3>${LANG === 'ru' ? 'Технологии' : 'Технологияҳо'}</h3><p>${LANG === 'ru' ? 'Одна кодовая база (HTML/CSS/JavaScript, PWA): веб и Windows через браузер, Android (WebView, APK) и iOS (WKWebView). Данные — структурированные файлы с ID проектов; прогресс — localStorage, фото — IndexedDB; Service Worker для работы без интернета.' : 'Як асоси код (HTML/CSS/JavaScript, PWA): веб ва Windows тавассути браузер, Android (WebView, APK) ва iOS (WKWebView). Маълумот — файлҳои сохторёфта бо ID-и лоиҳаҳо; пешрафт — localStorage, аксҳо — IndexedDB; Service Worker барои кор бе интернет.'}</p></div>`;
  }
  async function afterSettings() {
    const info = $('#offInfo'); const idb = await Store.media.idbOk();
    let sw = false, n = 0; if (!NATIVE && 'serviceWorker' in navigator) { try { const r = await navigator.serviceWorker.getRegistration(); sw = !!(r && r.active); const ks = await caches.keys(); for (const k of ks) n += (await (await caches.open(k)).keys()).length; } catch (e) { /* — */ } }
    if (info) info.innerHTML = `${NATIVE ? (LANG === 'ru' ? 'Приложение: все файлы внутри (без интернета).' : 'Барнома: ҳамаи файлҳо дар дохил (бе интернет).') : `Service Worker: <b>${sw ? T('yes') : T('no')}</b> · ${LANG === 'ru' ? 'файлов в кэше' : 'файлҳо дар кэш'}: <b>${n}</b>`}<br>IndexedDB (${h(T('photos')).toLowerCase()}): <b>${idb ? T('yes') : T('no')}</b> · localStorage: <b>${Store.lsOk() ? T('yes') : T('no')}</b> · ${navigator.onLine ? T('online') : T('offline')}`;
    const ib = $('#installBtn2'); if (ib && window.__bip) { ib.classList.remove('hidden'); ib.onclick = () => { window.__bip.prompt(); window.__bip = null; ib.classList.add('hidden'); }; }
  }
  function pSearch(q) {
    const term = (q.get('q') || '').trim().toLowerCase();
    if (!term) return `<h1>${h(T('search'))}</h1><form class="searchbox" id="gSearch">${I('search')}<input type="search" name="q" autofocus placeholder="${h(T('search_ph'))}"></form>`;
    const has = (s) => s.toLowerCase().includes(term);
    const pj = PJ.filter((p) => has([p.id, ...p.t, ...p.goal, p.principle, ...p.parts.map(([k]) => DB.parts[k].t.join(' '))].join(' ')));
    const ls = LES.filter((l) => has([...l.t, ...l.b.map((b) => (Array.isArray(b[1]) ? b[1].join(' ') : String(b[1] || '')))].join(' ')));
    const dc = DB.dict.filter((d) => has(d.join(' ')));
    const pt = Object.keys(DB.parts).filter((k) => has(DB.parts[k].t.join(' ') + ' ' + DB.parts[k].s));
    const cc = DB.calcs.filter((c) => has([...c.t, ...c.d].join(' ')));
    const cd = DB.code.filter((c) => has([...c.t, c.d, c.src].join(' ')));
    const total = pj.length + ls.length + dc.length + pt.length + cc.length + cd.length;
    return `<h1>${h(T('search'))}</h1><form class="searchbox" id="gSearch">${I('search')}<input type="search" name="q" value="${h(term)}" placeholder="${h(T('search_ph'))}"></form>
      <p class="small muted">${total} ${h(T('found'))}</p>
      ${pj.length ? secTitle(T('projects_cap')) + `<div class="grid g3">${pj.map(pCard).join('')}</div>` : ''}
      ${ls.length ? secTitle(T('p_academy')) + `<div class="card"><ul class="clean">${ls.map((l) => `<li><a href="#/lesson/${l.id}">${l.id} · ${h(L(l.t))}</a></li>`).join('')}</ul></div>` : ''}
      ${cc.length ? secTitle(T('calculators')) + `<div class="chips">${cc.map((c) => `<a class="chip blue" href="#/calc/${c.id}">${h(L(c.t))}</a>`).join('')}</div>` : ''}
      ${cd.length ? secTitle(T('p_code')) + `<div class="chips">${cd.map((c) => `<a class="chip" href="#/code/${c.id}">${c.id} · ${h(L(c.t))}</a>`).join('')}</div>` : ''}
      ${pt.length ? secTitle(T('p_parts')) + `<div class="card"><ul class="clean">${pt.map((k) => `<li><a href="#/part/${k}">${h(DB.parts[k].t[0])}</a> <span class="muted small">— ${h(DB.parts[k].t[1])}</span></li>`).join('')}</ul></div>` : ''}
      ${dc.length ? secTitle(T('p_dict')) + `<div class="card">${dc.map(([a, b, c]) => `<div class="term"><b>${h(a)}</b> — <span class="ru">${h(b)}</span><p>${h(c)}</p></div>`).join('')}</div>` : ''}
      ${total ? '' : empty(T('nothing'), 'search')}`;
  }
  const pNotFound = () => `<div class="empty">${I('alert')}<h2>404</h2><p>${LANG === 'ru' ? 'Страница не найдена' : 'Саҳифа ёфт нашуд'}</p><a class="btn" href="#/home">${h(T('p_home'))}</a></div>`;

  /* ---------- Роутер ---------- */
  function route() {
    cleanups.forEach((f) => { try { f(); } catch (e) { /* — */ } }); cleanups = [];
    const raw = location.hash.replace(/^#\/?/, '').split('#')[0];
    const [path, qs] = raw.split('?'); const q = new URLSearchParams(qs || '');
    const seg = path.split('/').filter(Boolean); const r = seg[0] || 'home';
    let html, after = null, title = '';
    switch (r) {
      case 'home': html = pHome(); after = afterHome; title = T('p_home'); break;
      case 'academy': html = pAcademy(); title = T('p_academy'); break;
      case 'level': html = pLevel(seg[1]); title = T('level') + ' ' + seg[1]; break;
      case 'lesson': html = pLesson(seg[1]); title = LESM[seg[1]] ? L(LESM[seg[1]].t) : ''; break;
      case 'library': html = pLibrary(q); title = T('p_library'); break;
      case 'categories': html = pCategories(); title = T('p_categories'); break;
      case 'cat': html = pCat(seg[1]); title = CAT[seg[1]] ? L(CAT[seg[1]].t) : ''; break;
      case 'project': html = pProject(seg[1]); after = () => afterProject(seg[1]); title = PJM[seg[1]] ? L(PJM[seg[1]].t) : ''; break;
      case 'lab': html = pLab(seg[1]); title = T('p_lab'); if (seg[1]) after = () => { const s = LAB.sims.find((x) => x.id === seg[1]); const box = $('#simBox'); if (s && box) { cleanups.push(s.run(box)); S().simN++; Store.touch(); } }; break;
      case 'sec': html = pSection(seg[1]); title = DB.sections[seg[1]] ? L(DB.sections[seg[1]].t) : ''; break;
      case 'calc': if (seg[1]) { html = pCalc(seg[1], q); title = CALC[seg[1]] ? L(CALC[seg[1]].t) : ''; after = () => { if (!CALC[seg[1]]) return; const mi = Math.min(+(q.get('m') || 0), CALC[seg[1]].modes.length - 1); calcRun(seg[1], mi); let counted = false; $('#calcForm').addEventListener('input', () => { calcRun(seg[1], mi); if (!counted) { counted = true; S().calcN++; planToday().calc = true; Store.touch(); } }); }; } else { html = pCalcList(); title = T('p_calc'); } break;
      case 'schemes': html = pSchemes(); title = T('p_schemes'); break;
      case 'parts': html = pParts(q); title = T('p_parts'); break;
      case 'part': html = pPart(seg[1]); title = DB.parts[seg[1]] ? L(DB.parts[seg[1]].t) : ''; break;
      case 'my': html = pMy(); title = T('p_my'); break;
      case 'ach': html = pAch(); title = T('p_ach'); break;
      case 'exam': html = seg[1] ? pExam(seg[1]) : pExamList(); title = T('p_exam'); break;
      case 'review': html = pExam(0, true); title = T('quiz'); break;
      case 'cert': html = pCert(seg[1]); title = T('certificate'); break;
      case 'dict': html = pDict(q); title = T('p_dict'); break;
      case 'settings': html = pSettings(); after = afterSettings; title = T('p_settings'); break;
      case 'about': html = `<h1>${h(T('p_about'))}</h1>` + pAboutBody(); title = T('p_about'); break;
      case 'invent': if (seg[1] && seg[2] === 'print') { html = pInventPrint(seg[1]); after = () => afterInventPrint(seg[1]); } else if (seg[1]) { html = pInvent(seg[1], q); after = () => afterInvent(location.hash.split('/')[2]); } else html = pInventList(); title = T('p_invent'); break;
      case 'code': html = seg[1] ? pCode(seg[1]) : pCodeList(); title = T('p_code'); break;
      case 'notebook': html = pNotebook(); title = T('p_notebook'); break;
      case 'search': html = pSearch(q); title = T('search'); break;
      default: html = pNotFound();
    }
    view.innerHTML = html;
    document.title = (title ? title + ' · ' : '') + 'TAJIK INVENTOR ACADEMY';
    setActive(seg.slice(0, 2).join('/') || 'home'); drawer.close();
    if (!location.hash.split('#')[2]) window.scrollTo(0, 0);
    if (after) Promise.resolve(after()).catch((e) => console.error(e));
  }

  /* ---------- Рӯйдодҳо ---------- */
  const ACT = {
    answer: (el) => onAnswer(el),
    reload: () => route(),
    lessonDone: (el) => { S().lessons[el.dataset.id] = Store.today(); Store.touch(); toast(T('lesson_done')); route(); },
    fav: (el) => { const s = S(), id = el.dataset.id, i = s.favs.indexOf(id); if (i >= 0) s.favs.splice(i, 1); else s.favs.push(id); Store.save(); route(); },
    print: (el) => doPrint(el.dataset.t),
    certPrint: () => { S().name = $('#certName').value.trim(); Store.save(); $('#certWho').textContent = S().name || '—'; doPrint('Certificate'); },
    toc: (el) => { const t = $('#s-' + el.dataset.k); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    step: (el) => { const s = S(), id = el.dataset.id, i = +el.dataset.i; const b = s.builds[id] = s.builds[id] || { s: [], t0: Store.today() }; b.s = b.s || []; const k = b.s.indexOf(i); if (k >= 0) b.s.splice(k, 1); else { b.s.push(i); planToday().project = true; } if (b.s.length === PJM[id].steps.length) { b.done = Store.today(); toast('🎉 ' + T('built')); } else delete b.done; Store.touch(); const y = window.scrollY; route(); window.scrollTo(0, y); },
    markBuilt: (el) => { const s = S(), id = el.dataset.id, b = s.builds[id] = s.builds[id] || { s: [] }; b.s = PJM[id].steps.map((_, i) => i); b.done = Store.today(); Store.touch(); toast('🎉 ' + T('built')); route(); },
    stepPhoto: async (el) => { const src = await pickImage(); if (!src) return; await Store.media.put(`step:${el.dataset.id}:${el.dataset.i}`, src); toast(T('photo_added')); const y = window.scrollY; route(); window.scrollTo(0, y); },
    heroPhoto: async (el) => { const src = await pickImage(); if (!src) return; await Store.media.put('hero:' + el.dataset.id, src); toast(T('photo_added')); route(); },
    copyCode: () => { const c = $('#codeBox'); if (c) copyText(c.textContent); },
    dlCode: (el) => { const p = PJM[el.dataset.id]; saveFile(p.code.file, p.code.src); },
    dlCourse: (el) => { const c = CODE[el.dataset.id]; saveFile(`${c.id}_${c.lang === 'py' ? 'main.py' : 'sketch.ino'}`, c.src); },
    invPhoto: async (el) => { const src = await pickImage(); if (!src) return; await Store.media.put(`inv:${el.dataset.id}:${Date.now()}`, src); S().inv.find((x) => x.id === el.dataset.id).updated = Store.today(); Store.save(); toast(T('photo_added')); route(); },
    invPhotoDel: async (el) => { if (!confirm(T('confirm_del'))) return; await Store.media.del(el.dataset.k); route(); },
    skClear: () => { if (sketchState) { const { ctx, cv } = sketchState; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); } },
    skUpload: async () => { const src = await pickImage(); if (!src || !sketchState) return; const img = new Image(); img.onload = () => { const { ctx, cv } = sketchState; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); const k = Math.min(cv.width / img.width, cv.height / img.height); ctx.drawImage(img, (cv.width - img.width * k) / 2, (cv.height - img.height * k) / 2, img.width * k, img.height * k); }; img.src = src; },
    skSave: async (el) => { if (!sketchState) return; await Store.media.put('invsk:' + el.dataset.id, sketchState.cv.toDataURL('image/jpeg', 0.85)); toast(T('saved')); },
    invDel: async (el) => { if (!confirm(T('confirm_del'))) return; const s = S(); s.inv = s.inv.filter((x) => x.id !== el.dataset.id); Store.save(); for (const k of await Store.media.keys('inv:' + el.dataset.id + ':')) await Store.media.del(k); await Store.media.del('invsk:' + el.dataset.id); go('#/invent'); },
    invPartAdd: () => { const v = invSave(); v.parts.push({ n: '', q: 1, p: 0 }); Store.save(); route(); },
    invPartDel: (el) => { const v = invSave(); v.parts.splice(+el.dataset.i, 1); Store.save(); route(); },
    invStageAdd: () => { const v = invSave(); v.stages.push({ t: '', d: false }); Store.save(); route(); },
    invStageDel: (el) => { const v = invSave(); v.stages.splice(+el.dataset.i, 1); Store.save(); route(); },
    invTest: (el) => { const v = invSave(); const t = $('#testText').value.trim(); if (!t) return; v.tests.push({ date: Store.today(), t, ok: el.dataset.ok === '1' }); Store.save(); route(); },
    noteAdd: () => { const t = $('#noteT').value.trim(), x = $('#noteX').value.trim(); if (!t && !x) return; S().notes.unshift({ t, x, d: Store.today() }); Store.touch(); route(); },
    noteDel: (el) => { if (!confirm(T('confirm_del'))) return; S().notes.splice(+el.dataset.i, 1); Store.save(); route(); },
    setLang: (el) => setLang(el.dataset.v),
    setTheme: (el) => { S().theme = el.dataset.v; Store.save(); applyPrefs(); route(); },
    export: async () => { const media = {}; for (const k of await Store.media.keys('')) media[k] = await Store.media.get(k); const s = Object.assign({}, S()); saveFile(`TIA_backup_${Store.today()}.json`, JSON.stringify({ app: 'TIA', v: 1, state: s, media })); },
    import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json'; i.onchange = async () => { const f = i.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (d.app !== 'TIA') throw new Error('format'); Store.replace(d.state || {}); for (const [k, v] of Object.entries(d.media || {})) await Store.media.put(k, v); applyPrefs(); toast(T('saved')); route(); } catch (e) { toast('JSON ✗'); } }; i.click(); },
    reset: async () => { if (!confirm(T('reset_q'))) return; await Store.reset(); applyPrefs(); go('#/home'); route(); },
  };
  view.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || !view.contains(el)) return;
    const a = el.dataset.act; if (!ACT[a] || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
    e.preventDefault(); ACT[a](el);
  });
  view.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.act === 'myPrice') { const s = S(), b = s.builds[el.dataset.id] = s.builds[el.dataset.id] || { s: [] }; b.pr = b.pr || {}; if (el.value === '') delete b.pr[el.dataset.k]; else b.pr[el.dataset.k] = +el.value; Store.save(); const p = PJM[el.dataset.id]; const tot = p.parts.reduce((a, [k, q]) => a + (b.pr[k] != null ? b.pr[k] : (DB.parts[k].p[0] + DB.parts[k].p[1]) / 2) * (q || 1), 0); const t = $('#myTotal'); if (t) t.textContent = nf(tot, 0) + ' с.'; }
    else if (el.dataset.act === 'myResult') { S().myResults[el.dataset.id] = el.value; Store.save(); }
    else if (el.dataset.act === 'fs') { S().fs = +el.value; $('#fsv').textContent = el.value; applyPrefs(); Store.save(); }
    else if (el.id === 'userName') { S().name = el.value.trim(); Store.save(); }
    else if (el.closest('#invForm') || el.closest('#invParts') || el.dataset.st != null || el.dataset.si != null) invSave();
  });
  view.addEventListener('change', (e) => { if (e.target.dataset.si != null || e.target.closest('#invForm')) invSave(); });
  view.addEventListener('submit', (e) => {
    const f = e.target; e.preventDefault(); const v = new FormData(f).get('q') || '';
    if (f.id === 'libSearch') { const q = new URLSearchParams(location.hash.split('?')[1] || ''); q.set('q', v); go('#/library?' + q.toString()); }
    else if (f.id === 'partSearch') go('#/parts?q=' + encodeURIComponent(v));
    else if (f.id === 'dictSearch') go('#/dict?q=' + encodeURIComponent(v));
    else go('#/search?q=' + encodeURIComponent(v));
  });

  function applyPrefs() { const s = S(); document.documentElement.dataset.theme = s.theme; document.documentElement.style.setProperty('--fs', s.fs + 'px'); }
  function setLang(l) { window.LANG = l === 'ru' ? 'ru' : 'tg'; S().lang = window.LANG; Store.save(); renderChrome(); route(); }

  /* ---------- Оғоз ---------- */
  window.LANG = S().lang || 'tg';
  applyPrefs(); renderChrome();
  $('#menuBtn').onclick = drawer.open; $('#scrim').onclick = drawer.close;
  $('#langBtn').onclick = () => setLang(LANG === 'ru' ? 'tg' : 'ru');
  $('#searchBtn').onclick = () => go('#/search');
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__bip = e; const b = $('#installBtn'); if (b) { b.classList.remove('hidden'); b.onclick = () => { e.prompt(); window.__bip = null; b.classList.add('hidden'); }; } });
  if (!NATIVE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { /* бе SW ҳам кор мекунад */ });
  if (!location.hash) history.replaceState(null, '', '#/home');
  route();
  window.TIA = { route, PJ, LES };
})();
