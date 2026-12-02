import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Brand, Catalog } from "../types";
import { buildSample, isSample, withoutSample } from "./sampleData";
import { isProposal } from "../state/proposals";
import { checkPlan } from "./safety";
import { cleanCard } from "./inviteCard";
import { dueItems } from "./payments";
import { bucketOf } from "./checklist";
import { followUpsDue } from "./crm";

const catalog: Catalog = JSON.parse(readFileSync("public/config/catalog.json", "utf8"));
const brand: Brand = JSON.parse(readFileSync("public/config/brand.json", "utf8"));
const today = "2026-12-02";

describe("sample wedding", () => {
  const s = buildSample(catalog, brand, "planner@example.com", today);
  const p = s.proposal;

  it("builds a valid accepted proposal with something for the Dashboard to show", () => {
    expect(isProposal(p)).toBe(true);
    const ids = new Set(catalog.elements.map((e) => e.id));
    expect(p.lines.length).toBeGreaterThan(15);
    expect(p.lines.every((l) => l.elementId && ids.has(l.elementId) && p.functions!.some((f) => f.id === l.fn))).toBe(true);
    expect(p.status).toBe("accepted");
    expect(p.guestList!.guests).toHaveLength(180);
    expect(cleanCard(p.guestList!.rsvp!.card)).not.toBeNull();
    expect(dueItems(p, brand, today).some((m) => m.state === "overdue")).toBe(true);
    expect(p.checklist!.some((c) => bucketOf(c, p, today) === "week")).toBe(true);
    expect(followUpsDue(s.leads, today)).toHaveLength(1);
  });

  it("lays out and seats every function without blocking warnings", () => {
    for (const f of p.functions!) {
      const l = p.layouts![f.id];
      expect(checkPlan(l).filter((i) => i.level === "warn" && !i.id.startsWith("density"))).toEqual([]);
      expect(Object.values(p.seating![f.id]).flat().filter(Boolean).length).toBeGreaterThan(0);
    }
    expect(Object.values(s.plans[0].seating ?? {}).flat().filter(Boolean).length).toBeGreaterThan(0);
  });

  it("tags every stored record, so removing it leaves only real data", () => {
    const real = { id: "abc123" };
    const all = [p, ...s.leads, ...s.vendors, ...s.tasks, ...s.plans, ...s.expenses];
    expect(all.every(isSample)).toBe(true);
    expect(s.expenses.every((e) => e.eventId === p.id)).toBe(true);
    expect(withoutSample([...all, real])).toEqual([real]);
  });
});
