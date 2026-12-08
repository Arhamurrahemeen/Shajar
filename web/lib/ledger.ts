// Business rules from the deck. Readings are real Sentinel-2 values for the Kotri demo plot.
export const THRESHOLD = 0.35; // greenness (NDVI) at or above this = trees alive
export const RATE = 100; // PKR per tree per quarter while alive (deck). Health is checked once per quarter.
export const FEE = 0.1; // Shajar fee on each released payout
export const MAX_TREES_PER_ACRE = 450; // shortcut: placeholder cap, tune with field data

export const TREES = 8000;
export const ACRES = 22;
import kotri from "./kotri-ndvi.json"; // real Sentinel-2 run: `npm run fetch-ndvi`
export const NDVI_SOURCE = kotri;
// [quarter, greenness, final]. final = false: the quarter is still running, so it is shown but not paid or held yet.
export type Reading = [string, number | null, boolean?];
export const RANGES: Record<string, string> = { Q1: "Jan–Mar", Q2: "Apr–Jun", Q3: "Jul–Sep", Q4: "Oct–Dec" };
export const QUARTERS: [string, number, boolean][] = kotri.readings.map((r) => [r.quarter, r.ndvi ?? 0, r.final]); // shortcut: demo plot always has a clear scene; custom boundaries keep null

export const isAlive = (ndvi: number) => ndvi >= THRESHOLD;
export const payout = (trees: number, ndvi: number) => (isAlive(ndvi) ? trees * RATE : 0);
export const pkr = (n: number) => "PKR " + n.toLocaleString("en-US");

// A null reading (no clear satellite image) is neither paid nor held: the decision waits for the next check.
export function totals(trees = TREES, quarters: Reading[] = QUARTERS) {
  const read = quarters.filter((q): q is [string, number, boolean?] => q[1] !== null && q[2] !== false); // only closed quarters with a clear reading
  const paid = read.reduce((s, [, v]) => s + payout(trees, v), 0);
  const held = read.length * trees * RATE - paid;
  return { paid, held, fee: paid * FEE };
}

export type PlotInput = { name: string; acres: number; trees: number };

export function validatePlot(p: PlotInput, existingNames: string[]) {
  const e: Partial<Record<keyof PlotInput, string>> = {};
  if (!p.name.trim()) e.name = "Give the plot a name";
  else if (existingNames.some((n) => n.toLowerCase() === p.name.trim().toLowerCase()))
    e.name = "A plot with this name already exists";
  if (!(p.acres > 0)) e.acres = "Acres must be greater than 0";
  if (!(p.trees > 0)) e.trees = "Tree count must be greater than 0";
  else if (p.acres > 0 && p.trees / p.acres > MAX_TREES_PER_ACRE)
    e.trees = `Too many trees for ${p.acres} acres (max ${MAX_TREES_PER_ACRE} per acre)`;
  return e;
}


// Area of a small lat/lng polygon in acres (local flat-earth approximation, fine at plot scale).
export function areaAcres(pts: [number, number][]) {
  if (pts.length < 3) return 0;
  const lat0 = pts[0][0] * (Math.PI / 180);
  const xy = pts.map(([la, lo]) => [lo * 111320 * Math.cos(lat0), la * 110540]);
  const m2 = Math.abs(xy.reduce((s, [x, y], i) => { const [x2, y2] = xy[(i + 1) % xy.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
  return m2 / 4046.856;
}

// Plain-language plant health from greenness (NDVI). Bands are rules of thumb, not calibrated per crop.
export function health(v: number): { label: string; tone: "ok" | "warn" } {
  if (v >= 0.5) return { label: "Healthy, dense green", tone: "ok" };
  if (v >= THRESHOLD) return { label: "Green, moderate", tone: "ok" };
  if (v >= 0.2) return { label: "Sparse or stressed", tone: "warn" };
  return { label: "Dry or bare ground", tone: "warn" };
}

export const PLANT = 250; // PKR per tree to plant (deck)
