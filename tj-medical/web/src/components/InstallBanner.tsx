"use client";
import React, { useEffect, useState } from "react";
import { useI18n } from "../lib/i18n";
import { Icon } from "./Icon";

/** "Install the app" prompt: Android/desktop Chrome use the native prompt; iPhone gets the
 *  Share → Add to Home Screen hint. Hidden when already installed or dismissed. */
export function InstallBanner() {
  const { t } = useI18n();
  const [evt, setEvt] = useState<any>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    let dismissed = false;
    try { dismissed = localStorage.getItem("tjm.install.dismissed") === "1"; } catch { /* ignore */ }
    if (standalone || dismissed || !location.protocol.startsWith("http")) return;
    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
    setIos(isIos);
    if (isIos) setHidden(false);
    const on = (e: Event) => { e.preventDefault(); setEvt(e); setHidden(false); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  if (hidden) return null;
  const close = () => { setHidden(true); try { localStorage.setItem("tjm.install.dismissed", "1"); } catch { /* ignore */ } };
  return (
    <div className="install-banner no-print" role="region" aria-label={t("install.title")}>
      <div className="container row" style={{ gap: 10, flexWrap: "nowrap" }}>
        <Icon name="download" size={20} />
        <span style={{ flex: 1 }}><b>{t("install.title")}</b>{ios && <span className="small"> — {t("install.ios")}</span>}</span>
        {!ios && evt && <button className="btn white sm" onClick={async () => { evt.prompt(); await evt.userChoice.catch(() => undefined); close(); }}>{t("install.button")}</button>}
        <button className="btn ghost sm" style={{ color: "#fff" }} aria-label={t("common.close")} onClick={close}><Icon name="x" size={18} /></button>
      </div>
    </div>
  );
}
