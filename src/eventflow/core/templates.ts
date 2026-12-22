// The plans a flow can start from. The wedding plan's step ids are fixed: hosts key their signals and action screens
// on them, and flows saved before plans existed hold their progress under them.
import type { FlowPlan, FlowStage, FlowTemplate } from "./types";

const STAGES: FlowStage[] = [
  { id: "handover", label: "Hand over", when: "before" },
  { id: "ready", label: "Get ready", when: "before" },
  { id: "day", label: "On the day", when: "day" },
  { id: "wrapup", label: "Wrap up", when: "after" },
];

export const WEDDING_PLAN: FlowPlan = {
  stages: STAGES,
  steps: [
    { id: "check-deal", stage: "handover", title: "Check the deal", why: "Ops plans from these details, so a wrong date or a missing phone number causes trouble later.", due: { from: "booked", days: 2 } },
    { id: "booking", stage: "handover", title: "Record the booking payment", why: "Nothing is booked until the advance is in.", due: { from: "booked", days: 3 } },
    { id: "tell-team", stage: "handover", title: "Tell the team", why: "Promises that aren't written down are the most common cause of trouble on the day.", due: { from: "booked", days: 2 } },
    { id: "hello", stage: "handover", title: "Say hello to the client", why: "The family should know what happens next and who to call.", due: { from: "booked", days: 2 } },
    { id: "questionnaire", stage: "ready", title: "Send the questionnaire", why: "The family's answers tell ops what they really want.", due: { from: "booked", days: 7, auto: true } },
    { id: "guest-count", stage: "ready", title: "Confirm the guest count", why: "Food, chairs and the bill all follow the number of guests.", due: { from: "start", days: -7 } },
    { id: "balance", stage: "ready", title: "Collect the balance", why: "The balance is due before the event, not after.", due: { from: "start", days: -7, auto: true } },
    { id: "final-check", stage: "ready", title: "Final check with the client", why: "A short call three days before catches last-minute changes.", due: { from: "start", days: -3 } },
    { id: "day", stage: "day", title: "Be there for the family", why: "Record anything they ask for, anything that goes wrong, and their sign-off.", due: { from: "start", days: 0 } },
    { id: "final-bill", stage: "wrapup", title: "Send the final bill", why: "Add-ons from the day must reach the bill.", due: { from: "end", days: 1 } },
    { id: "collect-rest", stage: "wrapup", title: "Collect the rest", why: "The event isn't closed while money is still owed.", due: { from: "end", days: 7 } },
    { id: "issues", stage: "wrapup", title: "Follow up on problems", why: "Every problem from the day gets an answer.", due: { from: "end", days: 7 } },
    { id: "review", stage: "wrapup", title: "Say thank you and ask for a review", why: "Happy families bring the next weddings.", due: { from: "end", days: 3 } },
    { id: "referral", stage: "wrapup", title: "Ask about referrals", why: "A friend getting married is the easiest booking there is.", due: { from: "end", days: 14 }, optional: true },
  ],
};

const GENERAL_PLAN: FlowPlan = {
  stages: [{ id: "plan", label: "Plan", when: "before" }, ...STAGES.slice(1)],
  steps: [
    { id: "g-brief", stage: "plan", title: "Agree the brief", due: { from: "booked", days: 2 } },
    { id: "g-venue", stage: "plan", title: "Confirm the venue", due: { from: "booked", days: 7 }, after: ["g-brief"] },
    { id: "g-vendors", stage: "plan", title: "Book the vendors", due: { from: "start", days: -21 }, after: ["g-venue"] },
    { id: "g-guests", stage: "ready", title: "Confirm the guest count", due: { from: "start", days: -7 } },
    { id: "g-run", stage: "ready", title: "Share the plan with everyone", due: { from: "start", days: -3 }, after: ["g-vendors", "g-guests"] },
    { id: "g-day", stage: "day", title: "Run the event", due: { from: "start", days: 0 } },
    { id: "g-pay", stage: "wrapup", title: "Settle the bills", due: { from: "end", days: 7 } },
    { id: "g-thanks", stage: "wrapup", title: "Say thank you", due: { from: "end", days: 3 } },
  ],
};

export const BUILT_IN: FlowTemplate[] = [
  { id: "general", name: "Simple event", plan: GENERAL_PLAN, builtIn: true },
  { id: "wedding", name: "Wedding, booking to thank-you", plan: WEDDING_PLAN, builtIn: true },
  { id: "empty", name: "Empty flow", plan: { stages: STAGES, steps: [] }, builtIn: true },
];
