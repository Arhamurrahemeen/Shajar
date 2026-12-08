import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import kotri from "./kotri-ndvi.json";

// shortcut: one JSON file shared by the whole server. Fine for a demo on one machine; use a database to scale.
export type Request = { factoryId: string; pct: number; trees: number; tonnes: number; publishedAt: string };
// Satellite reading of one quarter for one plot. ndvi null = no clear image; final false = quarter still running.
export type PlotReading = { quarter: string; range: string; final: boolean; ndvi: number | null };
export type Offer = {
  id: string; factoryId: string; farmerId: string; village: string; acres: number; trees: number; ask: number;
  status: "pending" | "accepted" | "declined"; createdAt: string;
  boundary?: [number, number][]; // [lat, lng] corners drawn by the farmer; acres are computed from it
  readings?: { fetchedAt: string; items: PlotReading[] }; // cached satellite readings for this boundary
};
type Data = { requests: Request[]; offers: Offer[] };

const FILE = join(process.cwd(), "data", "store.json");
// Demo seed, used until the first change is saved: Gul Ahmed asked for 1% and has already funded the Kotri plot;
// Demo Farmer B's offer is waiting so the accept step can be shown. Delete data/store.json to reset to this.
const SEED: Data = {
  requests: [{ factoryId: "gulahmed", pct: 1, tonnes: 295150, trees: 134160, publishedAt: "2026-01-05T09:00:00.000Z" }],
  offers: [
    { id: "seed-kotri", factoryId: "gulahmed", farmerId: "kotri", village: "Kotri", acres: 22, trees: 8000, ask: 250, status: "accepted", createdAt: "2026-01-08T09:00:00.000Z",
      // stand-in boundary (public/kotri-plot.geojson), not a surveyed farm; the Kotri farmer can redraw the real one
      boundary: [[25.395, 68.297], [25.395, 68.3], [25.3923, 68.3], [25.3923, 68.297]],
      readings: { fetchedAt: kotri.fetchedAt, items: kotri.readings.map((r) => ({ quarter: r.quarter, range: r.range, final: r.final, ndvi: r.ndvi })) } },
    { id: "seed-b", factoryId: "gulahmed", farmerId: "farmerb", village: "Jamshoro", acres: 15, trees: 5455, ask: 250, status: "pending", createdAt: "2026-12-01T09:00:00.000Z" },
  ],
};
export function read(): Data {
  try { return JSON.parse(readFileSync(FILE, "utf8")); } catch { return structuredClone(SEED); }
}
export function write(d: Data) {
  if (!existsSync(join(process.cwd(), "data"))) mkdirSync(join(process.cwd(), "data"));
  writeFileSync(FILE, JSON.stringify(d, null, 2));
}
