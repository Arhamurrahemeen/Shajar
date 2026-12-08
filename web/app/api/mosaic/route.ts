// Registers a Planetary Computer mosaic of clear Sentinel-2 images for one 2026 quarter and returns Leaflet tile URLs.
const cache = new Map<string, string>();
const RANGE: Record<string, [string, string]> = { "1": ["01-01", "03-31"], "2": ["04-01", "06-30"], "3": ["07-01", "09-30"], "4": ["10-01", "12-31"] };

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (!(q in RANGE)) return Response.json({ error: "q must be 1 to 4" }, { status: 400 });
  let id = cache.get(q);
  if (!id) {
    const r = await fetch("https://planetarycomputer.microsoft.com/api/data/v1/mosaic/register", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ collections: ["sentinel-2-l2a"], "filter-lang": "cql2-json",
        datetime: `2026-${RANGE[q][0]}T00:00:00Z/2026-${RANGE[q][1]}T23:59:59Z`, query: { "eo:cloud_cover": { lt: 20 } } }),
    }).catch(() => null);
    if (!r?.ok) return Response.json({ error: "Sentinel-2 service unavailable" }, { status: 502 });
    id = (await r.json()).id as string;
    cache.set(q, id);
  }
  const base = `https://planetarycomputer.microsoft.com/api/data/v1/mosaic/${id}/tiles/WebMercatorQuad/{z}/{x}/{y}@1x.png?collection=sentinel-2-l2a&pixel_selection=median`;
  return Response.json({
    tiles: `${base}&assets=visual&asset_bidx=visual%7C1,2,3`, // true colour
    // NDVI heat map; same +1000 offset correction and ratio as lib/ndvi.mjs. red = bare, green = dense
    ndvi: `${base}&assets=B04&assets=B08&expression=${encodeURIComponent("(B08-B04)/(B08+B04-2000)")}&asset_as_band=true&rescale=0,0.9&colormap_name=rdylgn`,
  });
}
