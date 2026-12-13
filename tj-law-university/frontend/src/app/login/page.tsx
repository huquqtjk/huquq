"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Field } from "@/components/ui";
import { asset, STANDALONE } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [needOtp, setNeedOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await login(username, password, needOtp ? otp : undefined);
    setBusy(false);
    if (r.ok) {
      const next = params.get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    } else if (r.twoFactor) setNeedOtp(true);
    else setError(r.error || "Воридшавӣ иҷро нашуд");
  }

  return (
    <div className="card" style={{ maxWidth: 440, margin: "24px auto" }}>
      <div style={{ textAlign: "center" }}>
        <img src={asset("/logo.png")} alt="" width={96} height={96} />
        <h1 style={{ marginTop: 8 }}>Воридшавӣ</h1>
        <p className="muted small">Бо номи корбар ё почтаи электронӣ ворид шавед.</p>
      </div>
      {STANDALONE ? (
        <div className="alert info small mb">Версияи мустақил: ҳисоб ва пешрафти шумо танҳо дар ҳамин дастгоҳ нигоҳ дошта мешаванд.
          Агар ҳисоб надошта бошед, аввал «Сабти ном»-ро пахш кунед.</div>
      ) : null}
      <form className="stack" onSubmit={submit}>
        <Field label="Номи корбар ё почта">
          <input className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </Field>
        <Field label="Парол">
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {needOtp ? (
          <Field label="Рамзи 6-рақамаи 2FA" hint="Аз барномаи аутентификатор (Google Authenticator ва ғ.)">
            <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} required autoFocus />
          </Field>
        ) : null}
        {error ? <div className="alert error">{error}</div> : null}
        <button className="btn" disabled={busy}>{busy ? "…" : "Ворид шудан"}</button>
        <div className="row between small">
          <Link href="/forgot-password">Паролро фаромӯш кардед?</Link>
          <Link href="/register">Сабти ном</Link>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
