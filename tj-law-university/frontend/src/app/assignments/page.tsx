"use client";
import Link from "next/link";

import Protected from "@/components/Protected";
import { Badge, Empty, Loading, PageHeader } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";

type AssignmentRow = { id: number; subject_name: string; kind: string; title: string; description: string; due_at: string | null; max_score: number; my_submission: { status: string; score: string | null } | null };
const KIND: Record<string, string> = { homework: "Хонагӣ", independent: "Мустақилона", practical: "Амалӣ", coursework: "Кори курсӣ" };

function Inner() {
  const { lang } = useI18n();
  const { data, loading } = useApi<Paginated<AssignmentRow>>("/api/v1/academics/assignments/?page_size=100");
  return (
    <>
      <PageHeader eyebrow="Таълим" title="Супоришҳо" subtitle="Супоришҳои хонагӣ, корҳои мустақилона ва амалӣ бо мӯҳлат ва вазъи иҷро." />
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty icon="clipboard">Супориш нест.</Empty> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Супориш</th><th>Фан</th><th>Навъ</th><th>Мӯҳлат</th><th>Вазъ</th></tr></thead>
          <tbody>{listOf(data).map((a) => (
            <tr key={a.id}>
              <td><Link href={`/assignments/${a.id}`}>{a.title}</Link></td><td className="small">{a.subject_name}</td><td><Badge>{KIND[a.kind]}</Badge></td>
              <td className="small">{fmtDateTime(a.due_at, lang)}</td>
              <td>{a.my_submission ? (a.my_submission.status === "graded" ? <Badge tone="green">{a.my_submission.score}/{a.max_score}</Badge> : <Badge tone="gold">супорида шуд</Badge>) : <Badge tone="amber">иҷро нашудааст</Badge>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

export default function AssignmentsPage() {
  return <Protected><Inner /></Protected>;
}
