import { describe, expect, it } from "vitest";
import type { FlowDoc } from "./types";
import { addStep, connect, editStep, markDone, moveStep, placeOf, removeStage, removeStep, restoreStep, snoozeStep } from "./edit";
import { canConnect, planOf, readPlan, viewOf } from "./engine";
import { BUILT_IN } from "./templates";

const dates = { booked: "2026-11-02", start: "2027-02-14", end: "2027-02-15" };
const T = "2026-11-02";
const base: FlowDoc = { steps: {} };
const ids = (d: FlowDoc, stage: string) => planOf(d).steps.filter((s) => s.stage === stage).map((s) => s.id);

describe("Event Flow core", () => {
  it("adds, moves and edits steps, saving a plan only once it changes", () => {
    let d = addStep(base, { id: "x", stage: "handover", title: "Pick a florist" }, 1);
    expect(ids(d, "handover")).toEqual(["check-deal", "x", "booking", "tell-team", "hello"]);
    expect(base.plan).toBeUndefined();
    d = moveStep(d, "x", "handover", 3);
    expect(placeOf(planOf(d), "x")).toEqual({ stage: "handover", index: 3 });
    d = moveStep(d, "x", "wrapup", 0);
    expect(ids(d, "wrapup")[0]).toBe("x");
    d = editStep(d, "x", { due: { on: "2027-01-05" } });
    expect(viewOf(d, dates, {}, T).steps.find((s) => s.id === "x")).toMatchObject({ dueOn: "2027-01-05", status: "later" });
    // a stage with steps in it stays
    expect(planOf(removeStage(d, "wrapup")).stages).toHaveLength(4);
  });

  it("holds a connected step until what it waits for is done or missed, and refuses loops", () => {
    let d = connect(base, "tell-team", "check-deal");
    expect(viewOf(d, dates, {}, T).steps[0].status).toBe("waiting");
    expect(viewOf(d, dates, {}, T).now?.id).toBe("booking");
    d = connect(d, "check-deal", "hello");
    expect(canConnect(planOf(d), "hello", "tell-team")).toBe(false);
    expect(connect(d, "hello", "tell-team")).toBe(d);
    expect(viewOf(markDone(d, "tell-team", "a@x.in"), dates, {}, T).now?.id).toBe("check-deal");
    // the day has come: unfinished earlier steps are missed and hold nothing up
    expect(viewOf(connect(d, "hello", "day"), dates, {}, "2027-02-14").now?.id).toBe("day");
    // putting a step off moves on to the next
    expect(viewOf(snoozeStep(base, "check-deal", "2026-11-05", "Waiting", "a"), dates, {}, T).now?.id).toBe("booking");
  });

  it("undoes a delete with its place, progress and connections", () => {
    let d = connect(connect(base, "check-deal", "booking"), "booking", "hello");
    d = markDone(d, "booking", "a@x.in", "Cash");
    const r = removeStep(d, "booking");
    expect(planOf(r.doc).steps.find((s) => s.id === "hello")?.after).toBeUndefined();
    expect(r.doc.steps.booking).toBeUndefined();
    const back = restoreStep(r.doc, r.removed!);
    expect(planOf(back)).toEqual(planOf(d));
    expect(back.steps.booking.note).toBe("Cash");
  });

  it("cleans imported plans: unknown stages, dead links and loops", () => {
    const p = readPlan({
      stages: [{ id: "a", label: "A", when: "odd" }],
      steps: [{ id: "1", stage: "gone", title: "One", after: ["2", "zz"] }, { id: "2", stage: "a", title: "Two", after: ["1"] }, { id: "2", stage: "a", title: "Twin" }],
    })!;
    expect(p.steps.map((s) => [s.stage, s.after])).toEqual([["a", ["2"]], ["a", undefined]]);
    expect(readPlan({ steps: [] })).toBeNull();
    for (const t of BUILT_IN) expect(readPlan(t.plan)).toEqual(t.plan);
  });
});
