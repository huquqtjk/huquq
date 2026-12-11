"use client";
import React, { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { AppShell, NavItem } from "../components/Layout";
import { formatCard, SectionList, SeverityBadge } from "../components/Medical";
import { Badge, Button, Empty, ErrorBox, Field, Modal, Spinner, Tabs, toast, useAction, useErr } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { Link, match, useNav } from "../lib/nav";
import { enqueue, flush, opId } from "../lib/offline";
import { useSession } from "../lib/session";
import type { Appointment, Card, Emergency, MedRecord, PatientBrief, Section } from "../lib/types";
import { ApiError, SECTIONS } from "../lib/types";
import { NotificationsPage, SettingsPage } from "./Common";

export function DoctorApp() {
  const { t } = useI18n();
  const { path } = useNav();
  const { api, user, online } = useSession();
  useEffect(() => { if (online && user) flush(api, user.id).catch(() => undefined); }, [online, user, api]);
  const items: NavItem[] = [
    { to: "/doctor", label: t("d.nav.patients"), icon: "users" },
    { to: "/doctor/scan", label: t("d.nav.scan"), icon: "qr" },
    { to: "/doctor/appointments", label: t("d.nav.appointments"), icon: "calendar" },
    { to: "/doctor/notifications", label: t("nav.notifications"), icon: "bell" },
    { to: "/doctor/settings", label: t("nav.settings"), icon: "settings" },
  ];
  let title = t("d.nav.patients"), body: React.ReactNode, m;
  if (!user?.doctor?.license_valid && !["/doctor/settings", "/doctor/notifications"].includes(path)) body = <div className="alert danger"><Icon name="alert" />{t("d.license_invalid")}</div>;
  else if (path === "/doctor") body = <PatientsPage />;
  else if ((m = match("/doctor/patient/:id", path))) { title = t("d.card_title"); body = <PatientCardPage id={Number(m.id)} />; }
  else if (path === "/doctor/scan") { title = t("d.nav.scan"); body = <ScanPage />; }
  else if (path === "/doctor/appointments") { title = t("d.nav.appointments"); body = <DoctorAppointments />; }
  else if (path === "/doctor/notifications") { title = t("nav.notifications"); body = <NotificationsPage />; }
  else if (path === "/doctor/settings") { title = t("nav.settings"); body = <SettingsPage />; }
  else body = <Empty>{t("common.not_found")}</Empty>;
  return <AppShell title={title} items={items} primary={["/doctor", "/doctor/scan", "/doctor/appointments", "/doctor/notifications"]}>{body}</AppShell>;
}

function PatientsPage() {
  const { api, user } = useSession();
  const { t, date } = useI18n();
  const { go } = useNav();
  const [mine, setMine] = useState<PatientBrief[] | null>(null);
  const [q, setQ] = useState(""); const [bd, setBd] = useState("");
  const [res, setRes] = useState<PatientBrief[] | null>(null);
  const act = useAction();
  useEffect(() => { api.doctorPatients().then(setMine).catch(() => setMine([])); }, [api]);
  return (
    <div className="stack">
      <div className="card">
        <h3>{t("d.welcome", { name: user?.first_name || "" })}</h3>
        <p className="small muted">{user?.doctor?.specialty} · {user?.doctor?.institution.name}</p>
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); act.run(async () => setRes(await api.doctorSearch(q, bd))); }}>
          <Field label={t("d.search.q")} hint={t("d.search.hint")} htmlFor="sq"><input id="sq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="TJM 0000 0000 0000" /></Field>
          <Field label={t("d.search.bd")} htmlFor="sbd"><input id="sbd" type="date" className="input" value={bd} onChange={(e) => setBd(e.target.value)} /></Field>
          <div style={{ alignSelf: "center" }}><Button type="submit" icon="search" loading={act.busy}>{t("common.search")}</Button></div>
        </form>
        <ErrorBox error={act.error} />
        {res && (res.length ? <ul className="list">{res.map((p) => (
          <li key={p.id} className="row between"><div><b>{p.name}</b><div className="small muted">{date(p.birth_date)} · {p.card_masked}</div></div>
            <Button size="sm" onClick={() => go(`/doctor/patient/${p.id}`)}>{t("d.open")}</Button></li>))}</ul> : <Empty>{t("d.search.none")}</Empty>)}
        <p className="tiny muted"><Icon name="lock" size={14} /> {t("d.search.privacy")}</p>
      </div>
      <div className="card">
        <h3>{t("d.my_patients")}</h3>
        {!mine ? <Spinner /> : mine.length ? <ul className="list">{mine.map((p) => (
          <li key={p.id}><Link to={`/doctor/patient/${p.id}`} className="row between" style={{ color: "inherit" }}>
            <div><b>{p.name}</b><div className="small muted">{date(p.birth_date)} · {formatCard(p.card_number)}</div></div>
            <div className="row"><Badge tone={p.grant?.reason === "emergency" ? "red" : "blue"}>{t(`grant.${p.grant?.reason}`)}</Badge>{p.grant?.expires_at && <span className="tiny muted">{t("d.until", { d: date(p.grant.expires_at) })}</span>}</div>
          </Link></li>))}</ul> : <Empty>{t("d.no_patients")}</Empty>}
      </div>
    </div>
  );
}

function PatientCardPage({ id }: { id: number }) {
  const { api } = useSession();
  const { t, lang, date } = useI18n();
  const [card, setCard] = useState<Card | null>(null);
  const [err, setErr] = useState<any>(null);
  const [tab, setTab] = useState<Section>("allergy");
  const [add, setAdd] = useState<Section | null>(null);
  const [edit, setEdit] = useState<MedRecord | null>(null);
  const [upload, setUpload] = useState(false);
  const load = () => { setErr(null); api.patientCard(id, lang).then((c) => { setCard(c); if (!c.access.sections.includes(tab)) setTab(c.access.sections[0]); }).catch(setErr); };
  useEffect(load, [id, lang]); // eslint-disable-line
  if (err instanceof ApiError && err.code === "no_access") return <NoAccess id={id} info={err.body} onGranted={load} />;
  if (err) return <ErrorBox error={err} />;
  if (!card) return <Spinner />;
  const p = card.patient;
  const critical = card.records.filter((r) => r.section === "allergy" && ["high", "critical"].includes(r.data.severity));
  const can = (s: Section) => card.access.writable.includes(s);
  return (
    <div className="stack">
      <div className="card">
        <div className="card-head">
          <div><h2 style={{ margin: 0 }}>{[p.last_name, p.first_name, p.patronymic].join(" ")}</h2>
            <div className="small muted">{t(`sex.${p.sex}`)} · {date(p.birth_date)} · <span className="mono">{formatCard(p.card_number)}</span> · {t("card.blood")}: <b>{p.blood_type || "—"}</b></div></div>
          <Badge tone={card.access.reason.includes("emergency") ? "red" : "blue"}>{t("d.access_via")}: {card.access.reason.replace("grant:", "").split("+").map((r) => t(`grant.${r}`)).join(", ")}</Badge>
        </div>
        {critical.length > 0 && <div className="alert danger"><Icon name="alert" /><div><b>{t("p.critical_allergies")}:</b> {critical.map((r) => r.data.substance).join(", ")}</div></div>}
        {card.access.reason.includes("emergency") && <div className="alert warn" style={{ marginTop: 8 }}><Icon name="zap" />{t("d.emergency_scope")}</div>}
      </div>
      <div className="card">
        <Tabs tabs={SECTIONS.filter((s) => card.access.sections.includes(s)).map((s) => ({ id: s, label: `${t(`sec.${s}`)} (${card.records.filter((r) => r.section === s).length})` }))} value={tab} onChange={setTab} />
        <div className="row" style={{ marginBottom: 10 }}>
          {can(tab) && tab !== "document" && <Button size="sm" icon="plus" onClick={() => setAdd(tab)}>{t("d.add_in", { s: t(`sec.${tab}`) })}</Button>}
          {can("visit") && tab !== "visit" && <Button size="sm" variant="secondary" icon="stetho" onClick={() => setAdd("visit")}>{t("d.add_visit")}</Button>}
          {can("document") && <Button size="sm" variant="secondary" icon="file" onClick={() => setUpload(true)}>{t("d.upload")}</Button>}
        </div>
        <SectionList records={card.records} section={tab} emptyText={t("p.no_records")} onEdit={can(tab) ? setEdit : undefined} />
      </div>
      {add && <RecordForm patientId={id} section={add} onClose={() => setAdd(null)} onDone={() => { setAdd(null); load(); }} />}
      {edit && <RecordForm patientId={id} section={edit.section} existing={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />}
      {upload && <UploadModal patientId={id} onClose={() => setUpload(false)} onDone={() => { setUpload(false); load(); }} />}
    </div>
  );
}

function NoAccess({ id, info, onGranted }: { id: number; info: any; onGranted: () => void }) {
  const { api } = useSession();
  const { t } = useI18n();
  const [reason, setReason] = useState(""); const [just, setJust] = useState("");
  const [mode, setMode] = useState<"request" | "emergency">("request");
  const act = useAction();
  const p = info?.patient as PatientBrief | undefined;
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="alert warn"><Icon name="lock" /><div><b>{t("d.no_access")}</b><div className="small">{p?.name} · {p?.card_masked} · {t(`reason.${info?.reason}`)}</div></div></div>
      <div className="card">
        <Tabs value={mode} onChange={setMode} tabs={[{ id: "request", label: t("d.request_access") }, { id: "emergency", label: t("d.emergency_access") }]} />
        {mode === "request" ? (
          <div className="stack">
            <p className="small">{t("d.request_hint")}</p>
            <Field label={t("d.reason")} htmlFor="rr"><input id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <ErrorBox error={act.error} />
            <Button loading={act.busy} disabled={reason.trim().length < 5} onClick={() => act.run(async () => { await api.requestAccess(id, reason, 72); toast(t("d.request_sent")); })}>{t("d.send_request")}</Button>
          </div>
        ) : (
          <div className="stack">
            <div className="alert danger"><Icon name="zap" /><div>{t("d.emergency_warning")}</div></div>
            <Field label={t("d.justification")} hint={t("d.justification_hint")} htmlFor="ej"><textarea id="ej" className="input" value={just} onChange={(e) => setJust(e.target.value)} /></Field>
            <ErrorBox error={act.error} />
            <Button variant="danger" loading={act.busy} disabled={just.trim().length < 15} onClick={() => act.run(async () => { await api.emergencyAccess(id, just); toast(t("d.emergency_granted")); onGranted(); })}>{t("d.open_emergency")}</Button>
          </div>
        )}
      </div>
    </div>
  );
}

const FIELDS: Record<Section, [string, "text" | "date" | "textarea" | "select" | "check" | "times", string[]?][]> = {
  allergy: [["substance", "text"], ["category", "select", ["drug", "food", "other"]], ["severity", "select", ["low", "moderate", "high", "critical"]], ["reaction", "text"], ["doctor_comment", "textarea"]],
  condition: [["name", "text"], ["status", "select", ["active", "resolved"]], ["chronic", "check"], ["onset", "date"], ["notes", "textarea"]],
  medication: [["name", "text"], ["dose", "text"], ["instructions", "textarea"], ["start", "date"], ["end", "date"], ["times", "times"]],
  vaccination: [["vaccine", "text"], ["dose", "text"], ["date", "date"], ["lot", "text"], ["next_due", "date"]],
  diagnostic: [["modality", "select", ["us", "xray", "ct", "mri", "ecg", "other"]], ["body_site", "text"], ["date", "date"], ["conclusion", "textarea"], ["dicom_study_uid", "text"]],
  visit: [["date", "date"], ["reason", "text"], ["diagnosis", "text"], ["recommendations", "textarea"], ["treatment", "textarea"]],
  surgery: [["procedure", "text"], ["date", "date"], ["institution_name", "text"], ["notes", "textarea"]],
  hospitalization: [["reason", "text"], ["admitted", "date"], ["discharged", "date"], ["department", "text"]],
  lab_result: [["group", "select", ["cbc", "urine", "biochem", "other"]], ["lab_name", "text"], ["date", "date"]],
  document: [["title", "text"], ["doc_type", "text"]],
};

function Icd10Picker({ value, onChange }: { value: string; onChange: (code: string, title: string) => void }) {
  const { api } = useSession();
  const { t } = useI18n();
  const [q, setQ] = useState(value);
  const [opts, setOpts] = useState<{ code: string; title: string }[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const h = setTimeout(() => api.icd10(q).then(setOpts).catch(() => undefined), 200); return () => clearTimeout(h); }, [q, open, api]);
  return (
    <Field label={t("f.icd10")} hint={t("d.icd10_hint")} htmlFor="icd">
      <input id="icd" className="input" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); onChange(e.target.value.toUpperCase(), ""); setOpen(true); }} autoComplete="off" />
      {open && opts.length > 0 && (
        <div className="card flat pad-sm" style={{ maxHeight: 180, overflow: "auto" }}>
          {opts.map((o) => <button key={o.code} type="button" className="btn ghost sm" style={{ display: "flex", width: "100%", justifyContent: "flex-start" }}
            onClick={() => { setQ(o.code); onChange(o.code, o.title); setOpen(false); }}><b>{o.code}</b>&nbsp;{o.title}</button>)}
        </div>
      )}
    </Field>
  );
}

function RecordForm({ patientId, section, existing, onClose, onDone }: { patientId: number; section: Section; existing?: MedRecord; onClose: () => void; onDone: () => void }) {
  const { api, user } = useSession();
  const { t } = useI18n();
  const today = new Date().toISOString().slice(0, 10);
  const [d, setD] = useState<Record<string, any>>(() => existing ? { ...existing.data } : {
    status: "active", category: "drug", severity: "moderate", modality: "ecg", group: "cbc", date: today, start: today,
    ...(section === "lab_result" ? { items: [{ name: "", value: "", unit: "", ref_low: "", ref_high: "" }] } : {}),
  });
  const [code, setCode] = useState<string>(existing?.code || "");
  const [reason, setReason] = useState("");
  const [withdraw, setWithdraw] = useState(false);
  const act = useAction();
  const set = (k: string, v: any) => setD((x) => ({ ...x, [k]: v }));
  const save = () => act.run(async () => {
    const data = { ...d, ...(section === "visit" && code ? { icd10: code } : {}) };
    try {
      if (existing && withdraw) await api.withdrawRecord(existing.id, reason);
      else if (existing) await api.correctRecord(existing.id, { data, reason, base_version: existing.version, code: section === "condition" ? code || null : undefined });
      else await api.addRecord(patientId, { section, data, code: section === "condition" || section === "visit" ? code || null : null });
      toast(t("d.saved_signed"));
      onDone();
    } catch (e: any) {
      if (e && !e.status && user && !existing) { // offline: queue and sign on the server when back online
        await enqueue(user.id, { client_op_id: opId(), kind: "create", entity: "record", payload: { patient_id: patientId, section, data, code: code || null } });
        toast(t("sync.queued")); onDone(); return;
      }
      throw e;
    }
  });
  return (
    <Modal title={existing ? t("rec.correct") : t("d.add_in", { s: t(`sec.${section}`) })} onClose={onClose} wide>
      <div className="stack">
        {existing && <label className="check"><input type="checkbox" checked={withdraw} onChange={(e) => setWithdraw(e.target.checked)} /><span>{t("d.withdraw")}<br /><span className="small muted">{t("d.withdraw_hint")}</span></span></label>}
        {!withdraw && <div className="form-grid">
          {FIELDS[section].map(([k, type, opts]) => (
            <Field key={k} label={t(`f.${k}`)} htmlFor={`f-${k}`}>
              {type === "select" ? <select id={`f-${k}`} className="input" value={d[k] || ""} onChange={(e) => set(k, e.target.value)}>{opts!.map((o) => <option key={o} value={o}>{t(`${k === "severity" ? "sev" : k === "category" ? "alcat" : k === "status" ? "cstat" : k === "modality" ? "mod" : "lab"}.${o}`)}</option>)}</select>
                : type === "textarea" ? <textarea id={`f-${k}`} className="input" value={d[k] || ""} onChange={(e) => set(k, e.target.value)} />
                : type === "check" ? <input id={`f-${k}`} type="checkbox" checked={!!d[k]} onChange={(e) => set(k, e.target.checked)} style={{ width: 22, height: 22 }} />
                : type === "times" ? <input id={`f-${k}`} className="input" placeholder="08:00, 20:00" value={(d[k] || []).join(", ")} onChange={(e) => set(k, e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
                : <input id={`f-${k}`} className="input" type={type} value={d[k] || ""} onChange={(e) => set(k, e.target.value)} />}
            </Field>
          ))}
          {(section === "condition" || section === "visit") && <Icd10Picker value={code} onChange={(c, title) => { setCode(c); if (title && section === "condition" && !d.name) set("name", title); if (title && section === "visit" && !d.diagnosis) set("diagnosis", title); }} />}
        </div>}
        {!withdraw && section === "lab_result" && (
          <div className="stack tight">
            <b>{t("f.items")}</b>
            {(d.items || []).map((it: any, i: number) => (
              <div key={i} className="form-grid">
                {["name", "value", "unit", "ref_low", "ref_high"].map((k) => <input key={k} className="input" aria-label={t(`f.${k === "name" ? "test" : k}`)} placeholder={t(`f.${k === "name" ? "test" : k}`)} value={it[k] ?? ""}
                  onChange={(e) => set("items", d.items.map((x: any, j: number) => (j === i ? { ...x, [k]: e.target.value } : x)))} />)}
              </div>
            ))}
            <Button size="sm" variant="secondary" icon="plus" onClick={() => set("items", [...(d.items || []), { name: "", value: "", unit: "", ref_low: "", ref_high: "" }])}>{t("f.add_item")}</Button>
          </div>
        )}
        {existing && <Field label={t("rec.reason")} hint={t("d.reason_hint")} htmlFor="cr"><input id="cr" className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
        <div className="alert info small"><Icon name="shield" size={18} />{t("d.sign_note")}</div>
        <ErrorBox error={act.error} />
        <Button loading={act.busy} variant={withdraw ? "danger" : "primary"} onClick={save}>{existing ? (withdraw ? t("d.withdraw_btn") : t("d.save_version")) : t("d.save_sign")}</Button>
      </div>
    </Modal>
  );
}

function UploadModal({ patientId, onClose, onDone }: { patientId: number; onClose: () => void; onDone: () => void }) {
  const { api } = useSession();
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const act = useAction();
  return (
    <Modal title={t("d.upload")} onClose={onClose}>
      <div className="stack">
        <Field label={t("f.title")} htmlFor="ut"><input id="ut" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label={t("d.file")} hint={t("d.file_hint")} htmlFor="uf"><input id="uf" className="input" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
        <ErrorBox error={act.error} />
        <Button loading={act.busy} disabled={!file} onClick={() => act.run(async () => { await api.uploadAttachment(patientId, file!, title); toast(t("d.saved_signed")); onDone(); })}>{t("d.upload")}</Button>
      </div>
    </Modal>
  );
}

function ScanPage() {
  const { api } = useSession();
  const { t, date } = useI18n();
  const { go, path } = useNav();
  const err = useErr();
  const [token, setToken] = useState(() => (path.includes("?token=") ? decodeURIComponent(path.split("?token=")[1]) : ""));
  const [em, setEm] = useState<Emergency | null>(null);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const act = useAction();
  const redeem = (tk: string) => act.run(async () => {
    const r = await api.redeem(tk);
    if (r.purpose === "emergency_view" && r.emergency) setEm(r.emergency);
    else if (r.patient) { toast(t("d.qr_ok")); go(`/doctor/patient/${r.patient.id}`); }
  });
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null, stop = false;
    const BD = (window as any).BarcodeDetector;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
        const det = new BD({ formats: ["qr_code"] });
        while (!stop) {
          const codes = video.current ? await det.detect(video.current) : [];
          if (codes.length) { setCamera(false); setToken(codes[0].rawValue); redeem(codes[0].rawValue); break; }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch { setCamera(false); toast(t("d.camera_error")); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((tr) => tr.stop()); };
  }, [camera]); // eslint-disable-line
  const hasDetector = typeof window !== "undefined" && "BarcodeDetector" in window;
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="card stack">
        <p className="small">{t("d.scan_hint")}</p>
        {hasDetector && <Button variant="secondary" icon="qr" onClick={() => setCamera(!camera)}>{camera ? t("common.cancel") : t("d.scan_camera")}</Button>}
        {camera && <video ref={video} style={{ width: "100%", borderRadius: 12, background: "#000" }} muted playsInline />}
        <form className="row" onSubmit={(e) => { e.preventDefault(); redeem(token); }}>
          <input className="input" style={{ flex: 1, minWidth: 200 }} aria-label={t("d.token")} placeholder={t("d.token")} value={token} onChange={(e) => setToken(e.target.value)} />
          <Button type="submit" loading={act.busy} disabled={!token.trim()}>{t("d.open")}</Button>
        </form>
        {act.error && <div className="alert danger"><Icon name="alert" />{err(act.error)}</div>}
      </div>
      {em && (
        <div className="card critical">
          <h3 style={{ color: "var(--red)" }}><Icon name="zap" /> {t("p.em.title")} — {em.name}</h3>
          <dl className="kv"><dt>{t("card.blood")}</dt><dd><b>{em.blood_type || "—"}</b></dd><dt>{t("card.born")}</dt><dd>{date(em.birth_date)}</dd>
            <dt>{t("f.emergency_contact")}</dt><dd>{em.emergency_contact.name} {em.emergency_contact.phone}</dd></dl>
          <h4>{t("sec.allergy")}</h4>{em.allergies.map((r) => <div key={r.id} className="row"><b>{r.data.substance}</b><SeverityBadge s={r.data.severity} /></div>)}
          <h4>{t("p.em.conditions")}</h4>{em.conditions.map((r) => <div key={r.id}>{r.data.name} {r.code}</div>)}
          <h4>{t("p.em.medications")}</h4>{em.medications.map((r) => <div key={r.id}>{r.data.name} {r.data.dose}</div>)}
        </div>
      )}
    </div>
  );
}

function DoctorAppointments() {
  const { api } = useSession();
  const { t, lang, date } = useI18n();
  const [rows, setRows] = useState<Appointment[] | null>(null);
  useEffect(() => { api.doctorAppointments(lang).then(setRows).catch(() => setRows([])); }, [api, lang]);
  if (!rows) return <Spinner />;
  return (
    <div className="card">
      {rows.length ? <ul className="list">{rows.map((a) => (
        <li key={a.id} className="row between"><div><b>{date(a.preferred_date)} {a.preferred_time}</b> <Badge tone={a.status === "confirmed" ? "green" : "amber"}>{t(`appt.${a.status}`)}</Badge>
          <div>{a.patient.name} <span className="muted small">· {formatCard(a.patient.card_number)}</span></div><div className="small muted">{a.reason}</div></div>
          <Link className="btn secondary sm" to={`/doctor/patient/${a.patient.id}`}>{t("d.open")}</Link></li>))}</ul> : <Empty>{t("p.appt.none")}</Empty>}
    </div>
  );
}

