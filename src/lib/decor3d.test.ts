import { describe, expect, it } from "vitest";
import { DECOR_PRESETS, decorPaints, moodLights, presetOf, surpriseDecor, uplightSpots, UPLIGHT_MAX } from "./decor3d";

describe("3D décor", () => {
  it("gives the default look for an old plan and ignores bad values", () => {
    const d = decorPaints(undefined);
    expect(d).toMatchObject({ linen: "#f7f1e6", chairStyle: "chiavari", floor: "stone", stringLights: "warm" });
    const bad = decorPaints({ linen: "red", floor: "lava" as never, chair: "crossback", flowers: "marigold" });
    expect(bad.linen).toBe("#f7f1e6");
    expect(bad.floor).toBe("stone");
    expect(bad.chairStyle).toBe("crossback");
    expect(bad.floral).toBe("#f5a524");
  });

  it("lights the day by the sun and the night by the lamps", () => {
    const noon = moodLights("day", 0.5);
    const night = moodLights("golden", 1);
    expect(noon.night).toBe(false);
    expect(night.night).toBe(true);
    expect(noon.sun.elevation).toBeGreaterThan(1);
    expect(noon.sun.intensity).toBeGreaterThan(night.sun.intensity);
    expect(night.lamps).toBeGreaterThan(noon.lamps);
    // sunrise in the east, sunset in the west, low and warm
    expect(moodLights("day", 0.02).sun.azimuth).toBeLessThan(0.2);
    expect(moodLights("day", 0.84).sun.azimuth).toBeGreaterThan(3);
    expect(moodLights("day", 0.84).sun.color).not.toBe(noon.sun.color);
    // a mood without a time starts at its own
    expect(moodLights("day").night).toBe(false);
    expect(moodLights("party").cycle).toBe(true);
    for (const m of [noon, night]) expect(m.sky).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("has the five presets, recognises them, and surprises with valid choices", () => {
    expect(DECOR_PRESETS.map((p) => p.label)).toEqual(["Kerala traditional", "Royal", "Garden party", "Glamour night", "Pastel dream"]);
    for (const p of DECOR_PRESETS) expect(presetOf({ ...p.decor })).toBe(p.id);
    expect(presetOf({ ...DECOR_PRESETS[0].decor, linen: "#000000" })).toBeUndefined();
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20; i++) {
      const s = surpriseDecor(rand);
      expect(s.mood).not.toBe("day");
      expect(decorPaints(s).linen).toBe(s.linen);
    }
  });

  it("places capped uplights just inside the long walls, aimed at them", () => {
    const spots = uplightSpots(30, 20, 20);
    expect(spots).toHaveLength(UPLIGHT_MAX);
    for (const s of spots) {
      expect(Math.abs(s.z - s.tz)).toBeCloseTo(0.3);
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(30);
    }
    expect(uplightSpots(10, 20, 3).every((s) => Math.abs(s.x - s.tx) === 0.3 || Math.abs(s.x - s.tx) < 0.31)).toBe(true);
    expect(uplightSpots(10, 10, 0)).toEqual([]);
  });
});
