"use client";
import Link from "next/link";
import { useParams } from "next/navigation";

import Icon from "@/components/Icon";
import { Badge, Card, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { useApi } from "@/lib/useApi";

type Lesson = { id: number; order: number; title: string; status: string; is_final_exam: boolean; completed: boolean };
type Level = { id: number; code: string; title: string; lessons: Lesson[] };
type Data = { course: { code: string; title: string; native_title: string; description: string }; levels: Level[]; completed: number };

export default function LanguageCoursePage() {
  const { code } = useParams<{ code: string }>();
  const { data, loading, error } = useApi<Data>(`/api/v1/languages/courses/${code}/curriculum/`);
  if (loading) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  return (
    <>
      <PageHeader eyebrow="TJ LANGUAGE ACADEMY" title={data.course.title} subtitle={data.course.description}
        actions={<Link href="/languages" className="btn secondary sm">← Ҳамаи забонҳо</Link>} />
      <div className="stack">
        {data.levels.map((lv) => (
          <Card key={lv.id} title={<>{lv.code === "L0" ? "LEVEL 0" : `LEVEL ${lv.code}`} <span className="muted small" style={{ fontFamily: "var(--font-sans)" }}>— {lv.title}</span></>}>
            <div className="grid grid-auto">
              {lv.lessons.map((ls) => {
                const ready = ls.status === "published";
                const inner = (
                  <>
                    <div className="row between">
                      <Badge tone={ls.is_final_exam ? "burgundy" : ready ? "green" : undefined}>{ls.is_final_exam ? "Имтиҳон" : `Дарси ${ls.order}`}</Badge>
                      {ls.completed ? <Icon name="check" size={16} /> : null}
                    </div>
                    <strong className="small" style={{ display: "block" }}>{ls.title}</strong>
                    {!ready ? <span className="tiny muted" style={{ display: "block" }}>дар ҳоли таҳия</span> : null}
                  </>
                );
                return ready ? (
                  <Link key={ls.id} href={`/languages/lesson/${ls.id}`} className="card flat module-card" style={{ padding: 12 }}>{inner}</Link>
                ) : (
                  <div key={ls.id} className="card flat" style={{ padding: 12, opacity: 0.6 }}>{inner}</div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
