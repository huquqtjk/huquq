'use strict';
/* EXAM MASTER – воридоти тестҳо: PDF, Word (DOCX, RTF), Excel (XLSX), CSV, TXT, JSON. Ҳамааш дар худи дастгоҳ, бе интернет. */

/* ── ZIP: кушодани DOCX ва XLSX ── */
function inflateRaw(src) {
  let out = new Uint8Array(Math.max(1024, src.length * 4)), op = 0, ip = 0, bb = 0, bn = 0;
  const need = n => { if (op + n > out.length) { const t = new Uint8Array(Math.max(out.length * 2, op + n)); t.set(out); out = t; } };
  const bits = n => { while (bn < n) { bb |= (src[ip++] || 0) << bn; bn += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; };
  const tree = len => { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(len.length); len.forEach(l => cnt[l]++); cnt[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1]; len.forEach((l, i) => { if (l) sym[off[l]++] = i; }); return { cnt, sym }; };
  const dec = t => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.cnt[l]; if (code - first < c) return t.sym[idx + code - first]; idx += c; first = (first + c) << 1; code <<= 1; } throw new Error('inflate'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB_ = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const fl = [...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]; let last;
  do {
    last = bits(1); const type = bits(2);
    if (type === 0) { bb = bn = 0; const n = src[ip] | src[ip + 1] << 8; ip += 4; need(n); out.set(src.subarray(ip, ip + n), op); op += n; ip += n; continue; }
    if (type === 3) throw new Error('inflate');
    let lt, dt;
    if (type === 1) { lt = tree(fl); dt = tree(Array(30).fill(5)); } else {
      const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = Array(19).fill(0); [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15].slice(0, hc).forEach(i => cl[i] = bits(3));
      const ct = tree(cl), len = []; while (len.length < hl + hd) { const s = dec(ct); if (s < 16) len.push(s); else { const v = s === 16 ? len[len.length - 1] : 0; let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) len.push(v); } }
      lt = tree(len.slice(0, hl)); dt = tree(len.slice(hl));
    }
    for (;;) {
      const s = dec(lt); if (s === 256) break;
      if (s < 256) { need(1); out[op++] = s; continue; }
      const n = LB[s - 257] + bits(LX[s - 257]), d = dec(dt), dist = DB_[d] + bits(DX[d]); need(n); for (let i = 0; i < n; i++, op++) out[op] = out[op - dist];
    }
  } while (!last);
  return out.subarray(0, op);
}
function unzip(buf) {
  const u = new Uint8Array(buf), d = new DataView(buf), td = new TextDecoder(), f = {}; let e = u.length - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let p = d.getUint32(e + 16, true); const n = d.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), lo = d.getUint32(p + 42, true), name = td.decode(u.subarray(p + 46, p + 46 + nl));
    const st = lo + 30 + d.getUint16(lo + 26, true) + d.getUint16(lo + 28, true), raw = u.subarray(st, st + cs);
    f[name] = () => td.decode(m ? inflateRaw(raw) : raw); p += 46 + nl + xl + cl;
  }
  return f;
}
const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el, n) => [...el.children].filter(c => c.localName === n);
const W = el => a => el && (el.getAttribute('w:' + a) ?? el.getAttribute(a));

/** DOCX → сатрҳо [{t, m}] ; m – варианти ҷудокардашуда (ранг, хати ғафс) ҳамчун ҷавоби дуруст */
function docxLines(buf) {
  const z = unzip(buf), doc = xml(z['word/document.xml']()), num = {}, cnt = {}, RU = 'абвгдежзиклмнопрст';
  if (z['word/numbering.xml']) {
    const n = xml(z['word/numbering.xml']()), abs = {};
    [...n.getElementsByTagName('*')].filter(e => e.localName === 'abstractNum').forEach(a => { abs[W(a)('abstractNumId')] = kids(a, 'lvl').map(l => ({ f: W(kids(l, 'numFmt')[0])('val'), t: W(kids(l, 'lvlText')[0])('val') || '', s: +(W(kids(l, 'start')[0] || null)('val') || 1) })); });
    [...n.getElementsByTagName('*')].filter(e => e.localName === 'num').forEach(a => { num[W(a)('numId')] = abs[W(kids(a, 'abstractNumId')[0])('val')]; });
  }
  const lab = (f, n) => f === 'upperLetter' ? String.fromCharCode(64 + n) : f === 'lowerLetter' ? String.fromCharCode(96 + n) : f === 'russianUpper' ? RU[n - 1].toUpperCase() : f === 'russianLower' ? RU[n - 1] : f === 'bullet' || f === 'none' ? '' : String(n);
  const out = [];
  [...doc.getElementsByTagName('*')].filter(e => e.localName === 'p' && e.prefix === 'w').forEach(p => {
    const ppr = kids(p, 'pPr')[0], np = ppr && kids(ppr, 'numPr')[0]; let pre = '';
    if (np) {
      const id = W(kids(np, 'numId')[0] || null)('val'), lv = +(W(kids(np, 'ilvl')[0] || null)('val') || 0), L = num[id] && num[id][lv];
      if (L) { const c = cnt[id] = cnt[id] || {}; c[lv] = (c[lv] ?? L.s - 1) + 1; Object.keys(c).forEach(k => { if (+k > lv) delete c[k]; }); const x = lab(L.f, c[lv]); if (x) pre = (/[)]/.test(L.t) ? x + ') ' : x + '. '); }
    }
    let t = '', tot = 0, mk = { hl: 0, col: 0, b: 0, u: 0 };
    [...p.getElementsByTagName('*')].filter(e => e.localName === 'r' && e.prefix === 'w').forEach(r => {
      let s = ''; [...r.children].forEach(c => { if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += '\t'; else if (c.localName === 'br') s += '\n'; }); t += s;
      const n = s.trim().length; tot += n; const rp = kids(r, 'rPr')[0]; if (!rp || !n) return;
      const h = kids(rp, 'highlight')[0], sh = kids(rp, 'shd')[0], c = kids(rp, 'color')[0], b = kids(rp, 'b')[0], u = kids(rp, 'u')[0];
      if ((h && W(h)('val') !== 'none') || (sh && !/^(auto|ffffff)$/i.test(W(sh)('fill') || 'auto'))) mk.hl += n; if (c && !/^(auto|000000)$/i.test(W(c)('val'))) mk.col += n; if (b && !/^(0|false)$/.test(W(b)('val') || '1')) mk.b += n; if (u && W(u)('val') !== 'none') mk.u += n;
    });
    const m = Object.keys(mk).filter(k => tot && mk[k] >= tot * 0.7);
    (pre + t).split('\n').forEach(l => out.push({ t: l, m }));
  });
  return out;
}
function xlsxRows(buf) {
  const z = unzip(buf), txt = el => [...el.getElementsByTagName('*')].filter(e => e.localName === 't' && !(e.parentNode.localName === 'rPh')).map(e => e.textContent).join(''), ss = z['xl/sharedStrings.xml'] ? [...xml(z['xl/sharedStrings.xml']()).documentElement.children].map(txt) : [], out = [];
  Object.keys(z).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.match(/\d+/) - b.match(/\d+/)).forEach(n => {
    const rows = []; [...xml(z[n]()).getElementsByTagName('*')].filter(e => e.localName === 'row').forEach(r => {
      const a = []; kids(r, 'c').forEach((c, k) => { const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/), i = ref ? [...ref[0]].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1 : k, ty = c.getAttribute('t'), v = kids(c, 'v')[0]; a[i] = ty === 's' ? ss[+v.textContent] : ty === 'inlineStr' ? txt(c) : v ? v.textContent : ''; });
      rows.push(Array.from(a, x => String(x ?? '').trim()));
    }); out.push(rows);
  });
  return out;
}
/** RTF → матн (cp1251 ва Unicode) */
function rtfText(buf) {
  const s = new TextDecoder('latin1').decode(buf), cp = new TextDecoder('windows-1251'), skip = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf', 'themedata', 'colorschememapping', 'datastore', 'latentstyles', 'listtable', 'listoverridetable', 'rsidtbl', 'xmlnstbl', 'generator', 'fldinst', 'footnote', 'pntext', 'pn', 'mmathPr', 'operator', 'author']);
  const st = []; let g = { uc: 1, sk: false }, out = '', by = [], pend = 0; const flush = () => { if (by.length) { out += cp.decode(new Uint8Array(by)); by = []; } };
  const re = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n])/gi; let m;
  while ((m = re.exec(s))) {
    if (m[5] === '{') { flush(); st.push({ ...g }); pend = 0; } else if (m[5] === '}') { flush(); g = st.pop() || g; pend = 0; }
    else if (m[4]) { if (m[4] === '*') g.sk = true; else if (!g.sk) { if (m[4] === '~') { flush(); out += ' '; } else if (m[4] === '_') { flush(); out += '-'; } else if ('\\{}'.includes(m[4])) { if (pend) pend--; else { flush(); out += m[4]; } } } }
    else if (m[1]) {
      const w = m[1], n = m[2]; if (skip.has(w)) g.sk = true;
      else if (w === 'bin') re.lastIndex += +n || 0; else if (g.sk) continue;
      else if (w === 'uc') g.uc = +n; else if (w === 'u') { flush(); out += String.fromCharCode(+n < 0 ? +n + 65536 : +n); pend = g.uc; }
      else if (w === 'par' || w === 'line' || w === 'row' || w === 'sect' || w === 'page') { flush(); out += '\n'; pend = 0; } else if (w === 'tab' || w === 'cell') { flush(); out += '\t'; }
      else { const c = { endash: '–', emdash: '—', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', bullet: '•' }[w]; if (c) { flush(); out += c; } }
    } else if (m[3]) { if (g.sk) continue; if (pend) pend--; else by.push(parseInt(m[3], 16)); } else if (m[6] && !g.sk) { if (pend) pend--; else by.push(m[6].charCodeAt(0)); }
  }
  flush(); return out;
}
async function pdfText(buf) {
  const lib = await import(new URL('vendor/pdf.min.js', document.baseURI).href); lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href;
  const task = lib.getDocument({ data: buf, isEvalSupported: false, useSystemFonts: true }), pdf = await task.promise; let out = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const items = (await (await pdf.getPage(i)).getTextContent()).items.filter(x => x.str), lines = [];
    items.forEach(it => { const y = it.transform[5], h = Math.abs(it.transform[3]) || 10; let l = lines[lines.length - 1]; if (!l || Math.abs(l.y - y) > h * 0.5) lines.push(l = { y, a: [] }); l.a.push(it); });
    out += lines.map(l => { let s = '', x = null; l.a.forEach(it => { const g = x === null ? 0 : it.transform[4] - x; s += (g > (Math.abs(it.transform[0]) || 10) * 0.18 && !/\s$/.test(s) ? ' ' : '') + it.str; x = it.transform[4] + it.width; }); return s; }).join('\n') + '\n';
  }
  task.destroy(); return out;
}
function decodeText(buf) { const u = new TextDecoder('utf-8').decode(buf); return (u.match(/�/g) || []).length > 2 ? new TextDecoder('windows-1251').decode(buf) : u.replace(/^﻿/, ''); }
function csvRows(t) {
  const d = [';', '\t', ','].map(c => [c, t.split('\n', 5).join('\n').split(c).length]).sort((a, b) => b[1] - a[1])[0][0], rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === d) { r.push(c.trim()); c = ''; } else if (x === '\n') { r.push(c.trim()); rows.push(r); r = []; c = ''; } else if (x !== '\r') c += x; }
  if (c || r.length) { r.push(c.trim()); rows.push(r); } return rows;
}

/* ── Ҷудо кардани саволҳо, ҷавобҳо ва калид ── */
const LAT = 'ABCDEFGH', LOOK = { А: 'A', В: 'B', С: 'C', Д: 'D', Е: 'E', Ф: 'F', а: 'A', в: 'B', с: 'C', д: 'D', е: 'E', ф: 'F' }, RUS = 'АБВГДЕЖЗ';
const letterIdx = (c, rus) => { if (!c) return -1; const u = c.toUpperCase(); return LAT.includes(u) ? LAT.indexOf(u) : rus ? RUS.indexOf(u) : LAT.indexOf(LOOK[c] || ''); };
/** Калид: «1-2(B); 2-1(A)», «1-B, 2-A», «1. C» → {рақам: ҳарф} */
function parseKey(t) {
  const k = {}; let m; const full = /(\d{1,5})\s*[-–—.:)=]\s*(\d)\s*\(\s*([A-HА-Еa-hа-е])\s*\)/g; while ((m = full.exec(t))) k[+m[1]] = m[3]; if (Object.keys(k).length) return k;
  const sh = /(?:^|[\s;,])(\d{1,5})\s*[-–—.:)=]?\s*([A-HА-Еa-hа-еБГбг])(?=$|[\s;,.)])/g; while ((m = sh.exec(t))) { k[+m[1]] = m[2]; sh.lastIndex--; } return k;
}
const RX = {
  at: /^\s*@\s*(\d+)\s*[.)]?\s*(.*)$/, num: /^\s*(?:(?:Саволи?|Вопрос|Тест|Question)\s*)?№?\s*(\d{1,5})\s*[.)\]:]\s*(.*)$/i, numW: /^\s*(?:Саволи?|Вопрос|Question)\s*№?\s*(\d{1,5})\s*[.):]?\s*(.*)$/i,
  opt: /^\s*([*+✓√✔]?)\s*\$?\s*([A-HА-ЕБГa-hа-ебг])\s*[).:\]]\s*(.*)$/, ans: /^\s*(?:Ҷавоб(?:и\s+дуруст)?|Правильный\s+ответ|Ответ|Correct(?:\s+answer)?|Answer)\s*[:\-–—]\s*(.+)$/i, exp: /^\s*(?:Шарҳ|Эзоҳ|Пояснение|Объяснение|Explanation)\s*[:\-–—]\s*(.+)$/i
};
function parseLines(lines) {
  lines = lines.map(l => typeof l === 'string' ? { t: l, m: [] } : l).map(l => ({ t: l.t.replace(/­/g, '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim(), m: l.m })).filter(l => l.t);
  const isKey = t => Object.keys(parseKey(t)).length > 0 && !/[\p{L}\p{N}]/u.test(t.replace(/\d{1,5}\s*[-–—.:)=]?\s*(?:\d\s*\(\s*[A-HА-Еa-hа-е]\s*\)|[A-HА-Еa-hа-еБГбг](?![\p{L}\p{N}]))/gu, ''));
  const keyTxt = lines.filter(l => Object.keys(parseKey(l.t)).length >= 3 || isKey(l.t)), keySet = new Set(keyTxt), body = lines.filter(l => !keySet.has(l) && !/^(?:калид|ключ|ҷавобҳо|ответы)\s*:?$/i.test(l.t));
  const out = []; let q = null, cur = null; const hasAt = body.some(l => RX.at.test(l.t));
  const isOpt = l => { const m = l && l.t.match(RX.opt); return m && m[3] !== undefined ? m : null; }, isFirst = l => { const m = isOpt(l); return m && /[AaАа]/.test(m[2]); };
  const start = (n, t) => { q = { n, q: t, o: [], lab: [], mk: [], a: null, exp: '' }; out.push(q); cur = 'q'; };
  for (let i = 0; i < body.length; i++) {
    const l = body[i]; let m;
    if ((m = l.t.match(RX.at))) { start(+m[1], m[2]); continue; }
    if (q && q.o.length && (m = l.t.match(RX.ans))) { q.ans = m[1].trim(); cur = null; continue; }
    if (q && q.o.length && (m = l.t.match(RX.exp))) { q.exp = m[1].trim(); cur = 'exp'; continue; }
    if (q && (m = isOpt(l)) && (q.q || q.o.length)) {
      // чанд вариант дар як сатр: A) … B) … C) …
      const parts = l.t.split(/(?<=[\s;,.])(?=[*+✓√✔]?\$?[A-HА-Е]\s*[)]\s)/); (parts.length > 1 ? parts : [l.t]).forEach(p => { const x = p.trim().match(RX.opt); if (!x) return; let t = x[3].trim(), star = !!x[1]; if (/[*+✓√✔]$/.test(t)) { star = true; t = t.replace(/\s*[*+✓√✔]$/, ''); } q.o.push(t); q.lab.push(x[2]); q.mk.push({ star, m: l.m }); }); cur = 'o'; continue;
    }
    if (!hasAt && ((m = l.t.match(RX.numW)) || (m = l.t.match(RX.num))) && (!q || q.o.length || cur !== 'q')) { start(+m[1], m[2]); continue; }
    if (!hasAt && (!q || (q.o.length > 1 && isFirst(body[i + 1])))) { start(null, l.t); continue; }
    if (!q) continue;
    if (cur === 'q') q.q += (q.q ? ' ' : '') + l.t; else if (cur === 'o') q.o[q.o.length - 1] += ' ' + l.t; else if (cur === 'exp') q.exp += ' ' + l.t;
  }
  const rus = out.some(x => x.lab.some(c => /[БГбг]/.test(c))), key = parseKey(keyTxt.map(l => l.t).join('\n'));
  return finish(out.filter(x => x.q || x.o.length), key, rus);
}
function finish(list, key, rus) {
  const tidy = s => s.replace(/\s+([,;:.?!)»])/g, '$1').replace(/\s+/g, ' ').replace(/[;\s]+$/, '').replace(/([:?])[;:]+$/, '$1').trim();
  return list.map((x, i) => {
    const r = { n: x.n ?? i + 1, q: tidy(x.q), o: x.o.map(tidy), a: null, exp: x.exp || '', topic: x.topic || '', rus };
    const byLetter = c => { const k = x.lab.findIndex(l => letterIdx(l, rus) === letterIdx(c, rus)); return k >= 0 ? k : letterIdx(c, rus); };
    if (x.ans) { const m = x.ans.match(/^\(?([A-HА-Еa-hа-еБГбг])(?=$|[\s).;,])/); const k = m ? byLetter(m[1]) : r.o.findIndex(o => normText(o) === normText(x.ans)); if (k >= 0 && k < r.o.length) r.a = k; }
    if (r.a === null && x.mk) { const s = x.mk.map((m, k) => m.star ? k : -1).filter(k => k >= 0); if (s.length === 1) r.a = s[0]; else for (const t of ['hl', 'col', 'b', 'u']) { const h = x.mk.map((m, k) => m.m.includes(t) ? k : -1).filter(k => k >= 0); if (h.length === 1) { r.a = h[0]; break; } } }
    if (key[r.n] !== undefined) { const k = byLetter(key[r.n]); if (k >= 0 && k < r.o.length) r.a = k; }
    return r;
  });
}
/** Ҷадвал (Excel, CSV): савол | A | B | C | D | E | ҷавоб | мавзӯъ | шарҳ */
function parseRows(rows) {
  rows = rows.filter(r => r.some(Boolean)); if (!rows.length) return [];
  const H = { q: /^(савол|вопрос|question)/i, a: /(ҷавоб|дуруст|ответ|правильн|correct|answer|калид|ключ)/i, t: /(мавзӯ|мавзу|тема|topic)/i, e: /(шарҳ|эзоҳ|пояснен|объяснен|explan)/i, n: /^(№|n|no|рақам|номер|#)\.?$/i }, h = rows[0].map(c => Object.keys(H).find(k => H[k].test(c)) || (/^(вариант\S*\s*)?[A-HА-Е]\)?$/i.test(c) || /^вариант/i.test(c) ? 'o' : ''));
  let col = { o: [] }, data = rows;
  if (h.includes('q') && (h.includes('a') || h.filter(x => x === 'o').length > 1) && rows[0].length > 2) { data = rows.slice(1); h.forEach((k, i) => { if (k === 'o') col.o.push(i); else if (k && col[k] === undefined) col[k] = i; }); if (!col.o.length) h.forEach((k, i) => { if (!k && i > col.q) col.o.push(i); }); }
  else {
    const w = Math.max(...rows.map(r => r.length)); if (w < 3) return parseLines(rows.map(r => r.filter(Boolean).join(' ')));
    const numFirst = rows.filter(r => /^\d+\.?$/.test(r[0] || '')).length > rows.length * 0.7; col.q = numFirst ? 1 : 0; if (numFirst) col.n = 0;
    for (let i = col.q + 1; i < w; i++) { const v = rows.map(r => r[i] || '').filter(Boolean); if (v.length && v.every(x => /^[A-HА-Е1-8]$/i.test(x))) { col.a = i; break; } col.o.push(i); } if (col.a !== undefined && w > col.a + 1) col.t = col.a + 1;
  }
  const list = data.map(r => { const o = col.o.map(i => r[i] || ''); while (o.length && !o[o.length - 1]) o.pop(); return { n: col.n !== undefined && +r[col.n] ? +r[col.n] : null, q: r[col.q] || '', o, lab: o.map((_x, i) => LAT[i]), ans0: col.a !== undefined ? r[col.a] || '' : '', exp: col.e !== undefined ? r[col.e] || '' : '', topic: col.t !== undefined ? r[col.t] || '' : '' }; }).filter(x => x.q);
  const rus = list.some(x => /^[БГ]$/i.test(x.ans0)); list.forEach(x => { x.ans = /^[1-8]$/.test(x.ans0) ? LAT[+x.ans0 - 1] : x.ans0; }); return finish(list, {}, rus);
}
async function readTests(file) {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase(), buf = await file.arrayBuffer(), sig = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)), head = String.fromCharCode(...sig);
  if (head.startsWith('{\\rtf')) return parseLines(rtfText(buf).split('\n'));
  if (head.startsWith('%PDF')) { const t = await pdfText(buf); if (normText(t).length < 20) throw new Error(_('Ин PDF аз расм иборат аст ва матн надорад. Файли матниро бор кунед.', 'Этот PDF состоит из картинок, текста в нём нет. Загрузите текстовый файл.')); return parseLines(t.split('\n')); }
  if (head.startsWith('PK')) { if (ext === 'xlsx' || ext === 'xlsm') return xlsxRows(buf).flatMap(parseRows); return parseLines(docxLines(buf)); }
  if (sig[0] === 0xD0 && sig[1] === 0xCF) throw new Error(_('Формати кӯҳнаи .doc ё .xls. Файлро дар Word ё Excel ҳамчун .docx ё .xlsx сабт карда, аз нав бор кунед.', 'Старый формат .doc или .xls. Сохраните файл как .docx или .xlsx и загрузите снова.'));
  const t = decodeText(buf); if (ext === 'csv' || ext === 'tsv') return parseRows(csvRows(t));
  if (ext === 'json' || /^\s*[[{]/.test(t)) { const j = JSON.parse(t), l = Array.isArray(j) ? j : j.questions; if (!Array.isArray(l) || j.kind === 'backup') throw new Error(_('Ин файл рӯйхати саволҳо нест', 'Это не список вопросов')); const tn = {}; (j.topics || []).forEach(x => tn[x.id] = x.name); return l.map((x, i) => ({ n: x.n || i + 1, q: x.q, o: x.o, a: x.a ?? null, exp: x.exp || '', topic: x.topic || tn[x.t] || tn[x.tid] || '' })); }
  return parseLines(t.split('\n'));
}
/** Санҷиши рӯйхат: бе ҷавоб, такрорӣ, нофаҳмо */
function auditImport(list) {
  const sig = x => normText(x.q) + '|' + x.o.map(normText).sort().join('|'), ex = new Map(live().map(q => [sig(q), q])), exQ = new Set(live().map(q => normText(q.q))), seen = new Set(), seenQ = new Set();
  return list.map(x => {
    const e = [], s = sig(x), nq = normText(x.q); if (!x.q || x.o.length < 2) e.push('bad'); if (x.a === null || x.a === undefined) e.push('noans'); if (x.o.some(o => !normText(o)) || new Set(x.o.map(normText)).size < x.o.length) e.push('opt');
    if (ex.has(s) || seen.has(s)) e.push('dup'); else if (exQ.has(nq) || seenQ.has(nq)) e.push('near'); seen.add(s); seenQ.add(nq); return { ...x, e, on: !e.includes('dup') && !e.includes('bad') };
  });
}
