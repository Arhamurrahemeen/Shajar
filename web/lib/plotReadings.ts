import { fetchReadings } from "./ndvi.mjs";
import { Offer, PlotReading, read, write } from "./store";

const DAY = 86_400_000;

// Real Sentinel-2 readings for the farmer's own boundary, fetched once and cached on the offer for a day.
export async function readingsFor(offerId: string): Promise<PlotReading[] | null> {
  const o = read().offers.find((x) => x.id === offerId);
  if (!o?.boundary || o.boundary.length < 3) return null;
  if (o.readings && Date.now() - Date.parse(o.readings.fetchedAt) < DAY) return o.readings.items;
  const ring = o.boundary.map(([la, lo]) => [lo, la]);
  const plot = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...ring, ring[0]]] } };
  try {
    const items: PlotReading[] = (await fetchReadings(plot, { maxScenes: 12 })).map((r: PlotReading) => ({ quarter: r.quarter, range: r.range, final: r.final, ndvi: r.ndvi }));
    const d = read();
    const mine = d.offers.find((x: Offer) => x.id === offerId);
    if (mine) { mine.readings = { fetchedAt: new Date().toISOString(), items }; write(d); }
    return items;
  } catch {
    return o.readings?.items ?? null; // service down: fall back to the last saved reading rather than fail the report
  }
}
