"use client";
import Link from "next/link";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import TodayLesson from "@/components/TodayLesson";
import { Badge, Card, Empty, PageHeader, Stat } from "@/components/ui";
import { listOf, type Paginated, STANDALONE } from "@/lib/api";
import { STAFF, useAuth } from "@/lib/auth";
import { fmtDateTime, ROLE_LABEL } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Notification } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Progress = {
  tests_taken: number; tests_passed: number; average_percent: number | null; books_read: number; books_in_progress: number;
  study_hours_total: number; study_hours_30_days: number; lessons_completed: number;
};

function Inner() {
  const { user, hasRole } = useAuth();
  const { lang } = useI18n();
  const progress = useApi<Progress>(user?.student ? "/api/v1/academics/students/progress/" : null);
  const notes = useApi<Paginated<Notification>>("/api/v1/core/notifications/?page_size=5");
  const langs = useApi<{ code: string; title: string; total: number; done: number }[]>("/api/v1/languages/courses/progress/");
  const p = progress.data;
  return (
    <>
      <PageHeader eyebrow={ROLE_LABEL[user!.role]} title={`Хуш омадед, ${user!.first_name || user!.username}!`}
        subtitle={user!.student ? `Гурӯҳ: ${user!.student.group_code || "муайян нашудааст"} · Рақами донишҷӯӣ: ${user!.student.student_number || "—"}` : undefined}
        actions={hasRole(...STAFF) ? <Link href="/admin" className="btn"><Icon name="settings" size={16} /> Панели идоракунӣ</Link> : undefined} />
      {STANDALONE ? (
        <div className="alert info mb">Версияи мустақил: ҷадвал ва маълумоти факултет дар дохили барнома ҳастанд ва бе интернет кор мекунанд.
          Профил ва пешрафти шумо танҳо дар ҳамин дастгоҳ нигоҳ дошта мешаванд. Имтиҳонҳои расмӣ ва маводи омӯзгорон — дар версияи серверии факултет.</div>
      ) : user!.student && !user!.student.is_verified ? (
        <div className="alert info mb">Ҳисоби донишҷӯии шумо ҳанӯз аз ҷониби деканат тасдиқ нашудааст. То тасдиқ имтиҳонҳои расмӣ дастнорасанд.</div>
      ) : null}
      <div className="grid dash-grid">
        <div className="stack">
          <TodayLesson />
          {p ? (
            <div className="grid grid-4">
              <Stat label="Соатҳои омӯзиш (30 рӯз)" value={p.study_hours_30_days} icon="clock" />
              <Stat label="Тестҳо супорида" value={`${p.tests_passed}/${p.tests_taken}`} icon="clipboard" />
              <Stat label="Миёнаи натиҷа" value={p.average_percent !== null ? `${p.average_percent}%` : "—"} icon="chart" />
              <Stat label="Китобҳои хондашуда" value={p.books_read} icon="book" />
            </div>
          ) : null}
        </div>
        <div className="stack">
          <Card title="Огоҳиномаҳо" icon="bell" actions={<Link href="/notifications" className="small">Ҳама →</Link>}>
            {listOf(notes.data).length === 0 ? <Empty icon="bell">Огоҳиномаи нав нест</Empty> : listOf(notes.data).map((n) => (
              <div key={n.id} style={{ padding: "8px 0", borderBottom: "1px dashed var(--border)" }}>
                <div className="row between"><strong className="small">{n.title}</strong>{!n.is_read ? <Badge tone="burgundy">нав</Badge> : null}</div>
                <div className="tiny muted">{fmtDateTime(n.created_at, lang)}</div>
              </div>
            ))}
          </Card>
          <Card title="Забонҳо" icon="globe" actions={<Link href="/languages" className="small">Академия →</Link>}>
            {(langs.data || []).map((l) => (
              <div key={l.code} style={{ marginBottom: 10 }}>
                <div className="row between small"><span>{l.title}</span><span className="muted">{l.done}/{l.total}</span></div>
                <div className="progress"><span style={{ width: `${l.total ? (100 * l.done) / l.total : 0}%` }} /></div>
              </div>
            ))}
          </Card>
          <Card title="Зуд кушодан" icon="sparkles">
            <div className="stack">
              <Link href="/ai" className="btn secondary"><Icon name="sparkles" size={16} /> Савол ба TJ LAW AI</Link>
              <Link href="/legislation" className="btn secondary"><Icon name="scale" size={16} /> Ҷустуҷӯи модда</Link>
              <Link href="/practice" className="btn secondary"><Icon name="gavel" size={16} /> Масъалаи ҳуқуқӣ ҳал кардан</Link>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function Dashboard() {
  return <Protected><Inner /></Protected>;
}
