"use client";
import Link from "next/link";
import { useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Empty, Loading, OriginBadge, PageHeader, Prose, Tabs } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Origin } from "@/lib/types";
import { useApi } from "@/lib/useApi";

type Track = { id: number; profession: string; title: string; overview: string; duties: string; skills: string; path: string; legal_basis_note: string; origin: Origin };
type Guide = { id: number; topic: string; title: string; body: string };
type Opp = { id: number; kind: string; kind_label: string; title: string; organization: string; location: string; description: string; requirements: string; deadline: string | null; contact: string; url: string };
type TabKey = "tracks" | "guides" | "opportunities";

export default function CareerPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [tab, setTab] = useState<TabKey>("tracks");
  const [open, setOpen] = useState<string | null>(null);
  const tracks = useApi<Paginated<Track>>("/api/v1/research-career/career-tracks/");
  const guides = useApi<Paginated<Guide>>(tab === "guides" ? "/api/v1/research-career/career-guides/" : null);
  const opps = useApi<Paginated<Opp>>(tab === "opportunities" && user ? "/api/v1/research-career/opportunities/" : null);
  return (
    <>
      <PageHeader eyebrow="TJ LAW CAREER" title="Маркази касбомӯзӣ ва кор"
        subtitle="Омӯзиши касбҳои судя, прокурор, адвокат, нотариус, муфаттиш, ҳуқуқшиноси ташкилот ва ҳуқуқшиноси байналмилалӣ; роҳнамоҳо ва эълонҳои таҷрибаомӯзӣ." />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[{ key: "tracks", label: "Касбҳо" }, { key: "guides", label: "Роҳнамоҳо" }, { key: "opportunities", label: "Таҷрибаомӯзӣ ва кор" }]} />
      {tab === "tracks" ? (tracks.loading ? <Loading /> : (
        <div className="grid grid-2">{listOf(tracks.data).map((t) => (
          <Card key={t.id} title={t.title} icon="briefcase" actions={<OriginBadge origin={t.origin} />}>
            <Prose text={t.overview} />
            {open === t.profession ? (
              <div className="stack">
                <div><h4>Вазифаҳои асосӣ</h4><Prose text={t.duties} /></div>
                <div><h4>Малакаҳои зарурӣ</h4><Prose text={t.skills} /></div>
                <div><h4>Роҳи касбӣ</h4><Prose text={t.path} /></div>
                <div className="alert info small"><Icon name="scale" size={14} /> Асоси ҳуқуқӣ: {t.legal_basis_note} — <Link href="/legislation">дар TJ LEGAL DATABASE санҷед</Link>.</div>
              </div>
            ) : null}
            <button className="btn ghost sm" onClick={() => setOpen(open === t.profession ? null : t.profession)}>{open === t.profession ? "Пӯшидан" : "Муфассал"}</button>
          </Card>
        ))}</div>
      )) : null}
      {tab === "guides" ? (
        <div className="grid grid-2">{listOf(guides.data).map((g) => <Card key={g.id} title={g.title} icon="info"><Prose text={g.body} /></Card>)}
          <Card title="Резюме ва ҳуҷҷатҳо" icon="file"><p className="small">Шаблони «Резюмеи ҳуқуқшинос» ва дигар ҳуҷҷатҳои касбӣ дар <Link href="/documents">Маркази таҳияи ҳуҷҷатҳо</Link>.</p></Card>
        </div>
      ) : null}
      {tab === "opportunities" ? (!user ? <Empty>Барои дидани эълонҳо <Link href="/login">ворид шавед</Link>.</Empty> : listOf(opps.data).length === 0 ? <Empty icon="briefcase">Эълони фаъол нест.</Empty> : (
        <div className="stack">{listOf(opps.data).map((o) => (
          <Card key={o.id} title={o.title} actions={<Badge tone="gold">{o.kind_label}</Badge>}>
            <div className="small"><strong>{o.organization}</strong>{o.location ? ` · ${o.location}` : ""} · мӯҳлат: {fmtDate(o.deadline, lang)}</div>
            <Prose text={o.description} /><Prose text={o.requirements} />
            <div className="small">{o.contact} {o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer">Истинод</a> : null}</div>
          </Card>
        ))}</div>
      )) : null}
    </>
  );
}
