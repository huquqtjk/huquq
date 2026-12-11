"use client";
import React, { useEffect, useState } from "react";
import { LANGS, useI18n } from "../lib/i18n";
import { Link, useNav } from "../lib/nav";
import { useSession } from "../lib/session";
import type { Role } from "../lib/types";
import { Icon } from "./Icon";
import { InstallBanner } from "./InstallBanner";
import { Logo } from "./ui";

export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  const { user, api, signedIn } = useSession();
  return (
    <div className="lang" role="group" aria-label={t("common.language")}>
      {LANGS.map((l) => (
        <button key={l.code} aria-pressed={lang === l.code} title={l.label} lang={l.code === "tj" ? "tg" : l.code}
          onClick={() => { setLang(l.code); if (user) api.updateMe({ language: l.code }).then(signedIn).catch(() => undefined); }}>{l.short}</button>
      ))}
    </div>
  );
}

export function DemoBanner() {
  const { api } = useSession();
  const { t } = useI18n();
  return <div className="banner-demo no-print" role="note">{api.mode === "mock" ? t("demo.banner_mock") : t("demo.banner")}</div>;
}

export function OfflineBanner() {
  const { online, offlineSession } = useSession();
  const { t } = useI18n();
  if (online && !offlineSession) return null;
  return <div className="banner-offline no-print" role="status"><Icon name="wifioff" size={16} /> {t("offline.banner")}</div>;
}

const PUBLIC_NAV = [
  ["/about", "nav.about"], ["/services", "nav.services"], ["/citizens", "nav.citizens"],
  ["/doctors", "nav.doctors"], ["/security", "nav.security"], ["/faq", "nav.faq"], ["/contact", "nav.contact"],
] as const;

export function homeFor(role: Role): string {
  return { citizen: "/patient", doctor: "/doctor", institution_admin: "/institution", national_admin: "/national", super_admin: "/super" }[role];
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { path } = useNav();
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <>
      <a className="skip" href="#main">{t("common.skip")}</a>
      <DemoBanner />
      <InstallBanner />
      <header className="site-header">
        <div className="container bar">
          <Link to="/" className="brand" aria-label="TJ MEDICAL"><Logo size={40} /><span>TJ MEDICAL<small>{t("brand.tagline")}</small></span></Link>
          <nav className={`site-nav ${open ? "open" : ""}`} aria-label={t("nav.main")}>
            {PUBLIC_NAV.map(([to, k]) => <Link key={to} to={to} aria-current={path === to ? "page" : undefined}>{t(k)}</Link>)}
            <Link className="nav-only-mobile" to={user ? homeFor(user.role) : "/login"}>{user ? t("nav.my_cabinet") : t("nav.login")}</Link>
          </nav>
          <button className="btn ghost sm menu-btn" aria-expanded={open} aria-label={t("nav.menu")} onClick={() => setOpen(!open)}><Icon name={open ? "x" : "menu"} /></button>
          <div className="row" style={{ gap: 8 }}>
            <LangSwitch />
            {user ? <Link className="btn sm hdr-login" to={homeFor(user.role)}>{t("nav.my_cabinet")}</Link>
              : <Link className="btn sm hdr-login" to="/login">{t("nav.login")}</Link>}
          </div>
        </div>
      </header>
      <OfflineBanner />
      <main id="main">{children}</main>
      <footer className="site-footer">
        <div className="container">
          <div className="cols">
            <div>
              <div className="brand" style={{ color: "#fff" }}><Logo size={36} /><span>TJ MEDICAL</span></div>
              <p className="small" style={{ marginTop: 10 }}>{t("footer.about")}</p>
            </div>
            <div>
              <h4>{t("footer.portal")}</h4>
              <div className="stack tight small">
                <Link to="/citizens">{t("nav.citizens")}</Link><Link to="/doctors">{t("nav.doctors")}</Link>
                <Link to="/security">{t("nav.security")}</Link><Link to="/faq">{t("nav.faq")}</Link>
              </div>
            </div>
            <div>
              <h4>{t("footer.legal")}</h4>
              <div className="stack tight small">
                <Link to="/privacy">{t("nav.privacy")}</Link><Link to="/terms">{t("nav.terms")}</Link><Link to="/contact">{t("nav.contact")}</Link>
              </div>
            </div>
            <div>
              <h4>{t("footer.project")}</h4>
              <p className="small">Developer &amp; Project Initiator: Lakimov Abdurahmon</p>
              <p className="tiny">{t("footer.notice")}</p>
            </div>
          </div>
          <p className="tiny" style={{ marginTop: 20, opacity: .8 }}>© 2026 TJ MEDICAL · {t("footer.version")} 1.0.0-prototype</p>
        </div>
      </footer>
    </>
  );
}

export interface NavItem { to: string; label: string; icon: string; badge?: number }

export function AppShell({ title, items, primary, children, actions }: { title: string; items: NavItem[]; primary: string[]; children: React.ReactNode; actions?: React.ReactNode }) {
  const { t } = useI18n();
  const { path, go } = useNav();
  const { user, logout, api } = useSession();
  const [more, setMore] = useState(false);
  const [unread, setUnread] = useState(0);
  useEffect(() => setMore(false), [path]);
  useEffect(() => { api.notifications().then((n) => setUnread(n.filter((x) => !x.read).length)).catch(() => undefined); }, [api, path]);
  const active = (to: string) => path === to || (to !== items[0]?.to && path.startsWith(to + "/"));
  const tabItems = items.filter((i) => primary.includes(i.to)).slice(0, 4);
  const homeBase = items[0]?.to || "/";
  const doLogout = async () => { await logout(); go("/login", { replace: true }); };
  return (
    <div className="app">
      <a className="skip" href="#content">{t("common.skip")}</a>
      <aside className="side" aria-label={t("nav.main")}>
        <Link to={homeBase} className="brand"><Logo size={38} /><span>TJ MEDICAL<small>{t(`role.${user?.role}`)}</small></span></Link>
        {items.map((i) => (
          <Link key={i.to} to={i.to} className="nav" aria-current={active(i.to) ? "page" : undefined}>
            <Icon name={i.icon} size={20} /><span>{i.label}</span>{i.badge ? <span className="badge red" style={{ marginLeft: "auto" }}>{i.badge}</span> : null}
          </Link>
        ))}
        <div className="who">
          <div style={{ color: "#fff", fontWeight: 600 }}>{user?.full_name}</div>
          <div className="tiny">{user?.doctor?.specialty || user?.institution?.name || user?.username}</div>
          <button className="btn ghost sm" style={{ color: "#fff", marginTop: 8, paddingLeft: 0 }} onClick={doLogout}><Icon name="logout" size={18} />{t("nav.logout")}</button>
        </div>
      </aside>
      <div className="main">
        <DemoBanner />
        <OfflineBanner />
        <div className="topbar">
          <h1>{title}</h1>
          <span className="spacer" />
          {actions}
          <Link to={`${homeBase}/notifications`} className="btn ghost sm bell" aria-label={t("nav.notifications")}>
            <Icon name="bell" />{unread > 0 && <span className="dot" aria-label={String(unread)} />}
          </Link>
          <LangSwitch />
        </div>
        <div className="content" id="content">{children}</div>
      </div>
      <nav className="tabbar no-print" aria-label={t("nav.main")}>
        {tabItems.map((i) => (
          <Link key={i.to} to={i.to} aria-current={active(i.to) ? "page" : undefined}><Icon name={i.icon} size={22} /><span>{i.label}</span></Link>
        ))}
        <button onClick={() => setMore(true)} aria-haspopup="dialog"><Icon name="more" size={22} /><span>{t("nav.more")}</span></button>
      </nav>
      {more && (
        <>
          <div className="sheet-back" onClick={() => setMore(false)} />
          <div className="sheet" role="dialog" aria-label={t("nav.more")}>
            {items.map((i) => (
              <Link key={i.to} to={i.to} className="nav" aria-current={active(i.to) ? "page" : undefined}><Icon name={i.icon} size={20} />{i.label}</Link>
            ))}
            <button className="btn secondary block" style={{ marginTop: 10 }} onClick={doLogout}><Icon name="logout" size={18} />{t("nav.logout")}</button>
          </div>
        </>
      )}
    </div>
  );
}
