"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Field } from "@/components/ui";
import { listOf, type Paginated, STANDALONE } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const groups = useApi<Paginated<{ id: number; code: string; language: string }>>("/api/v1/academics/groups/?page_size=100");
  const [f, setF] = useState({ username: "", email: "", password: "", password2: "", first_name: "", last_name: "",
    middle_name: "", student_number: "", group_code: "", preferred_language: "tg" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.password !== f.password2) return setError("Паролҳо мувофиқ нестанд.");
    setBusy(true);
    setError(null);
    try {
      const { password2, ...payload } = f;
      void password2;
      await register(payload);
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 640, margin: "16px auto" }}>
      <h1>Сабти номи донишҷӯ</h1>
      {STANDALONE ? (
        <p className="muted small">Версияи мустақил: профил дар ҳамин дастгоҳ сохта мешавад ва ба сервер фиристода намешавад.
          Гурӯҳи худро интихоб кунед — ҷадвал ва «Дарси имрӯза» аз рӯйи он нишон дода мешаванд.</p>
      ) : (
        <p className="muted small">Пас аз сабти ном деканат маълумоти шуморо тасдиқ мекунад. То тасдиқ имтиҳонҳои расмӣ дастнорасанд,
          вале китобхона, тестҳои худсанҷӣ ва дигар захираҳо кушодаанд.</p>
      )}
      <form className="stack" onSubmit={submit}>
        <div className="grid grid-3">
          <Field label="Насаб"><input className="input" value={f.last_name} onChange={set("last_name")} required /></Field>
          <Field label="Ном"><input className="input" value={f.first_name} onChange={set("first_name")} required /></Field>
          <Field label="Номи падар"><input className="input" value={f.middle_name} onChange={set("middle_name")} /></Field>
        </div>
        <div className="grid grid-2">
          <Field label="Номи корбар (лотинӣ)"><input className="input" value={f.username} onChange={set("username")} required pattern="[A-Za-z0-9_.\-]{3,40}" /></Field>
          <Field label="Почтаи электронӣ"><input className="input" type="email" value={f.email} onChange={set("email")} required /></Field>
          <Field label="Рақами донишҷӯӣ"><input className="input" value={f.student_number} onChange={set("student_number")} /></Field>
          <Field label="Гурӯҳ">
            <select className="select" value={f.group_code} onChange={set("group_code")}>
              <option value="">— интихоб кунед —</option>
              {listOf(groups.data).map((g) => <option key={g.id} value={g.code}>{g.code}{g.language === "ru" ? " (гурӯҳи русӣ)" : ""}</option>)}
            </select>
          </Field>
          <Field label="Парол" hint="Ҳадди ақал 10 аломат; на танҳо рақам."><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} required minLength={10} /></Field>
          <Field label="Такрори парол"><input className="input" type="password" autoComplete="new-password" value={f.password2} onChange={set("password2")} required /></Field>
        </div>
        <Field label="Забони интерфейс">
          <select className="select" value={f.preferred_language} onChange={set("preferred_language")}>
            <option value="tg">Тоҷикӣ</option><option value="ru">Русский</option><option value="en">English</option>
          </select>
        </Field>
        {error ? <div className="alert error">{error}</div> : null}
        <button className="btn" disabled={busy}>{busy ? "…" : "Сабти ном"}</button>
        <p className="small muted">Ҳисоб доред? <Link href="/login">Ворид шавед</Link></p>
      </form>
    </div>
  );
}
