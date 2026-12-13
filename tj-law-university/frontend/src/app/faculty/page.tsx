"use client";
import Link from "next/link";
import { useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Chips, Empty, ErrorBox, Loading, OriginBadge, PageHeader, Prose, Tabs } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { localName, useI18n } from "@/lib/i18n";
import type { Department, Origin } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Page = { id: number; section: string; slug: string; title: string; title_ru: string; title_en: string; body: string; body_ru: string; body_en: string; origin: Origin; source_title: string; source_url: string };
type Position = { id: number; category: string; title: string; person_name: string; reception_hours: string; room: string; phone: string; email: string; origin: Origin; source_title: string; source_url: string };
type Specialty = { id: number; code: string; name: string; name_ru: string; level: string; study_form: string; origin: Origin };
type Overview = { faculty: { name: string; university: string; founded_year: number | null; address: string; website: string; origin: Origin; source_title: string; source_url: string }; pages: Page[]; leadership: Position[]; departments: Department[]; specialties: Specialty[] };
type EventT = { id: number; kind: string; title: string; description: string; starts_at: string | null; location: string };
type News = { id: number; title: string; summary: string; published_at: string | null };
type Partner = { id: number; partner: string; country: string; agreement: string; signed_on: string | null; description: string };

const LEVEL: Record<string, string> = { bachelor: "Бакалавриат", master: "Магистратура", phd: "Доктор PhD" };
const FORM: Record<string, string> = { full_time: "рӯзона", distance: "фосилавӣ" };
const CAT: Record<string, string> = { leadership: "Роҳбарияти факултет", vice_dean: "Муовинони декан", deanery: "Деканат", council: "Шӯрои олимон" };
const EVENT_KINDS = [
  { key: "", label: "Ҳама" }, { key: "conference", label: "Конференсияҳо" }, { key: "seminar", label: "Семинарҳо" },
  { key: "olympiad", label: "Олимпиадаҳо" }, { key: "competition", label: "Озмунҳои илмӣ" },
];

type TabKey = "about" | "leadership" | "departments" | "specialties" | "news" | "events" | "international";

export default function FacultyPage() {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<TabKey>("about");
  const [eventKind, setEventKind] = useState("");
  const facs = useApi<Paginated<{ id: number }>>("/api/v1/faculty/faculties/");
  const fid = listOf(facs.data)[0]?.id;
  const ov = useApi<Overview>(fid ? `/api/v1/faculty/faculties/${fid}/overview/` : null);
  const news = useApi<Paginated<News>>(tab === "news" ? "/api/v1/faculty/news/" : null);
  const events = useApi<Paginated<EventT>>(tab === "events" ? `/api/v1/faculty/events/${eventKind ? `?kind=${eventKind}` : ""}` : null);
  const partners = useApi<Paginated<Partner>>(tab === "international" ? "/api/v1/faculty/partnerships/" : null);

  if (facs.loading || ov.loading) return <Loading />;
  if (!ov.data) return <><ErrorBox error={ov.error || facs.error} /><Empty>Маълумоти факултет ҳанӯз ворид нашудааст.</Empty></>;
  const o = ov.data;
  const body = (p: Page) => (lang === "ru" && p.body_ru) || (lang === "en" && p.body_en) || p.body;

  return (
    <>
      <PageHeader eyebrow={o.faculty.university} title={localName(o.faculty, lang)}
        subtitle={[o.faculty.founded_year ? `Таъсис: ${o.faculty.founded_year}` : null, o.faculty.address].filter(Boolean).join(" · ")}
        actions={<OriginBadge origin={o.faculty.origin} url={o.faculty.source_url} source={o.faculty.source_title} />} />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[
        { key: "about", label: "Маълумот" }, { key: "leadership", label: "Роҳбарият" }, { key: "departments", label: t("departments") },
        { key: "specialties", label: "Ихтисосҳо" }, { key: "news", label: t("news") }, { key: "events", label: "Чорабиниҳо" },
        { key: "international", label: "Ҳамкориҳои байналмилалӣ" },
      ]} />

      {tab === "about" ? (
        <div className="grid grid-2">
          {o.pages.filter((p) => p.section !== "international").map((p) => (
            <Card key={p.id} title={localName(p, lang)} actions={<OriginBadge origin={p.origin} url={p.source_url} source={p.source_title} />}>
              <Prose text={body(p)} />
            </Card>
          ))}
          <Card title="Захираҳои дигар" icon="link">
            <div className="stack">
              <Link href="/faculty/teachers"><Icon name="users" size={16} /> Ҳайати профессорону омӯзгорон</Link>
              <Link href="/courses"><Icon name="graduation" size={16} /> Самтҳои таълим ва нақшаҳои таълимӣ</Link>
              <Link href="/schedule"><Icon name="calendar" size={16} /> Ҷадвали дарсҳо ва тақвими академӣ</Link>
              {o.faculty.website ? <a href={o.faculty.website} target="_blank" rel="noopener noreferrer"><Icon name="globe" size={16} /> Сомонаи расмии факултет</a> : null}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "leadership" ? (
        <div className="grid grid-3">
          {o.leadership.map((p) => (
            <div key={p.id} className="card">
              <div className="tiny muted">{CAT[p.category] || p.category}</div>
              <h3 style={{ margin: "4px 0" }}>{p.title}</h3>
              <div style={{ fontFamily: "var(--font-serif)", fontSize: "1.1rem" }}>{p.person_name || <span className="muted">— маълумот ворид нашудааст —</span>}</div>
              {p.reception_hours ? <div className="small muted">Қабул: {p.reception_hours}</div> : null}
              <div className="mt" style={{ marginTop: 8 }}><OriginBadge origin={p.origin} url={p.source_url} source={p.source_title} /></div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "departments" ? (
        <div className="grid grid-auto">
          {o.departments.map((d) => (
            <Link key={d.id} href={`/faculty/departments/${d.slug}`} className="card module-card">
              <span className="module-icon"><Icon name="building" /></span>
              <strong style={{ fontFamily: "var(--font-serif)" }}>{localName(d, lang)}</strong>
              <span className="small muted">Мудир: {d.head_name || "ворид нашудааст"}</span>
              <div className="row"><Badge>{d.teacher_count ?? 0} омӯзгор</Badge><OriginBadge origin={d.origin} /></div>
            </Link>
          ))}
        </div>
      ) : null}

      {tab === "specialties" ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Рамз</th><th>Ихтисос</th><th>Сатҳ</th><th>Шакл</th><th>Манбаъ</th></tr></thead>
            <tbody>{o.specialties.map((s) => (
              <tr key={s.id}><td>{s.code || "—"}</td><td>{lang === "ru" && s.name_ru ? s.name_ru : s.name}</td><td>{LEVEL[s.level]}</td><td>{FORM[s.study_form]}</td><td><OriginBadge origin={s.origin} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}

      {tab === "news" ? (news.loading ? <Loading /> : listOf(news.data).length ? (
        <div className="stack">{listOf(news.data).map((n) => (
          <Card key={n.id} title={n.title}><div className="tiny muted mb">{fmtDate(n.published_at, lang)}</div><Prose text={n.summary} /></Card>
        ))}</div>
      ) : <Empty icon="info">Ахбор ҳанӯз нашр нашудааст.</Empty>) : null}

      {tab === "events" ? (
        <>
          <Chips items={EVENT_KINDS} value={eventKind} onChange={setEventKind} />
          <div className="stack mt">
            {listOf(events.data).length ? listOf(events.data).map((e) => (
              <Card key={e.id} title={e.title}><div className="small muted">{fmtDate(e.starts_at, lang)} · {e.location}</div><Prose text={e.description} /></Card>
            )) : <Empty icon="calendar">Чорабинӣ ҳанӯз ворид нашудааст.</Empty>}
          </div>
        </>
      ) : null}

      {tab === "international" ? (
        <div className="stack">
          {o.pages.filter((p) => p.section === "international").map((p) => <Card key={p.id} title={p.title}><Prose text={body(p)} /></Card>)}
          {listOf(partners.data).map((p) => (
            <Card key={p.id} title={p.partner}><div className="small muted">{p.country} · {p.agreement} · {fmtDate(p.signed_on, lang)}</div><Prose text={p.description} /></Card>
          ))}
        </div>
      ) : null}
    </>
  );
}
