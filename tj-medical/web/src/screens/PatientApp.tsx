"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { AppShell, NavItem } from "../components/Layout";
import { bySeverity, formatCard, MedCard, QrCode, RecordItem, SECTION_ICON, SectionList, SeverityBadge } from "../components/Medical";
import { Badge, Button, Empty, ErrorBox, Field, Modal, printPage, saveBlob, Spinner, Tabs, toast, useAction } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { Link, match, useNav } from "../lib/nav";
import { enqueue, flush, opId } from "../lib/offline";
import { setDemoPrefill, useCached, useSession } from "../lib/session";
import type { AccessLogEntry, AccessRequest, Appointment, Card, DoctorBrief, Emergency, Grant, Institution, Reminder, Section } from "../lib/types";
import { SECTIONS } from "../lib/types";
import { NotificationsPage, SettingsPage } from "./Common";

const isNetwork = (e: any) => e && !e.status;
const todayIso = () => new Date().toISOString().slice(0, 10);

function useAutoSync() {
  const { api, user, online } = useSession();
  useEffect(() => {
    if (online && user) flush(api, user.id).then((r) => { if (r.sent) toast(`✓ ${r.sent}`); }).catch(() => undefined);
  }, [online, user, api]);
}

export function PatientApp() {
  const { t } = useI18n();
  const { path } = useNav();
  const { user } = useSession();
  useAutoSync();
  const items: NavItem[] = [
    { to: "/patient", label: t("p.nav.home"), icon: "home" },
    { to: "/patient/card", label: t("p.nav.card"), icon: "card" },
    { to: "/patient/emergency", label: t("p.nav.emergency"), icon: "zap" },
    { to: "/patient/doctors", label: t("p.nav.doctors"), icon: "users" },
    { to: "/patient/reminders", label: t("p.nav.reminders"), icon: "clock" },
    { to: "/patient/appointments", label: t("p.nav.appointments"), icon: "calendar" },
    { to: "/patient/notifications", label: t("nav.notifications"), icon: "bell" },
    { to: "/patient/settings", label: t("nav.settings"), icon: "settings" },
  ];
  const verified = user?.identity_status === "verified";
  let title = t("p.nav.home"), body: React.ReactNode;
  let m: Record<string, string> | null;
  if (!verified && !["/patient/settings", "/patient/notifications"].includes(path)) { body = <IdentityPending />; }
  else if (path === "/patient") body = <Dashboard />;
  else if (path === "/patient/card") { title = t("p.nav.card"); body = <CardPage />; }
  else if ((m = match("/patient/s/:section", path))) { title = t(`sec.${m.section}`); body = <SectionPage section={m.section as Section} />; }
  else if (path === "/patient/history") { title = t("p.tile.history"); body = <HistoryPage />; }
  else if (path === "/patient/emergency") { title = t("p.nav.emergency"); body = <EmergencyPage />; }
  else if (path === "/patient/doctors") { title = t("p.nav.doctors"); body = <DoctorsPage />; }
  else if (path === "/patient/reminders") { title = t("p.nav.reminders"); body = <RemindersPage />; }
  else if (path === "/patient/appointments") { title = t("p.nav.appointments"); body = <AppointmentsPage />; }
  else if (path === "/patient/notifications") { title = t("nav.notifications"); body = <NotificationsPage />; }
  else if (path === "/patient/settings") { title = t("nav.settings"); body = <PatientSettings />; }
  else if (path === "/patient/print") { title = t("p.print.title"); body = <PrintCard />; }
  else body = <Empty>{t("common.not_found")}</Empty>;
  return <AppShell title={title} items={items} primary={["/patient", "/patient/card", "/patient/emergency", "/patient/doctors"]}>{body}</AppShell>;
}

function IdentityPending() {
  const { t } = useI18n();
  const { user, api, logout } = useSession();
  const { go } = useNav();
  const demo = api.mode === "mock" && user?.identity_status === "pending" ? (api as any).demoAccounts() : null;
  const registrars = demo ? demo.staff.filter((s: any) => s.role === "institution_admin") : [];
  const registrar = registrars.find((s: any) => s.institution_id === user?.institution?.id) || registrars[0];
  const asRegistrar = async () => {
    setDemoPrefill({ portal: "staff", username: registrar.username, password: demo.password });
    await logout();
    go("/login", { replace: true });
  };
  return (
    <div className="card stack" style={{ maxWidth: 680 }}>
      <div className="alert info"><Icon name="shield" /><div><b>{t("p.identity.title")}</b><div>{t(`p.identity.${user?.identity_status || "pending"}`)}</div></div></div>
      <ol className="small">
        <li>{t("p.identity.step1")}</li><li>{t("p.identity.step2")}</li><li>{t("p.identity.step3")}</li>
      </ol>
      {user?.institution && <p className="small"><Icon name="building" size={16} /> {user.institution.name}</p>}
      <Link className="btn secondary" to="/services">{t("p.identity.find")}</Link>
      {registrar && (
        <div className="card flat stack" data-testid="demo-verify">
          <b>{t("demo.verify_title")}</b>
          <p className="small" style={{ margin: 0 }}>{t("demo.verify_text", { u: registrar.username, pw: demo.password })}</p>
          <Button icon="shield" block onClick={asRegistrar}>{t("demo.verify_btn")}</Button>
        </div>
      )}
    </div>
  );
}

function useCard() {
  const { api } = useSession();
  const { lang } = useI18n();
  return useCached<Card>("card", () => api.myCard(lang), [lang]);
}

function Stale({ at }: { at: string | null }) {
  const { t, dateTime } = useI18n();
  return at ? <div className="alert warn" role="status"><Icon name="wifioff" size={18} />{t("offline.cached", { at: dateTime(at) })}</div> : null;
}

function Dashboard() {
  const { t, date } = useI18n();
  const { user, api } = useSession();
  const { data, loading, error, stale } = useCard();
  const rem = useCached<Reminder[]>("reminders", () => api.reminders());
  const [qr, setQr] = useState(false);
  if (loading && !data) return <Spinner />;
  const recs = data?.records || [];
  const count = (s: Section) => recs.filter((r) => r.section === s && r.status !== "entered_in_error").length;
  const critical = recs.filter((r) => r.section === "allergy" && ["high", "critical"].includes(r.data.severity));
  const tiles: [string, string, string, string?][] = [
    ["/patient/card", "card", t("p.tile.card")],
    ["/patient/history", "heart", t("p.tile.history"), String(count("condition") + count("visit"))],
    ["/patient/s/diagnostic", "scan", t("sec.diagnostic"), String(count("diagnostic"))],
    ["/patient/s/lab_result", "flask", t("sec.lab_result"), String(count("lab_result"))],
    ["/patient/s/medication", "pill", t("sec.medication"), String(count("medication"))],
    ["/patient/s/allergy", "alert", t("sec.allergy"), String(count("allergy"))],
    ["/patient/doctors", "users", t("p.nav.doctors")],
    ["/patient/s/document", "file", t("sec.document"), String(count("document"))],
    ["/patient/notifications", "bell", t("nav.notifications")],
    ["/patient/settings", "settings", t("nav.settings")],
  ];
  const hour = new Date().getHours();
  return (
    <div className="stack">
      <Stale at={stale} /><ErrorBox error={error} />
      <div>
        <h2 style={{ marginBottom: 4 }}>{t(hour < 12 ? "p.hello_morning" : hour < 18 ? "p.hello_day" : "p.hello_evening")}, {user?.first_name}!</h2>
        <p className="muted">{t("p.hello_sub")}</p>
      </div>
      <div className="grid two">
        {data && <MedCard patient={data.patient} onQr={() => setQr(true)} />}
        <div className="stack">
          {critical.length > 0 && (
            <div className="card critical pad-sm">
              <div className="row"><Icon name="alert" /><b style={{ color: "var(--red)" }}>{t("p.critical_allergies")}</b></div>
              <div className="chips" style={{ marginTop: 8 }}>{critical.map((r) => <Badge key={r.id} tone="red">{r.data.substance}</Badge>)}</div>
            </div>
          )}
          <div className="card pad-sm">
            <div className="card-head"><h3>{t("p.today")}</h3><Link to="/patient/reminders" className="small">{t("common.all")}</Link></div>
            {(rem.data || []).filter((r) => r.active).slice(0, 4).map((r) => (
              <div key={r.id} className="row between small" style={{ padding: "6px 0" }}><span><Icon name={r.kind === "medication" ? "pill" : "syringe"} size={16} /> {r.title}</span><span className="mono">{r.times.join(" · ")}</span></div>
            ))}
            {!rem.data?.length && <div className="small muted">{t("p.no_reminders")}</div>}
          </div>
        </div>
      </div>
      <div className="grid">
        {tiles.map(([to, icon, label, n]) => (
          <Link key={to} to={to} className={`tile ${icon === "alert" ? "red" : ""}`}><span className="ico"><Icon name={icon} /></span>
            <span><b>{label}</b>{n !== undefined && <span className="small muted">{t("p.records_n", { n })}</span>}</span></Link>
        ))}
      </div>
      {data && <p className="tiny muted">{t("card.number")}: {formatCard(data.patient.card_number)} · {t("p.verified_on", { d: date(data.patient.identity_verified_at) })}</p>}
      {qr && data && <ShareQrModal onClose={() => setQr(false)} />}
    </div>
  );
}

function CardPage() {
  const { t, lang } = useI18n();
  const { api } = useSession();
  const { go } = useNav();
  const { data, loading, error, stale } = useCard();
  const [tab, setTab] = useState<Section>("allergy");
  const exp = useAction();
  if (loading && !data) return <Spinner />;
  if (!data) return <ErrorBox error={error} />;
  const pdf = () => exp.run(async () => {
    if (api.mode === "mock") { go("/patient/print"); return; }
    saveBlob(await api.downloadPdf(lang), `TJ-MEDICAL-${data.patient.card_number}.pdf`);
  });
  return (
    <div className="stack">
      <Stale at={stale} />
      <div className="grid two">
        <MedCard patient={data.patient} />
        <div className="card">
          <h3>{t("p.card.personal")}</h3>
          <dl className="kv">
            <dt>{t("f.sex")}</dt><dd>{t(`sex.${data.patient.sex}`)}</dd>
            <dt>{t("f.phone")}</dt><dd>{data.patient.phone || "—"}</dd>
            <dt>{t("f.address")}</dt><dd>{data.patient.address || "—"}</dd>
            <dt>{t("f.emergency_contact")}</dt><dd>{data.patient.emergency_contact_name || "—"} {data.patient.emergency_contact_phone}</dd>
          </dl>
          <div className="row" style={{ marginTop: 14 }}>
            <Button size="sm" icon="download" onClick={pdf} loading={exp.busy}>{api.mode === "mock" ? t("p.card.print") : "PDF"}</Button>
            <Button size="sm" variant="secondary" icon="download" onClick={() => exp.run(async () => saveBlob(await api.downloadFhir(), `TJ-MEDICAL-${data.patient.card_number}.fhir.json`))}>HL7 FHIR</Button>
            <Button size="sm" variant="secondary" icon="download" onClick={() => exp.run(async () => saveBlob(await api.downloadBackup(), `TJ-MEDICAL-backup-${data.patient.card_number}.json`))}>{t("p.card.backup")}</Button>
          </div>
          <ErrorBox error={exp.error} />
        </div>
      </div>
      <div className="card">
        <Tabs tabs={SECTIONS.map((s) => ({ id: s, label: `${t(`sec.${s}`)} (${data.records.filter((r) => r.section === s).length})` }))} value={tab} onChange={setTab} />
        <SectionList records={data.records} section={tab} emptyText={t("p.no_records")} />
      </div>
    </div>
  );
}

function SectionPage({ section }: { section: Section }) {
  const { t } = useI18n();
  const { data, loading, error, stale } = useCard();
  if (!SECTIONS.includes(section)) return <Empty>{t("common.not_found")}</Empty>;
  if (loading && !data) return <Spinner />;
  return (
    <div className="stack">
      <Stale at={stale} /><ErrorBox error={error} />
      <div className="card">
        <div className="card-head"><h3><Icon name={SECTION_ICON[section]} /> {t(`sec.${section}`)}</h3></div>
        <SectionList records={data?.records || []} section={section} emptyText={t("p.no_records")} />
      </div>
    </div>
  );
}

function HistoryPage() {
  const { t } = useI18n();
  const { data, loading, error, stale } = useCard();
  const [tab, setTab] = useState<"current" | "past" | "visits" | "surgery" | "hosp">("current");
  if (loading && !data) return <Spinner />;
  const recs = data?.records || [];
  const conds = recs.filter((r) => r.section === "condition");
  const list = tab === "current" ? conds.filter((r) => r.data.status === "active") : tab === "past" ? conds.filter((r) => r.data.status !== "active")
    : recs.filter((r) => r.section === ({ visits: "visit", surgery: "surgery", hosp: "hospitalization" } as any)[tab]);
  return (
    <div className="stack">
      <Stale at={stale} /><ErrorBox error={error} />
      <div className="card">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: "current", label: t("p.hist.current") }, { id: "past", label: t("p.hist.past") },
          { id: "visits", label: t("sec.visit") }, { id: "surgery", label: t("sec.surgery") }, { id: "hosp", label: t("sec.hospitalization") }]} />
        {list.length ? list.map((r) => <RecordItem key={r.id} r={r} />) : <Empty>{t("p.no_records")}</Empty>}
      </div>
    </div>
  );
}

function ShareQrModal({ onClose, purpose = "doctor_access" }: { onClose: () => void; purpose?: "doctor_access" | "emergency_view" }) {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const [hours, setHours] = useState(24);
  const [tok, setTok] = useState<{ url: string; token: string; expires_at: string } | null>(null);
  const act = useAction();
  return (
    <Modal title={purpose === "doctor_access" ? t("p.qr.title") : t("p.qr.emergency_title")} onClose={onClose}>
      {!tok ? (
        <div className="stack">
          <p className="small">{purpose === "doctor_access" ? t("p.qr.explain") : t("p.qr.emergency_explain")}</p>
          {purpose === "doctor_access" && (
            <Field label={t("p.access.duration")} htmlFor="qh">
              <select id="qh" className="input" value={hours} onChange={(e) => setHours(+e.target.value)}>
                {[24, 72, 168, 720].map((h) => <option key={h} value={h}>{t(`dur.${h}`)}</option>)}
              </select>
            </Field>
          )}
          <ErrorBox error={act.error} />
          <Button icon="qr" loading={act.busy} onClick={() => act.run(async () => setTok(await api.createShareToken(purpose, hours)))}>{t("p.qr.create")}</Button>
        </div>
      ) : (
        <div className="stack center">
          <div><QrCode text={tok.url} label={t("p.qr.title")} /></div>
          <div className="small">{t("p.qr.valid_until", { t: dateTime(tok.expires_at) })}</div>
          <div className="small muted">{t("p.qr.manual")}: <span className="mono">{tok.token}</span></div>
          <div className="alert info small"><Icon name="lock" size={16} />{t("p.qr.safe")}</div>
        </div>
      )}
    </Modal>
  );
}

function EmergencyPage() {
  const { api } = useSession();
  const { t, lang, dateTime, date } = useI18n();
  const em = useCached<Emergency>("emergency", () => api.myEmergency(lang), [lang]);
  const card = useCard();
  const [qr, setQr] = useState(false);
  const [pub, setPub] = useState<boolean | null>(null);
  const publicOn = pub ?? card.data?.patient.public_emergency_enabled ?? false;
  if (em.loading && !em.data) return <Spinner />;
  const e = em.data;
  if (!e) return <ErrorBox error={em.error} />;
  return (
    <div className="stack">
      <Stale at={em.stale} />
      <div className="card critical">
        <div className="card-head"><h2 style={{ color: "var(--red)" }}><Icon name="zap" /> {t("p.em.title")}</h2><Badge tone="red">{e.blood_type || "—"}</Badge></div>
        <dl className="kv">
          <dt>{t("f.name")}</dt><dd>{e.name}</dd>
          <dt>{t("card.number")}</dt><dd className="mono">{formatCard(e.card_number)}</dd>
          <dt>{t("card.born")}</dt><dd>{date(e.birth_date)}</dd>
          <dt>{t("card.blood")}</dt><dd><b>{e.blood_type || "—"}</b></dd>
          <dt>{t("f.emergency_contact")}</dt><dd>{e.emergency_contact.name || "—"} {e.emergency_contact.phone && <a href={`tel:${e.emergency_contact.phone}`}>{e.emergency_contact.phone}</a>}</dd>
        </dl>
      </div>
      <div className="grid">
        <div className="card"><h3>{t("sec.allergy")}</h3>{e.allergies.length ? [...e.allergies].sort(bySeverity).map((r) => <div key={r.id} className="row" style={{ padding: "6px 0" }}><b>{r.data.substance}</b><SeverityBadge s={r.data.severity} /><span className="small muted">{r.data.reaction}</span></div>) : <div className="muted">{t("p.em.no_allergies")}</div>}</div>
        <div className="card"><h3>{t("p.em.conditions")}</h3>{e.conditions.length ? e.conditions.map((r) => <div key={r.id} style={{ padding: "6px 0" }}><b>{r.data.name}</b> {r.code && <Badge tone="blue">{r.code}</Badge>}</div>) : <div className="muted">—</div>}</div>
        <div className="card"><h3>{t("p.em.medications")}</h3>{e.medications.length ? e.medications.map((r) => <div key={r.id} style={{ padding: "6px 0" }}><b>{r.data.name}</b> {r.data.dose}<div className="small muted">{r.data.instructions}</div></div>) : <div className="muted">—</div>}</div>
      </div>
      <div className="card">
        <h3>{t("p.em.qr")}</h3>
        <p className="small">{t("p.em.qr_hint")}</p>
        <Button icon="qr" onClick={() => setQr(true)}>{t("p.em.show_qr")}</Button>
        <label className="check" style={{ marginTop: 16 }}>
          <input type="checkbox" checked={publicOn} onChange={async (ev) => { const v = ev.target.checked; setPub(v); try { await api.updateProfile({ public_emergency_enabled: v }); toast(t("common.saved")); } catch { setPub(!v); toast(t("err.network")); } }} />
          <span>{t("p.em.public")}<br /><span className="small muted">{t("p.em.public_hint")}</span></span>
        </label>
        <p className="tiny muted">{t("p.em.generated", { t: dateTime(e.generated_at) })}</p>
      </div>
      {qr && <ShareQrModal purpose="emergency_view" onClose={() => setQr(false)} />}
    </div>
  );
}

function DoctorsPage() {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const grants = useCached<Grant[]>("grants", () => api.myAccess());
  const [reqs, setReqs] = useState<AccessRequest[]>([]);
  const [log, setLog] = useState<AccessLogEntry[]>([]);
  const [add, setAdd] = useState(false);
  const [qr, setQr] = useState(false);
  const loadMore = () => { api.accessRequests().then(setReqs).catch(() => undefined); api.accessLog().then(setLog).catch(() => undefined); };
  useEffect(loadMore, [api]);
  const live = (grants.data || []).filter((g) => g.live);
  const past = (grants.data || []).filter((g) => !g.live);
  const revoke = async (g: Grant) => { try { await api.revokeAccess(g.id); toast(t("p.access.revoked")); grants.reload(); loadMore(); } catch (e: any) { toast(e?.code || t("err.network")); } };
  const decide = async (r: AccessRequest, ok: boolean) => { await api.decideAccessRequest(r.id, ok); toast(ok ? t("p.access.approved") : t("p.access.denied")); grants.reload(); loadMore(); };
  return (
    <div className="stack">
      <Stale at={grants.stale} />
      {reqs.filter((r) => r.status === "pending").map((r) => (
        <div key={r.id} className="alert info"><Icon name="key" />
          <div style={{ flex: 1 }}><b>{t("p.access.request_from", { name: r.doctor.name })}</b><div className="small">{r.doctor.specialty} · {r.doctor.institution}</div><div className="small">«{r.reason}» · {t(`dur.${r.hours}`, {})}</div></div>
          <div className="row"><Button size="sm" variant="success" onClick={() => decide(r, true)}>{t("p.access.approve")}</Button><Button size="sm" variant="secondary" onClick={() => decide(r, false)}>{t("p.access.deny")}</Button></div>
        </div>
      ))}
      <div className="card">
        <div className="card-head"><h3>{t("p.access.active")}</h3>
          <div className="row"><Button size="sm" variant="secondary" icon="qr" onClick={() => setQr(true)}>{t("p.qr.short")}</Button><Button size="sm" icon="plus" onClick={() => setAdd(true)}>{t("p.access.grant")}</Button></div></div>
        <p className="small muted">{t("p.access.explain")}</p>
        {grants.loading && !grants.data ? <Spinner /> : live.length ? (
          <ul className="list">{live.map((g) => (
            <li key={g.id} className="row between">
              <div><b>{g.grantee?.name}</b> <Badge tone={g.reason === "emergency" ? "red" : "blue"}>{t(`grant.${g.reason}`)}</Badge>
                <div className="small muted">{g.grantee?.type === "doctor" ? `${g.grantee.specialty} · ${g.grantee.institution}` : t("p.access.institution_team")}</div>
                <div className="tiny muted">{g.expires_at ? t("p.access.until", { t: dateTime(g.expires_at) }) : t("p.access.no_expiry")} · {g.sections ? g.sections.map((s) => t(`sec.${s}`)).join(", ") : t("p.access.all_sections")}{g.can_write ? "" : ` · ${t("p.access.read_only")}`}</div>
                {g.justification && <div className="small">«{g.justification}»</div>}</div>
              <Button size="sm" variant="danger" onClick={() => revoke(g)}>{t("p.access.revoke")}</Button>
            </li>))}</ul>
        ) : <Empty>{t("p.access.none")}</Empty>}
      </div>
      <div className="card">
        <h3>{t("p.access.log")}</h3>
        <p className="small muted">{t("p.access.log_hint")}</p>
        {log.length ? <div className="table-wrap"><table className="table"><thead><tr><th>{t("common.when")}</th><th>{t("common.who")}</th><th>{t("common.action")}</th></tr></thead>
          <tbody>{log.slice(0, 30).map((e, i) => <tr key={i}><td className="small">{dateTime(e.at)}</td><td>{e.actor}<div className="tiny muted">{t(`role.${e.role}`)}</div></td><td className="small">{t(`act.${e.action}`)}{e.reason ? <div className="tiny muted">{e.reason}</div> : null}</td></tr>)}</tbody></table></div>
          : <Empty>{t("p.access.log_empty")}</Empty>}
      </div>
      {past.length > 0 && (
        <details className="card"><summary><b>{t("p.access.past")} ({past.length})</b></summary>
          <ul className="list">{past.map((g) => <li key={g.id} className="small">{g.grantee?.name} · {t(`grant.${g.reason}`)} · {g.revoked_at ? t("p.access.revoked_at", { t: dateTime(g.revoked_at) }) : t("p.access.expired_at", { t: dateTime(g.expires_at) })}</li>)}</ul>
        </details>
      )}
      {add && <GrantModal onClose={() => setAdd(false)} onDone={() => { setAdd(false); grants.reload(); }} />}
      {qr && <ShareQrModal onClose={() => setQr(false)} />}
    </div>
  );
}

function GrantModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { api } = useSession();
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [docs, setDocs] = useState<DoctorBrief[]>([]);
  const [pick, setPick] = useState<DoctorBrief | null>(null);
  const [hours, setHours] = useState(72);
  const [secs, setSecs] = useState<Section[]>([]);
  const [write, setWrite] = useState(true);
  const act = useAction();
  useEffect(() => { const h = setTimeout(() => api.doctorsDirectory(q).then(setDocs).catch(() => undefined), 250); return () => clearTimeout(h); }, [q, api]);
  return (
    <Modal title={t("p.access.grant")} onClose={onClose} wide>
      {!pick ? (
        <div className="stack">
          <Field label={t("p.access.find_doctor")} htmlFor="dq"><input id="dq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("p.access.find_placeholder")} /></Field>
          <ul className="list">{docs.map((d) => <li key={d.user_id} className="row between"><div><b>{d.name}</b><div className="small muted">{d.specialty} · {d.institution.name}</div></div><Button size="sm" onClick={() => setPick(d)}>{t("common.choose")}</Button></li>)}</ul>
        </div>
      ) : (
        <div className="stack">
          <div className="alert info"><Icon name="user" /><div><b>{pick.name}</b><div className="small">{pick.specialty} · {pick.institution.name}</div></div></div>
          <Field label={t("p.access.duration")} htmlFor="gh"><select id="gh" className="input" value={hours} onChange={(e) => setHours(+e.target.value)}>{[24, 72, 168, 720, 8760].map((h) => <option key={h} value={h}>{t(`dur.${h}`)}</option>)}</select></Field>
          <div className="field"><label>{t("p.access.sections")}</label>
            <div className="chips">{SECTIONS.map((s) => <button key={s} className="chip" aria-pressed={secs.includes(s)} onClick={() => setSecs(secs.includes(s) ? secs.filter((x) => x !== s) : [...secs, s])}>{t(`sec.${s}`)}</button>)}</div>
            <span className="hint">{secs.length ? t("p.access.only_selected") : t("p.access.all_sections")}</span></div>
          <label className="check"><input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} /><span>{t("p.access.can_write")}</span></label>
          <ErrorBox error={act.error} />
          <div className="row"><Button variant="secondary" onClick={() => setPick(null)}>{t("common.back")}</Button>
            <Button loading={act.busy} onClick={() => act.run(async () => { await api.grantAccess({ doctor_user_id: pick.user_id, hours, sections: secs.length ? secs : null, can_write: write }); toast(t("p.access.granted")); onDone(); })}>{t("p.access.confirm")}</Button></div>
        </div>
      )}
    </Modal>
  );
}

function RemindersPage() {
  const { api, user } = useSession();
  const { t, date } = useI18n();
  const { data, setData, loading, error, stale } = useCached<Reminder[]>("reminders", () => api.reminders());
  const [title, setTitle] = useState(""); const [time, setTime] = useState("08:00"); const [kind, setKind] = useState<Reminder["kind"]>("medication");
  const [err, setErr] = useState<any>(null);
  const list = data || [];
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!title.trim()) return;
    try { const r = await api.createReminder({ title, times: [time], kind }); setData([...list, r]); }
    catch (ex) {
      if (!isNetwork(ex) || !user) { setErr(ex); return; }
      const id = opId();
      await enqueue(user.id, { client_op_id: opId(), kind: "create", entity: "reminder", entity_id: id, payload: { title, times: [time], kind } });
      setData([...list, { id, title, times: [time], kind, active: true, version: 0, start_date: todayIso(), end_date: null }]);
      toast(t("sync.queued"));
    }
    setTitle("");
  };
  const toggle = async (r: Reminder) => {
    const next = { ...r, active: !r.active };
    try { const s = await api.updateReminder(r.id, { active: next.active }); setData(list.map((x) => (x.id === r.id ? s : x))); }
    catch (ex) {
      if (!isNetwork(ex) || !user) { setErr(ex); return; }
      await enqueue(user.id, { client_op_id: opId(), kind: "update", entity: "reminder", entity_id: r.id, base_version: r.version,
        payload: { active: next.active }, base_snapshot: { title: r.title, times: r.times, active: r.active } });
      setData(list.map((x) => (x.id === r.id ? next : x)));
      toast(t("sync.queued"));
    }
  };
  const remove = async (r: Reminder) => {
    try { await api.deleteReminder(r.id); setData(list.filter((x) => x.id !== r.id)); } catch (ex) { setErr(ex); }
  };
  if (loading && !data) return <Spinner />;
  return (
    <div className="stack">
      <Stale at={stale} /><ErrorBox error={error || err} />
      <form className="card form-grid" onSubmit={add}>
        <Field label={t("p.rem.what")} htmlFor="rt"><input id="rt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("p.rem.placeholder")} /></Field>
        <Field label={t("p.rem.kind")} htmlFor="rk"><select id="rk" className="input" value={kind} onChange={(e) => setKind(e.target.value as any)}>{["medication", "vaccination", "appointment", "other"].map((k) => <option key={k} value={k}>{t(`remk.${k}`)}</option>)}</select></Field>
        <Field label={t("p.rem.time")} htmlFor="rtm"><input id="rtm" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <div style={{ alignSelf: "end" }}><Button type="submit" icon="plus">{t("common.add")}</Button></div>
      </form>
      <div className="card">
        {list.length ? <ul className="list">{list.map((r) => (
          <li key={r.id} className="row between">
            <div><Icon name={r.kind === "medication" ? "pill" : r.kind === "vaccination" ? "syringe" : "clock"} size={18} /> <b>{r.title}</b> {r.version === 0 && <Badge tone="amber">{t("sync.pending")}</Badge>}
              <div className="small muted"><span className="mono">{r.times.join(" · ")}</span> · {t(`remk.${r.kind}`)}{r.end_date ? ` · ${t("p.rem.until", { d: date(r.end_date) })}` : ""}</div></div>
            <div className="row">
              <label className="check small"><input type="checkbox" checked={r.active} onChange={() => toggle(r)} aria-label={t("p.rem.active")} />{t("p.rem.active")}</label>
              {r.version > 0 && <Button size="sm" variant="ghost" onClick={() => remove(r)} aria-label={t("common.delete")}><Icon name="x" size={16} /></Button>}
            </div>
          </li>))}</ul> : <Empty>{t("p.no_reminders")}</Empty>}
        <p className="tiny muted">{t("p.rem.note")}</p>
      </div>
    </div>
  );
}

function AppointmentsPage() {
  const { api, user } = useSession();
  const { t, lang, date } = useI18n();
  const { data, setData, loading, error, stale } = useCached<Appointment[]>("appointments", () => api.appointments(lang), [lang]);
  const [open, setOpen] = useState(false);
  if (loading && !data) return <Spinner />;
  const cancel = async (a: Appointment) => { try { await api.cancelAppointment(a.id); setData((data || []).map((x) => (x.id === a.id ? { ...x, status: "cancelled" } : x))); } catch (e: any) { toast(e?.code || t("err.network")); } };
  const tone = (s: string) => (s === "confirmed" ? "green" : s === "requested" ? "amber" : s === "cancelled" ? "red" : "");
  return (
    <div className="stack">
      <Stale at={stale} /><ErrorBox error={error} />
      <div className="row between"><p className="muted" style={{ margin: 0 }}>{t("p.appt.explain")}</p><Button icon="plus" onClick={() => setOpen(true)}>{t("p.appt.new")}</Button></div>
      <div className="card">
        {(data || []).length ? <ul className="list">{data!.map((a) => (
          <li key={a.id} className="row between">
            <div><b>{date(a.preferred_date)} {a.preferred_time}</b> <Badge tone={tone(a.status) as any}>{t(`appt.${a.status}`)}</Badge>
              <div>{a.institution.name}{a.doctor ? ` · ${a.doctor.name}` : ""}</div><div className="small muted">{a.reason}</div></div>
            {["requested", "confirmed"].includes(a.status) && a.version > 0 && <Button size="sm" variant="secondary" onClick={() => cancel(a)}>{t("common.cancel")}</Button>}
          </li>))}</ul> : <Empty>{t("p.appt.none")}</Empty>}
      </div>
      {open && <NewAppointment onClose={() => setOpen(false)} onDone={(a) => { setOpen(false); setData([a, ...(data || [])]); }} uid={user?.id} />}
    </div>
  );
}

function NewAppointment({ onClose, onDone, uid }: { onClose: () => void; onDone: (a: Appointment) => void; uid?: number }) {
  const { api } = useSession();
  const { t } = useI18n();
  const [insts, setInsts] = useState<Institution[]>([]);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ institution_id: 0, preferred_date: "", preferred_time: "", reason: "", specialty: "" });
  const act = useAction();
  useEffect(() => { const h = setTimeout(() => api.institutions(q).then(setInsts).catch(() => undefined), 250); return () => clearTimeout(h); }, [q, api]);
  const submit = () => act.run(async () => {
    try { onDone(await api.createAppointment(f)); toast(t("p.appt.sent")); }
    catch (e) {
      if (!isNetwork(e) || !uid) throw e;
      await enqueue(uid, { client_op_id: opId(), kind: "create", entity: "appointment", payload: f });
      const inst = insts.find((i) => i.id === f.institution_id);
      onDone({ id: opId(), status: "requested", preferred_date: f.preferred_date, preferred_time: f.preferred_time, reason: f.reason, specialty: f.specialty,
        institution: { id: f.institution_id, name: inst?.name || "" }, doctor: null, patient: { id: 0, name: "", card_number: "" }, created_at: new Date().toISOString(), version: 0 });
      toast(t("sync.queued"));
    }
  });
  return (
    <Modal title={t("p.appt.new")} onClose={onClose} wide>
      <div className="stack">
        <Field label={t("p.appt.institution")} htmlFor="iq"><input id="iq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} /></Field>
        <div className="chips">{insts.filter((i) => i.accepts_online_appointments).map((i) => <button key={i.id} className="chip" aria-pressed={f.institution_id === i.id} onClick={() => setF({ ...f, institution_id: i.id })}>{i.name}</button>)}</div>
        <div className="form-grid">
          <Field label={t("p.appt.date")} htmlFor="ad"><input id="ad" type="date" className="input" min={todayIso()} value={f.preferred_date} onChange={(e) => setF({ ...f, preferred_date: e.target.value })} /></Field>
          <Field label={t("p.appt.time")} htmlFor="at"><input id="at" type="time" className="input" value={f.preferred_time} onChange={(e) => setF({ ...f, preferred_time: e.target.value })} /></Field>
          <Field label={t("p.appt.specialty")} htmlFor="as"><input id="as" className="input" value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })} /></Field>
        </div>
        <Field label={t("p.appt.reason")} htmlFor="ar"><textarea id="ar" className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <ErrorBox error={act.error} />
        <Button loading={act.busy} disabled={!f.institution_id || !f.preferred_date || !f.reason.trim()} onClick={submit}>{t("p.appt.send")}</Button>
      </div>
    </Modal>
  );
}

function PatientSettings() {
  const { api, user } = useSession();
  const { t } = useI18n();
  const card = useCard();
  const [f, setF] = useState<Record<string, string> | null>(null);
  const act = useAction();
  useEffect(() => { if (card.data && !f) { const p = card.data.patient; setF({ address: p.address, email: p.email, emergency_contact_name: p.emergency_contact_name, emergency_contact_phone: p.emergency_contact_phone }); } }, [card.data]); // eslint-disable-line
  return (
    <SettingsPage>
      {user?.identity_status === "verified" && f && (
        <div className="card">
          <h3>{t("settings.profile")}</h3>
          <div className="form-grid">
            {(["address", "email", "emergency_contact_name", "emergency_contact_phone"] as const).map((k) => (
              <Field key={k} label={t(`f.${k}`)} htmlFor={k}><input id={k} className="input" value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
            ))}
          </div>
          <ErrorBox error={act.error} />
          <Button style={{ marginTop: 12 }} loading={act.busy} onClick={() => act.run(async () => { await api.updateProfile(f); toast(t("common.saved")); card.reload(); })}>{t("common.save")}</Button>
          <p className="tiny muted" style={{ marginTop: 10 }}>{t("settings.profile_hint")}</p>
        </div>
      )}
    </SettingsPage>
  );
}

function PrintCard() {
  const { t, dateTime, date } = useI18n();
  const { data, loading } = useCard();
  const ordered = useMemo(() => SECTIONS, []);
  if (loading && !data) return <Spinner />;
  if (!data) return null;
  const p = data.patient;
  return (
    <div className="stack">
      <div className="row no-print"><Button icon="printer" onClick={() => printPage("TJ MEDICAL")}>{t("p.print.button")}</Button><span className="small muted">{t("p.print.hint")}</span></div>
      <div className="card">
        <h2>TJ MEDICAL · {t("card.title")}</h2>
        <dl className="kv"><dt>{t("f.name")}</dt><dd>{[p.last_name, p.first_name, p.patronymic].join(" ")}</dd><dt>{t("card.number")}</dt><dd className="mono">{formatCard(p.card_number)}</dd>
          <dt>{t("card.born")}</dt><dd>{date(p.birth_date)}</dd><dt>{t("card.blood")}</dt><dd>{p.blood_type || "—"}</dd><dt>{t("p.print.generated")}</dt><dd>{dateTime(new Date().toISOString())}</dd></dl>
      </div>
      {ordered.map((s) => (
        <div className="card" key={s}><h3>{t(`sec.${s}`)}</h3><SectionList records={data.records.filter((r) => r.status !== "entered_in_error")} section={s} emptyText={t("p.no_records")} /></div>
      ))}
    </div>
  );
}
