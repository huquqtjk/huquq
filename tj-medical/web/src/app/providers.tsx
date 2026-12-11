"use client";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { Api, HttpApi } from "../lib/api";
import { I18nProvider } from "../lib/i18n";
import { NavProvider } from "../lib/nav";
import { SessionProvider } from "../lib/session";
import type { Lang } from "../lib/types";
import { MockApi } from "../mock/mockApi";

const currentLang = (): Lang => {
  try { const v = localStorage.getItem("tjm.lang"); return v === "ru" || v === "en" ? v : "tj"; } catch { return "tj"; }
};

function NextNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  return (
    <NavProvider value={{ path: pathname, go: (to, o) => (o?.replace ? router.replace(to) : router.push(to)), href: (to) => to }}>
      {children}
    </NavProvider>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [api] = useState<Api>(() =>
    process.env.NEXT_PUBLIC_API_MODE === "mock" ? new MockApi() : new HttpApi("/api/v1", currentLang));
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return (
    <I18nProvider>
      <SessionProvider api={api}>
        <NextNav>{children}</NextNav>
      </SessionProvider>
    </I18nProvider>
  );
}
