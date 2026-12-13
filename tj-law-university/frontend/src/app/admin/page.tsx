"use client";
import Link from "next/link";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { RESOURCES } from "@/lib/adminResources";
import { ADMINS, STAFF, useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";

type Dash = { counts: Record<string, number | null>; pending_verification: Record<string, number>; actions_last_7_days: number };
const LABELS: Record<string, string> = {
  users: "Корбарон", students: "Донишҷӯён", teachers: "Омӯзгорон", departments: "Кафедраҳо", subjects: "Фанҳо", groups: "Гурӯҳҳо",
  schedule_entries: "Дарсҳо дар ҷадвал", books: "Китобҳо", audio: "Аудио", videos: "Видео", legislation: "Санадҳо", legal_articles: "Моддаҳо",
  tests: "Тестҳо", exams: "Имтиҳонҳо", exam_results: "Натиҷаҳо", language_lessons: "Дарсҳои забон", legal_cases: "Масъалаҳо", publications: "Нашрияҳо",
};

function Inner() {
  const { user, hasRole } = useAuth();
  const dash = useApi<Dash>(hasRole("super_admin", "faculty_admin", "dean", "vice_dean", "head_of_department", "librarian") ? "/api/v1/core/dashboard/" : null);
  const allowed = RESOURCES.filter((r) => r.roles.includes(user!.role) || user!.role === "super_admin");
  const groups = Array.from(new Set(allowed.map((r) => r.group)));
  return (
    <>
      <PageHeader eyebrow="Admin Dashboard" title="Панели идоракунӣ"
        subtitle="Идоракунии кафедраҳо, омӯзгорон, фанҳо, курсҳо, ҷадвал, китобҳо, аудио, видео, тестҳо, имтиҳонҳо, ахбор ва корбарон."
        actions={<>
          {hasRole(...ADMINS) ? <Link className="btn" href="/admin/timetable"><Icon name="upload" size={16} /> Боркунии ҷадвал</Link> : null}
          {hasRole(...ADMINS) ? <a className="btn secondary" href="/django-admin/" target="_blank" rel="noopener noreferrer"><Icon name="settings" size={16} /> Django Admin</a> : null}
        </>} />
      {dash.data ? (
        <>
          <div className="grid grid-4 mb">
            {Object.entries(dash.data.counts).map(([k, v]) => <Stat key={k} label={LABELS[k] || k} value={v ?? "—"} />)}
          </div>
          <Card title="Интизори тасдиқ (маълумоти аз манбаи расмӣ тасдиқнашуда)" icon="alert" className="mb">
            <div className="row">
              {Object.entries(dash.data.pending_verification).map(([k, v]) => <Badge key={k} tone={v ? "amber" : "green"}>{LABELS[k] || k}: {v}</Badge>)}
              <Badge>Амалҳо дар 7 рӯз: {dash.data.actions_last_7_days}</Badge>
            </div>
          </Card>
        </>
      ) : null}
      <div className="grid grid-3">
        {groups.map((g) => (
          <Card key={g} title={g} icon="layers">
            <div className="stack" style={{ gap: 4 }}>
              {allowed.filter((r) => r.group === g).map((r) => (
                <Link key={r.key} href={`/admin/${r.key}`} className="row between" style={{ padding: "6px 0" }}>
                  <span>{r.title}</span><Icon name="chevronRight" size={14} />
                </Link>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function AdminPage() {
  return <Protected roles={STAFF}><Inner /></Protected>;
}
