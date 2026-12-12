"use client";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Api } from "./api";
import { loadSnapshot, offlineEnabled, saveSnapshot, wipe } from "./offline";
import type { User } from "./types";

interface Session {
  api: Api;
  user: User | null;
  ready: boolean;
  online: boolean;
  offlineSession: boolean; // signed in from the encrypted cache while the network is down
  signedIn: (u: User) => void;
  logout: () => Promise<void>;
}

const Ctx = createContext<Session | null>(null);
const LAST = "tjm.lastUser";
const NEXT = "tjm.next";

const PREFILL = "tjm.demo.prefill";

/** Demo only: fill the sign-in form once (e.g. switch to the registrar, then back to the citizen). */
export function setDemoPrefill(p: { portal: "citizen" | "staff"; username: string; password?: string }) {
  try { sessionStorage.setItem(PREFILL, JSON.stringify(p)); } catch { /* storage unavailable */ }
}
export function takeDemoPrefill(): { portal: "citizen" | "staff"; username: string; password?: string } | null {
  try { const raw = sessionStorage.getItem(PREFILL); sessionStorage.removeItem(PREFILL); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Remember where to return after sign-in. uid 0 = any user (e.g. a scanned QR link). */
export function rememberNext(path: string, anyUser = false) {
  try {
    const uid = anyUser ? 0 : Number(localStorage.getItem(LAST) || 0);
    sessionStorage.setItem(NEXT, JSON.stringify({ path, uid }));
  } catch { /* storage unavailable */ }
}

/** The remembered path, only if it belongs to this user and fits their role area. */
export function takeNext(u: User, home: string): string {
  try {
    const raw = sessionStorage.getItem(NEXT);
    sessionStorage.removeItem(NEXT);
    if (!raw) return "";
    const n = JSON.parse(raw) as { path: string; uid: number };
    if (n.path.startsWith("/qr/") && (n.uid === 0 || n.uid === u.id)) return n.path;
    if (n.uid === u.id && (n.path === home || n.path.startsWith(home + "/"))) return n.path;
  } catch { /* ignore */ }
  return "";
}

export function SessionProvider({ api, children }: { api: Api; children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [offlineSession, setOfflineSession] = useState(false);

  useEffect(() => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    const sim = (e: Event) => setOnline(Boolean((e as CustomEvent).detail) && navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("tjm-net", sim);
    api.onAuthLost = () => { setUser(null); };
    (async () => {
      let u: User | null = null;
      try { u = await api.restore(); } catch { u = null; }
      if (!u && typeof navigator !== "undefined" && !navigator.onLine) {
        // offline: reopen the last personal-device session from the encrypted cache (read-only)
        const last = Number(localStorage.getItem(LAST) || 0);
        if (last && offlineEnabled(last)) {
          const snap = await loadSnapshot<User>(last, "user");
          if (snap) { u = snap.value; setOfflineSession(true); }
        }
      }
      setUser(u);
      setReady(true);
    })();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); window.removeEventListener("tjm-net", sim); };
  }, [api]);

  // back online after an offline session: try to restore a real session
  useEffect(() => {
    if (online && offlineSession) {
      api.restore().then((u) => { if (u) { setUser(u); setOfflineSession(false); } }).catch(() => undefined);
    }
  }, [online, offlineSession, api]);

  const signedIn = useCallback((u: User) => {
    setUser(u);
    setOfflineSession(false);
    try { localStorage.setItem(LAST, String(u.id)); } catch { /* ignore */ }
    void saveSnapshot(u.id, "user", u);
  }, []);

  const logout = useCallback(async () => {
    const uid = user?.id;
    try { await api.logout(); } catch { /* offline: still clear locally */ }
    if (uid) await wipe(uid);
    try { localStorage.removeItem(LAST); } catch { /* ignore */ }
    setUser(null);
    setOfflineSession(false);
  }, [api, user]);

  return <Ctx.Provider value={{ api, user, ready, online, offlineSession, signedIn, logout }}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const v = useContext(Ctx);
  if (!v) throw new Error("SessionProvider missing");
  return v;
}

/** Load data online; on network failure fall back to the encrypted offline snapshot. */
export function useCached<T>(name: string, loader: () => Promise<T>, deps: unknown[] = []) {
  const { user, online } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<any>(null);
  const [stale, setStale] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const v = await loader();
        if (!alive) return;
        setData(v); setError(null); setStale(null);
        if (user) void saveSnapshot(user.id, name, v);
      } catch (e: any) {
        const network = !e?.status; // ApiError has a status; fetch failures do not
        if (network && user) {
          const snap = await loadSnapshot<T>(user.id, name);
          if (alive && snap) { setData(snap.value); setStale(snap.savedAt); setError(null); setLoading(false); return; }
        }
        if (alive) setError(e);
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [name, user?.id, online, tick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error, stale, loading, reload: () => setTick((x) => x + 1), setData };
}
