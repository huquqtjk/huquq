"use client";
import Link from "next/link";

import Icon, { type IconName } from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Empty, Loading, PageHeader } from "@/components/ui";
import { listOf, type Paginated } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const DIFF: Record<string, string> = { easy: "осон", medium: "миёна", hard: "мураккаб", professional: "касбӣ" };
type Scenario = { id: number; body: string; body_label: string; module: string; title: string; description: string; difficulty: string };
const BODIES: { key: string; title: string; icon: IconName; text: string }[] = [
  { key: "prosecution", title: "Прокуратура", icon: "shield", text: "Сохтори прокуратура, санадҳои прокурорӣ, назорати риояи қонун, таҳлили парвандаҳои шартӣ." },
  { key: "court", title: "Суд", icon: "scale", text: "Мурофиаи судӣ, нақши судя, баррасии далелҳо ва таҳияи ҳалномаи шартӣ." },
  { key: "advocacy", title: "Адвокатура", icon: "briefcase", text: "Машқи ҳимоя, ҳуқуқҳои гумонбаршуда, дархост ва шикоят, мавқеи ҳимоя." },
  { key: "investigation", title: "Тафтишот", icon: "search", text: "Марҳилаҳои тафтишоти пешакӣ, далелҳои шайъӣ, нақшаи тафтиш ва санадҳои мурофиавӣ." },
];

function Inner() {
  const { data, loading } = useApi<Paginated<Scenario>>("/api/v1/practice/simulator/?page_size=100");
  const all = listOf(data);
  return (
    <>
      <PageHeader eyebrow="Симулятори таълимӣ" title="Симулятори мақомоти ҳуқуқӣ"
        subtitle="Ҳамаи парвандаҳо таълимӣ ва шартӣ мебошанд — на ҳуҷҷатҳои воқеӣ ё махфии мақомоти давлатӣ." />
      {loading ? <Loading /> : (
        <div className="grid grid-2">
          {BODIES.map((b) => {
            const items = all.filter((s) => s.body === b.key);
            return (
              <Card key={b.key} title={b.title} icon={b.icon}>
                <p className="small muted">{b.text}</p>
                {items.length ? items.map((s) => (
                  <Link key={s.id} href={`/simulator/${s.id}`} className="row between" style={{ padding: "8px 0", borderTop: "1px dashed var(--border)" }}>
                    <span><strong>{s.title}</strong><div className="tiny muted">{s.module}</div></span>
                    <span className="row"><Badge>{DIFF[s.difficulty] || s.difficulty}</Badge><Icon name="chevronRight" size={16} /></span>
                  </Link>
                )) : <Empty>Сенария ҳанӯз нест.</Empty>}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function SimulatorPage() {
  return <Protected><Inner /></Protected>;
}
