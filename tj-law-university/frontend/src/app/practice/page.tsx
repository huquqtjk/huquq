"use client";
import Link from "next/link";
import { useState } from "react";

import Protected from "@/components/Protected";
import { Badge, Chips, Empty, Loading, OriginBadge, PageHeader } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import type { Origin } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

type Case = { id: number; title: string; branch_label: string; difficulty: string; difficulty_label: string; facts: string; origin: Origin; my_solution: { submitted: boolean } | null };
const DIFF = [{ key: "", label: "Ҳама" }, { key: "easy", label: "Осон" }, { key: "medium", label: "Миёна" }, { key: "hard", label: "Мураккаб" }, { key: "professional", label: "Касбӣ" }];
const BRANCH = [{ key: "", label: "Ҳама соҳаҳо" }, { key: "criminal", label: "Ҷиноятӣ" }, { key: "criminal_procedure", label: "Мурофиаи ҷиноятӣ" }, { key: "civil", label: "Гражданӣ" }, { key: "constitutional", label: "Конститутсионӣ" }, { key: "family", label: "Оилавӣ" }, { key: "labor", label: "Меҳнатӣ" }];
const TONE: Record<string, "green" | "gold" | "amber" | "red"> = { easy: "green", medium: "gold", hard: "amber", professional: "red" };

function Inner() {
  const [diff, setDiff] = useState("");
  const [branch, setBranch] = useState("");
  const { data, loading } = useApi<Paginated<Case>>(`/api/v1/practice/cases/${qs({ difficulty: diff, branch, page_size: 50 })}`);
  return (
    <>
      <PageHeader eyebrow="TJ LEGAL PRACTICE" title="Лабораторияи ҳуқуқӣ"
        subtitle="Ҳолатҳои шартиро таҳлил кунед: таркиби ҷиноят, объект ва субъект, тарафи объективӣ ва субъективӣ, тасниф ва моддаи дахлдор. Пас аз супоридан ҷавоби намунавӣ ва шарҳи ҳуқуқӣ кушода мешавад." />
      <div className="stack mb"><Chips items={DIFF} value={diff} onChange={setDiff} /><Chips items={BRANCH} value={branch} onChange={setBranch} /></div>
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty icon="gavel" /> : (
        <div className="grid grid-auto">
          {listOf(data).map((c) => (
            <Link key={c.id} href={`/practice/${c.id}`} className="card module-card">
              <div className="row between"><Badge tone={TONE[c.difficulty]}>{c.difficulty_label}</Badge><span className="tiny muted">{c.branch_label}</span></div>
              <strong style={{ fontFamily: "var(--font-serif)" }}>{c.title}</strong>
              <span className="small muted">{c.facts.slice(0, 140)}…</span>
              <div className="row">{c.my_solution?.submitted ? <Badge tone="green">ҳал шуд</Badge> : c.my_solution ? <Badge>сиёҳнавис</Badge> : null}<OriginBadge origin={c.origin} /></div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function PracticePage() {
  return <Protected><Inner /></Protected>;
}
