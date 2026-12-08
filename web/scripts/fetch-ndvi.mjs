// Run: npm run fetch-ndvi  (re-reads public/kotri-plot.geojson, writes lib/kotri-ndvi.json)
import { readFileSync, writeFileSync } from "node:fs";
import { fetchReadings } from "../lib/ndvi.mjs";

const plot = JSON.parse(readFileSync("public/kotri-plot.geojson", "utf8"));
const readings = await fetchReadings(plot, { maxScenes: 30 });
readings.forEach((r) => console.log(r.quarter, r.ndvi, `from ${r.scenes.length} clear scenes`));
writeFileSync("lib/kotri-ndvi.json", JSON.stringify({ source: "Sentinel-2 L2A via Microsoft Planetary Computer", fetchedAt: new Date().toISOString(), plot: plot.properties.name, readings }, null, 2));
