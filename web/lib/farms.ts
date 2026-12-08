import type { LatLng } from "@/components/PlotMap";
import { NDVI_SOURCE, QUARTERS, type Reading } from "./ledger";
import type { Scene } from "./useReadings";

// Registered farmer lands. A factory picks one and its boundary is selected automatically.
// shortcut: hardcoded; move to a database when farmers can register.
export type Farm = { id: string; name: string; farmer: string; ring: LatLng[]; readings: Reading[] | null; scenes?: Scene[][]; ledger?: string };
export const FARMS: Farm[] = [
  {
    id: "kotri", name: "Kotri plot", farmer: "Demo Farmer", ledger: "/plots/kotri", readings: QUARTERS, scenes: NDVI_SOURCE.readings.map((r) => r.scenes as Scene[]),
    ring: [[25.359, 68.315], [25.359, 68.318], [25.3563, 68.318], [25.3563, 68.315]], // same square as public/kotri-plot.geojson
  },
];
