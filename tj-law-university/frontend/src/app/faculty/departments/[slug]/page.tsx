"use client";
import Link from "next/link";
import { useParams } from "next/navigation";

import Icon from "@/components/Icon";
import { Badge, Card, Empty, ErrorBox, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { localName, useI18n } from "@/lib/i18n";
import type { Department, TeacherBrief } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Detail = Department & {
  teachers: TeacherBrief[]; subjects: { id: number; name: string; slug: string }[];
  books: { id: number; title: string; authors: string; year: number | null }[];
  publications: { id: number; title: string; authors: string; year: number | null; kind: string }[];
  events: { id: number; title: string; kind: string; starts_at: string | null }[];
  news: { id: number; title: string; published_at: string | null }[];
};

export default function DepartmentPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang } = useI18n();
  const { data: d, error, loading } = useApi<Detail>(`/api/v1/faculty/departments/${encodeURIComponent(slug)}/`);
  if (loading) return <Loading />;
  if (!d) return <ErrorBox error={error} />;
  const missing = <span className="muted">— ворид нашудааст —</span>;
  return (
    <>
      <PageHeader eyebrow="Кафедра" title={localName(d, lang)} subtitle={d.name_ru}
        actions={<><OriginBadge origin={d.origin} url={d.source_url} source={d.source_title} /><Link className="btn secondary sm" href="/faculty">← Факултет</Link></>} />
      <div className="grid grid-3 mb">
        <Card title="Мудири кафедра" icon="user">{d.head_name || missing}</Card>
        <Card title="Таърихи таъсис" icon="calendar">{d.founded_year || missing}</Card>
        <Card title="Тамос" icon="info">
          <div className="small">{d.room ? <>Ҳуҷра: {d.room}<br /></> : null}{d.phone ? <>Тел.: {d.phone}<br /></> : null}{d.email || null}</div>
          {!d.room && !d.phone && !d.email ? missing : null}
        </Card>
      </div>
      <div className="grid grid-2">
        <Card title="Самти илмӣ" icon="microscope">{d.research_area ? <Prose text={d.research_area} /> : missing}</Card>
        <Card title="Тавсиф ва барномаҳои таълимӣ" icon="layers">{d.description || d.programs ? <><Prose text={d.description} /><Prose text={d.programs} /></> : missing}</Card>
        <Card title={`Ҳайати омӯзгорон (${d.teachers.length})`} icon="users">
          {d.teachers.length ? d.teachers.map((t) => (
            <div key={t.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px dashed var(--border)" }}>
              <Link href={`/faculty/teachers/${t.id}`}>{t.display_name}</Link>
              <span className="small muted">{t.academic_title || t.title_hint}</span>
            </div>
          )) : <Empty>Омӯзгорон ба кафедра ҳанӯз пайваст нашудаанд.</Empty>}
        </Card>
        <Card title="Фанҳои таълимӣ" icon="layers">
          {d.subjects.length ? <div className="chips">{d.subjects.map((s) => <Link key={s.id} className="chip" href={`/subjects/${s.slug}`}>{s.name}</Link>)}</div> : <Empty />}
        </Card>
        <Card title="Китобҳои кафедра" icon="book">
          {d.books.length ? d.books.map((b) => <div key={b.id}><Link href={`/library/${b.id}`}>{b.title}</Link> <span className="small muted">{b.authors} {b.year}</span></div>) : <Empty />}
        </Card>
        <Card title="Мақолаҳои илмӣ" icon="file">
          {d.publications.length ? d.publications.map((p) => <div key={p.id} className="small">{p.authors}. {p.title} ({p.year})</div>) : <Empty />}
        </Card>
        <Card title="Конференсияҳо ва чорабиниҳо" icon="calendar">
          {d.events.length ? d.events.map((e) => <div key={e.id} className="small"><Badge>{e.kind}</Badge> {e.title} — {fmtDate(e.starts_at, lang)}</div>) : <Empty />}
        </Card>
        <Card title="Ахбор" icon="bell">
          {d.news.length ? d.news.map((n) => <div key={n.id} className="small"><Icon name="chevronRight" size={12} /> {n.title}</div>) : <Empty />}
        </Card>
      </div>
    </>
  );
}
