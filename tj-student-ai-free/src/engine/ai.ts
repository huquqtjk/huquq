// AI-и воқеии маҳаллӣ: llama.cpp (WebAssembly/WebGPU) тавассути wllama. Матни корбар аз дастгоҳ берун намеравад.
import type { Lang, Tri } from '../types';
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import compatUrl from '@wllama/wllama-compat/wasm/wllama.wasm?url';
export interface Model { id: string; name: string; size: number; url: string; lic: string; ram: number; use: 'chat' | 'mt'; note: Tri }
const HF = 'https://huggingface.co/';
export const MODELS: Model[] = [
  { id: 'qwen3-06', name: 'Qwen3 0.6B (Q4)', size: 396705472, ram: 3, lic: 'Apache-2.0', use: 'chat', url: HF + 'unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf', note: ['Сабуктарин. Русӣ ва англисӣ, тоҷикиаш хеле заиф', 'Самая лёгкая. Русский и английский, таджикский очень слабый', 'The lightest. Russian and English, very weak Tajik'] },
  { id: 'qwen35-08', name: 'Qwen3.5 0.8B (Q4)', size: 532517120, ram: 4, lic: 'Apache-2.0', use: 'chat', url: HF + 'unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf', note: ['Барои телефони миёна', 'Для среднего телефона', 'For a mid-range phone'] },
  { id: 'gemma3-1', name: 'Gemma 3 1B (Q4)', size: 806058272, ram: 4, lic: 'Gemma Terms', use: 'chat', url: HF + 'unsloth/gemma-3-1b-it-GGUF/resolve/main/gemma-3-1b-it-Q4_K_M.gguf', note: ['Барои телефони пурқувват', 'Для мощного телефона', 'For a powerful phone'] },
  { id: 'hymt3', name: 'Hy-MT3 1.8B (Q4)', size: 1130000000, ram: 6, lic: 'Apache-2.0', use: 'mt', url: HF + 'Xylolabs/Hy-MT3-1.8B-GGUF/resolve/main/Hy-MT3-1.8B-Q4_K_M.gguf', note: ['Танҳо барои тарҷума; тоҷикиро расман дастгирӣ мекунад', 'Только для перевода; официально поддерживает таджикский', 'Translation only; officially supports Tajik'] },
  { id: 'gemma3-4', name: 'Gemma 3 4B (Q4)', size: 2489894016, ram: 8, lic: 'Gemma Terms', use: 'chat', url: HF + 'unsloth/gemma-3-4b-it-GGUF/resolve/main/gemma-3-4b-it-Q4_K_M.gguf', note: ['Беҳтарин барои тоҷикӣ дар ин рӯйхат; танҳо компютер', 'Лучшая для таджикского в этом списке; только компьютер', 'Best for Tajik on this list; computers only'] },
];
export interface AIState { status: 'off' | 'loading' | 'ready' | 'error'; id?: string; name?: string; use?: 'chat' | 'mt'; prog?: number; err?: string; threads?: number; gpu?: boolean; busy?: boolean }
let st: AIState = { status: 'off' }; const subs = new Set<(s: AIState) => void>();
const set = (p: Partial<AIState>) => { st = { ...st, ...p }; subs.forEach(f => f(st)); };
export const aiState = () => st;
export const onAI = (f: (s: AIState) => void) => { subs.add(f); return () => { subs.delete(f); }; };
let w: any = null, ctl: AbortController | null = null, dl: AbortController | null = null;
export async function device() {
  const n = navigator as any; let gpu = false; try { gpu = !!(n.gpu && await n.gpu.requestAdapter()); } catch { /* */ }
  const mem = n.deviceMemory as number | undefined, cores = navigator.hardwareConcurrency || 2, mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent);
  let free = 0; try { const e = await navigator.storage.estimate(); free = (e.quota || 0) - (e.usage || 0); } catch { /* */ }
  const m = mem ?? (mobile ? 4 : 8); const wasm = typeof WebAssembly === 'object';
  const rec = !wasm || m < 3 || cores < 4 ? '' : m < 4 ? 'qwen3-06' : mobile ? 'qwen35-08' : m >= 8 ? 'gemma3-4' : 'gemma3-1';
  return { gpu, mem, cores, mobile, free, rec, iso: (globalThis as any).crossOriginIsolated === true, wasm };
}
async function engine() {
  if (w) return w;
  const { Wllama, LoggerWithoutDebug } = await import('@wllama/wllama');
  const abs = (u: string) => new URL(u, document.baseURI).href;
  w = new Wllama({ default: abs(wasmUrl) }, { logger: LoggerWithoutDebug as any, allowOffline: true, suppressNativeLog: true }); w.setCompat({ wasm: abs(compatUrl) }); return w;
}
const loadParams = async (lite: boolean) => { const d = await device(); hasGpu = d.gpu; return { n_ctx: lite ? 2048 : 4096, n_batch: 256, n_parallel: 1, reasoning: false, ...(d.gpu ? {} : { n_gpu_layers: 0 }) }; };
let hasGpu = false;
async function after(id: string, name: string, use: 'chat' | 'mt') { set({ status: 'ready', id, name, use, prog: 1, err: undefined, threads: w.getNumThreads(), gpu: hasGpu }); }
export async function downloaded(): Promise<string[]> {
  if (!('storage' in navigator) || !navigator.storage.getDirectory) return [];
  try { const e = await engine(); const l = await e.modelManager.getModels(); const urls = l.map((m: any) => m.url); return MODELS.filter(m => urls.includes(m.url)).map(m => m.id); } catch { return []; }
}
export async function removeModel(id: string) { const e = await engine(); const u = MODELS.find(m => m.id === id)?.url; if (st.id === id) await unload(); for (const m of await e.modelManager.getModels({ includeInvalid: true })) if (m.url === u) await m.remove(); }
export async function removeAllModels() { try { await unload(); const e = await engine(); for (const m of await e.modelManager.getModels({ includeInvalid: true })) await m.remove(); const d = await navigator.storage.getDirectory(); await (d as any).removeEntry('tj-imported', { recursive: true }); } catch { /* */ } }
export async function unload() { ctl?.abort(); if (w) { try { await w.exit(); } catch { /* */ } w = null; } set({ status: 'off', id: undefined, name: undefined, busy: false }); }
export function cancelLoad() { dl?.abort(); }
export async function load(id: string, lite: boolean) {
  const m = MODELS.find(x => x.id === id)!; if (st.status === 'loading') return; if (st.status === 'ready') await unload();
  set({ status: 'loading', id, name: m.name, prog: 0, err: undefined }); dl = new AbortController();
  try { const e = await engine(); await e.loadModelFromUrl(m.url, { ...(await loadParams(lite)), useCache: true, signal: dl.signal, progressCallback: (p: any) => set({ prog: p.total ? p.loaded / p.total : 0 }) }); await after(id, m.name, m.use); }
  catch (x: any) { const ab = dl.signal.aborted; w = null; set({ status: ab ? 'off' : 'error', err: ab ? undefined : String(x?.message || x).slice(0, 200) }); }
}
async function impDir(create: boolean) { const d = await navigator.storage.getDirectory(); return d.getDirectoryHandle('tj-imported', { create }); }
export async function imported(): Promise<string | null> { try { for await (const [n] of (await impDir(false) as any).entries()) return n; } catch { /* */ } return null; }
export async function loadFile(f: File | null, lite: boolean) {
  if (st.status === 'loading') return; if (st.status === 'ready') await unload(); const name = f?.name || await imported() || ''; set({ status: 'loading', id: 'file', name, prog: undefined, err: undefined });
  try {
    if (f) { const h = new Uint8Array(await f.slice(0, 4).arrayBuffer()); if (String.fromCharCode(...h) !== 'GGUF') throw new Error('GGUF?'); try { const d = await impDir(true); for await (const [n] of (d as any).entries()) await d.removeEntry(n); const fh = await d.getFileHandle(f.name, { create: true }); const ws = await (fh as any).createWritable(); await f.stream().pipeTo(ws); } catch { /* Safari-и кӯҳна: файл танҳо то бастани барнома */ } }
    const blob = f || await (await (await impDir(false)).getFileHandle(name)).getFile(); const e = await engine(); await e.loadModel([blob], await loadParams(lite)); await after('file', name, /hy-?mt|translat|madlad/i.test(name) ? 'mt' : 'chat');
  } catch (x: any) { w = null; set({ status: 'error', err: String(x?.message || x).slice(0, 200) }); }
}
export const stop = () => ctl?.abort();
const LN = ['Tajik (Cyrillic script)', 'Russian', 'English'];
export async function chat(messages: { role: string; content: string }[], onText: (t: string) => void, max = 700, temp = 0.6): Promise<string> {
  if (st.status !== 'ready' || !w) throw new Error('no-model'); if (st.busy) throw new Error('busy');
  ctl = new AbortController(); set({ busy: true }); let raw = '';
  const clean = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/<\|?(?:im_end|end_of_turn|eot_id)\|?>/g, '').trimStart();
  try { const it = await w.createChatCompletion({ messages, stream: true, max_tokens: max, temperature: temp, top_p: .9, top_k: 40, penalty_repeat: 1.1, abortSignal: ctl.signal, chat_template_kwargs: { enable_thinking: false } }); for await (const c of it) { const d = c.choices?.[0]?.delta?.content; if (d) { raw += d; onText(clean(raw)); } } }
  catch (x: any) { if (x?.name !== 'AbortError' && !ctl.signal.aborted && clean(raw).length < 40) throw x; } finally { set({ busy: false }); }
  return clean(raw).trim();
}
export const aborted = () => !!ctl?.signal.aborted;
export const sys = (l: Lang) => `You are a careful academic assistant for university students in Tajikistan. Write only in ${LN[l]}, in a clear scientific style. Never invent references, statistics, names, dates or legal articles; if you are not sure, say so.`;
export const writeSection = (l: Lang, topic: string, sec: string, type: string, src: string, on: (t: string) => void) => chat([{ role: 'system', content: sys(l) }, { role: 'user', content: `Write the section "${sec}" of a ${type} on the topic "${topic}".\nLanguage: ${LN[l]}. 2-4 paragraphs of plain text, no headings, no markdown, no reference list.${src ? `\nRely only on this source text:\n"""\n${src.slice(0, 3500)}\n"""` : ''}` }], on, 650);
export type Op = 'fix' | 'style' | 'expand' | 'short' | 'sum';
const OPS: Record<Op, string> = { fix: 'Correct the spelling, grammar and punctuation. Keep the meaning and structure. Return only the corrected text.', style: 'Rewrite the text in a formal scientific style. Keep all facts. Return only the text.', expand: 'Expand the text with explanations and links between ideas. Do not add new facts, numbers or references. Return only the text.', short: 'Shorten the text to about half, keeping the main ideas. Return only the text.', sum: 'Write a short conclusion (4-6 sentences) for the text. Return only the conclusion.' };
export const aiEdit = (op: Op, l: Lang, text: string, on: (t: string) => void) => chat([{ role: 'system', content: sys(l) }, { role: 'user', content: `${OPS[op]}\nLanguage: ${LN[l]}.\n\n${text.slice(0, 5000)}` }], on, 900, .3);
export async function translate(text: string, to: Lang, on: (t: string) => void, prog: (p: number) => void): Promise<string> {
  const parts: string[] = []; let cur = ''; for (const p of text.split(/\n+/).filter(x => x.trim())) { if (cur && (cur + p).length > 900) { parts.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p; } if (cur) parts.push(cur);
  const out: string[] = []; const T = ['Tajik', 'Russian', 'English'][to];
  for (let i = 0; i < parts.length; i++) { prog(i / parts.length); const r = await chat([{ role: 'user', content: `Translate the following text into ${T}. Note that you should only output the translated result without any additional explanation:\n\n${parts[i]}` }], t => on([...out, t].join('\n\n')), 1100, .2); out.push(r); if (aborted()) break; } prog(1); return out.join('\n\n');
}
