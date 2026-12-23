import type { Doc } from '../types';
import { typeOf } from '../engine/templates';
export interface Run { t: string; b?: boolean; i?: boolean; ph?: boolean }
export type Block = { k: 'h1' | 'h2' | 'h3' | 'p' | 'ul' | 'ol' | 'opt' | 'note'; runs: Run[]; n?: string } | { k: 'table'; rows: string[][] };
export function runs(s: string): Run[] { const out: Run[] = []; for (const m of s.matchAll(/\*\*(.+?)\*\*|(\[✎[^\]]*\])|([^*[]+|[*[])/g)) { if (m[1]) out.push({ t: m[1], b: true }); else if (m[2]) out.push({ t: m[2].replace('[✎ ', '[').replace('[✎', '['), ph: true, i: true }); else { const l = out[out.length - 1]; if (l && !l.b && !l.ph) l.t += m[3]; else out.push({ t: m[3] }); } } return out; }
export const plain = (r: Run[]) => r.map(x => x.t).join('');
export function parse(c: string): Block[] {
  const out: Block[] = []; const L = c.replace(/\r/g, '').split('\n');
  for (let i = 0; i < L.length; i++) { const l = L[i].trim(); if (!l) continue; let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)$/))) out.push({ k: ('h' + m[1].length) as 'h1', runs: runs(m[2]) });
    else if (l.startsWith('|')) { const rows: string[][] = []; while (i < L.length && L[i].trim().startsWith('|')) { const r = L[i].trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()); if (!r.every(x => /^:?-{2,}:?$/.test(x))) rows.push(r); i++; } i--; const w = Math.max(...rows.map(r => r.length)); out.push({ k: 'table', rows: rows.map(r => [...r, ...Array(w - r.length).fill('')]) }); }
    else if ((m = l.match(/^[-•*]\s+(.*)$/))) out.push({ k: 'ul', runs: runs(m[1]) }); else if ((m = l.match(/^(\d+)[.)]\s+(.*)$/))) out.push({ k: 'ol', n: m[1], runs: runs(m[2]) });
    else if ((m = l.match(/^([АБВГABCD])\)\s+(.*)$/))) out.push({ k: 'opt', n: m[1], runs: runs(m[2]) }); else if (l.startsWith('> ')) out.push({ k: 'note', runs: runs(l.slice(2)) }); else out.push({ k: 'p', runs: runs(l) }); }
  return out;
}
export const tr3 = (d: Doc, a: string, b: string, c: string) => [a, b, c][d.lang];
export function cover(d: Doc) {
  const t = d.title, ty = typeOf(d.type), x = (a: string, b: string, c: string) => tr3(d, a, b, c); const stud = [t.course && x(`донишҷӯи курси ${t.course}`, `студент ${t.course} курса`, `year ${t.course} student`), t.group && x(`гурӯҳи ${t.group}`, `группа ${t.group}`, `group ${t.group}`)].filter(Boolean).join(', ');
  return { top: [t.org, t.inst].filter(Boolean), sub: [t.faculty && x(`Факултети ${t.faculty.replace(/^факултети\s+/i, '')}`, /^факультет/i.test(t.faculty) ? t.faculty : `Факультет: ${t.faculty}`, `Faculty: ${t.faculty}`), t.dept && x(`Кафедраи ${t.dept.replace(/^кафедраи\s+/i, '')}`, /^кафедра/i.test(t.dept) ? t.dept : `Кафедра: ${t.dept}`, `Department: ${t.dept}`)].filter(Boolean) as string[], kind: ty.cover[d.lang], subject: t.subject && x(`аз фанни «${t.subject}»`, `по дисциплине «${t.subject}»`, `Course: ${t.subject}`), topic: `${x('Мавзӯъ', 'Тема', 'Topic')}: «${t.topic}»`, right: [[x('Иҷро кард', 'Выполнил(а)', 'Prepared by'), [stud, t.author].filter(Boolean).join(', ')], [x('Қабул кард', 'Проверил(а)', 'Checked by'), t.teacher]].filter(r => r[1]) as [string, string][], foot: [t.city, t.year.match(/\d{4}/) ? new Date().getFullYear() : ''].filter(Boolean).join(' – '), year: t.year && x(`Соли таҳсили ${t.year}`, `${t.year} учебный год`, `Academic year ${t.year}`) };
}
export function dims(dataUrl: string): Promise<{ w: number; h: number; url: string }> { return new Promise((ok, no) => { const i = new Image(); i.onload = () => { const s = Math.min(1, 600 / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.width * s)); c.height = Math.max(1, Math.round(i.height * s)); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); ok({ w: c.width, h: c.height, url: c.toDataURL('image/png') }); }; i.onerror = () => no(new Error('image')); i.src = dataUrl; }); }
export const fit = (d: { w: number; h: number }, m: number) => { const s = m / Math.max(d.w, d.h); return { w: d.w * s, h: d.h * s }; };
export const bytes = (u: string) => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
