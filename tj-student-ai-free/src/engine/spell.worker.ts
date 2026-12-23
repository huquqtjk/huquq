import nspell from 'nspell';
let sp: any = null, cur = '';
self.onmessage = async (e: MessageEvent) => {
  const { lang, ws, base } = e.data as { lang: 'ru' | 'en'; ws: string[]; base: string };
  try {
    if (cur !== lang) { const [a, d] = await Promise.all(['aff', 'dic'].map(x => fetch(`${base}dict/${lang}.${x}`).then(r => { if (!r.ok) throw new Error('dict'); return r.text(); }))); sp = nspell(a, d); cur = lang; }
    const bad = ws.filter(w => !sp.correct(w)).slice(0, 60); (self as any).postMessage({ ok: true, r: bad.map(w => ({ w, s: sp.suggest(w).slice(0, 4) })) });
  } catch (x) { (self as any).postMessage({ ok: false, e: String(x) }); }
};
