"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api, asset } from "@/lib/api";
import { STAFF, useAuth } from "@/lib/auth";
import { type DictKey, type Lang, useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

import Icon, { type IconName } from "./Icon";

type NavItem = { href: string; key: DictKey; icon: IconName; staff?: boolean };

const NAV: { group: DictKey; items: NavItem[] }[] = [
  { group: "study", items: [
    { href: "/dashboard", key: "dashboard", icon: "home" },
    { href: "/faculty", key: "faculty", icon: "building" },
    { href: "/courses", key: "courses", icon: "graduation" },
    { href: "/subjects", key: "subjects", icon: "layers" },
    { href: "/schedule", key: "schedule", icon: "calendar" },
    { href: "/assignments", key: "assignments", icon: "note" },
    { href: "/exams", key: "exams", icon: "clipboard" },
  ] },
  { group: "resources", items: [
    { href: "/library", key: "library", icon: "bookOpen" },
    { href: "/audio", key: "audio", icon: "headphones" },
    { href: "/legislation", key: "legislation", icon: "scale" },
    { href: "/languages", key: "languages", icon: "globe" },
    { href: "/ai", key: "ai", icon: "sparkles" },
  ] },
  { group: "practice_group", items: [
    { href: "/practice", key: "practice", icon: "gavel" },
    { href: "/simulator", key: "simulator", icon: "shield" },
    { href: "/documents", key: "documents", icon: "file" },
    { href: "/research", key: "research", icon: "microscope" },
    { href: "/career", key: "career", icon: "briefcase" },
  ] },
  { group: "system", items: [
    { href: "/admin", key: "admin", icon: "settings", staff: true },
  ] },
];

const BOTTOM: NavItem[] = [
  { href: "/dashboard", key: "b_home", icon: "home" },
  { href: "/schedule", key: "b_schedule", icon: "calendar" },
  { href: "/library", key: "b_library", icon: "bookOpen" },
  { href: "/ai", key: "b_ai", icon: "sparkles" },
  { href: "/profile", key: "profile", icon: "user" },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { hasRole } = useAuth();
  return (
    <aside className="sidebar">
      <Link href="/" className="brand" onClick={onNavigate} style={{ textDecoration: "none" }}>
        <img src={asset("/logo.png")} alt="Нишони Факултети ҳуқуқшиносии ДМТ" width={52} height={52} />
        <div>
          <div className="brand-title">TJ LAW UNIVERSITY</div>
          <div className="brand-sub">{t("faculty_short")}</div>
        </div>
      </Link>
      <nav aria-label="Менюи асосӣ">
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.staff || hasRole(...STAFF));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <div className="nav-group">{t(g.group)}</div>
              {items.map((i) => {
                const active = pathname === i.href || (i.href !== "/" && pathname?.startsWith(i.href + "/"));
                return (
                  <Link key={i.href} href={i.href} onClick={onNavigate} className={`nav-link ${active ? "active" : ""}`}>
                    <Icon name={i.icon} size={18} /> {t(i.key)}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  return online;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [unread, setUnread] = useState(0);
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const online = useOnline();

  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => {
    if (!user) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api<{ count: number }>("/api/v1/core/notifications/unread_count/");
        if (!stop) setUnread(r.count);
      } catch { /* офлайн */ }
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => { stop = true; clearInterval(id); };
  }, [user]);

  return (
    <div className="shell">
      <Sidebar />
      {drawer ? (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <div className="drawer"><Sidebar onNavigate={() => setDrawer(false)} /></div>
        </>
      ) : null}
      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setDrawer(true)} aria-label="Меню"><Icon name="menu" /></button>
          <Link href="/" className="mobile-only row" style={{ gap: 8, color: "inherit", textDecoration: "none" }}>
            <img src={asset("/logo.png")} alt="" width={30} height={30} />
            <strong style={{ fontFamily: "var(--font-serif)" }}>TJ LAW</strong>
          </Link>
          <div className="grow" />
          <select className="select" style={{ width: 76, padding: "7px 8px" }} value={lang} aria-label={t("language")}
            onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="tg">ТҶ</option><option value="ru">RU</option><option value="en">EN</option>
          </select>
          <button className="icon-btn" onClick={toggle} aria-label={t("theme")} title={t("theme")}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          </button>
          {user ? (
            <>
              <Link href="/notifications" className="icon-btn" aria-label={t("notifications")}>
                <Icon name="bell" size={18} />
                {unread > 0 ? <span className="dot">{unread > 99 ? "99+" : unread}</span> : null}
              </Link>
              <Link href="/profile" className="btn secondary sm desktop-only" style={{ maxWidth: 220, overflow: "hidden" }}>
                <Icon name="user" size={16} /> {user.first_name || user.username}
              </Link>
              <button className="icon-btn desktop-only" aria-label={t("logout")} title={t("logout")}
                onClick={async () => { await logout(); router.push("/"); }}>
                <Icon name="logout" size={18} />
              </button>
            </>
          ) : (
            <Link href="/login" className="btn sm">{t("login")}</Link>
          )}
        </header>
        {!online ? <div className="alert info" style={{ borderRadius: 0 }}>{t("offline")}</div> : null}
        <main className="content" id="main">{children}</main>
        <footer className="footer">
          © TJ LAW UNIVERSITY — Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон
        </footer>
      </div>
      <nav className="bottom-nav" aria-label="Менюи поён">
        {BOTTOM.map((i) => (
          <Link key={i.href} href={i.href} className={pathname?.startsWith(i.href) ? "active" : ""}>
            <Icon name={i.icon} size={20} />
            <span>{t(i.key)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
