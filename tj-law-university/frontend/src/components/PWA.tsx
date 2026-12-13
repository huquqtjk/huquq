"use client";
import { useEffect, useState } from "react";

import { asset } from "@/lib/api";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Сабти Service Worker (кор дар ҳолати офлайн) ва тугмаи насби PWA. */
export default function PWA() {
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(asset("/sw.js")).catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!installEvt) return null;
  return (
    <button className="btn gold sm no-print" style={{ position: "fixed", right: 16, bottom: 86, zIndex: 45 }}
      onClick={async () => { await installEvt.prompt(); setInstallEvt(null); }}>
      Насби барнома
    </button>
  );
}
