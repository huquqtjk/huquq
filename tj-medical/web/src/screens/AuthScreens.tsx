"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { homeFor, PublicLayout } from "../components/Layout";

import { Badge, Button, ErrorBox, Field, Spinner, Tabs, toast, useAction } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { Link, useNav } from "../lib/nav";
import { setOfflineEnabled } from "../lib/offline";
import { rememberNext, takeDemoPrefill, takeNext, useSession } from "../lib/session";
import type { Emergency, Institution, LoginStep } from "../lib/types";

function deviceName(): string {
  if (typeof navigator === "undefined") return "Browser";
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br}${os ? " · " + os : ""}`;
}

function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <PublicLayout>
      <div className="container section" style={{ maxWidth: 520 }}>
        <div className="card stack"><h1 style={{ fontSize: "1.6rem", margin: 0 }}>{title}</h1>{children}</div>
      </div>
    </PublicLayout>
  );
}

function OtpStep({ step, onVerify, busy, error, onBack }: { step: LoginStep | { challenge_id: string; phone_hint?: string; dev_code?: string }; onVerify: (code: string) => void; busy: boolean; error: any; onBack: () => void }) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); onVerify(code); }}>
      <div className="alert info"><Icon name="phoneDevice" /><div>{t("auth.otp_sent", { phone: step.phone_hint || "" })}</div></div>
      {step.dev_code && <div className="alert warn small"><Icon name="alert" size={18} /><span>{t("auth.dev_code")}: <b className="mono" data-testid="dev-code">{step.dev_code}</b></span></div>}
      <Field label={t("auth.otp")} htmlFor="otp"><input id="otp" className="input otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus /></Field>
      <ErrorBox error={error} />
      <Button type="submit" block loading={busy} disabled={code.length !== 6}>{t("auth.confirm")}</Button>
      <Button variant="ghost" onClick={onBack}>{t("common.back")}</Button>
    </form>
  );
}

export function LoginPage() {
  const { t } = useI18n();
  const { api, signedIn, user } = useSession();
  const { go, path } = useNav();
  const staffDefault = path.includes("staff") || (typeof location !== "undefined" && location.search.includes("staff"));
  const [portal, setPortal] = useState<"citizen" | "staff">(staffDefault ? "staff" : "citizen");
  const [username, setUsername] = useState(""); const [password, setPassword] = useState("");
  const [personal, setPersonal] = useState(false);
  const [step, setStep] = useState<LoginStep | null>(null);
  const act = useAction();
  useEffect(() => { if (user) go(homeFor(user.role), { replace: true }); }, [user]); // eslint-disable-line
  useEffect(() => {
    if (api.mode !== "mock") return;
    const p = takeDemoPrefill();
    if (p) { setPortal(p.portal); setUsername(p.username); setPassword(p.password || ""); }
  }, []); // eslint-disable-line
  const demo = api.mode === "mock" ? (api as any).demoAccounts() : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    act.run(async () => setStep(await api.login({ username, password, portal, device_name: deviceName(), platform: "web" })));
  };
  const verify = (code: string) => act.run(async () => {
    if (step?.phone_unverified) { await api.registerVerify(step.challenge_id, code); toast(t("auth.phone_verified")); setStep(null); return; }
    const s = await api.loginVerify(step!.challenge_id, code);
    setOfflineEnabled(s.user.id, personal);
    signedIn(s.user);
    const home = homeFor(s.user.role);
    go(takeNext(s.user, home) || home, { replace: true });
  });
  return (
    <AuthCard title={t("auth.login_title")}>
      {!step ? (
        <>
          <Tabs value={portal} onChange={(v) => { setPortal(v); act.setError(null); }} tabs={[{ id: "citizen", label: t("auth.citizen") }, { id: "staff", label: t("auth.staff") }]} />
          <form className="stack" onSubmit={submit}>
            <Field label={portal === "citizen" ? t("auth.phone") : t("auth.username")} htmlFor="u" hint={portal === "citizen" ? "+992 90 000 00 00" : undefined}>
              <input id="u" className="input" autoComplete="username" inputMode={portal === "citizen" ? "tel" : "text"} value={username} onChange={(e) => setUsername(e.target.value)} required /></Field>
            <Field label={t("auth.password")} htmlFor="pw"><input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            <label className="check"><input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} /><span>{t("auth.personal_device")}<br /><span className="small muted">{t("auth.personal_hint")}</span></span></label>
            <ErrorBox error={act.error} />
            <Button type="submit" block loading={act.busy}>{t("auth.continue")}</Button>
            <div className="row between small"><Link to="/reset">{t("auth.forgot")}</Link>{portal === "citizen" && <Link to="/register">{t("auth.no_account")}</Link>}</div>
            <p className="tiny muted"><Icon name="lock" size={14} /> {t("auth.separate_accounts")}</p>
          </form>
          {demo && (
            <details className="card flat pad-sm" open>
              <summary><b>{t("demo.accounts")}</b> · {t("auth.password")}: <span className="mono">{demo.password}</span></summary>
              <div className="stack tight small" style={{ marginTop: 8 }}>
                {(portal === "citizen" ? demo.citizens : demo.staff).map((a: any) => (
                  <button key={a.username} type="button" className="btn secondary sm" style={{ justifyContent: "space-between" }} onClick={() => { setUsername(a.username); setPassword(demo.password); }}>
                    <span className="mono">{a.username}</span><span>{a.name} {a.role ? <Badge>{t(`role.${a.role}`)}</Badge> : <Badge tone={a.status === "verified" ? "green" : "amber"}>{t(`idstatus.${a.status}`)}</Badge>}</span></button>
                ))}
              </div>
            </details>
          )}
        </>
      ) : (
        <OtpStep step={step} busy={act.busy} error={act.error} onVerify={verify} onBack={() => { setStep(null); act.setError(null); }} />
      )}
    </AuthCard>
  );
}

export function RegisterPage() {
  const { t, lang } = useI18n();
  const { api } = useSession();
  const [f, setF] = useState({ last_name: "", first_name: "", patronymic: "", birth_date: "", sex: "female", phone: "", email: "", password: "", password2: "", institution_id: 0 });
  const [consent, setConsent] = useState(false); const [photo, setPhoto] = useState(false);
  const [insts, setInsts] = useState<Institution[]>([]);
  const [step, setStep] = useState<{ challenge_id: string; phone_hint: string; dev_code?: string } | null>(null);
  const [done, setDone] = useState(false);
  const act = useAction();
  useEffect(() => { api.institutions().then(setInsts).catch(() => undefined); }, [api]);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  if (done) return (
    <AuthCard title={t("reg.done_title")}>
      <div className="alert ok"><Icon name="check" /><div>{t("reg.done")}</div></div>
      <ol className="small"><li>{t("p.identity.step1")}</li><li>{t("p.identity.step2")}</li><li>{t("p.identity.step3")}</li></ol>
      <Link className="btn" to="/login">{t("nav.login")}</Link>
    </AuthCard>
  );
  return (
    <AuthCard title={t("reg.title")}>
      {!step ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (f.password !== f.password2) { act.setError({ code: "password_mismatch", status: 400 }); return; }
          act.run(async () => setStep(await api.registerStart({ ...f, institution_id: f.institution_id || null, consent_accepted: consent, photo_consent: photo, language: lang }))); }}>
          <div className="alert info small"><Icon name="shield" size={18} />{t("reg.explain")}</div>
          <div className="form-grid">
            <Field label={t("f.last_name")} htmlFor="ln"><input id="ln" className="input" required value={f.last_name} onChange={(e) => set("last_name", e.target.value)} autoComplete="family-name" /></Field>
            <Field label={t("f.first_name")} htmlFor="fn"><input id="fn" className="input" required value={f.first_name} onChange={(e) => set("first_name", e.target.value)} autoComplete="given-name" /></Field>
            <Field label={t("f.patronymic")} htmlFor="pn"><input id="pn" className="input" value={f.patronymic} onChange={(e) => set("patronymic", e.target.value)} /></Field>
            <Field label={t("f.birth_date")} htmlFor="bd"><input id="bd" className="input" type="date" required value={f.birth_date} onChange={(e) => set("birth_date", e.target.value)} /></Field>
            <Field label={t("f.sex")} htmlFor="sx"><select id="sx" className="input" value={f.sex} onChange={(e) => set("sex", e.target.value)}><option value="female">{t("sex.female")}</option><option value="male">{t("sex.male")}</option></select></Field>
            <Field label={t("auth.phone")} htmlFor="ph" hint="+992 …"><input id="ph" className="input" type="tel" required value={f.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" /></Field>
            <Field label={t("f.email_optional")} htmlFor="em"><input id="em" className="input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" /></Field>
            <Field label={t("reg.institution")} htmlFor="in" hint={t("reg.institution_hint")}><select id="in" className="input" value={f.institution_id} onChange={(e) => set("institution_id", +e.target.value)}><option value={0}>—</option>{insts.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
            <Field label={t("auth.password")} htmlFor="p1" hint={t("auth.password_rules")}><input id="p1" className="input" type="password" required minLength={10} value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" /></Field>
            <Field label={t("auth.password_repeat")} htmlFor="p2"><input id="p2" className="input" type="password" required value={f.password2} onChange={(e) => set("password2", e.target.value)} autoComplete="new-password" /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>{t("reg.consent")} <Link to="/privacy">{t("nav.privacy")}</Link></span></label>
          <label className="check"><input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} /><span>{t("reg.photo_consent")}</span></label>
          <ErrorBox error={act.error} />
          <Button type="submit" block loading={act.busy} disabled={!consent}>{t("reg.submit")}</Button>
          <p className="tiny muted">{t("reg.no_auto")}</p>
        </form>
      ) : (
        <OtpStep step={step} busy={act.busy} error={act.error} onBack={() => setStep(null)} onVerify={(code) => act.run(async () => { await api.registerVerify(step.challenge_id, code); setDone(true); })} />
      )}
    </AuthCard>
  );
}

export function ResetPage() {
  const { t } = useI18n();
  const { api } = useSession();
  const [username, setUsername] = useState("");
  const [step, setStep] = useState<{ challenge_id: string; dev_code?: string } | null>(null);
  const [code, setCode] = useState(""); const [pw, setPw] = useState("");
  const [done, setDone] = useState(false);
  const act = useAction();
  return (
    <AuthCard title={t("reset.title")}>
      {done ? <><div className="alert ok"><Icon name="check" />{t("reset.done")}</div><Link className="btn" to="/login">{t("nav.login")}</Link></>
        : !step ? (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); act.run(async () => setStep(await api.resetStart(username))); }}>
            <Field label={t("reset.username")} htmlFor="ru"><input id="ru" className="input" required value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
            <ErrorBox error={act.error} /><Button type="submit" loading={act.busy}>{t("reset.send")}</Button>
          </form>
        ) : (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); act.run(async () => { await api.resetConfirm(step.challenge_id, code, pw); setDone(true); }); }}>
            <div className="alert info small">{t("reset.sent")}</div>
            {step.dev_code && <div className="alert warn small">{t("auth.dev_code")}: <b className="mono">{step.dev_code}</b></div>}
            <Field label={t("auth.otp")} htmlFor="rc"><input id="rc" className="input otp" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label={t("auth.password_new")} hint={t("auth.password_rules")} htmlFor="rp"><input id="rp" className="input" type="password" minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
            <ErrorBox error={act.error} /><Button type="submit" loading={act.busy}>{t("common.save")}</Button>
            <p className="tiny muted">{t("reset.signout_note")}</p>
          </form>
        )}
    </AuthCard>
  );
}

/** Landing page for a scanned QR code (/qr/:token). */
export function QrLanding({ token }: { token: string }) {
  const { t, dateTime } = useI18n();
  const { api, user } = useSession();
  const { go } = useNav();
  const [info, setInfo] = useState<any>(null);
  const [err, setErr] = useState<any>(null);
  const [em, setEm] = useState<Emergency | null>(null);
  const act = useAction();
  useEffect(() => { api.qrInfo(token).then(setInfo).catch(setErr); }, [api, token]);
  const open = () => act.run(async () => {
    const r = await api.redeem(token);
    if (r.emergency) setEm(r.emergency); else if (r.patient) go(`/doctor/patient/${r.patient.id}`);
  });
  return (
    <AuthCard title={t("qr.title")}>
      {err ? <ErrorBox error={err} /> : !info ? <Spinner /> : (
        <div className="stack">
          <div className="alert info"><Icon name="qr" /><div><b>{t(`qr.purpose.${info.purpose}`)}</b><div className="small">{t("p.qr.valid_until", { t: dateTime(info.expires_at) })}</div></div></div>
          {info.public_emergency && (
            <div className="card critical"><h3 style={{ color: "var(--red)" }}>{t("p.em.title")}</h3>
              <dl className="kv"><dt>{t("card.blood")}</dt><dd><b>{info.public_emergency.blood_type || "—"}</b></dd>
                <dt>{t("p.critical_allergies")}</dt><dd>{info.public_emergency.critical_allergies.join(", ") || "—"}</dd>
                <dt>{t("f.emergency_contact")}</dt><dd>{info.public_emergency.emergency_contact || "—"}</dd></dl></div>
          )}
          {user?.role === "doctor" ? <Button loading={act.busy} onClick={open}>{t("qr.open_card")}</Button>
            : <><p className="small">{t("qr.staff_only")}</p><Button onClick={() => { rememberNext(`/qr/${token}`, true); go("/login?staff"); }}>{t("qr.login_staff")}</Button></>}
          <ErrorBox error={act.error} />
          {em && <div className="card critical"><b>{em.name}</b> · {em.blood_type}<div className="small">{em.allergies.map((a) => a.data.substance).join(", ")}</div></div>}
        </div>
      )}
    </AuthCard>
  );
}


