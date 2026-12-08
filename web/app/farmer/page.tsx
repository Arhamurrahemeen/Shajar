"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { ACCOUNTS } from "@/lib/accounts";
import { QUARTERS, RANGES, areaAcres, isAlive, payout, pkr } from "@/lib/ledger";
import { TREES_PER_ACRE } from "@/lib/offset";
import type { LatLng } from "@/components/PlotMap";
import type { Offer, Request } from "@/lib/store";

const PlotMap = dynamic(() => import("@/components/PlotMap").then((m) => m.PlotMap), { ssr: false, loading: () => <div style={{ height: 300, background: "#e7ece5" }} /> });
type Me = { id: string; name: string; village?: string; acres?: number };
type Req = Request & { factory: string };
const n = (x: number) => Math.round(x).toLocaleString("en-US");
const factoryName = (id: string) => ACCOUNTS.find((a) => a.id === id)?.name ?? id;
const URDU_QUARTERS = ["پہلی سہ ماہی (جنوری–مارچ)", "دوسری سہ ماہی (اپریل–جون)", "تیسری سہ ماہی (جولائی–ستمبر)", "چوتھی سہ ماہی (اکتوبر–دسمبر)"];

const T = {
  en: {
    hello: "Assalam-o-Alaikum", wanted: "Trees wanted", none: "No factory has asked for trees yet.", needs: "needs", trees: "trees",
    mark: "Mark your land", markHelp: "Zoom to your land, press Mark land, then tap its corners on the map.", markBtn: "Mark land", redo: "Mark again", done: "Done", undo: "Undo", area: "Area", treesYou: "Trees you will plant", landFirst: "Mark your land first.", ask: "Your price per tree (PKR)", send: "Send offer", mine: "My offers", pending: "Waiting for the factory", accepted: "Accepted", declined: "Declined",
    noOffers: "You have not sent an offer yet.", land: "My land", waiting: "Accepted. The first satellite check for your land is coming.",
    heroOk: "Your trees look healthy", heroOkSub: "Greenness seen from space is good.", heroCare: "Your trees need care", heroCareSub: "Greenness seen from space is low.",
    year: "This year", paid: (v: number) => `Paid ${pkr(v)}`, notPaid: "Not paid this quarter.", running: "Quarter still running. We decide when it ends.", soFar: "Greenness so far", dry: "Trees look dry. Visit your field.", earned: "Earned this year", money: (v: number) => pkr(v),
    months: QUARTERS.map(([q]) => `${q} · ${RANGES[q]}`),
  },
  ur: {
    hello: "السلام علیکم", wanted: "درخت چاہییں", none: "ابھی کسی فیکٹری نے درخت نہیں مانگے۔", needs: "کو چاہییں", trees: "درخت",
    mark: "اپنی زمین نشان زد کریں", markHelp: "اپنی زمین تک زوم کریں، زمین نشان زد کریں دبائیں، پھر نقشے پر کونوں کو چھوئیں۔", markBtn: "زمین نشان زد کریں", redo: "دوبارہ", done: "ہو گیا", undo: "واپس", area: "رقبہ", treesYou: "آپ کتنے درخت لگائیں گے", landFirst: "پہلے اپنی زمین نشان زد کریں۔", ask: "آپ کی قیمت فی درخت (روپے)", send: "پیشکش بھیجیں", mine: "میری پیشکشیں", pending: "فیکٹری کے جواب کا انتظار", accepted: "منظور", declined: "مسترد",
    noOffers: "آپ نے ابھی کوئی پیشکش نہیں بھیجی۔", land: "میری زمین", waiting: "منظور ہو گئی۔ آپ کی زمین کی پہلی سیٹلائٹ جانچ جلد ہوگی۔",
    heroOk: "آپ کے درخت صحت مند ہیں", heroOkSub: "خلا سے نظر آنے والی ہریالی اچھی ہے۔", heroCare: "آپ کے درختوں کو دیکھ بھال چاہیے", heroCareSub: "خلا سے نظر آنے والی ہریالی کم ہے۔",
    year: "اس سال", paid: (v: number) => `${n(v)} روپے مل گئے`, notPaid: "اس سہ ماہی پیسے نہیں ملے۔", running: "سہ ماہی ابھی جاری ہے۔ ختم ہونے پر فیصلہ ہوگا۔", soFar: "اب تک کی ہریالی", dry: "درخت سوکھے لگ رہے ہیں۔ اپنے کھیت جائیں۔", earned: "اس سال کی کمائی",
    money: (v: number) => `${(v / 100000).toLocaleString("en-US", { maximumFractionDigits: 1 })} لاکھ روپے`, months: URDU_QUARTERS,
  },
};

export default function Farmer() {
  const [lang, setLang] = useState<"en" | "ur">("en");
  const [me, setMe] = useState<Me | null>(null);
  const [reqs, setReqs] = useState<Req[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [form, setForm] = useState<Record<string, { trees: string; ask: string }>>({});
  const [land, setLandRaw] = useState<LatLng[]>([]);
  const [drawing, setDrawing] = useState(false);
  const acres = areaAcres(land);
  const setLand = (p: LatLng[]) => { setLandRaw(p); try { localStorage.setItem("shajar-farmer-land", JSON.stringify(p)); } catch {} };
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem("shajar-farmer-land") ?? "[]"); if (Array.isArray(s)) setLandRaw(s); } catch {} }, []);
  const [err, setErr] = useState<Record<string, string>>({});
  const t = T[lang], ur = lang === "ur";

  const load = useCallback(async () => {
    const [m, r, o] = await Promise.all([fetch("/api/me"), fetch("/api/requests"), fetch("/api/offers")]);
    if (m.ok) setMe(await m.json());
    if (r.ok) setReqs(await r.json());
    if (o.ok) setOffers(await o.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent, factoryId: string) => {
    e.preventDefault();
    const f = form[factoryId] ?? { trees: String(Math.round(acres * TREES_PER_ACRE)), ask: "250" };
    const r = await fetch("/api/offers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ factoryId, boundary: land, trees: Number(f.trees), ask: Number(f.ask) }) });
    setErr({ ...err, [factoryId]: r.ok ? "" : (await r.json().catch(() => ({}))).error ?? "Could not send" });
    load();
  };

  if (!me) return <><Header /><main className="main"><p className="muted">Loading…</p></main></>;
  const funded = offers.filter((o) => o.status === "accepted");
  const status = (s: Offer["status"]) => (s === "pending" ? t.pending : s === "accepted" ? t.accepted : t.declined);

  return (
    <>
      <Header />
      <div className="farmer" lang={lang} dir={ur ? "rtl" : "ltr"} style={{ fontFamily: ur ? "var(--font-urdu), serif" : undefined, lineHeight: ur ? 2 : 1.35 }}>
        <div role="group" aria-label="Language" className="seg">
          <button type="button" aria-pressed={!ur} onClick={() => setLang("en")} style={{ fontFamily: "var(--font-inter)" }}>English</button>
          <button type="button" aria-pressed={ur} lang="ur" onClick={() => setLang("ur")} style={{ fontFamily: "var(--font-urdu), serif" }}>اردو</button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{t.hello}, {me.name}</h1>
          <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 20, fontWeight: 600, color: "#3e4a42" }}>
            <Icon name="pin" size={26} stroke={2} color="#1d6b44" />{me.village}{land.length >= 3 ? ` · ${acres.toFixed(1)} ${ur ? "ایکڑ" : "acres"}` : ""}
          </p>
        </div>

        <section aria-label={t.mark} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{t.mark}</h2>
          <p className="muted" style={{ fontSize: 15 }}>{t.markHelp}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", direction: "ltr" }}>
            {drawing ? (<>
              <button type="button" className="btn" style={{ minHeight: 44 }} disabled={land.length < 3} onClick={() => setDrawing(false)}>{t.done}</button>
              <button type="button" className="btn ghost" style={{ minHeight: 44 }} disabled={!land.length} onClick={() => setLand(land.slice(0, -1))}>{t.undo}</button>
            </>) : <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => { setLand([]); setDrawing(true); }}>{land.length ? t.redo : t.markBtn}</button>}
            {land.length >= 3 && <span style={{ fontWeight: 600 }}>{t.area}: {acres.toFixed(1)} {ur ? "ایکڑ" : "acres"}</span>}
          </div>
          <div style={{ borderRadius: 12, overflow: "hidden", direction: "ltr" }}>
            <PlotMap drawing={drawing} points={land} height={300} start={[25.37, 68.31]} zoom={13} fill="#1d6b44" fillOpacity={0.35}
              onAdd={(p) => setLand([...land, p])} label="Map to mark your land" />
          </div>
        </section>

        <section aria-label={t.wanted} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{t.wanted}</h2>
          {reqs.length === 0 && <p className="muted">{t.none}</p>}
          {reqs.map((r) => {
            const mine = offers.find((o) => o.factoryId === r.factoryId && o.status !== "declined");
            const f = form[r.factoryId] ?? { trees: String(Math.round(acres * TREES_PER_ACRE)), ask: "250" };
            return (
              <form key={r.factoryId} onSubmit={(e) => send(e, r.factoryId)} noValidate className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 18 }}>
                <div><strong>{r.factory}</strong> {t.needs} <strong className="num">{n(r.trees)}</strong> {t.trees}</div>
                {mine ? <span className={"pill " + (mine.status === "accepted" ? "ok" : "warn")} style={{ alignSelf: "flex-start", fontSize: 16 }}>{status(mine.status)}</span> : (
                  <>
                    <label className="field">{t.treesYou}<input inputMode="numeric" value={f.trees} onChange={(e) => setForm({ ...form, [r.factoryId]: { ...f, trees: e.target.value } })} /></label>
                    <label className="field">{t.ask}<input inputMode="decimal" value={f.ask} onChange={(e) => setForm({ ...form, [r.factoryId]: { ...f, ask: e.target.value } })} /></label>
                    <span className="muted" style={{ fontSize: 14 }}>{land.length >= 3 ? `${t.area}: ${acres.toFixed(1)} ${ur ? "ایکڑ" : "acres"}` : t.landFirst}</span>
                    {err[r.factoryId] && <span className="err" role="alert">{err[r.factoryId]}</span>}
                    <button type="submit" className="btn" disabled={land.length < 3} style={{ minHeight: 52, justifyContent: "center", fontSize: 18 }}>{t.send}</button>
                  </>
                )}
              </form>
            );
          })}
        </section>

        <section aria-label={t.mine} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{t.mine}</h2>
          {offers.length === 0 && <p className="muted">{t.noOffers}</p>}
          {offers.map((o) => (
            <div key={o.id} className="card" style={{ padding: 14, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 17 }}>
              <span><strong>{factoryName(o.factoryId)}</strong><br /><span className="muted">{o.acres} {ur ? "ایکڑ" : "acres"} · {n(o.trees)} {t.trees}</span></span>
              <span className={"pill " + (o.status === "accepted" ? "ok" : "warn")} style={{ alignSelf: "center" }}>{status(o.status)}</span>
            </div>
          ))}
        </section>

        {funded.map((o) => {
          const rs = o.readings?.items;
          if (!rs) return <section key={o.id} aria-label={t.land}><p className="hero ok" style={{ fontSize: 18 }}>{t.waiting}</p></section>;
          const done = rs.filter((r) => r.final && r.ndvi !== null);
          const healthy = done.length > 0 && isAlive(done[done.length - 1].ndvi as number);
          const earned = done.reduce((sum, r) => sum + payout(o.trees, r.ndvi as number), 0);
          return (
            <section key={o.id} aria-label={t.land} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800 }}>{factoryName(o.factoryId)}</h2>
              <div className={"hero " + (healthy ? "ok" : "care")}>
                <span className="circle" style={{ width: 72, height: 72, background: healthy ? "#1d6b44" : "#d97706" }}><Icon name={healthy ? "check" : "warn"} size={40} stroke={2.6} color="#fff" /></span>
                <h2>{healthy ? t.heroOk : t.heroCare}</h2><p>{healthy ? t.heroOkSub : t.heroCareSub}</p>
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800 }}>{t.year}</h2>
              {rs.map((r, i) => {
                const v = r.ndvi;
                if (v === null) return null;
                if (!r.final) return (
                  <div key={i} className="qcard held" style={{ background: "#fff", borderColor: "#cfd8d2" }}>
                    <span className="circle" style={{ width: 56, height: 56, background: "#5b675f" }}><Icon name="info" size={30} stroke={3} color="#fff" /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <strong style={{ fontSize: 22, fontWeight: 800 }}>{t.months[i]}</strong>
                      <span style={{ fontSize: 19, fontWeight: 600 }}>{t.running}</span>
                      <span style={{ fontSize: 17, color: "#5b675f" }}>{t.soFar}: {v.toFixed(2)}</span>
                    </div>
                  </div>
                );
                const paid = isAlive(v);
                return (
                  <div key={i} className={"qcard " + (paid ? "paid" : "held")}>
                    <span className="circle" style={{ width: 56, height: 56, background: paid ? "#1d6b44" : "#d97706" }}><Icon name={paid ? "check" : "info"} size={30} stroke={3} color="#fff" /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <strong style={{ fontSize: 22, fontWeight: 800 }}>{t.months[i]}</strong>
                      {paid ? <span style={{ fontSize: 19, fontWeight: 600, color: "#165a38" }}>{t.paid(payout(o.trees, v))}</span>
                        : <><span style={{ fontSize: 19, fontWeight: 700, color: "#7a3b03" }}>{t.notPaid}</span><span style={{ fontSize: 18, color: "#5a3a16" }}>{t.dry}</span></>}
                    </div>
                  </div>
                );
              })}
              <div className="earned">
                <span className="circle" style={{ width: 52, height: 52, background: "#2b3a31" }}><Icon name="cash" size={28} stroke={2} color="#9ce0b4" /></span>
                <div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 18, color: "#c9d6cd" }}>{t.earned}</span><strong style={{ fontSize: 26, fontWeight: 800 }}>{t.money(earned)}</strong></div>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
