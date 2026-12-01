import { describe, expect, it } from "vitest";
import { duplicateItems, fromWorld, isTypingTarget, moveTo, nudge, removeItems, resizeTo, rotateGroup, rotateTo, setSeats, toolForKey } from "./edit3d";
import { newItem } from "./layout";
import type { LayoutItem } from "../types";

const room = { w: 20, h: 12 };
const table = (x: number, y: number, extra: Partial<LayoutItem> = {}): LayoutItem => ({ ...newItem("round", { x, y }), ...extra });

describe("editing the floor plan in 3D", () => {
  it("maps Q W E R Z to the tools", () => {
    expect(["q", "W", "e", "R", "z"].map(toolForKey)).toEqual(["select", "move", "rotate", "resize", "zoom"]);
    expect(toolForKey("a")).toBeNull();
  });

  it("moves on the grid and stays in the room", () => {
    const t = table(5, 5);
    expect(moveTo(t, 7.13, 3.9, room)).toMatchObject({ x: 7.25, y: 4 });
    expect(moveTo(t, 7.13, 3.9, room, true)).toMatchObject({ x: 7.13, y: 3.9 });
    const out = moveTo(t, 50, -5, room);
    expect(out.x + out.w / 2).toBeLessThanOrEqual(20);
    expect(out.y - out.h / 2).toBeGreaterThanOrEqual(0);
  });

  it("turns in 15° steps and reads the scene's turn back", () => {
    expect(rotateTo(table(5, 5), 37, room).rot).toBe(30);
    expect(rotateTo(table(5, 5), -10, room, true).rot).toBe(350);
    expect(fromWorld({ x: 3, z: 4 }, -Math.PI / 2)).toEqual({ x: 3, y: 4, rot: 90 });
    const two = [table(4, 6), table(8, 6)];
    const turned = rotateGroup(two, two.map((t) => t.id), 90, room);
    expect(turned[0]).toMatchObject({ x: 6, y: 4, rot: 90 });
  });

  it("keeps round tables round and refits their chairs when resized", () => {
    const t = resizeTo(table(5, 5), 2.4, 1, room);
    expect(t.w).toBe(t.h);
    expect(t.seats).toBeGreaterThan(10);
    expect(setSeats(t, 99).seats).toBe(24);
  });

  it("duplicates with fresh ids and table numbers, unlocked; locked items don't move or go", () => {
    const a = table(5, 5, { label: "Table 1", locked: true });
    const b = table(10, 5, { label: "Table 2" });
    const d = duplicateItems([a, b], [a.id, b.id], room);
    expect(d.items).toHaveLength(4);
    const copies = d.items.filter((i) => d.ids.includes(i.id));
    expect(copies.map((c) => c.label)).toEqual(["Table 3", "Table 4"]);
    expect(copies.every((c) => !c.locked && c.id !== a.id && c.id !== b.id)).toBe(true);
    expect(nudge([a, b], [a.id, b.id], 1, 0, room).map((i) => i.x)).toEqual([5, 11]);
    expect(removeItems([a, b], [a.id, b.id])).toEqual([a]);
  });

  it("leaves typing alone", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: "CANVAS" } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
