"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "../i18n/en.json";
import ru from "../i18n/ru.json";
import tj from "../i18n/tj.json";
import type { Lang } from "./types";

const DICTS: Record<Lang, Record<string, string>> = { tj, ru, en };
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: "tj", label: "Тоҷикӣ", short: "TJ" },
  { code: "ru", label: "Русский", short: "RU" },
  { code: "en", label: "English", short: "EN" },
];

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  date: (iso?: string | null) => string;
  dateTime: (iso?: string | null) => string;
}

const Ctx = createContext<I18n | null>(null);

function stored(): Lang | null {
  try {
    const v = localStorage.getItem("tjm.lang");
    return v === "tj" || v === "ru" || v === "en" ? v : null;
  } catch { return null; }
}

const pad = (n: number) => String(n).padStart(2, "0");

export function I18nProvider({ children, initial = "tj" }: { children: React.ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initial);
  useEffect(() => { const s = stored(); if (s && s !== lang) setLangState(s); }, []); // eslint-disable-line
  useEffect(() => { if (typeof document !== "undefined") document.documentElement.lang = lang === "tj" ? "tg" : lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem("tjm.lang", l); } catch { /* private mode */ } }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    let s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  }, [lang]);
  const date = useCallback((iso?: string | null) => {
    if (!iso) return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (m && iso.length <= 10) return `${m[3]}.${m[2]}.${m[1]}`;
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  }, []);
  const dateTime = useCallback((iso?: string | null) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, []);
  const value = useMemo(() => ({ lang, setLang, t, date, dateTime }), [lang, setLang, t, date, dateTime]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("I18nProvider missing");
  return v;
}

export const dictionaries = DICTS;
