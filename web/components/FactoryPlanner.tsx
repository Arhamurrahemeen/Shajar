"use client";
import { useEffect, useState } from "react";
import { FACTORIES } from "@/lib/factories";
import { PLANT, pkr } from "@/lib/ledger";
import { KG_PER_TREE_YEAR, TREES_PER_ACRE, acresFor, costFor, treesFor } from "@/lib/offset";
import type { Offer, Request } from "@/lib/store";
import { Icon } from "./Icon";

const n = (x: number) => Math.round(x).toLocaleString("en-US");
type Farmers = Record<string, string>;

export function FactoryPlanner({ facilityId, request, offers, farmers, onChanged }: {
  facilityId: number; request: Request | null; offers: Offer[]; farmers: Farmers; onChanged: () => void;
}) {
  const factory = FACTORIES.find((f) => f.id === facilityId)!;
  const [pct, setPct] = useState(request?.pct ?? 1);
  const [live, setLive] = useState<{ co2e: number; year: number | null; owner: string | null } | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "fallback">("loading");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { if (request) setPct(request.pct); }, [request?.pct]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let dead = false;
    fetch(`/api/emissions?id=${facilityId}`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!dead) { setLive(d); setState("ok"); } }).catch(() => { if (!dead) setState("fallback"); });
    return () => { dead = true; };
  }, [facilityId]);

  const tonnes = live?.co2e ?? factory.co2e;
  const trees = treesFor(tonnes, pct);
  const acres = acresFor(trees);
  const cost = costFor(trees);
  const accepted = offers.filter((o) => o.status === "accepted").reduce((s, o) => s + o.trees, 0);

  const call = async (key: string, url: string, init: RequestInit) => {
    setBusy(key); setErr("");
    const r = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
    if (!r.ok) setErr((await r.json().catch(() => ({}))).error ?? "Something went wrong");
    setBusy(""); onChanged();
  };

  return (
    <section aria-label="Emissions and trees needed" className="card" style={{ overflow: "hidden" }}>
      <div className="card-head">
        <div>
          <h2 style={{ fontSize: 18 }}>Your emissions and trees needed</h2>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>See your satellite-estimated emissions, choose how much to offset with trees, and publish the need to farmers.</p>
        </div>
      </div>
      <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span className="muted" style={{ fontWeight: 500 }}>Yearly emissions · {factory.name}</span>
          <span className="head" style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em" }}>{n(tonnes)} <span style={{ fontSize: 16, fontWeight: 600 }}>t CO2e</span></span>
          <span className="muted" style={{ fontSize: 12 }}>
            {state === "loading" && "Checking satellite data…"}
            {state === "ok" && `Satellite and AI estimate · Climate TRACE · ${live?.year ?? "latest year"}${live?.owner ? ` · ${live.owner}` : ""}`}
            {state === "fallback" && "Live lookup failed, showing the saved 2024 figure from Climate TRACE"}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="pct" style={{ fontWeight: 600 }}>Offset <strong>{pct}%</strong> of these emissions with trees</label>
          <input id="pct" type="range" min={1} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} style={{ width: "100%", accentColor: "#1d6b44" }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[1, 5, 10, 25, 100].map((p) => <button key={p} type="button" className="btn ghost" style={{ minHeight: 36, padding: "0 12px" }} aria-pressed={pct === p} onClick={() => setPct(p)}>{p}%</button>)}
          </div>
        </div>

        <div className="stats">
          <div className="card stat"><span className="muted">Trees needed</span><span className="v">{n(trees)}</span><span className="muted" style={{ fontSize: 13 }}>at {KG_PER_TREE_YEAR} kg CO2 per tree per year</span></div>
          <div className="card stat"><span className="muted">Land needed</span><span className="v">{n(acres)} <span style={{ fontSize: 16 }}>acres</span></span><span className="muted" style={{ fontSize: 13 }}>about {n(TREES_PER_ACRE)} trees per acre</span></div>
          <div className="card stat"><span className="muted">Planting cost</span><span className="v">{pkr(cost.planting)}</span><span className="muted" style={{ fontSize: 13 }}>PKR {PLANT} per tree, one time</span></div>
          <div className="card stat"><span className="muted">Yearly farmer payouts</span><span className="v">{pkr(cost.yearlyPayout)}</span><span className="muted" style={{ fontSize: 13 }}>only healthy months · fee {pkr(cost.yearlyFee)}</span></div>
        </div>
        {pct > 10 && (
          <p role="note" className="alert" style={{ display: "block" }}>
            <strong>Trees alone will not cover this.</strong> {n(trees)} trees need about {n(acres)} acres, far more than farms near Karachi can offer. Use trees as one part of the plan, next to cutting emissions at the factory.
          </p>
        )}
        <p className="muted" style={{ fontSize: 12 }}>Assumption: {KG_PER_TREE_YEAR} kg CO2 per tree per year is a rough mature-tree average. Young trees in dry Sindh absorb less, so real needs are higher.</p>

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn" disabled={busy === "pub"} onClick={() => call("pub", "/api/requests", { method: "POST", body: JSON.stringify({ pct }) })}>
            <Icon name="tree" />{request ? "Update request" : "Publish tree request to farmers"}
          </button>
          {request && <span className="muted">Published: {n(request.trees)} trees ({request.pct}%). Farmers can see it in their accounts.</span>}
        </div>
        {err && <p className="err" role="alert">{err}</p>}

        {request && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid var(--line)", paddingTop: 20 }}>
            <div>
              <h2>Farmer offers</h2>
              <p className="muted" style={{ marginTop: 2 }}>{n(accepted)} of {n(request.trees)} trees covered by offers you accepted.</p>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={request.trees} aria-valuenow={Math.min(accepted, request.trees)} style={{ height: 10, borderRadius: 5, background: "#eef1ec", marginTop: 8, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.min(100, (accepted / request.trees) * 100)}%`, background: "var(--green)" }} />
              </div>
            </div>
            {offers.length === 0 && <p className="muted">No offers yet. Farmers will appear here when they offer land.</p>}
            {offers.map((o) => (
              <div key={o.id} className="card" style={{ padding: 16, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 200px" }}><strong>{farmers[o.farmerId] ?? o.farmerId}</strong><div className="muted" style={{ fontSize: 13 }}>{o.village} · {o.acres} acres available</div></div>
                <div style={{ flex: "1 1 150px" }}><strong className="num">{n(o.trees)}</strong> trees<div className="muted" style={{ fontSize: 13 }}>asks PKR {o.ask} per tree</div></div>
                <div style={{ flex: "0 1 140px" }} className="num"><strong>{pkr(o.trees * o.ask)}</strong><div className="muted" style={{ fontSize: 13 }}>planting cost</div></div>
                {o.status === "pending" ? (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="btn" style={{ minHeight: 40 }} disabled={!!busy} onClick={() => call(o.id, `/api/offers/${o.id}`, { method: "PATCH", body: JSON.stringify({ status: "accepted" }) })}>Accept</button>
                    <button type="button" className="btn ghost" style={{ minHeight: 40 }} disabled={!!busy} onClick={() => call(o.id, `/api/offers/${o.id}`, { method: "PATCH", body: JSON.stringify({ status: "declined" }) })}>Decline</button>
                  </div>
                ) : <span className={"pill " + (o.status === "accepted" ? "ok" : "warn")}>{o.status === "accepted" ? "Accepted" : "Declined"}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
