"use client";
import { useParams } from "next/navigation";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Empty, ErrorBox, Field, Loading, PageHeader, Prose } from "@/components/ui";
import { api, download, listOf, type Paginated } from "@/lib/api";
import { STAFF, useAuth } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";

type Assignment = { id: number; subject_name: string; title: string; description: string; due_at: string | null; max_score: number; attachment: string | null;
  my_submission: { id: number; status: string; score: string | null; feedback: string } | null };
type Submission = { id: number; student_name: string; text: string; file: string | null; status: string; score: string | null; feedback: string; updated_at: string };

function Grade({ s, max, onDone }: { s: Submission; max: number; onDone: () => void }) {
  const [score, setScore] = useState(s.score || "");
  const [feedback, setFeedback] = useState(s.feedback || "");
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="row">
      <input className="input" style={{ width: 90 }} type="number" min={0} max={max} value={score} onChange={(e) => setScore(e.target.value)} aria-label="Баҳо" />
      <input className="input" style={{ flex: 1, minWidth: 160 }} value={feedback} placeholder="Шарҳ" onChange={(e) => setFeedback(e.target.value)} />
      <button className="btn sm" onClick={async () => { try { await api(`/api/v1/academics/submissions/${s.id}/grade/`, { body: { score, feedback } }); onDone(); } catch (e) { setErr((e as Error).message); } }}>Баҳо</button>
      {err ? <span className="small" style={{ color: "var(--danger)" }}>{err}</span> : null}
    </div>
  );
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useI18n();
  const { user, hasRole } = useAuth();
  const { data: a, loading, error, reload } = useApi<Assignment>(`/api/v1/academics/assignments/${id}/`);
  const subs = useApi<Paginated<Submission>>(hasRole(...STAFF) ? `/api/v1/academics/submissions/?assignment=${id}&page_size=200` : null);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (loading) return <Loading />;
  if (!a) return <ErrorBox error={error} />;
  const graded = a.my_submission?.status === "graded";
  return (
    <>
      <PageHeader eyebrow={a.subject_name} title={a.title} subtitle={`Мӯҳлат: ${fmtDateTime(a.due_at, lang)} · баҳои ҳадди аксар: ${a.max_score}`} />
      <div className="grid grid-2">
        <Card title="Супориш" icon="clipboard"><Prose text={a.description} />
          {a.attachment ? <button className="btn secondary sm mt" onClick={() => download(`/api/v1/academics/assignments/${a.id}/files/attachment/`, "zamima")}><Icon name="download" size={14} /> Замима</button> : null}
        </Card>
        {user?.student ? (
          <Card title="Ҷавоби ман" icon="upload">
            {a.my_submission ? (
              <div className="row mb"><Badge tone={graded ? "green" : "gold"}>{graded ? `Баҳо: ${a.my_submission.score}/${a.max_score}` : "Супорида шуд"}</Badge></div>
            ) : null}
            {a.my_submission?.feedback ? <div className="alert info small mb">{a.my_submission.feedback}</div> : null}
            {!graded ? (
              <div className="stack">
                <Field label="Матни ҷавоб"><textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} /></Field>
                <Field label="Файл (PDF, DOCX, TXT)"><input className="input" type="file" accept=".pdf,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
                <button className="btn" onClick={async () => {
                  const form = new FormData();
                  form.append("assignment", String(a.id));
                  form.append("text", text);
                  if (file) form.append("file", file);
                  try { await api("/api/v1/academics/submissions/", { form }); setMsg("Ҷавоб супорида шуд."); reload(); }
                  catch (e) { setMsg((e as Error).message); }
                }}>Супоридан</button>
                {msg ? <div className="alert info small">{msg}</div> : null}
              </div>
            ) : null}
          </Card>
        ) : null}
      </div>
      {hasRole(...STAFF) ? (
        <Card title={`Ҷавобҳои донишҷӯён (${subs.data?.count ?? 0})`} icon="users" className="mt">
          {listOf(subs.data).length === 0 ? <Empty /> : listOf(subs.data).map((s) => (
            <div key={s.id} style={{ padding: "10px 0", borderBottom: "1px dashed var(--border)" }}>
              <div className="row between"><strong>{s.student_name}</strong><span className="tiny muted">{fmtDateTime(s.updated_at, lang)}</span></div>
              {s.text ? <div className="small">{s.text}</div> : null}
              {s.file ? <button className="btn ghost sm" onClick={() => download(`/api/v1/academics/submissions/${s.id}/files/file/`, `javob-${s.id}`)}><Icon name="download" size={14} /> Файл</button> : null}
              <div className="mt" style={{ marginTop: 6 }}><Grade s={s} max={a.max_score} onDone={() => subs.reload()} /></div>
            </div>
          ))}
        </Card>
      ) : null}
    </>
  );
}

export default function AssignmentPage() {
  return <Protected><Inner /></Protected>;
}
