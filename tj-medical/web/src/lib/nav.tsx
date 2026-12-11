"use client";
// Router abstraction: the same screens run under Next.js (path routing) and in the single-file
// demo (hash routing). Providers for each live in app/providers.tsx and demo/main.tsx.
import React, { createContext, useContext, useEffect, useState } from "react";

export interface Nav {
  path: string;
  go: (to: string, opts?: { replace?: boolean }) => void;
  href: (to: string) => string;
}

const NavCtx = createContext<Nav>({ path: "/", go: () => undefined, href: (to) => to });

export function NavProvider({ value, children }: { value: Nav; children: React.ReactNode }) {
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

export const useNav = () => useContext(NavCtx);

export function HashNavProvider({ children }: { children: React.ReactNode }) {
  const read = () => (typeof location !== "undefined" && location.hash.startsWith("#/") ? location.hash.slice(1) : "/");
  const [path, setPath] = useState(read);
  useEffect(() => {
    const on = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const value: Nav = {
    path,
    go: (to, opts) => { if (opts?.replace) location.replace("#" + to); else location.hash = to; },
    href: (to) => "#" + to,
  };
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

type AnchorProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { to: string };

export function Link({ to, onClick, children, ...rest }: AnchorProps) {
  const nav = useNav();
  return (
    <a
      {...rest}
      href={nav.href(to)}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        nav.go(to);
      }}
    >
      {children}
    </a>
  );
}

/** "/doctor/patient/:id" + "/doctor/patient/7" -> { id: "7" } */
export function match(pattern: string, path: string): Record<string, string> | null {
  const clean = path.split("?")[0].replace(/\/+$/, "") || "/";
  const p = pattern.split("/").filter(Boolean);
  const s = clean.split("/").filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}
