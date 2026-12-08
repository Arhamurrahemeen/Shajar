"use client";
import { useEffect, useState } from "react";
import type { Quarter } from "@/components/PlotMap";

const cache = new Map<string, { tiles: string; ndvi: string }>();

// Sentinel-2 map tiles for the selected quarter ("Q2" -> mosaic of Apr to Jun). Registration is cached on the server.
export function useQuarterTiles(label: string | undefined): Quarter | null {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!label || cache.has(label)) return;
    let dead = false;
    fetch(`/api/mosaic?q=${label.slice(1)}`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { cache.set(label, d); if (!dead) bump((n) => n + 1); }).catch(() => {});
    return () => { dead = true; };
  }, [label]);
  const t = label ? cache.get(label) : undefined;
  return label && t ? { label, ...t } : null;
}
