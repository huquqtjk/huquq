// Verifies that TJ, RU and EN dictionaries have exactly the same keys and that every
// static t("key") used in the source exists. Exit code 1 on any problem.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dicts = Object.fromEntries(["tj", "ru", "en"].map((l) => [l, JSON.parse(readFileSync(join(root, "src/i18n", `${l}.json`), "utf8"))]));
let bad = 0;
const all = new Set(Object.values(dicts).flatMap((d) => Object.keys(d)));
for (const [l, d] of Object.entries(dicts)) {
  const missing = [...all].filter((k) => !(k in d));
  const empty = Object.entries(d).filter(([, v]) => !String(v).trim()).map(([k]) => k);
  if (missing.length) { bad++; console.log(`${l}: missing ${missing.length}:`, missing.join(", ")); }
  if (empty.length) { bad++; console.log(`${l}: empty:`, empty.join(", ")); }
}
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); });
walk(join(root, "src"));
const used = new Set();
for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*"([a-z0-9_.]+)"/gi)) used.add(m[1]);
const undef = [...used].filter((k) => !(k in dicts.en));
if (undef.length) { bad++; console.log("used but not defined:", undef.join(", ")); }
console.log(`keys: ${Object.keys(dicts.en).length}, static uses: ${used.size}`);
process.exit(bad ? 1 : 0);
