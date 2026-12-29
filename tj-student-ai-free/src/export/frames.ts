// Рамкаҳои ороишии ҳуҷҷати A4. Ҳамин рӯйхат дар редактор, DOCX ва PDF истифода мешавад.
// sz — ғафсӣ (ҳаштуми нуқта, мисли Word); sp — фосила аз канор (нуқта)
type Side = 'top' | 'right' | 'bottom' | 'left';
export interface Frame { n: [string, string, string]; sides: Side[]; style: 'single' | 'double' | 'dashed' | 'thick'; sz: number; c: string; sp: number }
const ALL: Side[] = ['top', 'right', 'bottom', 'left'];
export const FRAMES: Frame[] = [
  { n: ['Бе рамка', 'Без рамки', 'No frame'], sides: [], style: 'single', sz: 0, c: '000000', sp: 0 },
  { n: ['Классикӣ', 'Классическая', 'Classic'], sides: ALL, style: 'double', sz: 6, c: '0B1F44', sp: 24 },
  { n: ['Тиллоӣ', 'Золотая', 'Gold'], sides: ALL, style: 'single', sz: 18, c: 'C8962E', sp: 20 },
  { n: ['Модерн', 'Модерн', 'Modern'], sides: ['left'], style: 'thick', sz: 36, c: '14305F', sp: 12 },
  { n: ['Пунктир', 'Пунктир', 'Dashed'], sides: ALL, style: 'dashed', sz: 8, c: '7A8499', sp: 24 },
  { n: ['Кабуд', 'Синяя', 'Navy'], sides: ALL, style: 'single', sz: 24, c: '0B1F44', sp: 18 },
];
// DOCX: ҳошияи саҳифа (Word) барои ҳамаи саҳифаҳо
export function docxBorders(X: any, idx: number) {
  const f = FRAMES[idx]; if (!f || !f.sides.length) return undefined;
  const style = { double: X.BorderStyle.DOUBLE, dashed: X.BorderStyle.DASHED, thick: X.BorderStyle.THICK, single: X.BorderStyle.SINGLE }[f.style];
  const b = (s: Side) => f.sides.includes(s) ? { style, size: f.sz, color: f.c, space: f.sp } : undefined;
  return { pageBorders: { display: X.PageBorderDisplay.ALL_PAGES, offsetFrom: X.PageBorderOffsetFrom.PAGE, zOrder: X.PageBorderZOrder.FRONT }, pageBorderTop: b('top'), pageBorderRight: b('right'), pageBorderBottom: b('bottom'), pageBorderLeft: b('left') };
}
// PDF: рамка дар ҳар саҳифа (pdfmake background)
export function pdfFrame(idx: number, w: number, h: number) {
  const f = FRAMES[idx]; if (!f || !f.sides.length) return null;
  if (f.sides.length === 1) return { canvas: [{ type: 'rect', x: 0, y: 0, w: f.sz / 4, h, color: '#' + f.c }] };
  const lw = Math.max(.5, f.sz / 8), dash = f.style === 'dashed' ? { length: 4 } : undefined;
  const box = (o: number, l: number) => ({ type: 'rect', x: o, y: o, w: w - 2 * o, h: h - 2 * o, lineWidth: l, lineColor: '#' + f.c, dash });
  return { canvas: f.style === 'double' ? [box(f.sp, .75), box(f.sp + 3, .75)] : [box(f.sp, lw)] };
}
