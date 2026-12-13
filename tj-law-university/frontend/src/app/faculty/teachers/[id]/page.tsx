"use client";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Badge, Card, Empty, ErrorBox, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { hhmm, WEEKDAYS } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { ScheduleEntry, Teacher } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function TeacherPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useI18n();
  const { data: t, loading, error } = useApi<Teacher>(`/api/v1/faculty/teachers/${id}/`);
  const sched = useApi<ScheduleEntry[]>(`/api/v1/faculty/teachers/${id}/schedule/`);
  const pubs = useApi<Paginated<{ id: number; title: string; year: number | null; venue: string }>>(`/api/v1/research-career/publications/?teacher=${id}`);
  const books = useApi<Paginated<{ id: number; title: string; year: number | null }>>(`/api/v1/library/books/?author_teachers=${id}`);
  if (loading) return <Loading />;
  if (!t) return <ErrorBox error={error} />;
  const missing = <span className="muted">— пас аз тасдиқ ворид мешавад —</span>;
  return (
    <>
      <PageHeader eyebrow={t.department_name || "Омӯзгор"} title={t.display_name}
        subtitle={t.aliases.length ? `Шаклҳои дигари навишт: ${t.aliases.join(", ")}` : undefined}
        actions={<OriginBadge origin={t.origin} source={t.source_title} />} />
      <div className="grid profile-grid">
        <div className="card" style={{ textAlign: "center" }}>
          {t.photo ? <img src={t.photo} alt={t.display_name} style={{ borderRadius: 12 }} /> : (
            <div style={{ height: 180, display: "grid", placeItems: "center", background: "var(--surface-2)", borderRadius: 12, fontFamily: "var(--font-serif)", fontSize: "3rem", color: "var(--muted)" }}>
              {t.short_name.slice(0, 1)}
            </div>
          )}
          {t.title_hint ? <div className="mt"><Badge tone="gold">{t.title_hint}</Badge></div> : null}
        </div>
        <div className="grid grid-2">
          <Card title="Дараҷаи илмӣ">{t.academic_degree || missing}</Card>
          <Card title="Унвони илмӣ">{t.academic_title || missing}</Card>
          <Card title="Тарҷумаи ҳол">{t.biography ? <Prose text={t.biography} /> : missing}</Card>
          <Card title="Самтҳои илмӣ">{t.research_areas ? <Prose text={t.research_areas} /> : missing}</Card>
          <Card title="Фанҳои таълимӣ">
            {t.subjects.length ? <div className="chips">{t.subjects.map((s) => <Link className="chip" key={s.id} href={`/subjects/${s.slug}`}>{s.name}</Link>)}</div> : <Empty />}
          </Card>
          <Card title="Ҷадвали дарсҳо">
            {(sched.data || []).length ? (sched.data || []).map((e) => (
              <div key={e.id} className="small">{WEEKDAYS[lang][e.weekday]} {hhmm(e.start_time)} — {e.subject_name}, {e.group_code}, ауд. {e.room_code}</div>
            )) : <Empty />}
          </Card>
          <Card title="Мақолаҳо">{listOf(pubs.data).length ? listOf(pubs.data).map((p) => <div key={p.id} className="small">{p.title} ({p.year}) {p.venue}</div>) : <Empty />}</Card>
          <Card title="Китобҳо ва маводи таълимӣ">{listOf(books.data).length ? listOf(books.data).map((b) => <div key={b.id} className="small"><Link href={`/library/${b.id}`}>{b.title}</Link> {b.year}</div>) : <Empty />}</Card>
        </div>
      </div>
    </>
  );
}
