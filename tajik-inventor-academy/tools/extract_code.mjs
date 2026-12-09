// Кодҳоро аз маълумот ба файлҳо мебарорад (барои санҷиши компилятор).
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'js'); const out = process.argv[2] || '/tmp/cc';
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
const files = [...fs.readFileSync(path.join(dir, '..', 'index.html'), 'utf8').matchAll(/src="js\/([^"]+)"/g)].map((m) => m[1]).filter((f) => fs.existsSync(path.join(dir, f)) && !['app.js', 'store.js', 'lab.js'].includes(f));
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
fs.mkdirSync(out, { recursive: true });
for (const p of ctx.DB.projects) if (p.code) fs.writeFileSync(path.join(out, p.id + '.' + (p.code.lang === 'cpp' ? 'ino' : p.code.lang)), p.code.src);
for (const c of ctx.DB.code) fs.writeFileSync(path.join(out, c.id + '.' + (c.lang === 'cpp' ? 'ino' : 'py')), c.src);
console.log(fs.readdirSync(out).join(' '));
