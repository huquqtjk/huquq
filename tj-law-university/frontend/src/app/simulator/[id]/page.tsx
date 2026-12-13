"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, ErrorBox, Loading, PageHeader, Prose } from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Step = { id: string; type: "choice" | "order" | "text"; title: string; prompt: string; options?: string[] };
type Scenario = { id: number; body_label: string; module: string; title: string; description: string; steps: Step[] };
type Graded = { id: string; title: string; correct: boolean | null; correct_option?: number; correct_order?: string[]; explanation: string; model_answer: string };

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useApi<Scenario>(`/api/v1/practice/simulator/${id}/`);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<{ steps: Graded[]; score_percent: string | null } | null>(null);
  if (loading) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  const graded = (sid: string) => result?.steps.find((s) => s.id === sid);

  function moveOrder(step: Step, i: number, dir: -1 | 1) {
    const cur = (answers[step.id] as string[]) || [...(step.options || [])];
    const j = i + dir;
    if (j < 0 || j >= cur.length) return;
    const next = [...cur];
    [next[i], next[j]] = [next[j], next[i]];
    setAnswers({ ...answers, [step.id]: next });
  }

  return (
    <>
      <PageHeader eyebrow={`${data.body_label} · ${data.module}`} title={data.title} subtitle={data.description}
        actions={<Link className="btn secondary sm" href="/simulator">← Симулятор</Link>} />
      <div className="stack">
        {data.steps.map((s, idx) => {
          const g = graded(s.id);
          const order = (answers[s.id] as string[]) || s.options || [];
          return (
            <Card key={s.id} title={`${idx + 1}. ${s.title}`} actions={g && g.correct !== null ? <Badge tone={g.correct ? "green" : "red"}>{g.correct ? "дуруст" : "нодуруст"}</Badge> : undefined}>
              <Prose text={s.prompt} />
              {s.type === "choice" ? (s.options || []).map((o, i) => {
                const sel = answers[s.id] === i;
                const cls = g ? (g.correct_option === i ? "correct" : sel ? "wrong" : "") : sel ? "selected" : "";
                return (
                  <label key={i} className={`answer-option ${cls}`}>
                    <input type="radio" name={s.id} checked={sel} disabled={!!result} onChange={() => setAnswers({ ...answers, [s.id]: i })} /> {o}
                  </label>
                );
              }) : null}
              {s.type === "order" ? (
                <div className="stack" style={{ gap: 6 }}>
                  {order.map((o, i) => (
                    <div key={o} className="answer-option" style={{ alignItems: "center" }}>
                      <Badge tone="gold">{i + 1}</Badge><span style={{ flex: 1 }}>{o}</span>
                      {!result ? <>
                        <button className="icon-btn" onClick={() => moveOrder(s, i, -1)} aria-label="Боло">↑</button>
                        <button className="icon-btn" onClick={() => moveOrder(s, i, 1)} aria-label="Поён">↓</button>
                      </> : null}
                    </div>
                  ))}
                  {g?.correct === false && g.correct_order ? <div className="alert small"><strong>Тартиби дуруст:</strong><ol>{g.correct_order.map((x) => <li key={x}>{x}</li>)}</ol></div> : null}
                </div>
              ) : null}
              {s.type === "text" ? (
                <textarea className="textarea" disabled={!!result} value={(answers[s.id] as string) || ""} onChange={(e) => setAnswers({ ...answers, [s.id]: e.target.value })} />
              ) : null}
              {g ? (
                <div className="stack mt">
                  {g.explanation ? <div className="alert info small">{g.explanation}</div> : null}
                  {g.model_answer ? <div className="alert success small"><strong>Ҷавоби намунавӣ:</strong> <Prose text={g.model_answer} /></div> : null}
                </div>
              ) : null}
            </Card>
          );
        })}
        {!result ? (
          <button className="btn" onClick={async () => {
            const payload: Record<string, unknown> = { ...answers };
            data.steps.filter((s) => s.type === "order" && !payload[s.id]).forEach((s) => (payload[s.id] = s.options));
            setResult(await api(`/api/v1/practice/simulator/${id}/attempt/`, { body: { answers: payload } }));
          }}><Icon name="check" size={16} /> Санҷидан</button>
        ) : (
          <div className="row">
            <Badge tone="gold">Натиҷа: {result.score_percent ?? "—"}%</Badge>
            <button className="btn secondary" onClick={() => { setResult(null); setAnswers({}); }}>Аз нав</button>
          </div>
        )}
      </div>
    </>
  );
}

export default function ScenarioPage() {
  return <Protected><Inner /></Protected>;
}
