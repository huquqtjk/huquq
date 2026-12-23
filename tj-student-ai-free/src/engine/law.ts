// Таҳлили қонунгузорӣ: ҷудо кардани моддаҳо ва меъёрҳо аз матни санад (қоидаҳои матнӣ, на AI)
import { sentences } from './text';
import type { Lang } from '../types';
export interface Article { num: string; title: string; text: string }
export function articles(t: string): Article[] {
  const re = /(?:^|\n)\s*(?:Моддаи|Статья|Article|МОДДАИ|СТАТЬЯ|ARTICLE)\s+(\d+(?:[.\-]\d+|[¹²³⁴⁵⁶⁷⁸⁹])?)\.?\s*([^\n]{0,220})/g;
  const hits = [...t.matchAll(re)]; const out: Article[] = [];
  hits.forEach((m, i) => { const st = m.index! + m[0].length, en = hits[i + 1]?.index ?? t.length; const text = t.slice(st, en).trim(); out.push({ num: m[1], title: m[2].trim(), text }); });
  const best = new Map<string, Article>(); out.forEach(a => { const o = best.get(a.num); if (!o || a.text.length > o.text.length) best.set(a.num, a); });
  return [...best.values()];
}
export const LAWCATS: { k: string; t: [string, string, string]; re: RegExp }[] = [
  { k: 'right', t: ['Ҳуқуқҳо', 'Права', 'Rights'], re: /ҳуқуқ дор|ҳақ дор|метавон|вправе|имеет право|имеют право|может быть|has the right|have the right|is entitled|are entitled/i },
  { k: 'duty', t: ['Уҳдадориҳо', 'Обязанности', 'Duties'], re: /уҳдадор|вазифадор|бояд|ҳатмист|обязан|должен|должны|shall |must |is obliged/i },
  { k: 'ban', t: ['Манъкуниҳо', 'Запреты', 'Prohibitions'], re: /манъ (?:аст|карда|мешавад)|иҷозат дода намешавад|роҳ дода намешавад|мумкин нест|запреща|не допускается|не вправе|prohibited|shall not|may not/i },
  { k: 'sanction', t: ['Ҷавобгарӣ ва ҷазо', 'Ответственность и санкции', 'Liability and sanctions'], re: /ҷавобгар|ҷарима|маҳрум|ҷазо|ответственност|штраф|наказыва|лишени|liab|penalt|\bfine[ds]?\b|punish/i },
  { k: 'term', t: ['Муҳлатҳо', 'Сроки', 'Time limits'], re: /муҳлат|на дертар|дар давоми\s+\d|рӯз(?:и|а)? корӣ|в течение|не позднее|в срок|within\s+\w+\s+(?:day|month|year)|no later than/i },
];
export function lawReport(t: string, lang: Lang): { arts: Article[]; cats: { t: string; items: { ref: string; s: string }[] }[] } {
  const arts = articles(t); const units = arts.length ? arts.map(a => ({ ref: ['моддаи ', 'ст. ', 'art. '][lang] + a.num, text: a.text })) : [{ ref: '', text: t }];
  const cats = LAWCATS.map(c => ({ t: c.t[lang], items: units.flatMap(u => sentences(u.text).filter(s => s.length > 25 && s.length < 700 && c.re.test(s)).map(s => ({ ref: u.ref, s }))).slice(0, 25) }));
  return { arts, cats };
}
