import { describe, expect, it } from "vitest";
import type { Guest } from "../types";
import { colourLegend, mealCounts, mealLine, toneFor, type Plan } from "./seating";

const g = (id: string, extra: Partial<Guest>): Guest => ({ id, name: id, side: "", invited: 1, fns: [""], code: id, ...extra });
const guests = new Map([
  g("a", { side: "bride", group: "Family", meal: "Veg" }),
  g("b", { side: "groom", group: "College", meal: "Non-veg" }),
  g("c", { side: "bride", group: "family ", meal: "veg" }),
  g("d", { side: "", meal: "" }),
].map((x) => [x.id, x]));
const plan: Plan = { t1: ["a:0", "a:1", "b:0", null], t2: ["c:0", "d:0"] };

describe("seat colours and meals", () => {
  it("colours by side with the fixed colours, and by group or meal biggest first", () => {
    expect(colourLegend(plan, guests, "side").map((e) => [e.key, e.tone, e.count])).toEqual([["bride", "gold", 3], ["groom", "ink2", 1], ["", "stone", 1]]);
    const meal = colourLegend(plan, guests, "meal");
    expect(meal.map((e) => [e.label, e.tone, e.count])).toEqual([["Veg", "gold", 3], ["Non-veg", "ink2", 1], ["Meal not chosen", "stone", 1]]);
    expect(toneFor(meal, guests.get("c"), "meal")).toBe("gold");
    expect(colourLegend(plan, guests, "group")[0]).toMatchObject({ key: "family", count: 3 });
  });

  it("counts meals per table and in all, for the caterer", () => {
    const m = mealCounts(plan, guests);
    expect(m.byTable.t1).toEqual({ Veg: 2, "Non-veg": 1 });
    expect(m.total).toEqual({ Veg: 3, "Non-veg": 1, "Not chosen": 1 });
    expect(mealLine(m.byTable.t2)).toBe("Veg 1 · Not chosen 1");
  });
});
