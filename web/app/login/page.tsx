"use client";
import { useState } from "react";
import { ACCOUNTS, DEMO_PASSWORD } from "@/lib/accounts";
import { Icon } from "@/components/Icon";

export default function Login() {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: u, password: p }) });
    if (!r.ok) { setErr((await r.json().catch(() => ({}))).error ?? "Could not sign in"); setBusy(false); return; }
    window.location.href = (await r.json()).role === "farmer" ? "/farmer" : "/";
  };

  return (
    <main className="main" style={{ maxWidth: 720, paddingTop: 56 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="brand-mark"><Icon name="tree" size={20} stroke={2} color="#fff" /></span>
        <span className="brand-name">Shajar</span>
      </div>
      <form onSubmit={submit} noValidate className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
        <h1 style={{ fontSize: 26 }}>Sign in</h1>
        <label className="field">Username<input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" aria-invalid={!!err} /></label>
        <label className="field">Password<input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" aria-invalid={!!err} />
          {err && <span className="err" role="alert">{err}</span>}</label>
        <div><button className="btn" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></div>
      </form>

      <section className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        <h2>Demo accounts</h2>
        <p className="muted">Demo only. Password for every account is <code>{DEMO_PASSWORD}</code>. Tap one to fill it in.</p>
        {(["factory", "farmer"] as const).map((role) => (
          <div key={role} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="eyebrow">{role === "factory" ? "Factories" : "Farmers"}</span>
            {ACCOUNTS.filter((a) => a.role === role).map((a) => (
              <button key={a.id} type="button" className="btn ghost" style={{ justifyContent: "space-between", minHeight: 44 }}
                onClick={() => { setU(a.id); setP(DEMO_PASSWORD); setErr(""); }}>
                <span>{a.name} <span className="muted" style={{ fontWeight: 400 }}>· {a.detail}</span></span>
                <code>{a.id}</code>
              </button>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
