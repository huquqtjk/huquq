// Чопи ҳуҷҷат (ва «Сабт ҳамчун PDF» дар равзанаи чоп) — барои версияи мустақил, ки сервери PDF надорад.
import { androidBridge } from "./api";

const EDU_MARK = "НАМУНАИ ТАЪЛИМӢ — ҳуҷҷати расмӣ нест";
const STYLE_ID = "tj-print-style";

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement("style");
  st.id = STYLE_ID;
  st.textContent = `
  .print-overlay{position:fixed;inset:0;z-index:100;background:rgba(16,28,44,.72);overflow:auto;padding:16px}
  .print-sheet{background:#fff;color:#111;max-width:794px;margin:0 auto;padding:56px 64px;font:12pt/1.55 "Times New Roman",Georgia,serif;border-radius:6px}
  .print-sheet .mark{text-align:center;font-size:8pt;font-style:italic;color:#555;margin-bottom:14px}
  .print-sheet h1{text-align:center;font-size:14pt;margin:0 0 18px}
  .print-sheet p{margin:0 0 8px;white-space:pre-wrap;text-align:justify}
  .print-bar{position:sticky;top:0;display:flex;gap:8px;justify-content:center;margin-bottom:12px}
  @media print{
    body.printing > *:not(.print-overlay){display:none!important}
    .print-overlay{position:static;background:none;padding:0;overflow:visible}
    .print-bar{display:none}
    .print-sheet{max-width:none;padding:0;border-radius:0}
    @page{size:A4;margin:20mm}
  }`;
  document.head.appendChild(st);
}

export function printDocument(title: string, text: string) {
  ensureStyle();
  document.querySelector(".print-overlay")?.remove();
  const ov = document.createElement("div");
  ov.className = "print-overlay";
  const bar = document.createElement("div");
  bar.className = "print-bar";
  const sheet = document.createElement("div");
  sheet.className = "print-sheet";
  const mark = document.createElement("div");
  mark.className = "mark";
  mark.textContent = EDU_MARK;
  const h = document.createElement("h1");
  h.textContent = title;
  sheet.append(mark, h);
  for (const para of text.split(/\n/)) {
    const p = document.createElement("p");
    p.textContent = para || " ";
    sheet.appendChild(p);
  }
  const close = () => { ov.remove(); document.body.classList.remove("printing"); };
  const btnPrint = document.createElement("button");
  btnPrint.className = "btn gold";
  btnPrint.textContent = "Чоп / Сабт ҳамчун PDF";
  btnPrint.onclick = () => {
    const bridge = androidBridge();
    if (bridge?.print) bridge.print(title);
    else window.print();
  };
  const btnClose = document.createElement("button");
  btnClose.className = "btn secondary";
  btnClose.textContent = "Пӯшидан";
  btnClose.onclick = close;
  bar.append(btnPrint, btnClose);
  ov.append(bar, sheet);
  document.body.appendChild(ov);
  document.body.classList.add("printing");
}
