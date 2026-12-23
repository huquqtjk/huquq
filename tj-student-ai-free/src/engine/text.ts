// Алгоритмҳои матн (ин ҷо AI НЕСТ): TextRank, BM25, калидвожаҳо, таърифҳо, тест
import type { Lang } from '../types';
const SW = new Set((
  `ва бо аз дар ба барои ки то ё ҳам низ ин он онҳо инҳо мо шумо ман ту вай ӯ аст ҳаст буд буда будан бошад бошанд мебошад мебошанд шуд шуда шудан мешавад мешаванд шаванд шавад карда кардан мекунад мекунанд кунад кунанд намуда намудан менамояд гардид гардад мегардад мегарданд дорад доранд дошта доштан ҳар ҳама ҳамаи чун чунин чунон чӣ кӣ як ду се аммо вале лекин агар зеро балки байни миёни пас пеш баъд дигар худ худро бояд метавонад метавонанд на не нест тавр тарзи яъне масалан инчунин ҳангоми оид доир нисбат асоси роҳи воситаи тавассути бахши соли соҳаи онро инро ҳамчун ҳамин ҳамон бештар бисёр хеле танҳо гуна дода додан медиҳад гирифта мегирад вобаста асос тибқи мутобиқи ҷиҳати ` +
  `и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это также который которая которые которых является являются ` +
  `the a an and or but if of to in on at by for with from as is are was were be been being this that these those it its he she they we you i his her their our your not no nor so than then there here which who whom whose what when where why how all any both each few more most other some such only own same too very can will just should would could may might must do does did has have had into about over under between through during before after also however therefore thus`
).split(/\s+/));
const SUF: Record<'tg' | 'ru' | 'en', string[]> = {
  tg: ['ҳояшонро', 'ҳоямонро', 'ҳояшон', 'ҳоямон', 'ҳоятон', 'ҳоеро', 'ҳоро', 'ҳояш', 'ҳоят', 'ҳоям', 'ҳое', 'ҳои', 'ҳою', 'ҳо', 'ашонро', 'ашон', 'амон', 'атон', 'иашро', 'иаш', 'яшро', 'яш', 'ашро', 'аш', 'иро', 'ро', 'ии', 'ӣ', 'и', 'ю', 'у', 'е'],
  ru: ['иями', 'ями', 'ами', 'иях', 'ость', 'ости', 'ению', 'ения', 'ение', 'ений', 'ому', 'ему', 'ого', 'его', 'ыми', 'ими', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ый', 'ий', 'ой', 'ую', 'юю', 'ых', 'их', 'ов', 'ев', 'ей', 'ам', 'ям', 'ах', 'ях', 'ом', 'ем', 'ия', 'ии', 'ию', 'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь'],
  en: ['ations', 'ation', 'ings', 'ing', 'ies', 'ed', 'es', 'ly', 's', 'e'],
};
export const isTajik = (s: string) => /[ғӣқӯҳҷҒӢҚӮҲҶ]/.test(s);
export function detectLang(t: string): Lang {
  const s = t.slice(0, 20000), cyr = (s.match(/[а-яё]/gi) || []).length, lat = (s.match(/[a-z]/gi) || []).length;
  if (lat > cyr) return 2;
  return (s.match(/[ғӣқӯҳҷ]/gi) || []).length > cyr * 0.01 ? 0 : 1;
}
const stems = new Map<string, string>();
export function stem(w: string): string {
  let r = stems.get(w); if (r) return r;
  const set = /^[a-z]/.test(w) ? SUF.en : (/[ғӣқӯҳҷ]/.test(w) || !/[щыьцэ]/.test(w) && lang0) ? SUF.tg : SUF.ru;
  r = w;
  for (const s of set) if (w.endsWith(s) && w.length - s.length >= 4) { r = w.slice(0, -s.length); break; }
  if (stems.size > 60000) stems.clear();
  stems.set(w, r); return r;
}
let lang0 = true;
export const setTextLang = (l: Lang) => { const n = l === 0; if (n !== lang0) { lang0 = n; stems.clear(); } };
export const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu) || [];
export const terms = (s: string) => words(s).filter(w => w.length > 2 && !SW.has(w) && !/^\d+$/.test(w)).map(stem);
const ABBR = /(?:^|[\s(«"])(?:\p{Lu}|с|г|т|м|н|в|ш|к|ҷ|д|е|р|п|др|пр|ст|рис|табл|см|мас|ғ|саҳ|ҷ|проф|акад|дот|номз|им|vol|no|pp|p|fig|al|etc|e\.g|i\.e|Dr|Mr|Ms)$/u;
export function sentences(text: string): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    const p = para.replace(/\s+/g, ' ').trim(); if (!p) continue;
    let st = 0; const re = /[.!?…]+[»”")\]]*\s+/g; let m: RegExpExecArray | null;
    while ((m = re.exec(p))) {
      const nx = p[re.lastIndex] || ''; const before = p.slice(st, m.index);
      if (!/[\p{Lu}\p{N}«"“(–—-]/u.test(nx)) continue;
      if (m[0][0] === '.' && (ABBR.test(before) || /(^|\s)\d{1,2}$/.test(before) && before.trim().length < 4)) continue;
      const s = p.slice(st, re.lastIndex).trim(); if (s) out.push(s); st = re.lastIndex;
    }
    const r = p.slice(st).trim(); if (r) out.push(r);
  }
  return out;
}
const goodSent = (s: string) => { if (!/[.!?…»”")\]]$/.test(s)) return false; const n = words(s).length; return n >= 6 && n <= 70 && /\p{L}{3}/u.test(s) && (s.match(/\d/g) || []).length < s.length * .25; };
export interface Sent { s: string; i: number; src: number; w: string[]; score: number }
export function rank(texts: string[], limit = 900): Sent[] {
  const all: Sent[] = []; const seen = new Set<string>();
  texts.forEach((t, src) => sentences(t).forEach(s => {
    if (!goodSent(s)) return; const k = s.toLowerCase().replace(/\W+/gu, ''); const kk = s.toLowerCase(); if (seen.has(kk)) return; seen.add(kk); void k;
    all.push({ s, i: all.length, src, w: [...new Set(terms(s))], score: 0 });
  }));
  // Барои матнҳои калон аввал интихоби сабук аз рӯйи басомад
  const df = new Map<string, number>(); all.forEach(x => x.w.forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  let cand = all;
  if (all.length > limit) {
    all.forEach(x => { x.score = x.w.reduce((a, w) => a + Math.log(1 + (df.get(w) || 0)), 0) / (6 + x.w.length); });
    cand = [...all].sort((a, b) => b.score - a.score).slice(0, limit).sort((a, b) => a.i - b.i);
  }
  const inv = new Map<string, number[]>(); cand.forEach((x, i) => x.w.forEach(w => { const a = inv.get(w); if (a) a.push(i); else inv.set(w, [i]); }));
  const n = cand.length; const edges: Map<number, number>[] = Array.from({ length: n }, () => new Map());
  for (const [w, l] of inv) { if (l.length > n * .4 && n > 10 || l.length > 150) continue; const idf = Math.log(1 + n / l.length); void w; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const v = idf; edges[l[a]].set(l[b], (edges[l[a]].get(l[b]) || 0) + v); edges[l[b]].set(l[a], (edges[l[b]].get(l[a]) || 0) + v); } }
  edges.forEach((e, i) => e.forEach((v, j) => e.set(j, v / (Math.log(2 + cand[i].w.length) + Math.log(2 + cand[j].w.length)))));
  const sum = edges.map(e => { let s = 0; e.forEach(v => s += v); return s; });
  let pr = new Array(n).fill(1);
  for (let it = 0; it < 20; it++) { const nx = new Array(n).fill(.15); edges.forEach((e, i) => e.forEach((v, j) => { nx[j] += .85 * pr[i] * v / sum[i]; })); pr = nx; }
  cand.forEach((x, i) => { x.score = pr[i]; });
  return cand;
}
export function summarize(texts: string[], count: number): Sent[] {
  const r = rank(texts); const top = [...r].sort((a, b) => b.score - a.score); const out: Sent[] = [];
  for (const x of top) { // Бе такрор
    if (out.length >= count) break;
    const set = new Set(x.w); if (out.some(y => y.w.filter(w => set.has(w)).length > .65 * Math.min(set.size, y.w.length))) continue; out.push(x);
  }
  return out.sort((a, b) => a.i - b.i);
}
export function shorten(text: string, ratio: number): string {
  const total = sentences(text).length; const keep = new Set(summarize([text], Math.max(1, Math.round(total * ratio))).map(x => x.s));
  return text.split(/\n/).map(l => /^(#|\||>|\d+\.\s|[-•]\s)/.test(l) || !l.trim() ? l : sentences(l).filter(s => keep.has(s)).join(' ')).filter((l, i, a) => l.trim() || a[i - 1]?.trim()).join('\n').trim();
}
export function keywords(text: string, n = 12): { w: string; c: number }[] {
  const f = new Map<string, { c: number; forms: Map<string, number> }>();
  for (const w of words(text)) { if (w.length < 4 || SW.has(w) || /\d/.test(w)) continue; const s = stem(w); let o = f.get(s); if (!o) f.set(s, o = { c: 0, forms: new Map() }); o.c++; o.forms.set(w, (o.forms.get(w) || 0) + 1); }
  return [...f.values()].sort((a, b) => b.c - a.c).slice(0, n).map(o => ({ c: o.c, w: [...o.forms].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0] }));
}
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s;
export function phrases(text: string, n = 8): string[] {
  const f = new Map<string, { t: string; c: number; len: number }>(); const df = new Map(keywords(text, 200).map(k => [stem(k.w), k.c]));
  for (const s of sentences(text)) for (const run of s.split(/[,;:()«»"“”.!?–—]/)) {
    const ws = run.match(/[\p{L}-]+/gu) || []; let cur: string[] = [];
    const flush = () => { for (let l = 2; l <= 3; l++) for (let i = 0; i + l <= cur.length; i++) { const g = cur.slice(i, i + l), k = g.map(x => stem(x.toLowerCase())).join(' '); const o = f.get(k); if (o) o.c++; else f.set(k, { t: g.join(' '), c: 1, len: l }); } cur = []; };
    for (const w of ws) if (SW.has(w.toLowerCase()) || w.length < 3) flush(); else cur.push(w); flush();
  }
  const sc = [...f.entries()].map(([k, o]) => ({ ...o, k, s: o.c * o.c * k.split(' ').reduce((a, w) => a + (df.get(w) || 0), 0) / o.len })).filter(o => o.c > 1).sort((a, b) => b.s - a.s);
  const out: string[] = [], used = new Set<string>();
  for (const o of sc) { const ks = o.k.split(' '); if (ks.filter(w => used.has(w)).length > ks.length / 2) continue; ks.forEach(w => used.add(w)); out.push(cap(trimEz(o.t))); if (out.length >= n) break; }
  if (out.length < n) for (const k of keywords(text, n * 2)) { if (out.length >= n) break; if (!used.has(stem(k.w))) { used.add(stem(k.w)); out.push(cap(trimEz(k.w))); } }
  return out;
}
// Изофаи охири ибораро (…и) мебардорад, то сарлавҳа пурра бошад
const trimEz = (s: string) => lang0 ? s.replace(/([бвгғдзклмнпрстфхҳҷчшқ])и$/u, '$1').replace(/ҳои$/, 'ҳо').replace(/ии$/, 'ӣ') : s;
export interface Passage { t: string; src: number; i: number; w: string[] }
export function passages(texts: string[]): Passage[] {
  const out: Passage[] = [];
  // Порча = то 4 ҷумла аз ҳамон абзас; сарлавҳаҳо (бе аломати охир) дохил намешаванд
  texts.forEach((t, src) => { for (const para of t.split(/\n+/)) { const ss = sentences(para).filter(s => words(s).length >= 4 && /[.!?…»”")\]]$/.test(s)); for (let i = 0; i < ss.length;) { const left = ss.length - i, n = left === 5 ? 5 : Math.min(4, left); const p = ss.slice(i, i + n).join(' '); i += n; out.push({ t: p, src, i: out.length, w: terms(p) }); } } });
  return out;
}
export function search(ps: Passage[], q: string, n = 5): (Passage & { score: number })[] {
  const qs = [...new Set(terms(q))]; if (!qs.length) return [];
  const N = ps.length, avg = ps.reduce((a, p) => a + p.w.length, 0) / (N || 1);
  const idf = qs.map(x => { const d = ps.filter(p => p.w.includes(x)).length; return Math.log(1 + (N - d + .5) / (d + .5)); });
  return ps.map(p => ({ ...p, score: qs.reduce((a, x, k) => { const f = p.w.filter(w => w === x).length; return a + idf[k] * f * 2.2 / (f + 1.2 * (.25 + .75 * p.w.length / avg)); }, 0) }))
    .filter(p => p.score > 0).sort((a, b) => b.score - a.score).slice(0, n);
}
// Ҷумлаҳои дақиқ ба саволи корбар
export function answer(texts: string[], q: string, n = 4): { s: string; src: number }[] {
  const qs = new Set(terms(q)); const hits = search(passages(texts), q, 6); const ss: { s: string; src: number; v: number }[] = [];
  hits.forEach((h, r) => sentences(h.t).forEach(s => { const v = terms(s).filter(w => qs.has(w)).length; if (v) ss.push({ s, src: h.src, v: v * 2 - r * .3 }); }));
  const seen = new Set<string>(); return ss.sort((a, b) => b.v - a.v).filter(x => !seen.has(x.s) && seen.add(x.s)).slice(0, n);
}
export interface Def { term: string; def: string; full: string; src: number }
export function definitions(texts: string[], max = 60): Def[] {
  const out: Def[] = [], seen = new Set<string>();
  texts.forEach((t, src) => sentences(t).forEach(s => {
    const m = s.match(/^([\p{Lu}][\p{L}\p{N}\s«»()-]{2,70}?)\s*(?:[–—-]\s+(?:ин\s+|это\s+|бу\s+)?|\s(?:ин|гуфта|номида мешавад)\s|\s(?:это|называется|является)\s|\s(?:is|are|refers to|means)\s(?:an?\s|the\s)?)(.{25,420})$/u);
    if (!m) return; const term = m[1].trim(); const wc = words(term); if (wc.length > 6 || !wc.some(w => !SW.has(w) && w.length > 3)) return; if (/^(ин|он|это|this|it|that|there|они|онҳо)$/i.test(wc[0] || '')) return;
    const k = wc.join(' '); if (seen.has(k)) return; seen.add(k); out.push({ term: term.replace(/\s+/g, ' '), def: m[2].trim(), full: s, src });
  }));
  return out.slice(0, max);
}
function rnd(seed: number) { let s = seed % 2147483647 || 7; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const shuffle = <X,>(a: X[], r: () => number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export interface Quiz { q: string; opts: string[]; ok: number }
export function quiz(texts: string[], n: number, lang: Lang): Quiz[] {
  const r = rnd(texts.join('').length + n), out: Quiz[] = []; const clip = (s: string) => { const w = s.split(' '); return w.length > 22 ? w.slice(0, 22).join(' ') + '…' : s.replace(/\.$/, ''); };
  const defs = definitions(texts, 80);
  if (defs.length >= 4) for (const d of shuffle(defs, r).slice(0, Math.ceil(n / 2))) {
    const wrong = shuffle(defs.filter(x => x.term !== d.term), r).slice(0, 3).map(x => clip(x.def)); const opts = shuffle([clip(d.def), ...wrong], r);
    out.push({ q: [`«${d.term}» чист?`, `Что такое «${d.term}»?`, `What is “${d.term}”?`][lang], opts, ok: opts.indexOf(clip(d.def)) });
  }
  const kw = keywords(texts.join('\n'), 60).filter(k => k.w.length > 4).map(k => k.w); const ks = new Map(kw.map(k => [stem(k), k]));
  for (const x of summarize(texts, n * 3)) {
    if (out.length >= n) break;
    const cand = (x.s.match(/[\p{L}-]{5,}/gu) || []).filter(w => ks.has(stem(w.toLowerCase()))); if (!cand.length) continue;
    const w = cand[Math.floor(r() * cand.length)] as string, st = stem(w.toLowerCase()); const suf = w.toLowerCase().slice(st.length);
    const pool = kw.filter(k => stem(k) !== st && stem(k) + suf !== w.toLowerCase()); if (pool.length < 3) break;
    const wr = shuffle(pool, r).sort((a, b) => Math.abs(a.length - w.length) - Math.abs(b.length - w.length)).slice(0, 8); const three = shuffle(wr, r).slice(0, 3);
    const opts = shuffle([w.toLowerCase(), ...three], r);
    out.push({ q: x.s.replace(w, '________'), opts, ok: opts.indexOf(w.toLowerCase()) });
  }
  return shuffle(out, r).slice(0, n);
}
export function stats(t: string) { const w = words(t); return { chars: t.length, words: w.length, sents: sentences(t).length, paras: t.split(/\n+/).filter(x => x.trim()).length, uniq: new Set(w.map(stem)).size, mins: Math.max(1, Math.round(w.length / 180)) }; }
