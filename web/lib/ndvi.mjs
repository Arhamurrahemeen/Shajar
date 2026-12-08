// Real Sentinel-2 L2A greenness (NDVI) for a GeoJSON Feature polygon.
// Source: Microsoft Planetary Computer (public, no key). Shared by the fetch script and /api/ndvi.
const STAC = "https://planetarycomputer.microsoft.com/api/stac/v1/search";
const STAT = "https://planetarycomputer.microsoft.com/api/data/v1/item/statistics?collection=sentinel-2-l2a";
const CLOUDY = new Set([8, 9, 10]); // SCL: cloud medium/high, thin cirrus. Class 3 (shadow) is NOT dropped: SCL mislabels dark irrigated crops as shadow.
// One reading per calendar quarter: the median of every clear Sentinel-2 image in it. [label, range, start, end]
export const QUARTERS = [["Q1", "Jan–Mar", "01-01", "03-31"], ["Q2", "Apr–Jun", "04-01", "06-30"], ["Q3", "Jul–Sep", "07-01", "09-30"], ["Q4", "Oct–Dec", "10-01", "12-31"]];

async function post(url, body, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); if (r.ok) return r.json(); } catch {}
  }
  throw new Error("Planetary Computer request failed");
}
const median = (v) => { const s = [...v].sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

export async function fetchReadings(plot, { year = 2026, maxScenes = 20 } = {}) {
  const ring = plot.geometry.coordinates[0];
  const bbox = [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))];
  const stat = async (id, q) => Object.values((await post(`${STAT}&item=${id}&${q}`, plot)).properties.statistics)[0];

  return Promise.all(QUARTERS.map(async ([quarter, range, start, end]) => {
    const { features } = await post(STAC, { collections: ["sentinel-2-l2a"], bbox, limit: maxScenes, query: { "eo:cloud_cover": { lt: 20 } },
      sortby: [{ field: "properties.eo:cloud_cover", direction: "asc" }],
      datetime: `${year}-${start}T00:00:00Z/${year}-${end}T23:59:59Z` });
    const scenes = (await Promise.all(features.map(async (f) => {
      const scl = await stat(f.id, "assets=SCL&categorical=true");
      const [counts, classes] = scl.histogram;
      const cloudFrac = counts.reduce((a, c, i) => a + (CLOUDY.has(classes[i]) ? c : 0), 0) / counts.reduce((a, c) => a + c, 0);
      if (cloudFrac > 0.3 || scl.valid_percent < 50) return null; // the plot itself is cloudy: skip this scene
      // L2A bands carry a +1000 DN offset (processing baseline 04.00+). Remove it from both bands or NDVI reads far too low.
      const r = await post(`${STAT}&item=${f.id}&assets=B04&assets=B08`, plot).then((j) => j.properties.statistics);
      const red = r.B04_b1.mean, nir = r.B08_b1.mean;
      const ndvi = (nir - red) / (nir + red - 2000); // ratio of plot means: stable for small polygons, no divide-by-near-zero pixels
      return { date: f.properties.datetime.slice(0, 10), id: f.id, ndvi: +ndvi.toFixed(3), pixels: r.B04_b1.count };
    }))).filter(Boolean);
    // final = the quarter has ended; a running quarter is shown but pays out only once it closes
    return { quarter, range, final: new Date(`${year}-${end}T23:59:59Z`) < new Date(), ndvi: scenes.length ? +median(scenes.map((s) => s.ndvi)).toFixed(2) : null, scenes };
  }));
}
