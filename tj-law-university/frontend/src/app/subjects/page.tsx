"use client";
import Link from "next/link";
import { useState } from "react";

import { Badge, Chips, Empty, Loading, OriginBadge, PageHeader, SearchInput } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { localName, useI18n } from "@/lib/i18n";
import type { SubjectListItem } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

export default function SubjectsPage() {
  const { lang } = useI18n();
  const [q, setQ] = useState("");
  const [course, setCourse] = useState<string>("");
  const { data, loading } = useApi<Paginated<SubjectListItem>>(`/api/v1/academics/subjects/${qs({ search: q, course, page_size: 100 })}`);
  return (
    <>
      <PageHeader eyebrow="Системаи таълимӣ" title="Фанҳо"
        subtitle="Ҳар фан саҳифаи мустақил дорад: барнома, мавзӯъҳо, китобҳо, тестҳо, луғат ва масъалаҳо. Фанҳои «танҳо дар феҳрист» ҳанӯз дар нақшаи тасдиқшуда пайдо нашудаанд." />
      <div className="row mb">
        <SearchInput value={q} onChange={setQ} />
        <Chips items={[{ key: "", label: "Ҳама" }, { key: "1", label: "Курси 1" }, { key: "2", label: "Курси 2" }, { key: "3", label: "Курси 3" }, { key: "4", label: "Курси 4" }]} value={course} onChange={setCourse} />
      </div>
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty /> : (
        <div className="grid grid-auto">
          {listOf(data).map((s) => (
            <Link key={s.id} href={`/subjects/${s.slug}`} className="card module-card">
              <strong style={{ fontFamily: "var(--font-serif)" }}>{localName(s, lang)}</strong>
              <span className="small muted">{s.department_name || "Кафедраи масъул муайян нашудааст"}</span>
              <div className="row">
                {s.courses.map((c) => <Badge key={c}>курси {c}</Badge>)}
                {s.is_catalog_only ? <Badge tone="amber">танҳо дар феҳрист</Badge> : null}
                <OriginBadge origin={s.origin} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
