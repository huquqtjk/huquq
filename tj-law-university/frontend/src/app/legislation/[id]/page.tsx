"use client";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Empty, ErrorBox, Field, Loading, OriginBadge, PageHeader, SearchInput } from "@/components/ui";
import { api, API_BASE, type Paginated } from "@/lib/api";
import { MANAGEMENT, useAuth } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { LegalArticle, Legislation } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

type Amendment = { id: number; amending_act: string; act_number: string; act_date: string | null; affected_articles: string; description: string };
type Revision = { id: number; text: string; valid_from: string | null; valid_to: string | null };

function highlight(text: string, q: string) {
  if (!q || q.length < 2) return text;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}

function LoadText({ id, onDone }: { id: number; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [rev, setRev] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Card title="Боркунии матни расмӣ" icon="upload">
      <p className="small muted">Файли PDF, HTML ё TXT-и санадро аз mmk.tj гиред. Система матнро ба моддаҳо ҷудо мекунад; матни пешинаи моддаҳо ба таърихи таҳрирҳо мегузарад.</p>
      <div className="grid grid-2">
        <Field label="Файл"><input className="input" type="file" accept=".pdf,.txt,.html,.htm" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
        <Field label="Санаи таҳрири матн"><input className="input" type="date" value={rev} onChange={(e) => setRev(e.target.value)} /></Field>
      </div>
      <button className="btn sm mt" disabled={!file} onClick={async () => {
        const form = new FormData();
        form.append("file", file!);
        if (rev) form.append("revision_date", rev);
        try {
          const r = await api<{ articles: number; created: number; updated: number }>(`/api/v1/legislation/acts/${id}/load-text/`, { form });
          setMsg(`Моддаҳо: ${r.articles} (нав: ${r.created}, тағйирёфта: ${r.updated})`);
          onDone();
        } catch (e) { setMsg((e as Error).message); }
      }}>Бор кардан</button>
      {msg ? <div className="alert info mt small">{msg}</div> : null}
    </Card>
  );
}

function ActInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const { lang } = useI18n();
  const { hasRole } = useAuth();
  const [q, setQ] = useState("");
  const [num, setNum] = useState(params.get("article") || "");
  const [page, setPage] = useState(1);
  const [openRev, setOpenRev] = useState<number | null>(null);
  const [revs, setRevs] = useState<Revision[]>([]);
  const act = useApi<Legislation>(`/api/v1/legislation/acts/${id}/`);
  const arts = useApi<Paginated<LegalArticle>>(`/api/v1/legislation/acts/${id}/articles/${qs({ q: num ? "" : q, number: num, page, page_size: 30 })}`);
  const amend = useApi<Amendment[]>(`/api/v1/legislation/acts/${id}/amendments/`);
  useEffect(() => { setPage(1); }, [q, num]);
  const chapters = useMemo(() => {
    const out: { chapter: string; items: LegalArticle[] }[] = [];
    (arts.data?.results || []).forEach((a) => {
      const last = out[out.length - 1];
      if (!last || last.chapter !== a.chapter) out.push({ chapter: a.chapter, items: [a] });
      else last.items.push(a);
    });
    return out;
  }, [arts.data]);
  if (act.loading) return <Loading />;
  if (!act.data) return <ErrorBox error={act.error} />;
  const a = act.data;
  return (
    <>
      <PageHeader eyebrow={a.kind_label} title={a.title}
        subtitle={[a.number ? `№ ${a.number}` : null, a.adopted_on ? `Қабул: ${fmtDate(a.adopted_on, lang)}` : null, a.effective_on ? `Эътибор: ${fmtDate(a.effective_on, lang)}` : null, a.issuing_body].filter(Boolean).join(" · ")}
        actions={<>
          <Badge tone={a.status === "repealed" ? "red" : "green"}>{a.status_label}</Badge>
          <OriginBadge origin={a.origin} url={a.source_url} source={a.source_title} />
          {a.has_pdf ? <a className="btn secondary sm" href={`${API_BASE}/api/v1/legislation/acts/${a.id}/pdf/`} target="_blank" rel="noopener noreferrer"><Icon name="file" size={14} /> PDF</a> : null}
          {a.source_url ? <a className="btn secondary sm" href={a.source_url} target="_blank" rel="noopener noreferrer"><Icon name="link" size={14} /> Манбаи расмӣ</a> : null}
        </>} />
      <div className="grid side-grid">
        <div>
          {!a.is_text_loaded ? (
            <div className="alert info mb">Матни расмии ин санад ҳанӯз бор карда нашудааст. Матн танҳо аз сарчашмаи расмӣ ворид карда мешавад — маводи тахминӣ нишон дода намешавад.</div>
          ) : (
            <>
              <div className="row mb">
                <input className="input" style={{ width: 130 }} placeholder="Моддаи №" value={num} onChange={(e) => setNum(e.target.value.trim())} aria-label="Рақами модда" />
                <SearchInput value={q} onChange={(v) => { setQ(v); setNum(""); }} placeholder="Калима дар матни санад…" />
              </div>
              <div className="small muted mb">Таҳрири матн: {fmtDate(a.text_revision_date, lang)} · ёфт шуд: {arts.data?.count ?? 0}</div>
              {arts.loading ? <Loading /> : !arts.data?.results.length ? <Empty icon="search">Модда ёфт нашуд.</Empty> : chapters.map((c, ci) => (
                <div key={ci}>
                  {c.chapter ? <h3 style={{ marginTop: 18, color: "var(--burgundy)" }}>{c.chapter}</h3> : null}
                  {c.items.map((art) => (
                    <article key={art.id} className="card mb" id={`m${art.number}`}>
                      <div className="row between">
                        <h3 style={{ margin: 0 }}>Моддаи {art.number}. {art.title}</h3>
                        <div className="row">
                          {art.is_repealed ? <Badge tone="red">хориҷ шудааст</Badge> : null}
                          {art.revision_count ? (
                            <button className="btn ghost sm" onClick={async () => {
                              if (openRev === art.id) return setOpenRev(null);
                              setRevs(await api<Revision[]>(`/api/v1/legislation/articles/${art.id}/revisions/`));
                              setOpenRev(art.id);
                            }}><Icon name="clock" size={14} /> Таҳрирҳо ({art.revision_count})</button>
                          ) : null}
                        </div>
                      </div>
                      <div className="legal-text mt">{highlight(art.text, q)}</div>
                      <div className="tiny muted mt">Таҳрир: {fmtDate(art.revision_date || a.text_revision_date, lang)}</div>
                      {openRev === art.id ? (
                        <div className="stack mt">{revs.map((r) => (
                          <div key={r.id} className="alert small"><strong>То {fmtDate(r.valid_to, lang)}:</strong><div className="legal-text">{r.text}</div></div>
                        ))}</div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ))}
              {arts.data && arts.data.count > 30 ? (
                <div className="row" style={{ justifyContent: "center" }}>
                  <button className="btn sm secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button>
                  <span className="small">{page} / {Math.ceil(arts.data.count / 30)}</span>
                  <button className="btn sm secondary" disabled={!arts.data.next} onClick={() => setPage(page + 1)}>→</button>
                </div>
              ) : null}
            </>
          )}
        </div>
        <div className="stack">
          <Card title="Тағйироту иловаҳо" icon="layers">
            {(amend.data || []).length ? (amend.data || []).map((m) => (
              <div key={m.id} className="small" style={{ padding: "4px 0" }}>{m.amending_act}{m.affected_articles ? ` — ${m.affected_articles}` : ""}</div>
            )) : <p className="small muted">Маълумот дар бораи тағйирот ворид нашудааст.</p>}
          </Card>
          <Card title="Нашри расмӣ" icon="info"><p className="small">{a.official_publication || "—"}</p></Card>
          {hasRole(...MANAGEMENT, "librarian") ? <LoadText id={a.id} onDone={() => { act.reload(); arts.reload(); amend.reload(); }} /> : null}
        </div>
      </div>
    </>
  );
}

export default function ActPage() {
  return <Suspense><ActInner /></Suspense>;
}
