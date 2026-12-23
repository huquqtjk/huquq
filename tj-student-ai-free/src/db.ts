import { openDB, type IDBPDatabase } from 'idb';
import type { Doc, LibFile, Msg, Profile, Settings } from './types';
let p: Promise<IDBPDatabase> | null = null;
const db = () => (p ??= openDB('tj-student-ai-free', 1, {
  upgrade(d) { d.createObjectStore('docs', { keyPath: 'id' }); d.createObjectStore('files', { keyPath: 'id' }); d.createObjectStore('kv'); },
}));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const emptyProfile: Profile = { first: '', last: '', inst: '', faculty: '', dept: '', course: '', group: '' };
export const defSettings: Settings = { lang: 0, theme: 'auto', lite: false };
export const getKV = async <X>(k: string, d: X): Promise<X> => { const v = await (await db()).get('kv', k); return v === undefined ? d : v as X; };
export const setKV = async (k: string, v: unknown) => { await (await db()).put('kv', v, k); };
export const delKV = async (k: string) => { await (await db()).delete('kv', k); };
export const listDocs = async (): Promise<Doc[]> => ((await (await db()).getAll('docs')) as Doc[]).sort((a, b) => b.updated - a.updated);
export const getDoc = async (id: string) => (await (await db()).get('docs', id)) as Doc | undefined;
export const putDoc = async (d: Doc) => { await (await db()).put('docs', d); };
export const delDoc = async (id: string) => { await (await db()).delete('docs', id); };
export const listFiles = async (): Promise<LibFile[]> => ((await (await db()).getAll('files')) as LibFile[]).sort((a, b) => b.added - a.added);
export const putFile = async (f: LibFile) => { await (await db()).put('files', f); };
export const delFile = async (id: string) => { await (await db()).delete('files', id); };
export const getChat = () => getKV<Msg[]>('chat', []);
export const getLogos = () => getKV<Record<string, string>>('logos', {});
export async function wipeAll() {
  const d = await db();
  const t = d.transaction(['docs', 'files', 'kv'], 'readwrite');
  await Promise.all([t.objectStore('docs').clear(), t.objectStore('files').clear(), t.objectStore('kv').clear(), t.done]);
}
export async function dump() {
  const d = await db(); const kv: Record<string, unknown> = {};
  for (const k of await d.getAllKeys('kv')) kv[String(k)] = await d.get('kv', k);
  return { docs: await d.getAll('docs') as Doc[], files: await d.getAll('files') as LibFile[], kv };
}
export async function restoreAll(o: { docs: Doc[]; files: LibFile[]; kv: Record<string, unknown> }, replace: boolean) {
  if (replace) await wipeAll();
  const d = await db(); const t = d.transaction(['docs', 'files', 'kv'], 'readwrite');
  o.docs.forEach(x => t.objectStore('docs').put(x)); o.files.forEach(x => t.objectStore('files').put(x));
  Object.entries(o.kv).forEach(([k, v]) => t.objectStore('kv').put(v, k)); await t.done;
}
