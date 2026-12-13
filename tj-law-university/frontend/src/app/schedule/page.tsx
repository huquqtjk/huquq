"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Chips, Empty, Loading, PageHeader, Tabs } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { hhmm, localISODate, MONTHS_TG, PARITY_LABEL, WEEKDAYS } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { ScheduleEntry } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

type Group = { id: number; code: string; course_number: number; language: string; shift: number };
type Note = { id: number; courses: number[]; weekday: number | null; text: string };
type Month = { days: { date: string; weekday: number; count: number; subjects: string[]; changes: { kind_label: string; reason: string }[] }[]; events: { id: number; title: string; kind: string; start_date: string; end_date: string | null }[] };
type View = "day" | "week" | "month";

function Slot({ e }: { e: ScheduleEntry }) {
  return (
    <div className="slot">
      <Link href={`/subjects/${e.subject_slug}`} className="s-name">{e.subject_name}</Link>
      {e.week_parity !== "all" ? <> <Badge tone="amber">{PARITY_LABEL[e.week_parity]}</Badge></> : null}
      <div className="tiny muted">{e.room_code ? `ауд. ${e.room_code} · ` : ""}{e.teachers_info.map((t) => t.display_name).join(", ") || e.teacher_text}</div>
    </div>
  );
}

function ScheduleInner() {
  const { user, ready } = useAuth();
  const { lang } = useI18n();
  const params = useSearchParams();
  // Дар телефон намуди рӯзона қулайтар аст; дар экрани калон — ҳафтаина.
  const [view, setView] = useState<View>("week");
  useEffect(() => { if (window.matchMedia("(max-width: 720px)").matches) setView("day"); }, []);
  const [course, setCourse] = useState<number>(Number(params.get("course")) || 0);
  const [groupId, setGroupId] = useState<number>(Number(params.get("group")) || 0);
  // Якшанбе дарс нест — дар он рӯз ҷадвали душанбе нишон дода мешавад.
  const [day, setDay] = useState<number>(() => { const d = (new Date().getDay() + 6) % 7; return d === 6 ? 0 : d; });
  const [ym, setYm] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
  const groups = useApi<Paginated<Group>>("/api/v1/academics/groups/?page_size=100");
  const notes = useApi<Note[]>("/api/v1/academics/schedule-notes/");

  useEffect(() => {
    if (!groupId && user?.student?.group) setGroupId(user.student.group);
  }, [user, groupId]);
  const allGroups = listOf(groups.data);
  useEffect(() => {
    if (ready && !groupId && allGroups.length && !user?.student?.group) {
      const g = allGroups.find((x) => !course || x.course_number === course) || allGroups[0];
      setGroupId(g.id);
    }
  }, [allGroups, groupId, course, user, ready]);

  const group = allGroups.find((g) => g.id === groupId);
  const sched = useApi<ScheduleEntry[]>(groupId ? `/api/v1/academics/schedule/${qs({ group: groupId })}` : null);
  const month = useApi<Month>(view === "month" && groupId ? `/api/v1/academics/schedule/month/${qs({ group: groupId, year: ym.y, month: ym.m })}` : null);

  const entries = useMemo(() => (sched.data || []).filter((e) => e.group === groupId), [sched.data, groupId]);
  const times = useMemo(() => Array.from(new Set(entries.map((e) => hhmm(e.start_time)))).sort(), [entries]);
  const at = (wd: number, t: string) => entries.filter((e) => e.weekday === wd && hhmm(e.start_time) === t);
  const myNotes = (notes.data || []).filter((n) => group && (n.courses.length === 0 || n.courses.includes(group.course_number)));
  const visibleGroups = allGroups.filter((g) => !course || g.course_number === course);

  return (
    <>
      <PageHeader eyebrow="Ҷадвали расмии машғулиятҳо" title="Ҷадвали дарсҳо"
        subtitle="Нимсолаи 1-уми соли таҳсили 2026–2027, шуъбаи рӯзона. Баста 1: курсҳои 2 ва 4; баста 2: курсҳои 1 ва 3." />
      <div className="row mb" style={{ gap: 14 }}>
        <Chips items={[{ key: 0, label: "Ҳама курсҳо" }, { key: 1, label: "1" }, { key: 2, label: "2" }, { key: 3, label: "3" }, { key: 4, label: "4" }]}
          value={course} onChange={(c) => { setCourse(c); const g = allGroups.find((x) => !c || x.course_number === c); if (g) setGroupId(g.id); }} />
        <select className="select" style={{ width: 200 }} value={groupId} onChange={(e) => setGroupId(Number(e.target.value))} aria-label="Гурӯҳ">
          {visibleGroups.map((g) => <option key={g.id} value={g.id}>{g.code}{g.language === "ru" ? " (рус.)" : ""}</option>)}
        </select>
        <button className="btn sm secondary no-print" onClick={() => window.print()}><Icon name="download" size={14} /> Чоп / PDF</button>
      </div>
      <Tabs<View> value={view} onChange={setView} tabs={[{ key: "day", label: "Рӯзона" }, { key: "week", label: "Ҳафтаина" }, { key: "month", label: "Моҳона" }]} />
      {myNotes.length ? <div className="stack mb">{myNotes.map((n) => <div key={n.id} className="alert info small"><Icon name="info" size={14} /> {n.weekday !== null ? <strong>{WEEKDAYS[lang][n.weekday]}: </strong> : null}{n.text}</div>)}</div> : null}
      {sched.loading ? <Loading /> : !sched.data?.length ? <Empty icon="calendar">Ҷадвал барои ин гурӯҳ нест.</Empty> : null}

      {view === "week" && sched.data?.length ? (
        <div className="table-wrap">
          <div className="week">
            <div className="cell head">Вақт</div>
            {WEEKDAYS[lang].slice(0, 6).map((d) => <div key={d} className="cell head">{d}</div>)}
            {times.map((t) => (
              <div key={t} style={{ display: "contents" }}>
                <div className="cell" style={{ fontWeight: 700, color: "var(--burgundy)" }}>{t}</div>
                {[0, 1, 2, 3, 4, 5].map((wd) => <div key={wd} className="cell">{at(wd, t).map((e) => <Slot key={e.id} e={e} />)}</div>)}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {view === "day" && sched.data?.length ? (
        <>
          <Chips items={WEEKDAYS[lang].slice(0, 6).map((d, i) => ({ key: i, label: d }))} value={day} onChange={setDay} />
          <Card className="mt">
            {entries.filter((e) => e.weekday === day).length === 0 ? <Empty>Дар ин рӯз дарс нест.</Empty> :
              entries.filter((e) => e.weekday === day).map((e) => (
                <div key={e.id} className="lesson-row">
                  <div className="lesson-time">{hhmm(e.start_time)}<div className="tiny muted">{hhmm(e.end_time)}</div></div>
                  <div><Slot e={e} /></div><div />
                </div>
              ))}
          </Card>
        </>
      ) : null}

      {view === "month" ? (
        <>
          <div className="row mb">
            <button className="icon-btn" onClick={() => setYm(({ y, m }) => (m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }))} aria-label="Моҳи гузашта"><Icon name="chevronLeft" /></button>
            <strong style={{ fontFamily: "var(--font-serif)", minWidth: 150, textAlign: "center" }}>{MONTHS_TG[ym.m - 1]} {ym.y}</strong>
            <button className="icon-btn" onClick={() => setYm(({ y, m }) => (m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 }))} aria-label="Моҳи оянда"><Icon name="chevronRight" /></button>
          </div>
          {month.loading ? <Loading /> : month.data ? (
            <>
              <div className="month">
                {WEEKDAYS[lang].map((d) => <div key={d} className="tiny muted" style={{ textAlign: "center", fontWeight: 700 }}>{d.slice(0, 3)}</div>)}
                {Array.from({ length: month.data.days[0]?.weekday || 0 }).map((_, i) => <div key={`e${i}`} />)}
                {month.data.days.map((d) => (
                  <div key={d.date} className={`day ${d.date === localISODate() ? "today-mark" : ""} ${d.count === 0 ? "off" : ""}`}>
                    <strong>{Number(d.date.slice(8))}</strong>
                    {d.count ? <div className="tiny">{d.count} дарс</div> : null}
                    {d.subjects.slice(0, 2).map((s) => <div key={s} className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s}</div>)}
                    {d.changes.map((c, i) => <Badge key={i} tone="red">{c.kind_label}</Badge>)}
                  </div>
                ))}
              </div>
              {month.data.events.length ? <Card title="Тақвими академӣ" icon="calendar" className="mt">{month.data.events.map((e) => <div key={e.id} className="small">{e.start_date}{e.end_date ? ` — ${e.end_date}` : ""}: {e.title}</div>)}</Card> : null}
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}

export default function SchedulePage() {
  return <Suspense><ScheduleInner /></Suspense>;
}
