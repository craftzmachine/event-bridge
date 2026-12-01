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
    // standing and lounge plans seat only some of the guests at tables, by design
    const standing = ["cocktail", "lounge", "rounds", "banquet", "ceremony"];
    for (const guests of [40, 180]) {
      for (const s of STARTERS.filter((x) => !["rounds", "banquet", "ceremony"].includes(x.id))) {
        const l = starterLayout(s.id, guests);
        if (!standing.includes(s.id)) expect(layoutCapacity(l), `${s.id} ${guests}`).toBeGreaterThanOrEqual(guests);
        expect(tableWarnings(l), `${s.id} ${guests}`).toEqual([]);
        expect(clashes(l.items).size, `${s.id} ${guests}`).toBe(0);
      }
    }
    expect(starterLayout("cocktail", 120).items.filter((i) => i.kind === "highboy").length).toBe(20);
    expect(starterLayout("lounge", 40).items.some((i) => i.kind === "lowtable")).toBe(true);
  });

  it("seats the U and horseshoe on the outside only, around an open middle", () => {
    for (const kind of ["ushape", "horseshoe"] as const) {
      const l = starterLayout(kind, 40);
      const tables = l.items.filter((i) => i.kind === "rect" || i.kind === "curve");
      expect(tables.every((t) => t.sides === 1), kind).toBe(true);
    }
    expect(starterLayout("horseshoe", 40).items.filter((i) => i.kind === "curve")).toHaveLength(1);
    expect(starterLayout("serpentine", 80).items.filter((i) => i.kind === "curve").length).toBe(10);
  });
});
