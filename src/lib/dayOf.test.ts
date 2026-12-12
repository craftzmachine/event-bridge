import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Brand, Catalog, Proposal } from "../types";
import { newProposal } from "../state/proposals";
import { affected, applyChanges, fromCoordination, itemsOf, liveView, newItem, planDelay, putItem, withState } from "./dayOf";
import { DEFAULT_CUES } from "./coordination";
import { pageSnapshot } from "./proposalPage";
import { portalSnapshot } from "./portal";

const brand: Brand = JSON.parse(readFileSync("public/config/brand.json", "utf8"));
const catalog: Catalog = JSON.parse(readFileSync("public/config/catalog.json", "utf8"));

function day(): Proposal {
  let p = newProposal(brand);
  p.client = { ...p.client, name: "Ms. Priya Nair", date: "2027-02-14", dates: ["2027-02-14"] };
  p.functions = [
    { id: "f1", label: "Muhurtham", date: "2027-02-14" },
    { id: "f2", label: "Reception", date: "2027-02-14" },
  ];
  const items = [
    newItem("f1", { id: "a", time: "10:00", title: "Baraat", vendors: ["Dhol Co"], audience: ["guests"] }),
    newItem("f1", { id: "b", time: "10:45", title: "Muhurtham", vendors: ["Lens Studio"], audience: ["couple"], notes: "SECRET-NOTE" }),
    newItem("f1", { id: "c", time: "11:30", title: "Sadhya", state: "done" }),
    newItem("f1", { id: "d", time: "12:00", title: "Photos", vendors: ["Lens Studio"] }),
    newItem("f2", { id: "e", time: "19:00", title: "Entry" }),
    newItem("f1", { id: "u", title: "Untimed" }),
  ];
  for (const i of items) p = putItem(p, i);
  return p;
}

describe("day-of timeline", () => {
  it("keeps each function's items in time order, untimed last", () => {
    expect(itemsOf(day(), "f1", ["f1", "f2"]).map((i) => i.id)).toEqual(["a", "b", "c", "d", "u"]);
  });

  it("delays an item and everything after it in that function, never finished items", () => {
    const p = day();
    const changes = planDelay(itemsOf(p, "f1"), "b", 20, "after");
    expect(changes.map((c) => `${c.id} ${c.from}→${c.to}`)).toEqual(["b 10:45→11:05", "d 12:00→12:20"]);
    expect(planDelay(itemsOf(p, "f1"), "b", 20, "one").map((c) => c.id)).toEqual(["b"]);
    const moved = applyChanges(applyChanges(p, changes), planDelay(itemsOf(applyChanges(p, changes), "f1"), "b", 10, "one"));
    const b = itemsOf(moved, "f1").find((i) => i.id === "b")!;
    expect([b.time, b.planned]).toEqual(["11:15", "10:45"]);
    expect(itemsOf(moved, "f2")[0].time).toBe("19:00");
  });

  it("lists who a change reaches", () => {
    const items = itemsOf(day(), "f1");
    expect(affected(items, ["a", "b", "d"])).toEqual({ vendors: ["Dhol Co", "Lens Studio"], allVendors: false, couple: true, guests: true });
  });

  it("runs live: next, how late, and what's on", () => {
    let p = day();
    expect(liveView(itemsOf(p, "f1"), 10 * 60 + 12)).toMatchObject({ lateBy: 12, now: [] });
    p = putItem(p, withState(itemsOf(p, "f1")[0], "live"));
    const v = liveView(itemsOf(p, "f1"), null);
    expect([v.now.map((i) => i.id), v.next?.id, v.lateBy]).toEqual([["a"], "b", 0]);
  });

  it("builds from the coordination cues once", () => {
    const p = day();
    const fn = p.functions![1];
    const first = fromCoordination(p, fn);
    expect(first.map((i) => i.title)).toEqual(DEFAULT_CUES.map((c) => c.action));
    expect(fromCoordination(first.reduce(putItem, p), fn)).toEqual([]);
  });

  it("never reaches the client's page or portal", () => {
    const p = { ...day(), status: "accepted" as const };
    const out = JSON.stringify([pageSnapshot(p, catalog, "dark"), portalSnapshot(p, catalog, brand, "dark")]);
    expect(out).not.toContain("SECRET-NOTE");
    expect(out).not.toContain("Lens Studio");
  });
});
