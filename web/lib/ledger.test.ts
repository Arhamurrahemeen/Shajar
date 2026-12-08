import { describe, expect, it } from "vitest";
import { QUARTERS, isAlive, payout, totals, validatePlot } from "./ledger";

describe("ledger", () => {
  it("pays only at or above 0.35", () => {
    expect(isAlive(0.35)).toBe(true);
    expect(payout(8000, 0.59)).toBe(800000);
    expect(payout(8000, 0.2)).toBe(0);
  });
  it("splits closed quarters into paid and held, fee is 10% of paid", () => {
    const t = totals();
    expect(t.paid + t.held).toBe(QUARTERS.filter(([, , f]) => f).length * 800000);
    expect(t.fee).toBe(t.paid * 0.1);
  });
  it("rejects impossible plots", () => {
    expect(validatePlot({ name: "A", acres: 22, trees: 0 }, []).trees).toBeDefined();
    expect(validatePlot({ name: "A", acres: 0, trees: 10 }, []).acres).toBeDefined();
    expect(validatePlot({ name: "A", acres: 1, trees: 9999 }, []).trees).toBeDefined();
    expect(validatePlot({ name: "kotri", acres: 22, trees: 8000 }, ["Kotri"]).name).toBeDefined();
    expect(validatePlot({ name: "New", acres: 22, trees: 8000 }, ["Kotri"])).toEqual({});
  });
});
