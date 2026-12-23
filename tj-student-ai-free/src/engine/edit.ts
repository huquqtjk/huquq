// Таҳрири матн бо қоидаҳо ва луғат (бе AI)
import type { Lang } from '../types';
import { keywords, phrases, sentences, summarize, words, search, passages, setTextLang } from './text';
import { TERMS } from '../data/terms';
import { INSTITUTIONS } from '../data/institutions';
export interface Fix { from: string; to: string[]; count: number; kind: 'letter' | 'word' | 'punct' | 'double' | 'style' | 'dict'; on: boolean }
// Ҳуруфи кӯҳнаи «Times New Roman Tj»: рамзҳои бегона ба ҷойи ҳарфҳои тоҷикӣ
const OLD: Record<string, string> = { 'ќ': 'қ', 'Ќ': 'Қ', 'њ': 'ҳ', 'Њ': 'Ҳ', 'љ': 'ҷ', 'Љ': 'Ҷ', 'ѓ': 'ғ', 'Ѓ': 'Ғ', 'ў': 'ӯ', 'Ў': 'Ӯ', 'ї': 'ӣ', 'Ї': 'Ӣ', 'ҝ': 'қ', 'Ҝ': 'Қ', 'ҹ': 'ҷ', 'Ҹ': 'Ҷ', 'ӱ': 'ӯ', 'Ӱ': 'Ӯ', 'ӥ': 'ӣ', 'Ӥ': 'Ӣ' };
const OLDRE = /[ќЌњЊљЉѓЃўЎїЇҝҜҹҸӱӰӥӤ]/g;
export const hasOldFont = (t: string) => (t.match(OLDRE) || []).length > 3;
export const fixOldFont = (t: string) => t.normalize('NFC').replace(OLDRE, c => OLD[c] || c);
const WL = `тоҷик тоҷикистон тоҷикӣ ҷумҳурӣ ҷумҳурият ҷумҳуриявӣ ҳуқуқ ҳуқуқӣ ҳуқуқшинос қонун қонунӣ қонуният қонунгузорӣ қарор қабул қабули қадам қадим қадр қалам қасд қатъӣ қатор қимат қисм қисмат қиём қобилият қоида қудрат қувва қурбонӣ қуръон аҳамият аҳаммият аҳолӣ аҳвол асоснок таҳсил таҳсилот таҳқиқ таҳқиқот таҳлил таҳлилӣ таҳия таҳрир таъриф донишҷӯ донишгоҳ донишкада коллеҷ омӯзиш омӯзгор омӯзгорӣ омӯхтан муҳим муҳит муҳандис муҳандисӣ муҳаррик муҳлат муҳокима муҳаббат мутахассис муқаддима муқоиса муқаррар мувофиқ мувофиқат мавҷуд мавқеъ мавзӯъ мавзӯи маҳсул маҳсулот маҳаллӣ маҳорат маҷмӯъ маҷмӯа маҷлис маъно ҳаёт ҳаётӣ ҳайвон ҳақ ҳақиқат ҳақиқӣ ҳаракат ҳарорат ҳарф ҳифз ҳисоб ҳисобот ҳисса ҳолат ҳосил ҳосилхезӣ ҳудуд ҳуҷайра ҳуҷҷат ҳукумат ҳунар ҳунармандӣ ҳамкорӣ ҳамаҷониба ҳамеша ҳамон ҳамин ҳамчун ҳангом ҳатман ҳатмӣ ҳаҷм ҷавоб ҷавон ҷавонон ҷаҳон ҷаҳонӣ ҷамъ ҷамъият ҷамъиятӣ ҷанг ҷараён ҷиҳат ҷиноят ҷиноӣ ҷисм ҷисмонӣ ҷомеа ҷой ҷойгир ҷорӣ ҷузъ ҷумла ҷустуҷӯ ҷадвал иқтисод иқтисодӣ иқтисодиёт иқтидор истеҳсол истеҳсолот истиқлол истиқлолият истиқболи иҷро иҷроиш иҷозат иҷтимоӣ илмӣ илҳом инсонӣ интихоб арҷ арзёбӣ ақида ақл асосӣ асрҳо амалӣ амният аввалин аниқ алоқа алоқаманд бақайдгирӣ баҳо баҳогузорӣ баҳр баҳс баҳор беҳтар беҳтарин беҳдошт бозорӣ бузургтарин вақт вазъият воқеа воқеӣ воситаҳо давлатӣ дақиқ дақиқа дараҷа дастгоҳ дастовард дарозмуддат деҳа деҳқон деҳқонӣ дӯст дӯстӣ гурӯҳ гӯянд гӯё ғайр ғалаба ғизо ғояҳо ғайридавлатӣ зарурӣ зеҳн зеҳнӣ зироатӣ кишоварзӣ кӯдак кӯҳ кӯҳӣ кӯмак кӯтоҳ кӯчак корҳо китобҳо кашфиёт қишлоқ қитъа лоиҳа лаҳза минтақа минтақавӣ миқдор мисоли моҳият моҳ навъ назарӣ назариявӣ намояндагӣ натиҷа нақш нақша нақлиёт нақлиётӣ нуқта нуфӯз ноҳия оҳан оҳанг оқибат паҳн паҳлӯ пажӯҳиш пешрафта пешниҳод пӯшидан рақам рақамӣ рақобат раҳбар раҳбарӣ равшанӣ робита роҳ роҳбар роҳбарӣ роҳҳо рӯз рӯзгор рӯзнома рӯй рӯйхат рӯҳ рӯҳӣ рӯдакӣ руҳонӣ саҳифа саҳм саноатӣ сиёсӣ сиҳат сиҳатӣ соҳа соҳиб соҳибкор соҳибкорӣ соҳибистиқлол соҳибистиқлолӣ сулҳ суҳбат сӯхтан суғурта соҳилӣ тавсиф тағйир тағйирот тарҳ тарҷума таваҷҷуҳ таҷриба таҷрибавӣ таҷрибаомӯзӣ тиҷорат тиҷоратӣ тоҷ тақвият тақозо тақсим таълимӣ танқидӣ тӯл тӯлонӣ унсурҳо усулҳо фароҳам фаъолият фаҳмиш фаҳмидан фарҳанг фарҳангӣ факултетҳо феҳрист фурӯш фурӯзон хоҷагӣ хоҳиш хориҷ хориҷӣ хонандаҳо хулосаҳо шаҳр шаҳрванд шаҳрвандӣ шаҳраки шиносоӣ эҳтиёҷ эҳтиром эҳтимол эҳё эътиқод эҷод эҷодӣ эҷодиёт ҳаммаъно инчунин муосир ҳуҷум ҳамзамон ҳамроҳ ҳаво қаблӣ қайд қаҳрамон қавӣ қомус қофила қуллаҳо қурб ғайриқонунӣ ҷуғрофӣ ҷуғрофия ҷонибдорӣ ҷазо ҷарима ҷавобгарӣ ҷалб ҷудо ҷуфт ҳуҷра мӯҳтаво муҳтаво мӯҷиза ҳуқуқвайронкунӣ уҳда уҳдадорӣ уҳдадор ҷой ҳомила ҳазф ҳозир ҳозира ҳар ҳам ҳама ҳеҷ ҳатто ӯ чӣ низоми тараққӣ тараққиёт пурзӯр зӯр ҷӯй ҷӯра муҳофизат муҳофиза ҳавасмандӣ истифодабарӣ давлатдорӣ идоракунӣ банақшагирӣ сармоягузорӣ шуғл шуғли машғулият машғул мақола мақолаи мақом мақомот мақсад мақсади мақсаднок таъиноти воқеият қатъномаи эълон арзиш мафҳум мафҳуми шеър шоирӣ адабиётшиносӣ забоншиносӣ таърихӣ ҷолиб ҷозиба чаҳор чаҳорум даҳ даҳсола аҳд паҳно сатҳ сатҳи суръат ҳаракати шуҳрат шуҳратёр ҷиддӣ ҷиддият бӯҳрон бӯй мӯй пӯст`.split(/\s+/);
const FOLD: Record<string, string> = { 'қ': 'к', 'ғ': 'г', 'ҳ': 'х', 'ҷ': 'ч', 'ӯ': 'у', 'ӣ': 'и' };
const fold = (w: string) => w.replace(/[қғҳҷӯӣ]/g, c => FOLD[c]);
const PLAIN = new Set('кор корхо хар хам чи чиз чор хол хок хун хона ход хуб хуш чашм кам канда каме кард карда гап гург гирд гуш кор кул кун кад кадр кадри чан чон уро у и роз руз мух мир кист касб касбӣ чист тар таълими илми забони мардуми соли шахси химия химияи химиявӣ хоби холи тахт тахта бахр бахс рух рухи чунин'.split(' '));
const SUFX = ['', 'и', 'ҳо', 'ҳои', 'ҳоро', 'ҳоеро', 'ҳое', 'ро', 'у', 'ю', 'ву', 'е', 'ест', 'аш', 'ашон', 'ҳояш', 'ҳояшон', 'он', 'они', 'онро', 'ии', 'гӣ', 'анд', 'аст', 'ам', 'тар', 'тарин', 'ию', 'нок', 'гӣ', 'гузорӣ', 'ӣ', 'ён', 'ёни', 'ёнро', 'ёне'];
let MAP: Map<string, Set<string>> | null = null; let OK: Set<string> | null = null;
function build() {
  if (MAP) return; MAP = new Map(); OK = new Set(PLAIN);
  const all = new Set(WL); [...TERMS.map(t => t[0]), ...INSTITUTIONS.map(i => i.name)].forEach(s => words(s).forEach(w => all.add(w)));
  const put = (x: string) => { OK!.add(x); const f = fold(x); if (f !== x) { const o = MAP!.get(f); o ? o.add(x) : MAP!.set(f, new Set([x])); } };
  for (const w of all) for (const s of SUFX) {
    if (/ӣ$/.test(w)) { if (/^(ии|гӣ|ӣ|ён.*|у|е|он.*|нок|гузорӣ)$/.test(s)) continue; put(s ? w.slice(0, -1) + 'и' + s : w); }
    else if (/ён|ёни|ёнро|ёне/.test(s)) { if (/ӯ$/.test(w)) put(w + s); }
    else if (/[аояеӯ]$/.test(w)) { if (!/^(у|ии|он.*|ӣ|е|ест)$/.test(s)) put(w + s); } else if (s !== 'ии' && s !== 'гӣ' && s !== 'ю') put(w + s);
  }
}
const LAT: Record<string, string> = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' };
const matchCase = (a: string, b: string) => a === a.toUpperCase() && a.length > 1 ? b.toUpperCase() : a[0] === a[0].toUpperCase() ? b[0].toUpperCase() + b.slice(1) : b;
export function spellTajik(t: string): Fix[] {
  build(); const m = new Map<string, Fix>(); const add = (from: string, to: string[], kind: Fix['kind'], on = true) => { const o = m.get(kind + from); if (o) o.count++; else m.set(kind + from, { from, to, kind, count: 1, on }); };
  for (const x of t.match(/[\p{L}]+(?:-[\p{L}]+)*/gu) || []) {
    if (OLDRE.test(x)) { OLDRE.lastIndex = 0; add(x, [fixOldFont(x)], 'letter'); continue; } OLDRE.lastIndex = 0;
    if (/[а-яёғӣқӯҳҷ]/i.test(x) && /[a-z]/i.test(x)) { const y = x.replace(/[a-zA-Z]/g, c => LAT[c] || c); if (!/[a-z]/i.test(y)) { add(x, [y], 'letter'); continue; } }
    const l = x.toLowerCase(); if (OK!.has(l) || l.length < 3) continue; const s = MAP!.get(l) || (/[қғҳҷӯӣ]/.test(l) ? MAP!.get(fold(l)) : undefined); if (!s || s.has(l)) continue;
    // «…и» (изофа) ё «…ӣ» (сифат): аз рӯйи калимаи баъдина
    const i = t.indexOf(x), aft = t.slice(i + x.length, i + x.length + 14); const adj = /^(\s*[.,;:!?)»]|\s+(?:ва|ё|аст|мебошад|буд|шуд|дорад|дар|ба|аз)(?![\p{L}])|\s*$)/u.test(aft);
    const opts = [...s].map(o => matchCase(x, o)).sort((p, q) => (Number(/ӣ$/i.test(q)) - Number(/ӣ$/i.test(p))) * (adj ? 1 : -1) || p.length - q.length); const twin = opts.length === 2 && opts[0].slice(0, -1) === opts[1].slice(0, -1); add(x, opts, 'word', opts.length === 1 || twin);
  }
  return [...m.values()];
}
export function punct(t: string, lang: Lang): Fix[] {
  const f: Fix[] = []; const add = (re: RegExp, label: string, to: string, kind: Fix['kind'] = 'punct') => { const c = (t.match(re) || []).length; if (c) f.push({ from: label, to: [to], count: c, kind, on: true }); };
  add(/(?<=\S)[ \t]{2,}(?=\S)/g, '␣␣', '␣'); add(/[ \t]+(?=[,.;:!?…](?:\s|$))/gm, '␣,', ','); add(/(?<=\p{L}[,;:!?])(?=\p{L})/gu, ',а', ', а'); add(/(?<=\s)-(?=\s)/g, ' - ', ' – ');
  if (lang < 2) add(/"([^"\n]+)"/g, '"…"', '«…»'); add(/\.{3}/g, '...', '…'); add(/(?<![\p{L}])(\p{L}{2,})\s+\1(?![\p{L}])/giu, P3(lang, 'калимаи такрорӣ', 'повтор слова', 'repeated word'), '1×', 'double');
  return f;
}
const P3 = (l: Lang, a: string, b: string, c: string) => [a, b, c][l];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function applyFixes(t: string, fixes: { f: Fix; to: string }[]): string {
  let r = t;
  for (const { f, to } of fixes) {
    if (f.kind === 'punct' || f.kind === 'double') {
      if (f.from === '␣␣') r = r.replace(/(?<=\S)[ \t]{2,}(?=\S)/g, ' '); else if (f.from === '␣,') r = r.replace(/[ \t]+(?=[,.;:!?…](?:\s|$))/gm, ''); else if (f.from === ',а') r = r.replace(/(?<=\p{L}[,;:!?])(?=\p{L})/gu, ' ');
      else if (f.from === ' - ') r = r.replace(/(?<=\S\s)-(?=\s)/g, '–'); else if (f.from === '"…"') r = r.replace(/"([^"\n]+)"/g, '«$1»'); else if (f.from === '...') r = r.replace(/\.{3}/g, '…'); else r = r.replace(/(?<![\p{L}])(\p{L}{2,})\s+\1(?![\p{L}])/giu, '$1');
    } else r = r.replace(new RegExp(`(?<![\\p{L}])${esc(f.from)}(?![\\p{L}])`, 'gu'), () => to);
  } return r;
}
// Калимаву ибораҳои гуфтугӯӣ → услуби илмӣ
const STYLE: Record<Lang, [string, string][]> = {
  0: [['ман фикр мекунам, ки', 'ба андешаи муаллиф,'], ['ман фикр мекунам', 'ба андешаи муаллиф'], ['ба фикри ман', 'ба андешаи муаллиф'], ['ба назари ман', 'ба андешаи муаллиф'], ['хеле бисёр', 'ба миқдори зиёд'], ['бисёр хуб', 'самаранок'], ['ҳар хел', 'гуногун'], ['калон-калон', 'бузург'], ['гап мезанем', 'баррасӣ менамоем'], ['гап мезанад', 'баён менамояд'], ['нишон медиҳад ки', 'нишон медиҳад, ки'], ['дида мебароем', 'баррасӣ менамоем'], ['дида баромадем', 'баррасӣ намудем'], ['ҳозир', 'дар айни замон'], ['ягон хел', 'ягон гуна'], ['барои ҳамин', 'бинобар ин'], ['барои ҳамин ҳам', 'аз ин рӯ'], ['дар охир', 'дар хотима'], ['зуд-зуд', 'мунтазам'], ['кор мекунад', 'амал мекунад']],
  1: [['я думаю, что', 'по мнению автора,'], ['я считаю, что', 'по мнению автора,'], ['я думаю', 'по мнению автора'], ['я считаю', 'по мнению автора'], ['мне кажется', 'представляется'], ['очень много', 'значительное количество'], ['очень важный', 'важный'], ['куча', 'множество'], ['сейчас', 'в настоящее время'], ['поэтому', 'в связи с этим'], ['в общем', 'в целом'], ['делать вывод', 'сделать вывод'], ['на сегодняшний день', 'в настоящее время'], ['благодаря тому что', 'благодаря тому, что'], ['хороший', 'эффективный'], ['плохой', 'неэффективный']],
  2: [["don't", 'do not'], ["doesn't", 'does not'], ["can't", 'cannot'], ["isn't", 'is not'], ["aren't", 'are not'], ["it's", 'it is'], ['a lot of', 'many'], ['lots of', 'many'], ['i think', 'it can be argued'], ['really', 'indeed'], ['get better', 'improve'], ['big', 'substantial'], ['so', 'therefore'], ['kids', 'children']] };
export function style(t: string, lang: Lang): { fixes: Fix[]; long: string[]; rep: string[] } {
  const fixes = STYLE[lang].map(([a, b]) => { const c = (t.match(new RegExp(`(?<![\\p{L}])${esc(a)}(?![\\p{L}])`, 'giu')) || []); return { a, b, c }; }).filter(x => x.c.length).flatMap(({ b, c }) => [...new Set(c)].map(v => ({ from: v, to: [matchCase(v, b)], count: c.filter(z => z === v).length, kind: 'style' as const, on: v.toLowerCase() !== 'so' && !/^(хороший|плохой|ҳозир)$/i.test(v) })));
  const long = sentences(t).filter(s => words(s).length > 35).slice(0, 10); const rep: string[] = [];
  for (const p of t.split('\n')) { const k = keywords(p, 2); if (k[0]?.c >= 5 && words(p).length < 140) rep.push(`${k[0].w} × ${k[0].c}`); }
  return { fixes, long, rep: [...new Set(rep)].slice(0, 8) };
}
export function expand(section: string, sources: { name: string; text: string }[], lang: Lang, whole: string): { text: string; src: number }[] {
  setTextLang(lang); const have = new Set(sentences(whole).map(s => s.toLowerCase())); const q = keywords(section, 10).map(k => k.w).join(' ');
  const out: { text: string; src: number }[] = [];
  for (const h of search(passages(sources.map(s => s.text)), q, 12)) { const s = sentences(h.t).filter(x => !have.has(x.replace(/\s*\[\d+\]$/, '').toLowerCase())); if (s.length) out.push({ text: s.join(' '), src: h.src }); if (out.length >= 5) break; }
  return out;
}
export function addHeadings(t: string, lang: Lang): string {
  setTextLang(lang); const ps = t.split(/\n{1,}/).map(x => x.trim()).filter(Boolean); if (ps.some(p => p.startsWith('# '))) return t; const g = Math.max(2, Math.ceil(ps.length / Math.min(6, Math.max(2, Math.ceil(words(t).length / 220))))); const out: string[] = []; const used = new Set<string>();
  for (let i = 0; i < ps.length; i += g) { const part = ps.slice(i, i + g); const h = phrases(part.join('\n'), 4).find(x => !used.has(x)); if (h) { used.add(h); out.push(`# ${h}`); } out.push(...part); }
  return out.join('\n\n');
}
export function restructure(t: string, lang: Lang): string {
  const lines = t.replace(/\n{3,}/g, '\n\n').split('\n').flatMap(l => {
    if (/^(#|\||>|- |\d+\. )/.test(l) || !l.trim()) return [l]; const ss = sentences(l); if (ss.length <= 7) return [l]; const o: string[] = []; for (let i = 0; i < ss.length; i += 4) { const tail = ss.length - i; if (tail < 6 && tail > 4) { o.push(ss.slice(i).join(' ')); break; } o.push(ss.slice(i, i + 4).join(' '), ''); } return o;
  }).join('\n');
  // Тартиби бобҳо: муқаддима – қисми асосӣ – хулоса – адабиёт
  const parts = lines.split(/\n(?=# )/); const rk = (s: string) => /^# .*(муқаддима|введение|introduction|вступление|фишурда|аннотация|abstract)/i.test(s) ? 0 : /^# .*(рӯйхати адабиёт|список литературы|references|адабиёт$)/im.test(s.split('\n')[0]) ? 3 : /^# .*(замима|приложени|appendi)/i.test(s) ? 4 : /^# .*(хулоса|заключение|conclusion)/i.test(s) ? 2 : 1; void lang;
  return parts.map((p, i) => ({ p, i, r: p.startsWith('# ') ? rk(p) : -1 })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.p.trim()).join('\n\n');
}
export function makeSummary(t: string, lang: Lang): string { setTextLang(lang); return `# ${P3(lang, 'Хулоса', 'Заключение', 'Conclusion')}\n\n` + summarize([t.replace(/^#.*$/gm, '').replace(/\[✎[^\]]*\]/g, '')], 5).map(x => `- ${x.s}`).join('\n'); }
export interface Ref { kind: 'book' | 'article' | 'web' | 'law'; author: string; title: string; place: string; pub: string; year: string; pages: string; url: string }
export function fmtRef(r: Ref, lang: Lang): string {
  const d = (s: string) => s.trim().replace(/[.,;]+$/, ''); const a = r.author ? d(r.author).replace(/(\p{Lu})$/u, '$1.') + ' ' : ''; const pg = r.pages ? P3(lang, 'с.', 'с.', 'p.') : ''; const today = new Date().toLocaleDateString('ru-RU');
  if (r.kind === 'article') return `${a}${d(r.title)} // ${d(r.pub)}. – ${r.year}. – ${P3(lang, 'С.', 'С.', 'P.')} ${r.pages || '…'}.`;
  if (r.kind === 'web') return `${a}${d(r.title)} [${P3(lang, 'Захираи электронӣ', 'Электронный ресурс', 'Electronic resource')}]. – URL: ${r.url} (${P3(lang, 'санаи муроҷиат', 'дата обращения', 'accessed')}: ${today}).`;
  if (r.kind === 'law') return `${d(r.title)}${r.pub ? ' // ' + d(r.pub) : ''}. – ${r.place ? d(r.place) + ', ' : ''}${r.year}.`;
  return `${a}${d(r.title)}. – ${r.place ? d(r.place) : ''}${r.pub ? ': ' + d(r.pub) : ''}, ${r.year}.${pg ? ` – ${r.pages} ${pg}` : ''}`;
}
const BIBH = /^# .*(рӯйхати адабиёт|список литературы|references|адабиёт|литература)\s*$/im;
export function addRef(t: string, line: string, lang: Lang): string {
  const m = t.match(BIBH); if (!m) return `${t.trimEnd()}\n\n# ${P3(lang, 'Рӯйхати адабиёт', 'Список литературы', 'References')}\n\n1. ${line}\n`;
  const st = m.index! + m[0].length; const nx = t.slice(st).search(/\n# /); const en = nx < 0 ? t.length : st + nx; const items = t.slice(st, en).split('\n').map(x => x.replace(/^\d+\.\s*/, '').trim()).filter(x => x && !/^\[✎/.test(x)); items.push(line);
  return `${t.slice(0, st)}\n\n${items.map((x, i) => `${i + 1}. ${x}`).join('\n\n')}\n${t.slice(en)}`;
}
export function sortRefs(t: string): string { // Рақамҳои иқтибос [n] низ мувофиқан иваз мешаванд
  const m = t.match(BIBH); if (!m) return t; const st = m.index! + m[0].length; const nx = t.slice(st).search(/\n# /); const en = nx < 0 ? t.length : st + nx;
  const items = t.slice(st, en).split('\n').map(x => x.replace(/^\d+\.\s*/, '').trim()).filter(Boolean); const cyr = (s: string) => /^[^\p{L}]*[а-яёғӣқӯҳҷ]/iu.test(s) ? 0 : 1; const ord = items.map((x, i) => ({ x, i })).sort((a, b) => cyr(a.x) - cyr(b.x) || a.x.localeCompare(b.x, 'ru')); const mp = new Map(ord.map((o, n) => [o.i + 1, n + 1]));
  const re = (s: string) => s.replace(/\[(\d+)((?:,\s*(?:с|саҳ|стр|p)\.?\s*[\d–-]+)?)\]/g, (z, n, r) => mp.has(+n) ? `[${mp.get(+n)}${r}]` : z);
  return re(t.slice(0, st)) + '\n\n' + ord.map((o, i) => `${i + 1}. ${o.x}`).join('\n\n') + '\n' + re(t.slice(en));
}
