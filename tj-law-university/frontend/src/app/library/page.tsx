"use client";
import Link from "next/link";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Chips, Empty, Loading, OriginBadge, PageHeader, Pager, SearchInput } from "@/components/ui";
import { type Paginated } from "@/lib/api";
import type { Book } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

const CATEGORIES = [
  { key: "", label: "Ҳама" }, { key: "textbook", label: "Китобҳои дарсӣ" }, { key: "manual", label: "Дастурҳои таълимӣ" },
  { key: "monograph", label: "Монографияҳо" }, { key: "article", label: "Мақолаҳои илмӣ" }, { key: "dissertation", label: "Диссертатсияҳо" },
  { key: "abstract", label: "Авторефератҳо" }, { key: "problems", label: "Маҷмӯаи масъалаҳо" }, { key: "dictionary", label: "Луғатҳои ҳуқуқӣ" },
  { key: "code", label: "Кодексҳо" }, { key: "law", label: "Қонунҳо" }, { key: "international", label: "Санадҳои байналмилалӣ" },
  { key: "historical", label: "Маводи таърихӣ" },
];
const LANGS: Record<string, string> = { tg: "тоҷикӣ", ru: "русӣ", en: "англисӣ", de: "олмонӣ", ar: "арабӣ", fa: "форсӣ" };

function Inner() {
  const [q, setQ] = useState("");
  const [inside, setInside] = useState(false);
  const [cat, setCat] = useState("");
  const [lang, setLang] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error } = useApi<Paginated<Book>>(
    `/api/v1/library/books/${qs({ [inside ? "q" : "search"]: q, category: cat, language: lang, page })}`);
  return (
    <>
      <PageHeader eyebrow="Захираҳо" title="Китобхонаи электронии ҳуқуқшиносӣ"
        subtitle="Файлҳоро маъмур ва китобдор бор мекунанд. Китобҳои ҳифзшуда бе иҷозати соҳиби ҳуқуқ паҳн карда намешаванд — барои онҳо танҳо маълумоти библиографӣ нишон дода мешавад." />
      <div className="row mb">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Ном, муаллиф, нашриёт…" />
        <label className="row small"><input type="checkbox" checked={inside} onChange={(e) => setInside(e.target.checked)} /> ҷустуҷӯ дар матни китобҳо</label>
        <select className="select" style={{ width: 150 }} value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Забон">
          <option value="">Ҳамаи забонҳо</option>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Chips items={CATEGORIES} value={cat} onChange={(c) => { setCat(c); setPage(1); }} />
      <div className="mt">
        {loading ? <Loading /> : error ? <div className="alert error">{error}</div> : !data?.results.length ? (
          <Empty icon="bookOpen">Китоб ёфт нашуд. Китобҳоро китобдор аз панели идоракунӣ бор мекунад.</Empty>
        ) : (
          <div className="grid grid-auto">
            {data.results.map((b) => (
              <Link key={b.id} href={`/library/${b.id}`} className="card module-card">
                <div className="row between"><Badge tone="burgundy">{b.category_label}</Badge>{b.has_file ? <Badge tone="green">PDF</Badge> : <Badge>библиография</Badge>}</div>
                <strong style={{ fontFamily: "var(--font-serif)" }}>{b.title}</strong>
                <span className="small muted">{b.authors}{b.year ? `, ${b.year}` : ""}{b.publisher ? ` · ${b.publisher}` : ""}</span>
                <div className="row small muted">
                  <Icon name="globe" size={14} /> {LANGS[b.language] || b.language}
                  {b.pages ? <><Icon name="file" size={14} /> {b.pages} саҳ.</> : null}
                  {b.my_progress ? <Badge tone="gold">саҳ. {b.my_progress.last_page}</Badge> : null}
                  <OriginBadge origin={b.origin} />
                </div>
              </Link>
            ))}
          </div>
        )}
        {data ? <Pager page={page} count={data.count} onChange={setPage} /> : null}
      </div>
    </>
  );
}

export default function LibraryPage() {
  return <Protected><Inner /></Protected>;
}
