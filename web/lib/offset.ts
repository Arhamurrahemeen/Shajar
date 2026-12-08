import { ACRES, FEE, PLANT, RATE, TREES } from "./ledger";

// shortcut: one flat figure. ~22 kg CO2 per tree per year is the commonly quoted rate for a mature tree;
// young trees in dry Sindh absorb less, so real needs are higher. Replace with species/age tables from the pilot.
export const KG_PER_TREE_YEAR = 22;
export const TREES_PER_ACRE = TREES / ACRES; // density of the deck's Kotri plot

export const treesFor = (tonnes: number, pct: number) => Math.ceil((tonnes * 1000 * (pct / 100)) / KG_PER_TREE_YEAR);
export const acresFor = (trees: number) => trees / TREES_PER_ACRE;

export function costFor(trees: number) {
  const planting = trees * PLANT;
  const yearlyPayout = trees * RATE * 4; // max farmer income if every quarter is healthy
  return { planting, yearlyPayout, yearlyFee: yearlyPayout * FEE };
}
