// Ивазкунандаи next/navigation барои версияи мустақил: масирҳо дар қисми «#»-и суроға
// (сайт дар зерпапка ва APK бе сервер кор мекунанд; саҳифаи 404 ҳеҷ гоҳ пайдо намешавад).
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";

export type Loc = { path: string; search: string };

export function parseHash(hash: string): Loc {
  const raw = hash.replace(/^#/, "") || "/";
  const i = raw.indexOf("?");
  const path = (i >= 0 ? raw.slice(0, i) : raw) || "/";
  return { path: path.startsWith("/") ? path : `/${path}`, search: i >= 0 ? raw.slice(i + 1) : "" };
}

export function toHref(href: string): string {
  if (/^(https?:|mailto:|tel:|#|blob:|data:)/.test(href)) return href;
  return `#${href.startsWith("/") ? href : `/${href}`}`;
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useLoc(): Loc {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return useMemo(() => parseHash(hash), [hash]);
}

export function navigate(href: string, replace = false) {
  const target = toHref(href);
  if (!target.startsWith("#")) { window.location.href = target; return; }
  if (replace) window.location.replace(target);
  else window.location.hash = target.slice(1);
}

export const ParamsContext = createContext<Record<string, string>>({});

export function useRouter() {
  return useMemo(() => ({
    push: (h: string) => navigate(h),
    replace: (h: string) => navigate(h, true),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    refresh: () => window.dispatchEvent(new HashChangeEvent("hashchange")),
    prefetch: () => undefined,
  }), []);
}

export function usePathname(): string {
  return useLoc().path;
}

export function useSearchParams(): URLSearchParams {
  const { search } = useLoc();
  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useParams<T extends Record<string, string> = Record<string, string>>(): T {
  return useContext(ParamsContext) as T;
}

export function notFound(): never {
  throw new Error("NEXT_NOT_FOUND");
}

export function redirect(href: string): never {
  navigate(href, true);
  throw new Error("NEXT_REDIRECT");
}
