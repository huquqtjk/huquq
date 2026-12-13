"use client";
import { useMemo, useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Chips, Empty, Field, Loading, OriginBadge, PageHeader } from "@/components/ui";
import { api, download, listOf, STANDALONE, type Paginated } from "@/lib/api";
import { printDocument } from "@/lib/print";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Origin } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Tpl = { id: number; category: string; category_label: string; title: string; description: string; body: string; guidance: string; fields: { name: string; label: string; required?: boolean }[]; origin: Origin };
type Doc = { id: number; template: number | null; template_title: string | null; title: string; data: Record<string, string>; rendered_text: string; updated_at: string };

const CATS = [
  { key: "", label: "Ҳама" }, { key: "application", label: "Ариза" }, { key: "claim", label: "Даъво" }, { key: "complaint", label: "Шикоят" },
  { key: "petition", label: "Дархост" }, { key: "contract", label: "Шартнома" }, { key: "opinion", label: "Хулосаи ҳуқуқӣ" },
  { key: "protocol", label: "Протокол" }, { key: "decision", label: "Қарор" }, { key: "judgment", label: "Ҳалнома" },
  { key: "essay", label: "Реферат" }, { key: "coursework", label: "Кори курсӣ" }, { key: "diploma", label: "Диплом" }, { key: "career", label: "Резюме" },
];

function render(body: string, data: Record<string, string>) {
  return body.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (_, k) => (data[k]?.trim() ? data[k] : "[__________]"));
}

function Inner() {
  const { lang } = useI18n();
  const [cat, setCat] = useState("");
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [docId, setDocId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [data, setData] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const tpls = useApi<Paginated<Tpl>>(`/api/v1/practice/templates/?page_size=100${cat ? `&category=${cat}` : ""}`);
  const docs = useApi<Paginated<Doc>>("/api/v1/practice/documents/");
  const preview = useMemo(() => (tpl ? render(tpl.body, data) : ""), [tpl, data]);

  function open(t: Tpl, d?: Doc) {
    setTpl(t);
    setDocId(d?.id || null);
    setTitle(d?.title || t.title);
    setData(d?.data || {});
    setMsg(null);
  }
  async function save() {
    if (!tpl) return;
    try {
      const body = { template: tpl.id, title, data };
      const d = docId ? await api<Doc>(`/api/v1/practice/documents/${docId}/`, { method: "PUT", body })
        : await api<Doc>("/api/v1/practice/documents/", { body });
      setDocId(d.id);
      setMsg("Ҳуҷҷат нигоҳ дошта шуд.");
      docs.reload();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <>
      <PageHeader eyebrow="Маркази таҳияи ҳуҷҷатҳо" title="Шаблонҳои таълимӣ"
        subtitle="Ҳамаи ҳуҷҷатҳо намунаҳои таълимӣ мебошанд ва бо нишонаи «Намунаи таълимӣ» содир мешаванд. Содирот — DOCX ва PDF." />
      {!tpl ? (
        <>
          <Chips items={CATS} value={cat} onChange={setCat} />
          <div className="grid side-grid mt">
            <div>{tpls.loading ? <Loading /> : listOf(tpls.data).length === 0 ? <Empty icon="file" /> : (
              <div className="grid grid-auto">{listOf(tpls.data).map((t) => (
                <button key={t.id} className="card module-card" style={{ textAlign: "left", cursor: "pointer", font: "inherit" }} onClick={() => open(t)}>
                  <div className="row between"><Badge tone="burgundy">{t.category_label}</Badge><OriginBadge origin={t.origin} /></div>
                  <strong style={{ fontFamily: "var(--font-serif)" }}>{t.title}</strong>
                  <span className="small muted">{t.description || `${t.fields.length} майдон`}</span>
                </button>
              ))}</div>
            )}</div>
            <Card title="Ҳуҷҷатҳои ман" icon="file">
              {listOf(docs.data).length === 0 ? <Empty>Ҳоло ҳуҷҷат нест.</Empty> : listOf(docs.data).map((d) => (
                <div key={d.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px dashed var(--border)" }}>
                  <button className="btn ghost sm" style={{ textAlign: "left" }} onClick={() => {
                    const t = listOf(tpls.data).find((x) => x.id === d.template);
                    if (t) open(t, d);
                  }}>{d.title}<div className="tiny muted">{fmtDateTime(d.updated_at, lang)}</div></button>
                  <span className="row">
                    <button className="icon-btn" title="DOCX" onClick={() => download(`/api/v1/practice/documents/${d.id}/export/?format=docx`, `${d.title}.docx`)}><Icon name="download" size={14} /></button>
                  </span>
                </div>
              ))}
            </Card>
          </div>
        </>
      ) : (
        <div className="grid grid-2">
          <Card title={tpl.title} icon="file" actions={<button className="btn ghost sm" onClick={() => setTpl(null)}>← Шаблонҳо</button>}>
            {tpl.guidance ? <div className="alert info small mb">{tpl.guidance}</div> : null}
            <div className="stack">
              <Field label="Номи ҳуҷҷат"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
              {tpl.fields.map((f) => (
                <Field key={f.name} label={`${f.label || f.name}${f.required ? " *" : ""}`}>
                  {/(facts|text|request|content|analysis|body|plan|intro|demands|descriptive|motivation|resolution|established|decided|grounds|experience|education|skills|conclusion|references|norms|question|action|violation)/.test(f.name)
                    ? <textarea className="textarea" style={{ minHeight: 80 }} value={data[f.name] || ""} onChange={(e) => setData({ ...data, [f.name]: e.target.value })} />
                    : <input className="input" value={data[f.name] || ""} onChange={(e) => setData({ ...data, [f.name]: e.target.value })} />}
                </Field>
              ))}
              {msg ? <div className="alert info small">{msg}</div> : null}
              <div className="row">
                <button className="btn" onClick={save}>Нигоҳ доштан</button>
                {docId ? <>
                  <button className="btn secondary" onClick={() => download(`/api/v1/practice/documents/${docId}/export/?format=docx`, `${title}.docx`)}><Icon name="download" size={14} /> DOCX</button>
                  <button className="btn secondary" onClick={() => (STANDALONE ? printDocument(title, preview) : download(`/api/v1/practice/documents/${docId}/export/?format=pdf`, `${title}.pdf`))}><Icon name="download" size={14} /> PDF</button>
                </> : <span className="tiny muted">Барои содирот аввал нигоҳ доред.</span>}
              </div>
            </div>
          </Card>
          <Card title="Пешнамоиш" icon="bookOpen">
            <div className="tiny" style={{ color: "var(--burgundy)", textAlign: "center", marginBottom: 8 }}>НАМУНАИ ТАЪЛИМӢ — ҲУҶҶАТИ РАСМӢ НЕСТ</div>
            <div className="legal-text" style={{ background: "var(--surface-2)", padding: 16, borderRadius: 10, minHeight: 300 }}>{preview}</div>
          </Card>
        </div>
      )}
    </>
  );
}

export default function DocumentsPage() {
  return <Protected><Inner /></Protected>;
}
