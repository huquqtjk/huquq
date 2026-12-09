// Санҷиши автоматии маълумот: сохтори 30-бандаи лоиҳаҳо, қисмҳо, дарсҳо, ҳисобкунакҳо, имло.
// Иҷро: node tools/validate.mjs
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'js');
const ctx = { window: {}, console }; ctx.window = ctx; vm.createContext(ctx);
const files = [...fs.readFileSync(path.join(dir, '..', 'index.html'), 'utf8').matchAll(/src="js\/([^"]+)"/g)].map((m) => m[1]).filter((f) => fs.existsSync(path.join(dir, f)) && !['app.js', 'store.js'].includes(f));
for (const f of files)
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { DB, SVG, FIGS, I18N } = ctx; let err = 0, warn = 0;
const E = (m) => { err++; console.log('✗', m); }; const W = (m) => { warn++; console.log('!', m); };
// 1. Лоиҳаҳо
const ids = new Set(), cats = new Set(DB.categories.map((c) => c.id));
const need = ['id', 'cat', 'lvl', 'diff', 'st', 'time', 't', 'goal', 'principle', 'laws', 'formulas', 'calc', 'scheme', 'parts', 'tools', 'safety', 'steps', 'run', 'test', 'expected', 'faults', 'improve'];
const actions = new Set(Object.keys(SVG.actionPic ? (() => { const m = {}; ['measure','cut','drill','solder','glue','screw','wire','power','code','assemble','test','check','paint','water','mount','bend','wind','sand','fill','balance','observe','connect','launch','sun','plan','clean','wifi'].forEach((k) => (m[k] = 1)); return m; })() : {}));
for (const p of DB.projects) {
  for (const k of need) if (p[k] == null) E(`${p.id}: майдони «${k}» нест`);
  if (ids.has(p.id)) E(`ID такрор: ${p.id}`); ids.add(p.id);
  if (!/^TIA-[A-Z]+-\d{3}$/.test(p.id)) E(`ID нодуруст: ${p.id}`);
  if (!cats.has(p.cat)) E(`${p.id}: категорияи номаълум ${p.cat}`);
  if (!(p.lvl >= 1 && p.lvl <= 5)) E(`${p.id}: сатҳ`);
  if (!(p.st >= 1 && p.st <= 5)) E(`${p.id}: статус`);
  if (p.st > 2) E(`${p.id}: статуси ${p.st} — бе озмоиши воқеӣ иҷозат нест`);
  { const s = ctx.fig(p.id); if (!s.startsWith('<svg') || s.length < 300) E(`${p.id}: расми нодуруст`); }
  for (const [k, q] of p.parts) { if (!DB.parts[k]) E(`${p.id}: қисми номаълум ${k}`); if (q != null && !(q > 0)) E(`${p.id}: шумораи ${k}`); }
  for (const t of p.tools) if (!DB.tools[t]) E(`${p.id}: асбоби номаълум ${t}`);
  if (p.steps.length < 6) E(`${p.id}: камтар аз 6 қадам`);
  if (p.auto) { for (const x of p.calc.l) if (/NaN|Infinity|undefined/.test(x)) E(`${p.id}: ҳисоби нодуруст: ${x}`); if (/NaN|undefined/.test(p.calc.r)) E(`${p.id}: хулосаи ҳисоб`); }
  for (const [a, t, d] of p.steps) { if (!actions.has(a)) E(`${p.id}: амали номаълум ${a}`); if (!t || !d) E(`${p.id}: қадами холӣ`); }
  if (p.safety.length < 1) E(`${p.id}: қоидаҳои бехатарӣ нест`);
  if (p.faults.length < 1) E(`${p.id}: нуқсонҳо нест`);
  if (!p.calc.l.length || !p.calc.r) E(`${p.id}: ҳисоб нест`);
  if (p.wiring && p.wiring.type === 'wire') { const mods = Object.fromEntries(p.wiring.mods.map((m) => [Array.isArray(m.n) ? m.n[0] : m.n, m.p])); for (const [mp, m, pin] of p.wiring.c) { if (!mods[m]) E(`${p.id}: модули номаълум дар схема ${m}`); else if (!mods[m].includes(pin)) E(`${p.id}: пини номаълум ${m}.${pin}`); } }
  if (p.wiring) { const t = p.wiring.type; const s = t === 'loop' ? SVG.loop(p.wiring.items) : t === 'block' ? SVG.block(p.wiring.nodes) : SVG.wiring(p.wiring); if (!s.includes('</svg>')) E(`${p.id}: схема кашида нашуд`); }
  if (p.code && !['cpp', 'py', 'gcode'].includes(p.code.lang)) E(`${p.id}: забони код`);
}
for (const c of DB.categories) { const n = DB.projects.filter((p) => p.cat === c.id).length; if (!n) W(`категорияи ${c.id} лоиҳа надорад`); }
const plan = DB.categories.reduce((a, c) => a + c.plan, 0); if (plan !== 610) E(`нақша ${plan} ≠ 610`);
for (const [k, p] of Object.entries(DB.parts)) { if (!(p.p[0] <= p.p[1])) E(`нархи ${k}`); for (const s of p.src) if (!DB.sources[s]) E(`манбаи номаълум ${s} (${k})`); }
// 2. Дарсҳо
const perL = [0, 0, 0, 0, 0, 0]; const lids = new Set();
for (const l of DB.lessons) { perL[l.lvl]++; if (lids.has(l.id)) E(`дарс такрор ${l.id}`); lids.add(l.id); if (l.q.length !== 3) E(`${l.id}: 3 савол лозим`); for (const q of l.q) { if (q[1].length !== 4) E(`${l.id}: 4 вариант`); if (!(q[2] >= 0 && q[2] < 4)) E(`${l.id}: ҷавоб`); } for (const b of l.b) if (b[0] === 'proj' && !ids.has(b[1])) E(`${l.id}: лоиҳаи номаълум ${b[1]}`); }
if (DB.lessons.length !== 30) E(`дарсҳо ${DB.lessons.length} ≠ 30`);
if (perL.slice(1).join() !== '7,5,6,6,6') E(`тақсими дарсҳо ${perL.slice(1)}`);
for (const [id, s] of Object.entries(DB.sections)) { for (const l of s.lessons) if (!lids.has(l)) E(`бахши ${id}: дарси ${l}`); for (const c of s.calcs) if (!DB.calcs.find((x) => x.id === c)) E(`бахши ${id}: ҳисоб ${c}`); }
// 3. Ҳисобкунакҳо: 16 ҳатмӣ ва ҳар реҷа рақами дуруст медиҳад
const req = DB.calcs.filter((c) => c.req).length; if (req !== 16) E(`ҳисобкунакҳои ҳатмӣ ${req} ≠ 16`);
for (const c of DB.calcs) for (const m of c.modes) { const v = {}; for (const [k, , u, d] of m.in) v[k] = u === 'sel' ? d : d; const out = m.out(v); if (!out.length) E(`${c.id}: натиҷа нест`); for (const [, val] of out) if (!isFinite(val)) E(`${c.id} «${typeof m.t === 'string' ? m.t : m.t[0]}»: ${val}`); }
// 4. Имло: ҳарфҳои ц, щ, ы, ь дар матни тоҷикӣ набояд бошанд (имлои 2010)
const tg = [];
for (const p of DB.projects) tg.push([p.id, p.t[0], p.goal[0], p.principle, ...p.laws, ...p.formulas.map((f) => f[1]), p.calc.t, ...p.calc.l, p.calc.r, ...p.safety, ...p.steps.flatMap((s) => [s[1], s[2]]), p.run, ...p.test, p.expected, ...p.faults.flat(), ...p.improve, p.local || '', p.wiringNote || '', ...(p.code ? p.code.src.split('\n').map((l) => (l.match(/(\/\/|#|;)\s(.*)$/) || [])[2] || '') : [])]);
for (const l of DB.lessons) tg.push([l.id, l.t[0], ...l.b.flatMap((b) => (Array.isArray(b[1]) ? b[1] : [b[1], b[2] || ''])), ...l.q.flatMap((q) => [q[0], ...q[1], q[3]])]);
for (const d of DB.dict) tg.push(['dict', d[0], d[2]]);
for (const [k, p] of Object.entries(DB.parts)) tg.push([k, p.t[0], p.s, p.alt ? p.alt[0] : '']);
for (const c of DB.code) tg.push([c.id, c.t[0], c.d, c.wiring, c.task, ...c.src.split('\n').map((l) => (l.match(/(\/\/|#)\s(.*)$/) || [])[2] || '')]);
tg.push(['i18n', ...Object.values(I18N.tg).flat()]);
for (const c of DB.calcs) tg.push([c.id, c.t[0], c.d[0], ...c.modes.flatMap((m) => [...m.in.map((i) => (Array.isArray(i[1]) ? i[1][0] : i[1])), m.ex ? m.ex[0] : ''])]);
const allow = /\b(Arduino|ESP|Pico|MicroPython|WebServer|Wi-Fi|BME|DHT|OLED|SSD|GRBL|G-code|USB|PWM|I²C|TIA|Serial|Monitor|Plotter|IDE|Upload|Inkscape|Universal|Gcode|Sender|LiFePO|PETG|PLA|FreeCAD|Tinkercad|Onshape|STEP|STL|DXF|SCADA|Modbus|Profinet|EtherNet|ESP32-CAM|Google|Patents|Espacenet|WIPO|Patentscope|Home|Assistant|Thonny|Fall|Rise|Steady|ADC|LED|LDR)\b/g;
const bad = /[цщыьЦЩЫЬ]/;
for (const [src, ...arr] of tg) for (const s of arr) { if (typeof s !== 'string') continue; const clean = s.replace(allow, ''); if (bad.test(clean)) W(`имло (${src}): «${clean.match(/\S*[цщыьЦЩЫЬ]\S*/)[0]}» — ${clean.slice(0, 70)}`); }
console.log(`\nЛоиҳаҳо: ${DB.projects.length}; дарсҳо: ${DB.lessons.length}; қисмҳо: ${Object.keys(DB.parts).length}; ҳисобкунакҳо: ${DB.calcs.length}; луғат: ${DB.dict.length}; код: ${DB.code.length}`);
console.log(`Хатоҳо: ${err}; огоҳиҳо: ${warn}`);
const per = {}; for (const p of DB.projects) per[p.cat] = (per[p.cat] || 0) + 1; console.log('Аз рӯи самт:', JSON.stringify(per));
process.exit(err ? 1 : 0);
