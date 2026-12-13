"use client";
import Link from "next/link";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Field, PageHeader } from "@/components/ui";
import { api, listOf, type Paginated } from "@/lib/api";
import { ADMINS } from "@/lib/auth";
import { useApi } from "@/lib/useApi";

type Summary = { groups: number; subjects: number; teachers: number; entries: number; electives: number; warnings: string[] };
type Preview = { dry_run: boolean; summary: Summary; preview?: { group: string; day: string; start: string; subject: string; room: string }[]; stats?: Record<string, number> };

const EXAMPLE_LAYOUT = `{"1": [[2,"АБВ","tg"],[2,"ГДЕ","tg"],[2,"ЁЖЗ","tg"],[2,"КЛМ","tg"],[2,"РУС","ru"],[4,"АБВ","tg"],[4,"ГДЕ","tg"],[4,"ЁЖЗ","tg"],[4,"КЛМ","tg"],[4,"РУС","ru"]]}`;

function Inner() {
  const sems = useApi<Paginated<{ id: number; academic_year: string; number: number; is_current: boolean }>>("/api/v1/academics/semesters/");
  const [sem, setSem] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [layouts, setLayouts] = useState("");
  const [result, setResult] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(dry: boolean) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append(file.name.toLowerCase().endsWith(".json") ? "seed" : "pdf", file);
    form.append("dry_run", String(dry));
    if (sem) form.append("semester", sem);
    if (layouts.trim()) form.append("layouts", layouts.trim());
    try { setResult(await api<Preview>("/api/v1/academics/timetable/import/", { form })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader eyebrow="Ҷадвал" title="Боркунии ҷадвали расмии машғулиятҳо"
        subtitle="PDF-и тасдиқшудаи ҷадвалро бор кунед. Система аввал пешнамоиш медиҳад; пас аз санҷиш «Сабт кардан»-ро пахш кунед. Ҷадвали пешинаи нимсола иваз карда мешавад."
        actions={<Link className="btn secondary sm" href="/admin">← Панел</Link>} />
      <div className="grid grid-2">
        <Card title="Файл" icon="upload">
          <div className="stack">
            <Field label="Нимсола">
              <select className="select" value={sem} onChange={(e) => setSem(e.target.value)}>
                <option value="">Нимсолаи ҷорӣ</option>
                {listOf(sems.data).map((s) => <option key={s.id} value={s.id}>{s.academic_year}, нимсолаи {s.number}{s.is_current ? " (ҷорӣ)" : ""}</option>)}
              </select>
            </Field>
            <Field label="PDF-и ҷадвал ё JSON-и омодашуда"><input className="input" type="file" accept=".pdf,.json" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
            <Field label="Сохтори сутунҳо (ихтиёрӣ, JSON)" hint="Агар сарлавҳаҳои гурӯҳҳо дар PDF якҷоя шуда бошанд. Намуна барои саҳифаи 2 (индекси 1) дар зер.">
              <textarea className="textarea" style={{ fontFamily: "monospace", fontSize: ".78rem" }} value={layouts} placeholder={EXAMPLE_LAYOUT} onChange={(e) => setLayouts(e.target.value)} />
            </Field>
            <div className="row">
              <button className="btn secondary" disabled={!file || busy} onClick={() => run(true)}>Пешнамоиш</button>
              <button className="btn" disabled={!file || busy || !result?.dry_run} onClick={() => { if (window.confirm("Ҷадвали нимсоларо иваз кунем?")) run(false); }}>
                <Icon name="check" size={16} /> Сабт кардан
              </button>
            </div>
            {error ? <div className="alert error">{error}</div> : null}
          </div>
        </Card>
        <Card title="Натиҷа" icon="calendar">
          {result ? (
            <div className="stack">
              <div className="row">
                <Badge tone="gold">Гурӯҳҳо: {result.summary.groups}</Badge><Badge tone="gold">Фанҳо: {result.summary.subjects}</Badge>
                <Badge tone="gold">Омӯзгорон: {result.summary.teachers}</Badge><Badge tone="gold">Дарсҳо: {result.summary.entries}</Badge>
              </div>
              {result.summary.warnings.length ? <div className="alert error small">{result.summary.warnings.map((w, i) => <div key={i}>{w}</div>)}</div> : <Badge tone="green">огоҳӣ нест</Badge>}
              {result.stats ? <div className="alert success">Сабт шуд: {JSON.stringify(result.stats)}</div> : null}
              {result.preview ? (
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Гурӯҳ</th><th>Рӯз</th><th>Вақт</th><th>Фан</th><th>Ауд.</th></tr></thead>
                  <tbody>{result.preview.map((e, i) => <tr key={i}><td>{e.group}</td><td>{e.day}</td><td>{e.start}</td><td>{e.subject}</td><td>{e.room}</td></tr>)}</tbody>
                </table></div>
              ) : null}
            </div>
          ) : <p className="small muted">Пешнамоиш дар ин ҷо нишон дода мешавад.</p>}
        </Card>
      </div>
    </>
  );
}

export default function TimetableImportPage() {
  return <Protected roles={ADMINS}><Inner /></Protected>;
}
