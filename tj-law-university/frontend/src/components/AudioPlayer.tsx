"use client";
import { useCallback, useEffect, useRef, useState } from "react";

import { api, download } from "@/lib/api";
import { fmtDuration } from "@/lib/format";
import type { Audio } from "@/lib/types";

import Icon from "./Icon";
import { Badge, Card } from "./ui";

type Marker = { id: number; position_seconds: number; label: string };
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

/** Плеери аудио: суръат 0.5x–2x, идома аз ҷои охирин, дӯстдоштаҳо, нишонаҳо ва матни ҳамзамон. */
export default function AudioPlayer({ audio, onFavorite }: { audio: Audio; onFavorite?: (v: boolean) => void }) {
  const el = useRef<HTMLAudioElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(audio.duration_seconds || 0);
  const [rate, setRate] = useState(audio.my_progress?.playback_rate || 1);
  const [fav, setFav] = useState(!!audio.my_progress?.is_favorite);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [label, setLabel] = useState("");
  const listened = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    setSrc(null);
    api<{ stream: string }>(`/api/v1/library/audio/${audio.id}/media-url/`).then((u) => setSrc(u.stream)).catch(() => {});
    api<Marker[]>(`/api/v1/library/audio-markers/?audio=${audio.id}`).then(setMarkers).catch(() => {});
  }, [audio.id]);

  const save = useCallback(async (extra: Record<string, unknown> = {}) => {
    const delta = Math.round(listened.current);
    listened.current = 0;
    try {
      await api("/api/v1/library/audio-progress/track/", { body: {
        audio: audio.id, position_seconds: el.current?.currentTime || 0, playback_rate: rate, listened_delta: delta, ...extra } });
    } catch { /* офлайн */ }
  }, [audio.id, rate]);

  useEffect(() => {
    const id = setInterval(() => { if (playing) save(); }, 15000);
    return () => clearInterval(id);
  }, [playing, save]);

  useEffect(() => { if (el.current) el.current.playbackRate = rate; }, [rate, src]);

  const onLoaded = () => {
    const a = el.current!;
    setDur(a.duration || dur);
    const start = audio.my_progress?.position_seconds || 0;
    if (start > 0 && start < (a.duration || Infinity) - 3) a.currentTime = start;
    a.playbackRate = rate;
  };
  const toggle = () => {
    const a = el.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };
  const seek = (s: number) => { if (el.current) el.current.currentTime = Math.max(0, Math.min(s, dur || s)); };
  const current = audio.transcript.findIndex((seg) => time >= seg.start && time < seg.end);

  return (
    <div className="stack">
      <div className="player">
        <div className="row between">
          <div>
            <div className="tiny" style={{ color: "var(--gold-2)", letterSpacing: 1 }}>{audio.kind_label.toUpperCase()}</div>
            <div style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", fontWeight: 700 }}>{audio.title}</div>
            <div className="small" style={{ color: "#c8d1e0" }}>{audio.speaker}{audio.subject_name ? ` · ${audio.subject_name}` : ""}</div>
          </div>
          <button className="icon-btn" style={{ background: "transparent", color: fav ? "var(--gold)" : "#fff", borderColor: "rgba(255,255,255,.2)" }}
            aria-label="Ба дӯстдоштаҳо" onClick={async () => { const v = !fav; setFav(v); await save({ is_favorite: v }); onFavorite?.(v); }}>
            <Icon name="heart" size={18} />
          </button>
        </div>
        {src ? (
          <audio ref={el} src={src} preload="metadata" onLoadedMetadata={onLoaded}
            onPlay={() => { setPlaying(true); last.current = el.current!.currentTime; }}
            onPause={() => { setPlaying(false); save(); }}
            onTimeUpdate={() => {
              const t = el.current!.currentTime;
              const d = t - last.current;
              if (d > 0 && d < 2) listened.current += d;
              last.current = t;
              setTime(t);
            }} />
        ) : null}
        <input type="range" min={0} max={dur || 0} step={1} value={time} onChange={(e) => seek(Number(e.target.value))} aria-label="Мавқеъ" style={{ marginTop: 14 }} />
        <div className="row between tiny" style={{ color: "#c8d1e0" }}><span>{fmtDuration(time)}</span><span>{fmtDuration(dur)}</span></div>
        <div className="row" style={{ justifyContent: "center", gap: 14, marginTop: 6 }}>
          <button className="icon-btn" onClick={() => seek(time - 15)} aria-label="15 сония ақиб"><Icon name="rewind" size={18} /></button>
          <button className="btn gold" style={{ width: 56, height: 56, borderRadius: 28 }} onClick={toggle} disabled={!src} aria-label={playing ? "Қатъ" : "Пахш"}>
            <Icon name={playing ? "pause" : "play"} size={22} />
          </button>
          <button className="icon-btn" onClick={() => seek(time + 15)} aria-label="15 сония пеш"><Icon name="forward" size={18} /></button>
        </div>
        <div className="row" style={{ justifyContent: "center", marginTop: 10 }}>
          {RATES.map((r) => (
            <button key={r} className={`chip ${rate === r ? "active" : ""}`} style={{ padding: "3px 9px", fontSize: ".75rem" }} onClick={() => setRate(r)}>{r}x</button>
          ))}
        </div>
      </div>

      <div className="grid grid-2">
        <Card title="Нишонагузории қисмҳои муҳим" icon="bookmark">
          <div className="row">
            <input className="input" style={{ flex: 1 }} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`Нишона дар ${fmtDuration(time)}`} />
            <button className="btn sm" onClick={async () => {
              const m = await api<Marker>("/api/v1/library/audio-markers/", { body: { audio: audio.id, position_seconds: time, label: label || fmtDuration(time) } });
              setMarkers([...markers, m].sort((a, b) => a.position_seconds - b.position_seconds));
              setLabel("");
            }}><Icon name="plus" size={14} /></button>
          </div>
          <div className="stack mt" style={{ gap: 4 }}>
            {markers.map((m) => (
              <button key={m.id} className="btn ghost sm" style={{ justifyContent: "flex-start" }} onClick={() => seek(m.position_seconds)}>
                <Badge tone="gold">{fmtDuration(m.position_seconds)}</Badge> {m.label}
              </button>
            ))}
          </div>
          {audio.allow_download ? (
            <button className="btn secondary sm mt" onClick={() => download(`/api/v1/library/audio/${audio.id}/download/`, `${audio.title}.mp3`)}>
              <Icon name="download" size={14} /> Зеркашӣ (бо иҷозат)
            </button>
          ) : null}
        </Card>
        <Card title="Матни ҳамзамони аудио" icon="file">
          {audio.transcript.length ? (
            <div className="transcript">
              {audio.transcript.map((seg, i) => (
                <p key={i} className={i === current ? "current" : ""} onClick={() => seek(seg.start)}>
                  <span className="tiny muted">{fmtDuration(seg.start)}</span> {seg.text}
                </p>
              ))}
            </div>
          ) : <p className="small muted">Матни ҳамзамон барои ин сабт ҳанӯз ворид нашудааст.</p>}
        </Card>
      </div>
    </div>
  );
}
