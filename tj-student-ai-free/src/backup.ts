// Нусхаи эҳтиётӣ: JSON; бо парол — AES-256-GCM, калид аз PBKDF2-SHA256 (310 000 давр)
import { dump, restoreAll } from './db';
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function key(pw: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 310000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function makeBackup(pw: string): Promise<Blob> {
  const d = await dump();
  const files = await Promise.all(d.files.map(async f => ({ ...f, blob: f.blob ? b64(new Uint8Array(await f.blob.arrayBuffer())) : undefined, mime: f.blob?.type })));
  const body = JSON.stringify({ docs: d.docs, files, kv: d.kv });
  const head = { app: 'TJ STUDENT AI FREE', v: 1, date: new Date().toISOString() };
  if (!pw) return new Blob([JSON.stringify({ ...head, enc: false, data: body })], { type: 'application/json' });
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pw, salt), new TextEncoder().encode(body));
  return new Blob([JSON.stringify({ ...head, enc: true, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(ct)) })], { type: 'application/json' });
}
export class NeedPassword extends Error {}
export class BadBackup extends Error {}
export async function readBackup(file: Blob, pw: string, replace: boolean) {
  let o: any; try { o = JSON.parse(await file.text()); } catch { throw new BadBackup(); }
  if (o?.app !== 'TJ STUDENT AI FREE') throw new BadBackup();
  let body: string = o.data;
  if (o.enc) {
    if (!pw) throw new NeedPassword();
    try { body = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(o.iv) }, await key(pw, un64(o.salt)), un64(o.data))); }
    catch { throw new NeedPassword(); }
  }
  const d = JSON.parse(body);
  if (!Array.isArray(d.docs) || !Array.isArray(d.files)) throw new BadBackup();
  d.files = d.files.map((f: any) => { const { mime, ...r } = f; return { ...r, blob: f.blob ? new Blob([un64(f.blob)], { type: mime || '' }) : undefined }; });
  await restoreAll({ docs: d.docs, files: d.files, kv: d.kv || {} }, replace);
  return { docs: d.docs.length, files: d.files.length };
}
