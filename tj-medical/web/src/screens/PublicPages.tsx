"use client";
import React, { useState } from "react";
import { Icon } from "../components/Icon";
import { PublicLayout } from "../components/Layout";
import { MedCard } from "../components/Medical";
import { Button, Field } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { Link } from "../lib/nav";

export const CONTACT_EMAIL = "info@tjmedical.example.tj"; // replace with the official address before launch

const PageHead = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="page-head"><div className="container"><h1>{title}</h1>{sub && <p>{sub}</p>}</div></div>
);

function Paras({ prefix, n }: { prefix: string; n: number }) {
  const { t } = useI18n();
  return <>{Array.from({ length: n }, (_, i) => <p key={i}>{t(`${prefix}.p${i + 1}`)}</p>)}</>;
}

function Features({ prefix, items }: { prefix: string; items: [string, string][] }) {
  const { t } = useI18n();
  return (
    <div className="grid">
      {items.map(([key, icon]) => (
        <div key={key} className="tile" style={{ cursor: "default" }}><span className="ico"><Icon name={icon} /></span>
          <span><b>{t(`${prefix}.${key}.t`)}</b><span className="small muted">{t(`${prefix}.${key}.d`)}</span></span></div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { t } = useI18n();
  const sample = { id: 0, card_number: "TJM482109375512", first_name: t("home.sample_first"), last_name: t("home.sample_last"), patronymic: "", birth_date: "1985-04-12", sex: "female" as const,
    address: "", phone: "", email: "", blood_type: "A(II) Rh+", emergency_contact_name: "", emergency_contact_phone: "", primary_institution: { id: 0, name: t("home.sample_inst") },
    identity_verified_at: null, photo_url: null, public_emergency_enabled: false };
  return (
    <PublicLayout>
      <section className="hero">
        <div className="container grid-hero">
          <div>
            <span className="badge" style={{ background: "rgba(255,255,255,.14)", color: "#fff" }}>{t("home.kicker")}</span>
            <h1 style={{ marginTop: 14 }}>{t("home.title")}</h1>
            <p className="lead">{t("home.lead")}</p>
            <div className="row" style={{ marginTop: 22 }}>
              <Link className="btn white" to="/register">{t("home.cta_register")}</Link>
              <Link className="btn outline-white" to="/login">{t("home.cta_login")}</Link>
            </div>
            <div className="row small" style={{ marginTop: 18, color: "#cfe0f3", gap: 18 }}>
              <span><Icon name="lock" size={16} /> {t("home.trust1")}</span><span><Icon name="wifioff" size={16} /> {t("home.trust2")}</span><span><Icon name="globe" size={16} /> TJ · RU · EN</span>
            </div>
          </div>
          <div aria-hidden="true"><MedCard patient={sample} /></div>
        </div>
      </section>
      <section className="section">
        <div className="container stack">
          <h2>{t("home.features")}</h2>
          <Features prefix="home.f" items={[["card", "card"], ["doctors", "stetho"], ["offline", "wifioff"], ["qr", "qr"], ["emergency", "zap"], ["control", "key"], ["reminders", "clock"], ["security", "shield"]]} />
        </div>
      </section>
      <section className="section alt">
        <div className="container grid two">
          <div><h2>{t("home.how")}</h2>
            <ol className="stack tight">{[1, 2, 3, 4].map((i) => <li key={i}><b>{t(`home.step${i}.t`)}</b><div className="muted small">{t(`home.step${i}.d`)}</div></li>)}</ol></div>
          <div className="card"><h3>{t("home.platforms")}</h3><p className="small muted">{t("home.platforms_d")}</p>
            <div className="chips">{["iPhone · iOS", "Android", "Windows", "macOS", "Tablet", "Web"].map((p) => <span key={p} className="badge blue">{p}</span>)}</div>
            <div className="row" style={{ marginTop: 16 }}><Link className="btn" to="/citizens">{t("nav.citizens")}</Link><Link className="btn secondary" to="/doctors">{t("nav.doctors")}</Link></div></div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function AboutPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("about.title")} sub={t("about.sub")} />
      <div className="container section prose"><Paras prefix="about" n={5} />
        <h2>{t("about.goals")}</h2><ul>{[1, 2, 3, 4, 5].map((i) => <li key={i}>{t(`about.g${i}`)}</li>)}</ul>
        <div className="card"><b>Developer &amp; Project Initiator:</b> Lakimov Abdurahmon</div></div>
    </PublicLayout>
  );
}

export function ServicesPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("services.title")} sub={t("services.sub")} />
      <div className="container section"><Features prefix="services" items={[["card", "card"], ["access", "key"], ["appointments", "calendar"], ["labs", "flask"], ["reminders", "clock"], ["pdf", "download"], ["institutions", "building"], ["fhir", "sync"]]} /></div>
    </PublicLayout>
  );
}

export function CitizensPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("citizens.title")} sub={t("citizens.sub")} />
      <div className="container section prose">
        <h2>{t("citizens.how")}</h2>
        <ol>{[1, 2, 3, 4, 5].map((i) => <li key={i}>{t(`citizens.s${i}`)}</li>)}</ol>
        <h2>{t("citizens.rights")}</h2>
        <ul>{[1, 2, 3, 4, 5].map((i) => <li key={i}>{t(`citizens.r${i}`)}</li>)}</ul>
        <div className="row"><Link className="btn" to="/register">{t("home.cta_register")}</Link><Link className="btn secondary" to="/faq">{t("nav.faq")}</Link></div>
      </div>
    </PublicLayout>
  );
}

export function DoctorsInfoPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("doctors.title")} sub={t("doctors.sub")} />
      <div className="container section prose">
        <ul>{[1, 2, 3, 4, 5, 6].map((i) => <li key={i}>{t(`doctors.f${i}`)}</li>)}</ul>
        <h2>{t("doctors.rules")}</h2>
        <ul>{[1, 2, 3, 4].map((i) => <li key={i}>{t(`doctors.r${i}`)}</li>)}</ul>
        <Link className="btn" to="/login?staff">{t("doctors.login")}</Link>
      </div>
    </PublicLayout>
  );
}

export function SecurityPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("security.title")} sub={t("security.sub")} />
      <div className="container section stack">
        <Features prefix="security" items={[["tls", "lock"], ["encrypt", "shield"], ["mfa", "key"], ["rbac", "users"], ["audit", "history"], ["offline", "wifioff"], ["qr", "qr"], ["backup", "download"]]} />
        <div className="card prose"><h3>{t("security.standards")}</h3><p className="small">HL7 FHIR R4 · ICD-10 (ICD-11 ready) · DICOM · ISO/IEC 27001 · ISO 27799 · WCAG 2.2 · OWASP ASVS</p><p className="small muted">{t("security.standards_note")}</p></div>
      </div>
    </PublicLayout>
  );
}

export function FaqPage() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <PageHead title={t("faq.title")} />
      <div className="container section faq prose">
        {Array.from({ length: 10 }, (_, i) => (
          <details key={i}><summary>{t(`faq.q${i + 1}`)}</summary><p style={{ marginTop: 8 }}>{t(`faq.a${i + 1}`)}</p></details>
        ))}
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  const { t } = useI18n();
  const [f, setF] = useState({ name: "", email: "", message: "" });
  const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("TJ MEDICAL — " + f.name)}&body=${encodeURIComponent(`${f.message}\n\n${f.name} <${f.email}>`)}`;
  return (
    <PublicLayout>
      <PageHead title={t("contact.title")} sub={t("contact.sub")} />
      <div className="container section grid two">
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); window.location.href = href; }}>
          <Field label={t("contact.name")} htmlFor="cn"><input id="cn" className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label={t("contact.email")} htmlFor="ce"><input id="ce" className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label={t("contact.message")} htmlFor="cm"><textarea id="cm" className="input" required value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
          <Button type="submit" icon="mail">{t("contact.send")}</Button>
          <p className="tiny muted">{t("contact.no_medical")}</p>
        </form>
        <div className="card stack">
          <div className="row"><Icon name="mail" /><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></div>
          <div className="row"><Icon name="pin" /><span>{t("contact.address")}</span></div>
          <div className="alert warn small"><Icon name="phone" size={18} />{t("contact.emergency")}</div>
          <p className="small muted">{t("contact.placeholder_note")}</p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { t } = useI18n();
  const n = kind === "privacy" ? 10 : 8;
  return (
    <PublicLayout>
      <PageHead title={t(`${kind}.title`)} sub={t("legal.draft")} />
      <div className="container section prose">
        {Array.from({ length: n }, (_, i) => <React.Fragment key={i}><h2>{t(`${kind}.h${i + 1}`)}</h2><p>{t(`${kind}.p${i + 1}`)}</p></React.Fragment>)}
      </div>
    </PublicLayout>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return <PublicLayout><div className="container section center"><h1>404</h1><p>{t("common.not_found")}</p><Link className="btn" to="/">{t("nav.home")}</Link></div></PublicLayout>;
}
