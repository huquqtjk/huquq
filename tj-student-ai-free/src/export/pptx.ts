import type { Doc } from '../types';
import { cover, dims, fit, parse, plain, type Block } from './blocks';
import { typeOf } from '../engine/templates';
export const THEMES = [{ n: ['Кабуд ва тилло', 'Синий с золотом', 'Navy and gold'], bg: '0B1F44', ac: 'C8962E', ink: '14213D', pale: 'F4F6FA' }, { n: ['Сабз', 'Зелёный', 'Green'], bg: '12402F', ac: 'D9A441', ink: '17342A', pale: 'F3F8F5' }, { n: ['Сурхи тира', 'Бордовый', 'Burgundy'], bg: '541B26', ac: 'D4A24C', ink: '3A151C', pale: 'FAF5F5' }];
export interface Slide { title: string; items: { t: string; n?: string }[]; notes: string; table?: string[][] }
export function slides(content: string): Slide[] {
  const out: Slide[] = []; let cur: Slide | null = null; const open = (t: string) => { cur = { title: t, items: [], notes: '' }; out.push(cur); };
  for (const b of parse(content) as Block[]) { if (b.k === 'table') { if (!cur) open(''); (cur as unknown as Slide).table = b.rows; continue; } const t = plain(b.runs); if (b.k === 'h1' || b.k === 'h2') open(t); else { if (!cur) open(''); const s = cur as unknown as Slide; if (b.k === 'note') s.notes += (s.notes ? '\n' : '') + t; else if (b.k === 'p' && t.length > 260) t.split(/(?<=[.!?])\s+(?=\p{Lu}|«)/u).forEach(x => s.items.push({ t: x })); else s.items.push({ t, n: 'n' in b ? b.n : undefined }); } }
  // Матни зиёдро ба слайдҳои навбатӣ тақсим мекунад
  return out.flatMap(s => { const parts: Slide[] = []; let g: Slide = { ...s, items: [] }, len = 0; for (const it of s.items) { const c = it.t.length + 40; if (g.items.length && (len + c > 780 || g.items.length >= 7)) { parts.push(g); g = { title: s.title, items: [], notes: '' }; len = 0; } g.items.push(it); len += c; } parts.push(g); return parts; }).filter(s => s.title || s.items.length);
}
export async function toPptx(d: Doc, logo?: string): Promise<Blob> {
  const m: any = await import('pptxgenjs'); const P = m.default || m; const p = new P(); const th = THEMES[d.theme || 0], F = 'Arial', c = cover(d); p.layout = 'LAYOUT_WIDE'; p.title = d.title.topic; p.author = d.title.author || 'TJ STUDENT AI FREE'; p.theme = { headFontFace: F, bodyFontFace: F };
  p.defineSlideMaster({ title: 'BODY', background: { color: 'FFFFFF' }, objects: [{ rect: { x: 0, y: 0, w: 13.34, h: 1.15, fill: { color: th.bg } } }, { rect: { x: 0, y: 1.15, w: 13.34, h: .06, fill: { color: th.ac } } }, { placeholder: { options: { name: 'title', type: 'title', x: .6, y: .15, w: 12.1, h: .85, fontFace: F, fontSize: 26, bold: true, color: 'FFFFFF', align: 'left', valign: 'middle', margin: 0 }, text: '' } }, { placeholder: { options: { name: 'body', type: 'body', x: .6, y: 1.55, w: 12.1, h: 5.2, fontFace: F, color: th.ink, valign: 'top', margin: 0 }, text: '' } }], slideNumber: { x: 12.4, y: 6.95, w: .6, h: .3, fontFace: F, fontSize: 12, color: '7A8499', align: 'right' } });
  const s = p.addSlide(); s.background = { color: th.bg }; const z = logo ? await dims(logo) : null;
  if (z) { const f = fit(z, 1.3); s.addImage({ data: z.url, x: 6.665 - f.w / 2, y: .35, w: f.w, h: f.h, altText: d.title.inst }); }
  s.addText(c.top.join('\n') || ' ', { x: .8, y: z ? 1.75 : .7, w: 11.73, h: .8, align: 'center', valign: 'middle', fontFace: F, fontSize: 16, color: 'DDE4F2' }); const n = d.title.topic.length;
  s.addText(d.title.topic, { x: .8, y: 2.7, w: 11.73, h: 1.9, align: 'center', valign: 'middle', fontFace: F, fontSize: n > 110 ? 26 : n > 60 ? 32 : 40, bold: true, color: 'FFFFFF' }); s.addShape(p.ShapeType.rect, { x: 5.67, y: 4.75, w: 2, h: .05, fill: { color: th.ac } });
  s.addText(c.right.map(([a, b]) => ({ text: `${a}: ${b}`, options: { breakLine: true } })), { x: .8, y: 4.95, w: 11.73, h: 1.1, align: 'center', valign: 'top', fontFace: F, fontSize: 16, color: 'FFFFFF' }); s.addText(c.foot || ' ', { x: .8, y: 6.65, w: 11.73, h: .4, align: 'center', fontFace: F, fontSize: 14, color: th.ac });
  void typeOf;
  for (const x of slides(d.content)) { const g = p.addSlide({ masterName: 'BODY' }); g.addText(x.title || ' ', { placeholder: 'title', fontSize: x.title.length > 70 ? 20 : x.title.length > 45 ? 23 : 26 });
    const len = x.items.reduce((a, i) => a + i.t.length + 25, 0); const fs = len > 640 ? 18 : len > 500 ? 20 : len > 340 ? 22 : len > 180 ? 24 : 26;
    if (x.table) { const nc = x.table[0].length; g.addTable(x.table.map((r, i) => r.map(t => ({ text: t, options: { bold: i === 0, color: i === 0 ? 'FFFFFF' : th.ink, fill: { color: i === 0 ? th.bg : i % 2 ? 'FFFFFF' : th.pale } } }))), { x: .6, y: x.items.length ? 3.9 : 1.6, w: 12.1, colW: Array(nc).fill(12.1 / nc), fontFace: F, fontSize: 14, border: { type: 'solid', pt: .75, color: 'C9D1E0' } }); }
    if (x.items.length) g.addText(x.items.map((i, k) => ({ text: i.t.replace(/^\[✎ ?/, '['), options: { bullet: i.n && /\d/.test(i.n) ? { type: 'number', numberStartAt: +i.n } : { indent: 18 }, breakLine: k < x.items.length - 1, paraSpaceAfter: 12 } })), { placeholder: 'body', fontSize: fs, h: x.table ? 2.2 : 5.2 }); if (x.notes) g.addNotes(x.notes); }
  // Навъи дуруст: вагарна Android ба номи файл «.zip» илова мекунад
  return new Blob([(await p.write({ outputType: 'blob' })) as Blob], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
