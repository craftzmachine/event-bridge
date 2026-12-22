// Every change to a flow: each takes the saved document and returns the next one, so quick edits build on each other
// and Undo is another small edit rather than an old copy. Generic, so a host's extra fields pass through untouched.
import type { FlowDoc, FlowPlan, FlowStage, FlowStep, FlowStepState } from "./types";
import { canConnect, planOf } from "./engine";
import { WEDDING_PLAN } from "./templates";

export const newId = () => `s${Math.random().toString(36).slice(2, 10)}`;

const withPlan = <D extends FlowDoc>(doc: D, change: (p: FlowPlan) => FlowPlan): D => ({ ...doc, plan: change(planOf(doc)) });
const mapStep = (p: FlowPlan, id: string, fn: (s: FlowStep) => FlowStep): FlowPlan => ({ ...p, steps: p.steps.map((s) => (s.id === id ? fn(s) : s)) });

/** Puts a step at a place within its stage's column. */
function insert(steps: FlowStep[], step: FlowStep, index: number): FlowStep[] {
  const before = steps.filter((s) => s.stage === step.stage)[Math.max(0, index)];
  if (!before) return [...steps, step];
  const at = steps.indexOf(before);
  return [...steps.slice(0, at), step, ...steps.slice(at)];
}

/** A step's place within its stage. */
export const placeOf = (plan: FlowPlan, id: string) => {
  const s = plan.steps.find((x) => x.id === id);
  return s ? { stage: s.stage, index: plan.steps.filter((x) => x.stage === s.stage).indexOf(s) } : null;
};

/** Adds a step to its stage (the first one when that stage is gone). */
export const addStep = <D extends FlowDoc>(doc: D, step: FlowStep, index = Infinity): D =>
  withPlan(doc, (p) => {
    if (p.steps.some((s) => s.id === step.id)) return p;
    const stage = p.stages.some((g) => g.id === step.stage) ? step.stage : p.stages[0].id;
    return { ...p, steps: insert(p.steps, { ...step, stage }, index) };
  });

export const editStep = <D extends FlowDoc>(doc: D, id: string, patch: Partial<Omit<FlowStep, "id" | "stage" | "after">>): D =>
  withPlan(doc, (p) => mapStep(p, id, (s) => ({ ...s, ...patch })));

/** Moves a step to a place in a stage (its index there once it has moved). */
export const moveStep = <D extends FlowDoc>(doc: D, id: string, stage: string, index: number): D =>
  withPlan(doc, (p) => {
    const step = p.steps.find((s) => s.id === id);
    if (!step || !p.stages.some((g) => g.id === stage)) return p;
    return { ...p, steps: insert(p.steps.filter((s) => s.id !== id), { ...step, stage }, index) };
  });

export interface RemovedStep {
  step: FlowStep;
  index: number;
  /** the steps that waited for it */
  waiting: string[];
  state?: FlowStepState;
}

export function removeStep<D extends FlowDoc>(doc: D, id: string): { doc: D; removed: RemovedStep | null } {
  const plan = planOf(doc);
  const step = plan.steps.find((s) => s.id === id);
  if (!step) return { doc, removed: null };
  const waiting = plan.steps.filter((s) => s.after?.includes(id)).map((s) => s.id);
  const { [id]: state, ...states } = doc.steps;
  const steps = plan.steps.filter((s) => s.id !== id).map((s) => (s.after?.includes(id) ? { ...s, after: s.after.filter((a) => a !== id) } : s));
  return { doc: { ...doc, plan: { ...plan, steps }, steps: states }, removed: { step, index: placeOf(plan, id)!.index, waiting, state } };
}

/** `to` waits for `from`; unchanged when that isn't possible. */
export const connect = <D extends FlowDoc>(doc: D, from: string, to: string): D =>
  canConnect(planOf(doc), from, to) ? withPlan(doc, (p) => mapStep(p, to, (s) => ({ ...s, after: [...(s.after ?? []), from] }))) : doc;
export const disconnect = <D extends FlowDoc>(doc: D, from: string, to: string): D =>
  withPlan(doc, (p) => mapStep(p, to, (s) => ({ ...s, after: s.after?.filter((a) => a !== from) })));

/** Undo for removeStep: its place, its progress and its connections (those that still fit). */
export function restoreStep<D extends FlowDoc>(doc: D, r: RemovedStep): D {
  const { after = [], ...step } = r.step;
  let out = addStep(doc, step, r.index);
  for (const a of after) out = connect(out, a, step.id);
  for (const w of r.waiting) out = connect(out, step.id, w);
  return r.state ? { ...out, steps: { ...out.steps, [step.id]: r.state } } : out;
}

export const addStage = <D extends FlowDoc>(doc: D, stage: FlowStage): D => withPlan(doc, (p) => ({ ...p, stages: [...p.stages, stage] }));
export const editStage = <D extends FlowDoc>(doc: D, id: string, patch: Partial<Omit<FlowStage, "id">>): D =>
  withPlan(doc, (p) => ({ ...p, stages: p.stages.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
/** Only an empty stage goes, and never the last one. */
export const removeStage = <D extends FlowDoc>(doc: D, id: string): D =>
  withPlan(doc, (p) => (p.stages.length < 2 || p.steps.some((s) => s.stage === id) ? p : { ...p, stages: p.stages.filter((s) => s.id !== id) }));

/** Replaces the whole plan (undefined: back to the default). Progress stays, matched by step id. */
export const setPlan = <D extends FlowDoc>(doc: D, plan: FlowPlan | undefined): D => ({ ...doc, plan });

/** A flow's plan as a template: its fixed dates belong to that one event, so they're left out. */
export const asTemplate = (plan: FlowPlan): FlowPlan => ({ ...plan, steps: plan.steps.map((s) => (s.due && "on" in s.due ? { ...s, due: undefined } : s)) });

/** Standard steps this flow no longer has, offered when adding one. */
export const missingStandard = (plan: FlowPlan, standard: FlowPlan = WEDDING_PLAN) => standard.steps.filter((s) => !plan.steps.some((x) => x.id === s.id));

/** Saves part of a step's progress; the first person to touch the flow becomes its owner. */
export const setStep = <D extends FlowDoc>(doc: D, id: string, patch: Partial<FlowStepState>, by?: string): D => ({
  ...doc,
  owner: doc.owner ?? (by || undefined),
  steps: { ...doc.steps, [id]: { ...doc.steps[id], ...patch } },
});
export const markDone = <D extends FlowDoc>(doc: D, id: string, by: string, note?: string, at = new Date().toISOString()): D =>
  setStep(doc, id, { done: true, by, at, note, snoozeUntil: undefined, reason: undefined }, by);
export const reopenStep = <D extends FlowDoc>(doc: D, id: string): D => setStep(doc, id, { done: false, by: undefined, at: undefined, note: undefined });
export const snoozeStep = <D extends FlowDoc>(doc: D, id: string, until: string, reason: string, by: string): D =>
  setStep(doc, id, { snoozeUntil: until || undefined, reason: reason || undefined }, by);
