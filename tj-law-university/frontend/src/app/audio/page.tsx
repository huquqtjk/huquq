"use client";
import { useRef, useState } from "react";

import AudioPlayer from "@/components/AudioPlayer";
import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Chips, Empty, Loading, PageHeader, SearchInput, Tabs } from "@/components/ui";
import { api, listOf, type Paginated } from "@/lib/api";
import { STAFF, useAuth } from "@/lib/auth";
import { fmtDuration } from "@/lib/format";
import type { Audio } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

const KINDS = [
  { key: "", label: "Ҳама" }, { key: "lecture", label: "Аудиолексияҳо" }, { key: "audiobook", label: "Аудиокитобҳо" },
  { key: "code_commentary", label: "Шарҳи кодексҳо" }, { key: "article_commentary", label: "Шарҳи моддаҳо" },
  { key: "language", label: "Дарсҳои забон" }, { key: "interview", label: "Мусоҳибаҳо" }, { key: "speech", label: "Суханрониҳо" },
  { key: "conference", label: "Конференсияҳо" }, { key: "podcast", label: "Подкастҳо" }, { key: "history", label: "Таърихи факултет" },
];
type TabKey = "all" | "favorites" | "planned";

function Recorder({ audio, onDone }: { audio: Audio; onDone: () => void }) {
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [state, setState] = useState<"idle" | "rec" | "upload" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/mp4";
      const r = new MediaRecorder(stream, { mimeType: type });
      chunks.current = [];
      r.ondataavailable = (e) => chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setState("upload");
        // Chrome/Firefox — WebM/Opus, Safari — MP4/AAC; сервер имзои ҳарду форматро месанҷад.
        const ext = type.includes("webm") ? "webm" : "m4a";
        const form = new FormData();
        form.append("file", new File(chunks.current, `${audio.id}.${ext}`, { type }));
        try {
          await api(`/api/v1/library/audio/${audio.id}/record/`, { form });
          setState("done");
          onDone();
        } catch (e) { setState("error"); setMsg((e as Error).message); }
      };
      r.start();
      rec.current = r;
      setState("rec");
    } catch (e) { setState("error"); setMsg((e as Error).message); }
  }
  return (
    <div className="row">
      {state === "rec" ? <button className="btn danger sm" onClick={() => rec.current?.stop()}><Icon name="pause" size={14} /> Анҷом</button>
        : <button className="btn sm" onClick={start} disabled={state === "upload"}><Icon name="mic" size={14} /> Сабт кардан</button>}
      <label className="btn secondary sm" style={{ cursor: "pointer" }}>
        <Icon name="upload" size={14} /> Файл
        <input type="file" accept="audio/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const form = new FormData();
          form.append("file", f);
          setState("upload");
          try { await api(`/api/v1/library/audio/${audio.id}/record/`, { form }); setState("done"); onDone(); }
          catch (err) { setState("error"); setMsg((err as Error).message); }
        }} />
      </label>
      {state === "upload" ? <span className="small muted">Бор шуда истодааст…</span> : null}
      {state === "done" ? <Badge tone="green">Сабт шуд — интизори санҷиш</Badge> : null}
      {state === "error" ? <span className="small" style={{ color: "var(--danger)" }}>{msg}</span> : null}
    </div>
  );
}

function Inner() {
  const { hasRole } = useAuth();
  const [tab, setTab] = useState<TabKey>("all");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [current, setCurrent] = useState<Audio | null>(null);
  const params = { kind, search: q, favorites: tab === "favorites" ? 1 : "", planned: tab === "planned" ? 1 : "",
    status: tab === "planned" && hasRole(...STAFF) ? "planned" : "" };
  const { data, loading, reload } = useApi<Paginated<Audio>>(`/api/v1/library/audio/${qs(params)}`);
  const items = listOf(data);
  return (
    <>
      <PageHeader eyebrow="Захираҳо" title="TJ LAW AUDIO LIBRARY"
        subtitle="Танҳо сабтҳои воқеӣ ва нашршуда ҳамчун мавод нишон дода мешаванд. Маводи «дар нақшаи сабт» алоҳида аст ва омӯзгорон онро бевосита аз браузер сабт карда метавонанд." />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[{ key: "all", label: "Аудио" }, { key: "favorites", label: "Дӯстдоштаҳо" }, { key: "planned", label: "Дар нақшаи сабт" }]} />
      <div className="row mb"><SearchInput value={q} onChange={setQ} /></div>
      <Chips items={KINDS} value={kind} onChange={setKind} />
      <div className="grid side-grid mt">
        <div>
          {current && tab !== "planned" ? <AudioPlayer key={current.id} audio={current} onFavorite={() => reload()} /> : (
            <Empty icon="headphones">{tab === "planned" ? "Маводе, ки ҳанӯз сабт нашудааст, ҳамчун аудиои воқеӣ нишон дода намешавад." : "Аудиоро аз рӯйхат интихоб кунед."}</Empty>
          )}
        </div>
        <Card title={`Рӯйхат (${data?.count ?? 0})`} icon="headphones">
          {loading ? <Loading /> : items.length === 0 ? <Empty>Ҳоло сабт нест.</Empty> : items.map((a) => (
            <div key={a.id} style={{ padding: "8px 0", borderBottom: "1px dashed var(--border)" }}>
              {tab === "planned" ? (
                <>
                  <strong className="small">{a.title}</strong> <Badge tone="amber">{a.status === "draft" ? "интизори санҷиш" : "дар нақша"}</Badge>
                  <div className="tiny muted">{a.kind_label}{a.subject_name ? ` · ${a.subject_name}` : ""}</div>
                  {hasRole(...STAFF) && a.status === "planned" ? <div className="mt" style={{ marginTop: 6 }}><Recorder audio={a} onDone={reload} /></div> : null}
                </>
              ) : (
                <button className="btn ghost" style={{ width: "100%", justifyContent: "space-between", textAlign: "left", fontWeight: 400, padding: 4 }} onClick={() => setCurrent(a)}>
                  <span><Icon name={current?.id === a.id ? "pause" : "play"} size={14} /> {a.title}<div className="tiny muted">{a.kind_label} · {a.speaker}</div></span>
                  <span className="tiny muted">{fmtDuration(a.duration_seconds)}</span>
                </button>
              )}
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

export default function AudioPage() {
  return <Protected><Inner /></Protected>;
}
