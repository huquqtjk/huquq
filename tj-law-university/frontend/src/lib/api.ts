// Мизоҷи API: JWT (access дар хотира, refresh дар localStorage бо гардиш ва blacklist дар сервер).
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
/** Версияи мустақил (бе сервер, standalone/): ҳамон экранҳо, маълумоти шахсӣ танҳо дар дастгоҳ. */
export const STANDALONE = process.env.NEXT_PUBLIC_STANDALONE === "1";
/** Роҳи файлҳои статикӣ: дар версияи мустақил нисбӣ (дар зерпапкаи сайт ва дар APK кор мекунад). */
export const asset = (p: string) => (STANDALONE ? p.replace(/^\//, "") : p);
const REFRESH_KEY = "tjlaw.refresh";

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<(loggedIn: boolean) => void>();

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function setTokens(access: string | null, refresh?: string | null) {
  accessToken = access;
  if (typeof window !== "undefined") {
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
    if (refresh === null) localStorage.removeItem(REFRESH_KEY);
  }
  listeners.forEach((l) => l(!!access));
}

export function getRefreshToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY);
}

export function onAuthChange(fn: (loggedIn: boolean) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function refreshAccess(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const r = await fetch(`${API_BASE}/api/v1/auth/token/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (!r.ok) {
          setTokens(null, null);
          return false;
        }
        const data = await r.json();
        setTokens(data.access, data.refresh || refresh);
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();
  }
  return refreshing;
}

type Options = {
  method?: string;
  body?: unknown;
  form?: FormData;
  raw?: boolean;
  signal?: AbortSignal;
};

function errorMessage(data: unknown, status: number): string {
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.detail === "string") {
      const errors = d.errors as Record<string, unknown> | undefined;
      if (errors && typeof errors === "object") {
        const first = Object.entries(errors)[0];
        if (first) {
          const v = Array.isArray(first[1]) ? first[1][0] : first[1];
          return `${d.detail} ${first[0] !== "non_field_errors" ? first[0] + ": " : ""}${String(v)}`;
        }
      }
      return d.detail;
    }
    const first = Object.entries(d)[0];
    if (first) return `${first[0]}: ${Array.isArray(first[1]) ? first[1][0] : String(first[1])}`;
  }
  if (status === 0) return "Пайваст бо сервер нест. Санҷед, ки интернет кор мекунад.";
  return `Хатои сервер (${status})`;
}

export async function api<T = unknown>(path: string, opts: Options = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method: opts.method || (body ? "POST" : "GET"), headers, body, signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, errorMessage(null, 0));
  }
  if (res.status === 401 && !retried && getRefreshToken()) {
    if (await refreshAccess()) return api<T>(path, opts, true);
  }
  if (opts.raw) {
    if (!res.ok) throw new ApiError(res.status, errorMessage(null, res.status));
    return res as unknown as T;
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new ApiError(res.status, errorMessage(data, res.status), data);
  return data as T;
}

export async function download(path: string, filename: string) {
  const res = await api<Response>(path, { raw: true });
  await saveBlob(await res.blob(), filename);
}

type AndroidBridge = { saveFile?: (name: string, b64: string, mime: string) => void; print?: (title: string) => void };
export const androidBridge = (): AndroidBridge | undefined =>
  typeof window === "undefined" ? undefined : (window as unknown as { AndroidBridge?: AndroidBridge }).AndroidBridge;

/** Файлро ба корбар медиҳад: дар браузер — зеркашӣ, дар барномаи Android — сабт дар «Download». */
export async function saveBlob(blob: Blob, filename: string) {
  const bridge = androidBridge();
  if (bridge?.saveFile) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)));
    bridge.saveFile(filename, btoa(bin), blob.type || "application/octet-stream");
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export function listOf<T>(data: Paginated<T> | T[] | null | undefined): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results;
}
