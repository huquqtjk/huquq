"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { api, getRefreshToken, refreshAccess, setTokens } from "./api";
import type { Role, User } from "./types";

type LoginResult = { ok: true } | { ok: false; twoFactor?: boolean; error?: string };

type AuthCtx = {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string, otp?: string) => Promise<LoginResult>;
  register: (data: Record<string, string>) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
};

const Ctx = createContext<AuthCtx>({
  user: null, ready: false, login: async () => ({ ok: false }), register: async () => {}, logout: async () => {},
  reload: async () => {}, hasRole: () => false,
});

export const STAFF: Role[] = ["super_admin", "faculty_admin", "dean", "vice_dean", "head_of_department", "teacher", "librarian"];
export const ADMINS: Role[] = ["super_admin", "faculty_admin"];
export const MANAGEMENT: Role[] = ["super_admin", "faculty_admin", "dean", "vice_dean"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    try {
      setUser(await api<User>("/api/v1/auth/me/"));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      if (getRefreshToken() && (await refreshAccess())) await reload();
      setReady(true);
    })();
  }, [reload]);

  const login = useCallback(async (username: string, password: string, otp?: string): Promise<LoginResult> => {
    try {
      const data = await api<{ two_factor_required?: boolean; access?: string; refresh?: string; user?: User }>(
        "/api/v1/auth/login/", { body: { username, password, otp: otp || "" } });
      if (data.two_factor_required) return { ok: false, twoFactor: true };
      setTokens(data.access!, data.refresh!);
      setUser(data.user!);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, []);

  const register = useCallback(async (payload: Record<string, string>) => {
    const data = await api<{ access: string; refresh: string; user: User }>("/api/v1/auth/register/", { body: payload });
    setTokens(data.access, data.refresh);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/api/v1/auth/logout/", { body: { refresh: getRefreshToken() } });
    } catch { /* ҳатто агар сервер дастнорас бошад, маҳаллӣ баромад мекунем */ }
    setTokens(null, null);
    setUser(null);
    // Маълумоти шахсии кэшшуда дар дастгоҳ тоза мешавад
    if (typeof navigator !== "undefined") navigator.serviceWorker?.controller?.postMessage("clear-api-cache");
  }, []);

  const hasRole = useCallback((...roles: Role[]) => !!user && (user.role === "super_admin" || roles.includes(user.role)), [user]);

  return <Ctx.Provider value={{ user, ready, login, register, logout, reload, hasRole }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
