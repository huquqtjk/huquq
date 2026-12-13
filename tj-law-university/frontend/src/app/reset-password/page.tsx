"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Field } from "@/components/ui";
import { api } from "@/lib/api";

function ResetForm() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="card" style={{ maxWidth: 460, margin: "24px auto" }}>
      <h1>Пароли нав</h1>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        if (password !== password2) return setError("Паролҳо мувофиқ нестанд.");
        setError(null);
        try {
          const r = await api<{ detail: string }>("/api/v1/auth/password/reset/confirm/", {
            body: { uid: params.get("uid"), token: params.get("token"), new_password: password } });
          setMsg(r.detail);
        } catch (err) { setError((err as Error).message); }
      }}>
        <Field label="Пароли нав"><input className="input" type="password" autoComplete="new-password" minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <Field label="Такрор"><input className="input" type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required /></Field>
        {msg ? <div className="alert success">{msg} <Link href="/login">Воридшавӣ</Link></div> : null}
        {error ? <div className="alert error">{error}</div> : null}
        <button className="btn">Гузоштан</button>
      </form>
    </div>
  );
}

export default function ResetPassword() {
  return <Suspense><ResetForm /></Suspense>;
}
