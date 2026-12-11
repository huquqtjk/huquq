// HL7 FHIR R4 Bundle builder - same mapping as backend/core/fhir.py (used by the offline demo).
import type { MedRecord, Patient } from "./types";

const ICD10 = "http://hl7.org/fhir/sid/icd-10";
const ACT = "http://terminology.hl7.org/CodeSystem/v3-ActCode";

export function cardBundle(p: Patient, records: MedRecord[]) {
  const pid = String(p.id);
  const subj = { reference: `Patient/${pid}` };
  const entries: any[] = [{
    fullUrl: `urn:uuid:patient-${pid}`,
    resource: {
      resourceType: "Patient", id: pid, identifier: [{ system: "urn:tj:tjmedical:card-number", value: p.card_number }],
      name: [{ use: "official", family: p.last_name, given: [p.first_name, p.patronymic].filter(Boolean) }],
      gender: p.sex, birthDate: p.birth_date, telecom: p.phone ? [{ system: "phone", value: p.phone }] : undefined,
      address: p.address ? [{ text: p.address, country: "TJ" }] : undefined,
    },
  }];
  for (const r of records) {
    const d = r.data, id = r.id, err = r.status === "entered_in_error";
    const meta = { versionId: String(r.version), lastUpdated: r.created_at };
    const code = r.code ? { coding: [{ system: ICD10, code: r.code, display: r.display }], text: r.display } : { text: r.display };
    let res: any[] = [];
    switch (r.section) {
      case "condition": res = [{ resourceType: "Condition", id, meta, subject: subj, code, onsetDateTime: d.onset,
        clinicalStatus: { coding: [{ code: d.status }] }, verificationStatus: { coding: [{ code: err ? "entered-in-error" : "confirmed" }] } }]; break;
      case "surgery": res = [{ resourceType: "Procedure", id, meta, subject: subj, status: err ? "entered-in-error" : "completed", code: { text: d.procedure }, performedDateTime: d.date }]; break;
      case "hospitalization": res = [{ resourceType: "Encounter", id, meta, subject: subj, status: err ? "entered-in-error" : "finished", class: { system: ACT, code: "IMP" }, reasonCode: [{ text: d.reason }], period: { start: d.admitted, end: d.discharged || undefined } }]; break;
      case "allergy": res = [{ resourceType: "AllergyIntolerance", id, meta, patient: subj, code: { text: d.substance },
        category: [{ drug: "medication", food: "food" }[d.category as string] || "environment"],
        criticality: ["high", "critical"].includes(d.severity) ? "high" : "low", reaction: d.reaction ? [{ description: d.reaction }] : [] }]; break;
      case "medication": res = [{ resourceType: "MedicationRequest", id, meta, subject: subj, status: err ? "entered-in-error" : "active", intent: "order",
        medicationCodeableConcept: { text: d.name }, authoredOn: d.start, dosageInstruction: [{ text: `${d.dose} — ${d.instructions}` }] }]; break;
      case "lab_result": {
        const obs = (d.items || []).map((it: any, i: number) => ({ resourceType: "Observation", id: `${id}-${i + 1}`, status: "final", subject: subj,
          category: [{ coding: [{ code: "laboratory" }] }], code: { text: it.name }, effectiveDateTime: d.date,
          ...(isNaN(Number(it.value)) ? { valueString: String(it.value) } : { valueQuantity: { value: Number(it.value), unit: it.unit } }),
          interpretation: it.flag ? [{ coding: [{ code: it.flag }] }] : undefined }));
        res = [{ resourceType: "DiagnosticReport", id, meta, subject: subj, status: err ? "entered-in-error" : "final", code: { text: d.group },
          effectiveDateTime: d.date, performer: [{ display: d.lab_name }], result: obs.map((o: any) => ({ reference: `Observation/${o.id}` })) }, ...obs];
        break;
      }
      case "vaccination": res = [{ resourceType: "Immunization", id, meta, patient: subj, status: err ? "entered-in-error" : "completed", vaccineCode: { text: d.vaccine }, occurrenceDateTime: d.date, lotNumber: d.lot, protocolApplied: [{ doseNumberString: String(d.dose) }] }]; break;
      case "diagnostic": res = [{ resourceType: "DiagnosticReport", id, meta, subject: subj, status: err ? "entered-in-error" : "final", code: { text: String(d.modality).toUpperCase() }, effectiveDateTime: d.date, conclusion: d.conclusion }]; break;
      case "visit": res = [{ resourceType: "Encounter", id, meta, subject: subj, status: err ? "entered-in-error" : "finished", class: { system: ACT, code: "AMB" }, reasonCode: [{ text: d.reason }], period: { start: d.date },
        diagnosis: d.icd10 ? [{ condition: { display: d.diagnosis || d.icd10 }, use: { text: d.icd10 } }] : undefined }]; break;
      case "document": res = [{ resourceType: "DocumentReference", id, meta, subject: subj, status: err ? "entered-in-error" : "current", description: d.title, content: [{ attachment: { title: d.title, contentType: d.mime || "application/pdf" } }] }]; break;
    }
    for (const x of res) entries.push({ fullUrl: `urn:uuid:${x.resourceType}-${x.id}`, resource: x });
  }
  return { resourceType: "Bundle", type: "collection", entry: JSON.parse(JSON.stringify(entries)) };
}
