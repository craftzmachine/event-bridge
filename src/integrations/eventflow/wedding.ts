// What Event Flow means for a wedding: the rules that need a Proposal. Add-ons from the day, problems, sign-offs and
// payments; the prepared messages; and the figures the Dashboard shows. The flow itself (steps, order, connections,
// what's due) is src/eventflow, which never sees a Proposal. Pure, so it's tested in Node.
// Internal: nothing here reaches a client output (pageSnapshot/portalSnapshot pick their own fields).
import type { Brand, EventFlow, FlowIssue, FlowIssueKind, FlowSignoff, Line, Payment, PaymentMethod, Proposal } from "../../types";
import { compareViews, isMine, viewOf, type FlowDoc, type FlowView, type StepView } from "../../eventflow";
import { eventDates } from "../../lib/proposal";
import { functionsOf } from "../../lib/functions";
import { eventsFor } from "../../lib/events";
import { proposalStatus } from "../../lib/status";
import { formatDate, formatDates, formatINR, todayISO } from "../../lib/format";
import { nextReceiptNo, schedule } from "../../lib/payments";
import { flowDates, flowSignals } from "./signals";

export const ISSUE_KINDS: { id: FlowIssueKind; label: string }[] = [
  { id: "late-vendor", label: "A vendor is late" },
  { id: "missing", label: "Something is missing" },
  { id: "unhappy", label: "The client is unhappy" },
  { id: "other", label: "Something else" },
];

const rid = () => Math.random().toString(36).slice(2, 10);

/** The saved flow, cleaned (older proposals have none, and no plan: they follow the standard steps). */
export function flowOf(p: Pick<Proposal, "flow">): EventFlow {
  const f = p.flow;
  return {
    owner: typeof f?.owner === "string" && f.owner ? f.owner : undefined,
    cover: typeof f?.cover === "string" && f.cover ? f.cover : undefined,
    plan: f?.plan,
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

/** Where the wedding's flow stands today. */
export const weddingView = (p: Proposal, brand: Brand, today = todayISO()): FlowView => viewOf(flowOf(p), flowDates(p), flowSignals(p, brand, today), today);

// ---- changes (each returns the proposal with the change made) -------------------------------------------------

const withFlow = (p: Proposal, change: (f: EventFlow) => Partial<EventFlow>): Proposal => {
  const f = flowOf(p);
  return { ...p, flow: { ...f, ...change(f) } };
};

/** A change Event Flow made to its own part of the proposal; the wedding's part (promises, problems…) stays. */
export const editFlow = (p: Proposal, fn: (doc: FlowDoc) => FlowDoc): Proposal => withFlow(p, (f) => fn(f));

export const setPromises = (p: Proposal, text: string) => withFlow(p, () => ({ promises: text }));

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

// ---- the Dashboard --------------------------------------------------------------------------------------------

export interface FlowRow {
  p: Proposal;
  view: FlowView;
  now: StepView | null;
  today: boolean;
}

/** The weddings on Event Flow: accepted or dated proposals that aren't lost. */
export const onFlow = (list: Proposal[], today = todayISO()) => eventsFor(list, "all", today).filter((p) => proposalStatus(p) !== "lost");

/** This account's weddings (its own, the ones it covers, and nobody's), most pressing first. */
export function flowRows(list: Proposal[], brand: Brand, account: string, today = todayISO()): FlowRow[] {
  return onFlow(list, today)
    .filter((p) => isMine(p.flow, account))
    .map((p) => {
      const view = weddingView(p, brand, today);
      return { p, view, now: view.now, today: eventDates(p).includes(today) };
    })
    .sort(compareViews);
}

/** The Dashboard's line: open steps due by today across the user's weddings, and weddings happening today. */
export function flowSummary(list: Proposal[], brand: Brand, account: string, today = todayISO()) {
  const rows = flowRows(list, brand, account, today).filter((r) => !r.view.closed);
  const due = rows.filter((r) => r.now && r.now.dueOn && r.now.dueOn <= today);
  return { due: due.length, late: rows.filter((r) => r.now && r.now.late > 0).length, today: rows.filter((r) => r.today), first: due[0] ?? null };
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
