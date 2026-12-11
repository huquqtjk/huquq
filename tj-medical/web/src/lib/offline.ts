// Encrypted offline storage (IndexedDB + WebCrypto AES-256-GCM) and the offline outbox.
// - The AES key is generated per user as a NON-extractable CryptoKey and kept in IndexedDB:
//   scripts cannot read the key bytes; ciphertext copied off the device is useless.
// - Nothing is cached unless the user marked the device as personal (shared-device rule).
// - logout / access loss wipes the user's cache and key.
import type { Api } from "./api";
import type { SyncOp, SyncResult } from "./types";

const DB = "tjm-offline";
const STORE = "kv";
const mem = new Map<string, any>(); // fallback when IndexedDB is unavailable (private mode)

function idb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function op<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await idb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(undefined);
  });
}

async function get(key: string) { const v = await op("readonly", (s) => s.get(key)); return v === undefined ? mem.get(key) : v; }
async function put(key: string, value: any) { mem.set(key, value); await op("readwrite", (s) => s.put(value, key)); }
async function del(key: string) { mem.delete(key); await op("readwrite", (s) => s.delete(key)); }
async function keys(): Promise<string[]> {
  const k = (await op("readonly", (s) => s.getAllKeys())) as string[] | undefined;
  return Array.from(new Set([...(k || []), ...mem.keys()])).map(String);
}

const enabledKey = (uid: number) => `tjm.offline.${uid}`;
export function offlineEnabled(uid: number): boolean {
  try { return localStorage.getItem(enabledKey(uid)) === "1"; } catch { return false; }
}
export function setOfflineEnabled(uid: number, on: boolean) {
  try { if (on) localStorage.setItem(enabledKey(uid), "1"); else localStorage.removeItem(enabledKey(uid)); } catch { /* ignore */ }
  if (!on) void wipe(uid);
}

async function userKey(uid: number): Promise<CryptoKey> {
  const existing = await get(`key:${uid}`);
  if (existing) return existing as CryptoKey;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await put(`key:${uid}`, key);
  return key;
}

export async function saveSnapshot(uid: number, name: string, value: unknown): Promise<void> {
  if (!offlineEnabled(uid) || typeof crypto === "undefined" || !crypto.subtle) return;
  const key = await userKey(uid);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify({ savedAt: new Date().toISOString(), value }));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(`${uid}:${name}`) }, key, plain));
  await put(`snap:${uid}:${name}`, { iv, data });
}

export async function loadSnapshot<T>(uid: number, name: string): Promise<{ value: T; savedAt: string } | null> {
  if (!offlineEnabled(uid)) return null;
  const row = await get(`snap:${uid}:${name}`);
  if (!row) return null;
  try {
    const key = await userKey(uid);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv, additionalData: new TextEncoder().encode(`${uid}:${name}`) }, key, row.data);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch { return null; }
}

/** Raw stored bytes (for tests: proves the snapshot is not plaintext). */
export async function rawSnapshot(uid: number, name: string): Promise<Uint8Array | null> {
  const row = await get(`snap:${uid}:${name}`);
  return row ? row.data : null;
}

export async function wipe(uid?: number): Promise<void> {
  for (const k of await keys()) {
    if (uid === undefined || k === `key:${uid}` || k.startsWith(`snap:${uid}:`) || k === `outbox:${uid}`) await del(k);
  }
}

// ---------------------------------------------------------------- outbox (offline writes)
export interface OutboxItem { op: SyncOp; queuedAt: string; result?: SyncResult }

export async function outbox(uid: number): Promise<OutboxItem[]> {
  return ((await get(`outbox:${uid}`)) as OutboxItem[] | undefined) || [];
}

export async function enqueue(uid: number, op: SyncOp): Promise<void> {
  const items = await outbox(uid);
  items.push({ op, queuedAt: new Date().toISOString() });
  await put(`outbox:${uid}`, items);
}

export function opId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Push queued operations. Applied/duplicate ones leave the queue; conflicts/rejections stay
 *  with their result so the user can see and resolve them. */
export async function flush(api: Api, uid: number): Promise<{ sent: number; problems: OutboxItem[] }> {
  const items = await outbox(uid);
  const pending = items.filter((i) => !i.result);
  if (!pending.length) return { sent: 0, problems: items.filter((i) => i.result) };
  const results = await api.syncPush(pending.map((i) => i.op));
  const byId = new Map(results.map((r) => [r.client_op_id, r]));
  const remaining: OutboxItem[] = [];
  for (const item of items) {
    const r = byId.get(item.op.client_op_id);
    if (r && (r.status === "applied" || r.status === "duplicate")) continue;
    remaining.push(r ? { ...item, result: r } : item);
  }
  await put(`outbox:${uid}`, remaining);
  return { sent: pending.length, problems: remaining.filter((i) => i.result) };
}

export async function dropOutboxItem(uid: number, clientOpId: string): Promise<void> {
  await put(`outbox:${uid}`, (await outbox(uid)).filter((i) => i.op.client_op_id !== clientOpId));
}
