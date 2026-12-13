"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Source = { type: string; id: number; title: string; url: string; citation: { act?: string; article?: string; revision_date?: string; status?: string } };
type Msg = { role: "user" | "assistant"; content: string; sources?: Source[]; grounded?: boolean; has_sources?: boolean };
const TASKS: { key: string; label: string; ph: string }[] = [
  { key: "ask", label: "Савол", ph: "Саволи худро нависед…" },
  { key: "explain_concept", label: "Шарҳи мафҳум", ph: "Масалан: таркиби ҷиноят" },
  { key: "explain_article", label: "Шарҳи модда", ph: "Масалан: Конститутсия, моддаи 10" },
  { key: "find_law", label: "Ҷустуҷӯи санад", ph: "Масалан: ҳуқуқ ба ҳимоятгар" },
  { key: "analyze_case", label: "Таҳлили масъала", ph: "Фабулаи масъаларо нависед" },
  { key: "make_test", label: "Сохтани тест", ph: "Мавзӯъ: масалан, оферта ва аксепт" },
  { key: "lecture_plan", label: "Нақшаи лексия", ph: "Мавзӯи лексия" },
  { key: "translate_term", label: "Тарҷумаи истилоҳ", ph: "Истилоҳ (тоҷикӣ, русӣ ё англисӣ)" },
  { key: "exam_prep", label: "Омодагӣ ба имтиҳон", ph: "Фан ё мавзӯъ" },
];

function Inner() {
  const status = useApi<{ llm_connected: boolean }>("/api/v1/ai/status/");
  const [task, setTask] = useState("ask");
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [conv, setConv] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // Блоки {} лозим аст: дар браузерҳои нав scrollIntoView Promise бармегардонад, ки React онро ҳамчун cleanup мехонад.
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim() || busy) return;
    const question = q.trim();
    setMsgs((m) => [...m, { role: "user", content: question }]);
    setQ("");
    setBusy(true);
    try {
      const r = await api<{ conversation: number; answer: string; sources: Source[]; grounded: boolean; has_sources: boolean }>(
        "/api/v1/ai/ask/", { body: { question, task, ...(conv ? { conversation: conv } : {}) } });
      setConv(r.conversation);
      setMsgs((m) => [...m, { role: "assistant", content: r.answer, sources: r.sources, grounded: r.grounded, has_sources: r.has_sources }]);
    } catch (err) {
      setMsgs((m) => [...m, { role: "assistant", content: (err as Error).message }]);
    } finally { setBusy(false); }
  }

  const current = TASKS.find((t) => t.key === task)!;
  return (
    <>
      <PageHeader eyebrow="Зеҳни сунъии ҳуқуқӣ" title="TJ LAW AI"
        subtitle="Ёвар танҳо аз манбаъҳои платформа (санадҳои боршуда, маводи таълимӣ, луғат ва китобхона) истифода мебарад. Барои ҳар ҷавоби ҳуқуқӣ санад, модда ва санаи таҳрир нишон дода мешавад; агар манбаъ набошад, ёвар инро ошкоро мегӯяд."
        actions={status.data ? <Badge tone={status.data.llm_connected ? "green" : "amber"}>{status.data.llm_connected ? "модели забонӣ пайваст аст" : "реҷаи иқтибос (бе модели забонӣ)"}</Badge> : undefined} />
      <div className="grid side-grid">
        <Card>
          <div className="chat" style={{ minHeight: 320, maxHeight: "58vh", overflowY: "auto", padding: 4 }}>
            {msgs.length === 0 ? (
              <div className="muted small" style={{ textAlign: "center", padding: 40 }}>
                <Icon name="sparkles" size={32} /><p>Вазифаро интихоб карда, савол диҳед.<br />Ҷавобҳо ёрии таълимӣ мебошанд, на машварати ҳуқуқии расмӣ.</p>
              </div>
            ) : null}
            {msgs.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                {m.content}
                {m.role === "assistant" && m.sources?.length ? (
                  <div className="mt" style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                    <div className="tiny muted mb" style={{ marginBottom: 4 }}>Манбаъҳо:</div>
                    {m.sources.map((s, j) => (
                      <div key={j} className="tiny">
                        [M{j + 1}] <Link href={s.url}>{s.title}</Link>
                        {s.citation.revision_date ? <span className="muted"> · таҳрир: {s.citation.revision_date}</span> : null}
                      </div>
                    ))}
                  </div>
                ) : null}
                {m.role === "assistant" && m.grounded === false ? <div className="mt"><Badge tone="red">бо манбаъ пурра тасдиқ нашуд</Badge></div> : null}
              </div>
            ))}
            {busy ? <div className="msg assistant muted">…</div> : null}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="row mt">
            <textarea className="textarea" style={{ flex: 1, minHeight: 56 }} value={q} placeholder={current.ph} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e as unknown as React.FormEvent); } }} />
            <button className="btn" disabled={busy || !q.trim()} aria-label="Фиристодан"><Icon name="send" size={16} /></button>
          </form>
        </Card>
        <Card title="Вазифаҳо" icon="sparkles">
          <div className="stack" style={{ gap: 6 }}>
            {TASKS.map((t) => (
              <button key={t.key} className={`chip ${task === t.key ? "active" : ""}`} style={{ textAlign: "left" }} onClick={() => setTask(t.key)}>{t.label}</button>
            ))}
          </div>
          <button className="btn ghost sm mt" onClick={() => { setMsgs([]); setConv(null); }}>Сӯҳбати нав</button>
        </Card>
      </div>
    </>
  );
}

export default function AIPage() {
  return <Protected><Inner /></Protected>;
}
