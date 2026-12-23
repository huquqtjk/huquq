import type { Doc, Lang, Origin, TitleInfo } from '../types';
import { typeOf, type Sec } from './templates';
import { answer, definitions, keywords, passages, phrases, quiz, search, sentences, setTextLang, summarize, terms, words } from './text';
import { lawReport } from './law';
export interface Source { name: string; text: string; cite?: string }
export interface GenOpts { type: string; lang: Lang; topic: string; plan: string[]; sources: Source[]; pages: number; count: number }
export const PH = /\[✎[^\]]*\]/g; // ҷойҳое, ки корбар бояд пур кунад
export const ph = (s: string) => `[✎ ${s}]`;
const P = (l: Lang, ...a: [string, string, string]) => a[l];
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s;
const noDot = (s: string) => s.replace(/[.\s]+$/, '');
export const DEFPLAN = (l: Lang, topic: string, course: boolean): string[] => course ? [
  P(l, 'Асосҳои назариявии мавзӯъ', 'Теоретические основы темы', 'Theoretical foundations'), P(l, 'Таҳлили ҳолати кунунӣ', 'Анализ современного состояния', 'Analysis of the current state'), P(l, 'Роҳҳои такмил ва пешниҳодҳо', 'Пути совершенствования и предложения', 'Ways to improve and proposals')]
  : [P(l, 'Мафҳум ва моҳияти мавзӯъ', 'Понятие и сущность темы', 'Concept and essence'), P(l, 'Хусусиятҳои асосӣ', 'Основные особенности', 'Main features'), P(l, 'Аҳаммияти амалӣ', 'Практическое значение', 'Practical significance')].map(x => x + (topic ? '' : ''));
export function makePlan(o: GenOpts): string[] {
  if (o.plan.length) return o.plan;
  if (o.sources.length) { const n = o.pages >= 20 ? 4 : o.pages >= 8 ? 3 : 2; const p = phrases(o.sources.map(s => s.text).join('\n'), n); if (p.length >= 2) return p; }
  return DEFPLAN(o.lang, o.topic, o.type === 'course');
}
export function build(o: GenOpts): { content: string; origins: Origin[] } {
  const L = o.lang, ty = typeOf(o.type), texts = o.sources.map(s => s.text); setTextLang(L);
  const has = texts.some(t => words(t).length > 30); const plan = makePlan(o), out: string[] = []; const org = new Set<Origin>(['template']);
  const used = new Set<string>(); const cite = (src: number) => o.sources.length ? ` [${src + 1}]` : '';
  const ps = has ? passages(texts) : [];
  const budget = Math.max(8, Math.round((o.pages || 5) * 11)); // тақрибан 11 ҷумла дар як саҳифаи A4
  const take = (s: string) => { const k = s.toLowerCase(); if (used.has(k)) return false; used.add(k); return true; };
  const paraFor = (q: string, n: number): string[] => {
    if (!has) return []; const res: string[] = []; const tq = o.topic + ' ' + q;
    let hits = search(ps, q, n * 2); if (hits.length < n) hits = [...hits, ...search(ps, tq, n * 3)];
    const chosen: typeof hits = []; for (const h of hits) { if (chosen.length >= n) break; if (chosen.some(c => c.i === h.i)) continue; chosen.push(h); }
    chosen.sort((a, b) => a.i - b.i).forEach(h => { const ss = sentences(h.t).filter(take); if (ss.length) { res.push(ss.join(' ') + cite(h.src)); } }); if (res.length) org.add('source'); return res;
  };
  const sec = (s: Sec) => {
    out.push(`# ${s.t[L]}`);
    if (s.k === 'intro') {
      if (o.topic) out.push(P(L, `Мавзӯи «${o.topic}» дар ин кор дар асоси адабиёти илмӣ ва таълимӣ баррасӣ карда мешавад.`, `В настоящей работе тема «${o.topic}» рассматривается на основе научной и учебной литературы.`, `This paper examines the topic “${o.topic}” on the basis of scientific and educational literature.`));
      paraFor(P(L, 'муҳим аҳаммият нақш', 'актуальность важность роль', 'importance relevance role'), 1).forEach(x => out.push(x));
      out.push(ph(P(L, 'Мубрамии мавзӯъ: чаро ин масъала имрӯз муҳим аст?', 'Актуальность: почему этот вопрос важен сегодня?', 'Relevance: why does this matter today?')));
      out.push(P(L, `Мақсади кор омӯхтани мавзӯи «${o.topic}» ва муайян намудани ҷанбаҳои асосии он мебошад.`, `Цель работы – изучить тему «${o.topic}» и определить её основные аспекты.`, `The aim of the paper is to study “${o.topic}” and to identify its main aspects.`));
      out.push(P(L, 'Барои расидан ба ин мақсад вазифаҳои зерин гузошта шудаанд:', 'Для достижения этой цели поставлены следующие задачи:', 'To reach this aim, the following objectives are set:'));
      (ty.secs.some(x => x.k === 'body') ? plan : ty.secs.filter(x => ['cue', 'laws', 'stages'].includes(x.k)).map(x => x.t[L])).forEach(p => out.push(`- ${P(L, 'баррасии масъалаи', 'рассмотреть вопрос', 'to examine the question of')} «${noDot(p)}»;`));
      out.push(`- ${P(L, 'ҷамъбасти натиҷаҳо ва баровардани хулоса.', 'обобщить результаты и сделать выводы.', 'to sum up the results and draw conclusions.')}`);
    } else if (s.k === 'body') {
      const multi = ty.plan; const pl = multi ? plan : [o.topic || s.t[L]]; const nsent = Math.max(2, Math.round(budget * .8 / pl.length / 3));
      if (multi) out.pop();
      const alloc = has && multi ? distribute(ps, pl.map(x => x + (o.type === 'course' ? '' : '')), o.topic, nsent) : null;
      const num = ['course', 'referat', 'kmd', 'lecture'].includes(o.type);
      pl.forEach((p, i) => { let got = false;
        if (multi) out.push(`# ${num ? (o.type === 'course' ? P(L, `Боби ${i + 1}. `, `Глава ${i + 1}. `, `Chapter ${i + 1}. `) : `${i + 1}. `) : ''}${cap(noDot(p))}`);
        if (o.type === 'course') {
          const subs = has ? phrases(search(ps, p, 25).map(x => x.t).join('\n'), 3).filter(x => x.toLowerCase() !== p.toLowerCase()).slice(0, 2) : [];
          const two = subs.length === 2 ? subs : [P(L, 'Мафҳумҳо ва равишҳои асосӣ', 'Основные понятия и подходы', 'Key concepts and approaches'), P(L, 'Таҳлил ва мисолҳо', 'Анализ и примеры', 'Analysis and examples')];
          const mine = alloc ? alloc[i] : [], sub = mine.length > 1 ? distribute(mine, two, '', 99) : [mine, []];
          two.forEach((q, j) => { out.push(`## ${i + 1}.${j + 1}. ${cap(q)}`); const r = sub[j].map(h => { const ss = sentences(h.t).filter(take); return ss.length ? ss.join(' ') + cite(h.src) : ''; }).filter(Boolean); if (r.length) { org.add('source'); got = true; } r.length ? out.push(...r) : out.push(ph(BODYG(L, q))); });
        } else { const r = alloc ? alloc[i].map(h => { const ss = sentences(h.t).filter(take); return ss.length ? ss.join(' ') + cite(h.src) : ''; }).filter(Boolean) : paraFor(p, nsent); if (r.length) { org.add('source'); got = true; } r.length ? out.push(...r) : out.push(ph(multi ? BODYG(L, p) : s.g[L])); }
        if (got) out.push(ph(P(L, 'Матни боло аз манбаъ гирифта шудааст: онро бо калимаҳои худ баён кунед ва таҳлили худро илова намоед', 'Текст выше взят из источника: перескажите его своими словами и добавьте свой анализ', 'The text above comes from the source: put it in your own words and add your analysis')));
      });
    } else if (s.k === 'concl') {
      if (has) { const r = summarize(texts, 4); org.add('source'); out.push(P(L, 'Аз маводи омӯхташуда нуктаҳои зеринро ҷудо кардан мумкин аст:', 'Из изученного материала можно выделить следующее:', 'The following points can be drawn from the material studied:')); r.forEach(x => out.push(`- ${x.s}${cite(x.src)}`)); }
      out.push(ph(s.g[L]));
    } else if (s.k === 'bib') {
      if (o.sources.length) o.sources.forEach((x, i) => out.push(`${i + 1}. ${x.cite || x.name + ' ' + ph(P(L, 'муаллиф, ҷойи нашр, сол, саҳифаҳо', 'автор, место издания, год, страницы', 'author, publisher, year, pages'))}`)); else out.push(ph(s.g[L]));
    } else if (s.k === 'gloss') {
      const d = has ? definitions(texts, o.type === 'glossary' ? Math.max(10, o.count) : 8) : [];
      if (d.length) { org.add('source'); d.sort((a, b) => a.term.localeCompare(b.term, ['tg', 'ru', 'en'][L])).forEach(x => out.push(`- **${x.term}** – ${x.def}${cite(x.src)}`)); }
      else if (has && o.type === 'glossary') { org.add('source'); keywords(texts.join('\n'), Math.max(10, o.count)).forEach(k => { const a = answer(texts, k.w, 1)[0]; out.push(`- **${cap(k.w)}** – ${ph(P(L, 'таъриф', 'определение', 'definition'))}${a ? ' ' + P(L, 'Дар матн', 'В тексте', 'In the text') + `: «${a.s}»${cite(a.src)}` : ''}`); }); }
      else out.push(ph(s.g[L]));
    } else if (s.k === 'qa') {
      const n = o.type === 'qa' ? o.count : 5; const full = o.type === 'qa'; let k = 0;
      if (has) { org.add('source'); for (const d of definitions(texts, n)) { k++; out.push(`${k}. ${P(L, `«${d.term}» чист?`, `Что такое «${d.term}»?`, `What is “${d.term}”?`)}`); if (full) out.push(`${P(L, 'Ҷавоб', 'Ответ', 'Answer')}: ${d.full}${cite(d.src)}`); }
        for (const p of phrases(texts.join('\n'), n)) { if (k >= n) break; const a = answer(texts, p, 3); if (!a.length) continue; k++; out.push(`${k}. ${P(L, `Дар бораи «${p}» чиро медонед?`, `Что вы знаете о теме «${p}»?`, `What do you know about “${p}”?`)}`); if (full) out.push(`${P(L, 'Ҷавоб', 'Ответ', 'Answer')}: ${a.map(x => x.s).join(' ')}${cite(a[0].src)}`); } }
      if (!k) for (let i = 1; i <= Math.min(n, 10); i++) { out.push(`${i}. ${ph(P(L, 'савол', 'вопрос', 'question'))}`); if (full) out.push(`${P(L, 'Ҷавоб', 'Ответ', 'Answer')}: ${ph(P(L, 'ҷавоб', 'ответ', 'answer'))}`); }
    } else if (s.k === 'quiz') {
      const q = has ? quiz(texts, o.count, L) : []; const A = L === 2 ? 'ABCD' : 'АБВГ';
      if (q.length) { org.add('source'); q.forEach((x, i) => { out.push(`${i + 1}. ${x.q}`); x.opts.forEach((y, j) => out.push(`${A[j]}) ${y}`)); }); out.push(`# ${P(L, 'Калиди ҷавобҳо', 'Ключ к ответам', 'Answer key')}`); out.push(q.map((x, i) => `${i + 1} – ${A[x.ok]}`).join(';  ')); }
      else for (let i = 1; i <= Math.min(10, o.count); i++) { out.push(`${i}. ${ph(P(L, 'савол', 'вопрос', 'question'))}`); [0, 1, 2, 3].forEach(j => out.push(`${A[j]}) ${ph(P(L, 'вариант', 'вариант', 'option'))}`)); }
    } else if (s.k === 'summary') { if (has) { org.add('source'); const r = summarize(texts, Math.max(6, Math.round((o.pages || 4) * 5))); for (let i = 0; i < r.length; i += 4) out.push(r.slice(i, i + 4).map(x => x.s).join(' ') + cite(r[i].src)); } else out.push(ph(s.g[L]));
    } else if (s.k === 'quotes') { if (has) { org.add('source'); summarize(texts, 12).sort((a, b) => b.score - a.score).slice(0, 6).forEach(x => out.push(`- «${noDot(x.s)}»${cite(x.src)}, ${ph(P(L, 'саҳ.', 'стр.', 'p.'))}`)); } else out.push(ph(s.g[L]));
    } else if (s.k === 'abstract') {
      if (has) { org.add('source'); out.push(summarize(texts, 4).map(x => x.s).join(' ')); out.push(`**${P(L, 'Калидвожаҳо', 'Ключевые слова', 'Keywords')}:** ${keywords(texts.join('\n'), 7).map(k => k.w).join(', ')}.`); } out.push(ph(s.g[L]));
    } else if (s.k === 'theses') { if (has) { org.add('source'); summarize(texts, 7).forEach((x, i) => out.push(`${i + 1}. ${x.s}${cite(x.src)}`)); } out.push(ph(s.g[L]));
    } else if (s.k === 'laws') {
      if (has) { org.add('source'); texts.forEach((t, si) => { const r = lawReport(t, L); if (o.sources.length > 1) out.push(`## ${o.sources[si].name}`);
        if (r.arts.length) out.push(P(L, `Дар матн ${r.arts.length} модда муайян карда шуд.`, `В тексте выявлено статей: ${r.arts.length}.`, `Articles found in the text: ${r.arts.length}.`));
        r.cats.filter(c => c.items.length).forEach(c => { out.push(`## ${c.t}`); c.items.slice(0, 12).forEach(x => out.push(`- ${x.ref ? `(${x.ref}) ` : ''}${x.s}`)); }); });
        out.push(ph(P(L, 'Ҷудокунӣ аз рӯйи калимаҳои калидӣ худкор иҷро шудааст: ҳар меъёрро бо матни расмии амалкунанда муқоиса кунед', 'Отбор выполнен автоматически по ключевым словам: сверьте каждую норму с действующим официальным текстом', 'Selected automatically by keywords: check every provision against the official text in force'))); } else out.push(ph(s.g[L]));
    } else if (s.k === 'stages') {
      const H: Record<string, [string, string, string][]> = {
        lesson: [['Марҳила', 'Этап', 'Stage'], ['Вақт', 'Время', 'Time'], ['Фаъолияти омӯзгор', 'Действия учителя', 'Teacher'], ['Фаъолияти хонанда', 'Действия учащихся', 'Learners']],
        practice: [['Ҳафта', 'Неделя', 'Week'], ['Корҳои иҷрошуда', 'Выполненная работа', 'Work done'], ['Натиҷа', 'Результат', 'Outcome']],
        lab: [['№', '№', 'No.'], ['Бузургӣ', 'Величина', 'Quantity'], ['Натиҷа', 'Результат', 'Reading'], ['Хатогӣ', 'Погрешность', 'Error']] };
      const h = H[o.type] || H.lab; out.push('| ' + h.map(x => x[L]).join(' | ') + ' |');
      const st: [string, string, string][] = [['Қисми ташкилӣ', 'Организационный момент', 'Opening'], ['Пурсиши вазифаи хонагӣ', 'Проверка домашнего задания', 'Homework check'], ['Мавзӯи нав', 'Новая тема', 'New topic'], ['Мустаҳкамкунӣ', 'Закрепление', 'Practice'], ['Ҷамъбаст ва баҳогузорӣ', 'Итоги и оценивание', 'Summary and marking']];
      const n = o.type === 'lesson' ? 5 : 4; for (let i = 0; i < n; i++) out.push('| ' + h.map((_, j) => j === 0 ? (o.type === 'lesson' ? st[i][L] : String(i + 1)) : '…').join(' | ') + ' |'); out.push(ph(s.g[L]));
    } else if (s.k === 'cue') {
      let r: string[] = []; if (has && s.cue) { const re = new RegExp(s.cue, 'i'); r = summarize(texts, 60).filter(x => re.test(x.s)).slice(0, 4).filter(x => take(x.s)).map(x => x.s + cite(x.src)); } else if (has) r = summarize(texts, 2).map(x => x.s + cite(x.src));
      if (s.t[2] === 'Aim and objectives' && o.topic) out.push(P(L, `Мақсад: омӯхтани мавзӯи «${o.topic}».`, `Цель: изучить тему «${o.topic}».`, `Aim: to study “${o.topic}”.`));
      if (r.length) { org.add('source'); out.push(r.join(' ')); } out.push(ph(s.g[L]));
    } else out.push(ph(s.g[L]));
  };
  if (o.type === 'pres') return buildSlides(o, plan, has, texts, ps);
  ty.secs.forEach(sec); void terms;
  return { content: join(out), origins: [...org] };
}
// Порчаҳоро байни бахшҳо баробар тақсим мекунад: мувофиқат + сарҳади ҳаҷм
function distribute<X extends { i: number; t: string }>(ps: X[], heads: string[], topic: string, max: number): X[][] {
  const res: X[][] = heads.map(() => []); if (!ps.length) return res; const pp = ps as unknown as ReturnType<typeof passages>; const cap = Math.max(1, Math.ceil(ps.length / heads.length)); void topic;
  const sc = heads.map(h => { const m = new Map<number, number>(); const r = search(pp, h, ps.length); const top = r[0]?.score || 1; r.forEach(x => m.set(x.i, x.score / top)); return m; });
  const pairs = ps.flatMap((p, k) => heads.map((_, h) => ({ p, h, s: (sc[h].get(p.i) || 0) + .25 * (1 - Math.abs(k / ps.length - (h + .5) / heads.length)) }))).sort((a, b) => b.s - a.s); const done = new Set<number>();
  for (const x of pairs) { if (done.has(x.p.i) || res[x.h].length >= Math.min(cap, max)) continue; done.add(x.p.i); res[x.h].push(x.p); }
  return res.map(r => r.sort((a, b) => a.i - b.i));
}
const BODYG = (l: Lang, p: string) => P(l, `«${noDot(p)}»: мазмуни бахшро дар асоси 2–3 манбаъ нависед (таъриф, далел, мисол)`, `«${noDot(p)}»: раскройте раздел по 2–3 источникам (определение, аргументы, примеры)`, `“${noDot(p)}”: develop this section from 2–3 sources (definition, evidence, examples)`);
export const join = (a: string[]) => a.map((x, i) => { const n = a[i + 1]; const li = (s?: string) => !!s && /^(- |\d+\. |\||[АБВГABCD]\) )/.test(s); return x + (n === undefined ? '' : li(x) && li(n) && !/^\d+\. /.test(n) ? '\n' : '\n\n'); }).join('');
function short(s: string, n = 24) { const w = noDot(s).split(' '); return w.length <= n ? noDot(s) : w.slice(0, n).join(' ') + '…'; }
function buildSlides(o: GenOpts, plan: string[], has: boolean, texts: string[], ps: ReturnType<typeof passages>): { content: string; origins: Origin[] } {
  const L = o.lang, out: string[] = [], n = Math.max(3, o.count - 4); const org: Origin[] = has ? ['template', 'source'] : ['template']; const used = new Set<string>();
  out.push(`# ${P(L, 'Нақша', 'План', 'Outline')}`); plan.forEach((p, i) => out.push(`${i + 1}. ${cap(noDot(p))}`));
  out.push(`# ${P(L, 'Мақсад ва вазифаҳо', 'Цель и задачи', 'Aim and objectives')}`, `- ${P(L, `Омӯхтани мавзӯи «${o.topic}»`, `Изучить тему «${o.topic}»`, `To study “${o.topic}”`)}`); plan.forEach(p => out.push(`- ${P(L, 'Баррасии масъалаи', 'Рассмотреть вопрос', 'To examine')} «${noDot(p)}»`));
  const per = Math.max(1, Math.round(n / plan.length));
  const al = has ? distribute(ps, plan, o.topic, per * 4) : null;
  plan.forEach((p, pi) => { const ss = (al ? al[pi] : []).flatMap(h => sentences(h.t).map(s => ({ s, src: h.src }))).filter(x => { const k = x.s; if (used.has(k) || words(k).length < 5) return false; used.add(k); return true; });
    const cnt = al && ss.length ? Math.min(per, Math.ceil(ss.length / 4)) : per;
    for (let j = 0; j < cnt; j++) { out.push(`# ${cap(noDot(p))}${cnt > 1 ? ` (${j + 1})` : ''}`); const part = ss.slice(j * 4, j * 4 + 4); if (part.length) { part.forEach(x => out.push(`- ${short(x.s)}`)); out.push(`> ${part.map(x => x.s + (o.sources.length ? ` [${x.src + 1}]` : '')).join(' ')}`); } else [0, 1, 2].forEach(k => out.push(`- ${ph([P(L, 'фикри асосӣ', 'главная мысль', 'main idea'), P(L, 'далел ё рақам', 'факт или цифра', 'fact or figure'), P(L, 'мисол', 'пример', 'example')][k])}`)); } });
  out.push(`# ${P(L, 'Хулоса', 'Выводы', 'Conclusions')}`); if (has) summarize(texts, 4).forEach(x => out.push(`- ${short(x.s, 22)}`)); else out.push(`- ${ph(P(L, 'хулосаи асосӣ', 'главный вывод', 'main conclusion'))}`, `- ${ph(P(L, 'пешниҳод', 'предложение', 'proposal'))}`);
  out.push(`# ${P(L, 'Адабиёт', 'Литература', 'References')}`); if (o.sources.length) o.sources.forEach((s, i) => out.push(`${i + 1}. ${s.cite || s.name}`)); else out.push(`1. ${ph(P(L, 'манбаъ', 'источник', 'source'))}`);
  return { content: join(out), origins: org };
}
export function newDoc(id: string, o: GenOpts, title: TitleInfo, r: { content: string; origins: Origin[] }): Doc { const now = Date.now(); return { id, type: o.type, lang: o.lang, title, content: r.content, origins: r.origins, created: now, updated: now, theme: 0 }; }
