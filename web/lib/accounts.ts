// shortcut: hardcoded DEMO accounts with a shared demo password. Replace with real sign-up, hashed passwords and a database
// before any real farmer or factory uses this.
export type Role = "factory" | "farmer";
export type Account = { id: string; role: Role; name: string; detail: string; facilityId?: number; village?: string; acres?: number };
export const DEMO_PASSWORD = "demo123";

export const ACCOUNTS: Account[] = [
  { id: "gulahmed", role: "factory", name: "Gul Ahmed Power Project", detail: "Korangi, textile exporter's power plant", facilityId: 25450993 },
  { id: "nrl", role: "factory", name: "National Refinery Limited", detail: "Korangi, oil refinery", facilityId: 1753720 },
  { id: "prl", role: "factory", name: "Pakistan Refinery Limited", detail: "Korangi, oil refinery", facilityId: 1753950 },
  { id: "korangitown", role: "factory", name: "Korangi Town power station", detail: "Korangi, K-Electric", facilityId: 448386 },
  { id: "denim", role: "factory", name: "Artistic Denim Mills Ltd", detail: "Korangi, textile mill", facilityId: 38469484 },
  { id: "kotri", role: "farmer", name: "Demo Farmer", detail: "Kotri, 22 acres (real satellite plot)", village: "Kotri", acres: 22 },
  { id: "farmerb", role: "farmer", name: "Demo Farmer B", detail: "Jamshoro, 15 acres", village: "Jamshoro", acres: 15 },
  { id: "farmerc", role: "farmer", name: "Demo Farmer C", detail: "Thatta, 40 acres", village: "Thatta", acres: 40 },
];
export const findAccount = (id: string) => ACCOUNTS.find((a) => a.id === id);
export const KOTRI_FARMER = "kotri"; // the only farmer with a real satellite plot
