"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import Icon from "@/components/Icon";
import Protected from "@/components/Protected";
import { Badge, Card, Empty, Field, PageHeader, Stat } from "@/components/ui";
import { api, setTokens, STANDALONE } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtDate, fmtDateTime, ROLE_LABEL } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";

type Progress = {
  subjects: { id: number; name: string; slug: string }[]; tests_taken: number; tests_passed: number; average_percent: number | null;
  recent_results: { id: number; title: string; percent: string; grade: string; date: string }[]; books_read: number; books_in_progress: number;
  study_hours_total: number; study_hours_30_days: number; lessons_completed: number;
  certificates: { id: number; title: string; kind: string; issued_on: string; issuer: string; code: string }[]; achievements: string;
};

function Inner() {
  const { user, reload, logout } = useAuth();
  const { lang, setLang } = useI18n();
  const router = useRouter();
  const progress = useApi<Progress>("/api/v1/academics/students/progress/");
  const [form, setForm] = useState({ first_name: user!.first_name, last_name: user!.last_name, middle_name: user!.middle_name, phone: user!.phone, preferred_language: user!.preferred_language });
  const [pw, setPw] = useState({ old_password: "", new_password: "" });
  const [twofa, setTwofa] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const note = (k: string, v: string) => setMsg((m) => ({ ...m, [k]: v }));
  const p = progress.data;

  return (
    <>
      <PageHeader eyebrow={ROLE_LABEL[user!.role]} title={user!.full_name || user!.username} subtitle={user!.email}
        actions={<button className="btn secondary" onClick={async () => { await logout(); router.push("/"); }}><Icon name="logout" size={16} /> Баромад</button>} />
      {p ? (
        <div className="grid grid-4 mb">
          <Stat label="Соатҳои омӯзиш (ҳамагӣ)" value={p.study_hours_total} icon="clock" />
          <Stat label="Дарсҳои анҷомёфта" value={p.lessons_completed} icon="check" />
          <Stat label="Натиҷаи миёнаи тестҳо" value={p.average_percent !== null ? `${p.average_percent}%` : "—"} icon="chart" />
          <Stat label="Китобҳои хондашуда" value={`${p.books_read} (+${p.books_in_progress} дар ҷараён)`} icon="book" />
        </div>
      ) : null}
      <div className="grid grid-2">
        <Card title="Маълумоти шахсӣ" icon="user">
          {user!.student ? (
            <div className="small mb">
              Рақами донишҷӯӣ: <strong>{user!.student.student_number || "—"}</strong> · Курс: <strong>{user!.student.course || "—"}</strong> · Гурӯҳ: <strong>{user!.student.group_code || "—"}</strong>{" "}
              {STANDALONE ? <Badge>профили маҳаллӣ</Badge> : user!.student.is_verified ? <Badge tone="green">тасдиқшуда</Badge> : <Badge tone="amber">интизори тасдиқи деканат</Badge>}
            </div>
          ) : null}
          <div className="grid grid-3">
            <Field label="Насаб"><input className="input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></Field>
            <Field label="Ном"><input className="input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></Field>
            <Field label="Номи падар"><input className="input" value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} /></Field>
          </div>
          <div className="grid grid-2 mt">
            <Field label="Телефон"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Забони интерфейс">
              <select className="select" value={form.preferred_language} onChange={(e) => setForm({ ...form, preferred_language: e.target.value as "tg" })}>
                <option value="tg">Тоҷикӣ</option><option value="ru">Русский</option><option value="en">English</option>
              </select>
            </Field>
          </div>
          <button className="btn mt" onClick={async () => {
            try { await api("/api/v1/auth/me/", { method: "PATCH", body: form }); await reload(); if (form.preferred_language !== lang) setLang(form.preferred_language); note("me", "Нигоҳ дошта шуд."); }
            catch (e) { note("me", (e as Error).message); }
          }}>Нигоҳ доштан</button>
          {msg.me ? <div className="alert info small mt">{msg.me}</div> : null}
          <p className="tiny muted mt">Маълумоти шахсӣ танҳо ба шумо ва шахсони ваколатдори деканат дастрас аст.</p>
        </Card>
        <Card title="Амният" icon="shield">
          <h4>Иваз кардани парол</h4>
          <div className="grid grid-2">
            <Field label="Пароли ҷорӣ"><input className="input" type="password" autoComplete="current-password" value={pw.old_password} onChange={(e) => setPw({ ...pw, old_password: e.target.value })} /></Field>
            <Field label="Пароли нав"><input className="input" type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
          </div>
          <button className="btn secondary sm mt" onClick={async () => {
            try { const r = await api<{ detail: string; access: string; refresh: string }>("/api/v1/auth/password/change/", { body: pw }); setTokens(r.access, r.refresh); note("pw", r.detail); setPw({ old_password: "", new_password: "" }); }
            catch (e) { note("pw", (e as Error).message); }
          }}>Иваз кардан</button>
          {msg.pw ? <div className="alert info small mt">{msg.pw}</div> : null}
          <h4 className="mt">Аутентификатсияи дуомила (2FA)</h4>
          {STANDALONE ? <p className="small muted">Дар версияи мустақил ҳисоб танҳо дар ҳамин дастгоҳ аст; 2FA дар версияи серверӣ фаъол карда мешавад.</p> : user!.totp_enabled ? (
            <div className="row"><Badge tone="green">фаъол</Badge>
              <input className="input" style={{ width: 130 }} placeholder="Рамз" value={otp} onChange={(e) => setOtp(e.target.value)} />
              <button className="btn secondary sm" onClick={async () => { try { await api("/api/v1/auth/2fa/disable/", { body: { otp } }); await reload(); note("2fa", "2FA хомӯш шуд."); } catch (e) { note("2fa", (e as Error).message); } }}>Хомӯш кардан</button>
            </div>
          ) : twofa ? (
            <div className="stack">
              <p className="small">Калиди зеринро ба барномаи аутентификатор (Google Authenticator, Microsoft Authenticator ва ғ.) ворид кунед ё истинодро дар телефон кушоед:</p>
              <code style={{ wordBreak: "break-all", background: "var(--surface-2)", padding: 8, borderRadius: 8 }}>{twofa.secret}</code>
              <a href={twofa.otpauth_uri} className="small">Кушодан дар барномаи аутентификатор</a>
              <div className="row"><input className="input" style={{ width: 130 }} inputMode="numeric" placeholder="6 рақам" value={otp} onChange={(e) => setOtp(e.target.value)} />
                <button className="btn sm" onClick={async () => { try { await api("/api/v1/auth/2fa/enable/", { body: { otp } }); setTwofa(null); setOtp(""); await reload(); note("2fa", "2FA фаъол шуд."); } catch (e) { note("2fa", (e as Error).message); } }}>Тасдиқ</button></div>
            </div>
          ) : <button className="btn secondary sm" onClick={async () => setTwofa(await api("/api/v1/auth/2fa/setup/", { method: "POST" }))}>Фаъол кардани 2FA</button>}
          {msg["2fa"] ? <div className="alert info small mt">{msg["2fa"]}</div> : null}
        </Card>
        <Card title="Фанҳои омӯхташаванда" icon="layers">
          {p?.subjects.length ? <div className="chips">{p.subjects.map((s) => <Link key={s.id} className="chip" href={`/subjects/${s.slug}`}>{s.name}</Link>)}</div> : <Empty />}
        </Card>
        <Card title="Натиҷаи тестҳо" icon="clipboard">
          {p?.recent_results.length ? p.recent_results.map((r) => (
            <div key={r.id} className="row between small" style={{ padding: "4px 0" }}><Link href={`/exams/attempt/${r.id}`}>{r.title}</Link><span>{r.percent}% <strong>{r.grade}</strong> · {fmtDateTime(r.date, lang)}</span></div>
          )) : <Empty />}
        </Card>
        <Card title="Дастовардҳо ва шаҳодатномаҳо" icon="graduation">
          {p?.achievements ? <p className="small">{p.achievements}</p> : null}
          {p?.certificates.length ? p.certificates.map((c) => (
            <div key={c.id} className="small" style={{ padding: "4px 0" }}><strong>{c.title}</strong> — {c.issuer} · {fmtDate(c.issued_on, lang)} <span className="tiny muted">рамз: {c.code}</span></div>
          )) : <Empty>Шаҳодатнома ҳанӯз нест.</Empty>}
        </Card>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return <Protected><Inner /></Protected>;
}
