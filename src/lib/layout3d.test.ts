import { describe, expect, it } from "vitest";
import { bottomOf, buildScene, HEIGHTS, stringLights } from "./layout3d";
import { newItem, starterLayout } from "./layout";

describe("3D scene", () => {
  it("builds a table with its chairs facing it, and floor-standing parts", () => {
    const t = { ...newItem("round", { x: 5, y: 5 }), seats: 8, label: "Table 4" };
    const s = buildScene({ w: 20, h: 15, items: [t] });
    expect(s.chairs).toHaveLength(8);
    // every part rests on or above the floor
    expect(s.parts.every((p) => bottomOf(p) >= -1e-9)).toBe(true);
    expect(s.parts.some((p) => p.paint === "linen" && Math.abs(p.y + p.h / 2 - HEIGHTS.table) < 0.01)).toBe(true);
    // a chair's back (local −z) points away from the table centre
    for (const c of s.chairs) {
      // three.js turns local (0, 0, −1) by rotY into (−sin rotY, 0, −cos rotY)
      const bx = -Math.sin(c.rotY);
      const bz = -Math.cos(c.rotY);
      expect(bx * (c.x - 5) + bz * (c.z - 5)).toBeGreaterThan(0);
    }
    expect(s.labels).toEqual([expect.objectContaining({ text: "4", badge: true, x: 5, z: 5 })]);
  });

  it("maps a rotated item and finds the entrance and stage for the cameras", () => {
    const l = starterLayout("rounds", 120);
    const s = buildScene(l);
    const stage = l.items.find((i) => i.kind === "stage")!;
    const door = l.items.find((i) => i.kind === "entrance")!;
    expect(s.focus).toEqual({ x: stage.x, z: stage.y });
    expect(s.entrance).toEqual({ x: door.x, z: door.y });
    expect(s.chairs.length).toBe(l.items.reduce((n, i) => n + (i.seats ?? 0), 0));
    const wall = { ...newItem("wall", { x: 10, y: 10 }), rot: 90 };
    const w = buildScene({ w: 20, h: 20, items: [wall] }).parts[0];
    expect(w.rotY).toBeCloseTo(-Math.PI / 2);
    expect([w.x, w.z]).toEqual([10, 10]);
  });
});

describe("3D scene: new items", () => {
  it("draws every kind on or above the floor, with the aisle as a flat runner", () => {
    const kinds = ["aisle", "pillar", "plant", "sofa", "screen", "desk", "gifts", "kids", "arch", "flowerwall", "light", "lamp", "speaker", "genset", "umbrella", "curve", "highboy", "lowtable"] as const;
    const items = kinds.map((k, i) => newItem(k, { x: 4 + i * 4, y: 10 }));
    const s = buildScene({ w: 40, h: 40, items });
    for (const it of items) expect(s.parts.some((p) => p.itemId === it.id), it.kind).toBe(true);
    expect(s.parts.every((p) => bottomOf(p) >= -1e-9)).toBe(true);
    const aisle = s.parts.find((p) => p.paint === "carpet")!;
    expect(aisle.h).toBeLessThan(0.05);
  });

  it("gives the ceremony starter a centre aisle that doesn't clash with the rows", async () => {
    const { clashes } = await import("./layout");
    const l = starterLayout("ceremony", 160);
    const aisle = l.items.find((i) => i.kind === "aisle");
    expect(aisle).toBeDefined();
    expect(aisle!.x).toBeCloseTo(l.w / 2);
    expect(clashes(l.items).size).toBe(0);
  });
});

describe("3D scene: dressing", () => {
  it("lays a place setting and a glass at every dining seat, candles that glow, and string lights across the room", () => {
    const round = { ...newItem("round", { x: 5, y: 5 }), seats: 10 };
    const rect = { ...newItem("rect", { x: 12, y: 5 }), seats: 8 };
    const s = buildScene({ w: 20, h: 12, items: [round, rect, newItem("row", { x: 10, y: 10 })] });
    expect(s.parts.filter((p) => p.paint === "glass")).toHaveLength(18);
    expect(s.parts.filter((p) => p.paint === "white" && p.shape === "cyl" && p.w === 0.12)).toHaveLength(18);
    expect(s.glows.filter((g) => g.kind === "candle").length).toBeGreaterThan(3);
    const bulbs = stringLights(20, 12);
    expect(bulbs.length).toBeGreaterThan(40);
    expect(bulbs.every((b) => b.y > 2.5 && b.y < HEIGHTS.room)).toBe(true);
  });
});

describe("3D scene: chair style", () => {
  it("draws Chiavari chairs by default, cross-backs when the décor or the hint asks", () => {
    const t = { ...newItem("round", { x: 5, y: 5 }), seats: 6 };
    const plain = buildScene({ w: 10, h: 10, items: [t] });
    expect(plain.chairStyle).toBe("chiavari");
    expect(plain.chairs.every((c) => c.style === "chiavari")).toBe(true);
    const decor = buildScene({ w: 10, h: 10, items: [t], decor: { chair: "crossback" } });
    expect(decor.chairs.every((c) => c.style === "crossback")).toBe(true);
    expect(buildScene({ w: 10, h: 10, items: [t], decor: { chair: "crossback" } }, { chair: "chiavari" }).chairStyle).toBe("chiavari");
  });
});
