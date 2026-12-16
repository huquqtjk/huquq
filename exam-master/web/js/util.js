'use strict';
/* EXAM MASTER – ёрирасонҳои умумӣ: забон, нишонаҳо, равзанаҳо, сабти файл, XLSX */
const VERSION = '1.0.0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const DAY = 864e5, MIN = 6e4;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

let LANG = 'tj';
/** Матни дузабона: тоҷикӣ, русӣ */
const _ = (tj, ru) => LANG === 'ru' ? ru : tj;
const nm = x => x ? (LANG === 'ru' && x.nameRu ? x.nameRu : x.name) : '';

const MONTHS = { tj: ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] };
const p2 = n => String(n).padStart(2, '0');
const fmtDate = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS[LANG][d.getMonth()]} ${d.getFullYear()}, ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const fmtDay = t => { const d = new Date(t); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}`; };
const isoDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const fmtClock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + p2(m) : m) + ':' + p2(s % 60); };
const fmtDur = s => { s = Math.round(s); const m = Math.floor(s / 60); return (m ? `${m} ${_('дақ', 'мин')}${s % 60 ? ` ${s % 60} с` : ''}` : `${s} с`).replace(/ /g, '\u00a0'); };
/** Шакли ҷамъ дар русӣ; дар тоҷикӣ баъди шумора исм танҳо меояд */
const plural = (n, tj, r1, r2, r5) => LANG !== 'ru' ? `${n} ${tj}` : `${n} ${n % 10 === 1 && n % 100 !== 11 ? r1 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? r2 : r5}`;
const nQ = n => plural(n, 'савол', 'вопрос', 'вопроса', 'вопросов');

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const normText = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* ── Нишонаҳо ── */
const IC = {
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  exam: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l1.5 1.5L13 10M9 16.5h6"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V19.500"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.700-5.700L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.700L4 15.500M4 20v-4.500h4.500"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.700 4.800M16 6h3.500c0 3-1.500 4.500-3.700 4.800M12 14v3M8.500 20h7M10 17h4v3h-4z"/>',
  clock: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 2.500h5"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16l3.500-4.500 3 2.500L19 8"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.800"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>',
  shield: '<path d="M12 3 5 5.500V11c0 4.500 2.800 8 7 10 4.200-2 7-5.500 7-10V5.500z"/><path d="m9 11.500 2 2 4-4"/>',
  folder: '<path d="M3.500 7a1.500 1.500 0 0 1 1.500-1.500h4l2 2.500h8A1.500 1.500 0 0 1 20.500 9.500V17a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>',
  flag: '<path d="M6 21V4M6 4.500c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>',
  warn: '<path d="M12 4 2.800 19.500h18.400zM12 10v4.500M12 17h.01"/>',
  edit: '<path d="m14.500 5.500 4 4L8 20H4v-4zM12.500 7.500l4 4"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 8.500v-3a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  down: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M4.500 19.500h15"/>', up: '<path d="M12 16V5M7.500 9 12 4.500 16.500 9M4.500 19.500h15"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>',
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2"/>', out: '<path d="M10 4.500H5.500v15H10M14.500 8l4 4-4 4M18.500 12H10"/>',
  grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.200"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.200"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.200"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.200"/>',
  bolt: '<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.500z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

/* ── Паёмҳо ва равзанаҳо ── */
let toastT;
function toast(msg, kind = '') {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  (document.querySelector('dialog[open]') || document.body).append(el);
  el.className = 'on ' + kind; el.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3400);
}
/** Равзана: html → Promise бо қимати data-val-и тугма; бо onOpen(dlg) коркарди иловагӣ */
function modal(html, { onOpen, wide } = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = wide ? 'wide' : ''; d.innerHTML = html; document.body.append(d);
    let val = null;
    const close = v => { val = v; d.close(); };
    d.addEventListener('close', () => { const t = $('#toast'); if (t && d.contains(t)) document.body.append(t); d.remove(); res(val); });
    d.addEventListener('click', e => { const b = e.target.closest('[data-val]'); if (b) { e.preventDefault(); close(b.dataset.val); } else if (e.target === d) close(null); });
    d.showModal(); onOpen && onOpen(d, close);
  });
}
const confirmBox = async (title, text, yes, kind = 'primary') => await modal(`<h3>${esc(title)}</h3><p>${text}</p><div class="row end"><button class="btn ghost" data-val="">${_('Бекор кардан', 'Отмена')}</button><button class="btn ${kind}" data-val="1">${esc(yes)}</button></div>`) === '1';
const promptBox = (title, value, yes, label = '') => modal(`<h3>${esc(title)}</h3><form><label class="fld">${esc(label)}<input name="v" required maxlength="200" value="${esc(value || '')}"></label><div class="row end"><button type="button" class="btn ghost" data-val="">${_('Бекор кардан', 'Отмена')}</button><button class="btn primary">${esc(yes)}</button></div></form>`, {
  onOpen: (d, close) => { const i = $('input', d); i.focus(); i.select(); $('form', d).onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (v) close(v); }; }
});

/* ── Сабти файл: Android (пул), iPhone (мубодила), браузер (боргирӣ) ── */
async function saveFile(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  try {
    if (window.AndroidBridge && AndroidBridge.saveFile) {
      const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
      AndroidBridge.saveFile(name, b64, mime.split(';')[0]); return true;
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare) {
      const f = new File([blob], name, { type: mime.split(';')[0] });
      if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return true; }
    }
  } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4e4); toast(_('Файл сабт шуд: ', 'Файл сохранён: ') + name); return true;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast(_('Нусхабардорӣ шуд', 'Скопировано'));
}

/* ── XLSX (ZIP бе фишурдан) ── */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = ~0; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }; })();
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [name, txt] of files) {
    const n = enc.encode(name), d = enc.encode(txt), crc = CRC(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5A21, true);
    h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x5A21, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, off, true);
    parts.push(h.buffer, n, d); cd.push(c.buffer, n); off += 30 + n.length + d.length;
  }
  const size = cd.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cd, e.buffer], { type: XLSX_MIME });
}
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** rows: [[...], ...]; сатри аввал – сарлавҳа */
function makeXlsx(rows, widths = [], sheet = 'EXAM MASTER') {
  const x = s => esc(String(s)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const body = rows.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${col(j)}${i + 1}" s="${i ? 2 : 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr" s="${i ? 2 : 1}"><is><t xml:space="preserve">${x(v)}</t></is></c>`).join('') + '</row>').join('');
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', S = M + 'spreadsheetml/2006/main', R = M + 'officeDocument/2006/relationships', P = M + 'package/2006/';
  return zipStore([
    ['[Content_Types].xml', H + `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', H + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', H + `<workbook xmlns="${S}" xmlns:r="${R}"><sheets><sheet name="${x(sheet).slice(0, 31)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', H + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', H + `<styleSheet xmlns="${S}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF14235A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', H + `<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(rows[0] || ['']).map((_v, i) => `<col min="${i + 1}" max="${i + 1}" width="${widths[i] || 16}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`]
  ]);
}
