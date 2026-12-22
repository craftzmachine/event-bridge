// Works out where every step stands, from the plan, the dates, what people ticked and what the host can see. Pure.
import type { DueRule, FlowDates, FlowDoc, FlowPlan, FlowSignals, FlowStage, FlowStepState, FlowView, StepStatus, StepView } from "./types";
import { addDays, daysBetween, isDate, shortDate, todayISO } from "./dates";
import { WEDDING_PLAN } from "./templates";

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

function readDue(x: unknown): DueRule | undefined {
  const d = x as { on?: unknown; from?: unknown; days?: unknown; auto?: unknown } | undefined;
  if (!d || typeof d !== "object") return undefined;
  if (isDate(d.on)) return { on: d.on };
  if ((d.from === "booked" || d.from === "start" || d.from === "end") && Number.isFinite(d.days)) return { from: d.from, days: Math.round(d.days as number), ...(d.auto ? { auto: true } : {}) };
  return undefined;
}

/** Drops ids that repeat or aren't strings. */
const unique = <T extends { id: string }>(list: T[]): T[] => {
  const seen = new Set<string>();
  return list.filter((x) => x && typeof x.id === "string" && !!x.id && !seen.has(x.id) && !!seen.add(x.id));
};

/** A saved or imported plan, cleaned; null when it isn't one. Steps in unknown stages move to the first. */
export function readPlan(x: unknown): FlowPlan | null {
  const p = x as Partial<FlowPlan> | undefined;
  if (!p || typeof p !== "object" || !Array.isArray(p.stages) || !Array.isArray(p.steps)) return null;
  const stages: FlowStage[] = unique(p.stages).map((s) => ({ id: s.id, label: str(s.label) ?? "Stage", when: s.when === "day" || s.when === "after" ? s.when : "before" }));
  if (!stages.length) return null;
  const raw = unique(p.steps);
  const plan: FlowPlan = {
    stages,
    steps: raw.map((s) => ({
      id: s.id,
      stage: stages.some((g) => g.id === s.stage) ? s.stage : stages[0].id,
      title: typeof s.title === "string" ? s.title : "",
      why: str(s.why),
      notes: str(s.notes),
      assignee: str(s.assignee),
      optional: s.optional ? true : undefined,
      due: readDue(s.due),
    })),
  };
  // links are added back one at a time, so a file with a loop in it can't leave steps waiting for each other
  raw.forEach((s, i) => {
    for (const a of Array.isArray(s.after) ? s.after : []) if (canConnect(plan, a, s.id)) plan.steps[i].after = [...(plan.steps[i].after ?? []), a];
  });
  return plan;
}

/** The flow's plan: its own, or the default it follows until it's first changed. */
export const planOf = (doc: Pick<FlowDoc, "plan"> | undefined, fallback: FlowPlan = WEDDING_PLAN): FlowPlan => (doc?.plan && readPlan(doc.plan)) || fallback;

/** Can `to` be made to wait for `from`? Not itself, not twice, and never in a loop. */
export function canConnect(plan: FlowPlan, from: string, to: string): boolean {
  const by = new Map(plan.steps.map((s) => [s.id, s]));
  if (from === to || !by.has(from) || !by.has(to) || by.get(to)!.after?.includes(from)) return false;
  const seen = new Set<string>();
  const leadsBack = (id: string): boolean => id === to || (!seen.has(id) && !!seen.add(id) && (by.get(id)?.after ?? []).some(leadsBack));
  return !leadsBack(from);
}

export function resolveDue(rule: DueRule | undefined, dates: FlowDates, hostDue?: string): string {
  if (!rule) return "";
  if ("on" in rule) return rule.on;
  if (rule.auto && hostDue !== undefined) return hostDue;
  const base = dates[rule.from];
  return base ? addDays(base, rule.days) : "";
}

const settled = (s: StepStatus) => s === "done" || s === "missed";

export function viewOf(doc: FlowDoc, dates: FlowDates, signals: FlowSignals = {}, today = todayISO()): FlowView {
  const plan = planOf(doc);
  const started = !!dates.start && today >= dates.start;
  const end = dates.end || dates.start;
  const over = !!end && today > end;
  const steps: StepView[] = plan.stages.flatMap((stage) =>
    plan.steps
      .filter((s) => s.stage === stage.id)
      .map((s) => {
        const state: FlowStepState = doc.steps?.[s.id] ?? {};
        const auto = !!signals.autoDone?.[s.id];
        let status: StepStatus;
        if (auto || state.done) status = "done";
        else if (stage.when === "day") status = started ? "open" : "later";
        else if (stage.when === "after") status = over ? "open" : "later";
        // before-the-event steps no one did by the day: shown as missed, no longer asked for
        else status = started ? "missed" : "open";
        if (status === "open" && state.snoozeUntil && state.snoozeUntil > today) status = "snoozed";
        return { ...s, status, dueOn: resolveDue(s.due, dates, signals.due?.[s.id]), late: 0, blockers: signals.blockers?.[s.id] ?? [], auto, waitsFor: [], state };
      }),
  );
  const by = new Map(steps.map((s) => [s.id, s]));
  for (const s of steps) {
    s.waitsFor = settled(s.status) ? [] : (s.after ?? []).map((id) => by.get(id)).filter((x): x is StepView => !!x && !settled(x.status));
  }
  for (const s of steps) {
    if (s.status === "open" && s.waitsFor.length) s.status = "waiting";
    if ((s.status === "open" || s.status === "snoozed" || s.status === "waiting") && s.dueOn && s.dueOn < today) s.late = daysBetween(s.dueOn, today);
  }
  const finished = steps.filter((s) => settled(s.status)).length;
  const allDone = steps.length > 0 && finished === steps.length;
  const closeBlockers = allDone ? (signals.closeBlockers ?? []) : [];
  const closed = allDone && closeBlockers.length === 0;
  const now = steps.find((s) => s.status === "open") ?? null;
  const at = now ?? steps.find((s) => !settled(s.status));
  const stage = closed ? null : (plan.stages.find((g) => g.id === at?.stage) ?? plan.stages[allDone ? plan.stages.length - 1 : 0]);
  return { stages: plan.stages, steps, now, stage, closed, finished, closeBlockers };
}

/** "Due tomorrow", "2 days late", "Done Sun 14 Feb": a step's standing in a few words. */
export function dueLabel(s: StepView, today = todayISO()): string {
  if (s.status === "done") return s.state.at ? `Done ${shortDate(todayISO(new Date(s.state.at)), today)}` : "Done";
  if (s.status === "missed") return "Missed";
  if (s.status === "snoozed") return `Put off until ${shortDate(s.state.snoozeUntil!, today)}`;
  if (s.late) return `${s.late} day${s.late === 1 ? "" : "s"} late`;
  if (!s.dueOn) return "";
  if (s.dueOn === today) return "Due today";
  if (s.dueOn === addDays(today, 1)) return "Due tomorrow";
  return `Due ${shortDate(s.dueOn, today)}`;
}

/** Owned by this account, covered by it, or not picked up by anyone yet. */
export const isMine = (doc: FlowDoc | undefined, account: string) => !doc?.owner || doc.owner === account || doc.cover === account;

/** List order: today's events, then by the next step's date (late first), then quiet ones, then closed. */
export function compareViews(a: { view: FlowView; today: boolean }, b: { view: FlowView; today: boolean }): number {
  const rank = (r: typeof a) => (r.view.closed ? 2 : r.today ? -1 : r.view.now ? 0 : 1);
  return rank(a) - rank(b) || (a.view.now?.dueOn || "9999").localeCompare(b.view.now?.dueOn || "9999");
}
