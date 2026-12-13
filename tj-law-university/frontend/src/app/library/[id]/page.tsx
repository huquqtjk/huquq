"use client";
import { useParams } from "next/navigation";

import Icon from "@/components/Icon";
import PdfReader from "@/components/PdfReader";
import Protected from "@/components/Protected";
import { Badge, Card, ErrorBox, Loading, OriginBadge, PageHeader, Prose } from "@/components/ui";
import { download } from "@/lib/api";
import type { Book } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const LICENSE: Record<string, string> = {
  public_domain: "Мулки умум / санади расмӣ", faculty: "Нашри факултет (бо иҷозати муаллиф)",
  permission: "Бо иҷозатномаи хаттии соҳиби ҳуқуқ", open: "Иҷозатномаи кушод", restricted: "Танҳо хондан дар платформа",
  metadata_only: "Танҳо маълумоти библиографӣ",
};

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { data: b, loading, error } = useApi<Book>(`/api/v1/library/books/${id}/`);
  if (loading) return <Loading />;
  if (!b) return <ErrorBox error={error} />;
  return (
    <>
      <PageHeader eyebrow={b.category_label} title={b.title} subtitle={[b.authors, b.publisher, b.city, b.year].filter(Boolean).join(" · ")}
        actions={<>
          <OriginBadge origin={b.origin} source={b.source_title} url={b.source_url} />
          {b.can_download ? <button className="btn secondary sm" onClick={() => download(`/api/v1/library/books/${b.id}/download/`, `${b.title}.pdf`)}><Icon name="download" size={14} /> Зеркашӣ</button> : null}
        </>} />
      <div className="grid grid-4 mb">
        <Card title="Забон">{b.language}</Card>
        <Card title="Саҳифаҳо">{b.pages || "—"}</Card>
        <Card title="Кафедра">{b.department_name || "—"}</Card>
        <Card title="Иҷозат"><Badge tone={b.license === "metadata_only" ? "amber" : "green"}>{LICENSE[b.license]}</Badge></Card>
      </div>
      {b.description ? <Card title="Тавсифи китоб" className="mb"><Prose text={b.description} /></Card> : null}
      {b.has_file ? <PdfReader book={b} /> : (
        <div className="alert info">Файли электронии ин китоб дар платформа ҷойгир карда нашудааст (ҳифзи ҳуқуқи муаллиф ё ҳанӯз бор нашудааст). Нусхаи чопиро аз китобхонаи факултет гиред.</div>
      )}
    </>
  );
}

export default function BookPage() {
  return <Protected><Inner /></Protected>;
}
