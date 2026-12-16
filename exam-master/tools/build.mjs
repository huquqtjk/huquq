// EXAM MASTER – сохтани web/data/*.js аз data/*.json ва навсозии рақами кэши офлайн.
// Истифода: node exam-master/tools/build.mjs
// Гурӯҳи нави тестҳо: файли data/<ном>.json-ро илова кунед, дар web/index.html ва web/sw.js файли data/<ном>.js-ро нависед.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const R = new URL('..', import.meta.url).pathname;
for (const f of readdirSync(R + 'data').filter(f => f.endsWith('.json'))) {
  const p = JSON.parse(readFileSync(R + 'data/' + f, 'utf8'));
  writeFileSync(R + 'web/data/' + f.replace('.json', '.js'), `// Базаи саволҳо: ${p.subject.name} – ${p.questions.length} савол (аз data/${f} сохта шудааст)\n(window.EM_PACKS=window.EM_PACKS||[]).push(${JSON.stringify(p)});\n`);
}
const sw = readFileSync(R + 'web/sw.js', 'utf8'), files = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter((f, i, a) => f && a.indexOf(f) === i), h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(R + 'web/' + f));
const v = h.digest('hex').slice(0, 10);
writeFileSync(R + 'web/sw.js', sw.replace(/const CACHE = '[^']+'/, `const CACHE = 'exam-master-${v}'`));
console.log('build ok: кэш', v, '·', files.length, 'файл');
