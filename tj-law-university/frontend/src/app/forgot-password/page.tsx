"use client";
import { useState } from "react";

import { Field } from "@/components/ui";
import { api } from "@/lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="card" style={{ maxWidth: 460, margin: "24px auto" }}>
      <h1>Барқароркунии парол</h1>
      <p className="muted small">Почтаи электронии худро ворид кунед — истиноди гузоштани пароли нав фиристода мешавад.</p>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          const r = await api<{ detail: string }>("/api/v1/auth/password/reset/", { body: { email } });
          setMsg(r.detail);
        } catch (err) { setError((err as Error).message); }
      }}>
        <Field label="Почтаи электронӣ"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        {msg ? <div className="alert success">{msg}</div> : null}
        {error ? <div className="alert error">{error}</div> : null}
        <button className="btn">Фиристодан</button>
      </form>
    </div>
  );
}
