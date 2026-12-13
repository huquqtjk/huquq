"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import Protected from "@/components/Protected";
import { Badge, Card, Empty, Loading, PageHeader, Tabs } from "@/components/ui";
import { api, listOf, type Paginated } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";

type Test = { id: number; title: string; subject_name: string | null; time_limit_minutes: number | null; question_count: number; attempts_allowed: number; my_attempts: number };
type Exam = { id: number; title: string; subject_name: string | null; kind_label: string; starts_at: string | null; ends_at: string | null; duration_minutes: number; room: string; max_attempts: number; my_attempts: number };
type Result = { id: number; title: string; status: string; percent: string | null; grade_letter: string | null; submitted_at: string | null; started_at: string };
type Stat = { subject: string; attempts: number; average: string; best: string };
type TabKey = "exams" | "tests" | "results";

function Inner() {
  const { lang } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState<TabKey>(params.get("test") ? "tests" : "exams");
  const [error, setError] = useState<string | null>(null);
  const exams = useApi<Paginated<Exam>>(tab === "exams" ? "/api/v1/assessments/exams/" : null);
  const tests = useApi<Paginated<Test>>(tab === "tests" ? "/api/v1/assessments/tests/?page_size=100" : null);
  const results = useApi<Paginated<Result>>(tab === "results" ? "/api/v1/assessments/attempts/" : null);
  const stats = useApi<Stat[]>(tab === "results" ? "/api/v1/assessments/attempts/stats/" : null);

  async function start(kind: "tests" | "exams", id: number) {
    setError(null);
    try {
      const r = await api<{ attempt_id: number }>(`/api/v1/assessments/${kind}/${id}/start/`, { method: "POST" });
      router.push(`/exams/attempt/${r.attempt_id}`);
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => {
    const t = params.get("test");
    if (t) start("tests", Number(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <PageHeader eyebrow="Системаи имтиҳонӣ" title="Имтиҳон ва тест"
        subtitle="Тестҳои интихобӣ, саволҳои кушода ва билетӣ, масъалаҳои амалӣ. Таймер, санҷиши автоматӣ, баҳои фоизӣ ва таҳлили хатогиҳо." />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[{ key: "exams", label: "Имтиҳонҳо" }, { key: "tests", label: "Тестҳои худсанҷӣ" }, { key: "results", label: "Натиҷаҳо ва омор" }]} />
      {error ? <div className="alert error mb">{error}</div> : null}
      {tab === "exams" ? (exams.loading ? <Loading /> : listOf(exams.data).length === 0 ? <Empty icon="clipboard">Имтиҳони таъиншуда нест.</Empty> : (
        <div className="grid grid-auto">{listOf(exams.data).map((e) => (
          <Card key={e.id} title={e.title}>
            <div className="small muted">{e.subject_name} · {e.kind_label}</div>
            <div className="small">{fmtDateTime(e.starts_at, lang)} — {fmtDateTime(e.ends_at, lang)}</div>
            <div className="small">Давомнокӣ: {e.duration_minutes} дақ. {e.room ? `· ауд. ${e.room}` : ""}</div>
            <div className="row mt"><Badge>кӯшиш: {e.my_attempts}/{e.max_attempts}</Badge>
              <button className="btn sm" disabled={e.my_attempts >= e.max_attempts} onClick={() => start("exams", e.id)}>Оғоз</button></div>
          </Card>
        ))}</div>
      )) : null}
      {tab === "tests" ? (tests.loading ? <Loading /> : listOf(tests.data).length === 0 ? <Empty icon="clipboard">Тест ҳанӯз нашр нашудааст.</Empty> : (
        <div className="grid grid-auto">{listOf(tests.data).map((t) => (
          <Card key={t.id} title={t.title}>
            <div className="small muted">{t.subject_name} · {t.question_count} савол {t.time_limit_minutes ? `· ${t.time_limit_minutes} дақ.` : ""}</div>
            <div className="row mt"><Badge>кӯшиш: {t.my_attempts}{t.attempts_allowed ? `/${t.attempts_allowed}` : ""}</Badge>
              <button className="btn sm" onClick={() => start("tests", t.id)}>Оғоз</button></div>
          </Card>
        ))}</div>
      )) : null}
      {tab === "results" ? (
        <div className="grid side-grid">
          <Card title="Таърихи имтиҳонҳо" icon="clock">
            {listOf(results.data).length === 0 ? <Empty /> : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Тест / имтиҳон</th><th>Сана</th><th>Натиҷа</th><th>Баҳо</th></tr></thead>
                <tbody>{listOf(results.data).map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/exams/attempt/${r.id}`}>{r.title}</Link></td>
                    <td className="small">{fmtDateTime(r.submitted_at || r.started_at, lang)}</td>
                    <td>{r.status === "in_progress" ? <Badge tone="amber">дар ҷараён</Badge> : r.status === "submitted" ? <Badge>интизори санҷиш</Badge> : r.percent !== null ? `${r.percent}%` : "—"}</td>
                    <td><strong>{r.grade_letter || ""}</strong></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </Card>
          <Card title="Омори донишҷӯ" icon="chart">
            {(stats.data || []).map((s) => (
              <div key={s.subject} style={{ marginBottom: 10 }}>
                <div className="row between small"><strong>{s.subject}</strong><span className="muted">{s.attempts} кӯшиш</span></div>
                <div className="progress"><span style={{ width: `${Number(s.average)}%` }} /></div>
                <div className="tiny muted">Миёна: {s.average}% · беҳтарин: {s.best}%</div>
              </div>
            ))}
            {!stats.data?.length ? <Empty /> : null}
          </Card>
        </div>
      ) : null}
    </>
  );
}

export default function ExamsPage() {
  return <Protected><Suspense><Inner /></Suspense></Protected>;
}
