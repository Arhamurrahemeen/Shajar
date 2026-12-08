"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import type { LatLng } from "@/components/PlotMap";
import { useQuarterTiles } from "@/lib/useQuarterTiles";
import { FARMS } from "@/lib/farms";
import { THRESHOLD, areaAcres, health, isAlive } from "@/lib/ledger";
import { Scene, useReadings } from "@/lib/useReadings";

const PlotMap = dynamic(() => import("@/components/PlotMap").then((m) => m.PlotMap), {
  ssr: false, loading: () => <div style={{ height: 520, background: "#e7ece5" }} />,
});

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
const fillFor = (v: number) => {
  const t = Math.max(0, Math.min(1, (v - 0.15) / 0.4));
  return `rgb(${lerp(217, 34, t)},${lerp(119, 163, t)},${lerp(6, 85, t)})`;
};

export default function CheckLand() {
  const [mode, setMode] = useState<"farm" | "any">("any");
  const [canFarm, setCanFarm] = useState(false); // factories see only land they fund; the Kotri farmer sees their own
  useEffect(() => {
    Promise.all([fetch("/api/me").then((r) => (r.ok ? r.json() : null)), fetch("/api/offers").then((r) => (r.ok ? r.json() : []))]).then(([me, offers]) => {
      const ok = me?.id === "kotri" || (me?.role === "factory" && offers.some((o: { status: string; farmerId: string }) => o.status === "accepted" && o.farmerId === "kotri"));
      setCanFarm(!!ok); if (ok) setMode("farm");
    }).catch(() => {});
  }, []);
  const [farmId, setFarmId] = useState(FARMS[0].id);
  const [drawing, setDrawing] = useState(false);
  const [drawn, setDrawn] = useState<LatLng[]>([]);
  const [sel, setSel] = useState(-1); // -1 = latest quarter

  const farm = FARMS.find((f) => f.id === farmId)!;
  const points = mode === "farm" ? farm.ring : drawn;
  const known = mode === "farm" && farm.readings ? { key: JSON.stringify(farm.ring), q: farm.readings, scenes: farm.scenes } : null;
  const { q, scenes, status } = useReadings(points, drawing, known);
  const acres = areaAcres(points);
  const idx = q ? (sel < 0 ? q.length - 1 : sel) : 0;
  const cur = q ? q[idx] : null;
  const quarter = useQuarterTiles(cur?.[0]); // Sentinel-2 tiles for the selected quarter, used by the map's layers button
  const shown = scenes?.[idx] ?? [];
  const newest = [...shown].sort((a, b) => a.date.localeCompare(b.date)).pop();

  return (
    <>
      <Header />
      <main className="main">
        <div>
          <h1>Check land greenness</h1>
          <p className="muted" style={{ marginTop: 4 }}>
            Pick a farmer's registered land, or mark any land on the map. We read Sentinel-2 satellite images and report how green the plants are each quarter.
          </p>
        </div>

        <div className="row">
          <section aria-label="Map" className="card panel" style={{ flex: "3 1 620px" }}>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <div role="group" aria-label="What to check" className="seg">
                {canFarm && <button type="button" aria-pressed={mode === "farm"} onClick={() => { setMode("farm"); setDrawing(false); setSel(-1); }}>Farmer's land</button>}
                <button type="button" aria-pressed={mode === "any"} onClick={() => { setMode("any"); setSel(-1); }}>Any location</button>
              </div>
            </div>

            {mode === "farm" ? (
              <label className="field" style={{ maxWidth: 420 }}>
                Registered farmer land
                <select value={farmId} onChange={(e) => { setFarmId(e.target.value); setSel(-1); }}
                  style={{ minHeight: 44, padding: "0 12px", border: "1px solid #c9d2cb", borderRadius: 10, font: "inherit", fontWeight: 400, background: "#fff" }}>
                  {FARMS.map((f) => <option key={f.id} value={f.id}>{f.name} · {f.farmer}</option>)}
                </select>
              </label>
            ) : (
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                {drawing ? (
                  <>
                    <button type="button" className="btn" style={{ minHeight: 40 }} disabled={drawn.length < 3} onClick={() => setDrawing(false)}>Done</button>
                    <button type="button" className="btn ghost" style={{ minHeight: 40 }} disabled={!drawn.length} onClick={() => setDrawn(drawn.slice(0, -1))}>Undo point</button>
                    <span className="muted">Click the corners of the land on the map.</span>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn" style={{ minHeight: 40 }} onClick={() => { setDrawn([]); setDrawing(true); setSel(-1); }}>
                      {drawn.length ? "Mark new land" : "Mark land"}
                    </button>
                    <span className="muted">{drawn.length >= 3 ? <>Area <strong>{acres.toFixed(1)}</strong> acres</> : "Zoom to any land in the world, then mark its corners."}</span>
                  </>
                )}
              </div>
            )}

            <div style={{ position: "relative", borderRadius: 10, overflow: "hidden" }}>
              <PlotMap drawing={drawing} points={points} height={520} quarter={quarter} defaultGreen
                start={[27.5, 68.4]} zoom={6} // wide start; farmer land and drawn land zoom themselves
                fill={cur && cur[1] !== null ? fillFor(cur[1]) : "#9aa59d"} onAdd={(p) => setDrawn((d) => [...d, p])}
                label="Satellite map for checking land greenness" />
            </div>
          </section>

          <section aria-label="Result" className="card panel" style={{ flex: "2 1 340px", gap: 16 }}>
            <h2>Plant health</h2>
            {points.length < 3 && <p className="muted">No land selected yet. Mark an area on the map to see its greenness.</p>}
            {status === "loading" && <p role="status" className="muted">Reading Sentinel-2 images for this land. This takes up to a minute.</p>}
            {status === "error" && <p role="alert" className="err">Could not fetch Sentinel-2 data. Check your connection and mark the land again.</p>}

            {q && cur && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span className="muted">{mode === "farm" ? `${farm.name} · ${farm.farmer}` : "Your marked land"} · {acres.toFixed(1)} acres</span>
                  {cur[1] === null ? (
                    <>
                      <span className="head" style={{ fontSize: 28, fontWeight: 800 }}>No clear image</span>
                      <span className="muted" style={{ fontSize: 13 }}>{cur[0]}: every satellite pass was cloudy over this land, so we can't judge it. Try another quarter.</span>
                    </>
                  ) : (
                    <>
                      <span className="head" style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.02em" }}>{cur[1].toFixed(2)}</span>
                      <span className={"pill " + health(cur[1]).tone} style={{ alignSelf: "flex-start" }}>
                        <Icon name={health(cur[1]).tone === "ok" ? "check" : "warn"} size={14} stroke={2.6} />{health(cur[1]).label}
                      </span>
                      <span className="muted" style={{ fontSize: 13 }}>{cur[0]} 2026{cur[2] === false ? " (still running)" : ""} · {isAlive(cur[1]) ? `at or above the ${THRESHOLD} alive line` : `below the ${THRESHOLD} alive line`}</span>
                    </>
                  )}
                </div>

                <div role="group" aria-label="Quarter" className="seg">
                  {q.map(([name], i) => <button key={name} type="button" aria-pressed={i === idx} onClick={() => setSel(i)}>{name}</button>)}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {q.map(([name, v]) => (
                    <div key={name} style={{ display: "grid", gridTemplateColumns: "40px 1fr 44px", gap: 10, alignItems: "center" }}>
                      <span style={{ fontWeight: 600 }}>{name}</span>
                      <span style={{ position: "relative", height: 14, borderRadius: 7, background: "#eef1ec" }}>
                        {v !== null && <span style={{ display: "block", height: "100%", width: `${Math.min(100, (Math.max(v, 0) / 0.6) * 100)}%`, borderRadius: 7, background: fillFor(v) }} />}
                        <span style={{ position: "absolute", left: `${(THRESHOLD / 0.6) * 100}%`, top: -3, width: 2, height: 20, background: "var(--ink)" }} />
                      </span>
                      <span className="num" style={{ fontWeight: 600, textAlign: "right" }}>{v === null ? "n/a" : v.toFixed(2)}</span>
                    </div>
                  ))}
                  <span className="muted" style={{ fontSize: 12 }}>Black line = {THRESHOLD} alive threshold · Sentinel-2, 2026</span>
                </div>

                {shown.length > 0 && (
                  <p className="muted" style={{ fontSize: 12 }}>
                    Each image that quarter: {[...shown].sort((a, b) => a.date.localeCompare(b.date)).map((x) => `${x.date.slice(5)} → ${x.ndvi.toFixed(2)}`).join(" · ")}
                  </p>
                )}
                {newest && points.length >= 3 && <SatPhoto scene={newest} points={points} count={shown.length} />}

                <details style={{ fontSize: 12 }}>
                  <summary className="muted" style={{ cursor: "pointer" }}>Boundary coordinates (lat, lng)</summary>
                  <code style={{ wordBreak: "break-all" }}>{points.map(([a, o]) => `${a.toFixed(5)}, ${o.toFixed(5)}`).join(" | ")}</code>
                </details>

                {mode === "farm" && farm.ledger && (
                  <Link href={farm.ledger} className="btn ghost" style={{ justifyContent: "center" }}>Open payout ledger</Link>
                )}
                {acres < 1 && mode === "any" && <p className="muted" style={{ fontSize: 13 }}>Under 1 acre: Sentinel-2 pixels are 10 m, so this reading is rough.</p>}
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

// What Sentinel-2 actually saw: a true-colour crop of the land from the newest clear image that quarter.
// Esri's photo above can be from another date, so compare this picture with the number, not the Esri photo.
function SatPhoto({ scene, points, count }: { scene: Scene; points: LatLng[]; count: number }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  useEffect(() => setState("loading"), [scene.id]);
  const la = points.map((p) => p[0]), lo = points.map((p) => p[1]);
  const padLa = Math.max((Math.max(...la) - Math.min(...la)) * 0.8, 0.0012), padLo = Math.max((Math.max(...lo) - Math.min(...lo)) * 0.8, 0.0012);
  const [minLo, maxLo, minLa, maxLa] = [Math.min(...lo) - padLo, Math.max(...lo) + padLo, Math.min(...la) - padLa, Math.max(...la) + padLa];
  const W = 400, H = Math.round((W * (maxLa - minLa)) / ((maxLo - minLo) * Math.cos((points[0][0] * Math.PI) / 180)));
  const url = `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${minLo},${minLa},${maxLo},${maxLa}/${W}x${H}.png?collection=sentinel-2-l2a&item=${scene.id}&assets=visual&asset_bidx=visual%7C1,2,3`;
  const xy = points.map(([a, o]) => `${((o - minLo) / (maxLo - minLo)) * W},${((maxLa - a) / (maxLa - minLa)) * H}`).join(" ");
  return (
    <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", background: "#e7ece5" }}>
        {state === "loading" && <div className="muted" style={{ padding: 24, textAlign: "center" }}>Loading Sentinel-2 image…</div>}
        {state === "error" && <div className="err" style={{ padding: 24, textAlign: "center" }}>Could not load the Sentinel-2 image. The service may be busy; reselect the quarter to retry.</div>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={url} src={url} alt={`Sentinel-2 true-colour image of the land on ${scene.date}`} width="100%" onLoad={() => setState("ok")} onError={() => setState("error")}
          style={{ display: state === "ok" ? "block" : "none", imageRendering: "pixelated" }} />
        <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: state === "ok" ? "block" : "none" }} aria-hidden="true">
          <polygon points={xy} fill="none" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
      <figcaption className="muted" style={{ fontSize: 12 }}>
        What Sentinel-2 saw on {scene.date} (each square = 10 m). {count} clear image{count === 1 ? "" : "s"} used; the number is their median.
      </figcaption>
    </figure>
  );
}
