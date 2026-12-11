"use client";
import React, { useMemo, useState } from "react";
import { useI18n } from "../lib/i18n";
import { encodeQr, qrPath } from "../lib/qr";
import { useSession } from "../lib/session";
import type { MedRecord, Patient, Section } from "../lib/types";
import { Icon } from "./Icon";
import { Badge, ErrorBox, Logo, Modal, Spinner } from "./ui";

export const SECTION_ICON: Record<Section, string> = {
  allergy: "alert", condition: "heart", medication: "pill", lab_result: "flask", vaccination: "syringe",
  diagnostic: "scan", visit: "stetho", surgery: "scissors", hospitalization: "bed", document: "file",
};

export function formatCard(n: string) { return n && n.length === 15 ? `${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7, 11)} ${n.slice(11)}` : n; }

export function MedCard({ patient, onQr }: { patient: Patient; onQr?: () => void }) {
  const { t, date } = useI18n();
  return (
    <div className="medcard" aria-label={t("card.title")}>
      <div className="top">
        <Logo size={38} />
        <div><div className="title">TJ MEDICAL</div><div className="sub">{t("card.title")}</div></div>
        <span className="spacer" />
        {onQr && <button className="btn outline-white sm" onClick={onQr}><Icon name="qr" size={18} />QR</button>}
      </div>
      <div className="name">{[patient.last_name, patient.first_name, patient.patronymic].filter(Boolean).join(" ")}</div>
      <div className="num" aria-label={t("card.number")}>{formatCard(patient.card_number)}</div>
      <div className="meta">
        <div>{t("card.born")}<b>{date(patient.birth_date)}</b></div>
        <div>{t("card.blood")}<b>{patient.blood_type || "—"}</b></div>
        <div>{t("card.institution")}<b>{patient.primary_institution?.name || "—"}</b></div>
      </div>
      <div className="stripe" />
    </div>
  );
}

export function QrCode({ text, size = 220, label }: { text: string; size?: number; label: string }) {
  const { path, dim } = useMemo(() => qrPath(encodeQr(text)), [text]);
  return (
    <div className="qrbox">
      <svg width={size} height={size} viewBox={`0 0 ${dim} ${dim}`} role="img" aria-label={label} shapeRendering="crispEdges" data-qr={text}>
        <rect width={dim} height={dim} fill="#fff" />
        <path d={path} fill="#0b2a4a" />
      </svg>
    </div>
  );
}

export function SeverityBadge({ s }: { s: string }) {
  const { t } = useI18n();
  const tone = s === "critical" || s === "high" ? "red" : s === "moderate" ? "amber" : "";
  return <Badge tone={tone as any}>{t(`sev.${s}`)}</Badge>;
}

export function recordDate(r: MedRecord) {
  const d = r.data;
  return d.date || d.start || d.onset || d.admitted || r.effective_date || r.created_at?.slice(0, 10);
}

function Body({ r }: { r: MedRecord }) {
  const { t, date } = useI18n();
  const d = r.data;
  switch (r.section) {
    case "allergy":
      return <><div className="row"><span className="t">{d.substance}</span><SeverityBadge s={d.severity} /><Badge>{t(`alcat.${d.category}`)}</Badge></div>
        {d.reaction && <div>{t("f.reaction")}: {d.reaction}</div>}{d.doctor_comment && <div className="muted small">{t("f.doctor_comment")}: {d.doctor_comment}</div>}</>;
    case "condition":
      return <><div className="row"><span className="t">{d.name}</span>{r.code && <Badge tone="blue">{r.code}</Badge>}
        <Badge tone={d.status === "active" ? "amber" : "green"}>{t(`cstat.${d.status}`)}</Badge>{d.chronic && <Badge tone="navy">{t("f.chronic")}</Badge>}</div>
        {d.notes && <div className="muted small">{d.notes}</div>}</>;
    case "medication":
      return <><div className="t">{d.name} · {d.dose}</div><div>{d.instructions}</div>
        <div className="muted small">{date(d.start)} — {d.end ? date(d.end) : t("f.ongoing")}{Array.isArray(d.times) && d.times.length ? ` · ⏰ ${d.times.join(", ")}` : ""}</div></>;
    case "lab_result":
      return <><div className="t">{t(`lab.${d.group}`)} · {d.lab_name}</div>
        <div className="table-wrap"><table className="table lab"><thead><tr><th>{t("f.test")}</th><th>{t("f.result")}</th><th>{t("f.reference")}</th></tr></thead>
          <tbody>{(d.items || []).map((it: any, i: number) => (
            <tr key={i}><td>{it.name}</td><td className={it.flag || ""}>{it.value} {it.unit}{it.flag === "H" ? " ↑" : it.flag === "L" ? " ↓" : ""}</td>
              <td className="muted">{it.ref_low !== "" && it.ref_low != null ? it.ref_low : ""}{(it.ref_low !== "" && it.ref_low != null) || (it.ref_high !== "" && it.ref_high != null) ? " – " : ""}{it.ref_high !== "" && it.ref_high != null ? it.ref_high : ""}</td></tr>
          ))}</tbody></table></div></>;
    case "vaccination":
      return <><div className="t">{d.vaccine}</div><div className="muted small">{t("f.dose")}: {d.dose}{d.lot ? ` · ${t("f.lot")}: ${d.lot}` : ""}{d.next_due ? ` · ${t("f.next_due")}: ${date(d.next_due)}` : ""}</div></>;
    case "diagnostic":
      return <><div className="row"><Badge tone="blue">{t(`mod.${d.modality}`)}</Badge>{d.body_site && <span className="t">{d.body_site}</span>}</div><div>{d.conclusion}</div></>;
    case "visit":
      return <><div className="t">{d.reason}</div>{d.diagnosis && <div>{t("f.diagnosis")}: {d.diagnosis}{d.icd10 ? ` (${d.icd10})` : ""}</div>}
        {d.recommendations && <div className="small">{t("f.recommendations")}: {d.recommendations}</div>}{d.treatment && <div className="small">{t("f.treatment")}: {d.treatment}</div>}</>;
    case "surgery":
      return <><div className="t">{d.procedure}</div>{d.institution_name && <div className="small muted">{d.institution_name}</div>}{d.notes && <div className="small">{d.notes}</div>}</>;
    case "hospitalization":
      return <><div className="t">{d.reason}</div><div className="small muted">{date(d.admitted)} — {d.discharged ? date(d.discharged) : "…"}{d.department ? ` · ${d.department}` : ""}</div></>;
    case "document":
      return <><div className="row"><Icon name="file" size={18} /><span className="t">{d.title}</span></div>{d.size ? <div className="tiny muted">{d.mime} · {Math.round(d.size / 1024)} KB</div> : null}</>;
  }
  return null;
}

export function RecordItem({ r, onEdit }: { r: MedRecord; onEdit?: (r: MedRecord) => void }) {
  const { t, date, dateTime } = useI18n();
  const [hist, setHist] = useState(false);
  return (
    <div className={`rec ${r.status === "entered_in_error" ? "err" : ""}`} data-section={r.section}>
      <div className="h">
        <span className="small muted">{date(recordDate(r))}</span>
        <span className="row" style={{ gap: 6 }}>
          {r.status === "entered_in_error" && <Badge tone="red">{t("rec.entered_in_error")}</Badge>}
          {r.version > 1 && <Badge tone="amber">{t("rec.version", { v: r.version })}</Badge>}
          {r.signature?.content_hash && <span title={`${r.signature.alg} · ${r.signature.content_hash?.slice(0, 16)}…`}><Badge tone="green"><Icon name="shield" size={13} /> {t("rec.signed")}</Badge></span>}
        </span>
      </div>
      <Body r={r} />
      <div className="m">{r.author?.name}{r.institution ? ` · ${r.institution.name}` : ""} · {dateTime(r.created_at)}</div>
      <div className="row" style={{ gap: 6 }}>
        {r.version > 1 && <button className="btn ghost sm" onClick={() => setHist(true)}><Icon name="history" size={16} />{t("rec.history")}</button>}
        {onEdit && r.status !== "entered_in_error" && <button className="btn ghost sm" onClick={() => onEdit(r)}>{t("rec.correct")}</button>}
      </div>
      {hist && <HistoryModal groupId={r.id} onClose={() => setHist(false)} />}
    </div>
  );
}

function HistoryModal({ groupId, onClose }: { groupId: string; onClose: () => void }) {
  const { api } = useSession();
  const { t, dateTime } = useI18n();
  const [rows, setRows] = useState<MedRecord[] | null>(null);
  const [err, setErr] = useState<any>(null);
  React.useEffect(() => { api.recordHistory(groupId).then(setRows).catch(setErr); }, [api, groupId]);
  return (
    <Modal title={t("rec.history")} onClose={onClose} wide>
      <ErrorBox error={err} />
      {!rows && !err && <Spinner />}
      <div className="timeline">
        {rows?.map((v) => (
          <div className="ev" key={v.row_id}>
            <div className="row"><b>{t("rec.version", { v: v.version })}</b>{v.is_current && <Badge tone="green">{t("rec.current")}</Badge>}
              {v.status === "entered_in_error" && <Badge tone="red">{t("rec.entered_in_error")}</Badge>}</div>
            <div className="small muted">{v.author.name} · {dateTime(v.created_at)}</div>
            {v.change_reason && <div className="small">{t("rec.reason")}: {v.change_reason}</div>}
            <div className="card flat pad-sm" style={{ marginTop: 6 }}><Body r={v} /></div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

const SEV_RANK: Record<string, number> = { critical: 0, high: 1, moderate: 2, low: 3 };
export const bySeverity = (a: MedRecord, b: MedRecord) => (SEV_RANK[a.data.severity] ?? 9) - (SEV_RANK[b.data.severity] ?? 9);

export function SectionList({ records, section, onEdit, emptyText }: { records: MedRecord[]; section: Section; onEdit?: (r: MedRecord) => void; emptyText: string }) {
  const rows = records.filter((r) => r.section === section);
  if (section === "allergy") rows.sort(bySeverity);
  if (!rows.length) return <div className="empty">{emptyText}</div>;
  return <div>{rows.map((r) => <RecordItem key={r.id} r={r} onEdit={onEdit} />)}</div>;
}
