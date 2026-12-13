"use client";
import Link from "next/link";
import { useState } from "react";

import { api } from "@/lib/api";
import { fmtDate, fmtDateTime, hhmm, localISODate, PARITY_LABEL, WEEKDAYS } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { TodayData } from "@/lib/types";
import { useApi } from "@/lib/useApi";

import Icon from "./Icon";
import { Badge, Empty, ErrorBox, Loading, Prose } from "./ui";

/** Блоки «Дарси имрӯза»: сана, курс, фан, мавзӯъ, омӯзгор, мақсад, матн, китоб, супориш, тест, мӯҳлат ва вазъ. */
export default function TodayLesson() {
  const { t, lang } = useI18n();
  const [day, setDay] = useState(localISODate());
  const { data, error, loading, reload } = useApi<TodayData>(`/api/v1/academics/lessons/today/?date=${day}`);
  const [open, setOpen] = useState<number | null>(null);
  const d = new Date(day + "T00:00:00");
  const shift = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); setDay(localISODate(x)); };

  return (
    <section className="card today">
      <div className="row between">
        <div className="row">
          <span className="module-icon"><Icon name="clock" /></span>
          <div>
            <h3 style={{ margin: 0 }}>{t("today_lesson")}</h3>
            <div className="muted small">
              {WEEKDAYS[lang][(d.getDay() + 6) % 7]}, {fmtDate(day, lang)}
              {data?.group ? <> · гурӯҳи <strong>{data.group}</strong></> : null}
              {data?.parity ? <> · ҳафтаи {PARITY_LABEL[data.parity]}</> : null}
            </div>
          </div>
        </div>
        <div className="row">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Рӯзи гузашта"><Icon name="chevronLeft" size={18} /></button>
          <button className="btn sm secondary" onClick={() => setDay(localISODate())}>Имрӯз</button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Рӯзи оянда"><Icon name="chevronRight" size={18} /></button>
        </div>
      </div>
      <div className="mt">
        {loading ? <Loading /> : <ErrorBox error={error} onRetry={reload} />}
        {data && !loading ? (
          data.items.length === 0 ? (
            <Empty icon="calendar">{data.message || "Дар ин рӯз дарс нест."}</Empty>
          ) : (
            data.items.map(({ entry, lesson }, i) => (
              <div key={entry.id} className="lesson-row">
                <div className="lesson-time">{hhmm(entry.start_time)}<div className="tiny muted">{hhmm(entry.end_time)}</div></div>
                <div>
                  <Link href={`/subjects/${entry.subject_slug}`}><strong>{entry.subject_name}</strong></Link>
                  {entry.week_parity !== "all" ? <> <Badge tone="amber">{PARITY_LABEL[entry.week_parity]}</Badge></> : null}
                  <div className="small muted">
                    {entry.teachers_info.map((x) => x.display_name).join(", ") || entry.teacher_text || "—"}
                    {entry.room_code ? <> · ауд. <strong>{entry.room_code}</strong></> : null}
                    {` · курси ${entry.course_number}`}
                  </div>
                  {lesson ? (
                    <div className="mt" style={{ marginTop: 8 }}>
                      <div><Badge tone="gold">Мавзӯи рӯз</Badge> {lesson.title}</div>
                      {open === i ? (
                        <div className="stack" style={{ marginTop: 10 }}>
                          {lesson.goal ? <div><strong>Мақсади дарс:</strong> <Prose text={lesson.goal} /></div> : null}
                          {lesson.body ? <div><strong>Матни дарс:</strong><Prose text={lesson.body} /></div> : null}
                          {lesson.book_title ? <div><Icon name="book" size={16} /> <Link href={`/library/${lesson.book}`}>{lesson.book_title}</Link> {lesson.book_pages ? `, саҳ. ${lesson.book_pages}` : ""}</div> : null}
                          {lesson.homework ? <div><strong>Супориши хонагӣ:</strong> <Prose text={lesson.homework} /></div> : null}
                          <div className="row">
                            {lesson.test ? <Link className="btn sm gold" href={`/exams?test=${lesson.test}`}>Тест: {lesson.test_title}</Link> : null}
                            {lesson.due_at ? <span className="small muted">Мӯҳлат: {fmtDateTime(lesson.due_at, lang)}</span> : null}
                            {lesson.completed ? <Badge tone="green">Иҷро шуд</Badge> : (
                              <button className="btn sm secondary" onClick={async () => { await api(`/api/v1/academics/lessons/${lesson.id}/complete/`, { method: "POST" }); reload(); }}>
                                <Icon name="check" size={14} /> Хондам
                              </button>
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : <div className="tiny muted" style={{ marginTop: 4 }}>Омӯзгор ҳанӯз нақшаи ин дарсро ворид накардааст.</div>}
                </div>
                <div>{lesson ? <button className="btn sm ghost" onClick={() => setOpen(open === i ? null : i)}>{open === i ? "Пӯшидан" : t("more")}</button> : null}</div>
              </div>
            ))
          )
        ) : null}
        {data?.upcoming_assignments?.length ? (
          <div className="mt">
            <h4 style={{ marginBottom: 6 }}>Супоришҳои наздик</h4>
            {data.upcoming_assignments.map((a) => (
              <div key={a.id} className="row between small" style={{ padding: "6px 0" }}>
                <span><strong>{a.subject_name}:</strong> {a.title}</span>
                <span className="row">
                  {a.my_submission ? <Badge tone="green">{a.my_submission.status === "graded" ? "Баҳо гузошта шуд" : "Супорида шуд"}</Badge> : <Badge tone="amber">Иҷро нашудааст</Badge>}
                  <span className="muted">{fmtDateTime(a.due_at, lang)}</span>
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
