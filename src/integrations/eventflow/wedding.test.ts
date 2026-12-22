import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Brand, Catalog, Proposal } from "../../types";
import { markDone, removeStep } from "../../eventflow";
import { lineFromElement, newProposal } from "../../state/proposals";
import { schedule } from "../../lib/payments";
import { pageSnapshot } from "../../lib/proposalPage";
import { addIssue, addOnLine, addOnProblems, addPayment, editFlow, flowRows, setIssueOutcome, setPromises, signOff, weddingView } from "./wedding";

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
const done = (p: Proposal, id: string) => editFlow(p, (d) => markDone(d, id, "sales@x.in"));
const step = (p: Proposal, id: string, today: string) => weddingView(p, brand, today).steps.find((s) => s.id === id)!;
const status = (p: Proposal, today: string) => Object.fromEntries(weddingView(p, brand, today).steps.map((s) => [s.id, s.status]));
const payAll = (p: Proposal, today: string) => addPayment(p, { amount: schedule(p, brand, today).balance, date: today, method: "upi" }).p;

describe("Event Flow for a wedding", () => {
  it("starts at Check the deal, and blocks it while basics are missing", () => {
    const p = won();
    const v = weddingView(p, brand, "2026-11-02");
    expect(v.now?.id).toBe("check-deal");
    expect(v.stage?.id).toBe("handover");
    expect(step({ ...p, client: { ...p.client, contact: "" } }, "check-deal", "2026-11-02").blockers).toHaveLength(1);
    // the day and wrap-up steps wait for their dates
    expect(status(p, "2026-11-02")).toMatchObject({ day: "later", "final-bill": "later" });
  });

  it("ticks payments by itself and asks for the promises before Tell the team", () => {
    let p = done(won(), "check-deal");
    p = addPayment(p, { amount: schedule(p, brand, "2026-11-03").milestones[0].amount, date: "2026-11-03", method: "upi" }).p;
    const now = weddingView(p, brand, "2026-11-03").now;
    expect(step(p, "booking", "2026-11-03")).toMatchObject({ status: "done", auto: true });
    expect(now?.id).toBe("tell-team");
    expect(now?.blockers).toHaveLength(1);
    p = setPromises(p, "Nothing extra");
    expect(step(p, "tell-team", "2026-11-03").blockers).toEqual([]);
    // the module's edits and the wedding's own part live side by side
    expect(done(p, "tell-team").flow).toMatchObject({ owner: "sales@x.in", promises: "Nothing extra" });
  });

  it("marks unfinished pre-event steps missed on the day and opens the day step", () => {
    expect(status(won(), "2027-02-14")).toMatchObject({ "check-deal": "missed", "final-check": "missed", day: "open", review: "later" });
    expect(flowRows([won()], brand, "a@x.in", "2027-02-14")[0].today).toBe(true);
  });

  it("won't send the final bill with an unpriced add-on, and closes only once the money is in and problems are answered", () => {
    const today = "2027-02-14";
    const bad = { name: "Extra 40 plates", category: "catering", unit: "plates", qty: 40, rate: null, notes: "", fn: "", approvedBy: "" };
    expect(addOnProblems(bad)).toHaveLength(2);
    let p = addOnLine(won(), { ...bad, approvedBy: "Asha" }, today).p;
    p = signOff(p, "", { happy: true, note: "", name: "Asha", by: "s@x.in" });
    const r = addIssue(p, "late-vendor", "Band 30 min late", "", "s@x.in");
    p = r.p;
    const after = "2027-02-16";
    expect(step(p, "final-bill", after).blockers).toHaveLength(1);
    for (const id of ["final-bill", "review", "referral"]) p = done(p, id);
    // deleting the steps that hold it open doesn't close it
    let cut = editFlow(p, (d) => removeStep(removeStep(d, "collect-rest").doc, "issues").doc);
    expect(weddingView(cut, brand, after)).toMatchObject({ closed: false, closeBlockers: [{ stepId: "collect-rest" }, { stepId: "issues" }] });
    const settle = (x: Proposal) => setIssueOutcome(payAll(x, after), r.issue.id, "sorted", "Apologised; 10% off the band");
    cut = settle(cut);
    expect(weddingView(cut, brand, after).closed).toBe(true);
    expect(weddingView(settle(p), brand, after).closed).toBe(true);
  });

  it("reads a flow saved before plans existed", () => {
    const p = { ...won(), flow: JSON.parse('{"owner":"old@x.in","steps":{"check-deal":{"done":true,"by":"old@x.in","at":"2026-11-02T06:00:00.000Z"},"hello":{"snoozeUntil":"2026-11-09","reason":"Waiting for the client"}},"issues":[],"signoffs":{}}') };
    const v = weddingView(p, brand, "2026-11-04");
    expect(v.steps).toHaveLength(14);
    expect(status(p, "2026-11-04")).toMatchObject({ "check-deal": "done", hello: "snoozed" });
    expect(v.now).toMatchObject({ id: "booking", dueOn: "2026-11-05" });
  });

  it("never puts the flow on the client's page", () => {
    const p = setPromises(won(), "Free welcome drinks");
    expect(JSON.stringify(pageSnapshot(p, catalog, "dark"))).not.toContain("welcome drinks");
  });
});
