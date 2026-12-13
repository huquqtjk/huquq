"use client";
import Link from "next/link";
import { useState } from "react";

import { Badge, Empty, Loading, OriginBadge, PageHeader, Pager, SearchInput } from "@/components/ui";
import { type Paginated } from "@/lib/api";
import type { TeacherBrief } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

export default function TeachersPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading } = useApi<Paginated<TeacherBrief>>(`/api/v1/faculty/teachers/${qs({ search: q, page, page_size: 30 })}`);
  return (
    <>
      <PageHeader eyebrow="Факултет" title="Ҳайати профессорону омӯзгорон"
        subtitle="Номҳо аз ҷадвали расмии машғулиятҳои 2026–2027 гирифта шудаанд. Дараҷа, унвон ва тарҷумаи ҳол пас аз тасдиқи маъмур илова мешаванд." />
      <div className="row mb"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Ному насаб…" /></div>
      {loading ? <Loading /> : !data?.results.length ? <Empty /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Ному насаб</th><th>Унвон / дараҷа</th><th>Кафедра</th><th>Ҳолат</th></tr></thead>
            <tbody>{data.results.map((t) => (
              <tr key={t.id}>
                <td><Link href={`/faculty/teachers/${t.id}`}>{t.display_name}</Link></td>
                <td className="small">{[t.academic_title, t.academic_degree].filter(Boolean).join(", ") || (t.title_hint ? <Badge>{t.title_hint}</Badge> : "—")}</td>
                <td className="small">{t.department_name || "—"}</td>
                <td><OriginBadge origin={t.origin} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {data ? <Pager page={page} count={data.count} pageSize={30} onChange={setPage} /> : null}
    </>
  );
}
