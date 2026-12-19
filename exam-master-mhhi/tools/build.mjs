// EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон – сохтани web/ аз асоси умумии ../exam-master/web ва базаи data/*.json.
// Истифода: node exam-master-mhhi/tools/build.mjs   (баъд tools/validate.mjs)
// Барномаҳо мустақиланд: номи база, кэш ва пакети Android гуногунанд, пас дар як телефон ба ҳам халал намерасонанд.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
const R = new URL('..', import.meta.url).pathname, C = R + '../exam-master/web/', W = R + 'web/';
const T = 'Механизмҳои ҳимояи ҳуқуқи инсон', TR = 'Механизмы защиты прав человека', SHORT = 'EM МҲҲИ', DATA = readdirSync(R + 'data').filter(f => f.endsWith('.json')), N = DATA.reduce((s, f) => s + JSON.parse(readFileSync(R + 'data/' + f, 'utf8')).questions.length, 0);
for (const d of ['js', 'data', 'vendor', 'icons', 'qr']) mkdirSync(W + d, { recursive: true });
cpSync(C + 'vendor', W + 'vendor', { recursive: true });
/** Ҳар иваз бояд дар файли асос ёфт шавад: агар асос тағйир ёбад, сохтан бо хато қатъ мегардад */
function make(f, subs = []) { let s = readFileSync(C + f, 'utf8'); for (const [a, b] of subs) { if (!s.includes(a)) throw new Error(`${f}: «${a}» ёфт нашуд`); s = s.split(a).join(b); } writeFileSync(W + f, s); }
const js = DATA.map(f => './data/' + f.replace('.json', '.js'));
make('app.css', [['.run{max-width:820px', '.qt{white-space:pre-line}.qt.long{font-size:16.5px;font-weight:600;line-height:1.5}.run{max-width:820px']]); make('js/util.js'); make('js/import.js'); make('js/charts.js');
make('js/run.js', [['/^(ҳамаи ҷавобҳо|ҷавоби дуруст)/i', '/^(ҳамаи ҷавобҳо|ҳамаи мақомоти дар боло|ҷавобҳо|ҷавоби дуруст)/i'],
  // вариантҳое, ки матнашон айнан якхела аст (саволҳои 54 ва 276), баробар дуруст ҳисоб мешаванд
  ["const isTest = r =>", "const same = (q, k) => k === q.a || (k !== null && k !== undefined && q.o[k] === q.o[q.a]);\nconst isTest = r =>"],
  ["c = k === q.a ? 'ok'", "c = same(q, k) ? 'ok'"], ["shown && k === q.a ?", "shown && same(q, k) ?"], ['r.ans[i] === q.a', 'same(q, r.ans[i])'], ['r.ans[i] === S.q.get(id).a', 'same(S.q.get(id), r.ans[i])'],
  ['const ok = k === q.a;', 'const ok = same(q, k);'], ['({ q: id, a: r.ans[i], c: S.q.get(id).a', '({ q: id, a: same(S.q.get(id), r.ans[i]) ? S.q.get(id).a : r.ans[i], c: S.q.get(id).a'],
  ['<h1 class="qt"', '<h1 class="qt${q.q.length > 260 ? \' long\' : \'\'}"']]);
make('js/store.js', [["indexedDB.open('exam-master', 1)", "indexedDB.open('exam-master-mhhi', 1)"], ["{ app: 'EXAM MASTER', kind: 'backup'", `{ app: 'EXAM MASTER: ${T}', kind: 'backup'`], ["b.app !== 'EXAM MASTER'", `b.app !== 'EXAM MASTER: ${T}'`], ['Ин файл нусхаи эҳтиётии EXAM MASTER нест', `Ин файл нусхаи эҳтиётии «EXAM MASTER: ${T}» нест`], ['Это не резервная копия EXAM MASTER', `Это не резервная копия «EXAM MASTER: ${TR}»`]]);
make('js/admin.js', [['EXAM_MASTER_', 'EXAM_MASTER_MHHI_']]);
make('js/app.js', [['EXAM_MASTER_', 'EXAM_MASTER_MHHI_'], ["+ 'EXAM MASTER';", `+ 'EXAM MASTER: ${T}';`]]);
make('js/ui.js', [['EXAM MASTER – Таърихи афкори сиёсӣ-ҳуқуқӣ', `EXAM MASTER – ${T}`], ["<p class=\"lead\">${_('Мураббии шахсии омодагӣ ба имтиҳон', 'Личный тренер по подготовке к экзамену')}</p>", `<p class="lead"><b>\${_('${T}', '${TR}')}</b><br>\${_('Мураббии шахсии омодагӣ ба имтиҳон', 'Личный тренер по подготовке к экзамену')}</p>`],
  ["<p>${_('Салом', 'Здравствуйте')}, ${esc(S.user.name)}</p>", `<p><b>\${_('${T}', '${TR}')}</b><br>\${_('Салом', 'Здравствуйте')}, \${esc(S.user.name)}</p>`], ['<h2>EXAM MASTER</h2>', `<h2>EXAM MASTER</h2><p><b>\${_('${T}', '${TR}')}</b></p>`]]);
make('index.html', [['<title>EXAM MASTER</title>', `<title>EXAM MASTER: ${T}</title>`], ['Таърихи афкори сиёсӣ-ҳуқуқӣ, 320 савол', `${T}, ${N} савол`], ['content="EXAM MASTER"', `content="${SHORT}"`], ['<script src="data/afkor-2026.js"></script>', js.map(f => `<script src="${f.slice(2)}"></script>`).join('\n')]]);
make('manifest.webmanifest', [['/huquq/exam-master/', '/huquq/exam-master-mhhi/'], ['"name": "EXAM MASTER"', `"name": "EXAM MASTER: ${T}"`], ['"short_name": "EXAM MASTER"', `"short_name": "${SHORT}"`], ['Таърихи афкори сиёсӣ-ҳуқуқӣ', T]]);
for (const f of DATA) { const p = JSON.parse(readFileSync(R + 'data/' + f, 'utf8')); writeFileSync(W + 'data/' + f.replace('.json', '.js'), `// Базаи саволҳо: ${p.subject.name} – ${p.questions.length} савол (аз data/${f} сохта шудааст)\n(window.EM_PACKS=window.EM_PACKS||[]).push(${JSON.stringify(p)});\n`); }
make('sw.js', [['// EXAM MASTER –', `// EXAM MASTER: ${T} –`], ["'./data/afkor-2026.js'", js.map(f => `'${f}'`).join(', ')], ["x.startsWith('exam-master-')", "x.startsWith('em-mhhi-')"]]);
const sw = readFileSync(W + 'sw.js', 'utf8'), files = [...new Set([...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]))], h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(W + f));
const v = h.digest('hex').slice(0, 10); writeFileSync(W + 'sw.js', sw.replace(/const CACHE = '[^']+'/, `const CACHE = 'em-mhhi-${v}'`));
console.log('build ok:', N, 'савол · кэш', v, '·', files.length, 'файл');
