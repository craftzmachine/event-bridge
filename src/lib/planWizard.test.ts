import { describe, expect, it } from "vitest";
import { capacityStatus, parseArea, roomFromVenue, roomForGuests, wizardLayout, wizardToFit } from "./planWizard";
import { layoutCapacity } from "./layout";
import { checkPlan } from "./safety";

describe("floor plan wizard", () => {
  it("reads directory sizes in square metres or feet", () => {
    expect(parseArea("1,875 sq m")).toBe(1875);
    expect(parseArea("c. 2,000 sq ft")).toBeCloseTo(185.8, 1);
    expect(parseArea("Largest 1,917 sq ft")).toBeCloseTo(178.1, 1);
    expect(parseArea("about 400 m²")).toBe(400);
    expect(parseArea("Up to 500 guests")).toBeNull();
    expect(parseArea(undefined)).toBeNull();
  });

  it("sizes a room from a venue's area, else its capacity", () => {
    const byArea = roomFromVenue({ spaces: [{ name: "Hall", size: "600 sq m" }, { name: "Lawn", size: "2,000 sq ft" }] }, "rounds")!;
    expect(byArea.space).toBe("Hall");
    expect(byArea.from).toBe("area");
    expect(byArea.w * byArea.h).toBeGreaterThan(560);
    expect(byArea.w).toBeGreaterThan(byArea.h);
    const byCap = roomFromVenue({ spaces: [{ name: "Ballroom", capacity: 300 }] }, "rounds")!;
    expect(byCap.from).toBe("capacity");
    expect(byCap).toMatchObject(roomForGuests(300, "rounds"));
    expect(roomFromVenue({ spaces: [{ name: "Garden" }] }, "rounds")).toBeNull();
  });

  it("builds a starting plan that seats everyone and passes the checks", () => {
    for (const style of ["rounds", "long", "sadya", "rows"] as const) {
      const room = roomForGuests(200, style);
      const r = wizardToFit({ ...room, style, guests: 200, focus: style === "rows" ? "mandap" : "stage", entrance: true }).result;
      expect(r.short, style).toBe(0);
      expect(layoutCapacity(r.layout), style).toBeGreaterThanOrEqual(200);
      expect(r.layout.items.some((i) => i.kind === "entrance"), style).toBe(true);
      expect(checkPlan(r.layout, 200).filter((i) => i.level === "warn"), style).toEqual([]);
    }
  });

  it("grows a room that's too small until everyone fits", () => {
    const small = wizardLayout({ w: 12, h: 10, style: "rounds", guests: 300, focus: "stage", entrance: true });
    expect(small.short).toBeGreaterThan(0);
    const grown = wizardToFit({ w: 12, h: 10, style: "rounds", guests: 300, focus: "stage", entrance: true });
    expect(grown.result.short).toBe(0);
    expect(grown.options.w * grown.options.h).toBeGreaterThan(120);
  });

  it("says whether the seats fit the guests", () => {
    expect(capacityStatus(240, 200)).toEqual({ state: "fits", spare: 40, short: 0 });
    expect(capacityStatus(201, 200).state).toBe("tight");
    expect(capacityStatus(212, 240)).toEqual({ state: "short", spare: 0, short: 28 });
    expect(capacityStatus(100, 0).state).toBe("empty");
  });
});
