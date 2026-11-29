import { describe, expect, it } from "vitest";
import { autoLayout } from "./autoLayout";
import { STARTERS, clashes, layoutCapacity, newItem, starterLayout } from "./layout";
import { checkPlan } from "./safety";
import type { VenueLayout } from "../types";

const room = (): VenueLayout => ({
  w: 30,
  h: 22,
  items: [{ ...newItem("stage", { x: 15, y: 2.5 }), id: "stage" }, { ...newItem("entrance", { x: 15, y: 21.75 }), id: "door" }, { ...newItem("buffet", { x: 4, y: 20.5 }), id: "buffet" }],
});
const tableWarnings = (l: VenueLayout) => checkPlan(l).filter((i) => i.level === "warn" && !i.id.startsWith("density"));

describe("smart auto-layout", () => {
  it("seats the guests at round tables with safe gaps, keeping the stage, buffet and entrance", () => {
    const r = autoLayout(room(), { style: "rounds", guests: 150 });
    expect(r.short).toBe(0);
    expect(r.seats).toBeGreaterThanOrEqual(150);
    expect(r.layout.items.filter((i) => ["stage", "entrance", "buffet"].includes(i.kind))).toHaveLength(3);
    expect(tableWarnings(r.layout)).toEqual([]);
    expect(r.layout.items.some((i) => i.label === "Table 1")).toBe(true);
  });

  it("does long tables, sadya lines and chair rows the same way", () => {
    for (const style of ["long", "sadya", "rows"] as const) {
      const r = autoLayout(room(), { style, guests: 120 });
      expect(r.short, style).toBe(0);
      expect(tableWarnings(r.layout), style).toEqual([]);
    }
    expect(autoLayout(room(), { style: "rows", guests: 120 }).layout.items.some((i) => i.kind === "aisle")).toBe(true);
  });

  it("says how many don't fit when the room is too small", () => {
    const r = autoLayout(room(), { style: "rounds", guests: 2000 });
    expect(r.short).toBeGreaterThan(0);
    expect(r.seats + r.short).toBe(2000);
  });

  it("builds every template for the guests, passing the checks", () => {
    for (const s of STARTERS.filter((x) => ["sadya", "party", "engagement", "cocktail"].includes(x.id))) {
      const l = starterLayout(s.id, 180);
      expect(layoutCapacity(l), s.id).toBeGreaterThanOrEqual(180);
      expect(tableWarnings(l), s.id).toEqual([]);
      expect(clashes(l.items).size, s.id).toBe(0);
    }
  });
});
