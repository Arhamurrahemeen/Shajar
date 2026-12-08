"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { KOTRI_FARMER } from "@/lib/accounts";
import type { Offer } from "@/lib/store";
import { Icon } from "@/components/Icon";
import dynamic from "next/dynamic";
import { areaAcres, ACRES, FEE, QUARTERS, RANGES, THRESHOLD, TREES, isAlive, payout, pkr, totals, type Reading } from "@/lib/ledger";

const PlotMap = dynamic(() => import("@/components/PlotMap").then((m) => m.PlotMap), { ssr: false, loading: () => <div style={{ height: 470, background: "#e7ece5" }} /> });
import type { LatLng } from "@/components/PlotMap";
import { useQuarterTiles } from "@/lib/useQuarterTiles";
const KEY = "shajar-kotri-boundary";
const xOf = (i: number, n: number) => +(70 + (i * 380) / Math.max(n - 1, 1)).toFixed(1);
const yOf = (v: number) => +(250 - (v / 0.6) * 226).toFixed(1);
const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
const fillFor = (v: number) => {
  const t = Math.max(0, Math.min(1, (v - 0.15) / 0.4));
  return `rgb(${lerp(217, 34, t)},${lerp(119, 163, t)},${lerp(6, 85, t)})`;
};

function PlotDetailInner() {
  const [sel, setSel] = useState(QUARTERS.length - 1);
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState<LatLng[]>([]);
  // Boundary: saved in this browser, else public/kotri-plot.geojson if present, else nothing selected.
  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (Array.isArray(s) && s.length) { setPoints(s); return; } } catch {}
    fetch("/kotri-plot.geojson").then((r) => (r.ok ? r.json() : Promise.reject())).then((g) => {
      const f = g.type === "FeatureCollection" ? g.features[0].geometry : g.type === "Feature" ? g.geometry : g;
      const ring = (f.type === "MultiPolygon" ? f.coordinates[0][0] : f.coordinates[0]) as [number, number][];
      const p = ring.slice(0, -1).map(([lo, la]) => [la, lo] as LatLng);
      demoKey.current = JSON.stringify(p);
      setPoints(p);
    }).catch(() => {});
  }, []);
  const update = (p: LatLng[]) => { setPoints(p); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} };
  const drawn = areaAcres(points);
  // Readings belong to the boundary: the demo plot uses the saved real run, a drawn one is fetched live.
  const demoKey = useRef<string | null>(null);
  const key = JSON.stringify(points);
  const isCustom = points.length >= 3 && key !== demoKey.current;
  const [custom, setCustom] = useState<{ key: string; q: [string, number | null][] } | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => {
    if (drawing || !isCustom || custom?.key === key) { setStatus("idle"); return; }
    let dead = false;
    setStatus("loading");
    fetch("/api/ndvi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ points }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!dead) { setCustom({ key, q: d.readings.map((r: { quarter: string; ndvi: number | null; final: boolean }) => [r.quarter, r.ndvi, r.final]) }); setStatus("idle"); } })
      .catch(() => { if (!dead) setStatus("error"); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, drawing]);
  const live = isCustom ? (custom?.key === key ? custom.q : null) : QUARTERS;
  const pending = live === null; // drawn boundary with no reading yet: never show another plot's numbers as its own
  const Q: Reading[] = live ?? QUARTERS;
  const [selQ, selV] = Q[sel];
  const quarter = useQuarterTiles(selV !== null ? selQ : undefined); // Sentinel-2 tiles for the map's layers button
  const t = totals(TREES, Q);
  const closed = Q.filter(([, v, f]) => v !== null && f !== false); // payouts and counts use only finished quarters
  const withData = closed.length;
  const aliveCount = closed.filter(([, v]) => isAlive(v as number)).length;
  const running = Q.some(([, v, f]) => v !== null && f === false);
  const last = [...closed].pop() as [string, number] | undefined;
  const [lastQ, lastV] = last ?? ["", 0];
  const pts = Q.flatMap(([, v], i) => (v === null ? [] : [`${xOf(i, Q.length)},${yOf(v)}`])).join(" ");

  return (
    <>
      <Header />
      <main className="main" style={{ paddingTop: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Link href="/" style={{ color: "var(--ink2)", textDecoration: "none", fontWeight: 500, display: "inline-flex", alignItems: "center", gap: 4, alignSelf: "flex-start" }}>
            <Icon name="back" size={16} stroke={2} />All plots
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <h1 style={{ fontSize: 32 }}>Kotri plot</h1>
            {!last
              ? <span className="pill warn">No clear image yet</span>
              : isAlive(lastV)
              ? <span className="pill ok">Verified alive in {lastQ}</span>
              : <span className="pill warn">Not verified in {lastQ}</span>}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span className="chip"><strong>{ACRES}</strong> acres</span>
            <span className="chip"><strong>{TREES.toLocaleString("en-US")}</strong> trees</span>
            <span className="chip">Farmer <strong>Demo Farmer</strong></span>
            <span className="chip" style={{ background: "var(--green-bg)", border: 0, color: "var(--green-ink)", display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 500 }}>
              <Icon name="sat" size={16} stroke={2} />Verified by Sentinel-2, checked every quarter
            </span>
          </div>
        </div>

        {!pending && withData > 0 && (
          <div role="status" className="alert" style={{ background: aliveCount === withData ? "var(--green-bg)" : undefined, borderColor: aliveCount === withData ? "#9ccbae" : undefined, color: "var(--ink)" }}>
            <Icon name={aliveCount === withData ? "check" : "warn"} size={22} stroke={2.2} color={aliveCount === withData ? "#1d6b44" : "#b45309"} />
            <div style={{ flex: "1 1 400px" }}>
              <strong>{aliveCount} of {withData} quarters paid: {pkr(t.paid)} released to the farmer. </strong>
              {withData - aliveCount > 0
                ? `Held back in ${closed.filter(([, v]) => !isAlive(v as number)).map(([m, v]) => `${m} ${RANGES[m] ?? ""} (${(v as number).toFixed(2)})`).join(", ")}: ${pkr(t.held)} not paid because the trees did not look healthy from space.`
                : "Every finished quarter looked healthy, so nothing was held back."}
            </div>
          </div>
        )}

        <div className="row">
          <section aria-label="Satellite map" className="card panel" style={{ flex: "3 1 600px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <h2>Satellite view</h2>
              <div role="group" aria-label="Quarter" className="seg">
                {Q.map(([q], i) => (
                  <button key={q} type="button" aria-pressed={i === sel} onClick={() => setSel(i)}>{q}</button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              {drawing ? (
                <>
                  <button type="button" className="btn" style={{ minHeight: 40 }} disabled={points.length < 3} onClick={() => setDrawing(false)}>Done</button>
                  <button type="button" className="btn ghost" style={{ minHeight: 40 }} disabled={!points.length} onClick={() => update(points.slice(0, -1))}>Undo point</button>
                  <span className="muted">Click the corners of the farmer's land on the map.</span>
                </>
              ) : (
                <>
                  <button type="button" className="btn" style={{ minHeight: 40 }} onClick={() => { update([]); setDrawing(true); }}>
                    {points.length ? "Redraw boundary" : "Mark farmer's land"}
                  </button>
                  {points.length >= 3 && <span className="muted">Drawn area <strong>{drawn.toFixed(1)}</strong> acres (plot record: {ACRES})</span>}
                  {!points.length && <span className="muted">No boundary selected yet. Zoom to the land, then mark its corners.</span>}
                </>
              )}
            </div>
            {status === "loading" && <p role="status" className="muted">Reading Sentinel-2 for your boundary. This takes up to a minute.</p>}
            {status === "error" && <p role="alert" className="err">Could not fetch Sentinel-2 data for this land. Check your connection and redraw to try again.</p>}
            {isCustom && !pending && (
              <p className="muted">Greenness below is measured for <strong>your drawn boundary</strong>, not the demo plot.{drawn < 1 ? " This area is under 1 acre, and Sentinel-2 pixels are 10 m, so the reading is rough." : ""}</p>
            )}
            <div style={{ position: "relative", borderRadius: 10, overflow: "hidden" }}>
              <PlotMap quarter={quarter} drawing={drawing} points={points} fill={pending || selV === null ? "#9aa59d" : fillFor(selV)} onAdd={(p) => update([...points, p])}
                label={`Satellite map of Kotri plot, ${selQ} 2026, greenness ${selV === null ? "no data" : selV.toFixed(2)}`} />
              <div className="maptip" style={{ left: 68, top: 12, display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>{selQ} 2026</span>
                {pending ? <span style={{ fontWeight: 700, fontSize: 16 }}>No reading for this land yet</span> : selV === null ? <span style={{ fontWeight: 700, fontSize: 16 }}>No clear satellite image</span> : (
                  <span style={{ fontWeight: 700, fontSize: 16 }}>
                    Greenness {selV.toFixed(2)} · <span style={{ color: isAlive(selV) ? "var(--green-ink)" : "var(--amber-ink)" }}>{isAlive(selV) ? "Alive" : "Not alive"}</span>
                  </span>
                )}
              </div>
              <div className="maptip" style={{ right: 12, bottom: 12, width: 220, display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>Greenness</span>
                <div style={{ position: "relative", height: 10, borderRadius: 5, background: "linear-gradient(90deg,#d97706,#22a355)" }}>
                  <span style={{ position: "absolute", zIndex: 500, left: "50%", top: -3, width: 2, height: 16, background: "var(--ink)" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--ink2)" }}><span>0.15 dry</span><span>{THRESHOLD}</span><span>0.55 green</span></div>
              </div>
            </div>
          </section>

          <section aria-label="Greenness chart" className="card panel" style={{ flex: "2 1 400px", opacity: pending ? 0.35 : 1 }}>
            <div>
              <h2>Greenness by quarter</h2>
              <p className="muted" style={{ marginTop: 2 }}>{withData - aliveCount} of {withData} finished quarters fell below the alive threshold.{running ? " The current quarter is still running." : ""}</p>
            </div>
            <svg width="100%" viewBox="0 0 480 290" role="img" aria-label={"Line chart. " + Q.map(([q, v]) => `${q} ${v === null ? "no data" : v.toFixed(2)}`).join(", ") + `. Alive threshold ${THRESHOLD}`} style={{ display: "block" }}>
              <g fontSize="12" fill="#5b675f">
                {[0.6, 0.4, 0.2, 0].map((g) => (
                  <g key={g}>
                    <line x1="48" y1={yOf(g)} x2="456" y2={yOf(g)} stroke={g === 0 ? "#c9d2cb" : "#eef1ec"} />
                    <text x="38" y={yOf(g) + 4} textAnchor="end">{g}</text>
                  </g>
                ))}
              </g>
              <rect x="48" y={yOf(THRESHOLD)} width="408" height={250 - yOf(THRESHOLD)} fill="#fdf1e2" opacity="0.6" />
              <line x1="48" y1={yOf(THRESHOLD)} x2="456" y2={yOf(THRESHOLD)} stroke="#9a4a05" strokeWidth="2" strokeDasharray="8 6" />
              <text x="456" y={yOf(THRESHOLD) - 8} textAnchor="end" fontSize="12" fontWeight="700" fill="#8a4204">Alive threshold {THRESHOLD}</text>
              <polyline points={pts} fill="none" stroke="#4a564e" strokeWidth="2.5" strokeLinejoin="round" />
              {Q.map(([q, v], i) => {
                if (v === null) return <text key={q} x={xOf(i, Q.length)} y="274" textAnchor="middle" fontSize="11" fill="#4a564e">{q}*</text>;
                const c = isAlive(v) ? "#1d6b44" : "#d97706";
                return (
                  <g key={q}>
                    {i === sel && <circle cx={xOf(i, Q.length)} cy={yOf(v)} r="12" fill="none" stroke={c} strokeWidth="2" />}
                    <circle cx={xOf(i, Q.length)} cy={yOf(v)} r="6" fill={c} stroke="#fff" strokeWidth="2" />
                    <text x={xOf(i, Q.length)} y={yOf(v) - 16} textAnchor="middle" fontSize="11" fontWeight="700" fill={isAlive(v) ? "#165a38" : "#8a4204"}>{v.toFixed(2)}</text>
                    <text x={xOf(i, Q.length)} y="274" textAnchor="middle" fontSize="11" fill="#4a564e">{q}</text>
                  </g>
                );
              })}
            </svg>
            <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--ink2)", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: "#1d6b44" }} />Alive ({THRESHOLD} or more)</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: "#d97706" }} />Not alive (below {THRESHOLD})</span>
            </div>
          </section>
        </div>

        <section aria-label="Quarterly ledger" className="card ledger" style={{ overflow: "hidden", opacity: pending ? 0.35 : 1 }}>
          <div className="card-head">
            <h2>Quarterly ledger · 2026</h2>
            <span className="muted">A healthy quarter (greenness {THRESHOLD} or more) releases PKR {(TREES * 100).toLocaleString("en-US")} for {TREES.toLocaleString("en-US")} trees. Otherwise it is held back.</span>
          </div>
          <div className="table"><div>
            <div className="tr head-row"><span>Quarter</span><span>Greenness</span><span>Verdict</span><span>Payout</span><span style={{ textAlign: "right" }}>Shajar fee</span></div>
            {Q.map(([q, v, fin]) => {
              if (v !== null && fin === false) return (
                <div key={q} className="tr">
                  <strong style={{ fontWeight: 600 }}>{q} <span className="muted" style={{ fontWeight: 400 }}>{RANGES[q]}</span></strong>
                  <span className="num" style={{ fontWeight: 600 }}>{v.toFixed(2)}</span>
                  <span><span className="pill warn"><Icon name="info" size={14} stroke={2.4} />In progress</span></span>
                  <span style={{ display: "flex", flexDirection: "column" }}>
                    <strong style={{ fontWeight: 600 }}>Decided after the quarter ends</strong>
                    <span className="muted" style={{ fontSize: 13 }}>Greenness so far {v.toFixed(2)}{isAlive(v) ? "" : `, below ${THRESHOLD}: at risk of being held back`}</span>
                  </span>
                  <span className="num" style={{ textAlign: "right" }}>PKR 0</span>
                </div>
              );
              if (v === null) return (
                <div key={q} className="tr">
                  <strong style={{ fontWeight: 600 }}>{q} <span className="muted" style={{ fontWeight: 400 }}>{RANGES[q]}</span></strong>
                  <span className="muted">n/a</span>
                  <span><span className="pill warn"><Icon name="info" size={14} stroke={2.4} />No data</span></span>
                  <span style={{ display: "flex", flexDirection: "column" }}>
                    <strong style={{ fontWeight: 600 }}>Deferred</strong>
                    <span className="muted" style={{ fontSize: 13 }}>No clear satellite image; decided at the next check</span>
                  </span>
                  <span className="num" style={{ textAlign: "right" }}>PKR 0</span>
                </div>
              );
              const alive = isAlive(v);
              const p = payout(TREES, v);
              return (
                <div key={q} className={"tr" + (alive ? "" : " held")}>
                  <strong style={{ fontWeight: 600 }}>{q} <span className="muted" style={{ fontWeight: 400 }}>{RANGES[q]}</span></strong>
                  <span className="num" style={{ fontWeight: 600, color: alive ? "var(--green)" : "#9a4a05" }}>{v.toFixed(2)}</span>
                  <span>
                    {alive
                      ? <span className="pill ok"><Icon name="check" size={14} stroke={2.6} />Alive</span>
                      : <span className="pill warn"><Icon name="x" size={14} stroke={2.6} />Not alive</span>}
                  </span>
                  <span style={{ display: "flex", flexDirection: "column" }}>
                    <span><strong className="num" style={{ fontWeight: 600 }}>{pkr(p)}</strong>{" "}
                      <span style={{ color: alive ? "var(--green-ink)" : "var(--amber-ink)", fontWeight: 500 }}>{alive ? "Paid" : "Held back"}</span></span>
                    {!alive && <span className="muted" style={{ fontSize: 13 }}>Greenness {v.toFixed(2)} is below {THRESHOLD}</span>}
                  </span>
                  <span className="num" style={{ textAlign: "right" }}>{pkr(p * FEE)}</span>
                </div>
              );
            })}
            <div className="tr total">
              <span>Closed quarters</span><span />
              <span>{aliveCount} of {withData} alive</span>
              <span>{pkr(t.paid)} paid · <span style={{ color: "var(--amber-ink)" }}>{pkr(t.held)} held back</span></span>
              <span style={{ textAlign: "right" }}>{pkr(t.fee)}</span>
            </div>
          </div></div>
        </section>
      </main>
    </>
  );
}

// A factory sees this page only for land it funds: it must have accepted the Kotri farmer's offer.
export default function PlotDetail() {
  const [state, setState] = useState<"loading" | "yes" | "no">("loading");
  useEffect(() => {
    fetch("/api/offers").then((r) => (r.ok ? r.json() : [])).then((o: Offer[]) =>
      setState(o.some((x) => x.status === "accepted" && x.farmerId === KOTRI_FARMER) ? "yes" : "no")).catch(() => setState("no"));
  }, []);
  if (state === "yes") return <PlotDetailInner />;
  return (
    <>
      <Header />
      <main className="main">
        <h1>Plots</h1>
        <p className="muted">{state === "loading" ? "Loading…" : "You do not fund any plot with satellite data yet. Accept a farmer's offer on your dashboard and the plot will appear here."}</p>
        {state === "no" && <p><Link href="/" className="btn">Go to dashboard</Link></p>}
      </main>
    </>
  );
}
