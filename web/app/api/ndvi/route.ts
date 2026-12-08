import { areaAcres } from "@/lib/ledger";
import { fetchReadings } from "@/lib/ndvi.mjs";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const pts = body?.points;
  const ok = Array.isArray(pts) && pts.length >= 3 && pts.length <= 200 &&
    pts.every((p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n)));
  if (!ok) return Response.json({ error: "points must be 3 to 200 [lat, lng] pairs" }, { status: 400 });
  if (pts.some(([la, lo]: number[]) => Math.abs(la) > 85 || Math.abs(lo) > 180))
    return Response.json({ error: "invalid coordinates" }, { status: 400 });
  // shortcut: the 500-acre cap keeps public API calls light; raise it with a queue/cache
  const acres = areaAcres(pts);
  if (acres < 0.05 || acres > 500) return Response.json({ error: "area must be between 0.05 and 500 acres" }, { status: 400 });

  const ring = pts.map(([la, lo]: number[]) => [lo, la]);
  const plot = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...ring, ring[0]]] } };
  try {
    return Response.json({ acres, readings: await fetchReadings(plot, { maxScenes: 6 }) });
  } catch {
    return Response.json({ error: "Sentinel-2 service unavailable" }, { status: 502 });
  }
}
