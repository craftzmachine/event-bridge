import { describe, expect, it } from "vitest";
import { fmtLen, fmtSize, parseLen, rulerStep, unitText } from "./units";

describe("floor plan units", () => {
  it("shows metres as metres, centimetres, or feet and inches", () => {
    expect(fmtLen(2.4, "m")).toBe("2.4 m");
    expect(fmtLen(2.4, "cm")).toBe("240 cm");
    expect(fmtLen(2.4, "ft")).toBe("7′ 10″");
    expect(fmtLen(3.6576, "ft")).toBe("12′");
    expect(fmtLen(0.23, "ft")).toBe("9″");
    expect(fmtSize(1.8, 0.9, "ft")).toBe("5′ 11″ × 2′ 11″");
  });

  it("reads typed lengths in any unit, back to metres", () => {
    expect(parseLen(`12'6"`, "m")).toBeCloseTo(3.81, 2);
    expect(parseLen("12′ 6″", "m")).toBeCloseTo(3.81, 2);
    expect(parseLen("12 ft 6 in", "m")).toBeCloseTo(3.81, 2);
    expect(parseLen("20'", "m")).toBeCloseTo(6.096, 3);
    expect(parseLen("240cm", "ft")).toBeCloseTo(2.4, 5);
    expect(parseLen("2.4 m", "cm")).toBeCloseTo(2.4, 5);
    expect(parseLen("240", "cm")).toBeCloseTo(2.4, 5);
    expect(parseLen("10", "ft")).toBeCloseTo(3.048, 3);
    expect(parseLen("2,5", "m")).toBe(2.5);
    expect(parseLen("abc", "m")).toBeNull();
    expect(parseLen("", "ft")).toBeNull();
  });

  it("round-trips: what is shown reads back to the same length", () => {
    for (const m of [0.6, 1.8, 2.4, 9.15, 30]) {
      expect(parseLen(fmtLen(m, "cm"), "cm")).toBeCloseTo(m, 2);
      expect(Math.abs(parseLen(fmtLen(m, "ft"), "ft")! - m)).toBeLessThan(0.0128); // within half an inch
    }
  });

  it("rewrites the metre sizes inside counts and inventory text", () => {
    expect(unitText("Ø 1.8 m", "ft")).toBe("Ø 5′ 11″");
    expect(unitText("Long table 1.8 × 0.9 m · 8 seats", "cm")).toBe("Long table 180 × 90 cm · 8 seats");
    expect(unitText("6 × 6 m (36 m²)", "ft")).toBe("19′ 8″ × 19′ 8″ (388 sq ft)");
    expect(unitText("2.4 m long", "m")).toBe("2.4 m long");
  });

  it("puts ruler ticks on whole feet", () => {
    expect(rulerStep(40, "ft") / 0.3048).toBe(5);
    expect(rulerStep(40, "m")).toBe(2);
  });
});
