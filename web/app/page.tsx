"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ACCOUNTS, KOTRI_FARMER } from "@/lib/accounts";
import { FactoryPlanner } from "@/components/FactoryPlanner";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { Sparkline } from "@/components/Sparkline";
import { RANGES, THRESHOLD, isAlive, payout, pkr, totals, type Reading } from "@/lib/ledger";
import type { Offer, Request } from "@/lib/store";

type Me = { id: string; role: "factory" | "farmer"; name: string; facilityId?: number };
const farmers = Object.fromEntries(ACCOUNTS.filter((a) => a.role === "farmer").map((a) => [a.id, a.name]));
// Each funded plot carries its own satellite readings (computed from the farmer's drawn boundary).
const readingsOf = (o: Offer): Reading[] | null => o.readings?.items.map((r) => [r.quarter, r.ndvi, r.final] as Reading) ?? null;
const closedOf = (rs: Reading[]) => rs.filter(([, v, f]) => v !== null && f !== false) as [string, number, boolean?][];

export default function Dashboard() {
  const [me, setMe] = useState<Me | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [request, setRequest] = useState<Request | null>(null);

  const load = useCallback(async () => {
    const [m, o, r] = await Promise.all([fetch("/api/me"), fetch("/api/offers"), fetch("/api/requests")]);
    if (m.ok) setMe(await m.json());
    if (o.ok) setOffers(await o.json());
    if (r.ok) setRequest((await r.json())[0] ?? null);
  }, []);
  useEffect(() => { load(); }, [load]);

  const funded = offers.filter((o) => o.status === "accepted");
  const real = funded.filter((o) => readingsOf(o));
  const t = real.reduce((a, o) => { const x = totals(o.trees, readingsOf(o)!); return { paid: a.paid + x.paid, held: a.held + x.held, fee: a.fee + x.fee }; }, { paid: 0, held: 0, fee: 0 });
  const trees = funded.reduce((s, o) => s + o.trees, 0);
  const acres = funded.reduce((s, o) => s + o.acres, 0);

  if (!me) return <><Header /><main className="main"><p className="muted">Loading your account…</p></main></>;

  return (
    <>
      <Header />
      <main className="main">
        <div className="between">
          <div>
            <h1>{me.name}</h1>
            <p className="muted" style={{ marginTop: 4 }}>
              Your plots, checked from space every quarter. Farmers are paid only for quarters where trees are verified alive. Only you can see this page.
            </p>
          </div>
          <a className="btn" href="/api/report" download><Icon name="download" />Download report</a>
        </div>

        <section aria-label="Summary" className="stats">
          <div className="card stat"><span className="muted" style={{ fontWeight: 500 }}>Plots funded</span><span className="v">{funded.length}</span><span className="muted" style={{ fontSize: 13 }}>{trees.toLocaleString("en-US")} trees · {Math.round(acres)} acres</span></div>
          <div className="card stat"><span className="muted" style={{ fontWeight: 500 }}>Total paid to farmers</span><span className="v" style={{ color: "var(--green)" }}>{pkr(t.paid)}</span><span className="muted" style={{ fontSize: 13 }}>For quarters with trees verified alive</span></div>
          <div className="card stat warn"><span className="muted" style={{ fontWeight: 500 }}>Held back this year</span><span className="v" style={{ color: "#9a4a05" }}>{pkr(t.held)}</span><span className="pill warn" style={{ alignSelf: "flex-start", fontWeight: 500 }}>Not paid, trees not verified</span></div>
          <div className="card stat"><span className="muted" style={{ fontWeight: 500 }}>Shajar fee owed</span><span className="v">{pkr(t.fee)}</span><span className="muted" style={{ fontSize: 13 }}>10% of farmer payouts</span></div>
        </section>

        {me.facilityId && <FactoryPlanner facilityId={me.facilityId} request={request} offers={offers} farmers={farmers} onChanged={load} />}

        {real.flatMap((o) => {
          const held = closedOf(readingsOf(o)!).filter(([, v]) => !isAlive(v));
          return held.length ? [(
            <div key={o.id} role="status" className="alert">
              <Icon name="warn" size={22} stroke={2} color="#b45309" />
              <div style={{ flex: "1 1 400px" }}>
                <strong>{farmers[o.farmerId]} plot fell below the {THRESHOLD} alive threshold in {held.map(([m]) => `${m} (${RANGES[m]})`).join(", ")}</strong>
                {` · ${held.map(([m, v]) => `${m} ${v.toFixed(2)}`).join(", ")}. Those quarters were held back.`}
              </div>
              {o.farmerId === KOTRI_FARMER && <Link href="/plots/kotri" style={{ color: "var(--amber-ink)", fontWeight: 600 }}>View plot</Link>}
            </div>
          )] : [];
        })}

        <section aria-label="Plots" className="card plots" style={{ overflow: "hidden" }}>
          <div className="card-head"><h2 style={{ fontSize: 18 }}>Plots you fund</h2><span className="muted" style={{ fontSize: 13 }}>A plot appears here after you accept a farmer's offer</span></div>
          {funded.length === 0 ? (
            <p className="muted" style={{ padding: 24 }}>No funded plots yet. Publish your tree request above, then accept an offer from a farmer.</p>
          ) : (
            <div className="table"><div>
              <div className="tr head-row"><span>Plot</span><span>Farmer</span><span>Trees</span><span>Latest greenness</span><span>Status</span><span>Last payout</span><span /></div>
              {funded.map((o) => {
                const rs = readingsOf(o), cl = rs ? closedOf(rs) : [];
                const last = cl[cl.length - 1], lastGreen = rs ? rs[rs.length - 1][1] : null;
                const lastPaid = [...cl].reverse().find(([, v]) => isAlive(v));
                const Row = o.farmerId === KOTRI_FARMER ? Link : "div";
                return (
                  <Row key={o.id} href="/plots/kotri" className="tr">
                    <span style={{ display: "flex", flexDirection: "column" }}><strong style={{ fontWeight: 600 }}>{farmers[o.farmerId]} plot</strong><span className="muted" style={{ fontSize: 13 }}>{o.acres} acres · {o.village}</span></span>
                    <span>{farmers[o.farmerId]}</span>
                    <span className="num">{o.trees.toLocaleString("en-US")}</span>
                    {rs && lastGreen !== null ? (
                      <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <strong className="num" style={{ color: last && isAlive(last[1]) ? "var(--green)" : "#9a4a05", minWidth: 36 }}>{lastGreen.toFixed(2)}</strong><Sparkline values={rs.map(([, v]) => v ?? 0)} />
                      </span>
                    ) : <span className="muted">{o.boundary ? "Checking from space…" : "No land marked"}</span>}
                    <span>{!last ? <span className="pill warn"><Icon name="info" size={14} stroke={2.4} />Pending</span>
                      : isAlive(last[1]) ? <span className="pill ok"><Icon name="check" size={14} stroke={2.6} />Alive</span>
                      : <span className="pill warn"><Icon name="info" size={14} stroke={2.4} />Not verified</span>}</span>
                    <span style={{ display: "flex", flexDirection: "column" }}>
                      {lastPaid ? <><span className="num" style={{ fontWeight: 500 }}>{pkr(payout(o.trees, lastPaid[1]))}</span><span className="muted" style={{ fontSize: 13 }}>{lastPaid[0]} {RANGES[lastPaid[0]]}</span></> : <span className="muted">None yet</span>}
                    </span>
                    {o.farmerId === KOTRI_FARMER ? <Icon name="chevron" size={20} stroke={2} color="#5b675f" /> : <span />}
                  </Row>
                );
              })}
            </div></div>
          )}
        </section>
      </main>
    </>
  );
}
