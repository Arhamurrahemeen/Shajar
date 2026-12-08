// Korangi (Karachi) facilities from Climate TRACE, used as the factory demo. `co2e` is the 2024 snapshot taken
// 2026-12-08, shown if the live lookup in /api/emissions fails. shortcut: five hand-picked rows, not a full registry.
export type Factory = { id: number; name: string; kind: string; co2e: number };
export const FACTORIES: Factory[] = [
  { id: 25450993, name: "Gul Ahmed Power Project", kind: "Power for a textile exporter", co2e: 295150 },
  { id: 1753720, name: "National Refinery Limited", kind: "Oil refinery", co2e: 226268 },
  { id: 1753950, name: "Pakistan Refinery Limited", kind: "Oil refinery", co2e: 176772 },
  { id: 448386, name: "Korangi Town power station", kind: "Power station (K-Electric)", co2e: 499590 },
  { id: 38469484, name: "Artistic Denim Mills Ltd", kind: "Textile mill", co2e: 586 },
];
