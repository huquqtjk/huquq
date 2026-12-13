"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, ErrorBox, Loading, PageHeader, Prose } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDuration } from "@/lib/format";
import { useApi } from "@/lib/useApi";

type Q = {
  id: number; kind: "single" | "multiple" | "open" | "ticket" | "practical"; text: string; points: string;
  answers: { id: number; text: string }[]; selected: number[]; text_answer: string;
  is_correct?: boolean | null; points_awarded?: string; correct_ids?: number[]; explanation?: string; reviewer_comment?: string;
};
type Attempt = {
  id: number; source_title: string; status: string; deadline_at: string | null; server_time: string; score: string | null;
  max_score: string; percent: string | null; grade_letter: string | null; passed: boolean | null; feedback: string; questions: Q[];
  error_analysis?: { question_id: number; text: string; topic: string | null; your_answers: string[]; correct_answers: string[]; explanation: string }[];
};

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useApi<Attempt>(`/api/v1/assessments/attempts/${id}/`);
  const [sel, setSel] = useState<Record<number, number[]>>({});
  const [texts, setTexts] = useState<Record<number, string>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const skew = useRef(0);

  useEffect(() => {
    if (!data) return;
    setSel(Object.fromEntries(data.questions.map((q) => [q.id, q.selected || []])));
    setTexts(Object.fromEntries(data.questions.map((q) => [q.id, q.text_answer || ""])));
    skew.current = new Date(data.server_time).getTime() - Date.now();
  }, [data]);

  const submit = useCallback(async () => {
    setBusy(true);
    try { await api(`/api/v1/assessments/attempts/${id}/submit/`, { method: "POST" }); await reload(); }
    finally { setBusy(false); }
  }, [id, reload]);

  useEffect(() => {
    if (!data?.deadline_at || data.status !== "in_progress") return;
    const tick = () => {
      const s = Math.floor((new Date(data.deadline_at!).getTime() - (Date.now() + skew.current)) / 1000);
      setLeft(s);
      if (s <= 0) submit();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [data, submit]);

  if (loading && !data) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  const active = data.status === "in_progress";

  async function choose(q: Q, aid: number) {
    const cur = sel[q.id] || [];
    const next = q.kind === "multiple" ? (cur.includes(aid) ? cur.filter((x) => x !== aid) : [...cur, aid]) : [aid];
    setSel({ ...sel, [q.id]: next });
    await api(`/api/v1/assessments/attempts/${id}/answer/`, { body: { question: q.id, selected: next } }).catch(() => {});
  }
  async function saveText(q: Q) {
    await api(`/api/v1/assessments/attempts/${id}/answer/`, { body: { question: q.id, text: texts[q.id] || "" } }).catch(() => {});
  }

  const answered = data.questions.filter((q) => (sel[q.id] || []).length || (texts[q.id] || "").trim()).length;
  const shown = active ? [data.questions[idx]] : data.questions;

  return (
    <>
      <PageHeader eyebrow={active ? "Дар ҷараён" : "Натиҷа"} title={data.source_title}
        actions={active ? (
          <>
            {left !== null ? <span className={`timer ${left < 60 ? "low" : ""}`}><Icon name="clock" size={16} /> {fmtDuration(Math.max(0, left))}</span> : null}
            <Badge>{answered}/{data.questions.length} ҷавоб</Badge>
          </>
        ) : <Link className="btn secondary sm" href="/exams">← Имтиҳонҳо</Link>} />
      {!active ? (
        <div className="grid grid-4 mb">
          <div className="card stat"><span className="label">Хол</span><span className="value">{data.score ?? "—"} / {data.max_score}</span></div>
          <div className="card stat"><span className="label">Фоиз</span><span className="value">{data.percent !== null ? `${data.percent}%` : "—"}</span></div>
          <div className="card stat"><span className="label">Баҳо</span><span className="value">{data.grade_letter || "—"}</span></div>
          <div className="card stat"><span className="label">Ҳолат</span><span className="value" style={{ fontSize: "1rem" }}>
            {data.status === "submitted" ? "интизори санҷиши омӯзгор" : data.passed ? <Badge tone="green">гузашт</Badge> : data.passed === false ? <Badge tone="red">нагузашт</Badge> : "—"}</span></div>
        </div>
      ) : null}
      {data.feedback ? <div className="alert info mb"><strong>Шарҳи омӯзгор:</strong> {data.feedback}</div> : null}
      <div className="stack">
        {shown.map((q) => {
          const n = data.questions.indexOf(q) + 1;
          return (
            <Card key={q.id} title={`Саволи ${n}`} actions={<Badge>{q.points} хол</Badge>}>
              <Prose text={q.text} />
              {q.kind === "single" || q.kind === "multiple" ? (
                <>
                  {q.kind === "multiple" ? <div className="tiny muted mb">Якчанд ҷавоби дуруст мумкин аст.</div> : null}
                  {q.answers.map((a) => {
                    const picked = (sel[q.id] || []).includes(a.id);
                    const cls = q.correct_ids ? (q.correct_ids.includes(a.id) ? "correct" : picked ? "wrong" : "") : picked ? "selected" : "";
                    return (
                      <label key={a.id} className={`answer-option ${cls}`}>
                        <input type={q.kind === "multiple" ? "checkbox" : "radio"} name={`q${q.id}`} checked={picked} disabled={!active} onChange={() => choose(q, a.id)} />
                        <span>{a.text}</span>
                      </label>
                    );
                  })}
                </>
              ) : (
                <textarea className="textarea" disabled={!active} value={texts[q.id] || ""} placeholder="Ҷавоби муфассал…"
                  onChange={(e) => setTexts({ ...texts, [q.id]: e.target.value })} onBlur={() => saveText(q)} />
              )}
              {!active && q.is_correct !== undefined ? (
                <div className="row mt">
                  <Badge tone={q.is_correct ? "green" : q.is_correct === false ? "red" : "amber"}>{q.is_correct ? "дуруст" : q.is_correct === false ? "нодуруст" : "интизори санҷиш"}</Badge>
                  <span className="small muted">хол: {q.points_awarded}</span>
                </div>
              ) : null}
              {q.explanation ? <div className="alert info small mt">{q.explanation}</div> : null}
              {q.reviewer_comment ? <div className="alert small mt"><strong>Омӯзгор:</strong> {q.reviewer_comment}</div> : null}
            </Card>
          );
        })}
      </div>
      {active ? (
        <div className="row between mt">
          <button className="btn secondary" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← Пешина</button>
          <div className="chips" style={{ justifyContent: "center" }}>
            {data.questions.map((q, i) => (
              <button key={q.id} className={`chip ${i === idx ? "active" : ""}`} style={{ minWidth: 34, opacity: (sel[q.id] || []).length || (texts[q.id] || "").trim() ? 1 : 0.6 }} onClick={() => setIdx(i)}>{i + 1}</button>
            ))}
          </div>
          {idx < data.questions.length - 1 ? <button className="btn secondary" onClick={() => setIdx(idx + 1)}>Навбатӣ →</button> : (
            <button className="btn" disabled={busy} onClick={() => { if (window.confirm("Ҷавобҳоро супоред? Пас аз ин тағйир додан мумкин нест.")) submit(); }}>
              <Icon name="check" size={16} /> Супоридан
            </button>
          )}
        </div>
      ) : null}
      {data.error_analysis?.length ? (
        <Card title="Таҳлили хатогиҳо" icon="alert" className="mt">
          {data.error_analysis.map((e) => (
            <div key={e.question_id} style={{ padding: "8px 0", borderBottom: "1px dashed var(--border)" }}>
              <strong className="small">{e.text}</strong>{e.topic ? <> <Badge>{e.topic}</Badge></> : null}
              <div className="small">Ҷавоби шумо: <span style={{ color: "var(--danger)" }}>{e.your_answers.join(", ") || "—"}</span></div>
              <div className="small">Ҷавоби дуруст: <span style={{ color: "var(--success)" }}>{e.correct_answers.join(", ")}</span></div>
              {e.explanation ? <div className="tiny muted">{e.explanation}</div> : null}
            </div>
          ))}
        </Card>
      ) : null}
    </>
  );
}

export default function AttemptPage() {
  return <Protected><Inner /></Protected>;
}
