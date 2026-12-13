"use client";
import { useEffect } from "react";

import { useI18n } from "@/lib/i18n";
import type { Origin } from "@/lib/types";

import Icon, { type IconName } from "./Icon";

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, icon, children, className = "", actions }: { title?: React.ReactNode; icon?: IconName; children?: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {title ? (
        <div className="card-title row between">
          <div className="row">
            {icon ? <span className="module-icon" style={{ width: 34, height: 34, borderRadius: 10 }}><Icon name={icon} size={18} /></span> : null}
            <h3>{title}</h3>
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Badge({ children, tone }: { children: React.ReactNode; tone?: "gold" | "burgundy" | "green" | "amber" | "red" }) {
  return <span className={`badge ${tone || ""}`}>{children}</span>;
}

export function OriginBadge({ origin, source, url }: { origin?: Origin; source?: string; url?: string }) {
  const { t } = useI18n();
  if (!origin) return null;
  const tone = origin === "official" ? "green" : origin === "verified" ? "gold" : origin === "demo" ? "red" : "amber";
  const label = t(`origin_${origin}` as "origin_official");
  const badge = <Badge tone={tone}>{label}</Badge>;
  if (url) return <a href={url} target="_blank" rel="noopener noreferrer" title={source}>{badge}</a>;
  return <span title={source}>{badge}</span>;
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="loading" />;
}

export function Loading() {
  const { t } = useI18n();
  return <div className="row muted" style={{ padding: 24 }}><Spinner /> {t("loading")}</div>;
}

export function ErrorBox({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div className="alert error row between">
      <span>{error}</span>
      {onRetry ? <button className="btn sm secondary" onClick={onRetry}>Аз нав кӯшиш</button> : null}
    </div>
  );
}

export function Empty({ children, icon = "info" }: { children?: React.ReactNode; icon?: IconName }) {
  const { t } = useI18n();
  return (
    <div className="empty">
      <Icon name={icon} size={28} />
      <div style={{ marginTop: 8 }}>{children || t("empty")}</div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const { t } = useI18n();
  return (
    <label className="search" style={{ flex: 1, minWidth: 220 }}>
      <span className="sr-only">{t("search")}</span>
      <Icon name="search" size={18} />
      <input className="input" type="search" value={value} placeholder={placeholder || t("search")} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tb) => (
        <button key={tb.key} role="tab" aria-selected={value === tb.key} className={`tab ${value === tb.key ? "active" : ""}`} onClick={() => onChange(tb.key)}>
          {tb.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string | number>({ items, value, onChange }: { items: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <div className="chips">
      {items.map((it) => (
        <button key={String(it.key)} className={`chip ${value === it.key ? "active" : ""}`} onClick={() => onChange(it.key)}>{it.label}</button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between mb">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Пӯшидан"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <span className="tiny muted">{hint}</span> : null}
    </div>
  );
}

/** Матни оддӣ: сатрҳои холӣ — сархатҳо, сатрҳои бо «•», «-» ё «1.» оғозшаванда — рӯйхат. */
export function Prose({ text, className = "" }: { text?: string | null; className?: string }) {
  if (!text) return null;
  const blocks = text.split(/\n{2,}/);
  return (
    <div className={`prose ${className}`}>
      {blocks.map((b, i) => {
        const lines = b.split("\n").filter(Boolean);
        const isList = lines.length > 1 && lines.every((l) => /^\s*(•|-|\d+[.)])\s+/.test(l));
        if (isList) {
          const ordered = /^\s*\d/.test(lines[0]);
          const items = lines.map((l, j) => <li key={j}>{l.replace(/^\s*(•|-|\d+[.)])\s+/, "")}</li>);
          return ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
        }
        return <p key={i}>{lines.map((l, j) => (<span key={j}>{l}{j < lines.length - 1 ? <br /> : null}</span>))}</p>;
      })}
    </div>
  );
}

export function Stat({ label, value, icon }: { label: string; value: React.ReactNode; icon?: IconName }) {
  return (
    <div className="card stat">
      <div className="row between"><span className="label">{label}</span>{icon ? <Icon name={icon} size={18} /> : null}</div>
      <span className="value">{value ?? "—"}</span>
    </div>
  );
}

export function Pager({ page, count, pageSize = 20, onChange }: { page: number; count: number; pageSize?: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="row mt" style={{ justifyContent: "center" }}>
      <button className="btn sm secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}><Icon name="chevronLeft" size={16} /></button>
      <span className="small muted">{page} / {pages}</span>
      <button className="btn sm secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}><Icon name="chevronRight" size={16} /></button>
    </div>
  );
}
