/* Графикаи векторӣ: иконҳо, аломатҳои схема ва кашандаҳои диаграмма.
   Ҳамаи тасвирҳо схематикӣ мебошанд (на акс). */
'use strict';
(function () {
  const B = '#4FB3FF', O = '#FF7A1A', W = '#E7F2FF', G = '#8FA3BF', BG = '#071223', GR = '#2ECC71', RD = '#FF4D4F', Y = '#FFC93C';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Иконҳои интерфейс (24×24, stroke) ---------- */
  const UI = {
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    academy: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v6"/>',
    library: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="16" rx="1"/><path d="M17 5l4 1-3 14-4-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6M3 12v3M21 12v3"/><circle cx="12" cy="3.5" r="1"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><rect x="9.5" y="9.5" width="5" height="5"/>',
    car: '<path d="M3 16v-3l2-5h14l2 5v3"/><path d="M3 13h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    rocket: '<path d="M12 2c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10z"/><circle cx="12" cy="9" r="1.6"/><path d="M9 16l-3 3 1-5M15 16l3 3-1-5M10 19l2 3 2-3"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><rect x="8" y="5" width="8" height="4"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h4"/>',
    scheme: '<path d="M2 12h4l2-4 3 8 3-8 2 4h6"/><circle cx="20" cy="12" r="1"/>',
    parts: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4M7 5H4a3 3 0 0 0 3 4"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    quiz: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v2h6V3M8 11l2 2 4-4M8 17h8"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    code: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>',
    note: '<path d="M4 4h12l4 4v12H4z"/><path d="M16 4v4h4M8 12h8M8 16h6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    starf: '<path fill="currentColor" d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3"/><rect x="7" y="14" width="10" height="7"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    coin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v10c0 1.7 3 3 7 3s7-1.3 7-3V7M5 12c0 1.7 3 3 7 3s7-1.3 7-3"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 4h16"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    leaf: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19L14 10"/>',
    drop: '<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>',
    factory: '<path d="M3 21V10l6 4V10l6 4V6h6v15z"/><path d="M7 17h2M12 17h2M17 17h2"/>',
    plane: '<path d="M2 13l8-1 5-8h2l-2 8 5 1 2-2h1l-1 4 1 4h-1l-2-2-5 1 2 8h-2l-5-8-8-1z"/>',
    planet: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-20 12 12)"/>',
    wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    medal: '<circle cx="12" cy="15" r="6"/><path d="M8 3l4 6 4-6M12 12.5l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 14.8l2-.3z"/>',
    pen: '<path d="M3 21l3-1 12-12-2-2L4 18z"/><path d="M14 6l4 4"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const icon = (n, cls) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="i${cls ? ' ' + cls : ''}" aria-hidden="true">${UI[n] || UI.info}</svg>`;

  /* ---------- Иконҳои қисмҳо (48×48) ---------- */
  const PI = {
    board: `<rect x="5" y="10" width="38" height="28" rx="3" stroke="${B}"/><rect x="18" y="18" width="12" height="12" stroke="${O}"/><path d="M9 14h20M9 34h28M38 16v6" stroke="${G}"/><rect x="5" y="18" width="5" height="8" stroke="${W}"/>`,
    module: `<rect x="6" y="10" width="36" height="28" rx="2" stroke="${B}"/><rect x="12" y="16" width="14" height="12" stroke="${O}"/><path d="M10 38v5M16 38v5M22 38v5M28 38v5" stroke="${W}"/><circle cx="34" cy="20" r="3" stroke="${G}"/>`,
    sensor: `<rect x="6" y="14" width="36" height="20" rx="2" stroke="${B}"/><circle cx="16" cy="24" r="6" stroke="${O}"/><circle cx="32" cy="24" r="6" stroke="${O}"/><path d="M14 34v6M20 34v6M28 34v6M34 34v6" stroke="${W}"/>`,
    motor: `<rect x="8" y="14" width="26" height="20" rx="4" stroke="${B}"/><path d="M34 24h8" stroke="${W}" stroke-width="3"/><path d="M8 18H4M8 30H4" stroke="${O}"/><text x="21" y="28" fill="${B}" font-size="11" text-anchor="middle" font-family="sans-serif">M</text>`,
    servo: `<rect x="6" y="16" width="30" height="18" rx="2" stroke="${B}"/><path d="M2 22h4M36 22h4" stroke="${G}"/><circle cx="14" cy="14" r="4" stroke="${O}"/><path d="M14 10h22" stroke="${W}" stroke-width="3" stroke-linecap="round"/><path d="M10 34v8" stroke="${O}"/>`,
    battery: `<rect x="8" y="14" width="30" height="20" rx="3" stroke="${B}"/><rect x="38" y="20" width="4" height="8" stroke="${B}"/><path d="M13 24h6M16 21v6" stroke="${O}"/><path d="M28 24h6" stroke="${W}"/>`,
    led: `<path d="M16 26a8 8 0 0 1 16 0v6H16z" stroke="${O}"/><path d="M14 32h20M20 32v10M28 32v8" stroke="${W}"/><path d="M33 12l4-4M36 16l5-3" stroke="${Y}"/>`,
    resistor: `<path d="M2 24h10M36 24h10" stroke="${W}"/><rect x="12" y="18" width="24" height="12" rx="5" stroke="${B}"/><path d="M18 18v12M23 18v12M28 18v12" stroke="${O}"/>`,
    cap: `<path d="M18 8h12v26H18z" stroke="${B}"/><path d="M18 14h12" stroke="${G}"/><path d="M21 34v10M27 34v8" stroke="${W}"/><text x="24" y="28" fill="${O}" font-size="9" text-anchor="middle" font-family="sans-serif">μF</text>`,
    diode: `<path d="M2 24h10M36 24h10" stroke="${W}"/><rect x="12" y="19" width="24" height="10" rx="3" stroke="${B}"/><path d="M30 19v10" stroke="${O}" stroke-width="3"/>`,
    transistor: `<path d="M14 26a10 10 0 0 1 20 0v4H14z" stroke="${B}"/><path d="M18 30v12M24 30v12M30 30v12" stroke="${W}"/><text x="24" y="25" fill="${O}" font-size="7" text-anchor="middle" font-family="sans-serif">NPN</text>`,
    wire: `<path d="M4 34c10-20 14 6 22-10s14-8 18-14" stroke="${RD}"/><path d="M4 40c10-20 14 6 22-10s14-8 18-14" stroke="${B}"/>`,
    breadboard: `<rect x="4" y="10" width="40" height="28" rx="2" stroke="${B}"/><path d="M4 24h40" stroke="${G}"/>${Array.from({ length: 8 }, (_, i) => `<circle cx="${9 + i * 4.3}" cy="17" r="1" fill="${W}"/><circle cx="${9 + i * 4.3}" cy="31" r="1" fill="${W}"/>`).join('')}`,
    panel: `<path d="M8 12h32l4 24H4z" stroke="${B}"/><path d="M14 12l-3 24M24 12v24M34 12l3 24M6 24h36" stroke="${B}"/><circle cx="40" cy="6" r="3" stroke="${Y}"/>`,
    tool: `<path d="M30 6a8 8 0 0 0-8 10L8 30l4 4 14-14a8 8 0 0 0 10-8l-5 3-4-2-1-4z" stroke="${B}"/><path d="M8 30l-2 8 8-2" stroke="${O}"/>`,
    wood: `<rect x="4" y="16" width="40" height="16" rx="1" stroke="${O}"/><path d="M8 22c8-2 16 2 32 0M8 27c10 2 18-2 30 0" stroke="${G}"/>`,
    bottle: `<path d="M20 4h8v6l4 6v26a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V16l4-6z" stroke="${B}"/><path d="M16 24h16" stroke="${G}"/>`,
    pipe: `<rect x="4" y="18" width="40" height="12" rx="2" stroke="${B}"/><ellipse cx="44" cy="24" rx="3" ry="6" stroke="${O}"/>`,
    magnet: `<path d="M10 8v18a14 14 0 0 0 28 0V8h-8v18a6 6 0 0 1-12 0V8z" stroke="${B}"/><path d="M10 8h8v6h-8zM30 8h8v6h-8z" fill="${RD}" stroke="none"/>`,
    bolt: `<path d="M18 6h12l3 6-3 6H18l-3-6z" stroke="${O}"/><path d="M20 18v24h8V18" stroke="${B}"/><path d="M20 24l8-2M20 30l8-2M20 36l8-2" stroke="${G}"/>`,
    lens: `<ellipse cx="24" cy="24" rx="8" ry="18" stroke="${B}"/><path d="M4 18l12 6-12 6M44 18l-12 6 12 6" stroke="${Y}"/>`,
    pump: `<rect x="10" y="12" width="20" height="26" rx="4" stroke="${B}"/><path d="M30 18h10v-8" stroke="${B}"/><path d="M14 38v4h12v-4" stroke="${G}"/><path d="M16 22l8 0M16 28h8" stroke="${O}"/>`,
    relay: `<rect x="6" y="10" width="36" height="28" rx="2" stroke="${B}"/><rect x="10" y="15" width="16" height="16" stroke="${O}"/><path d="M30 16h8M30 22h8M30 28h8" stroke="${W}"/><circle cx="36" cy="34" r="1.5" fill="${RD}"/>`,
    screen: `<rect x="6" y="10" width="36" height="26" rx="2" stroke="${B}"/><rect x="10" y="14" width="28" height="16" stroke="${O}"/><path d="M13 20h12M13 25h8" stroke="${W}"/><path d="M16 36v6M22 36v6M28 36v6M34 36v6" stroke="${G}"/>`,
    fan: `<rect x="6" y="6" width="36" height="36" rx="4" stroke="${B}"/><circle cx="24" cy="24" r="4" stroke="${O}"/><path d="M24 20c0-8 8-10 10-6M28 24c8 0 10 8 6 10M24 28c0 8-8 10-10 6M20 24c-8 0-10-8-6-10" stroke="${W}"/>`,
    syringe: `<rect x="8" y="18" width="26" height="12" rx="1" stroke="${B}"/><path d="M34 24h8M4 18v12M4 24h4" stroke="${W}"/><path d="M14 18v4M20 18v4M26 18v4" stroke="${O}"/>`,
    tube: `<path d="M6 36c0-18 36-6 36-24" stroke="${B}" stroke-width="4"/><path d="M6 36c0-18 36-6 36-24" stroke="${BG}" stroke-width="1.5"/>`,
    pot: `<path d="M10 12h28l-4 30H14z" stroke="${O}"/><path d="M8 12h32" stroke="${O}" stroke-width="3"/>`,
    lamp: `<circle cx="24" cy="20" r="12" stroke="${Y}"/><path d="M20 32h8v6h-8z" stroke="${B}"/><path d="M19 18l5 5 5-5" stroke="${O}"/>`,
    switch: `<path d="M4 30h10M34 30h10" stroke="${W}"/><circle cx="14" cy="30" r="2.5" stroke="${B}"/><circle cx="34" cy="30" r="2.5" stroke="${B}"/><path d="M15 28l16-12" stroke="${O}" stroke-width="2.5"/>`,
    belt: `<circle cx="14" cy="24" r="8" stroke="${B}"/><circle cx="36" cy="24" r="5" stroke="${B}"/><path d="M14 16h22M14 32h22" stroke="${O}"/>`,
    sheet: `<path d="M8 10h26l6 6v22H8z" stroke="${B}"/><path d="M34 10v6h6" stroke="${G}"/>`,
    misc: `<rect x="10" y="10" width="28" height="28" rx="6" stroke="${B}"/><path d="M18 24h12M24 18v12" stroke="${O}"/>`,
    chip8: `<rect x="12" y="10" width="24" height="28" rx="2" stroke="${B}"/><circle cx="18" cy="15" r="1.5" fill="${O}"/><path d="M6 15h6M6 21h6M6 27h6M6 33h6M36 15h6M36 21h6M36 27h6M36 33h6" stroke="${W}"/>`,
    speaker: `<path d="M8 18h8l10-8v28l-10-8H8z" stroke="${B}"/><path d="M32 18a8 8 0 0 1 0 12M36 13a14 14 0 0 1 0 22" stroke="${O}"/>`,
    heater: `<rect x="8" y="14" width="32" height="20" rx="3" stroke="${B}"/><path d="M14 30c4-4-4-8 0-12M24 30c4-4-4-8 0-12M34 30c4-4-4-8 0-12" stroke="${O}"/>`,
    valve: `<path d="M4 26h12M32 26h12" stroke="${W}" stroke-width="3"/><path d="M16 18l16 16M16 34l16-16" stroke="${B}"/><rect x="20" y="6" width="8" height="12" stroke="${O}"/>`,
    gear: `<circle cx="24" cy="24" r="10" stroke="${B}"/><circle cx="24" cy="24" r="3" stroke="${O}"/><path d="M24 8v6M24 34v6M8 24h6M34 24h6M13 13l4 4M31 31l4 4M13 35l4-4M31 17l4-4" stroke="${B}" stroke-width="3"/>`,
    wheel: `<circle cx="24" cy="24" r="16" stroke="${W}" stroke-width="3"/><circle cx="24" cy="24" r="4" stroke="${O}"/><path d="M24 8v32M8 24h32M13 13l22 22M35 13L13 35" stroke="${G}" stroke-width="1"/>`,
    cd: `<circle cx="24" cy="24" r="17" stroke="${B}"/><circle cx="24" cy="24" r="4" stroke="${O}"/><path d="M14 16a12 12 0 0 1 8-4" stroke="${Y}"/><path d="M30 34a12 12 0 0 0 6-6" stroke="#C084FC"/>`,
    globe: `<circle cx="24" cy="22" r="14" stroke="${B}"/><path d="M10 22h28M24 8c6 6 6 22 0 28M24 8c-6 6-6 22 0 28" stroke="${G}"/><path d="M14 40h20M24 36v4" stroke="${O}"/>`,
    power: `<rect x="10" y="8" width="22" height="30" rx="4" stroke="${B}"/><path d="M16 8V2M26 8V2" stroke="${W}" stroke-width="3"/><path d="M21 38v4h10a6 6 0 0 0 6-6v-6" stroke="${G}"/><path d="M23 16l-4 8h5l-3 8" stroke="${Y}"/>`,
    measure: `<rect x="4" y="18" width="40" height="12" rx="1" stroke="${Y}"/><path d="M10 18v5M16 18v3M22 18v5M28 18v3M34 18v5M40 18v3" stroke="${W}"/>`,
    glue: `<rect x="14" y="16" width="20" height="26" rx="3" stroke="${B}"/><path d="M18 16V8h12v8M22 8V3h4v5" stroke="${O}"/>`,
    phone: `<rect x="14" y="4" width="20" height="40" rx="3" stroke="${B}"/><circle cx="24" cy="10" r="2" stroke="${O}"/><path d="M21 40h6" stroke="${W}"/>`,
  };
  const partIcon = (k) => `<svg viewBox="0 0 48 48" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k] || PI.misc}</svg>`;

  /* ---------- Расмҳои амал барои қадамҳои сохтмон (100×100) ---------- */
  const AI = {
    measure: `<rect x="10" y="44" width="80" height="18" rx="2" stroke="${Y}"/><path d="M18 44v8M26 44v5M34 44v8M42 44v5M50 44v8M58 44v5M66 44v8M74 44v5M82 44v8" stroke="${W}"/><path d="M30 30l20-12 20 12" stroke="${O}"/><path d="M20 76h60" stroke="${B}" stroke-dasharray="4 4"/>`,
    cut: `<path d="M20 70l50-50" stroke="${B}" stroke-width="5"/><path d="M62 18l18 0 0 18z" stroke="${W}"/><path d="M14 84h72" stroke="${O}" stroke-dasharray="6 5"/><path d="M20 70l-6 10 10-6" stroke="${O}"/>`,
    drill: `<rect x="18" y="30" width="44" height="22" rx="6" stroke="${B}"/><path d="M62 41h18M80 41l8 0" stroke="${W}" stroke-width="3"/><path d="M30 52l-6 26h16l2-26" stroke="${B}"/><path d="M82 36l6 5-6 5" stroke="${O}"/>`,
    solder: `<path d="M10 80l46-46" stroke="${B}" stroke-width="7" stroke-linecap="round"/><path d="M56 34l18-18" stroke="${W}" stroke-width="3"/><path d="M74 16l6-6" stroke="${O}" stroke-width="3"/><path d="M60 70c8-8 20-6 26 0" stroke="${G}"/><circle cx="76" cy="24" r="3" fill="${Y}" stroke="none"/>`,
    glue: `<rect x="22" y="30" width="36" height="40" rx="6" stroke="${B}"/><path d="M58 50h14l10 10" stroke="${W}" stroke-width="3"/><circle cx="84" cy="66" r="4" fill="${O}" stroke="none"/><path d="M30 70v14h20V70" stroke="${G}"/>`,
    screw: `<path d="M30 20h40l-6 10H36z" stroke="${O}"/><path d="M40 30v48l10 10 10-10V30" stroke="${B}"/><path d="M40 40l20-4M40 50l20-4M40 60l20-4M40 70l20-4" stroke="${G}"/>`,
    wire: `<path d="M10 70c20-40 30 10 50-20s20-20 30-30" stroke="${RD}" stroke-width="3"/><path d="M10 80c20-40 30 10 50-20s20-20 30-30" stroke="${B}" stroke-width="3"/><circle cx="90" cy="20" r="4" fill="${O}" stroke="none"/><circle cx="90" cy="30" r="4" fill="${O}" stroke="none"/>`,
    power: `<rect x="16" y="34" width="56" height="32" rx="5" stroke="${B}"/><rect x="72" y="42" width="8" height="16" stroke="${B}"/><path d="M28 50h12M34 44v12" stroke="${O}" stroke-width="3"/><path d="M52 50h12" stroke="${W}" stroke-width="3"/>`,
    code: `<rect x="10" y="16" width="80" height="54" rx="4" stroke="${B}"/><path d="M4 78h92" stroke="${B}"/><path d="M34 34l-10 9 10 9M66 34l10 9-10 9M54 30l-8 26" stroke="${O}" stroke-width="3"/>`,
    assemble: `<circle cx="38" cy="50" r="18" stroke="${B}"/><circle cx="38" cy="50" r="6" stroke="${B}"/><circle cx="68" cy="34" r="11" stroke="${O}"/><circle cx="68" cy="34" r="4" stroke="${O}"/><path d="M38 28v-6M38 78v-6M16 50h6M54 50h6M23 35l4 4M49 61l4 4M23 65l4-4M49 39l4-4" stroke="${B}" stroke-width="3"/>`,
    test: `<rect x="24" y="12" width="52" height="76" rx="6" stroke="${B}"/><rect x="32" y="20" width="36" height="18" stroke="${O}"/><text x="50" y="34" fill="${O}" font-size="12" text-anchor="middle" font-family="monospace">5.00</text><circle cx="50" cy="60" r="12" stroke="${W}"/><path d="M50 60l6-8" stroke="${W}"/><path d="M36 88l-8 8M64 88l8 8" stroke="${RD}"/>`,
    check: `<circle cx="50" cy="50" r="34" stroke="${GR}" stroke-width="4"/><path d="M32 50l12 12 24-26" stroke="${GR}" stroke-width="6"/>`,
    paint: `<rect x="20" y="14" width="50" height="22" rx="4" stroke="${B}"/><path d="M70 25h8v18H46v12" stroke="${W}" stroke-width="3"/><rect x="40" y="55" width="12" height="30" rx="3" stroke="${O}"/>`,
    water: `<path d="M50 14s22 26 22 40a22 22 0 0 1-44 0c0-14 22-40 22-40z" stroke="${B}" stroke-width="3"/><path d="M40 58a10 10 0 0 0 10 10" stroke="${W}"/>`,
    mount: `<path d="M10 86h80" stroke="${G}" stroke-width="3"/><path d="M50 86V30" stroke="${B}" stroke-width="4"/><path d="M26 30l24-16 24 16z" stroke="${O}"/><path d="M50 50l-24 36M50 50l24 36" stroke="${G}" stroke-dasharray="4 4"/>`,
    bend: `<path d="M14 70h30a20 20 0 0 0 20-20V20" stroke="${B}" stroke-width="5"/><path d="M60 70a28 28 0 0 0-16-26" stroke="${O}" stroke-dasharray="4 4"/><path d="M58 64l4 8 6-6" stroke="${O}"/>`,
    wind: `<rect x="40" y="10" width="20" height="80" rx="3" stroke="${G}"/>${Array.from({ length: 9 }, (_, i) => `<ellipse cx="50" cy="${20 + i * 7.5}" rx="16" ry="3" stroke="${O}"/>`).join('')}<path d="M66 20c12 0 18-6 22-12" stroke="${O}"/>`,
    sand: `<rect x="20" y="36" width="60" height="30" rx="4" stroke="${B}"/><path d="M28 44l8 6M40 44l8 6M52 44l8 6M64 44l8 6" stroke="${O}"/><path d="M14 72h72" stroke="${G}"/>`,
    fill: `<path d="M26 30h48l-6 58H32z" stroke="${B}"/><path d="M30 58h40" stroke="${B}"/><path d="M60 8l-6 18" stroke="${W}" stroke-width="3"/><path d="M50 30s4 8 0 14" stroke="${B}"/>`,
    balance: `<path d="M50 18v60M20 34h60" stroke="${B}" stroke-width="3"/><path d="M20 34l-10 24h20zM80 34l-10 24h20z" stroke="${O}"/><path d="M36 82h28" stroke="${G}" stroke-width="4"/>`,
    observe: `<path d="M8 50s16-26 42-26 42 26 42 26-16 26-42 26S8 50 8 50z" stroke="${B}" stroke-width="3"/><circle cx="50" cy="50" r="12" stroke="${O}" stroke-width="3"/><circle cx="50" cy="50" r="4" fill="${O}" stroke="none"/>`,
    connect: `<rect x="10" y="38" width="30" height="24" rx="3" stroke="${B}"/><rect x="60" y="38" width="30" height="24" rx="3" stroke="${O}"/><path d="M40 44h20M40 56h20" stroke="${W}" stroke-width="3"/>`,
    launch: `<path d="M50 10c10 8 14 22 12 36l-12 10-12-10c-2-14 2-28 12-36z" stroke="${B}"/><path d="M38 46l-8 14 10-4M62 46l8 14-10-4" stroke="${O}"/><path d="M46 62l-4 18M54 62l4 18M50 62v24" stroke="${B}" stroke-dasharray="3 4"/>`,
    sun: `<circle cx="50" cy="50" r="16" stroke="${Y}" stroke-width="3"/><path d="M50 14v10M50 76v10M14 50h10M76 50h10M24 24l7 7M69 69l7 7M24 76l7-7M69 31l7-7" stroke="${Y}" stroke-width="3"/>`,
    plan: `<rect x="16" y="12" width="68" height="78" rx="4" stroke="${B}"/><path d="M28 30h44M28 44h44M28 58h30" stroke="${W}"/><path d="M28 74l8 8 16-16" stroke="${GR}" stroke-width="3"/>`,
    wifi: `<path d="M14 44a50 50 0 0 1 72 0M26 56a34 34 0 0 1 48 0M38 68a18 18 0 0 1 24 0" stroke="${B}" stroke-width="5"/><circle cx="50" cy="80" r="6" fill="${O}" stroke="none"/>`,
    clean: `<path d="M30 20l40 40" stroke="${B}" stroke-width="6"/><path d="M60 50l18 18-10 10-18-18" stroke="${O}"/><path d="M20 80l6-6M28 86l4-4M14 72l4-4" stroke="${Y}"/>`,
  };
  const actionPic = (k) => `<svg viewBox="0 0 100 100" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AI[k] || AI.assemble}</svg>`;

  /* ---------- Аломатҳои схемаи барқӣ (уфуқӣ, марказ дар (0,0), паҳноӣ ≈ 60) ---------- */
  const SYM = {
    res: () => `<rect x="-22" y="-8" width="44" height="16" fill="${BG}" stroke="${B}"/>`,
    led: () => `<path d="M-10 -10v20l18-10z" fill="${BG}" stroke="${O}"/><path d="M8 -10v20" stroke="${O}"/><path d="M2 -14l7-8M9 -12l7-8" stroke="${Y}"/><path d="M7 -22l2 0 0 2M14 -20l2 0 0 2" stroke="${Y}"/>`,
    diode: () => `<path d="M-10 -10v20l18-10z" fill="${BG}" stroke="${B}"/><path d="M8 -10v20" stroke="${B}"/>`,
    lamp: () => `<circle r="13" fill="${BG}" stroke="${Y}"/><path d="M-9 -9l18 18M9 -9l-18 18" stroke="${Y}"/>`,
    motor: () => `<circle r="15" fill="${BG}" stroke="${B}"/><text y="5" fill="${B}" font-size="15" text-anchor="middle" font-family="sans-serif" font-weight="700">M</text>`,
    gen: () => `<circle r="15" fill="${BG}" stroke="${GR}"/><text y="5" fill="${GR}" font-size="15" text-anchor="middle" font-family="sans-serif" font-weight="700">G</text>`,
    amm: () => `<circle r="13" fill="${BG}" stroke="${W}"/><text y="5" fill="${W}" font-size="13" text-anchor="middle" font-family="sans-serif">A</text>`,
    volt: () => `<circle r="13" fill="${BG}" stroke="${W}"/><text y="5" fill="${W}" font-size="13" text-anchor="middle" font-family="sans-serif">V</text>`,
    sw: () => `<rect x="-24" y="-14" width="48" height="20" fill="${BG}" stroke="none"/><circle cx="-16" r="3" fill="${BG}" stroke="${W}"/><circle cx="16" r="3" fill="${BG}" stroke="${W}"/><path d="M-14 -2l26 -12" stroke="${O}" stroke-width="2.5"/>`,
    btn: () => `<rect x="-24" y="-20" width="48" height="24" fill="${BG}" stroke="none"/><circle cx="-16" r="3" fill="${BG}" stroke="${W}"/><circle cx="16" r="3" fill="${BG}" stroke="${W}"/><path d="M-18 -8h36M0 -8v-10M-6 -18h12" stroke="${O}" stroke-width="2.5"/>`,
    coil: () => `<rect x="-26" y="-14" width="52" height="18" fill="${BG}" stroke="none"/><path d="M-24 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0" fill="none" stroke="${O}" stroke-width="2.5"/><path d="M-24 8h48" stroke="${G}" stroke-width="3"/>`,
    cap: () => `<rect x="-8" y="-16" width="16" height="32" fill="${BG}" stroke="none"/><path d="M-4 -14v28M4 -14v28" stroke="${B}" stroke-width="3"/>`,
    fuse: () => `<rect x="-20" y="-7" width="40" height="14" fill="${BG}" stroke="${W}"/><path d="M-20 0h40" stroke="${O}"/>`,
    buzz: () => `<path d="M-12 -12h12a12 12 0 0 1 0 24h-12z" fill="${BG}" stroke="${O}"/><path d="M14 -8a12 12 0 0 1 0 16" stroke="${O}" fill="none"/>`,
    pv: () => `<rect x="-22" y="-14" width="44" height="28" fill="${BG}" stroke="${B}"/><path d="M-22 0h44M-7 -14v28M8 -14v28" stroke="${B}"/><path d="M-16 -26l6 8M-2 -28l2 9M12 -26l-4 8" stroke="${Y}"/>`,
    bat: () => `<rect x="-14" y="-20" width="28" height="40" fill="${BG}" stroke="none"/><path d="M-12 -4h24" stroke="${W}" stroke-width="3"/><path d="M-6 4h12" stroke="${W}" stroke-width="5"/><text x="18" y="-6" fill="${RD}" font-size="13" font-family="sans-serif">+</text>`,
    probe: () => `<rect x="-10" y="-10" width="20" height="20" fill="${BG}" stroke="none"/><path d="M-8 0h4M4 0h4" stroke="${B}"/><path d="M-4 -8v16M4 -8v16" stroke="${B}" stroke-width="3"/>`,
    ldr: () => `<rect x="-20" y="-8" width="40" height="16" fill="${BG}" stroke="${B}"/><path d="M-10 -24l8 12M4 -26l6 12" stroke="${Y}"/><path d="M-4 -14l2 2-3 0M10 -16l0 2-3-1" stroke="${Y}"/>`,
    pump: () => `<circle r="15" fill="${BG}" stroke="${B}"/><path d="M-8 6l8-14 8 14" fill="none" stroke="${B}"/>`,
  };

  /* Занҷири пайдарпай (loop): items = [{s:'bat', l:'3 В'}, ...], аввалинаш дар тарафи чап */
  function loop(items, opts = {}) {
    const W0 = 640, H0 = 300, x0 = 70, x1 = 590, y0 = 70, y1 = 230;
    const [first, ...rest] = items;
    const nTop = Math.ceil(rest.length / 2), top = rest.slice(0, nTop), bot = rest.slice(nTop).reverse();
    let s = `<svg viewBox="0 0 ${W0} ${H0}" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" role="img">`;
    s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="${W}" stroke-width="2"/>`;
    const place = (arr, y, above) => arr.forEach((it, i) => {
      const x = x0 + (x1 - x0) * (i + 1) / (arr.length + 1);
      s += `<g transform="translate(${x},${y})" stroke-width="2">${(SYM[it.s] || SYM.res)()}</g>`;
      s += `<text x="${x}" y="${above ? y - 26 : y + 36}" fill="${W}" font-size="15" text-anchor="middle">${esc(L(it.l) || '')}</text>`;
    });
    place(top, y0, true); place(bot, y1, false);
    if (first) {
      s += `<g transform="translate(${x0},${(y0 + y1) / 2})" stroke-width="2">${SYM[first.s] ? SYM[first.s]() : SYM.bat()}</g>`;
      s += `<text x="${x0 - 12}" y="${(y0 + y1) / 2 + 42}" fill="${W}" font-size="15" text-anchor="middle">${esc(L(first.l) || '')}</text>`;
    }
    if (opts.flow) s += `<path d="M${x0 + 40} ${y0 + 24}h60" stroke="${O}" stroke-width="2" marker-end="url(#ar)"/><text x="${x0 + 70}" y="${y0 + 44}" fill="${O}" font-size="13" text-anchor="middle">I</text>`;
    s += `<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${O}"/></marker></defs></svg>`;
    return s;
  }

  /* Диаграммаи блокӣ: nodes = [ ['Сатр', 'b'|'o'|'g'], ... ] — амудӣ бо тирчаҳо */
  function block(nodes, opts = {}) {
    const bw = 300, bh = 52, gap = 30, W0 = 360, H0 = nodes.length * (bh + gap) - gap + 20;
    let s = `<svg viewBox="0 0 ${W0} ${H0}" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif" role="img"><defs><marker id="ab" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${O}"/></marker></defs>`;
    nodes.forEach((n, i) => {
      const [txt, c] = Array.isArray(n) ? n : [n, 'b'];
      const col = c === 'o' ? O : c === 'g' ? GR : c === 'y' ? Y : B;
      const y = 10 + i * (bh + gap);
      s += `<rect x="${(W0 - bw) / 2}" y="${y}" width="${bw}" height="${bh}" rx="10" fill="${BG}" stroke="${col}" stroke-width="2"/>`;
      const t = L(txt), parts = t.split('\n');
      parts.forEach((p, j) => { s += `<text x="${W0 / 2}" y="${y + bh / 2 + 5 + (j - (parts.length - 1) / 2) * 17}" fill="${W}" font-size="${parts.length > 1 ? 14 : 16}" text-anchor="middle">${esc(p)}</text>`; });
      if (i < nodes.length - 1) s += `<path d="M${W0 / 2} ${y + bh + 2}v${gap - 6}" stroke="${O}" stroke-width="2" marker-end="url(#ab)"/>`;
    });
    return s + '</svg>';
  }

  /* Схемаи пайвастшавӣ ба микроконтроллер.
     w = { mcu:'Arduino Uno', mods:[{n:'HC-SR04', p:['VCC','TRIG','ECHO','GND']}], c:[['5V','HC-SR04','VCC'], ...] } */
  function wiring(w) {
    const pins = []; w.c.forEach(([mp]) => { if (!pins.includes(mp)) pins.push(mp); });
    const ph = 26, mcuH = Math.max(140, pins.length * ph + 40);
    let modsH = 0; const modPos = {};
    const key = (m) => (Array.isArray(m.n) ? m.n[0] : m.n);
    w.mods.forEach((m) => { const h = m.p.length * ph + 34; modPos[key(m)] = { y: 20 + modsH, h }; modsH += h + 18; });
    const H0 = Math.max(mcuH + 40, modsH + 20), W0 = 640, mx = 30, mw = 170, dx = 440, dw = 170;
    const my = (H0 - mcuH) / 2;
    const colOf = (p) => /^(5V|VCC|VIN|\+|12V|VBAT|BAT\+|\+12V|\+5V)/i.test(p) ? RD : /3V3|3\.3V/i.test(p) ? O : /GND|−|-$|BAT-/i.test(p) ? G : null;
    const pal = [B, GR, Y, '#C084FC', '#22D3EE', '#F472B6', '#A3E635', '#FB923C'];
    let s = `<svg viewBox="0 0 ${W0} ${H0}" xmlns="http://www.w3.org/2000/svg" font-family="monospace" role="img">`;
    s += `<rect x="${mx}" y="${my}" width="${mw}" height="${mcuH}" rx="10" fill="#0B2A4A" stroke="${B}" stroke-width="2"/>`;
    s += `<text x="${mx + mw / 2}" y="${my + 24}" fill="${W}" font-size="15" text-anchor="middle" font-family="sans-serif" font-weight="700">${esc(w.mcu)}</text>`;
    const pinY = {};
    pins.forEach((p, i) => {
      const y = my + 44 + i * ph; pinY[p] = y;
      s += `<circle cx="${mx + mw}" cy="${y}" r="4" fill="${O}"/><text x="${mx + mw - 10}" y="${y + 5}" fill="${W}" font-size="13" text-anchor="end">${esc(p)}</text>`;
    });
    w.mods.forEach((m) => {
      const { y, h } = modPos[key(m)];
      s += `<rect x="${dx}" y="${y}" width="${dw}" height="${h}" rx="8" fill="#2A1A0B" stroke="${O}" stroke-width="2"/>`;
      s += `<text x="${dx + dw / 2}" y="${y + 20}" fill="${W}" font-size="13" text-anchor="middle" font-family="sans-serif" font-weight="700">${esc(L(m.n))}</text>`;
      m.p.forEach((p, j) => {
        const py = y + 40 + j * ph; modPos[key(m)][p] = py;
        s += `<circle cx="${dx}" cy="${py}" r="4" fill="${B}"/><text x="${dx + 10}" y="${py + 5}" fill="${W}" font-size="13">${esc(p)}</text>`;
      });
    });
    let k = 0;
    w.c.forEach(([mp, mod, p]) => {
      const y1 = pinY[mp], y2 = modPos[mod] && modPos[mod][p];
      if (y1 == null || y2 == null) return;
      const col = colOf(mp) || pal[k++ % pal.length];
      const x1 = mx + mw + 4, x2 = dx - 4;
      s += `<path d="M${x1} ${y1}C${x1 + 110} ${y1} ${x2 - 110} ${y2} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="2.5" opacity=".95"/>`;
    });
    return s + '</svg>';
  }

  window.SVG = { icon, partIcon, actionPic, loop, block, wiring, SYM, esc, C: { B, O, W, G, BG, GR, RD, Y } };
})();
