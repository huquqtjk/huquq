/* Лабораторияи физика: симулятсияҳои интерактивӣ (бе интернет). */
'use strict';
window.LAB = (function () {
  const C = { bg: '#04070D', grid: '#0F2038', b: '#4FB3FF', o: '#FF7A1A', w: '#E7F2FF', g: '#8FA3BF', gr: '#2ECC71', r: '#FF4D4F', y: '#FFC93C' };
  const fmt = (x, d = 2) => Number(x).toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: 0 });

  function setup(el, ratio = 0.62) {
    const cv = document.createElement('canvas'); cv.className = 'sim'; el.appendChild(cv);
    const ctx = cv.getContext('2d');
    const size = () => { const w = Math.max(280, el.clientWidth || 320), h = Math.round(w * ratio), dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { w, h }; };
    let dim = size();
    const onR = () => { dim = size(); };
    window.addEventListener('resize', onR);
    return { cv, ctx, get W() { return dim.w; }, get H() { return dim.h; }, off: () => window.removeEventListener('resize', onR) };
  }
  function slider(el, label, min, max, step, val, unit, on) {
    const d = document.createElement('div'); d.className = 'slider';
    d.innerHTML = `<label>${label}</label><output>${fmt(val)} ${unit}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
    const inp = d.querySelector('input'), out = d.querySelector('output');
    inp.addEventListener('input', () => { out.textContent = fmt(+inp.value) + ' ' + unit; on(+inp.value); });
    el.appendChild(d); return inp;
  }
  function info(el) { const d = document.createElement('div'); d.className = 'calc-out'; el.appendChild(d); return d; }
  function grid(ctx, W, H, s = 24) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x < W; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += s) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); }

  /* 1. Маятник */
  function pendulum(el) {
    const k = setup(el), out = info(el);
    let L = 1, g = 9.81, A = 20, th = A * Math.PI / 180, om = 0, t = 0, lastSign = 0, crossings = [], raf, prev = performance.now();
    const reset = () => { th = A * Math.PI / 180; om = 0; t = 0; crossings = []; lastSign = 0; };
    slider(el, L_(['Дарозии ресмон L', 'Длина нити L']), 0.1, 2, 0.05, L, 'м', (v) => { L = v; reset(); });
    slider(el, L_(['Кунҷи аввал', 'Начальный угол']), 5, 60, 1, A, '°', (v) => { A = v; reset(); });
    const sel = document.createElement('div'); sel.className = 'seg';
    [[['Замин', 'Земля'], 9.81], [['Моҳ', 'Луна'], 1.62], [['Миррих', 'Марс'], 3.71]].forEach(([n, gv], i) => { const b = document.createElement('button'); b.className = 'chip' + (i ? '' : ' sel'); b.textContent = `${L_(n)} (g = ${fmt(gv)})`; b.onclick = () => { g = gv; reset(); sel.querySelectorAll('.chip').forEach((c) => c.classList.remove('sel')); b.classList.add('sel'); }; sel.appendChild(b); });
    el.appendChild(sel);
    function step(now) {
      const dt = Math.min(0.033, (now - prev) / 1000); prev = now;
      const n = 20, h = dt / n;
      for (let i = 0; i < n; i++) { om += -(g / L) * Math.sin(th) * h; th += om * h; t += h; const s = Math.sign(th); if (lastSign < 0 && s > 0) crossings.push(t); if (s) lastSign = s; }
      const { ctx, W, H } = k; grid(ctx, W, H);
      const px = W / 2, py = 24, scale = (H - 70) / 2.05, len = L * scale;
      const bx = px + len * Math.sin(th), by = py + len * Math.cos(th);
      ctx.strokeStyle = C.g; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + len + 20); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.o; ctx.fillRect(px - 40, py - 6, 80, 6);
      ctx.strokeStyle = C.w; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = C.b; ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();
      const Tth = 2 * Math.PI * Math.sqrt(L / g);
      const Tm = crossings.length > 1 ? (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1) : NaN;
      out.innerHTML = `T = 2π√(L/g) = <b>${fmt(Tth)} с</b><br>${L_(['Давраи ченшуда', 'Измеренный период'])}: ${isNaN(Tm) ? '…' : fmt(Tm) + ' с'}<br><span class="muted small">${L_(['Дар кунҷҳои калон давра каме зиёд мешавад — формула барои кунҷҳои хурд дақиқ аст.', 'При больших углах период немного растёт — формула точна для малых углов.'])}</span>`;
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); k.off(); };
  }

  /* 2. Фишанг */
  function lever(el) {
    const k = setup(el, 0.5), out = info(el);
    let m1 = 2, l1 = 0.6, m2 = 3, l2 = 0.4, ang = 0, raf;
    slider(el, L_(['Массаи чап m₁', 'Масса слева m₁']), 0.5, 10, 0.5, m1, 'кг', (v) => { m1 = v; });
    slider(el, L_(['Китфи чап l₁', 'Плечо слева l₁']), 0.1, 1, 0.05, l1, 'м', (v) => { l1 = v; });
    slider(el, L_(['Массаи рост m₂', 'Масса справа m₂']), 0.5, 10, 0.5, m2, 'кг', (v) => { m2 = v; });
    slider(el, L_(['Китфи рост l₂', 'Плечо справа l₂']), 0.1, 1, 0.05, l2, 'м', (v) => { l2 = v; });
    function draw() {
      const M1 = m1 * 9.81 * l1, M2 = m2 * 9.81 * l2, diff = M2 - M1;
      const target = Math.max(-0.3, Math.min(0.3, diff / 20));
      ang += (target - ang) * 0.08;
      const { ctx, W, H } = k; grid(ctx, W, H);
      const cx = W / 2, cy = H * 0.55, sc = (W * 0.42);
      ctx.fillStyle = C.o; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 22, cy + 46); ctx.lineTo(cx + 22, cy + 46); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = C.w; ctx.fillRect(-sc, -4, sc * 2, 8);
      const box = (x, m, col) => { const s = 14 + m * 3; ctx.fillStyle = col; ctx.fillRect(x - s / 2, -4 - s, s, s); ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(fmt(m, 1) + ' кг', x, -10 - s); };
      box(-l1 * sc, m1, C.b); box(l2 * sc, m2, C.gr);
      ctx.restore();
      const ok = Math.abs(diff) < 0.02 * Math.max(M1, M2);
      out.innerHTML = `M₁ = m₁·g·l₁ = <b>${fmt(M1)} Н·м</b> · M₂ = <b>${fmt(M2)} Н·м</b><br>${ok ? '<span style="color:#2ECC71">' + L_(['Мувозинат! M₁ = M₂', 'Равновесие! M₁ = M₂']) + '</span>' : L_(['Барои мувозинат l₂ бояд', 'Для равновесия l₂ должно быть']) + ' = ' + fmt(M1 / (m2 * 9.81)) + ' м'}`;
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); k.off(); };
  }

  /* 3. Қонуни Ом */
  function ohm(el) {
    const k = setup(el, 0.55), out = info(el);
    let U = 5, R = 220, phase = 0, raf;
    slider(el, L_(['Шиддат U', 'Напряжение U']), 0, 12, 0.5, U, 'В', (v) => { U = v; });
    slider(el, L_(['Муқовимат R', 'Сопротивление R']), 10, 2000, 10, R, 'Ом', (v) => { R = v; });
    function draw() {
      const I = U / R, P = U * I;
      const { ctx, W, H } = k; grid(ctx, W, H);
      const x0 = W * 0.15, x1 = W * 0.85, y0 = H * 0.2, y1 = H * 0.8;
      ctx.strokeStyle = C.w; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = C.bg; ctx.fillRect(x0 - 16, (y0 + y1) / 2 - 20, 32, 40);
      ctx.fillStyle = C.w; ctx.fillRect(x0 - 14, (y0 + y1) / 2 - 6, 28, 3); ctx.fillRect(x0 - 8, (y0 + y1) / 2 + 4, 16, 5);
      ctx.fillStyle = C.bg; ctx.fillRect((x0 + x1) / 2 - 40, y0 - 12, 80, 24); ctx.strokeStyle = C.b; ctx.strokeRect((x0 + x1) / 2 - 36, y0 - 10, 72, 20);
      const hot = Math.min(1, P / 0.5);
      ctx.fillStyle = `rgba(255,${Math.round(122 * (1 - hot))},26,${0.15 + hot * 0.6})`; ctx.fillRect((x0 + x1) / 2 - 35, y0 - 9, 70, 18);
      ctx.fillStyle = C.bg; ctx.beginPath(); ctx.arc((x0 + x1) / 2, y1, 22, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = C.w; ctx.stroke();
      ctx.fillStyle = C.w; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('A', (x0 + x1) / 2, y1 + 6);
      ctx.font = '13px sans-serif'; ctx.fillText(`R = ${fmt(R, 0)} Ом`, (x0 + x1) / 2, y0 - 18); ctx.fillText(`U = ${fmt(U, 1)} В`, x0 + 40, (y0 + y1) / 2 + 4);
      phase += I * 40; const per = 2 * ((x1 - x0) + (y1 - y0));
      ctx.fillStyle = C.y;
      for (let s = phase % 30; s < per; s += 30) { let x, y; const a = x1 - x0, b = y1 - y0; if (s < a) { x = x0 + s; y = y0; } else if (s < a + b) { x = x1; y = y0 + s - a; } else if (s < 2 * a + b) { x = x1 - (s - a - b); y = y1; } else { x = x0; y = y1 - (s - 2 * a - b); } ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
      out.innerHTML = `I = U / R = <b>${fmt(I * 1000, 1)} мА</b> · P = U·I = <b>${fmt(P, 3)} Вт</b><br>${P > 0.25 ? '<span style="color:#FF4D4F">' + L_(['Резистори 0,25 Вт гарм шуда месӯзад! R-ро зиёд кунед ё резистори пурқувваттар гиред.', 'Резистор 0,25 Вт перегреется! Увеличьте R или возьмите мощнее.']) + '</span>' : '<span class="muted small">' + L_(['Нуқтаҳои зард — ҷараён: чӣ қадар тезтар, ҳамон қадар ҷараён калонтар.', 'Жёлтые точки — ток: чем быстрее, тем больше ток.']) + '</span>'}`;
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); k.off(); };
  }

  /* 4. Парвози ҷисм / мушаки обӣ */
  function projectile(el) {
    const k = setup(el, 0.6), out = info(el);
    let v0 = 25, a = 60, drag = false, m = 0.15, raf;
    const pts = [];
    const sim = () => {
      pts.length = 0; const rho = 1.13, Cd = 0.5, A = Math.PI * 0.05 * 0.05; let x = 0, y = 0, vx = v0 * Math.cos(a * Math.PI / 180), vy = v0 * Math.sin(a * Math.PI / 180), t = 0; const dt = 0.005; let H = 0;
      while (y >= 0 && t < 30) { pts.push([x, y]); const v = Math.hypot(vx, vy); const kD = drag ? 0.5 * rho * Cd * A * v / m : 0; vx += -kD * vx * dt; vy += (-9.81 - kD * vy) * dt; x += vx * dt; y += vy * dt; t += dt; if (y > H) H = y; }
      return { R: x, H, T: t };
    };
    let res = sim();
    slider(el, L_(['Суръати аввал v₀', 'Начальная скорость v₀']), 5, 40, 1, v0, 'м/с', (v) => { v0 = v; res = sim(); });
    slider(el, L_(['Кунҷи паррондан α', 'Угол запуска α']), 10, 85, 1, a, '°', (v) => { a = v; res = sim(); });
    const lab = document.createElement('label'); lab.className = 'row small'; lab.innerHTML = `<input type="checkbox"> ${L_(['Муқовимати ҳаво (мушаки 150 г, Ø10 см)', 'Сопротивление воздуха (ракета 150 г, Ø10 см)'])}`;
    lab.querySelector('input').onchange = (e) => { drag = e.target.checked; res = sim(); }; el.appendChild(lab);
    let anim = 0;
    function draw() {
      const { ctx, W, H } = k; grid(ctx, W, H);
      const ideal = { R: v0 * v0 * Math.sin(2 * a * Math.PI / 180) / 9.81, H: Math.pow(v0 * Math.sin(a * Math.PI / 180), 2) / (2 * 9.81) };
      const maxX = Math.max(ideal.R, res.R, 10) * 1.08, maxY = Math.max(ideal.H, res.H, 5) * 1.15;
      const sx = (W - 40) / maxX, sy = (H - 40) / maxY, s = Math.min(sx, sy * 1.6);
      const X = (x) => 20 + x * Math.min(sx, s * 3), Y = (y) => H - 20 - y * sy;
      ctx.strokeStyle = C.g; ctx.beginPath(); ctx.moveTo(10, H - 20); ctx.lineTo(W - 10, H - 20); ctx.stroke();
      ctx.strokeStyle = C.b; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke();
      anim = (anim + 6) % Math.max(1, pts.length); const p = pts[anim] || [0, 0];
      ctx.fillStyle = C.o; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.w; ctx.font = '12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`${fmt(res.R, 1)} м`, X(res.R) - 30, H - 6);
      out.innerHTML = `${L_(['Масофа', 'Дальность'])}: <b>${fmt(res.R, 1)} м</b> · ${L_(['Баландӣ', 'Высота'])}: <b>${fmt(res.H, 1)} м</b> · ${L_(['Вақт', 'Время'])}: ${fmt(res.T, 1)} с<br><span class="small">${L_(['Бе ҳаво (формула)', 'Без воздуха (формула)'])}: R = v₀²·sin2α/g = ${fmt(ideal.R, 1)} м; H = (v₀·sinα)²/2g = ${fmt(ideal.H, 1)} м</span>`;
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); k.off(); };
  }

  function L_(v) { return window.L ? L(v) : v[0]; }
  const sims = [
    { id: 'pendulum', ic: 'clock', t: ['Маятник', 'Маятник'], d: ['Давраи лаппиш аз дарозӣ ва ҷозиба.', 'Период колебаний от длины и гравитации.'], f: 'T = 2π·√(L/g)', run: pendulum },
    { id: 'lever', ic: 'balance', t: ['Фишанг ва мувозинат', 'Рычаг и равновесие'], d: ['Моментҳои қувва ва шарти мувозинат.', 'Моменты сил и условие равновесия.'], f: 'm₁·l₁ = m₂·l₂', run: lever },
    { id: 'ohm', ic: 'bolt', t: ['Қонуни Ом', 'Закон Ома'], d: ['Ҷараён, шиддат, муқовимат ва гармӣ.', 'Ток, напряжение, сопротивление и нагрев.'], f: 'I = U / R', run: ohm },
    { id: 'projectile', ic: 'rocket', t: ['Парвози ҷисм / мушаки обӣ', 'Полёт тела / водяная ракета'], d: ['Траектория бо ва бе муқовимати ҳаво.', 'Траектория с сопротивлением воздуха и без.'], f: 'R = v₀²·sin2α / g', run: projectile },
  ];
  return { sims };
})();
