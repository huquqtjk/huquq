"use client";
import Link from "next/link";

import Icon from "@/components/Icon";
import { Empty, Loading, PageHeader } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Course = { id: number; number: number; title: string; description: string };

export default function CoursesPage() {
  const { data, loading } = useApi<Paginated<Course>>("/api/v1/academics/courses/");
  const sem = useApi<{ academic_year: string; number: number } | null>("/api/v1/academics/semesters/current/");
  return (
    <>
      <PageHeader eyebrow="Системаи таълимӣ" title="Курсҳои 1–4"
        subtitle={sem.data ? `Нимсолаи ҷорӣ: ${sem.data.academic_year}, нимсолаи ${sem.data.number}. Фанҳо аз рӯйи ҷадвали тасдиқшудаи машғулиятҳо.` : undefined} />
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty /> : (
        <div className="grid grid-4">
          {listOf(data).map((c) => (
            <Link key={c.id} href={`/courses/${c.number}`} className="card module-card">
              <span className="module-icon" style={{ fontFamily: "var(--font-serif)", fontSize: "1.3rem", fontWeight: 700 }}>{c.number}</span>
              <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1.15rem" }}>{c.title}</strong>
              <span className="small muted">{c.description}</span>
              <span className="small">Нақша, фанҳо, гурӯҳҳо <Icon name="chevronRight" size={14} /></span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
