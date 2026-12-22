// What Event Bridge can see about a wedding's steps, handed to Event Flow by step id: which are already done
// (payments, a sent questionnaire, the day's sign-offs), what blocks one, the dates only the payment plan knows, and
// what keeps the wedding open however its steps were rearranged.
import type { Brand, Proposal } from "../../types";
import type { FlowDates, FlowSignals } from "../../eventflow";
import { eventDates } from "../../lib/proposal";
import { proposalStatus } from "../../lib/status";
import { formatINR, todayISO } from "../../lib/format";
import { schedule } from "../../lib/payments";
import { dealGaps, flowFunctions, flowOf, openIssues, unpricedAddOns } from "./wedding";

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
};

/** Booked the day it was accepted, else when it was created; the event runs from its first date to its last. */
export function flowDates(p: Proposal): FlowDates {
  const dates = eventDates(p);
  return { booked: (proposalStatus(p) === "accepted" && p.statusAt ? p.statusAt : p.createdAt).slice(0, 10), start: dates[0] ?? "", end: dates[dates.length - 1] ?? "" };
}

export function flowSignals(p: Proposal, brand: Brand, today = todayISO()): FlowSignals {
  const flow = flowOf(p);
  const { booked, start, end } = flowDates(p);
  const pay = schedule(p, brand, today);
  const paidUp = pay.total > 0 && pay.balance <= 0.5;
  const soon = shift(booked, 7);
  const monthBefore = start ? shift(start, -30) : soon;
  const open = openIssues(p).length;
  const openText = `${open} problem${open === 1 ? " is" : "s are"} still open.`;
  return {
    autoDone: {
      booking: pay.milestones[0] ? pay.milestones[0].state === "paid" : paidUp,
      questionnaire: (p.questionnaires?.length ?? 0) > 0,
      balance: paidUp,
      day: flowFunctions(p).every((f) => flow.signoffs[f.id]),
      "collect-rest": paidUp,
      // nothing went wrong on the day: nothing to follow up
      issues: flow.issues.length ? open === 0 : !!end && today > end,
    },
    blockers: {
      "check-deal": dealGaps(p),
      "tell-team": flow.promises?.trim() ? [] : ['Answer "Anything you promised that isn\'t written here?" first. "Nothing extra" is fine.'],
      "final-bill": unpricedAddOns(p).map((l) => `"${l.name}" was added on the day without a rate. Add the rate, or a note saying it's as per actuals.`),
      issues: open ? [openText] : [],
    },
    due: {
      questionnaire: monthBefore < soon ? monthBefore : soon,
      balance: pay.milestones.length > 1 ? pay.milestones[pay.milestones.length - 1].due : start ? shift(start, -(brand.balanceDueDays ?? 7)) : "",
    },
    closeBlockers: [
      ...(!paidUp && !flow.steps["collect-rest"]?.done ? [{ text: pay.total > 0 ? `${formatINR(pay.balance)} is still to be collected.` : "Nothing has been billed yet.", stepId: "collect-rest" }] : []),
      ...(open ? [{ text: openText, stepId: "issues" }] : []),
    ],
  };
}
