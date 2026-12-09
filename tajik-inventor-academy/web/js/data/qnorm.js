/* Шакли фишурдаи лоиҳаҳо (Q) → сохтори пурраи 30-банда.
   Ҳисобҳо (k) дар вақти бор шудан бо формула ҳисоб мешаванд — рақамҳо ҳамеша ба формула мувофиқанд.
   Қоидаҳои бехатарӣ ва нуқсонҳои умумӣ бо '@калид' аз қолабҳо гирифта мешаванд. */
'use strict';
window.DB = window.DB || {};
DB.projects = DB.projects || [];
(function () {
  const SAFE = {
    lv: ['Танҳо манбаъҳои то 12 В (батарея, адаптери пӯшида). Ҳеҷ гоҳ ба шабакаи 220 В пайваст накунед.', 'Пеш аз тағйир додани схема барқро ҷудо кунед; қутбнокии батарея, LED ва конденсаторҳоро ду бор санҷед.'],
    solder: ['Кафшерак то 350 °C гарм мешавад: онро дар пояаш гузоред, дар ҷойи вентилятсияшаванда кор кунед ва пас аз кор дастро шӯед.'],
    tools: ['Ҳангоми буридан ва пармакунӣ айнаки муҳофизатӣ пӯшед; асбоби тезро аз худ дур ҳаракат диҳед.'],
    li: ['Аккумуляторҳои литийиро танҳо бо модули ҳимоя ва пуркунаки махсус истифода баред; сӯрох, фишурда ва кӯтоҳ пайваст накунед; пуркуниро беназорат нагузоред.'],
    water: ['Электроникаро аз об дур ва дар қуттии пӯшида нигоҳ доред; дар об танҳо шиддати то 12 В.'],
    mains: ['Ҳар кор бо шабакаи 220 В — танҳо электрики касбӣ бо таҷҳизоти сертификатдор.'],
    sun: ['Ба офтоб бевосита нигоҳ накунед; дар гармӣ кулоҳ пӯшед ва об нӯшед.'],
    kid: ['Таҷрибаро бо назорати калонсол гузаронед.'],
    move: ['Ангуштҳо, мӯй ва либосро аз қисмҳои гардон, чархдандонҳо ва тасмаҳо дур нигоҳ доред.'],
    servo: ['Серво ва муҳаррикҳоро аз манбаи алоҳидаи 5–6 В ғизо диҳед, на аз пини 5V-и плата; GND-ҳо умумӣ бошанд.'],
    heat: ['Қисмҳои гарм метавонанд сӯзонанд — бо дастпӯшак кор кунед, дар наздикии ашёи сӯзанда нагузоред.'],
    fire: ['Танҳо дар берун ё ҷойи вентилятсияшаванда, дур аз ашёи сӯзанда; оби хомӯшкунӣ дар наздикӣ бошад; бо калонсол.'],
    glue: ['Ширеши гарм то 150–200 °C гарм аст — ба пӯст нарасонед.'],
    wifi: ['Пароли пешфарзи Wi-Fi-ро иваз кунед; ба дастгоҳ маълумоти шахсиро нагузоред.'],
    food: ['Маводеро, ки ба хӯрок ё об мерасад, танҳо аз пластики хӯрокӣ ё пӯлоди зангногир интихоб кунед.'],
  };
  const FAULT = {
    ard: [['Барнома ба плата бор намешавад', 'Платаи дуруст ва портро интихоб кунед; барои Nano-и нусха «ATmega328P (Old Bootloader)»; драйвери CH340-ро насб кунед; кабели USB-и маълумотӣ гиред.'], ['Плата худ аз худ аз нав сар мешавад', 'Ғизо нокифоя: муҳаррик ва серворо аз манбаи алоҳида ғизо диҳед, GND умумӣ, конденсатори 470–1000 мкФ.']],
    esp: [['ESP32 бор намешавад', 'Ҳангоми «Connecting…» тугмаи BOOT-ро пахш карда нигоҳ доред; драйвери CP210x/CH340; кабели маълумотӣ.'], ['Ба Wi-Fi пайваст намешавад', 'ESP32 танҳо 2,4 ГГс-ро мешиносад; ном ва паролро санҷед; ба роутер наздиктар кунед.']],
    i2c: [['Сенсор ё дисплей ёфт намешавад', 'Барномаи I²C scanner-ро иҷро кунед; SDA/SCL-ро санҷед; суроғаи дурустро (0x27, 0x3F, 0x3C, 0x76…) дар код нависед.']],
    led: [['LED даргирад намешавад', 'Қутбнокиро (пойи дарозтар — «+») ва резисторро санҷед; LED-ро бо батареяи 3 В ва 220 Ом алоҳида санҷед.']],
    mech: [['Қисмҳо сахт ҳаракат мекунанд ё мелағжанд', 'Сӯрохҳоро каме калонтар кунед, шайба гузоред, қисмҳоро рост кунед ва равған молед.']],
    pow: [['Ҳеҷ чиз кор намекунад', 'Шиддати манбаъро бо мултиметр санҷед; калид, сақмоқ ва ҳамаи пайвастҳоро тафтиш кунед.']],
    motor: [['Муҳаррик намегардад ё баръакс мегардад', 'Шиддат ва ҷараёни манбаъро санҷед; барои самти баръакс ду сими муҳаррикро ҷой иваз кунед.']],
    servo: [['Серво меларзад ё «ғур-ғур» мекунад', 'Ғизои алоҳидаи 5–6 В бо ҷараёни кофӣ; ҳудуди кунҷро дар код танг кунед.']],
    sens: [['Ченакҳо «меларзанд»', 'Миёнаи 10 ченакро гиред; симҳоро кӯтоҳ кунед; сенсорро аз манбаъҳои гармӣ ва садо дур кунед.']],
    leak: [['Об ё ҳаво мечакад', 'Пайвастҳоро бо хомут ё силикони обногузар зич кунед; найчаи андозаи мувофиқ гиред.']],
  };
  const sc = {
    PI: Math.PI, g: 9.81, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, asin: Math.asin, acos: Math.acos,
    sind: (x) => Math.sin(x * Math.PI / 180), cosd: (x) => Math.cos(x * Math.PI / 180), tand: (x) => Math.tan(x * Math.PI / 180),
    atand: (x) => Math.atan(x) * 180 / Math.PI, asind: (x) => Math.asin(x) * 180 / Math.PI, ln: Math.log, log10: Math.log10, exp: Math.exp,
    abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  };
  const GREEK = { eta: 'η', rho: 'ρ', mu: 'μ', omega: 'ω', lam: 'λ', theta: 'θ', alpha: 'α', phi: 'φ', tau: 'τ', beta: 'β', sigma: 'σ', dT: 'ΔT', dp: 'Δp', dt: 'Δt', dV: 'ΔV', dh: 'Δh', dL: 'ΔL', dx: 'Δx', dm: 'Δm', dE: 'ΔE', Gam: 'Γ' };
  const nm = (s) => s.replace(/\b([A-Za-z]+)(\w*)\b/g, (m, a, b) => (GREEK[a + b] ? GREEK[a + b] : GREEK[a] && /^[_\d]/.test(b) ? GREEK[a] + b : m));
  const ops = (e) => e.replace(/([\w).])\s*([+\-])\s*(?=[\w(.])/g, (m, a, op, off, str) => (/\d[eE]$/.test(str.slice(Math.max(0, off - 1), off + 1)) ? m : `${a} ${op === '-' ? '−' : '+'} `));
  const show = (e) => nm(ops(e).replace(/\*\*/g, '^').replace(/\*/g, '·').replace(/\bPI\b/g, 'π').replace(/\bsqrt\(/g, '√(').replace(/\b(sin|cos|tan|atan|asin)d\(/g, '$1(').replace(/\//g, ' / ').replace(/\s+/g, ' ').trim());
  const fmt = (x, d) => {
    if (typeof x !== 'number' || !isFinite(x)) return String(x);
    const a = Math.abs(x);
    if (a !== 0 && (a >= 1e7 || a < 1e-4)) return x.toExponential((d || 3) - 1).replace('.', ',').replace('e', '·10^').replace('^+', '^');
    return x.toLocaleString('ru-RU', { maximumSignificantDigits: d || 3, useGrouping: a >= 1e4 });
  };
  function evalCalc(k) {
    const v = Object.assign({}, sc); const lines = [];
    const given = Object.entries(k.v).map(([n, [val, u]]) => { v[n] = val; return `${nm(n)} = ${fmt(val, 6)}${u ? ' ' + u : ''}`; });
    lines.push('Додашуда: ' + given.join('; '));
    for (const [n, expr, u, d] of k.s) {
      const f = new Function(...Object.keys(v), 'return (' + expr + ');');
      const val = f(...Object.values(v)); v[n] = val;
      lines.push(`${nm(n)} = ${show(expr)} = ${fmt(val, d)}${u ? ' ' + u : ''}`);
    }
    const r = k.r.replace(/\{(\w+)(?::(\d))?\}/g, (m, n, d) => fmt(v[n], d ? +d : 3));
    return { t: k.t, l: lines, r, vals: Object.fromEntries(k.s.map(([n]) => [n, v[n]])) };
  }
  const expand = (arr, T) => (arr || []).flatMap((x) => (typeof x === 'string' && x[0] === '@' ? (T[x.slice(1)] || []) : [x]));
  function time(code) {
    const m = /^(\d+)(?:-(\d+))?([mhd])$/.exec(code); if (!m) return [code, code];
    const a = m[1], b = m[2], last = +(b || a), r = b ? `${a}–${b}` : a;
    const ru = (n, f1, f2, f5) => (n % 10 === 1 && n % 100 !== 11 ? f1 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? f2 : f5);
    if (m[3] === 'm') return [`${r} дақиқа`, `${r} ${ru(last, 'минута', 'минуты', 'минут')}`];
    if (m[3] === 'h') return [`${r} соат`, `${r} ${ru(last, 'час', 'часа', 'часов')}`];
    return [`${r} рӯз`, `${r} ${ru(last, 'день', 'дня', 'дней')}`];
  }
  window.Q = (o) => {
    const code = o.cd ? { file: o.cd.f, lang: /\.py$/.test(o.cd.f) ? 'py' : /\.gcode$/.test(o.cd.f) ? 'gcode' : 'cpp', src: o.cd.s } : null;
    DB.projects.push({
      id: o.id, cat: o.c, lvl: o.l, diff: o.d, st: 2, time: Array.isArray(o.tm) ? o.tm : time(o.tm),
      t: o.t, goal: o.g, principle: o.pr, laws: o.lw, formulas: o.f, calc: o.k && o.k.v ? evalCalc(o.k) : o.k,
      scheme: { type: 'auto' }, wiring: o.w || null, wiringNote: o.wn, parts: o.p, tools: o.tl, safety: expand(o.sf, SAFE),
      steps: o.s, code, run: o.rn, test: o.ts, expected: o.ex, faults: expand(o.fl, FAULT), improve: o.im, local: o.lc, auto: true,
    });
  };
  window.QN = { evalCalc, fmt, time, SAFE, FAULT };
})();
