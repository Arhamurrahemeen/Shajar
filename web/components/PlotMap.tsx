"use client";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LMap, TileLayer } from "leaflet";
import { useEffect, useRef, useState } from "react";

export type LatLng = [number, number];
export type Quarter = { label: string; tiles: string; ndvi: string }; // Sentinel-2 mosaic urls for the selected quarter
type BaseId = "vector" | "dark" | "light" | "esri" | "s2q";

// No API keys. shortcut: OSM and CARTO tiles are for light, non-commercial use; move to a paid tile plan before real traffic.
const BASES: Record<Exclude<BaseId, "s2q">, { name: string; url: string; native: number; attr: string; subs?: string }> = {
  vector: { name: "Vector map", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", native: 19, attr: "© OpenStreetMap contributors" },
  dark: { name: "Dark map", url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", native: 20, subs: "abcd", attr: "© OpenStreetMap contributors © CARTO" },
  light: { name: "Light gray map", url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", native: 20, subs: "abcd", attr: "© OpenStreetMap contributors © CARTO" },
  esri: { name: "Esri World Imagery", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", native: 19, attr: "Imagery © Esri, Maxar, Earthstar Geographics" },
};
const LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const START: LatLng = [25.365, 68.315]; // Kotri, Sindh: start view only, nothing is pre-selected

export function PlotMap({ drawing, points, fill, fillOpacity = 0.55, label, onAdd, quarter, defaultGreen = false, start = START, zoom = 16, height = 470 }: {
  drawing: boolean; points: LatLng[]; fill: string; fillOpacity?: number; label: string; onAdd: (p: LatLng) => void;
  quarter?: Quarter | null; defaultGreen?: boolean; start?: LatLng; zoom?: number; height?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const tile = useRef<TileLayer | null>(null);
  const labelsLayer = useRef<TileLayer | null>(null);
  const ov = useRef<TileLayer | null>(null);
  const shapes = useRef<LayerGroup | null>(null);
  const lib = useRef<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState<BaseId>("esri");
  const [labels, setLabels] = useState(false);
  const [green, setGreen] = useState(defaultGreen);
  const [open, setOpen] = useState(false);
  const live = useRef({ drawing, onAdd });
  live.current = { drawing, onAdd };
  const fitted = useRef<string | null>(null); // key of the boundary we last zoomed to
  const showGreen = green && !!quarter;
  const baseId: BaseId = base === "s2q" && !quarter ? "esri" : base;

  useEffect(() => {
    let dead = false;
    import("leaflet").then((L) => {
      if (dead || !el.current) return;
      lib.current = L;
      const m = L.map(el.current, { scrollWheelZoom: false, zoomControl: false }).setView(start, zoom);
      L.control.zoom({ position: "topright" }).addTo(m);
      map.current = m;
      shapes.current = L.layerGroup().addTo(m);
      m.on("click", (e) => { if (live.current.drawing) live.current.onAdd([e.latlng.lat, e.latlng.lng]); });
      setReady(true);
    });
    return () => { dead = true; map.current?.remove(); map.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // base layer
  useEffect(() => {
    const L = lib.current, m = map.current;
    if (!ready || !L || !m) return;
    tile.current?.remove();
    const b = baseId === "s2q" ? { url: quarter!.tiles, native: 15, attr: `Sentinel-2 L2A, ${quarter!.label} 2026 © Copernicus / Microsoft Planetary Computer`, subs: undefined } : BASES[baseId];
    tile.current = L.tileLayer(b.url, { maxNativeZoom: b.native, maxZoom: 19, attribution: b.attr, subdomains: b.subs ?? "abc" }).addTo(m);
    tile.current.bringToBack();
  }, [ready, baseId, quarter?.tiles]); // eslint-disable-line react-hooks/exhaustive-deps

  // place names on top of any base
  useEffect(() => {
    const L = lib.current, m = map.current;
    if (!ready || !L || !m) return;
    labelsLayer.current?.remove(); labelsLayer.current = null;
    if (labels) labelsLayer.current = L.tileLayer(LABELS, { maxNativeZoom: 17, maxZoom: 19, zIndex: 6, attribution: "Labels © Esri" }).addTo(m);
  }, [ready, labels]);

  // greenness heat map for the selected quarter, drawn over the base
  useEffect(() => {
    const L = lib.current, m = map.current;
    if (!ready || !L || !m) return;
    ov.current?.remove(); ov.current = null;
    if (showGreen) ov.current = L.tileLayer(quarter!.ndvi, { maxNativeZoom: 15, maxZoom: 19, opacity: 0.6, zIndex: 5 }).addTo(m);
  }, [ready, showGreen, quarter?.ndvi]); // eslint-disable-line react-hooks/exhaustive-deps

  // the farmer's boundary
  useEffect(() => {
    const L = lib.current, m = map.current, g = shapes.current;
    if (!ready || !L || !m || !g) return;
    g.clearLayers();
    const style = { color: "#fff", weight: 3 };
    const op = showGreen ? 0 : fillOpacity; // outline only while the heat map shows underneath
    if (points.length >= 3) L.polygon(points, { ...style, fillColor: fill, fillOpacity: op }).addTo(g);
    else if (points.length === 2) L.polyline(points, style).addTo(g);
    points.forEach((p) => L.circleMarker(p, { radius: 5, color: "#15211b", weight: 2, fillColor: "#fff", fillOpacity: 1 }).addTo(g));
    const k = JSON.stringify(points);
    if (points.length >= 3 && !drawing && fitted.current !== k) { m.fitBounds(L.latLngBounds(points), { padding: [60, 60] }); fitted.current = k; }
    if (points.length < 3) fitted.current = null;
  }, [ready, points, fill, fillOpacity, drawing, showGreen]);

  const radio = (id: BaseId, name: string, disabled = false) => (
    <label key={id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", opacity: disabled ? 0.45 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
      <input type="radio" name="basemap" checked={baseId === id} disabled={disabled} onChange={() => setBase(id)} />{name}
    </label>
  );

  return (
    <div style={{ position: "relative", height }}>
      <div ref={el} role="img" aria-label={label} style={{ height: "100%", background: "#6b7650", cursor: drawing ? "crosshair" : undefined }} />
      <div style={{ position: "absolute", left: 12, top: 12, zIndex: 1000 }}>
        <button type="button" aria-label="Map layers" aria-expanded={open} onClick={() => setOpen(!open)}
          style={{ width: 44, height: 44, borderRadius: 8, border: "1px solid #c9d2cb", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.25)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#c9d2cb" stroke="#7b8680" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 3 9 4.5-9 4.5-9-4.5z" /><path d="m3 12 9 4.5 9-4.5" fill="none" /><path d="m3 16.5 9 4.5 9-4.5" fill="none" />
          </svg>
        </button>
        {open && (
          <div role="group" aria-label="Layers" style={{ marginTop: 8, minWidth: 250, background: "#fff", borderRadius: 8, border: "1px solid #c9d2cb", boxShadow: "0 2px 8px rgba(0,0,0,0.25)", padding: "8px 14px", fontSize: 14 }}>
            {(Object.keys(BASES) as (keyof typeof BASES)[]).map((id) => radio(id, BASES[id].name))}
            {radio("s2q", quarter ? `Sentinel-2 · ${quarter.label}` : "Sentinel-2 (pick a quarter)", !quarter)}
            <hr style={{ border: 0, borderTop: "1px solid #e3e7e1", margin: "8px 0" }} />
            <label style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", opacity: quarter ? 1 : 0.45 }}>
              <input type="checkbox" checked={showGreen} disabled={!quarter} onChange={(e) => setGreen(e.target.checked)} />Greenness overlay{quarter ? ` (${quarter.label})` : ""}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0" }}>
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />Map labels
            </label>
          </div>
        )}
      </div>
      {showGreen && (
        <div style={{ position: "absolute", left: 12, bottom: 28, zIndex: 1000, width: 200, background: "rgba(255,255,255,0.94)", borderRadius: 10, padding: "8px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>Greenness (Sentinel-2)</span>
          <div style={{ height: 8, borderRadius: 4, background: "linear-gradient(90deg,#a50026,#f46d43,#fee08b,#a6d96a,#006837)" }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#4a564e" }}><span>bare</span><span>dense green</span></div>
        </div>
      )}
    </div>
  );
}
