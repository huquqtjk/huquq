"use client";
import { useState } from "react";

import { Badge, Card, Chips, Empty, Loading, OriginBadge, PageHeader, Pager, SearchInput, Tabs } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Department, Origin } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

type Pub = { id: number; title: string; kind: string; kind_label: string; authors: string; department_name: string | null; year: number | null; venue: string; url: string; abstract: string; origin: Origin };
type Project = { id: number; title: string; status: string; start_year: number | null; end_year: number | null; description: string; members: string };
type Comp = { id: number; kind: string; title: string; organizer: string; deadline: string | null; description: string; url: string };
type EventT = { id: number; kind: string; title: string; starts_at: string | null; location: string };
const KINDS = [
  { key: "", label: "Ҳама" }, { key: "article", label: "Мақолаҳо" }, { key: "monograph", label: "Монографияҳо" }, { key: "book", label: "Китобҳои илмӣ" },
  { key: "dissertation", label: "Диссертатсияҳо" }, { key: "abstract", label: "Авторефератҳо" }, { key: "conference", label: "Маърӯзаҳо" }, { key: "student", label: "Корҳои донишҷӯён" },
];
type TabKey = "pubs" | "events" | "projects" | "competitions";

export default function ResearchPage() {
  const { lang } = useI18n();
  const [tab, setTab] = useState<TabKey>("pubs");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [author, setAuthor] = useState("");
  const [dept, setDept] = useState("");
  const [page, setPage] = useState(1);
  const depts = useApi<Paginated<Department>>("/api/v1/faculty/departments/?page_size=50");
  const pubs = useApi<Paginated<Pub>>(tab === "pubs" ? `/api/v1/research-career/publications/${qs({ kind, search: q, author, department: dept, page })}` : null);
  const events = useApi<Paginated<EventT>>(tab === "events" ? "/api/v1/faculty/events/" : null);
  const projects = useApi<Paginated<Project>>(tab === "projects" ? "/api/v1/research-career/projects/" : null);
  const comps = useApi<Paginated<Comp>>(tab === "competitions" ? "/api/v1/research-career/competitions/" : null);

  return (
    <>
      <PageHeader eyebrow="TJ LAW RESEARCH" title="Маркази илмӣ" subtitle="Мақолаҳо, монографияҳо, диссертатсияҳо, конференсияҳо, лоиҳаҳо ва озмунҳо. Ҷустуҷӯ аз рӯйи муаллиф, мавзӯъ ва кафедра." />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[{ key: "pubs", label: "Нашрияҳо" }, { key: "events", label: "Конференсияҳо ва семинарҳо" }, { key: "projects", label: "Лоиҳаҳо" }, { key: "competitions", label: "Озмунҳо" }]} />
      {tab === "pubs" ? (
        <>
          <div className="row mb">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Мавзӯъ, калидвожаҳо…" />
            <input className="input" style={{ width: 200 }} placeholder="Муаллиф" value={author} onChange={(e) => { setAuthor(e.target.value); setPage(1); }} />
            <select className="select" style={{ width: 260 }} value={dept} onChange={(e) => { setDept(e.target.value); setPage(1); }} aria-label="Кафедра">
              <option value="">Ҳамаи кафедраҳо</option>{listOf(depts.data).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <Chips items={KINDS} value={kind} onChange={(k) => { setKind(k); setPage(1); }} />
          <div className="stack mt">
            {pubs.loading ? <Loading /> : listOf(pubs.data).length === 0 ? <Empty icon="microscope">Нашрияҳо ҳанӯз ворид нашудаанд.</Empty> : listOf(pubs.data).map((p) => (
              <Card key={p.id} title={p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a> : p.title}
                actions={<div className="row"><Badge tone="burgundy">{p.kind_label}</Badge><OriginBadge origin={p.origin} /></div>}>
                <div className="small"><strong>{p.authors}</strong>{p.year ? ` (${p.year})` : ""}{p.venue ? ` — ${p.venue}` : ""}</div>
                {p.department_name ? <div className="tiny muted">{p.department_name}</div> : null}
                {p.abstract ? <p className="small muted mt">{p.abstract}</p> : null}
              </Card>
            ))}
          </div>
          {pubs.data ? <Pager page={page} count={pubs.data.count} onChange={setPage} /> : null}
        </>
      ) : null}
      {tab === "events" ? <div className="stack">{listOf(events.data).length ? listOf(events.data).map((e) => <Card key={e.id} title={e.title}><div className="small muted">{fmtDate(e.starts_at, lang)} · {e.location}</div></Card>) : <Empty icon="calendar" />}</div> : null}
      {tab === "projects" ? <div className="stack">{listOf(projects.data).length ? listOf(projects.data).map((p) => <Card key={p.id} title={p.title}><div className="small muted">{p.start_year}–{p.end_year || "…"} · {p.members}</div><p className="small">{p.description}</p></Card>) : <Empty icon="layers" />}</div> : null}
      {tab === "competitions" ? <div className="stack">{listOf(comps.data).length ? listOf(comps.data).map((c) => <Card key={c.id} title={c.title}><div className="small muted">{c.organizer} · мӯҳлат: {fmtDate(c.deadline, lang)}</div><p className="small">{c.description}</p>{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer">Маълумоти бештар</a> : null}</Card>) : <Empty icon="sparkles" />}</div> : null}
    </>
  );
}
