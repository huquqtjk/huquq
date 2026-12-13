// Сохтани версияи мустақил (PWA бе сервер) ба папкаи ../site.
// Талабот: Node 18+, бастаҳои react, react-dom ва esbuild (аз frontend/node_modules: `cd frontend && npm install`).
// Иҷро: python3 standalone/build_data.py && node standalone/build.mjs
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SRC = path.join(ROOT, "frontend", "src");
const PUB = path.join(ROOT, "frontend", "public");
const OUT = path.join(ROOT, "site");
const NODE_PATHS = [path.join(ROOT, "frontend", "node_modules"), ...(process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean)];
const require = createRequire(path.join(NODE_PATHS.find((p) => fs.existsSync(p)) || ROOT, "noop.js"));

function resolveFrom(name) {
  for (const base of NODE_PATHS) {
    try { return createRequire(path.join(base, "noop.js")).resolve(name); } catch { /* навбатӣ */ }
  }
  return require.resolve(name);
}
const { build } = await import(resolveFrom("esbuild"));

function resolveFile(p) {
  for (const ext of ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) return p + ext;
  }
  return p;
}

if (!fs.existsSync(path.join(HERE, "build", "data.json"))) {
  console.error("Аввал: python3 standalone/build_data.py");
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "icons"), { recursive: true });

await build({
  entryPoints: { app: path.join(HERE, "src", "main.tsx") },
  bundle: true, minify: !process.env.SA_DEBUG, sourcemap: false, format: "iife", platform: "browser",
  target: ["es2020"], jsx: "automatic", outdir: OUT,
  loader: { ".json": "json", ".css": "css", ".woff2": "file", ".woff": "file" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_STANDALONE": '"1"',
    "process.env.NEXT_PUBLIC_API_URL": '""',
  },
  nodePaths: NODE_PATHS, logLevel: "warning", legalComments: "none",
  plugins: [{
    name: "standalone-aliases",
    setup(b) {
      b.onResolve({ filter: /^@\// }, (a) => ({ path: resolveFile(path.join(SRC, a.path.slice(2))) }));
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(HERE, "src", "next-link.tsx") }));
      b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(HERE, "src", "next-navigation.ts") }));
      // Ҳуруф: дар телефонҳо ҳуруфи система ҳарфҳои тоҷикиро дастгирӣ мекунанд (ҳаҷми барнома хурд мемонад)
      b.onResolve({ filter: /^@fontsource\// }, () => ({ path: "fontsource", namespace: "stub" }));
      // PDF Reader: китобҳо танҳо дар сервер (бо иҷозатнома) бор карда мешаванд
      b.onResolve({ filter: /^pdfjs-dist/ }, () => ({ path: "pdfjs", namespace: "stub" }));
      b.onLoad({ filter: /^fontsource$/, namespace: "stub" }, () => ({ contents: "", loader: "css" }));
      b.onLoad({ filter: /^pdfjs$/, namespace: "stub" }, () => ({
        contents: "export const GlobalWorkerOptions = {}; export function getDocument() { throw new Error('PDF танҳо дар версияи серверӣ'); }",
        loader: "js",
      }));
    },
  }],
});

// Файлҳои статикӣ
for (const f of ["logo.png", "favicon.png"]) fs.copyFileSync(path.join(PUB, f), path.join(OUT, f));
for (const f of fs.readdirSync(path.join(PUB, "icons"))) fs.copyFileSync(path.join(PUB, "icons", f), path.join(OUT, "icons", f));
// Саҳифаи насб (download.html) ва QR-кодҳо (standalone/tools/make_qr.py)
fs.cpSync(path.join(HERE, "public"), OUT, { recursive: true });

const manifest = JSON.parse(fs.readFileSync(path.join(PUB, "manifest.webmanifest"), "utf8"));
const rel = (u) => u.replace(/^\//, "");
Object.assign(manifest, {
  id: "./", start_url: "./#/dashboard", scope: "./",
  icons: manifest.icons.map((i) => ({ ...i, src: rel(i.src) })),
  shortcuts: manifest.shortcuts.map((s) => ({ ...s, url: `./#${s.url}`, icons: s.icons.map((i) => ({ ...i, src: rel(i.src) })) })),
});
fs.writeFileSync(path.join(OUT, "manifest.webmanifest"), JSON.stringify(manifest, null, 2));

const meta = JSON.parse(fs.readFileSync(path.join(HERE, "build", "data.json"), "utf8")).meta;
const html = `<!DOCTYPE html>
<html lang="tg">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#101C2C">
<meta name="description" content="Платформаи таълимии Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон. Ҷадвали дарсҳо (${meta.academic_year}, нимсолаи ${meta.semester}), қонунгузорӣ, забонҳо, амалия — бе интернет.">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="TJ LAW">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="stylesheet" href="app.css?v=__V__">
<title>TJ LAW UNIVERSITY — Факултети электронии ҳуқуқшиносӣ</title>
<style>#boot{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#101C2C;color:#C5A15A;font:600 16px system-ui,sans-serif}#boot img{width:96px;height:96px}</style>
</head>
<body>
<a href="#main" class="sr-only">Гузаштан ба мундариҷа</a>
<div id="root"><div id="boot"><img src="logo.png" alt=""><span>TJ LAW UNIVERSITY</span></div></div>
<noscript>Барои кори барнома JavaScript-ро фаъол кунед.</noscript>
<script src="app.js?v=__V__"></script>
</body>
</html>
`;

const version = createHash("sha256")
  .update(fs.readFileSync(path.join(OUT, "app.js"))).update(fs.readFileSync(path.join(OUT, "app.css"))).update(html)
  .digest("hex").slice(0, 12);
fs.writeFileSync(path.join(OUT, "index.html"), html.replaceAll("__V__", version));

const precache = ["./", "index.html", "download.html", `app.js?v=${version}`, `app.css?v=${version}`, "logo.png", "favicon.png", "manifest.webmanifest",
  ...fs.readdirSync(path.join(OUT, "icons")).map((f) => `icons/${f}`)];
const sw = `/* TJ LAW — Service Worker-и версияи мустақил: ҳамаи файлҳо дар дастгоҳ, кор бе интернет. Версия: ${version} */
const CACHE = "tjlaw-standalone-${version}";
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("tjlaw-standalone-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    // Саҳифа: аввал шабака (навсозӣ), бе интернет — нусхаи дастгоҳ
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("index.html", copy)); return res; })
      .catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
`;
fs.writeFileSync(path.join(OUT, "sw.js"), sw);

const size = (f) => `${Math.round(fs.statSync(path.join(OUT, f)).size / 1024)} KB`;
console.log(`site/: app.js ${size("app.js")}, app.css ${size("app.css")}, версия ${version}`);
