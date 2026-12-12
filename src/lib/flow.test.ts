import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Brand, Catalog, Proposal } from "../types";
import { lineFromElement, newProposal } from "../state/proposals";
import { schedule } from "./payments";
import { pageSnapshot } from "./proposalPage";
import { addIssue, addOnLine, addOnProblems, addPayment, flowRows, markDone, nowStep, setIssueOutcome, setPromises, signOff, stageOf, stepsFor } from "./flow";

const catalog: Catalog = JSON.parse(readFileSync("public/config/catalog.json", "utf8"));
const brand: Brand = JSON.parse(readFileSync("public/config/brand.json", "utf8"));

function won(): Proposal {
  const p = newProposal(brand);
  p.client = { name: "Asha & Rohan", contact: "9847012345", date: "2027-02-14", dates: ["2027-02-14"], venue: "Taj Green Cove", location: "Kovalam", guests: 300 };
  p.lines = catalog.elements.slice(0, 4).map(lineFromElement);
  p.status = "accepted";
  p.statusAt = new Date(2026, 10, 2, 12).toISOString();
  return p;
}
const status = (p: Proposal, today: string) => Object.fromEntries(stepsFor(p, brand, today).map((s) => [s.id, s.status]));
const payAll = (p: Proposal, today: string) => addPayment(p, { amount: schedule(p, brand, today).balance, date: today, method: "upi" }).p;

describe("Event Flow", () => {
  it("starts at Check the deal, and blocks it while basics are missing", () => {
    const p = won();
    const steps = stepsFor(p, brand, "2026-11-02");
    expect(nowStep(steps)?.id).toBe("check-deal");
    expect(stageOf(steps)).toBe("handover");
    expect(stepsFor({ ...p, client: { ...p.client, contact: "" } }, brand, "2026-11-02")[0].blockers).toHaveLength(1);
    // the day and wrap-up steps wait for their dates
    expect(status(p, "2026-11-02")).toMatchObject({ day: "later", "final-bill": "later" });
  });

  it("ticks payments by itself and asks for the promises before Tell the team", () => {
    let p = markDone(won(), "check-deal", "sales@x.in");
    p = addPayment(p, { amount: schedule(p, brand, "2026-11-03").milestones[0].amount, date: "2026-11-03", method: "upi" }).p;
    const steps = stepsFor(p, brand, "2026-11-03");
    expect(status(p, "2026-11-03").booking).toBe("done");
    expect(nowStep(steps)?.id).toBe("tell-team");
    expect(nowStep(steps)?.blockers).toHaveLength(1);
    expect(stepsFor(setPromises(p, "Nothing extra"), brand, "2026-11-03").find((s) => s.id === "tell-team")?.blockers).toEqual([]);
    expect(p.flow?.owner).toBe("sales@x.in");
  });

  it("marks unfinished pre-event steps missed on the day and opens the day step", () => {
    const s = status(won(), "2027-02-14");
    expect(s).toMatchObject({ "check-deal": "missed", "final-check": "missed", day: "open", review: "later" });
    expect(flowRows([won()], brand, "today", "a@x.in", "2027-02-14")).toHaveLength(1);
  });

  it("won't send the final bill with an unpriced add-on, and closes once everything is done", () => {
    const today = "2027-02-14";
    const bad = { name: "Extra 40 plates", category: "catering", unit: "plates", qty: 40, rate: null, notes: "", fn: "", approvedBy: "" };
    expect(addOnProblems(bad)).toHaveLength(2);
    let p = addOnLine(won(), { ...bad, approvedBy: "Asha" }, today).p;
    p = signOff(p, "", { happy: true, note: "", name: "Asha", by: "s@x.in" });
    const r = addIssue(p, "late-vendor", "Band 30 min late", "", "s@x.in");
    p = r.p;
    const after = "2027-02-16";
    expect(stepsFor(p, brand, after).find((s) => s.id === "final-bill")?.blockers).toHaveLength(1);
    p = payAll(p, after);
    p = setIssueOutcome(p, r.issue.id, "sorted", "Apologised; 10% off the band");
    for (const id of ["final-bill", "review", "referral"] as const) p = markDone(p, id, "s@x.in");
    expect(stageOf(stepsFor(p, brand, after))).toBe("closed");
  });

  it("never puts the flow on the client's page", () => {
    const p = setPromises(won(), "Free welcome drinks");
    expect(JSON.stringify(pageSnapshot(p, catalog, "dark"))).not.toContain("welcome drinks");
  });
});
