// Event Flow: the salesperson's guided path for one wedding, from deal won to closed. Fixed steps in five stages;
// each step is open, done, snoozed, missed or not yet open, worked out from the date and from real data (payments,
// questionnaires, sign-offs), so the person only confirms what the app can't see. Pure, so it's tested in Node.
// Internal: nothing here reaches a client output (pageSnapshot/portalSnapshot pick their own fields).
import type { Brand, EventFlow, FlowIssue, FlowIssueKind, FlowSignoff, FlowStepState, Line, Payment, PaymentMethod, Proposal } from "../types";
import { eventDates } from "./proposal";
import { functionsOf } from "./functions";
import { eventsFor } from "./events";
import { proposalStatus } from "./status";
import { formatDate, formatDates, formatINR, todayISO } from "./format";
import { nextReceiptNo, schedule } from "./payments";

export type FlowStage = "handover" | "ready" | "day" | "wrapup" | "closed";
export const STAGES: { id: FlowStage; label: string }[] = [
  { id: "handover", label: "Hand over" },
  { id: "ready", label: "Get ready" },
  { id: "day", label: "On the day" },
  { id: "wrapup", label: "Wrap up" },
  { id: "closed", label: "Closed" },
];

export type StepId =
  | "check-deal"
  | "booking"
  | "tell-team"
  | "hello"
  | "questionnaire"
  | "guest-count"
  | "balance"
  | "final-check"
  | "day"
  | "final-bill"
  | "collect-rest"
  | "issues"
  | "review"
  | "referral";

interface StepDef {
  id: StepId;
  stage: Exclude<FlowStage, "closed">;
  title: string;
  /** one line on why it matters */
  why: string;
  /** may be skipped with one tap */
  optional?: boolean;
}

export const STEPS: StepDef[] = [
  { id: "check-deal", stage: "handover", title: "Check the deal", why: "Ops plans from these details, so a wrong date or a missing phone number causes trouble later." },
  { id: "booking", stage: "handover", title: "Record the booking payment", why: "Nothing is booked until the advance is in." },
  { id: "tell-team", stage: "handover", title: "Tell the team", why: "Promises that aren't written down are the most common cause of trouble on the day." },
  { id: "hello", stage: "handover", title: "Say hello to the client", why: "The family should know what happens next and who to call." },
  { id: "questionnaire", stage: "ready", title: "Send the questionnaire", why: "The family's answers tell ops what they really want." },
  { id: "guest-count", stage: "ready", title: "Confirm the guest count", why: "Food, chairs and the bill all follow the number of guests." },
  { id: "balance", stage: "ready", title: "Collect the balance", why: "The balance is due before the event, not after." },
  { id: "final-check", stage: "ready", title: "Final check with the client", why: "A short call three days before catches last-minute changes." },
  { id: "day", stage: "day", title: "Be there for the family", why: "Record anything they ask for, anything that goes wrong, and their sign-off." },
  { id: "final-bill", stage: "wrapup", title: "Send the final bill", why: "Add-ons from the day must reach the bill." },
  { id: "collect-rest", stage: "wrapup", title: "Collect the rest", why: "The event isn't closed while money is still owed." },
  { id: "issues", stage: "wrapup", title: "Follow up on problems", why: "Every problem from the day gets an answer." },
  { id: "review", stage: "wrapup", title: "Say thank you and ask for a review", why: "Happy families bring the next weddings." },
  { id: "referral", stage: "wrapup", title: "Ask about referrals", why: "A friend getting married is the easiest booking there is.", optional: true },
];

export type StepStatus = "done" | "missed" | "snoozed" | "open" | "later";

export interface FlowStep extends StepDef {
  status: StepStatus;
  /** YYYY-MM-DD, or "" when it can't be dated */
  due: string;
  /** days past due (0 when not late) */
  late: number;
  /** what must be fixed before it can be marked done */
  blockers: string[];
  /** ticked by the app from data, not by a person */
  auto: boolean;
  state: FlowStepState;
}

export const ISSUE_KINDS: { id: FlowIssueKind; label: string }[] = [
  { id: "late-vendor", label: "A vendor is late" },
  { id: "missing", label: "Something is missing" },
  { id: "unhappy", label: "The client is unhappy" },
  { id: "other", label: "Something else" },
];

const rid = () => Math.random().toString(36).slice(2, 10);
const dayNo = (iso: string) => Math.round(new Date(`${iso}T00:00:00`).getTime() / 86_400_000);
export const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
};
const minDate = (a: string, b: string) => (!a ? b : !b ? a : a < b ? a : b);

/** The saved flow, cleaned (older proposals have none). */
export function flowOf(p: Pick<Proposal, "flow">): EventFlow {
  const f = p.flow;
  return {
    owner: typeof f?.owner === "string" && f.owner ? f.owner : undefined,
    cover: typeof f?.cover === "string" && f.cover ? f.cover : undefined,
    steps: f?.steps && typeof f.steps === "object" ? f.steps : {},
    promises: typeof f?.promises === "string" ? f.promises : undefined,
    issues: Array.isArray(f?.issues) ? f.issues.filter((i) => i && typeof i.id === "string") : [],
    signoffs: f?.signoffs && typeof f.signoffs === "object" ? f.signoffs : {},
  };
}

/** The proposal's function ids, or [""] when it has none. */
export const flowFunctions = (p: Proposal) => {
  const fns = functionsOf(p);
  return fns.length ? fns : [{ id: "", label: "The event", date: eventDates(p)[0] ?? "" }];
};

/** The day the deal was won: when it was accepted, else when it was created. */
export const bookedOn = (p: Proposal) => (proposalStatus(p) === "accepted" && p.statusAt ? p.statusAt : p.createdAt).slice(0, 10);

/** Add-ons agreed on the day (optionally one date's). */
export const addOnsOf = (p: Proposal, date?: string): Line[] => p.lines.filter((l) => l.addedOn && (!date || l.addedOn === date));
/** Add-ons with no rate and no reason: the final bill can't go out with them. */
export const unpricedAddOns = (p: Proposal): Line[] => addOnsOf(p).filter((l) => l.rate === null && !l.notes.trim());
export const openIssues = (p: Proposal): FlowIssue[] => flowOf(p).issues.filter((i) => !i.outcome);

/** What's wrong with the deal's basics, in plain words. */
export function dealGaps(p: Proposal): string[] {
  const out: string[] = [];
  if (!eventDates(p).length) out.push("There's no event date.");
  if (!p.client.contact.trim()) out.push("There's no phone number for the client.");
  if (!p.client.guests) out.push("The guest count isn't set.");
  return out;
}

/** Every step with its status, due date and blockers. */
export function stepsFor(p: Proposal, brand: Brand, today = todayISO()): FlowStep[] {
  const flow = flowOf(p);
  const dates = eventDates(p);
  const first = dates[0] ?? "";
  const last = dates[dates.length - 1] ?? "";
  const booked = bookedOn(p);
  const pay = schedule(p, brand, today);
  const paidUp = pay.total > 0 && pay.balance <= 0.5;
  const bookingPaid = pay.milestones[0] ? pay.milestones[0].state === "paid" : paidUp;
  const balanceDue = pay.milestones.length > 1 ? pay.milestones[pay.milestones.length - 1].due : first ? addDays(first, -(brand.balanceDueDays ?? 7)) : "";
  const fns = flowFunctions(p);
  const allSigned = fns.every((f) => flow.signoffs[f.id]);
  const issues = flow.issues;

  const due: Record<StepId, string> = {
    "check-deal": addDays(booked, 2),
    booking: addDays(booked, 3),
    "tell-team": addDays(booked, 2),
    hello: addDays(booked, 2),
    questionnaire: first ? minDate(addDays(first, -30), addDays(booked, 7)) : addDays(booked, 7),
    "guest-count": first ? addDays(first, -7) : "",
    balance: balanceDue,
    "final-check": first ? addDays(first, -3) : "",
    day: first,
    "final-bill": last ? addDays(last, 1) : "",
    "collect-rest": last ? addDays(last, 7) : "",
    issues: last ? addDays(last, 7) : "",
    review: last ? addDays(last, 3) : "",
    referral: last ? addDays(last, 14) : "",
  };
  const autoDone: Partial<Record<StepId, boolean>> = {
    booking: bookingPaid,
    questionnaire: (p.questionnaires?.length ?? 0) > 0,
    balance: paidUp,
    day: allSigned,
    "collect-rest": paidUp,
    issues: issues.length > 0 && issues.every((i) => i.outcome),
  };
  const blockers: Partial<Record<StepId, string[]>> = {
    "check-deal": dealGaps(p),
    "tell-team": flow.promises?.trim() ? [] : ["Answer \"Anything you promised that isn't written here?\" first. \"Nothing extra\" is fine."],
    "final-bill": unpricedAddOns(p).map((l) => `"${l.name}" was added on the day without a rate. Add the rate, or a note saying it's as per actuals.`),
    issues: openIssues(p).length ? [`${openIssues(p).length} problem${openIssues(p).length === 1 ? " is" : "s are"} still open.`] : [],
  };

  const started = !!first && today >= first;
  const after = !!last && today > last;
  return STEPS.map((d) => {
    const state = flow.steps[d.id] ?? {};
    const auto = !!autoDone[d.id];
    let status: StepStatus;
    if (auto || state.done) status = "done";
    // nothing happened on the day to follow up
    else if (d.id === "issues" && after && issues.length === 0) status = "done";
    else if (d.stage === "day") status = started ? "open" : "later";
    else if (d.stage === "wrapup") status = after ? "open" : "later";
    // before-the-event steps no one did by the day: shown as missed, no longer asked for
    else status = started ? "missed" : "open";
    if (status === "open" && state.snoozeUntil && state.snoozeUntil > today) status = "snoozed";
    const dueOn = due[d.id];
    const late = (status === "open" || status === "snoozed") && dueOn && dueOn < today ? dayNo(today) - dayNo(dueOn) : 0;
    return { ...d, status, due: dueOn, late, blockers: blockers[d.id] ?? [], auto: auto || (d.id === "issues" && status === "done" && !state.done), state };
  });
}

/** The one thing to do now: the first open step (null when nothing is open today). */
export const nowStep = (steps: FlowStep[]) => steps.find((s) => s.status === "open") ?? null;

/** The next two steps after Now that aren't done. */
export function comingUp(steps: FlowStep[]): FlowStep[] {
  const now = nowStep(steps);
  return steps.filter((s) => s !== now && (s.status === "open" || s.status === "later" || s.status === "snoozed")).slice(0, 2);
}

/** Closed once every step is done (or missed, before the day). */
export const isClosed = (steps: FlowStep[]) => steps.every((s) => s.status === "done" || s.status === "missed");

/** Where the wedding is: closed, or the stage of its Now step (else its first unfinished one). */
export function stageOf(steps: FlowStep[]): FlowStage {
  if (isClosed(steps)) return "closed";
  return (nowStep(steps) ?? steps.find((s) => s.status !== "done" && s.status !== "missed"))!.stage;
}

// ---- changes (each returns the proposal with the change made) -------------------------------------------------

const withFlow = (p: Proposal, change: (f: EventFlow) => Partial<EventFlow>): Proposal => {
  const f = flowOf(p);
  return { ...p, flow: { ...f, ...change(f) } };
};

/** Saves part of a step's state; the first person to touch the flow becomes its owner. */
export function setStep(p: Proposal, id: StepId, patch: Partial<FlowStepState>, by?: string): Proposal {
  return withFlow(p, (f) => ({ owner: f.owner ?? by, steps: { ...f.steps, [id]: { ...f.steps[id], ...patch } } }));
}
export const markDone = (p: Proposal, id: StepId, by: string, note?: string, at = new Date().toISOString()) =>
  setStep(p, id, { done: true, by, at, note, snoozeUntil: undefined, reason: undefined }, by);
export const reopenStep = (p: Proposal, id: StepId) => setStep(p, id, { done: false, by: undefined, at: undefined, note: undefined });
export const snoozeStep = (p: Proposal, id: StepId, until: string, reason: string, by: string) => setStep(p, id, { snoozeUntil: until, reason }, by);

export const setPromises = (p: Proposal, text: string) => withFlow(p, () => ({ promises: text }));
export const setOwner = (p: Proposal, owner: string) => withFlow(p, () => ({ owner: owner.trim() || undefined }));
export const setCover = (p: Proposal, cover: string) => withFlow(p, () => ({ cover: cover.trim() || undefined }));

export function addIssue(p: Proposal, kind: FlowIssueKind, note: string, fn: string, by: string, at = new Date().toISOString()): { p: Proposal; issue: FlowIssue } {
  const issue: FlowIssue = { id: rid(), kind, note: note.trim(), fn, at, by };
  return { p: withFlow(p, (f) => ({ issues: [...f.issues, issue] })), issue };
}
export const setIssueOutcome = (p: Proposal, id: string, outcome: FlowIssue["outcome"], note: string) =>
  withFlow(p, (f) => ({ issues: f.issues.map((i) => (i.id === id ? { ...i, outcome, outcomeNote: note.trim() } : i)) }));

export function signOff(p: Proposal, fn: string, s: Omit<FlowSignoff, "at">, at = new Date().toISOString()): Proposal {
  return withFlow(p, (f) => ({ signoffs: { ...f.signoffs, [fn]: { ...s, note: s.note.trim(), name: s.name.trim(), at } } }));
}

export interface AddOn {
  name: string;
  category: string;
  unit: string;
  qty: number;
  rate: number | null;
  notes: string;
  fn: string;
  approvedBy: string;
  elementId?: string | null;
}

/** "Client asked for something": a new included line on that function, marked as added today. */
export function addOnLine(p: Proposal, a: AddOn, today = todayISO()): { p: Proposal; line: Line } {
  const line: Line = {
    uid: rid(),
    elementId: a.elementId ?? null,
    name: a.name.trim(),
    category: a.category,
    unit: a.unit || "nos",
    qty: a.qty,
    rate: a.rate,
    notes: a.notes.trim(),
    optional: false,
    upgrades: [],
    fn: a.fn || undefined,
    addedOn: today,
    approvedBy: a.approvedBy.trim(),
  };
  return { p: { ...p, lines: [...p.lines, line] }, line };
}

/** What stops an add-on from being saved, in plain words; [] when it can be. */
export function addOnProblems(a: AddOn): string[] {
  const out: string[] = [];
  if (!a.name.trim()) out.push("Say what they asked for.");
  if (!(a.qty > 0)) out.push("The quantity must be more than 0.");
  if (a.rate === null && !a.notes.trim()) out.push("No rate: write why (for example, \"as per actuals\").");
  if (a.rate !== null && !(a.rate >= 0)) out.push("The rate can't be negative.");
  if (!a.approvedBy.trim()) out.push("Type the name of the person who OK'd it.");
  return out;
}

/** "Got paid": a payment with the next receipt number. */
export function addPayment(p: Proposal, x: { amount: number; date: string; method: PaymentMethod; reference?: string }): { p: Proposal; payment: Payment } {
  const payment: Payment = { id: rid(), date: x.date, amount: x.amount, method: x.method, reference: x.reference?.trim() || "", note: "", receiptNo: nextReceiptNo(p) };
  return { p: { ...p, payments: { plan: p.payments?.plan, received: [...(p.payments?.received ?? []), payment] } }, payment };
}

// ---- the list (#/flow) and the Dashboard ----------------------------------------------------------------------

export type FlowFilter = "mine" | "all" | "today";

export interface FlowRow {
  p: Proposal;
  steps: FlowStep[];
  stage: FlowStage;
  now: FlowStep | null;
  today: boolean;
}

const isToday = (p: Proposal, today: string) => eventDates(p).includes(today);

/**
 * The weddings on Event Flow: accepted or dated proposals that aren't lost. Mine = owned by this account or by nobody
 * yet. Closed ones come last; the rest are ordered by their Now step's date (late first, undated after).
 */
export function flowRows(list: Proposal[], brand: Brand, filter: FlowFilter, account: string, today = todayISO()): FlowRow[] {
  return eventsFor(list, "all", today)
    .filter((p) => proposalStatus(p) !== "lost")
    .filter((p) => (filter === "today" ? isToday(p, today) : filter === "mine" ? !flowOf(p).owner || flowOf(p).owner === account || flowOf(p).cover === account : true))
    .map((p) => {
      const steps = stepsFor(p, brand, today);
      return { p, steps, stage: stageOf(steps), now: nowStep(steps), today: isToday(p, today) };
    })
    .sort((a, b) => {
      const rank = (r: FlowRow) => (r.stage === "closed" ? 2 : r.today ? -1 : r.now ? 0 : 1);
      return rank(a) - rank(b) || (a.now?.due || "9999").localeCompare(b.now?.due || "9999");
    });
}

/** The Dashboard's line: open steps due by today across the user's weddings, and weddings happening today. */
export function flowSummary(list: Proposal[], brand: Brand, account: string, today = todayISO()) {
  const rows = flowRows(list, brand, "mine", account, today).filter((r) => r.stage !== "closed");
  const due = rows.filter((r) => r.now && r.now.due && r.now.due <= today);
  return { due: due.length, late: rows.filter((r) => r.now && r.now.late > 0).length, today: rows.filter((r) => r.today), first: due[0] ?? null };
}

/** "Collect the balance · due Fri 12 Feb" or "· 2 days late" */
export function dueLabel(s: FlowStep, today = todayISO()): string {
  if (s.status === "done") return s.state.at ? `Done ${formatDate(s.state.at.slice(0, 10))}` : "Done";
  if (s.status === "missed") return "Missed";
  if (s.status === "snoozed") return `Snoozed until ${formatDate(s.state.snoozeUntil!)}`;
  if (s.late) return `${s.late} day${s.late === 1 ? "" : "s"} late`;
  if (!s.due) return "";
  if (s.due === today) return "Due today";
  if (s.due === addDays(today, 1)) return "Due tomorrow";
  return `Due ${formatDate(s.due)}`;
}

// ---- prepared messages (WhatsApp only opens; the app never sends) ---------------------------------------------

const hi = (p: Proposal) => `Dear ${p.client.name || "there"},`;
const datesText = (p: Proposal) => (eventDates(p).length ? formatDates(eventDates(p)) : "your celebration");

export function helloMessage(p: Proposal, brand: Brand, today = todayISO()): string {
  const next = schedule(p, brand, today).milestones.find((m) => m.state !== "paid");
  return [
    hi(p),
    `Thank you for choosing ${brand.company} for ${datesText(p)}. We're delighted to be part of it.`,
    next ? `Next payment: ${formatINR(next.amount - next.paid)}${next.due ? ` by ${formatDate(next.due)}` : ""}.` : "",
    `I'll be your contact all the way through, so please message or call me any time.`,
  ].filter(Boolean).join("\n\n");
}

export function balanceMessage(p: Proposal, brand: Brand, amount: number, due: string): string {
  return [hi(p), `A gentle reminder: ${formatINR(amount)} is due${due ? ` by ${formatDate(due)}` : ""} for ${datesText(p)}.`, `Please let me know once it's sent, and I'll share the receipt. Thank you!`, brand.company].join("\n\n");
}

export function receiptMessage(p: Proposal, brand: Brand, pay: Payment): string {
  return [hi(p), `We've received ${formatINR(pay.amount)} on ${formatDate(pay.date)} (receipt ${pay.receiptNo}). Thank you!`, brand.company].join("\n\n");
}

export function thanksMessage(p: Proposal, brand: Brand): string {
  return [
    hi(p),
    `Thank you for letting ${brand.company} be part of ${datesText(p)}. It was a joy.`,
    brand.reviewUrl ? `If you have a minute, a short review would mean a lot to our team:\n${brand.reviewUrl}` : `If you have a minute, a short review would mean a lot to our team.`,
  ].join("\n\n");
}

export function handoverNote(p: Proposal, title: string, promises: string): string {
  return [
    `New booking: ${p.client.name || "Untitled client"} (${p.ref})`,
    `${title || "Occasion"} · ${datesText(p)}${p.client.venue ? ` · ${p.client.venue}` : ""}`,
    p.client.guests ? `${p.client.guests} guests` : "",
    p.client.contact ? `Client: ${p.client.contact}` : "",
    functionsOf(p).length ? `Functions: ${functionsOf(p).map((f) => (f.date ? `${f.label} (${formatDate(f.date)})` : f.label)).join(", ")}` : "",
    p.notes.trim() ? `Notes: ${p.notes.trim()}` : "",
    `Promised during the sale: ${promises.trim() || "nothing extra"}`,
  ].filter(Boolean).join("\n");
}

export function issueMessage(p: Proposal, kind: FlowIssueKind, note: string, fnLabel: string): string {
  return `${ISSUE_KINDS.find((k) => k.id === kind)!.label} at ${p.client.name || "the event"}${fnLabel ? ` (${fnLabel})` : ""}: ${note.trim()}`;
}
