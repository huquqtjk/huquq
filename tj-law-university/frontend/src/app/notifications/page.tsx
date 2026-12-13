"use client";
import Link from "next/link";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Empty, Loading, PageHeader } from "@/components/ui";
import { api, listOf, type Paginated } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Notification } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const KIND: Record<string, string> = { lesson: "Дарс", exam: "Имтиҳон", assignment: "Супориш", schedule: "Ҷадвал", news: "Ахбор", system: "Система" };

function Inner() {
  const { lang } = useI18n();
  const { data, loading, reload } = useApi<Paginated<Notification>>("/api/v1/core/notifications/?page_size=100");
  return (
    <>
      <PageHeader eyebrow="Системаи огоҳкунӣ" title="Огоҳиномаҳо" subtitle="Огоҳиҳо дар бораи дарс, имтиҳон, супоришҳо ва тағйири ҷадвал."
        actions={<button className="btn secondary sm" onClick={async () => { await api("/api/v1/core/notifications/mark_all_read/", { method: "POST" }); reload(); }}><Icon name="check" size={14} /> Ҳамаро хондашуда қайд кардан</button>} />
      {loading ? <Loading /> : listOf(data).length === 0 ? <Empty icon="bell">Огоҳинома нест.</Empty> : (
        <div className="stack" style={{ gap: 8 }}>
          {listOf(data).map((n) => (
            <div key={n.id} className="card" style={{ padding: 14, opacity: n.is_read ? 0.75 : 1 }}>
              <div className="row between">
                <div className="row"><Badge tone={n.is_read ? undefined : "burgundy"}>{KIND[n.kind] || n.kind}</Badge><strong>{n.title}</strong></div>
                <span className="tiny muted">{fmtDateTime(n.created_at, lang)}</span>
              </div>
              {n.body ? <div className="small mt" style={{ marginTop: 6 }}>{n.body}</div> : null}
              <div className="row mt" style={{ marginTop: 6 }}>
                {n.link ? <Link className="small" href={n.link} onClick={() => api(`/api/v1/core/notifications/${n.id}/`, { method: "PATCH", body: { is_read: true } })}>Кушодан →</Link> : null}
                {!n.is_read ? <button className="btn ghost sm" onClick={async () => { await api(`/api/v1/core/notifications/${n.id}/`, { method: "PATCH", body: { is_read: true } }); reload(); }}>хондам</button> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function NotificationsPage() {
  return <Protected><Inner /></Protected>;
}
