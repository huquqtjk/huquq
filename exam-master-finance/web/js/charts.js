'use strict';
/* EXAM MASTER – диаграммаҳо (SVG), бе китобхонаи беруна */
/** Хати пешрафт: pts [{v, at, label}], 0…100 */
function lineChart(pts, h = 190) {
  if (pts.length < 2) return `<p class="empty small">${_('График баъди ду имтиҳон пайдо мешавад.', 'График появится после двух экзаменов.')}</p>`;
  const w = innerWidth < 600 ? 360 : 680, L = 32, R = 14, T = 26, B = 26, X = i => L + (w - L - R) * i / (pts.length - 1), Y = v => T + (h - T - B) * (1 - v / 100);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(''), last = pts.length - 1, best = pts.reduce((b, p, i) => p.v > pts[b].v ? i : b, 0);
  const step = Math.ceil(pts.length / (w < 400 ? 4 : 7));
  return `<figure class="chart" data-line='${esc(JSON.stringify(pts.map((p, i) => ({ x: X(i) / w * 100, y: Y(p.v) / h * 100, t: `${p.v}% · ${p.label}` }))))}'>
  <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${_('Натиҷаи имтиҳонҳо бо фоиз', 'Результаты экзаменов в процентах')}">
  ${[0, 25, 50, 75, 100].map(v => `<line class="gl" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
  ${pts.map((p, i) => i % step === 0 || i === last && last % step > step / 2 ? `<text class="ax" x="${X(i)}" y="${h - 6}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${fmtDay(p.at)}</text>` : '').join('')}
  <path class="ln" d="${d}"/>${pts.map((p, i) => `<circle class="dot" cx="${X(i)}" cy="${Y(p.v)}" r="${pts.length > 20 ? 3 : 4.500}"/>`).join('')}
  ${[...new Set([best, last])].map(i => `<text class="vl" x="${X(i)}" y="${Y(pts[i].v) - 11}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${pts[i].v}</text>`).join('')}
  </svg><div class="tip" hidden></div></figure>`;
}
document.addEventListener('pointermove', chartTip); document.addEventListener('pointerdown', chartTip);
function chartTip(e) {
  const f = e.target.closest && e.target.closest('figure[data-line]'); $$('figure[data-line] .tip').forEach(t => { if (!f || !f.contains(t)) t.hidden = true; }); if (!f) return;
  const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, a = JSON.parse(f.dataset.line), p = a.reduce((b, q) => Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b), t = $('.tip', f);
  t.hidden = false; t.textContent = p.t; t.style.left = clamp(p.x, 16, 84) + '%'; t.style.top = p.y + '%';
}
/** Сутунҳои уфуқӣ: [{name, v|null, sub}] */
const barList = rows => `<div class="bars">${rows.map(r => `<${r.act ? 'button' : 'div'} class="bar" ${r.act || ''}><span class="bn">${esc(r.name)}</span><span class="bv">${r.v === null ? '–' : Math.round(r.v) + '%'}</span><span class="bt"><i style="width:${r.v === null ? 0 : Math.max(1, r.v)}%"></i></span>${r.sub ? `<span class="bs">${r.sub}</span>` : ''}</${r.act ? 'button' : 'div'}>`).join('')}</div>`;
/** Ҳалқаи фоиз */
function ring(v, size = 112, label = '') {
  const r = 44, c = 2 * Math.PI * r;
  return `<span class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 104 104" aria-hidden="true"><circle class="rt" cx="52" cy="52" r="${r}"/><circle class="rv" cx="52" cy="52" r="${r}" stroke-dasharray="${c * v / 100} ${c}" transform="rotate(-90 52 52)"/></svg><b>${v}<small>%</small></b>${label ? `<em>${esc(label)}</em>` : ''}</span>`;
}
