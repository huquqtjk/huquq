"use client";
import { useCallback, useEffect, useRef, useState } from "react";

import { api } from "@/lib/api";
import type { Book } from "@/lib/types";

import Icon from "./Icon";
import { Badge, Card, Empty, Field, Spinner } from "./ui";

type Bookmark = { id: number; page: number; label: string };
type Note = { id: number; page: number; quote: string; note: string };
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage>; destroy: () => void };
type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void>; cancel: () => void };
};

/** PDF Reader: саҳифабандӣ, калонкунӣ, ҷустуҷӯ дар китоб, нишонагузорӣ, қайдҳо ва идома аз саҳифаи охирин. */
export default function PdfReader({ book }: { book: Book }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [page, setPage] = useState(book.my_progress?.last_page || 1);
  const [scale, setScale] = useState(1.3);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ page: number; snippet: string }[] | null>(null);
  const [marks, setMarks] = useState<Bookmark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteText, setNoteText] = useState("");
  const seconds = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let loaded: PdfDoc | null = null;
    (async () => {
      try {
        const urls = await api<{ read: string }>(`/api/v1/library/books/${book.id}/media-url/`);
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        loaded = (await pdfjs.getDocument({ url: urls.read }).promise) as PdfDoc;
        if (!cancelled) setDoc(loaded);
      } catch (e) {
        if (!cancelled) setError((e as Error).message || "PDF кушода нашуд");
      }
    })();
    api<Bookmark[]>(`/api/v1/library/bookmarks/?book=${book.id}`).then(setMarks).catch(() => {});
    api<Note[]>(`/api/v1/library/notes/?book=${book.id}`).then(setNotes).catch(() => {});
    return () => { cancelled = true; loaded?.destroy(); };
  }, [book.id]);

  useEffect(() => {
    if (!doc || !canvas.current) return;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const p = await doc.getPage(page);
      const ratio = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale: scale * ratio });
      const c = canvas.current!;
      c.width = vp.width;
      c.height = vp.height;
      c.style.width = `${vp.width / ratio}px`;
      const t = p.render({ canvasContext: c.getContext("2d")!, viewport: vp });
      task = t;
      await t.promise.catch(() => {});
    })();
    return () => task?.cancel();
  }, [doc, page, scale]);

  // Нигоҳ доштани саҳифаи охирин ва вақти хондан
  const track = useCallback(async (finished = false) => {
    const s = seconds.current;
    seconds.current = 0;
    try {
      await api("/api/v1/library/reading-progress/track/", { body: { book: book.id, page, seconds: s, ...(finished ? { finished: true } : {}) } });
    } catch { /* офлайн */ }
  }, [book.id, page]);
  useEffect(() => {
    const tick = setInterval(() => { if (document.visibilityState === "visible") seconds.current += 1; }, 1000);
    const save = setInterval(() => track(), 20000);
    return () => { clearInterval(tick); clearInterval(save); };
  }, [track]);
  useEffect(() => { const id = setTimeout(() => track(), 1500); return () => clearTimeout(id); }, [page, track]);

  const total = doc?.numPages || book.pages || 0;
  const go = (n: number) => setPage(Math.min(Math.max(1, n), total || 1));
  const isMarked = marks.some((m) => m.page === page);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    const r = await api<{ results: { page: number; snippet: string }[]; detail?: string }>(`/api/v1/library/books/${book.id}/search/?q=${encodeURIComponent(q)}`);
    setHits(r.results);
  }

  async function toggleMark() {
    if (isMarked) {
      const m = marks.find((x) => x.page === page)!;
      await api(`/api/v1/library/bookmarks/${m.id}/`, { method: "DELETE" });
      setMarks(marks.filter((x) => x.id !== m.id));
    } else {
      const m = await api<Bookmark>("/api/v1/library/bookmarks/", { body: { book: book.id, page, label: `Саҳифаи ${page}` } });
      setMarks([...marks.filter((x) => x.page !== page), m].sort((a, b) => a.page - b.page));
    }
  }

  async function addNote() {
    if (!noteText.trim()) return;
    const n = await api<Note>("/api/v1/library/notes/", { body: { book: book.id, page, note: noteText } });
    setNotes([...notes, n]);
    setNoteText("");
  }

  return (
    <div className="reader">
      <div>
        <div className="row between mb no-print">
          <div className="row">
            <button className="icon-btn" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Саҳифаи пеш"><Icon name="chevronLeft" /></button>
            <input className="input" style={{ width: 74, textAlign: "center" }} type="number" min={1} max={total || undefined} value={page}
              onChange={(e) => go(Number(e.target.value))} aria-label="Рақами саҳифа" />
            <span className="muted small">/ {total || "…"}</span>
            <button className="icon-btn" onClick={() => go(page + 1)} disabled={!!total && page >= total} aria-label="Саҳифаи баъд"><Icon name="chevronRight" /></button>
          </div>
          <div className="row">
            <button className="icon-btn" onClick={() => setScale((s) => Math.max(0.6, s - 0.2))} aria-label="Хурд кардан"><Icon name="zoomOut" /></button>
            <button className="icon-btn" onClick={() => setScale((s) => Math.min(3, s + 0.2))} aria-label="Калон кардан"><Icon name="zoomIn" /></button>
            <button className={`btn sm ${isMarked ? "gold" : "secondary"}`} onClick={toggleMark}><Icon name="bookmark" size={14} /> {isMarked ? "Нишона гузошта шуд" : "Нишона"}</button>
          </div>
        </div>
        <div className="reader-canvas">
          {error ? <div className="alert error">{error}</div> : !doc ? <div style={{ display: "grid", placeItems: "center", minHeight: 300 }}><Spinner /></div> : null}
          <canvas ref={canvas} aria-label={`Саҳифаи ${page}`} />
        </div>
        {total && page >= total ? <div className="row mt"><button className="btn sm" onClick={() => track(true)}><Icon name="check" size={14} /> Китобро хондам</button></div> : null}
      </div>
      <div className="stack">
        <Card title="Ҷустуҷӯ дар китоб" icon="search">
          <form onSubmit={search} className="row">
            <input className="input" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Калима ё ибора…" />
            <button className="btn sm">Ёфтан</button>
          </form>
          {!book.text_extracted ? <p className="tiny muted mt">Матни китоб ҳанӯз индекс нашудааст.</p> : null}
          {hits ? (hits.length ? (
            <div className="stack mt" style={{ gap: 6, maxHeight: 260, overflowY: "auto" }}>
              {hits.map((h, i) => (
                <button key={i} className="btn ghost sm" style={{ justifyContent: "flex-start", textAlign: "left", fontWeight: 400 }} onClick={() => go(h.page)}>
                  <Badge>саҳ. {h.page}</Badge> <span className="tiny">{h.snippet}</span>
                </button>
              ))}
            </div>
          ) : <p className="small muted mt">Ёфт нашуд.</p>) : null}
        </Card>
        <Card title="Нишонаҳо" icon="bookmark">
          {marks.length ? <div className="chips">{marks.map((m) => <button key={m.id} className={`chip ${m.page === page ? "active" : ""}`} onClick={() => go(m.page)}>саҳ. {m.page}</button>)}</div> : <Empty icon="bookmark">Нишона нест</Empty>}
        </Card>
        <Card title="Қайдҳои шахсӣ" icon="note">
          <Field label={`Қайд барои саҳифаи ${page}`}>
            <textarea className="textarea" style={{ minHeight: 70 }} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          </Field>
          <button className="btn sm mt" onClick={addNote}>Нигоҳ доштан</button>
          <div className="stack mt" style={{ gap: 6 }}>
            {notes.map((n) => (
              <div key={n.id} className="small" style={{ borderLeft: "3px solid var(--gold)", paddingLeft: 8 }}>
                <button className="btn ghost sm" style={{ padding: 0 }} onClick={() => go(n.page)}>саҳ. {n.page}</button> {n.note}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
