// Ҳисобкунаки бехатар (бе eval)
export function calc(src: string): number | null {
  const s = src.toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/×|х(?=\s*\d)/g, '*').replace(/÷|:/g, '/').replace(/−|–/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\*\*/g, '^').replace(/[=?\s]+$/, '').trim();
  if (!/\d|pi/.test(s) || !/[-+*/^%(]/.test(s) || /[^0-9a-z.+\-*/^%()\s!;]/.test(s)) return null;
  const F: Record<string, (...a: number[]) => number> = { sqrt: Math.sqrt, sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180), ln: Math.log, log: Math.log10, lg: Math.log10, abs: Math.abs, exp: Math.exp, round: Math.round };
  let i = 0; const ws = () => { while (s[i] === ' ') i++; }; const eat = (c: string) => { ws(); if (s[i] === c) { i++; return true; } return false; }; const bad = () => { throw new Error('x'); };
  const fact = (n: number): number => n < 0 || n > 170 || n % 1 ? NaN : n < 2 ? 1 : n * fact(n - 1);
  const add = (): number => { let v = mul(); for (;;) { if (eat('+')) v += mul(); else if (eat('-')) v -= mul(); else return v; } };
  const mul = (): number => { let v = un(); for (;;) { if (eat('*')) v *= un(); else if (eat('/')) v /= un(); else return v; } };
  const un = (): number => eat('-') ? -un() : eat('+') ? un() : pow();
  const pow = (): number => { let v = post(); if (eat('^')) v = Math.pow(v, un()); return v; };
  const post = (): number => { let v = prim(); for (;;) { if (eat('!')) v = fact(v); else if (eat('%')) { ws(); v = v / 100; } else return v; } };
  const prim = (): number => { ws(); if (eat('(')) { const v = add(); if (!eat(')')) bad(); return v; } const n = /^\d+(?:\.\d+)?|^\.\d+/.exec(s.slice(i)); if (n) { i += n[0].length; return parseFloat(n[0]); } const f = /^[a-z]+/.exec(s.slice(i)); if (f) { i += f[0].length; if (f[0] === 'pi') return Math.PI; if (f[0] === 'e') return Math.E; if (F[f[0]]) { if (!eat('(')) return F[f[0]](prim()); const v = add(); if (!eat(')')) bad(); return F[f[0]](v); } } return bad() as never; };
  try { const v = add(); ws(); return i === s.length && Number.isFinite(v) ? Math.round(v * 1e10) / 1e10 : null; } catch { return null; }
}
export function series(txt: string) { const a = (txt.replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?/g) || []).map(Number); if (a.length < 2) return null; const n = a.length, sum = a.reduce((x, y) => x + y, 0), mean = sum / n, s = [...a].sort((x, y) => x - y); const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; return { n, sum, mean, med, min: s[0], max: s[n - 1], sd: Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / (n - 1)) }; }
