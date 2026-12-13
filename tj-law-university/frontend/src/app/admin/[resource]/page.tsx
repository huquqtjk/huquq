"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Empty, ErrorBox, Field, Loading, Modal, OriginBadge, PageHeader, Pager, SearchInput } from "@/components/ui";
import { api, listOf, type Paginated } from "@/lib/api";
import { type FieldDef, findResource, type Resource } from "@/lib/adminResources";
import { STAFF } from "@/lib/auth";
import type { Origin } from "@/lib/types";
import { qs, useApi } from "@/lib/useApi";

type Row = Record<string, unknown> & { id: number };

function useOptions(f: FieldDef) {
  const [opts, setOpts] = useState<{ id: number; label: string }[]>([]);
  useEffect(() => {
    if (!f.endpoint) return;
    const sep = f.endpoint.includes("?") ? "&" : "?";
    api<Paginated<Record<string, unknown>> | Record<string, unknown>[]>(`${f.endpoint}${sep}page_size=200`).then((d) => {
      const rows = Array.isArray(d) ? d : d.results;
      setOpts(rows.map((r) => ({ id: r.id as number, label: String(r[f.optionLabel || "name"] ?? r.title ?? r.code ?? r.display_name ?? r.id) })));
    }).catch(() => {});
  }, [f.endpoint, f.optionLabel]);
  return opts;
}

function Input({ f, value, onChange }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const opts = useOptions(f);
  switch (f.type) {
    case "textarea":
      return <textarea className="textarea" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "number":
      return <input className="input" type="number" value={(value as number | string) ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)} />;
    case "bool":
      return <label className="row"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> ҳа</label>;
    case "date":
      return <input className="input" type="date" value={((value as string) || "").slice(0, 10)} onChange={(e) => onChange(e.target.value || null)} />;
    case "time":
      return <input className="input" type="time" value={((value as string) || "").slice(0, 5)} onChange={(e) => onChange(e.target.value || null)} />;
    case "datetime":
      return <input className="input" type="datetime-local" value={((value as string) || "").slice(0, 16)} onChange={(e) => onChange(e.target.value || null)} />;
    case "select":
      return (
        <select className="select" value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>{(f.options || []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      );
    case "fk":
      return (
        <select className="select" value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
          <option value="">—</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      );
    case "m2m":
      return (
        <select className="select" multiple style={{ minHeight: 120 }} value={((value as number[]) || []).map(String)}
          onChange={(e) => onChange(Array.from((e.target as HTMLSelectElement).selectedOptions).map((o) => Number(o.value)))}>
          {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      );
    case "json":
      return <textarea className="textarea" style={{ fontFamily: "monospace", fontSize: ".8rem" }}
        value={typeof value === "string" ? value : JSON.stringify(value ?? (f.name === "answers" ? [] : []), null, 2)} onChange={(e) => onChange(e.target.value)} />;
    case "file":
      return <input className="input" type="file" accept={f.accept} onChange={(e) => onChange(e.target.files?.[0] || null)} />;
    default:
      return <input className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
}

function Cell({ v }: { v: unknown }) {
  if (typeof v === "boolean") return v ? <Badge tone="green">ҳа</Badge> : <Badge>не</Badge>;
  if (v === "official" || v === "verified" || v === "pending" || v === "demo") return <OriginBadge origin={v as Origin} />;
  if (v === null || v === undefined || v === "") return <span className="muted">—</span>;
  const s = String(v);
  return <>{s.length > 90 ? s.slice(0, 90) + "…" : s}</>;
}

function Editor({ res, row, onClose, onSaved }: { res: Resource; row: Row | null; onClose: () => void; onSaved: () => void }) {
  const [vals, setVals] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const init: Record<string, unknown> = {};
    res.fields.forEach((f) => {
      if (f.type === "file") return;
      if (row) init[f.name] = f.name === "password" ? "" : row[f.name];
      else if (f.type === "bool") init[f.name] = f.name === "is_active";
      else if (f.name === "origin") init[f.name] = "verified";
    });
    setVals(init);
  }, [res, row]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const hasFile = res.fields.some((f) => f.type === "file" && vals[f.name] instanceof File);
      const url = row ? `${res.endpoint}${row[res.lookup || "id"]}/` : res.endpoint;
      const method = row ? "PATCH" : "POST";
      const prepared: Record<string, unknown> = {};
      for (const f of res.fields) {
        let v = vals[f.name];
        if (f.type === "file") { if (v instanceof File) prepared[f.name] = v; continue; }
        if (v === undefined) continue;
        if (f.name === "password" && !v) continue;
        if (f.type === "json" && typeof v === "string") {
          try { v = v.trim() ? JSON.parse(v) : []; } catch { throw new Error(`«${f.label}»: JSON нодуруст аст`); }
        }
        if ((f.type === "select" || f.type === "text") && v === "" && !f.required && f.type === "select") v = null;
        prepared[f.name] = v;
      }
      if (hasFile) {
        const form = new FormData();
        Object.entries(prepared).forEach(([k, v]) => {
          if (v === null) form.append(k, "");
          else if (v instanceof File) form.append(k, v);
          else if (Array.isArray(v) && res.fields.find((f) => f.name === k)?.type === "m2m") v.forEach((x) => form.append(k, String(x)));
          else if (typeof v === "object") form.append(k, JSON.stringify(v));
          else form.append(k, String(v));
        });
        await api(url, { method, form });
      } else {
        await api(url, { method, body: prepared });
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title={row ? `Таҳрир: ${res.title}` : `Илова: ${res.title}`}>
      <div className="stack">
        {res.fields.map((f) => (
          <Field key={f.name} label={`${f.label}${f.required ? " *" : ""}`} hint={f.help}>
            <Input f={f} value={vals[f.name]} onChange={(v) => setVals((s) => ({ ...s, [f.name]: v }))} />
          </Field>
        ))}
        {error ? <div className="alert error">{error}</div> : null}
        <div className="row">
          <button className="btn" onClick={save} disabled={busy}>{busy ? "…" : "Нигоҳ доштан"}</button>
          <button className="btn secondary" onClick={onClose}>Бекор кардан</button>
        </div>
      </div>
    </Modal>
  );
}

function Inner() {
  const { resource } = useParams<{ resource: string }>();
  const res = findResource(resource);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Row | null | "new">(null);
  const { data, loading, error, reload } = useApi<Paginated<Row> | Row[]>(res ? `${res.endpoint}${qs({ search: q, page, page_size: 25 })}` : null);
  if (!res) return <ErrorBox error="Бахш ёфт нашуд" />;
  const rows = listOf(data);
  const count = Array.isArray(data) ? data.length : data?.count || 0;

  async function remove(r: Row) {
    if (!window.confirm("Нест кунем? Ин амал баргардонида намешавад.")) return;
    try { await api(`${res!.endpoint}${r[res!.lookup || "id"]}/`, { method: "DELETE" }); reload(); }
    catch (e) { window.alert((e as Error).message); }
  }

  return (
    <>
      <PageHeader eyebrow={res.group} title={res.title}
        actions={<>
          <Link className="btn secondary sm" href="/admin">← Панел</Link>
          {!res.readOnly ? <button className="btn" onClick={() => setEdit("new")}><Icon name="plus" size={16} /> Илова кардан</button> : null}
        </>} />
      <div className="row mb"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} /></div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : rows.length === 0 ? <Empty /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr>{res.columns.map((c) => <th key={c.name}>{c.label}</th>)}{!res.readOnly ? <th /> : null}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={String(r[res.lookup || "id"])}>
                {res.columns.map((c) => <td key={c.name}><Cell v={r[c.name]} /></td>)}
                {!res.readOnly ? (
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn ghost sm" onClick={() => setEdit(r)}>Таҳрир</button>
                    <button className="btn ghost sm" style={{ color: "var(--danger)" }} onClick={() => remove(r)}>Нест</button>
                  </td>
                ) : null}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Pager page={page} count={count} pageSize={25} onChange={setPage} />
      {edit ? <Editor res={res} row={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} /> : null}
    </>
  );
}

export default function AdminResourcePage() {
  return <Protected roles={STAFF}><Inner /></Protected>;
}
