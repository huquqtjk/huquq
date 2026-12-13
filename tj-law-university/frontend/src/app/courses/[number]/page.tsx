"use client";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Badge, Card, Empty, ErrorBox, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { hhmm, WEEKDAYS } from "@/lib/format";
import { localName, useI18n } from "@/lib/i18n";
import type { SubjectListItem } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Overview = {
  course: { id: number; number: number; title: string; description: string; learning_outcomes: string };
  semester: { academic_year: string; number: number } | null;
  groups: { id: number; code: string; language: string; shift: number }[];
  subjects: SubjectListItem[];
  electives: { id: number; title: string; weekday: number; start_time: string; room_code: string | null; teacher_text: string; enrolled: boolean }[];
};

export default function CoursePage() {
  const { number } = useParams<{ number: string }>();
  const { lang } = useI18n();
  const courses = useApi<Paginated<{ id: number; number: number }>>("/api/v1/academics/courses/");
  const cid = listOf(courses.data).find((c) => String(c.number) === number)?.id;
  const { data, loading, error } = useApi<Overview>(cid ? `/api/v1/academics/courses/${cid}/overview/` : null);
  if (courses.loading || loading) return <Loading />;
  if (!data) return <ErrorBox error={error || "Курс ёфт нашуд"} />;
  return (
    <>
      <PageHeader eyebrow="Курс" title={data.course.title}
        subtitle={data.semester ? `${data.semester.academic_year}, нимсолаи ${data.semester.number}` : undefined}
        actions={<Link href={`/schedule?course=${data.course.number}`} className="btn secondary">Ҷадвали курс</Link>} />
      <div className="grid side-grid">
        <div className="stack">
          <Card title="Нақшаи таълимии нимсола" icon="layers">
            <p className="small muted">Рӯйхати фанҳо аз ҷадвали расмии машғулиятҳо гирифта шудааст. Соатҳо ва шакли назорат аз нақшаи таълимии тасдиқшуда ворид карда мешаванд.</p>
            {data.subjects.length === 0 ? <Empty /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Фан</th><th>Кафедраи масъул</th><th>Манбаъ</th></tr></thead>
                  <tbody>{data.subjects.map((s) => (
                    <tr key={s.id}><td><Link href={`/subjects/${s.slug}`}>{localName(s, lang)}</Link></td><td className="small">{s.department_name || "—"}</td><td><OriginBadge origin={s.origin} /></td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
          {data.electives.length ? (
            <Card title="Курсҳои махсус (интихобӣ)" icon="sparkles">
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Курси махсус</th><th>Вақт</th><th>Ауд.</th><th>Омӯзгор</th></tr></thead>
                  <tbody>{data.electives.map((e) => (
                    <tr key={e.id}><td>{e.title} {e.enrolled ? <Badge tone="green">сабт шудед</Badge> : null}</td><td className="small">{WEEKDAYS[lang][e.weekday]}, {hhmm(e.start_time)}</td><td>{e.room_code}</td><td className="small">{e.teacher_text}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </div>
        <div className="stack">
          <Card title="Гурӯҳҳо" icon="users">
            <div className="chips">{data.groups.map((g) => <Link key={g.id} className="chip" href={`/schedule?group=${g.id}`}>{g.code}{g.language === "ru" ? " (рус.)" : ""}</Link>)}</div>
            <p className="tiny muted mt">Баста: {data.groups[0]?.shift === 1 ? "1-ум (8:00–12:50)" : "2-юм (13:00–18:50)"}</p>
          </Card>
          <Card title="Тавсиф ва натиҷаҳои таълим" icon="graduation">
            <Prose text={data.course.description} />
            {data.course.learning_outcomes ? <Prose text={data.course.learning_outcomes} /> : <p className="small muted">Натиҷаҳои таълим аз нақшаи расмӣ ворид карда мешаванд.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
