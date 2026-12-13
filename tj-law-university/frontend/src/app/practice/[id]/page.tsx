"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, ErrorBox, Field, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { api } from "@/lib/api";
import type { Origin } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Step = { key: string; label: string; hint?: string; model_answer?: string };
type Case = {
  id: number; title: string; branch_label: string; difficulty_label: string; facts: string; tasks: string;
  analysis_steps: Step[]; model_answer: string | null; legal_commentary: string | null; article_refs_text: string;
  author: string; origin: Origin; source_title: string;
  my_solution: { answers: Record<string, string>; conclusion: string; submitted: boolean; score: string | null; feedback: string } | null;
};

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, setData } = useApi<Case>(`/api/v1/practice/cases/${id}/`);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [conclusion, setConclusion] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (data?.my_solution) { setAnswers(data.my_solution.answers || {}); setConclusion(data.my_solution.conclusion || ""); }
  }, [data?.my_solution]);
  if (loading) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  const done = !!data.my_solution?.submitted;

  async function save(submit: boolean) {
    if (submit && !window.confirm("Пас аз супоридан ҳалро тағйир дода наметавонед. Супорем?")) return;
    try {
      const r = await api<Case>(`/api/v1/practice/cases/${id}/solve/`, { body: { answers, conclusion, submit } });
      setData(r);
      setMsg(submit ? "Ҳал супорида шуд. Ҷавоби намунавиро бо ҳалли худ муқоиса кунед." : "Сиёҳнавис нигоҳ дошта шуд.");
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <>
      <PageHeader eyebrow={`${data.branch_label} · ${data.difficulty_label}`} title={data.title}
        actions={<><OriginBadge origin={data.origin} source={data.source_title} /><Link className="btn secondary sm" href="/practice">← Ҳама масъалаҳо</Link></>} />
      <div className="alert info small mb">Ҳолат шартӣ ва таълимӣ аст. Рақамҳои моддаҳоро ҳатман бо матни амалкунанда дар <Link href="/legislation">TJ LEGAL DATABASE</Link> санҷед.</div>
      <div className="grid grid-2">
        <Card title="Фабулаи масъала" icon="file"><Prose text={data.facts} /></Card>
        <Card title="Супориш" icon="clipboard"><Prose text={data.tasks} /></Card>
      </div>
      <Card title="Таҳлили ҳуқуқӣ" icon="gavel" className="mt">
        <div className="stack">
          {data.analysis_steps.map((s) => (
            <div key={s.key}>
              <Field label={s.label} hint={s.hint}>
                <textarea className="textarea" style={{ minHeight: 70 }} disabled={done} value={answers[s.key] || ""}
                  onChange={(e) => setAnswers({ ...answers, [s.key]: e.target.value })} />
              </Field>
              {done && s.model_answer ? <div className="alert success small" style={{ marginTop: 6 }}><strong>Намуна:</strong> {s.model_answer}</div> : null}
            </div>
          ))}
          <Field label="Хулосаи ҳуқуқӣ">
            <textarea className="textarea" disabled={done} value={conclusion} onChange={(e) => setConclusion(e.target.value)} />
          </Field>
          {msg ? <div className="alert info small">{msg}</div> : null}
          {!done ? (
            <div className="row">
              <button className="btn secondary" onClick={() => save(false)}>Нигоҳ доштан</button>
              <button className="btn" onClick={() => save(true)}><Icon name="check" size={16} /> Супоридан ва дидани ҷавоби намунавӣ</button>
            </div>
          ) : <Badge tone="green">Ҳал супорида шуд</Badge>}
        </div>
      </Card>
      {done ? (
        <div className="grid grid-2 mt">
          <Card title="Ҷавоби намунавӣ" icon="check"><Prose text={data.model_answer} /></Card>
          <Card title="Шарҳи ҳуқуқӣ" icon="scale"><Prose text={data.legal_commentary} />
            {data.article_refs_text ? <div className="small muted mt"><strong>Моддаҳо:</strong> {data.article_refs_text}</div> : null}
          </Card>
          {data.my_solution?.feedback ? <Card title="Шарҳи омӯзгор" icon="user"><Prose text={data.my_solution.feedback} />{data.my_solution.score ? <Badge tone="gold">Баҳо: {data.my_solution.score}</Badge> : null}</Card> : null}
        </div>
      ) : null}
    </>
  );
}

export default function CasePage() {
  return <Protected><Inner /></Protected>;
}
