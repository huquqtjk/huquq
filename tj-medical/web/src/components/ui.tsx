"use client";
import React, { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/i18n";
import { ApiError } from "../lib/types";
import { Icon } from "./Icon";

export const assets = { logo: "/brand/logo-256.png" };

export function Logo({ size = 40 }: { size?: number }) {
  return <img src={assets.logo} width={size} height={size} alt="" style={{ borderRadius: size / 4 }} />;
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success" | "white" | "outline-white";
  size?: "sm" | "md"; block?: boolean; loading?: boolean; icon?: string;
};
export function Button({ variant = "primary", size = "md", block, loading, icon, className = "", children, disabled, ...rest }: BtnProps) {
  const cls = ["btn", variant !== "primary" ? variant : "", size === "sm" ? "sm" : "", block ? "block" : "", className].filter(Boolean).join(" ");
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" style={{ width: 18, height: 18, margin: 0, borderWidth: 2 }} /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  );
}

export function Badge({ tone = "", children }: { tone?: "" | "blue" | "green" | "red" | "amber" | "navy"; children: React.ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export const Spinner = () => <div className="spinner" role="status" aria-label="…" />;
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={wide ? { width: "min(820px, 100%)" } : undefined}>
        <div className="row between" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label={t("common.close")}><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((x) => (
        <button key={x.id} role="tab" aria-selected={value === x.id} onClick={() => onChange(x.id)}>{x.label}</button>
      ))}
    </div>
  );
}

/** Human-readable message for an API error code. */
export function useErr() {
  const { t } = useI18n();
  return (e: any): string => {
    if (!e) return "";
    if (e instanceof ApiError || e?.code) {
      const key = `err.${e.code}`;
      const msg = t(key);
      if (msg !== key) {
        if (e.code === "validation_failed" && e.body?.fields) return `${msg}: ${Object.keys(e.body.fields).join(", ")}`;
        if (e.code === "fields_required" && e.body?.fields) return `${msg}: ${e.body.fields.join(", ")}`;
        return msg;
      }
      return e.body?.detail ? String(e.body.detail) : e.code;
    }
    return t("err.network");
  };
}

export function ErrorBox({ error }: { error: any }) {
  const msg = useErr()(error);
  if (!error) return null;
  return <div className="alert danger" role="alert"><Icon name="alert" size={20} /><span>{msg}</span></div>;
}

let toastFn: ((m: string) => void) | null = null;
export const toast = (m: string) => toastFn?.(m);
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let timer: any;
    toastFn = (m) => { setMsg(m); clearTimeout(timer); timer = setTimeout(() => setMsg(null), 3200); };
    return () => { toastFn = null; clearTimeout(timer); };
  }, []);
  return msg ? <div className="toast" role="status" aria-live="polite">{msg}</div> : null;
}

/** Android app (WebView) bridge: saving files and printing go through native code. */
const bridge = (): any => (typeof window !== "undefined" ? (window as any).AndroidBridge : undefined);

export function printPage(title = "TJ MEDICAL") {
  if (bridge()?.print) bridge().print(title);
  else window.print();
}

export function saveBlob(blob: Blob, name: string) {
  if (bridge()?.saveFile) {
    const r = new FileReader();
    r.onload = () => bridge().saveFile(name, String(r.result).split(",")[1] || "", blob.type || "application/octet-stream");
    r.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Async action helper: tracks busy/error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<any>(null);
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true); setError(null);
    try { return await fn(); } catch (e) { setError(e); return undefined; } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}
