// EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон – санҷиши база ва файлҳо (дар GitHub Actions пеш аз сохтани APK иҷро мешавад)
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const R = new URL('..', import.meta.url).pathname, err = [], ok = (c, m) => { if (!c) err.push(m); };
for (const f of readdirSync(R + 'data').filter(f => f.endsWith('.json'))) {
  const p = JSON.parse(readFileSync(R + 'data/' + f, 'utf8')), topics = new Set(p.topics.map(t => t.id)), n = new Set();
  for (const q of p.questions) {
    ok(!n.has(q.n), `${f}: рақами ${q.n} такрор шудааст`); n.add(q.n);
    ok(q.q && q.o.length >= 2 && q.o.every(Boolean), `${f} №${q.n}: савол ё вариант холӣ аст`);
    ok(q.flag === 'nokey' ? q.a === null : Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length, `${f} №${q.n}: ҷавоби дуруст нест`);
    ok(topics.has(q.t), `${f} №${q.n}: мавзӯъ нест`);
    ok(!/[ыьщц]/i.test(q.q + q.o.join(' ')), `${f} №${q.n}: ҳарфи берун аз алифбои тоҷикӣ`);
    ok(!/[ \t][,;:.?!]|[ \t]{2}|,(?=[а-яёғӣқӯҳҷ])/i.test(q.q + '|' + q.o.join('|')), `${f} №${q.n}: фосила ё аломати нодуруст`);
  }
  const k = R + 'data/' + f.replace('.json', '.key.txt');
  if (existsSync(k)) {
    const key = [...readFileSync(k, 'utf8').matchAll(/(\d+)-(\d)\(([A-H])\)/g)];
    ok(key.length + p.questions.filter(q => q.flag === 'nokey').length === p.questions.length, `${f}: калид ${key.length}, савол ${p.questions.length}`);
    for (const [, no, d, l] of key) { const q = p.questions.find(x => x.n === +no); ok('ABCDEFGH'[d - 1] === l && q && q.a === +d - 1, `${f} №${no}: ҷавоб бо калид мувофиқ нест`); }
  }
  const js = readFileSync(R + 'web/data/' + f.replace('.json', '.js'), 'utf8'), w = {}; new Function('window', js)(w);
  ok(JSON.stringify(w.EM_PACKS[0]) === JSON.stringify(p), `${f}: web/data навсозӣ нашудааст – node exam-master-mhhi/tools/build.mjs`);
  console.log(`${f}: ${p.questions.length} савол, ${p.topics.length} мавзӯъ, барои санҷиш ${p.questions.filter(q => q.flag).length}`);
}
for (const f of [...readdirSync(R + 'web/js').map(f => 'web/js/' + f), 'web/sw.js']) execFileSync(process.execPath, ['--check', R + f]);
const sw = readFileSync(R + 'web/sw.js', 'utf8'), html = readFileSync(R + 'web/index.html', 'utf8');
for (const [, f] of sw.matchAll(/'\.\/([^']+)'/g)) ok(existsSync(R + 'web/' + f), `sw.js: файли ${f} нест`);
for (const [, f] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) ok(existsSync(R + 'web/' + f) && sw.includes(`'./${f}'`), `index.html: ${f} дар кэши офлайн нест`);
ok(html.includes('EXAM MASTER') && readFileSync(R + 'web/js/ui.js', 'utf8').includes('DEVELOPED BY LAKIMOV'), 'ном ё имзо нест');
ok(readFileSync(R + 'web/js/store.js', 'utf8').includes("indexedDB.open('exam-master-mhhi'") && /'em-mhhi-[0-9a-f]{10}'/.test(sw), 'номи база ё кэш бо барномаи дигар як аст');
ok(![html, sw, ...['ui', 'store', 'app'].map(f => readFileSync(R + `web/js/${f}.js`, 'utf8'))].some(x => /афкор|afkor|мурофиаи маданӣ|murofia/i.test(x)), 'номи фани дигар мондааст');
if (err.length) { console.error(err.join('\n')); process.exit(1); }
console.log('Ҳамаи санҷишҳо гузаштанд');
