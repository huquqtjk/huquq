"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, ErrorBox, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { api } from "@/lib/api";
import type { Origin } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Lesson = {
  id: number; level_code: string; course_code: string; is_rtl: boolean; title: string; grammar_rule: string; explanation: string;
  examples: { text: string; tg: string }[]; pronunciation: string; reading_text: string; reading_translation: string;
  writing_exercise: string; speaking_exercise: string; quiz: { q: string; options: string[] }[];
  vocabulary: { id: number; word: string; transcription: string; translation_tg: string; example: string }[];
  prev_id: number | null; next_id: number | null; origin: Origin; source_title: string;
};
type Check = { percent: string; passed: boolean; results: { index: number; correct: boolean; correct_option: number; explain: string }[] };
const VOICE: Record<string, string> = { en: "en-GB", ru: "ru-RU", de: "de-DE", ar: "ar-SA" };

function speak(text: string, code: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[code] || "en-GB";
  u.rate = 0.85;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { data: l, loading, error } = useApi<Lesson>(`/api/v1/languages/lessons/${id}/`);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [check, setCheck] = useState<Check | null>(null);
  const [showTr, setShowTr] = useState(false);
  if (loading) return <Loading />;
  if (!l) return <ErrorBox error={error} />;
  const foreign = l.is_rtl ? "rtl" : "";
  return (
    <>
      <PageHeader eyebrow={`${l.course_code.toUpperCase()} · LEVEL ${l.level_code === "L0" ? "0" : l.level_code}`} title={l.title}
        actions={<><OriginBadge origin={l.origin} source={l.source_title} /><Link className="btn secondary sm" href={`/languages/${l.course_code}`}>← Нақшаи курс</Link></>} />
      <div className="grid grid-2">
        <Card title="1. Қоидаи грамматикӣ" icon="book"><Prose text={l.grammar_rule} /></Card>
        <Card title="2. Шарҳи мухтасар" icon="info"><Prose text={l.explanation} /></Card>
        <Card title="3. Мисолҳо" icon="layers">
          {l.examples.map((e, i) => (
            <div key={i} className="row between" style={{ padding: "6px 0", borderBottom: "1px dashed var(--border)" }}>
              <span><span className={foreign}>{e.text}</span><div className="small muted">{e.tg}</div></span>
              <button className="icon-btn" onClick={() => speak(e.text, l.course_code)} aria-label="Шунидан"><Icon name="headphones" size={16} /></button>
            </div>
          ))}
        </Card>
        <Card title="4. Луғат бо тарҷумаи тоҷикӣ" icon="globe">
          <div className="table-wrap">
            <table className="table"><tbody>{l.vocabulary.map((v) => (
              <tr key={v.id}>
                <td className={foreign}><strong>{v.word}</strong></td><td className="small muted">{v.transcription}</td><td>{v.translation_tg}</td>
                <td><button className="icon-btn" onClick={() => speak(v.word, l.course_code)} aria-label={`Талаффузи ${v.word}`}><Icon name="headphones" size={14} /></button></td>
              </tr>
            ))}</tbody></table>
          </div>
        </Card>
        <Card title="5. Талаффуз" icon="mic"><Prose text={l.pronunciation} /></Card>
        <Card title="6–7. Матни кӯтоҳ ва тарҷума" icon="file">
          <p className={`${foreign} legal-text`}>{l.reading_text}</p>
          <div className="row"><button className="btn sm secondary" onClick={() => speak(l.reading_text, l.course_code)}><Icon name="play" size={12} /> Шунидан</button>
            <button className="btn sm ghost" onClick={() => setShowTr(!showTr)}>{showTr ? "Пинҳон кардани тарҷума" : "Нишон додани тарҷума"}</button></div>
          {showTr ? <p className="small mt">{l.reading_translation}</p> : null}
        </Card>
        <Card title="8. Машқи хаттӣ" icon="note"><Prose text={l.writing_exercise} /><textarea className="textarea" placeholder="Ҷавоби худро нависед…" /></Card>
        <Card title="9. Машқи гуфтугӯ" icon="users"><Prose text={l.speaking_exercise} /></Card>
      </div>
      <Card title="10. Тест" icon="clipboard" className="mt">
        {l.quiz.map((q, qi) => {
          const r = check?.results[qi];
          return (
            <div key={qi} className="mb">
              <strong>{qi + 1}. {q.q}</strong>
              {q.options.map((o, oi) => {
                const cls = r ? (r.correct_option === oi ? "correct" : ans[qi] === oi ? "wrong" : "") : ans[qi] === oi ? "selected" : "";
                return (
                  <label key={oi} className={`answer-option ${cls}`}>
                    <input type="radio" name={`q${qi}`} disabled={!!check} checked={ans[qi] === oi} onChange={() => setAns({ ...ans, [qi]: oi })} />
                    <span className={foreign}>{o}</span>
                  </label>
                );
              })}
              {r?.explain ? <div className="tiny muted">{r.explain}</div> : null}
            </div>
          );
        })}
        {check ? (
          <div className="row">
            <Badge tone={check.passed ? "green" : "red"}>{check.percent}% — {check.passed ? "дарс анҷом ёфт" : "такрор кунед (≥70%)"}</Badge>
            <button className="btn secondary sm" onClick={() => { setCheck(null); setAns({}); }}>Аз нав</button>
          </div>
        ) : (
          <button className="btn" disabled={Object.keys(ans).length < l.quiz.length} onClick={async () =>
            setCheck(await api<Check>(`/api/v1/languages/lessons/${l.id}/check/`, { body: { answers: l.quiz.map((_, i) => ans[i]) } }))}>
            Санҷидан
          </button>
        )}
      </Card>
      <div className="row between mt">
        {l.prev_id ? <Link className="btn secondary" href={`/languages/lesson/${l.prev_id}`}>← Дарси пешина</Link> : <span />}
        {l.next_id ? <Link className="btn" href={`/languages/lesson/${l.next_id}`}>Дарси навбатӣ →</Link> : null}
      </div>
    </>
  );
}

export default function LessonPage() {
  return <Protected><Inner /></Protected>;
}
