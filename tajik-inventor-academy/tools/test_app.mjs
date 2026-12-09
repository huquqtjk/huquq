// Санҷиши автоматии барнома дар браузер (Playwright):
// ҳамаи саҳифаҳо, тугмаҳо, нигоҳдории маълумот, ҷустуҷӯ ва кор бе интернет (offline).
// Иҷро: node tools/test_app.mjs [папкаи скриншотҳо]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const shots = process.argv[2] || '/tmp/tia-shots'; fs.mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.pdf': 'application/pdf' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => srv.listen(8765, r));
const BASE = 'http://localhost:8765/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('✗', m); } else console.log('✔', m); };

await page.goto(BASE + 'index.html#/home'); await page.waitForSelector('.hero');
const data = await page.evaluate(() => ({ pj: DB.projects.map((p) => p.id), ls: DB.lessons.map((l) => l.id), calcs: DB.calcs.map((c) => [c.id, c.modes.length]), sims: LAB.sims.map((s) => s.id), cats: DB.categories.map((c) => c.id), code: DB.code.map((c) => c.id) }));
const routes = ['home', 'academy', ...[1, 2, 3, 4, 5].map((n) => 'level/' + n), ...data.ls.map((l) => 'lesson/' + l), 'library', 'library?cat=robo&lvl=3&s=price', 'categories', ...data.cats.map((c) => 'cat/' + c),
  ...data.pj.map((p) => 'project/' + p), 'lab', ...data.sims.map((s) => 'lab/' + s), ...['robo', 'elec', 'auto', 'aero', 'energy'].map((s) => 'sec/' + s), 'calc', ...data.calcs.flatMap(([c, n]) => Array.from({ length: n }, (_, i) => `calc/${c}?m=${i}`)),
  'schemes', 'parts', 'part/arduino-uno', 'part/syringe-10', 'my', 'ach', 'exam', 'exam/1', 'review', 'cert/1', 'dict', 'dict?q=мотор', 'settings', 'about', 'invent', 'code', ...data.code.map((c) => 'code/' + c), 'notebook', 'search?q=Arduino', 'search?q=офтоб'];
let bad = 0;
for (const r of routes) {
  const before = errors.length;
  await page.evaluate((h) => { location.hash = '#/' + h; }, r);
  await page.waitForTimeout(r.startsWith('lab/') ? 400 : 60);
  const txt = await page.evaluate(() => document.querySelector('#view').innerText.trim());
  const nf = /404/.test(txt.slice(0, 40));
  if (!txt || nf || errors.length > before) { bad++; console.log('✗ route', r, nf ? '404' : '', errors.slice(before)); }
}
ok(bad === 0, `${routes.length} саҳифа бе хато кушода шуданд`);

// Ҳисобкунак: қиймат иваз шавад — натиҷа иваз шавад
await page.evaluate(() => { location.hash = '#/calc/current'; }); await page.waitForTimeout(80);
await page.fill('#calcForm input[data-k="U"]', '12'); await page.fill('#calcForm input[data-k="R"]', '24');
ok((await page.innerText('#calcOut')).includes('0,5'), 'Ҳисобкунак: I = 12/24 = 0,5 А');

// Дарс: ба саволҳо ҷавоб ва «Хондам»
await page.evaluate(() => { location.hash = '#/lesson/L1-04'; }); await page.waitForTimeout(80);
for (let q = 0; q < 3; q++) await page.click(`[data-q="${q}"] button[data-oi="0"]`);
ok(await page.isVisible('.res .ok-box, .res .warn'), 'Саволҳои дарс: натиҷа нишон дода шуд');
await page.click('[data-act="lessonDone"]'); await page.waitForTimeout(80);
ok(await page.evaluate(() => !!Store.s.lessons['L1-04']), 'Дарс ҳамчун хондашуда сабт шуд');

// Имтиҳон: ҳамаи ҷавобҳои дуруст → сертификат
await page.evaluate(() => { location.hash = '#/exam/1'; }); await page.waitForTimeout(80);
const n = await page.$$eval('[data-q]', (a) => a.length);
for (let i = 0; i < n; i++) { const right = await page.evaluate((i) => { const qs = [...document.querySelectorAll('[data-q]')][i]; const txt = qs.querySelector('b').innerText.replace(/^\d+\.\s*/, ''); const q = DB.lessons.flatMap((l) => l.q).find((x) => x[0] === txt); return q[2]; }, i); await page.click(`[data-q="${i}"] button[data-oi="${right}"]`); }
ok(await page.evaluate(() => Store.s.exams[1] && Store.s.exams[1].pass), 'Имтиҳони сатҳи 1 супурда шуд (100%)');
await page.evaluate(() => { location.hash = '#/cert/1'; }); await page.waitForTimeout(80);
ok(await page.isVisible('.cert'), 'Сертификат нишон дода шуд');

// Лоиҳа: қадамро қайд кардан, нарх, дӯстдошта
await page.evaluate(() => { location.hash = '#/project/TIA-ROBO-001'; }); await page.waitForTimeout(120);
await page.click('[data-act="step"][data-i="0"]'); await page.waitForTimeout(80);
ok(await page.evaluate(() => (Store.s.builds['TIA-ROBO-001'].s || []).includes(0)), 'Қадами сохтмон қайд шуд');
await page.fill('input[data-act="myPrice"][data-k="arduino-uno"]', '100'); await page.waitForTimeout(50);
ok((await page.innerText('#myTotal')).length > 0 && await page.evaluate(() => Store.s.builds['TIA-ROBO-001'].pr['arduino-uno'] === 100), 'Нархи худ сабт ва ҳисоб шуд');
await page.click('[data-act="fav"]'); await page.waitForTimeout(60);
ok(await page.evaluate(() => Store.s.favs.includes('TIA-ROBO-001')), 'Ба дӯстдошта илова шуд');
ok((await page.$$('.steps-grid .step')).length === 8, '«Тарзи сохтан»: 8 қадам бо расм');
await page.screenshot({ path: path.join(shots, 'project_top.png') });
await page.$eval('#s-build', (e) => e.scrollIntoView()); await page.waitForTimeout(100); await page.screenshot({ path: path.join(shots, 'project_build.png') });
await page.$eval('#s-wiring', (e) => e.scrollIntoView()); await page.waitForTimeout(100); await page.screenshot({ path: path.join(shots, 'project_wiring.png') });
await page.$eval('#s-parts', (e) => e.scrollIntoView()); await page.waitForTimeout(100); await page.screenshot({ path: path.join(shots, 'project_parts.png') });

// Ихтирои ман
await page.evaluate(() => { location.hash = '#/invent/new'; }); await page.waitForTimeout(150);
await page.fill('#invForm [data-f="name"]', 'Обёрии офтобии ман'); await page.fill('#invParts input[data-pi="0"][data-pf="n"]', 'Насос'); await page.fill('#invParts input[data-pi="0"][data-pf="p"]', '30');
await page.fill('#testText', 'Санҷиши аввал: насос кор кард'); await page.click('[data-act="invTest"][data-ok="1"]'); await page.waitForTimeout(100);
const inv = await page.evaluate(() => Store.s.inv[0]);
ok(inv && inv.name === 'Обёрии офтобии ман' && inv.tests.length === 1 && inv.parts[0].p === 30, 'Ихтирои ман: ном, қисм, нарх ва озмоиш сабт шуданд');
await page.evaluate((id) => { location.hash = '#/invent/' + id + '/print'; }, inv.id); await page.waitForTimeout(100);
ok((await page.innerText('#view')).includes('Обёрии офтобии ман'), 'Ихтирои ман: саҳифаи PDF/чоп');

// Дафтар
await page.evaluate(() => { location.hash = '#/notebook'; }); await page.waitForTimeout(60);
await page.fill('#noteT', 'Ғоя'); await page.fill('#noteX', 'Турбина барои ҷӯй'); await page.click('[data-act="noteAdd"]'); await page.waitForTimeout(60);
ok(await page.evaluate(() => Store.s.notes.length === 1), 'Дафтар: қайд сабт шуд');

// Нигоҳдорӣ пас аз бозборкунӣ
await page.reload(); await page.waitForTimeout(200);
ok(await page.evaluate(() => Store.s.notes.length === 1 && Store.s.inv.length === 1 && Store.s.exams[1].pass), 'Маълумот пас аз бозборкунӣ боқӣ монд');

// Забони русӣ
await page.click('#langBtn'); await page.waitForTimeout(80);
await page.evaluate(() => { location.hash = '#/home'; }); await page.waitForTimeout(80);
ok((await page.innerText('#view')).includes('План на сегодня'), 'Забони русӣ: интерфейс');
await page.evaluate(() => { location.hash = '#/project/TIA-SOLAR-001'; }); await page.waitForTimeout(80);
ok((await page.innerText('#view')).includes('Малая солнечная система'), 'Забони русӣ: номи лоиҳа');
await page.click('#langBtn'); await page.waitForTimeout(80);

// Саҳифаи асосӣ (скриншот)
await page.evaluate(() => { location.hash = '#/home'; }); await page.waitForTimeout(150); await page.screenshot({ path: path.join(shots, 'home.png') });
await page.evaluate(() => { location.hash = '#/library'; }); await page.waitForTimeout(150); await page.screenshot({ path: path.join(shots, 'library.png') });
await page.evaluate(() => { location.hash = '#/lab/projectile'; }); await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, 'lab.png') });

// OFFLINE: Service Worker → қатъи интернет → бозборкунӣ
await page.goto(BASE + 'index.html#/home'); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
const cached = await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; });
ok(cached >= 20, `Service Worker: ${cached} файл дар кэш`);
await ctx.setOffline(true);
await page.reload(); await page.waitForSelector('.hero', { timeout: 5000 });
await page.evaluate(() => { location.hash = '#/project/TIA-AGRO-001'; }); await page.waitForTimeout(150);
ok((await page.innerText('#view')).includes('Системаи обёрии автоматӣ'), 'OFFLINE: барнома ва лоиҳа бе интернет кушода шуданд');
await page.evaluate(() => { location.hash = '#/calc/solar'; }); await page.waitForTimeout(80);
ok((await page.innerText('#calcOut')).length > 3, 'OFFLINE: ҳисобкунак кор мекунад');
const off2 = await ctx.newPage(); await off2.goto(BASE + 'index.html#/dict'); await off2.waitForTimeout(200);
ok((await off2.innerText('#view')).includes('Луғат'), 'OFFLINE: саҳифаи нав дар табаки нав кушода шуд');
await ctx.setOffline(false);

// Мизи корӣ (Windows/компютер)
const desk = await browser.newPage({ viewport: { width: 1366, height: 860 } }); await desk.goto(BASE + 'index.html#/project/TIA-HOME-002'); await desk.waitForTimeout(250);
await desk.screenshot({ path: path.join(shots, 'desktop.png') });
ok(await desk.isVisible('#drawer'), 'Версияи компютер: менюи паҳлӯ доимо намоён');

ok(errors.length === 0, `Хатоҳои JavaScript: ${errors.length}`); if (errors.length) console.log(errors.slice(0, 10));
await browser.close(); srv.close();
console.log(`\nНатиҷа: ${fail ? fail + ' санҷиш нагузашт' : 'ҳамаи санҷишҳо гузаштанд'}`); process.exit(fail ? 1 : 0);
