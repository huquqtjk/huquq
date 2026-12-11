// Copies the shared demo data and i18n dictionaries so the web app, the demo and the
// Flutter app always use the same content.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const copies = [
  ["shared/demo-data.json", "web/src/mock/demo-data.json"],
  ["web/src/i18n/tj.json", "mobile/assets/i18n/tj.json"],
  ["web/src/i18n/ru.json", "mobile/assets/i18n/ru.json"],
  ["web/src/i18n/en.json", "mobile/assets/i18n/en.json"],
];
for (const [from, to] of copies) {
  try {
    mkdirSync(dirname(resolve(root, to)), { recursive: true });
    copyFileSync(resolve(root, from), resolve(root, to));
  } catch (e) {
    console.warn(`skip ${from}: ${e.message}`);
  }
}
