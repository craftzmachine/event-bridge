// Event Flow's own data. Nothing here knows about Event Bridge: a host hands over sources and signals (see host.ts).

/** When a stage's steps open: any time before the event, from its first day, or after its last. */
export type StageWhen = "before" | "day" | "after";

export interface FlowStage {
  id: string;
  label: string;
  when: StageWhen;
}

/**
 * When a step is due: a fixed date, or days counted from the booking, the event's first day or its last (negative:
 * before). `auto` lets the host's own date (a payment milestone, say) win until someone edits the rule.
 */
export type DueRule = { on: string } | { from: "booked" | "start" | "end"; days: number; auto?: boolean };

export interface FlowStep {
  id: string;
  /** FlowStage id */
  stage: string;
  title: string;
  /** one line on why it matters */
  why?: string;
  notes?: string;
  assignee?: string;
  optional?: boolean;
  due?: DueRule;
  /** ids of the steps this one waits for */
  after?: string[];
}

/** The steps, in order. A stage's column is its steps in this order. */
export interface FlowPlan {
  stages: FlowStage[];
  steps: FlowStep[];
}

/** One step's progress, kept apart from the plan so a plan can be changed or replaced without losing it. */
export interface FlowStepState {
  done?: boolean;
  by?: string;
  at?: string;
  /** "I can't do this yet": not asked for until this date (YYYY-MM-DD), with the reason */
  snoozeUntil?: string;
  reason?: string;
  /** what was said when it was finished: "Kept 300", "Written off: …" */
  note?: string;
}

/** A flow as saved. Without a plan it follows its default one. */
export interface FlowDoc {
  /** whose flow it is (an account); unset = nobody's yet, so it shows under Mine for everyone */
  owner?: string;
  /** a colleague covering on the day */
  cover?: string;
  plan?: FlowPlan;
  steps: Record<string, FlowStepState>;
}

/** YYYY-MM-DD each; start and end are "" while the event isn't dated. */
export interface FlowDates {
  booked: string;
  start: string;
  end: string;
}

/** What a host knows about the steps, by step id. */
export interface FlowSignals {
  autoDone?: Record<string, boolean | undefined>;
  /** what must be fixed before a step can be finished, in plain words */
  blockers?: Record<string, string[] | undefined>;
  due?: Record<string, string | undefined>;
  /** what keeps the flow open even when every step is done; `stepId` is the standard step that settles it */
  closeBlockers?: { text: string; stepId: string }[];
}

export type StepStatus = "done" | "missed" | "snoozed" | "waiting" | "open" | "later";

export interface StepView extends FlowStep {
  status: StepStatus;
  /** resolved YYYY-MM-DD, or "" */
  dueOn: string;
  /** days past due (0 when not late) */
  late: number;
  blockers: string[];
  /** ticked by the host from its data, not by a person */
  auto: boolean;
  /** the unfinished steps it waits for */
  waitsFor: FlowStep[];
  state: FlowStepState;
}

export interface FlowView {
  stages: FlowStage[];
  /** in stage order, then plan order */
  steps: StepView[];
  /** the one thing to do now */
  now: StepView | null;
  /** the stage the flow is in; null once closed */
  stage: FlowStage | null;
  closed: boolean;
  /** steps done or missed */
  finished: number;
  /** set only when every step is finished but the flow can't close yet */
  closeBlockers: { text: string; stepId: string }[];
}

/** A reusable plan. Built-in ones can't be deleted. */
export interface FlowTemplate {
  id: string;
  name: string;
  plan: FlowPlan;
  builtIn?: boolean;
}

/** A flow that belongs to no host record: it lives in the module's own storage. */
export interface SoloFlow {
  id: string;
  name: string;
  place: string;
  start: string;
  end: string;
  doc: FlowDoc;
  createdAt: string;
  updatedAt: string;
}
