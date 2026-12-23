import type { LibFile } from '../types';
import { uid } from '../db';
import { fixOldFont, hasOldFont } from './edit';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
export class ImportError extends Error { constructor(public code: 'type' | 'empty' | 'scan' | 'bad' | 'big' | 'pass') { super(code); } }
async function pdf(buf: ArrayBuffer, on?: (p: number) => void) {
  const lib = await import('pdfjs-dist/legacy/build/pdf.min.mjs' as any); lib.GlobalWorkerOptions.workerSrc = new URL(workerUrl, document.baseURI).href;
  let d: any; try { d = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise; } catch (e: any) { throw new ImportError(e?.name === 'PasswordException' ? 'pass' : 'bad'); }
  const out: string[] = []; const n = d.numPages;
  for (let i = 1; i <= n; i++) {
    const pg = await d.getPage(i); const c = await pg.getTextContent(); let line = '', lines: { t: string; y: number; h: number }[] = [], y = 0, h = 10;
    for (const it of c.items) { if (it.str === undefined) continue; if (it.str) { y = it.transform[5]; h = it.height || h; } line += it.str; if (it.hasEOL) { lines.push({ t: line, y, h }); line = ''; } } if (line) lines.push({ t: line, y, h });
    lines = lines.filter(l => l.t.trim() && !/^\s*[-–—]?\s*\d{1,4}\s*[-–—]?\s*$/.test(l.t)); const gaps = lines.slice(1).map((l, k) => Math.abs(lines[k].y - l.y)).filter(g => g > 1).sort((a, b) => a - b); const med = gaps[Math.floor(gaps.length / 2)] || 14; let p = '';
    lines.forEach((l, k) => { const g = k ? Math.abs(lines[k - 1].y - l.y) : 0; const t = l.t.trim(); const up = (x: string) => x === x.toUpperCase() && /\p{Lu}{3}/u.test(x); if (p && (g > med * 1.45 || up(p) !== up(t) || /^[–•-]\s/.test(t) || /[.!?:;»]$/.test(p) && /^[\p{Lu}«\d]/u.test(t) && (lines[k - 1].t.trim().length < 55))) { out.push(p); p = t; } else p = p ? (/\p{L}-$/u.test(p) && /^\p{Ll}/u.test(t) ? p.slice(0, -1) + t : p + ' ' + t) : t; }); if (p) out.push(p); on?.(i / n); pg.cleanup();
  }
  // Пайвасти абзасҳое, ки байни саҳифаҳо канда шудаанд
  const j: string[] = []; for (const p of out) { const l = j[j.length - 1]; if (l && !/[.!?:;»)]$/.test(l) && /^\p{Ll}/u.test(p)) j[j.length - 1] = l + ' ' + p; else j.push(p); } await d.destroy?.();
  return { text: j.join('\n\n'), pages: n };
}
async function docx(buf: ArrayBuffer) { const m: any = await import('mammoth/mammoth.browser.js' as any); try { const r = await (m.default || m).extractRawText({ arrayBuffer: buf }); return r.value as string; } catch { throw new ImportError('bad'); } }
function txt(buf: ArrayBuffer) { const u = new Uint8Array(buf); if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf); try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1251').decode(buf); } }
export async function importFile(f: File, on?: (p: number) => void): Promise<LibFile> {
  const ext = (f.name.split('.').pop() || '').toLowerCase(); if (!['pdf', 'docx', 'txt'].includes(ext)) throw new ImportError('type'); if (f.size > 80e6) throw new ImportError('big'); const buf = await f.arrayBuffer(); const blob = new Blob([buf.slice(0)], { type: f.type });
  let text = '', pages = 0; if (ext === 'pdf') { const r = await pdf(buf, on); text = r.text; pages = r.pages; } else if (ext === 'docx') text = await docx(buf); else text = txt(buf);
  text = text.replace(/\r\n?/g, '\n').replace(/\u00ad/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').normalize('NFC').trim(); if (text.length < 20) throw new ImportError(ext === 'pdf' ? 'scan' : 'empty'); let fixedFont = false; if (hasOldFont(text)) { text = fixOldFont(text); fixedFont = true; }
  return { id: uid(), name: f.name, ext, size: f.size, text, pages, added: Date.now(), blob, fixedFont };
}
