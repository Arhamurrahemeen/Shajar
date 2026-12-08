import { FACTORIES } from "./factories";

// Yearly CO2e (tonnes) of a facility from Climate TRACE, falling back to the saved 2024 snapshot.
export async function emissionsFor(id: number) {
  const snap = FACTORIES.find((f) => f.id === id)?.co2e ?? 0;
  try {
    const r = await fetch(`https://api.climatetrace.org/v6/assets/${id}`, { next: { revalidate: 86400 } });
    if (!r.ok) return { co2e: snap, live: false, year: 2024 as number | null, owner: null as string | null };
    const a = await r.json();
    const v = a.EmissionsSummary?.find((e: { Gas: string }) => e.Gas === "co2e_100yr")?.EmissionsQuantity;
    return { co2e: typeof v === "number" ? v : snap, live: typeof v === "number", year: (a.EmissionsDetails?.[0]?.Year ?? null) as number | null, owner: (a.Owners?.[0]?.CompanyName ?? null) as string | null };
  } catch {
    return { co2e: snap, live: false, year: 2024 as number | null, owner: null };
  }
}
