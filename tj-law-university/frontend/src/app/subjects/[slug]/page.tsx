"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Empty, ErrorBox, Loading, OriginBadge, PageHeader, Prose, Tabs } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { localName, useI18n } from "@/lib/i18n";
import type { Origin, TeacherBrief } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type TopicBrief = { id: number; kind: "lecture" | "seminar" | "practical" | "independent"; order: number; title: string; summary: string; is_published: boolean };
type Topic = TopicBrief & { goal: string; content: string; key_concepts: string; examples: string; law_references_text: string; control_questions: string; practical_task: string; recommended_literature: string; author: string; origin: Origin; source_title: string };
type BookRef = { id: number; title: string; authors: string; year: number | null; has_file: boolean };
type Subject = {
  id: number; name: string; name_ru: string; name_en: string; slug: string; department: number | null; department_name: string | null;
  goals: string; expected_outcomes: string; syllabus: string; scientific_sources: string; final_exam_info: string;
  is_catalog_only: boolean; origin: Origin; source_title: string; source_url: string;
  offerings: { id: number; course_number: number; semester_label: string; teachers: TeacherBrief[]; languages: string[]; control_form: string }[];
  topics: TopicBrief[]; glossary: { id: number; term: string; term_ru: string; term_en: string; definition: string }[];
  qa: { id: number; question: string; answer: string }[]; main_book_info: BookRef | null; additional_books_info: BookRef[];
  tests: { id: number; title: string; time_limit_minutes: number | null }[]; cases: { id: number; title: string; difficulty: string }[];
  assignments: { id: number; title: string; kind: string; due_at: string | null }[];
};

type TabKey = "program" | "lectures" | "seminars" | "practice" | "glossary" | "tests" | "books" | "exam";
const DIFF: Record<string, string> = { easy: "Осон", medium: "Миёна", hard: "Мураккаб", professional: "Касбӣ" };

function TopicView({ id }: { id: number }) {
  const { user } = useAuth();
  const { data, loading, error } = useApi<Topic>(user ? `/api/v1/academics/topics/${id}/` : null);
  if (!user) return <div className="alert info small">Барои хондани мавод <Link href="/login">ворид шавед</Link>.</div>;
  if (loading) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  const sec = (title: string, text: string) => text ? <div><h4 style={{ marginBottom: 4 }}>{title}</h4><Prose text={text} /></div> : null;
  return (
    <div className="stack" style={{ padding: "8px 0 4px" }}>
      <div className="row"><OriginBadge origin={data.origin} source={data.source_title} />{data.author ? <span className="tiny muted">Муаллиф: {data.author}</span> : null}</div>
      {sec("Мақсади омӯзиш", data.goal)}
      {sec("Шарҳи мухтасар", data.summary)}
      {sec("Шарҳи муфассал", data.content)}
      {sec("Мафҳумҳои асосӣ", data.key_concepts)}
      {sec("Мисолҳо", data.examples)}
      {sec("Истинод ба моддаҳои қонун", data.law_references_text)}
      {sec("Саволҳои назоратӣ", data.control_questions)}
      {sec("Масъалаи амалӣ", data.practical_task)}
      {sec("Адабиёти тавсияшаванда", data.recommended_literature)}
      {!data.content && !data.summary ? <div className="small muted">Матни ин мавзӯъ ҳанӯз аз ҷониби омӯзгор ворид нашудааст.</div> : null}
    </div>
  );
}

function TopicList({ topics }: { topics: TopicBrief[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const params = useSearchParams();
  useEffect(() => { const t = params.get("topic"); if (t) setOpen(Number(t)); }, [params]);
  if (!topics.length) return <Empty icon="layers">Мавзӯъҳо ҳанӯз аз ҷониби кафедра ворид нашудаанд.</Empty>;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {topics.map((t) => (
        <div key={t.id} className="card flat" style={{ padding: 14 }}>
          <button className="row between" style={{ width: "100%", background: "none", border: 0, font: "inherit", color: "inherit", cursor: "pointer", padding: 0, textAlign: "left" }}
            onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id}>
            <span><strong>{t.order}. {t.title}</strong>{!t.is_published ? <> <Badge tone="amber">нанашршуда</Badge></> : null}</span>
            <Icon name={open === t.id ? "chevronDown" : "chevronRight"} size={16} />
          </button>
          {t.summary && open !== t.id ? <div className="small muted" style={{ marginTop: 4 }}>{t.summary}</div> : null}
          {open === t.id ? <TopicView id={t.id} /> : null}
        </div>
      ))}
    </div>
  );
}

function SubjectInner() {
  const { slug } = useParams<{ slug: string }>();
  const { lang } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>("program");
  const { data: s, loading, error } = useApi<Subject>(`/api/v1/academics/subjects/${encodeURIComponent(slug)}/`);
  if (loading) return <Loading />;
  if (!s) return <ErrorBox error={error} />;
  const missing = (what: string) => <p className="small muted">{what} ҳанӯз ворид нашудааст.</p>;
  const teachers = Array.from(new Map(s.offerings.flatMap((o) => o.teachers).map((t) => [t.id, t])).values());
  const byKind = (k: TopicBrief["kind"]) => s.topics.filter((t) => t.kind === k);
  const book = (b: BookRef) => (
    <div key={b.id} className="row between" style={{ padding: "6px 0" }}>
      <span><Icon name="book" size={16} /> <Link href={`/library/${b.id}`}>{b.title}</Link> <span className="small muted">{b.authors} {b.year}</span></span>
      {b.has_file ? <Badge tone="green">PDF</Badge> : <Badge>маълумоти библиографӣ</Badge>}
    </div>
  );

  return (
    <>
      <PageHeader eyebrow={s.offerings.map((o) => `Курси ${o.course_number}`).join(", ") || "Фан"} title={localName(s, lang)}
        subtitle={[s.name_ru, s.name_en].filter(Boolean).join(" · ")}
        actions={<><OriginBadge origin={s.origin} source={s.source_title} url={s.source_url} />{s.is_catalog_only ? <Badge tone="amber">танҳо дар феҳрист</Badge> : null}</>} />
      <div className="grid grid-3 mb">
        <Card title="Омӯзгор(он)" icon="users">
          {teachers.length ? teachers.map((t) => <div key={t.id}><Link href={`/faculty/teachers/${t.id}`}>{t.display_name}</Link> <span className="tiny muted">{t.title_hint}</span></div>) : missing("Омӯзгор")}
        </Card>
        <Card title="Кафедраи масъул" icon="building">{s.department_name || missing("Кафедра")}</Card>
        <Card title="Нимсола ва забон" icon="calendar">
          {s.offerings.map((o) => <div key={o.id} className="small">{o.semester_label} · {o.languages.map((l) => (l === "ru" ? "русӣ" : "тоҷикӣ")).join(", ")}</div>)}
          {!s.offerings.length ? missing("Маълумот") : null}
        </Card>
      </div>
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[
        { key: "program", label: "Барнома" }, { key: "lectures", label: `Лексияҳо (${byKind("lecture").length})` },
        { key: "seminars", label: `Семинарҳо (${byKind("seminar").length})` }, { key: "practice", label: "Амалия ва корҳои мустақилона" },
        { key: "glossary", label: "Луғат ва саволу ҷавоб" }, { key: "tests", label: "Тестҳо" }, { key: "books", label: "Китобҳо ва манбаъҳо" },
        { key: "exam", label: "Имтиҳони ҷамъбастӣ" },
      ]} />
      {tab === "program" ? (
        <div className="grid grid-2">
          <Card title="Мақсад ва вазифаҳои фан">{s.goals ? <Prose text={s.goals} /> : missing("Мақсад ва вазифаҳо")}</Card>
          <Card title="Натиҷаҳои интизории омӯзиш">{s.expected_outcomes ? <Prose text={s.expected_outcomes} /> : missing("Натиҷаҳо")}</Card>
          <Card title="Барномаи таълимӣ" className="">{s.syllabus ? <Prose text={s.syllabus} /> : missing("Барнома (силлабус)")}</Card>
        </div>
      ) : null}
      {tab === "lectures" ? <TopicList topics={byKind("lecture")} /> : null}
      {tab === "seminars" ? <TopicList topics={byKind("seminar")} /> : null}
      {tab === "practice" ? (
        <div className="stack">
          <Card title="Супоришҳои амалӣ ва мустақилона" icon="clipboard">
            {s.assignments.length ? s.assignments.map((a) => <div key={a.id} className="row between small" style={{ padding: "6px 0" }}><span>{a.title}</span><span className="muted">{fmtDateTime(a.due_at, lang)}</span></div>) : missing("Супоришҳо")}
          </Card>
          <TopicList topics={[...byKind("practical"), ...byKind("independent")]} />
          <Card title="Масъалаҳои ҳуқуқӣ" icon="gavel">
            {s.cases.length ? s.cases.map((c) => <div key={c.id}><Link href={`/practice/${c.id}`}>{c.title}</Link> <Badge>{DIFF[c.difficulty]}</Badge></div>) : <Empty icon="gavel">Масъала ҳанӯз нест.</Empty>}
          </Card>
        </div>
      ) : null}
      {tab === "glossary" ? (
        <div className="grid grid-2">
          <Card title="Луғати истилоҳот" icon="book">
            {s.glossary.length ? s.glossary.map((g) => (
              <div key={g.id} style={{ padding: "6px 0", borderBottom: "1px dashed var(--border)" }}>
                <strong>{g.term}</strong> <span className="tiny muted">{[g.term_ru, g.term_en].filter(Boolean).join(" / ")}</span>
                <div className="small">{g.definition}</div>
              </div>
            )) : missing("Луғат")}
          </Card>
          <Card title="Саволу ҷавоб" icon="info">
            {s.qa.length ? s.qa.map((q) => <details key={q.id} style={{ padding: "6px 0" }}><summary><strong>{q.question}</strong></summary><Prose text={q.answer} /></details>) : missing("Саволу ҷавоб")}
          </Card>
        </div>
      ) : null}
      {tab === "tests" ? (
        <Card title="Тестҳо" icon="clipboard">
          {s.tests.length ? s.tests.map((t) => (
            <div key={t.id} className="row between" style={{ padding: "6px 0" }}>
              <span>{t.title} {t.time_limit_minutes ? <span className="tiny muted">({t.time_limit_minutes} дақ.)</span> : null}</span>
              {user ? <Link className="btn sm" href={`/exams?test=${t.id}`}>Оғоз</Link> : <Link href="/login">Ворид шавед</Link>}
            </div>
          )) : <Empty icon="clipboard">Тест ҳанӯз сохта нашудааст.</Empty>}
        </Card>
      ) : null}
      {tab === "books" ? (
        <div className="grid grid-2">
          <Card title="Китоби асосӣ" icon="book">{s.main_book_info ? book(s.main_book_info) : missing("Китоби асосӣ")}</Card>
          <Card title="Китобҳои иловагӣ" icon="bookOpen">{s.additional_books_info.length ? s.additional_books_info.map(book) : missing("Китобҳои иловагӣ")}</Card>
          <Card title="Манбаъҳои илмӣ" icon="microscope">{s.scientific_sources ? <Prose text={s.scientific_sources} /> : missing("Манбаъҳо")}</Card>
        </div>
      ) : null}
      {tab === "exam" ? (
        <Card title="Имтиҳони ҷамъбастӣ" icon="graduation">
          {s.final_exam_info ? <Prose text={s.final_exam_info} /> : missing("Тартиби имтиҳони ҷамъбастӣ")}
          <Link className="btn secondary sm" href="/exams">Ҷадвали имтиҳонҳо</Link>
        </Card>
      ) : null}
    </>
  );
}

export default function SubjectPage() {
  return <Suspense><SubjectInner /></Suspense>;
}
