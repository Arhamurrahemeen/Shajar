import PDFDocument from "pdfkit";
import { findAccount } from "@/lib/accounts";
import { emissionsFor } from "@/lib/emissions";
import { FACTORIES } from "@/lib/factories";
import { RANGES, THRESHOLD, isAlive, payout, pkr, totals, type Reading } from "@/lib/ledger";
import { readingsFor } from "@/lib/plotReadings";
import { KG_PER_TREE_YEAR } from "@/lib/offset";
import { currentUser } from "@/lib/session";
import { read } from "@/lib/store";

export const runtime = "nodejs";

const G = "#1d6b44", GBG = "#e6f2ea", INK = "#15211b", MUTED = "#5b675f", LINE = "#e3e7e1", AMBER = "#8a4204", AMBERBG = "#fdf1e2";
const TREE_PATH = "M12 22V12M12 12c0-4 3-7 7-8 0 4-3 7-7 8zM12 15c0-3-2.5-5.5-6-6 0 3 2.5 5.5 6 6z"; // same leaf as the app logo
const n = (x: number) => Math.round(x).toLocaleString("en-US");
const t1 = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 1 });

// The report is built only from the signed-in factory's own offers, request and emissions.
export async function GET() {
  const u = await currentUser();
  if (!u || u.role !== "factory" || !u.facilityId) return Response.json({ error: "factories only" }, { status: 403 });

  const d = read();
  const request = d.requests.find((r) => r.factoryId === u.id) ?? null;
  const offers = d.offers.filter((o) => o.factoryId === u.id);
  const funded = offers.filter((o) => o.status === "accepted");
  const em = await emissionsFor(u.facilityId);
  const factory = FACTORIES.find((f) => f.id === u.facilityId);

  // Real Sentinel-2 readings for each funded plot's own boundary (fetched once, cached on the offer for a day).
  const plots = await Promise.all(funded.map(async (o) => {
    const items = await readingsFor(o.id);
    const rs: Reading[] | null = items ? items.map((r) => [r.quarter, r.ndvi, r.final] as Reading) : null;
    const closed = (rs ?? []).filter(([, v, f]) => v !== null && f !== false) as [string, number, boolean?][];
    return { o, rs, latest: closed[closed.length - 1] as [string, number] | undefined };
  }));
  const fundedTrees = funded.reduce((s, o) => s + o.trees, 0);
  const fundedAcres = funded.reduce((s, o) => s + o.acres, 0);
  const verifiedTrees = plots.filter((p) => p.latest && isAlive(p.latest[1])).reduce((s, p) => s + p.o.trees, 0); // alive in the latest finished quarter
  const offsetNow = (verifiedTrees * KG_PER_TREE_YEAR) / 1000; // t CO2e per year
  const offsetPlanned = (fundedTrees * KG_PER_TREE_YEAR) / 1000;
  const money = plots.reduce((a, p) => { const x = totals(p.o.trees, p.rs ?? []); return { paid: a.paid + x.paid, held: a.held + x.held, fee: a.fee + x.fee }; }, { paid: 0, held: 0, fee: 0 });

  const doc = new PDFDocument({ size: "A4", margin: 48, bufferPages: true, info: { Title: `Tree offset report - ${u.name}`, Author: "Shajar Ledger" } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  const W = doc.page.width - 96, L = 48;

  const logo = (x: number, y: number, size: number) => {
    doc.save().roundedRect(x, y, size, size, size * 0.25).fill(G);
    doc.translate(x + size * 0.18, y + size * 0.18).scale((size * 0.64) / 24).lineWidth(2).lineCap("round").lineJoin("round").path(TREE_PATH).stroke("#ffffff");
    doc.restore();
  };
  const need = (h: number) => { if (doc.y + h > doc.page.height - 70) doc.addPage(); };
  const h2 = (text: string) => { need(60); doc.moveDown(0.5).fillColor(INK).font("Helvetica-Bold").fontSize(13).text(text, L, doc.y); doc.moveTo(L, doc.y + 3).lineTo(L + W, doc.y + 3).strokeColor(LINE).lineWidth(1).stroke(); doc.moveDown(0.6); };
  const para = (text: string, color = MUTED, size = 9.5) => { doc.fillColor(color).font("Helvetica").fontSize(size).text(text, L, doc.y, { width: W, lineGap: 2 }); };

  // header band
  doc.rect(0, 0, doc.page.width, 96).fill(G);
  logo(L, 26, 44);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(22).text("Shajar", L + 56, 28);
  doc.font("Helvetica").fontSize(10).fillColor("#cfe8d9").text("Satellite-verified tree payments", L + 56, 54);
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#ffffff").text("TREE OFFSET REPORT", L, 34, { width: W, align: "right" });
  doc.font("Helvetica").fontSize(9.5).fillColor("#cfe8d9").text(`Issued ${new Date().toISOString().slice(0, 10)} · Year 2026`, L, 52, { width: W, align: "right" });
  doc.y = 116;

  doc.fillColor(INK).font("Helvetica-Bold").fontSize(20).text(u.name, L, doc.y);
  doc.moveDown(0.2); para(`${findAccount(u.id)?.detail ?? "Korangi, Karachi"} · Climate TRACE facility ${u.facilityId}${em.owner ? ` · ${em.owner}` : ""}`);
  doc.moveDown(0.8);

  // headline cards
  const cards: [string, string, string][] = [
    ["Yearly emissions", `${n(em.co2e)} t`, `CO2e, ${em.year ?? "latest"} estimate${em.live ? "" : " (saved snapshot)"}`],
    ["Trees funded", n(fundedTrees), `${t1(fundedAcres)} acres, ${funded.length} plot${funded.length === 1 ? "" : "s"}`],
    ["Verified alive", n(verifiedTrees), "by satellite, latest finished quarter"],
    ["CO2 offset (verified)", `${t1(offsetNow)} t/yr`, `${em.co2e ? ((offsetNow / em.co2e) * 100).toFixed(2) : "0"}% of yearly emissions`],
  ];
  const cw = (W - 3 * 10) / 4, cy = doc.y;
  cards.forEach(([label, value, sub], i) => {
    const x = L + i * (cw + 10);
    doc.roundedRect(x, cy, cw, 74, 8).fillAndStroke(i === 3 ? GBG : "#ffffff", LINE);
    doc.fillColor(MUTED).font("Helvetica").fontSize(8.5).text(label, x + 10, cy + 10, { width: cw - 20 });
    doc.fillColor(i === 3 ? G : INK).font("Helvetica-Bold").fontSize(17).text(value, x + 10, cy + 25, { width: cw - 20 });
    doc.fillColor(MUTED).font("Helvetica").fontSize(7.5).text(sub, x + 10, cy + 53, { width: cw - 20 });
  });
  doc.y = cy + 84;

  h2("Offset target");
  if (request) {
    para(`Target: offset ${request.pct}% of yearly emissions with trees, which needs about ${n(request.trees)} trees. Funded so far: ${n(fundedTrees)} trees (${((fundedTrees / request.trees) * 100).toFixed(1)}% of the target). If every funded tree survives, the planned offset is ${t1(offsetPlanned)} t CO2e per year.`, INK, 10);
  } else {
    para("No tree request has been published yet.", INK, 10);
  }

  h2("Funded plots");
  if (funded.length === 0) para("No plots funded yet.");
  else {
    const cols = [L, L + 130, L + 215, L + 280, L + 360, L + 430], head = ["Farmer", "Village", "Acres", "Trees", "Status", "Greenness"];
    const hy = doc.y; doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8.5); head.forEach((h, i) => doc.text(h.toUpperCase(), cols[i], hy, { width: 90, lineBreak: false }));
    doc.y = hy + 16;
    plots.forEach(({ o, latest }) => {
      need(24);
      const y = doc.y;
      const row = [findAccount(o.farmerId)?.name ?? o.farmerId, o.village, t1(o.acres), n(o.trees), latest ? (isAlive(latest[1]) ? "Alive" : "Not verified") : o.boundary ? "Awaiting first check" : "No land marked", latest ? latest[1].toFixed(2) : "n/a"];
      doc.fillColor(INK).font("Helvetica").fontSize(9.5); row.forEach((c, i) => doc.text(c, cols[i], y, { width: i === 4 ? 90 : 84, lineBreak: false }));
      doc.y = y + 16; doc.moveTo(L, doc.y - 3).lineTo(L + W, doc.y - 3).strokeColor(LINE).lineWidth(0.5).stroke();
    });
  }

  h2("Quarterly verification and payments");
  para(`Health is checked from space every quarter. A quarter pays out only if greenness (NDVI) is ${THRESHOLD} or more; otherwise the payment is held back.`);
  doc.moveDown(0.5);
  const withData = plots.filter((p) => p.rs);
  if (withData.length) {
    const cols = [L, L + 95, L + 170, L + 260, L + 400], head = ["Quarter", "Greenness", "Verdict", "Payment", "Detail"];
    withData.forEach(({ o, rs }) => {
      need(120);
      doc.fillColor(INK).font("Helvetica-Bold").fontSize(10).text(`${findAccount(o.farmerId)?.name ?? o.farmerId} · ${o.village} · ${t1(o.acres)} acres · ${n(o.trees)} trees`, L, doc.y);
      doc.moveDown(0.4);
      const hy = doc.y; doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8.5); head.forEach((h, i) => doc.text(h.toUpperCase(), cols[i], hy, { lineBreak: false }));
      doc.y = hy + 16;
      (rs as Reading[]).forEach(([q, v, fin]) => {
        need(24);
        const y = doc.y;
        if (v === null) { doc.fillColor(INK).font("Helvetica-Bold").fontSize(9.5).text(`${q} ${RANGES[q]}`, cols[0], y, { lineBreak: false }); doc.fillColor(MUTED).font("Helvetica").text("No clear satellite image, decided at the next check", cols[1], y, { lineBreak: false }); doc.y = y + 17; return; }
        const closed = fin !== false, alive = isAlive(v), amt = payout(o.trees, v);
        if (closed && !alive) doc.rect(L - 4, y - 3, W + 8, 17).fill(AMBERBG);
        doc.fillColor(INK).font("Helvetica-Bold").fontSize(9.5).text(`${q} ${RANGES[q]}`, cols[0], y, { lineBreak: false });
        doc.font("Helvetica").text(v.toFixed(2), cols[1], y, { lineBreak: false });
        doc.fillColor(!closed ? MUTED : alive ? G : AMBER).font("Helvetica-Bold").text(!closed ? "In progress" : alive ? "Alive" : "Not alive", cols[2], y, { lineBreak: false });
        doc.fillColor(INK).font("Helvetica").text(!closed ? "Decided at quarter end" : `${pkr(amt)} ${alive ? "paid" : "held back"}`, cols[3], y, { lineBreak: false });
        doc.fillColor(MUTED).fontSize(8.5).text(!closed ? "Not yet paid or held" : alive ? "Released to the farmer" : `Below ${THRESHOLD}, not released`, cols[4], y, { lineBreak: false });
        doc.y = y + 17;
      });
      doc.moveDown(0.5);
    });
    para(`Closed quarters, all plots: ${pkr(money.paid)} paid to farmers, ${pkr(money.held)} held back, Shajar fee ${pkr(money.fee)} (10% of released payments).`, INK, 10);
  } else para("No funded plot has satellite readings yet. A plot is checked once its farmer has marked the land on the map and you have accepted the offer.");

  h2("Method and limits");
  [
    `Emissions: yearly CO2e estimate for the facility from Climate TRACE, which combines satellite observations and AI models. It is an estimate, not a metered or audited figure.`,
    `Tree health: Sentinel-2 satellite images (10 m pixels) from Copernicus, measured inside the boundary each farmer marked on the map (acres are computed from it). Greenness (NDVI) is the median of the clear images in each quarter, with the +1000 band offset removed. Greenness shows how green the land is. It cannot tell trees from crops or weeds, and field visits are used to confirm it.`,
    `Offset: ${KG_PER_TREE_YEAR} kg of CO2 per tree per year, a rough mature-tree average. Young trees in dry Sindh absorb less, so real offsets will be lower at first. Only trees verified alive in the latest finished quarter count towards the verified offset.`,
    `This report is a record of Shajar's own checks. It is not a certified carbon credit or a regulatory filing. Pakistan has no per-factory CO2 cap at present, so the offset target is chosen by the factory.`,
  ].forEach((t) => { need(40); para("• " + t, MUTED, 9); doc.moveDown(0.2); });

  // footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // otherwise text in the footer zone makes pdfkit add a blank page
    logo(L, doc.page.height - 40, 14);
    doc.fillColor(MUTED).font("Helvetica").fontSize(8).text(`Shajar Ledger · ${u.name} · Tree offset report 2026`, L + 22, doc.page.height - 36, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, L, doc.page.height - 36, { width: W, align: "right", lineBreak: false });
  }
  doc.end();

  const file = `shajar-tree-offset-report-${u.id}-2026.pdf`;
  return new Response(new Uint8Array(await done), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${file}"` } });
}
