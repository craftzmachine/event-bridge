import { describe, expect, it } from "vitest";
import { PLAN_FEATURES, PLANS } from "./plans";

describe("plans", () => {
  it("gives every compare row a value for each plan, and never takes a feature away in a bigger plan", () => {
    for (const g of PLAN_FEATURES) {
      for (const r of g.rows) {
        const vals = PLANS.map((p) => r.values[p.id]);
        expect(vals.every((v) => v !== undefined && v !== ""), r.label).toBe(true);
        const firstIn = vals.findIndex((v) => v !== false);
        if (firstIn >= 0) expect(vals.slice(firstIn).includes(false), r.label).toBe(false);
      }
    }
  });

  it("lists only what's built", () => {
    const text = [...PLANS.flatMap((p) => p.features), ...PLAN_FEATURES.flatMap((g) => g.rows.map((r) => r.label))].join(" ");
    expect(text).not.toMatch(/roadmap|coming soon/i);
  });
});
