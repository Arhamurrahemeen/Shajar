"use client";
import { useEffect, useState } from "react";
import type { LatLng } from "@/components/PlotMap";

export type Quarter = [string, number | null, boolean?]; // null = no clear image that quarter; final=false = quarter still running
export type Scene = { date: string; id: string; ndvi: number; pixels: number };
export type Status = "idle" | "loading" | "error";

// Greenness per quarter for a boundary: `known` readings are used as-is, anything else is fetched from /api/ndvi.
export function useReadings(points: LatLng[], drawing: boolean, known?: { key: string; q: Quarter[]; scenes?: Scene[][] } | null) {
  const key = JSON.stringify(points);
  const [got, setGot] = useState<{ key: string; q: Quarter[]; scenes: Scene[][] } | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const isKnown = known?.key === key;

  useEffect(() => {
    if (drawing || points.length < 3 || isKnown || got?.key === key) { setStatus("idle"); return; }
    let dead = false;
    setStatus("loading");
    fetch("/api/ndvi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ points }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!dead) { setGot({ key, q: d.readings.map((r: { quarter: string; ndvi: number | null; final: boolean }) => [r.quarter, r.ndvi, r.final]), scenes: d.readings.map((r: { scenes: Scene[] }) => r.scenes) }); setStatus("idle"); } })
      .catch(() => { if (!dead) setStatus("error"); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, drawing]);

  const q = points.length < 3 ? null : isKnown ? known!.q : got?.key === key ? got.q : null;
  const scenes = points.length < 3 ? null : isKnown ? known!.scenes ?? null : got?.key === key ? got.scenes : null;
  return { q, scenes, status, key };
}
