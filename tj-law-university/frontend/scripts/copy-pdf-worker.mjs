// pdf.worker-ро ба public/ нусхабардорӣ мекунад, то PDF Reader офлайн ва бе CDN кор кунад.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");
const dst = resolve(root, "public/pdf.worker.min.mjs");
if (existsSync(src)) {
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
  console.log("pdf.worker.min.mjs → public/");
} else {
  console.warn("pdfjs-dist ёфт нашуд; PDF Reader то насби бастаҳо кор намекунад.");
}
