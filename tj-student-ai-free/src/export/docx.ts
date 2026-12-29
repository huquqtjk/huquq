// A4 · Times New Roman 14 · 1.5 · ҳошияҳо: чап 3, рост 1.5, боло/поён 2 см
import type { Doc } from '../types';
import { typeOf } from '../engine/templates';
import { bytes, cover, dims, fit, parse, tr3, type Run } from './blocks';
import { docxBorders } from './frames';
export async function toDocx(d: Doc, logo?: string): Promise<Blob> {
  const X = await import('docx'); const { estimatePageNumbers } = await import('docx/layout'); const ty = typeOf(d.type), F = 'Times New Roman';
  const { Paragraph, TextRun, AlignmentType: A, HeadingLevel: H, PageNumber } = X; const kids: any[] = []; const lang = ['tg-Cyrl-TJ', 'ru-RU', 'en-US'][d.lang];
  const R = (r: Run[], o: any = {}) => r.map(x => new TextRun({ text: x.t, bold: x.b || o.bold, italics: x.i, color: x.ph ? '6B7280' : undefined, ...o })); const line = 360, lineRule = X.LineRuleType.AUTO;
  const c = cover(d); const P = (t: string, o: any = {}, run: any = {}) => new Paragraph({ alignment: A.CENTER, spacing: { lineRule, line, before: o.before || 0, after: o.after || 0 }, indent: { firstLine: 0, ...(o.indent || {}) }, ...o.extra, children: [new TextRun({ text: t, ...run })] });
  if (ty.page) {
    c.top.forEach(t => kids.push(P(t.toUpperCase(), {}, { bold: true })));
    if (logo) { const z = await dims(logo), f = fit(z, 110); kids.push(new Paragraph({ alignment: A.CENTER, indent: { firstLine: 0 }, spacing: { lineRule, line: 240, before: 200, after: 200 }, children: [new X.ImageRun({ type: 'png', data: bytes(z.url), transformation: { width: Math.round(f.w), height: Math.round(f.h) }, altText: { name: 'emblem', description: d.title.inst, title: 'emblem' } })] })); }
    c.sub.forEach(t => kids.push(P(t))); kids.push(P(c.kind.toUpperCase(), { before: logo ? 700 : 1700, after: 100 }, { bold: true, size: 36 })); if (c.subject) kids.push(P(c.subject)); kids.push(P(c.topic, { before: 200, after: logo ? 900 : 1300 }, { bold: true, size: 30 }));
    c.right.forEach(([a, b]) => kids.push(new Paragraph({ alignment: A.LEFT, spacing: { lineRule, line, after: 100 }, indent: { left: 4536, firstLine: 0 }, children: [new TextRun({ text: a + ': ', bold: true }), new TextRun(b)] })));
    // Шаҳр ва сол дар поёни саҳифаи аввал меистад (дар колонтитули саҳифаи титулӣ)
  }
  if (ty.page && ty.toc) kids.push(new Paragraph({ pageBreakBefore: true, alignment: A.CENTER, indent: { firstLine: 0 }, spacing: { lineRule, line, after: 200 }, children: [new TextRun({ text: tr3(d, 'МУНДАРИҶА', 'СОДЕРЖАНИЕ', 'CONTENTS'), bold: true })] }), new X.TableOfContents('TOC', { hyperlink: true, headingStyleRange: '1-2' }));
  if (!ty.page) { kids.push(P(d.title.topic.toUpperCase(), { after: 120 }, { bold: true })); const who = [d.title.author, d.title.inst].filter(Boolean).join(', '); if (who) kids.push(P(who, { after: 200 }, { italics: true })); }
  let first = true; const br = ty.toc;
  for (const b of parse(d.content)) {
    if (b.k === 'table') { const n = b.rows[0].length, W = 9355; kids.push(new X.Table({ width: { size: W, type: X.WidthType.DXA }, columnWidths: Array(n).fill(Math.floor(W / n)), rows: b.rows.map((r, i) => new X.TableRow({ tableHeader: i === 0, children: r.map(t => new X.TableCell({ width: { size: Math.floor(W / n), type: X.WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, shading: i === 0 ? { fill: 'E7ECF5' } : undefined, children: [new Paragraph({ indent: { firstLine: 0 }, spacing: { lineRule, line: 264 }, alignment: i === 0 ? A.CENTER : A.LEFT, children: [new TextRun({ text: t, bold: i === 0, size: 24 })] })] })) })) }), new Paragraph({ children: [] })); continue; }
    if (b.k === 'h1' || b.k === 'h2' || b.k === 'h3') { const top = b.k === 'h1'; kids.push(new Paragraph({ heading: top ? H.HEADING_1 : b.k === 'h2' ? H.HEADING_2 : H.HEADING_3, pageBreakBefore: top && (first ? ty.page : br), children: R(b.runs) })); first = false; continue; }
    const base = { alignment: A.JUSTIFIED, spacing: { lineRule, line } }; const pb = first && ty.page ? { pageBreakBefore: true } : {}; first = false;
    if (b.k === 'ul') kids.push(new Paragraph({ ...base, ...pb, numbering: { reference: 'b', level: 0 }, children: R(b.runs) }));
    else if (b.k === 'ol') kids.push(new Paragraph({ ...base, ...pb, indent: { left: 0, firstLine: 709 }, children: [new TextRun(`${b.n}. `), ...R(b.runs)] }));
    else if (b.k === 'opt') kids.push(new Paragraph({ ...base, alignment: A.LEFT, indent: { left: 1134, firstLine: 0 }, children: [new TextRun(`${b.n}) `), ...R(b.runs)] }));
    else kids.push(new Paragraph({ ...base, ...pb, indent: { firstLine: 709 }, children: R(b.runs, b.k === 'note' ? { italics: true } : {}) }));
  }
  const num = new X.Footer({ children: [new Paragraph({ alignment: A.CENTER, indent: { firstLine: 0 }, children: [new TextRun({ children: [PageNumber.CURRENT], size: 24 })] })] });
  const ft = new X.Footer({ children: [c.year, c.foot].filter(Boolean).map(t => new Paragraph({ alignment: A.CENTER, indent: { firstLine: 0 }, children: [new TextRun({ text: String(t), bold: t === c.foot })] })) });
  const hs = (o: any, al: any) => ({ run: { font: F, size: 28, bold: true, color: '000000', ...o }, paragraph: { alignment: al, spacing: { lineRule, line, before: 240, after: 160 }, indent: { firstLine: 0 }, keepNext: true } });
  const toc = (id: string, left: number) => ({ id, name: id.toLowerCase().replace('toc', 'toc '), basedOn: 'Normal', run: { font: F, size: 28 }, paragraph: { spacing: { lineRule, line }, indent: { left, firstLine: 0 }, tabStops: [{ type: X.TabStopType.RIGHT, position: 9355, leader: X.LeaderType.DOT }] } });
  const doc = new X.Document({ creator: d.title.author || 'TJ STUDENT AI FREE', title: d.title.topic, description: 'TJ STUDENT AI FREE', pageNumbers: estimatePageNumbers as any,
    styles: { default: { document: { run: { font: { ascii: F, hAnsi: F, cs: F, eastAsia: F } as any, size: 28, language: { value: lang } }, paragraph: { spacing: { lineRule, line } } }, heading1: hs({ allCaps: true }, A.CENTER), heading2: hs({}, A.CENTER), heading3: hs({ italics: true }, A.LEFT) } as any, paragraphStyles: [toc('TOC1', 0), toc('TOC2', 284)] as any },
    numbering: { config: [{ reference: 'b', levels: [{ level: 0, format: X.LevelFormat.BULLET, text: '–', alignment: A.LEFT, style: { run: { font: F }, paragraph: { indent: { left: 0, firstLine: 709 } } } }] }] },
    sections: [{ properties: { titlePage: ty.page, page: { size: { width: 11906, height: 16838 }, margin: { left: 1701, right: 850, top: 1134, bottom: 1134, header: 567, footer: 567 }, borders: docxBorders(X, d.frame || 0) as any } }, footers: ty.page ? { default: num, first: ft } : { default: num }, children: kids }] });
  return X.Packer.toBlob(doc);
}
