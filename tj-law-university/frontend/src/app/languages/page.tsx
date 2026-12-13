"use client";
import Link from "next/link";

import { Badge, Empty, Loading, PageHeader } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";

type Course = { id: number; code: string; title: string; native_title: string; description: string; is_rtl: boolean; lesson_count: number; published_count: number };
const FLAG: Record<string, string> = { en: "EN", ru: "RU", de: "DE", ar: "AR" };

export default function LanguagesPage() {
  const { user } = useAuth();
  const { data, loading } = useApi<Paginated<Course>>("/api/v1/languages/courses/");
  const prog = useApi<{ code: string; total: number; done: number }[]>(user ? "/api/v1/languages/courses/progress/" : null);
  return (
    <>
      <PageHeader eyebrow="TJ LANGUAGE ACADEMY" title="Академияи забонҳо"
        subtitle="Ҳар забон аз сифр: LEVEL 0 → A1 → A2 → B1 → B2 → C1 (барои англисӣ ва русӣ — C2). Ҳар дарс: қоида, шарҳ, мисолҳо, луғат бо тарҷумаи тоҷикӣ, талаффуз, матн ва тарҷума, машқҳо ва тест." />
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty /> : (
        <div className="grid grid-4">
          {listOf(data).map((c) => {
            const p = (prog.data || []).find((x) => x.code === c.code);
            return (
              <Link key={c.id} href={`/languages/${c.code}`} className="card module-card">
                <span className="module-icon" style={{ fontWeight: 800 }}>{FLAG[c.code]}</span>
                <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1.15rem" }}>{c.title}</strong>
                <span className={c.is_rtl ? "rtl" : "small muted"} style={c.is_rtl ? { fontSize: "1.1rem" } : undefined}>{c.native_title}</span>
                <span className="small muted">{c.description}</span>
                <div className="row"><Badge tone="green">{c.published_count} дарси омода</Badge><Badge>{c.lesson_count - c.published_count} дар ҳоли таҳия</Badge></div>
                {p ? <><div className="progress"><span style={{ width: `${p.total ? (100 * p.done) / p.total : 0}%` }} /></div><span className="tiny muted">Пешрафт: {p.done}/{p.total}</span></> : null}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
