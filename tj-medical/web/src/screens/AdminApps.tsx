"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { AppShell, NavItem } from "../components/Layout";
import { formatCard } from "../components/Medical";
import { Badge, Button, Empty, ErrorBox, Field, Modal, Spinner, toast, useAction } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { useNav } from "../lib/nav";
import { setDemoPrefill, useSession } from "../lib/session";
import type { Appointment, AuditRow, EmergencyReview, IdentityItem, InstDoctor, InstOverview, Institution, NatDoctor, NationalStats, SecurityAlert, SecurityOverview, StaffUser, SystemHealth } from "../lib/types";
import { NotificationsPage, SettingsPage } from "./Common";

function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<any>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { setError(null); fn().then(setData).catch(setError); }, [tick, ...deps]); // eslint-disable-line
  return { data, error, reload: () => setTick((x) => x + 1), setData };
}

const Stat = ({ n, l, tone }: { n: React.ReactNode; l: string; tone?: string }) => (
  <div className="stat"><div className="n" style={tone ? { color: `var(--${tone})` } : undefined}>{n}</div><div className="l">{l}</div></div>
);

function Bars({ rows }: { rows: { label: string; value: number | null }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value || 0));
  return <div className="stack tight">{rows.map((r) => (
    <div className="bar-row" key={r.label}><span className="small">{r.label}</span><span className="bar" role="img" aria-label={`${r.label}: ${r.value ?? "<5"}`}><i style={{ width: `${((r.value || 0) / max) * 100}%` }} /></span><span className="small mono">{r.value ?? "<5"}</span></div>
  ))}</div>;
}

// =====================================================================================
// Medical institution dashboard
// =====================================================================================
export function InstitutionApp() {
  const { t } = useI18n();
  const { path } = useNav();
  const items: NavItem[] = [
    { to: "/institution", label: t("i.nav.overview"), icon: "chart" },
    { to: "/institution/identity", label: t("i.nav.identity"), icon: "shield" },
    { to: "/institution/doctors", label: t("i.nav.doctors"), icon: "stetho" },
    { to: "/institution/appointments", label: t("i.nav.appointments"), icon: "calendar" },
    { to: "/institution/reviews", label: t("i.nav.reviews"), icon: "zap" },
    { to: "/institution/notifications", label: t("nav.notifications"), icon: "bell" },
    { to: "/institution/settings", label: t("nav.settings"), icon: "settings" },
  ];
  const map: Record<string, [string, React.ReactNode]> = {
    "/institution": [t("i.nav.overview"), <InstOverviewPage key="o" />],
    "/institution/identity": [t("i.nav.identity"), <IdentityDesk key="i" />],
    "/institution/doctors": [t("i.nav.doctors"), <InstDoctors key="d" />],
    "/institution/appointments": [t("i.nav.appointments"), <InstAppointments key="a" />],
    "/institution/reviews": [t("i.nav.reviews"), <EmergencyReviews key="r" />],
    "/institution/notifications": [t("nav.notifications"), <NotificationsPage key="n" />],
    "/institution/settings": [t("nav.settings"), <SettingsPage key="s" />],
  };
  const [title, body] = map[path] || [t("common.not_found"), <Empty key="x">{t("common.not_found")}</Empty>];
  return <AppShell title={title} items={items} primary={["/institution", "/institution/identity", "/institution/doctors", "/institution/appointments"]}>{body}</AppShell>;
}

function InstOverviewPage() {
  const { api } = useSession();
  const { t } = useI18n();
  const { go } = useNav();
  const { data, error } = useLoad<InstOverview>(() => api.instOverview());
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;
  return (
    <div className="stack">
      <div className="card"><h2 style={{ margin: 0 }}>{data.institution.name}</h2><div className="small muted">{t(`region.${data.institution.region}`)} · {t(`ikind.${data.institution.kind}`)}</div></div>
      <div className="grid stats">
        <Stat n={data.doctors_active} l={t("i.doctors_active", { n: data.doctors_total })} />
        <Stat n={data.patients_registered} l={t("i.patients")} />
        <Stat n={data.identity_queue} l={t("i.identity_queue")} tone={data.identity_queue ? "amber" : undefined} />
        <Stat n={data.appointments_open} l={t("i.appointments_open")} />
        <Stat n={data.records_last_7_days} l={t("i.records_7d")} />
        <Stat n={data.emergency_to_review} l={t("i.emergency_review")} tone={data.emergency_to_review ? "red" : undefined} />
      </div>
      <div className="row">
        <Button icon="shield" onClick={() => go("/institution/identity")}>{t("i.nav.identity")}</Button>
        <Button variant="secondary" icon="calendar" onClick={() => go("/institution/appointments")}>{t("i.nav.appointments")}</Button>
      </div>
      <div className="alert info small"><Icon name="lock" size={18} />{t("i.no_medical_data")}</div>
    </div>
  );
}

function IdentityDesk() {
  const { api, logout } = useSession();
  const { go } = useNav();
  const { t, date, dateTime } = useI18n();
  const q = useLoad<IdentityItem[]>(() => api.identityQueue());
  const [pick, setPick] = useState<IdentityItem | null>(null);
  const [f, setF] = useState({ document_type: "passport", document_number: "", national_id: "", address: "", blood_type: "" });
  const [done, setDone] = useState<string | null>(null);
  const act = useAction();
  return (
    <div className="stack">
      <p className="muted">{t("i.identity_explain")}</p>
      <div className="card">
        {!q.data ? <Spinner /> : q.data.length ? <ul className="list">{q.data.map((u) => (
          <li key={u.user_id} className="row between"><div><b>{u.name}</b><div className="small muted">{date(u.birth_date)} · {t(`sex.${u.sex}`)} · {u.phone}</div><div className="tiny muted">{t("i.registered")}: {dateTime(u.registered_at)}</div></div>
            <Button size="sm" onClick={() => { setPick(u); setDone(null); setF({ document_type: "passport", document_number: "", national_id: "", address: "", blood_type: "" }); }}>{t("i.verify")}</Button></li>))}</ul>
          : <Empty>{t("i.queue_empty")}</Empty>}
      </div>
      {pick && (
        <Modal title={t("i.verify_title")} onClose={() => setPick(null)}>
          {done ? (
            <div className="stack center"><div className="alert ok"><Icon name="check" />{t("i.verified_ok")}</div><div className="mono" style={{ fontSize: "1.2rem" }}>{formatCard(done)}</div><Button onClick={() => { setPick(null); q.reload(); }}>{t("common.done")}</Button>
              {api.mode === "mock" && <Button variant="secondary" icon="user" onClick={async () => { setDemoPrefill({ portal: "citizen", username: pick.phone }); await logout(); go("/login", { replace: true }); }}>{t("demo.back_citizen")}</Button>}</div>
          ) : (
            <div className="stack">
              <div className="alert info"><Icon name="user" /><div><b>{pick.name}</b><div className="small">{date(pick.birth_date)} · {pick.phone}</div></div></div>
              <p className="small">{t("i.verify_checklist")}</p>
              <div className="form-grid">
                <Field label={t("i.doc_type")} htmlFor="dt"><select id="dt" className="input" value={f.document_type} onChange={(e) => setF({ ...f, document_type: e.target.value })}><option value="passport">{t("i.passport")}</option><option value="id_card">{t("i.id_card")}</option><option value="birth_certificate">{t("i.birth_cert")}</option></select></Field>
                <Field label={t("i.doc_number")} htmlFor="dn"><input id="dn" className="input" value={f.document_number} onChange={(e) => setF({ ...f, document_number: e.target.value })} /></Field>
                <Field label={t("i.national_id")} hint={t("i.national_id_hint")} htmlFor="ni"><input id="ni" className="input" value={f.national_id} onChange={(e) => setF({ ...f, national_id: e.target.value })} /></Field>
                <Field label={t("f.address")} htmlFor="ad"><input id="ad" className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
                <Field label={t("card.blood")} htmlFor="bt"><select id="bt" className="input" value={f.blood_type} onChange={(e) => setF({ ...f, blood_type: e.target.value })}><option value="">—</option>{["O(I) Rh+", "O(I) Rh−", "A(II) Rh+", "A(II) Rh−", "B(III) Rh+", "B(III) Rh−", "AB(IV) Rh+", "AB(IV) Rh−"].map((b) => <option key={b}>{b}</option>)}</select></Field>
              </div>
              <ErrorBox error={act.error} />
              <div className="row">
                <Button variant="success" icon="check" loading={act.busy} disabled={!f.document_number.trim()} onClick={() => act.run(async () => { const r = await api.verifyIdentity(pick.user_id, f); setDone(r.card_number || ""); })}>{t("i.confirm_identity")}</Button>
                <Button variant="secondary" onClick={() => act.run(async () => { await api.verifyIdentity(pick.user_id, { approve: false }); toast(t("i.rejected")); setPick(null); q.reload(); })}>{t("i.reject")}</Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function InstDoctors() {
  const { api } = useSession();
  const { t, date } = useI18n();
  const docs = useLoad<InstDoctor[]>(() => api.instDoctors());
  const [add, setAdd] = useState(false);
  const [f, setF] = useState<Record<string, any>>({ license_verified: true });
  const act = useAction();
  const upd = async (d: InstDoctor, patch: Record<string, any>) => { try { await api.instUpdateDoctor(d.id, patch); docs.reload(); toast(t("common.saved")); } catch (e: any) { toast(e?.code || "error"); } };
  return (
    <div className="stack">
      <div className="row between"><p className="muted" style={{ margin: 0 }}>{t("i.doctors_explain")}</p><Button icon="plus" onClick={() => setAdd(true)}>{t("i.add_doctor")}</Button></div>
      <div className="card">
        {!docs.data ? <Spinner /> : <div className="table-wrap"><table className="table">
          <thead><tr><th>{t("f.name")}</th><th>{t("i.specialty")}</th><th>{t("i.license")}</th><th>{t("common.status")}</th><th /></tr></thead>
          <tbody>{docs.data.map((d) => (
            <tr key={d.id}><td><b>{d.name}</b><div className="tiny muted">{d.username} · {d.phone}</div></td><td>{d.specialty}</td>
              <td className="small">{d.license_number}<div className="tiny muted">{d.license_expires ? t("i.valid_to", { d: date(d.license_expires) }) : ""}</div></td>
              <td>{d.license_valid ? <Badge tone="green">{t("i.active")}</Badge> : <Badge tone="red">{t("i.inactive")}</Badge>}</td>
              <td className="row" style={{ gap: 6 }}>
                {!d.license_verified && <Button size="sm" variant="success" onClick={() => upd(d, { license_verified: true })}>{t("i.verify_license")}</Button>}
                <Button size="sm" variant="secondary" onClick={() => upd(d, { is_active: !d.is_active })}>{d.is_active ? t("i.suspend") : t("i.activate")}</Button></td></tr>
          ))}</tbody></table></div>}
      </div>
      {add && (
        <Modal title={t("i.add_doctor")} onClose={() => setAdd(false)} wide>
          <div className="form-grid">
            {["last_name", "first_name", "patronymic", "username", "phone", "specialty", "license_number", "license_expires", "password"].map((k) => (
              <Field key={k} label={t(`f.${k}`)} htmlFor={`nd-${k}`}><input id={`nd-${k}`} className="input" type={k === "password" ? "password" : k === "license_expires" ? "date" : "text"} value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} autoComplete="off" /></Field>
            ))}
          </div>
          <label className="check" style={{ margin: "12px 0" }}><input type="checkbox" checked={!!f.license_verified} onChange={(e) => setF({ ...f, license_verified: e.target.checked })} /><span>{t("i.license_checked")}</span></label>
          <ErrorBox error={act.error} />
          <Button loading={act.busy} onClick={() => act.run(async () => { await api.instCreateDoctor(f); toast(t("common.saved")); setAdd(false); setF({ license_verified: true }); docs.reload(); })}>{t("common.save")}</Button>
          <p className="tiny muted" style={{ marginTop: 8 }}>{t("i.doctor_separate_account")}</p>
        </Modal>
      )}
    </div>
  );
}

function InstAppointments() {
  const { api } = useSession();
  const { t, lang, date } = useI18n();
  const rows = useLoad<Appointment[]>(() => api.instAppointments(lang), [lang]);
  const docs = useLoad<InstDoctor[]>(() => api.instDoctors());
  const [assign, setAssign] = useState<Record<string, string>>({});
  const set = async (a: Appointment, status: string) => {
    try { await api.instUpdateAppointment(a.id, { status, doctor_user_id: assign[a.id] || a.doctor?.id || undefined }); rows.reload(); toast(t(`appt.${status}`)); } catch (e: any) { toast(e?.code || "error"); }
  };
  if (!rows.data) return <Spinner />;
  return (
    <div className="card">
      {rows.data.length ? <ul className="list">{rows.data.map((a) => (
        <li key={a.id} className="stack tight">
          <div className="row between"><div><b>{date(a.preferred_date)} {a.preferred_time}</b> <Badge tone={a.status === "confirmed" ? "green" : a.status === "requested" ? "amber" : ""}>{t(`appt.${a.status}`)}</Badge>
            <div>{a.patient.name} <span className="small muted">· {formatCard(a.patient.card_number)}</span></div><div className="small muted">{a.specialty} · {a.reason}</div></div></div>
          {["requested", "confirmed"].includes(a.status) && (
            <div className="row">
              <select className="input" style={{ maxWidth: 280 }} aria-label={t("i.assign_doctor")} value={assign[a.id] || a.doctor?.id || ""} onChange={(e) => setAssign({ ...assign, [a.id]: e.target.value })}>
                <option value="">{t("i.assign_doctor")}</option>{(docs.data || []).filter((d) => d.license_valid).map((d) => <option key={d.user_id} value={d.user_id}>{d.name} · {d.specialty}</option>)}
              </select>
              <Button size="sm" variant="success" onClick={() => set(a, "confirmed")}>{t("i.confirm")}</Button>
              <Button size="sm" variant="secondary" onClick={() => set(a, "completed")}>{t("i.complete")}</Button>
              <Button size="sm" variant="ghost" onClick={() => set(a, "cancelled")}>{t("common.cancel")}</Button>
            </div>)}
        </li>))}</ul> : <Empty>{t("p.appt.none")}</Empty>}
    </div>
  );
}

function EmergencyReviews() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const rows = useLoad<EmergencyReview[]>(() => api.emergencyReviews());
  const review = async (g: EmergencyReview, outcome: "justified" | "unjustified") => { await api.emergencyReview(g.id, outcome); rows.reload(); toast(t("common.saved")); };
  if (!rows.data) return <Spinner />;
  return (
    <div className="stack">
      <p className="muted">{t("i.reviews_explain")}</p>
      <div className="card">
        {rows.data.length ? <ul className="list">{rows.data.map((g) => (
          <li key={g.id} className="row between"><div><b>{g.doctor}</b> → <span className="mono">{formatCard(g.patient_card)}</span><div className="small">«{g.justification}»</div><div className="tiny muted">{dateTime(g.created_at)}</div></div>
            {g.reviewed_at ? <Badge tone={g.review_outcome === "justified" ? "green" : "red"}>{t(`i.${g.review_outcome}`)}</Badge>
              : <div className="row"><Button size="sm" variant="success" onClick={() => review(g, "justified")}>{t("i.justified")}</Button><Button size="sm" variant="danger" onClick={() => review(g, "unjustified")}>{t("i.unjustified")}</Button></div>}
          </li>))}</ul> : <Empty>{t("i.no_reviews")}</Empty>}
      </div>
    </div>
  );
}

// =====================================================================================
// National administration dashboard
// =====================================================================================
export function NationalApp() {
  const { t } = useI18n();
  const { path } = useNav();
  const items: NavItem[] = [
    { to: "/national", label: t("n.nav.overview"), icon: "chart" },
    { to: "/national/institutions", label: t("n.nav.institutions"), icon: "building" },
    { to: "/national/doctors", label: t("n.nav.doctors"), icon: "stetho" },
    { to: "/national/security", label: t("n.nav.security"), icon: "shield" },
    { to: "/national/system", label: t("n.nav.system"), icon: "activity" },
    { to: "/national/notifications", label: t("nav.notifications"), icon: "bell" },
    { to: "/national/settings", label: t("nav.settings"), icon: "settings" },
  ];
  const map: Record<string, [string, React.ReactNode]> = {
    "/national": [t("n.nav.overview"), <NationalOverview key="o" />],
    "/national/institutions": [t("n.nav.institutions"), <NatInstitutions key="i" />],
    "/national/doctors": [t("n.nav.doctors"), <NatDoctors key="d" />],
    "/national/security": [t("n.nav.security"), <Alerts key="s" />],
    "/national/system": [t("n.nav.system"), <Health key="h" />],
    "/national/notifications": [t("nav.notifications"), <NotificationsPage key="n" />],
    "/national/settings": [t("nav.settings"), <SettingsPage key="st" />],
  };
  const [title, body] = map[path] || [t("common.not_found"), <Empty key="x">{t("common.not_found")}</Empty>];
  return <AppShell title={title} items={items} primary={["/national", "/national/institutions", "/national/doctors", "/national/security"]}>{body}</AppShell>;
}

function NationalOverview() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const { data, error } = useLoad<NationalStats>(() => api.nationalStats());
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;
  const days: Record<string, number> = {};
  data.activity_30_days.forEach((a) => { days[a.day] = (days[a.day] || 0) + a.count; });
  return (
    <div className="stack">
      <div className="grid stats">
        <Stat n={data.citizens_registered} l={t("n.citizens_registered")} />
        <Stat n={data.citizens_verified} l={t("n.citizens_verified")} tone="green" />
        <Stat n={data.institutions_active} l={t("n.institutions", { n: data.institutions_total })} />
        <Stat n={data.doctors_active} l={t("n.doctors_active", { n: data.doctors_total })} />
        <Stat n={data.records_total} l={t("n.records")} />
        <Stat n={data.active_sessions} l={t("n.sessions")} />
        <Stat n={data.appointments_open} l={t("n.appointments")} />
        <Stat n={data.security_open_alerts} l={t("n.alerts")} tone={data.security_open_alerts ? "red" : undefined} />
      </div>
      <div className="grid two">
        <div className="card"><h3>{t("n.by_region")}</h3><Bars rows={data.patients_by_region.map((r) => ({ label: t(`region.${r.region}`), value: r.count }))} /><p className="tiny muted" style={{ marginTop: 8 }}>{t("n.small_groups")}</p></div>
        <div className="card"><h3>{t("n.by_section")}</h3><Bars rows={Object.entries(data.records_by_section).map(([s, n]) => ({ label: t(`sec.${s}`), value: n }))} /></div>
        <div className="card"><h3>{t("n.activity")}</h3>{Object.keys(days).length ? <Bars rows={Object.entries(days).slice(-10).map(([d, n]) => ({ label: d.slice(5), value: n }))} /> : <Empty>—</Empty>}</div>
        <div className="card"><h3>{t("n.sync")}</h3><dl className="kv"><dt>{t("n.sync_ops")}</dt><dd>{data.sync.ops_24h}</dd><dt>{t("n.sync_conflicts")}</dt><dd>{data.sync.conflicts_24h}</dd><dt>{t("n.sync_rejected")}</dt><dd>{data.sync.rejected_24h}</dd><dt>{t("n.emergency_30")}</dt><dd>{data.emergency_access_30_days}</dd></dl></div>
      </div>
      <div className="alert info small"><Icon name="lock" size={18} />{t("n.aggregate_only")} · {dateTime(data.generated_at)}</div>
    </div>
  );
}

function NatInstitutions() {
  const { api } = useSession();
  const { t, lang } = useI18n();
  const rows = useLoad<Institution[]>(() => api.nationalInstitutions(lang), [lang]);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState<Record<string, string>>({ kind: "polyclinic", region: "dushanbe" });
  const act = useAction();
  const toggle = async (i: Institution) => { await api.updateInstitution(i.id, { is_active: !i.is_active }); rows.reload(); toast(t("common.saved")); };
  return (
    <div className="stack">
      <div className="row between"><span className="muted">{rows.data?.length ?? "…"} {t("n.institutions_short")}</span><Button icon="plus" onClick={() => setAdd(true)}>{t("n.add_institution")}</Button></div>
      <div className="card">
        {!rows.data ? <Spinner /> : <div className="table-wrap"><table className="table"><thead><tr><th>{t("f.name")}</th><th>{t("n.type")}</th><th>{t("n.region")}</th><th>{t("n.doctors")}</th><th>{t("common.status")}</th><th /></tr></thead>
          <tbody>{rows.data.map((i) => <tr key={i.id}><td><b>{i.name}</b><div className="tiny muted">{i.license_number} · {i.address}</div></td><td className="small">{t(`ikind.${i.kind}`)}</td><td className="small">{t(`region.${i.region}`)}</td><td>{i.doctors ?? "—"}</td>
            <td>{i.is_active ? <Badge tone="green">{t("i.active")}</Badge> : <Badge tone="red">{t("i.inactive")}</Badge>}</td><td><Button size="sm" variant="secondary" onClick={() => toggle(i)}>{i.is_active ? t("i.suspend") : t("i.activate")}</Button></td></tr>)}</tbody></table></div>}
      </div>
      {add && (
        <Modal title={t("n.add_institution")} onClose={() => setAdd(false)} wide>
          <div className="form-grid">
            {["name_tj", "name_ru", "name_en", "license_number", "district", "address", "phone"].map((k) => <Field key={k} label={t(`f.${k}`)} htmlFor={`ni-${k}`}><input id={`ni-${k}`} className="input" value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
            <Field label={t("n.type")} htmlFor="ni-kind"><select id="ni-kind" className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{["hospital", "polyclinic", "health_center", "laboratory", "diagnostic_center", "maternity", "pharmacy"].map((k) => <option key={k} value={k}>{t(`ikind.${k}`)}</option>)}</select></Field>
            <Field label={t("n.region")} htmlFor="ni-region"><select id="ni-region" className="input" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}>{["dushanbe", "sughd", "khatlon", "gbao", "rrs"].map((k) => <option key={k} value={k}>{t(`region.${k}`)}</option>)}</select></Field>
          </div>
          <ErrorBox error={act.error} />
          <Button style={{ marginTop: 12 }} loading={act.busy} onClick={() => act.run(async () => { await api.createInstitution(f); setAdd(false); rows.reload(); toast(t("common.saved")); })}>{t("common.save")}</Button>
        </Modal>
      )}
    </div>
  );
}

function NatDoctors() {
  const { api } = useSession();
  const { t } = useI18n();
  const rows = useLoad<NatDoctor[]>(() => api.nationalDoctors());
  const [q, setQ] = useState("");
  if (!rows.data) return <Spinner />;
  const list = rows.data.filter((d) => !q || `${d.name} ${d.specialty} ${d.institution}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="stack">
      <input className="input" placeholder={t("common.search")} aria-label={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
      <div className="card"><div className="table-wrap"><table className="table"><thead><tr><th>{t("f.name")}</th><th>{t("i.specialty")}</th><th>{t("n.institution")}</th><th>{t("common.status")}</th><th /></tr></thead>
        <tbody>{list.map((d) => <tr key={d.id}><td><b>{d.name}</b><div className="tiny muted">{d.license_number}</div></td><td className="small">{d.specialty}</td><td className="small">{d.institution}</td>
          <td>{d.license_valid ? <Badge tone="green">{t("i.active")}</Badge> : <Badge tone="red">{t("i.inactive")}</Badge>}</td>
          <td><Button size="sm" variant="secondary" onClick={async () => { await api.setDoctorActive(d.id, !d.is_active); rows.reload(); toast(t("common.saved")); }}>{d.is_active ? t("i.suspend") : t("i.activate")}</Button></td></tr>)}</tbody></table></div></div>
    </div>
  );
}

function Alerts() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const rows = useLoad<SecurityAlert[]>(() => api.securityAlerts());
  if (!rows.data) return <Spinner />;
  return (
    <div className="card">
      {rows.data.length ? <ul className="list">{rows.data.map((a) => (
        <li key={a.id} className="row between"><div><Badge tone={a.severity === "critical" ? "red" : a.severity === "warning" ? "amber" : "blue"}>{t(`sevalert.${a.severity}`)}</Badge> <b>{t(`alert.${a.kind}`)}</b>
          <div className="small">{a.message}</div><div className="tiny muted">{dateTime(a.created_at)}{a.ip ? ` · ${a.ip}` : ""}</div></div>
          {a.resolved_at ? <Badge tone="green">{t("n.resolved")}</Badge> : <Button size="sm" variant="secondary" onClick={async () => { await api.resolveAlert(a.id); rows.reload(); }}>{t("n.resolve")}</Button>}</li>))}</ul>
        : <Empty>{t("n.no_alerts")}</Empty>}
    </div>
  );
}

function Health() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const h = useLoad<SystemHealth>(() => api.systemHealth());
  if (h.error) return <ErrorBox error={h.error} />;
  if (!h.data) return <Spinner />;
  const d = h.data;
  return (
    <div className="grid two">
      <div className="card"><h3>{t("n.services")}</h3><dl className="kv">
        <dt>{t("n.database")}</dt><dd><span className={`status-dot ${d.database ? "" : "bad"}`} /> {d.database ? "OK" : "DOWN"} · {d.db_vendor}</dd>
        <dt>{t("n.cache")}</dt><dd><span className={`status-dot ${d.cache ? "" : "bad"}`} /> {d.cache ? "OK" : "DOWN"}</dd>
        <dt>{t("n.disk")}</dt><dd>{d.disk_used_pct}% · {d.disk_free_gb} GB</dd>
        <dt>{t("n.version")}</dt><dd>{d.version}</dd><dt>{t("n.time")}</dt><dd>{dateTime(d.time)}</dd></dl>
        {d.debug && <div className="alert warn small" style={{ marginTop: 10 }}><Icon name="alert" size={16} />{t("n.debug_on")}</div>}
        <Button size="sm" variant="secondary" icon="refresh" style={{ marginTop: 10 }} onClick={h.reload}>{t("common.refresh")}</Button></div>
    </div>
  );
}

// =====================================================================================
// Super administrator panel
// =====================================================================================
export function SuperApp() {
  const { t } = useI18n();
  const { path } = useNav();
  const items: NavItem[] = [
    { to: "/super", label: t("s.nav.overview"), icon: "shield" },
    { to: "/super/users", label: t("s.nav.users"), icon: "users" },
    { to: "/super/audit", label: t("s.nav.audit"), icon: "history" },
    { to: "/super/alerts", label: t("n.nav.security"), icon: "alert" },
    { to: "/super/system", label: t("n.nav.system"), icon: "activity" },
    { to: "/super/institutions", label: t("n.nav.institutions"), icon: "building" },
    { to: "/super/notifications", label: t("nav.notifications"), icon: "bell" },
    { to: "/super/settings", label: t("nav.settings"), icon: "settings" },
  ];
  const map: Record<string, [string, React.ReactNode]> = {
    "/super": [t("s.nav.overview"), <SuperOverview key="o" />],
    "/super/users": [t("s.nav.users"), <StaffUsers key="u" />],
    "/super/audit": [t("s.nav.audit"), <Audit key="a" />],
    "/super/alerts": [t("n.nav.security"), <Alerts key="al" />],
    "/super/system": [t("n.nav.system"), <Health key="h" />],
    "/super/institutions": [t("n.nav.institutions"), <NatInstitutions key="i" />],
    "/super/notifications": [t("nav.notifications"), <NotificationsPage key="n" />],
    "/super/settings": [t("nav.settings"), <SettingsPage key="s" />],
  };
  const [title, body] = map[path] || [t("common.not_found"), <Empty key="x">{t("common.not_found")}</Empty>];
  return <AppShell title={title} items={items} primary={["/super", "/super/users", "/super/audit", "/super/alerts"]}>{body}</AppShell>;
}

function SuperOverview() {
  const { api } = useSession();
  const { t } = useI18n();
  const s = useLoad<SecurityOverview>(() => api.securityOverview());
  if (s.error) return <ErrorBox error={s.error} />;
  if (!s.data) return <Spinner />;
  const d = s.data;
  return (
    <div className="stack">
      <div className="grid stats">
        <Stat n={d.failed_logins_24h} l={t("s.failed_logins")} tone={d.failed_logins_24h > 10 ? "red" : undefined} />
        <Stat n={d.successful_logins_24h} l={t("s.ok_logins")} />
        <Stat n={d.locked_accounts} l={t("s.locked")} />
        <Stat n={d.active_devices} l={t("s.devices")} />
        <Stat n={d.open_alerts} l={t("n.alerts")} tone={d.open_alerts ? "amber" : undefined} />
      </div>
      <div className="card"><h3>{t("s.config")}</h3><dl className="kv">{Object.entries(d.settings).map(([k, v]) => <React.Fragment key={k}><dt className="mono small">{k}</dt><dd>{String(v)}</dd></React.Fragment>)}</dl></div>
      <div className="alert info small"><Icon name="lock" size={18} />{t("s.no_medical")}</div>
    </div>
  );
}

function StaffUsers() {
  const { api } = useSession();
  const { t, dateTime, lang } = useI18n();
  const rows = useLoad<StaffUser[]>(() => api.staffUsers());
  const insts = useLoad<Institution[]>(() => api.nationalInstitutions(lang), [lang]);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState<Record<string, string>>({ role: "institution_admin" });
  const act = useAction();
  const upd = async (u: StaffUser, patch: Record<string, any>) => { try { await api.updateStaffUser(u.id, patch); rows.reload(); toast(t("common.saved")); } catch (e: any) { toast(e?.code || "error"); } };
  return (
    <div className="stack">
      <div className="row between"><p className="muted" style={{ margin: 0 }}>{t("s.users_explain")}</p><Button icon="plus" onClick={() => setAdd(true)}>{t("s.add_user")}</Button></div>
      <div className="card">
        {!rows.data ? <Spinner /> : <div className="table-wrap"><table className="table"><thead><tr><th>{t("f.username")}</th><th>{t("s.role")}</th><th>{t("n.institution")}</th><th>{t("s.last_login")}</th><th>{t("common.status")}</th><th /></tr></thead>
          <tbody>{rows.data.map((u) => <tr key={u.id}><td><b>{u.username}</b><div className="tiny muted">{u.name}</div></td><td className="small">{t(`role.${u.role}`)}</td><td className="small">{u.institution || "—"}</td><td className="small">{u.last_login ? dateTime(u.last_login) : "—"}</td>
            <td>{!u.is_active ? <Badge tone="red">{t("i.inactive")}</Badge> : u.locked_until ? <Badge tone="amber">{t("s.locked_badge")}</Badge> : <Badge tone="green">{t("i.active")}</Badge>}</td>
            <td className="row" style={{ gap: 6 }}>{u.locked_until && <Button size="sm" variant="secondary" onClick={() => upd(u, { unlock: true })}>{t("s.unlock")}</Button>}
              <Button size="sm" variant="secondary" onClick={() => upd(u, { is_active: !u.is_active })}>{u.is_active ? t("i.suspend") : t("i.activate")}</Button></td></tr>)}</tbody></table></div>}
      </div>
      {add && (
        <Modal title={t("s.add_user")} onClose={() => setAdd(false)} wide>
          <div className="form-grid">
            <Field label={t("s.role")} htmlFor="su-role"><select id="su-role" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{["institution_admin", "national_admin", "super_admin"].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select></Field>
            {f.role === "institution_admin" && <Field label={t("n.institution")} htmlFor="su-inst"><select id="su-inst" className="input" value={f.institution_id || ""} onChange={(e) => setF({ ...f, institution_id: e.target.value })}><option value="">—</option>{(insts.data || []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>}
            {["last_name", "first_name", "username", "phone", "password"].map((k) => <Field key={k} label={t(`f.${k}`)} htmlFor={`su-${k}`}><input id={`su-${k}`} className="input" type={k === "password" ? "password" : "text"} autoComplete="off" value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
          </div>
          <ErrorBox error={act.error} />
          <Button style={{ marginTop: 12 }} loading={act.busy} onClick={() => act.run(async () => { await api.createStaffUser(f); setAdd(false); rows.reload(); toast(t("common.saved")); })}>{t("common.save")}</Button>
        </Modal>
      )}
    </div>
  );
}

function Audit() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const [filter, setFilter] = useState("");
  const rows = useLoad<AuditRow[]>(() => api.auditList({ action: filter }), [filter]);
  const [ver, setVer] = useState<{ ok: boolean; checked: number; broken_at_seq: number | null; reason: string } | null>(null);
  const act = useAction();
  const mock = api.mode === "mock" ? (api as any) : null;
  return (
    <div className="stack">
      <div className="card">
        <div className="row">
          <Button icon="shield" loading={act.busy} onClick={() => act.run(async () => { setVer(await api.auditVerify()); rows.reload(); })}>{t("s.verify_chain")}</Button>
          {mock && <Button variant="secondary" onClick={() => { mock.tamperAuditForDemo(); toast(t("s.tampered")); setVer(null); }}>{t("s.tamper_demo")}</Button>}
          <select className="input" style={{ maxWidth: 240 }} aria-label={t("s.filter")} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{t("s.all_actions")}</option>{["auth.", "card.", "record.", "access.", "identity.", "staff.", "share_token."].map((a) => <option key={a} value={a}>{a}*</option>)}
          </select>
        </div>
        {ver && <div className={`alert ${ver.ok ? "ok" : "danger"}`} style={{ marginTop: 12 }}><Icon name={ver.ok ? "check" : "alert"} />{ver.ok ? t("s.chain_ok", { n: ver.checked }) : t("s.chain_broken", { seq: ver.broken_at_seq ?? "?" })}</div>}
        <p className="tiny muted" style={{ marginTop: 8 }}>{t("s.audit_explain")}</p>
      </div>
      <div className="card">
        {!rows.data ? <Spinner /> : <div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>{t("common.when")}</th><th>{t("common.who")}</th><th>{t("common.action")}</th><th>{t("s.object")}</th><th>hash</th></tr></thead>
          <tbody>{rows.data.map((r) => <tr key={r.seq}><td className="mono small">{r.seq}</td><td className="small">{dateTime(r.at)}</td><td className="small">{r.actor}<div className="tiny muted">{t(`role.${r.role}`)}</div></td><td className="small mono">{r.action}</td><td className="small mono">{r.object}{r.patient_ref ? ` · P#${r.patient_ref}` : ""}</td><td className="tiny mono">{r.hash}</td></tr>)}</tbody></table></div>}
      </div>
    </div>
  );
}
