import { FACTORIES } from "@/lib/factories";

// Live lookup of one Korangi facility in Climate TRACE (satellite + AI emissions estimates). Allow-listed ids only.
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!FACTORIES.some((f) => f.id === id)) return Response.json({ error: "unknown facility" }, { status: 400 });
  const r = await fetch(`https://api.climatetrace.org/v6/assets/${id}`, { next: { revalidate: 86400 } }).catch(() => null);
  if (!r?.ok) return Response.json({ error: "Climate TRACE unavailable" }, { status: 502 });
  const a = await r.json();
  const co2e = a.EmissionsSummary?.find((e: { Gas: string }) => e.Gas === "co2e_100yr")?.EmissionsQuantity;
  if (typeof co2e !== "number") return Response.json({ error: "no emissions figure" }, { status: 502 });
  return Response.json({
    name: a.Name, sector: a.Sector, co2e, year: a.EmissionsDetails?.[0]?.Year ?? null,
    owner: a.Owners?.[0]?.CompanyName ?? null, lat: a.Centroid?.Geometry?.[1], lng: a.Centroid?.Geometry?.[0],
  });
}
