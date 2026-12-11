// Builds dist/TJ-MEDICAL-Demo.html: one self-contained file (JS, CSS, logo inlined), and
// dist/pwa/: the same app as an installable Progressive Web App (manifest + service worker),
// published to GitHub Pages so it can be installed from a QR code on iPhone and Android.
// Usage: node demo/build.mjs   (needs esbuild, react, react-dom in node_modules)
import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "..", "dist");
mkdirSync(out, { recursive: true });

const result = await build({
  entryPoints: [resolve(here, "main.tsx")],
  bundle: true, minify: true, write: false, format: "iife", target: ["es2020"],
  outdir: out, jsx: "automatic", loader: { ".png": "dataurl", ".json": "json" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_API_MODE": '"mock"' },
  logLevel: "warning",
});
const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = result.outputFiles.find((f) => f.path.endsWith(".css")).text;
const icon = "data:image/png;base64," + readFileSync(resolve(here, "..", "public", "icons", "icon-192.png")).toString("base64");
const page = (head = "", tail = "") => `<!DOCTYPE html>
<html lang="tg">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b2a4a">
<title>TJ MEDICAL — Прототипи интерактивӣ</title>
<link rel="icon" href="${icon}">
${head}<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>TJ MEDICAL: JavaScript is required.</noscript>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
${tail}</body>
</html>`;
const html = page();
writeFileSync(resolve(out, "TJ-MEDICAL-Demo.html"), html);
console.log(`dist/TJ-MEDICAL-Demo.html ${(html.length / 1024).toFixed(0)} KB`);

// ---- installable PWA (GitHub Pages)
const pwa = resolve(out, "pwa");
mkdirSync(resolve(pwa, "icons"), { recursive: true });
const pub = resolve(here, "..", "public");
for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) copyFileSync(resolve(pub, "icons", f), resolve(pwa, "icons", f));
const version = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
writeFileSync(resolve(pwa, "index.html"), page(
  `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="TJ MEDICAL">
<meta name="description" content="TJ MEDICAL — корти электронии тиббӣ (прототип, маълумоти сохта)">
`,
  `<script>if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});</script>
`));
writeFileSync(resolve(pwa, "manifest.webmanifest"), JSON.stringify({
  id: "./", name: "TJ MEDICAL — Корти электронии тиббӣ", short_name: "TJ MEDICAL",
  description: "Корти электронии тиббӣ — прототип бо маълумоти сохта", start_url: "./", scope: "./",
  display: "standalone", orientation: "portrait", background_color: "#f3f6fa", theme_color: "#0b2a4a", lang: "tg",
  icons: [
    { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 1));
writeFileSync(resolve(pwa, "sw.js"), `// TJ MEDICAL demo service worker: the whole app is one HTML file, cached for offline use.
const CACHE = "tjm-demo-${version}";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("./index.html"))));
});
`);
writeFileSync(resolve(pwa, ".nojekyll"), "");
console.log("dist/pwa/ (installable PWA) ready");
