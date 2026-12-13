"use client";
import Link from "next/link";
import { useState } from "react";

import Icon from "@/components/Icon";
import { Badge, Card, Chips, Empty, Loading, OriginBadge, PageHeader, SearchInput, Tabs } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { LegalArticle, Legislation } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

const KINDS = [
  { key: "", label: "Ҳама" }, { key: "constitution", label: "Конститутсия" }, { key: "code", label: "Кодексҳо" },
  { key: "constitutional_law", label: "Қонунҳои конститутсионӣ" }, { key: "law", label: "Қонунҳо" }, { key: "international", label: "Санадҳои байналмилалӣ" },
];
type TabKey = "active" | "repealed" | "search";

export default function LegislationPage() {
  const { lang } = useI18n();
  const [tab, setTab] = useState<TabKey>("active");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [aq, setAq] = useState("");
  const [submitted, setSubmitted] = useState("");
  const acts = useApi<Paginated<Legislation>>(tab !== "search" ? `/api/v1/legislation/acts/${qs({ kind, search: q, active: tab === "active" ? 1 : 0, page_size: 100 })}` : null);
  const hits = useApi<LegalArticle[]>(tab === "search" && submitted ? `/api/v1/legislation/articles/search/${qs({ q: submitted })}` : null);

  return (
    <>
      <PageHeader eyebrow="TJ LEGAL DATABASE" title="Маркази қонунгузории Тоҷикистон"
        subtitle="Матнҳо аз сарчашмаи расмӣ — Маркази миллии қонунгузории назди Президенти Ҷумҳурии Тоҷикистон (mmk.tj) — бор карда мешаванд. Барои ҳар санад рақам, сана, тағйирот ва таърихи таҳрирҳо нишон дода мешавад." />
      <Tabs<TabKey> value={tab} onChange={setTab} tabs={[{ key: "active", label: "Санадҳои амалкунанда" }, { key: "repealed", label: "Кӯҳна ва бекоршуда" }, { key: "search", label: "Ҷустуҷӯи модда ва калима" }]} />
      {tab === "search" ? (
        <>
          <form className="row mb" onSubmit={(e) => { e.preventDefault(); setSubmitted(aq); }}>
            <SearchInput value={aq} onChange={setAq} placeholder="Масалан: ҳимоятгар аз лаҳзаи боздошт" />
            <button className="btn">Ҷустуҷӯ</button>
          </form>
          <p className="small muted">Ҷустуҷӯ ба фарқи ҳ/х, қ/к, ӣ/и, ӯ/у, ҷ/ч ва ғ/г ҳассос нест.</p>
          {hits.loading ? <Loading /> : submitted && !hits.data?.length ? <Empty icon="search">Дар матнҳои боршуда ёфт нашуд. Матни баъзе санадҳо ҳанӯз бор нашудааст.</Empty> : null}
          <div className="stack">
            {(hits.data || []).map((a) => (
              <Card key={a.id} title={<Link href={`/legislation/${a.legislation}?article=${encodeURIComponent(a.number)}`}>{a.legislation_short || a.legislation_title}, моддаи {a.number}. {a.title}</Link>}>
                <div className="legal-text small">{a.text.length > 600 ? a.text.slice(0, 600) + "…" : a.text}</div>
                <div className="tiny muted mt">Таҳрир: {fmtDate(a.revision_date, lang)}</div>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="row mb"><SearchInput value={q} onChange={setQ} placeholder="Номи санад…" /></div>
          <Chips items={KINDS} value={kind} onChange={setKind} />
          <div className="mt">
            {acts.loading ? <Loading /> : listOf(acts.data).length === 0 ? <Empty icon="scale">{tab === "repealed" ? "Санади бекоршуда ҳанӯз ворид нашудааст." : "Санад ёфт нашуд."}</Empty> : (
              <div className="grid grid-auto">
                {listOf(acts.data).map((a) => (
                  <Link key={a.id} href={`/legislation/${a.id}`} className="card module-card">
                    <div className="row between"><Badge tone="burgundy">{a.kind_label}</Badge><Badge tone={a.status === "repealed" ? "red" : "green"}>{a.status_label}</Badge></div>
                    <strong style={{ fontFamily: "var(--font-serif)" }}>{a.title}</strong>
                    <span className="small muted">
                      {a.number ? `№ ${a.number} · ` : ""}{a.adopted_on ? `қабул: ${fmtDate(a.adopted_on, lang)}` : "санаи қабул ворид нашудааст"}
                    </span>
                    <div className="row small">
                      {a.is_text_loaded ? <Badge tone="green"><Icon name="check" size={12} /> {a.article_count} модда</Badge> : <Badge tone="amber">матн ҳанӯз бор нашудааст</Badge>}
                      <OriginBadge origin={a.origin} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
