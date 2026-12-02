// "Try with a sample wedding": one realistic Kerala Hindu wedding (Haldi, Wedding, Reception) with guests and replies,
// payments, a checklist, floor plans seated with autoSeat, an RSVP card, two enquiries, four vendors, a few expenses,
// two team tasks and a standalone floor plan, so a demo doesn't start from an empty app. Every date is counted from
// today. Every stored record's id starts with SAMPLE_PREFIX, which is how "Remove sample data" finds them and leaves
// real data alone. Pure (no storage), so sampleData.test.ts runs it in Node; src/state/sample.ts writes it.
import type { Brand, Catalog, Guest, Proposal, RsvpStatus, VenueLayout } from "../types";
import { lineFromElement, newProposal, uid } from "../state/proposals";
import { todayISO } from "./format";
import { statusPatch } from "./status";
import { computeTotals } from "./totals";
import { DEFAULT_CHECKLIST, draftChecklist, dueOf } from "./checklist";
import { DEFAULT_QUESTIONNAIRE, sendQuestionnaire } from "./questionnaires";
import { MEALS_DEFAULT, newGuest } from "./guestList";
import { starterLayout, type Starter } from "./layout";
import { autoSeat, householdsFor, normalise, tablesOf } from "./seating";
import { TEMPLATES } from "./inviteCard";
import { cleanVendor, type Vendor } from "./vendors";
import { logActivity, type Lead } from "./crm";
import { saveExpense, type Expense } from "./expenses";
import type { TeamTask } from "./tasks";
import { asProposal, fromProposal, newPlan, type FloorPlan } from "./floorPlans";

import { SAMPLE_PREFIX } from "../state/sample";
export { SAMPLE_PREFIX, isSample, withoutSample } from "../state/sample";
const sid = () => `${SAMPLE_PREFIX}${uid()}`;

export interface SampleData {
  proposal: Proposal;
  leads: Lead[];
  vendors: Vendor[];
  tasks: TeamTask[];
  plans: FloorPlan[];
  expenses: Expense[];
}

/** a small seeded random, so the sample looks the same every time */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return todayISO(d);
};
const at = (iso: string, hour = 11) => new Date(`${iso}T${String(hour).padStart(2, "0")}:00:00`);

const FIRST = ["Anil", "Bindu", "Chandran", "Deepa", "Gopal", "Hari", "Indira", "Jayan", "Kavitha", "Lakshmi", "Madhu", "Nisha", "Prakash", "Radha", "Sajeev", "Sreeja", "Suresh", "Uma", "Vinod", "Asha", "Babu", "Geetha", "Mohan", "Rekha", "Sunil", "Latha", "Ajith", "Divya", "Manoj", "Priya"];
const LAST = ["Nair", "Menon", "Pillai", "Varma", "Kurup", "Panicker", "Warrier", "Namboothiri", "Kaimal", "Unnithan", "Iyer", "Thampi"];
const GROUPS: { group: string; side: Guest["side"]; n: number; haldi: boolean }[] = [
  { group: "Bride's family", side: "bride", n: 34, haldi: true },
  { group: "Groom's family", side: "groom", n: 34, haldi: true },
  { group: "Bride's friends", side: "bride", n: 26, haldi: false },
  { group: "Groom's friends", side: "groom", n: 26, haldi: false },
  { group: "Neighbours", side: "both", n: 20, haldi: false },
  { group: "Work", side: "groom", n: 22, haldi: false },
  { group: "Family friends", side: "both", n: 18, haldi: false },
];

/** catalogue lines per function, by element id; ids missing from the catalogue are skipped */
const LINES: Record<string, string[]> = {
  haldi: ["welcome-board", "cut-flowers", "mehndi-corner", "sound-basic", "fusion-band", "coolers"],
  wedding: ["entrance-arch", "mandap", "ganesh-idol", "ceremonial", "sweekarana-haram", "garlands", "nadaswaram", "chiavari", "lighting", "generator", "hostesses"],
  reception: ["stage-platform", "stage-production", "stage-flowers", "table-centrepieces", "panchavadyam", "emcee", "photo-booth", "wish-corner", "transport"],
};
const STARTER: Record<string, Starter> = { haldi: "engagement", wedding: "ceremony", reception: "party" };

/** Builds the whole sample from the catalogue and brand as shipped. `today` is YYYY-MM-DD. */
export function buildSample(catalog: Catalog, brand: Brand, account: string, today = todayISO()): SampleData {
  const rand = seeded(20261202);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const dates = [shift(today, 45), shift(today, 46), shift(today, 47)];

  // ---- the proposal: occasion, functions and catalogue lines ----
  let p: Proposal = { ...newProposal(brand, [], { venue: "Taj Green Cove Resort & Spa, Kovalam", location: "Kovalam, Thiruvananthapuram" }), id: sid() };
  const fnIds = { haldi: `fn-${uid()}`, wedding: `fn-${uid()}`, reception: `fn-${uid()}` };
  p = {
    ...p,
    createdAt: at(shift(today, -30)).toISOString(),
    eventType: catalog.eventTypes.some((e) => e.id === "wedding") ? "wedding" : catalog.eventTypes[0]?.id ?? null,
    style: catalog.ceremonyStyles.some((s) => s.id === "hindu") ? "hindu" : catalog.ceremonyStyles[0]?.id ?? null,
    client: { ...p.client, name: "Anjali & Rahul (sample)", contact: "+91 98470 12345", date: dates[0], dates, guests: 420, budget: 1800000 },
    functions: [
      { id: fnIds.haldi, label: "Haldi", date: dates[0] },
      { id: fnIds.wedding, label: "Wedding", date: dates[1] },
      { id: fnIds.reception, label: "Reception", date: dates[2] },
    ],
    notes: "Sample wedding for trying Event Bridge. Remove it from the Dashboard's setup card when you're done.",
  };
  const byId = new Map(catalog.elements.map((e) => [e.id, e]));
  p.lines = (Object.keys(LINES) as (keyof typeof fnIds)[]).flatMap((k) =>
    LINES[k].flatMap((id) => {
      const e = byId.get(id);
      if (!e) return [];
      const line = { ...lineFromElement(e), fn: fnIds[k] };
      return [line.perGuest ? { ...line, qty: Math.ceil((p.client.guests ?? 0) * line.perGuest) } : line];
    }),
  );
  p = { ...p, ...statusPatch(p, "sent", at(shift(today, -20))) };
  p = { ...p, ...statusPatch(p, "accepted", at(shift(today, -10))) };

  // ---- payments: the 70% booking milestone is only part-paid, so it's overdue ----
  const total = computeTotals(p, brand.gstPct).totalWithGst;
  p.payments = {
    received: [{ id: uid(), date: shift(today, -9), amount: Math.round(total * 0.4), method: "upi", reference: "412398765012", note: "Booking advance (part)", receiptNo: `R-${p.ref}-1` }],
  };

  // ---- checklist: earlier tasks done except two still overdue, music due this week ----
  p.checklist = draftChecklist(p, DEFAULT_CHECKLIST, () => `c-${uid()}`).map((c) => {
    const due = dueOf(c, p) ?? "";
    // still in hand, so the Dashboard has an overdue team task and the family's overdue invitations
    if (c.title.startsWith("Invitations") || c.title.startsWith("Décor theme")) return { ...c, state: "doing" as const };
    return due && due < today ? { ...c, state: "done" as const, done: { at: at(shift(due, -1)).toISOString(), by: account } } : c;
  });
  p.checklist.push({ id: `c-${uid()}`, title: "Confirm the panchavadyam troupe for the Reception", due: shift(today, 3), owner: "team", state: "todo" });

  // ---- questionnaire, not answered yet ----
  p.questionnaires = [sendQuestionnaire(DEFAULT_QUESTIONNAIRE, uid, at(shift(today, -8)))];

  // ---- guests: 180 households, replies from about two in three ----
  const guests: Guest[] = [];
  const taken = new Set<string>();
  for (const g of GROUPS)
    for (let i = 0; i < g.n; i++) {
      const fns = g.haldi ? [fnIds.haldi, fnIds.wedding, fnIds.reception] : [fnIds.wedding, fnIds.reception];
      const invited = 1 + Math.floor(rand() * 4);
      const guest = newGuest(p, { name: `${pick(FIRST)} ${pick(LAST)}${invited > 1 ? " & family" : ""}`, side: g.side, group: g.group, invited, fns, meal: rand() < 0.7 ? MEALS_DEFAULT[0] : MEALS_DEFAULT[1] }, taken);
      taken.add(guest.code);
      const r = rand();
      if (r < 0.66) {
        const status: RsvpStatus = r < 0.55 ? "yes" : r < 0.61 ? "maybe" : "no";
        const count = status === "yes" ? Math.max(1, invited - (rand() < 0.2 ? 1 : 0)) : status === "maybe" ? invited : 0;
        guest.reply = Object.fromEntries(fns.map((f) => [f, { status, count }]));
        guest.repliedAt = at(shift(today, -Math.floor(rand() * 7)), 19).toISOString();
      }
      guest.sentAt = at(shift(today, -12), 10).toISOString();
      guests.push(guest);
    }
  const kasavu = TEMPLATES.find((t) => t.id === "kasavu") ?? TEMPLATES[0];
  p.guestList = {
    guests,
    rsvp: { meals: [...MEALS_DEFAULT], open: false, deadline: shift(today, 30), design: "kasavu", couple: ["Anjali", "Rahul"], headline: "Together with their families", card: kasavu.card() },
  };

  // ---- a floor plan per function, sized for everyone not declined, then seated ----
  p.layouts = {};
  p.seating = {};
  for (const k of Object.keys(fnIds) as (keyof typeof fnIds)[]) {
    const fn = fnIds[k];
    const people = householdsFor(p, fn, true).reduce((s, h) => s + h.people.length, 0);
    const layout: VenueLayout = starterLayout(STARTER[k], people);
    p.layouts[fn] = layout;
    const tables = tablesOf(layout);
    p.seating[fn] = autoSeat(normalise(undefined, tables).plan, tables, householdsFor(p, fn, false)).plan;
  }

  // ---- enquiries: one with a follow-up due today, one newer ----
  const lead = (name: string, patch: Partial<Lead>, created: string): Lead => ({
    id: sid(), name, source: "instagram", eventType: "wedding", dates: [], stage: "new", activity: [], createdAt: at(created).toISOString(), updatedAt: at(created).toISOString(), createdBy: account, ...patch,
  });
  const leads = [
    logActivity(lead("Meera & Arjun (sample)", { phone: "+91 94470 55555", source: "referral", stage: "contacted", dates: [shift(today, 120)], guests: 300, budget: 1200000, venue: "Hyatt Regency Trivandrum" }, shift(today, -6)),
      "call", "Wants a sadya lunch and an evening reception. Send ideas for the mandap.", account, at(shift(today, -3)), today),
    logActivity(lead("Fathima & Nikhil (sample)", { phone: "+91 90370 22222", stage: "new", dates: [shift(today, 200)], guests: 150 }, shift(today, -1)),
      "whatsapp", "Asked for packages for an intimate beach wedding.", account, at(shift(today, -1)), shift(today, 4)),
  ];

  // ---- vendors ----
  const vendor = (v: Omit<Vendor, "id" | "createdAt" | "updatedAt" | "tags"> & { tags?: string[] }): Vendor =>
    cleanVendor({ tags: [], ...v, id: sid(), createdAt: at(shift(today, -40)).toISOString(), updatedAt: at(shift(today, -40)).toISOString() });
  const vendors = [
    vendor({ name: "Malabar Blooms (sample)", category: "florist", phone: "+91 98950 10001", area: "Kowdiar", priceNote: "Jasmine and marigold mandap from ₹55,000", rating: 5, tags: ["jasmine", "mandap"] }),
    vendor({ name: "Sree Annapoorna Caterers (sample)", category: "catering", phone: "+91 98950 10002", area: "Pattom", priceNote: "Sadya ₹650 a leaf", rating: 4, tags: ["sadya"] }),
    vendor({ name: "Guruvayur Nadaswaram Troupe (sample)", category: "music", phone: "+91 98950 10003", area: "Guruvayur", rating: 5 }),
    vendor({ name: "Lens & Light Studio (sample)", category: "photography", phone: "+91 98950 10004", area: "Vazhuthacaud", priceNote: "Two days, candid + traditional", rating: 4 }),
  ];

  // ---- team tasks ----
  const tasks: TeamTask[] = [
    { id: sid(), title: "Site visit at Taj Green Cove with the décor team", due: shift(today, 2), eventId: p.id, state: "todo", priority: "high", createdAt: at(shift(today, -5)).toISOString(), createdBy: account },
    { id: sid(), title: "Send Meera & Arjun the mandap ideas", due: today, state: "todo", priority: "normal", createdAt: at(shift(today, -3)).toISOString(), createdBy: account },
  ];

  // ---- expenses in the wedding's ledger ----
  const expense = (days: number, amount: number, category: string, vendorName: string, description: string, fn: string, upiRef?: string): Expense => {
    const paidOn = shift(today, days);
    const e: Expense = {
      id: sid(), eventId: p.id, eventRef: p.ref, fn, amount, paidOn, category, vendor: vendorName, payer: { kind: "company", name: "" },
      method: upiRef ? "gpay" : "cash", ...(upiRef ? { upiRef } : {}), description,
      recordedAt: at(paidOn, 17).toISOString(), recordedBy: account, history: [], review: { state: "open" },
    };
    return saveExpense(e, undefined, account, at(paidOn, 17));
  };
  const expenses = [
    expense(-7, 25000, "decor", vendors[0].name, "Advance for the mandap flowers", fnIds.wedding, "612345678901"),
    expense(-4, 8500, "purchases", "Chalai market", "Brass lamps and uruli for the Haldi", fnIds.haldi, "612345678902"),
    expense(-2, 1200, "travel", "Auto and taxi", "Venue walkthrough with the family", fnIds.wedding),
    expense(-1, 15000, "vendor", vendors[2].name, "Booking advance for the nadaswaram", fnIds.wedding, "612345678903"),
  ];

  // ---- a standalone floor plan: a sales mock-up for the second enquiry ----
  let plan: FloorPlan = { ...newPlan("Beach dinner for 80 (sample)", "Seaside Lawn, Taj Green Cove", 80, at(shift(today, -2)).toISOString()), id: sid() };
  const asP = asProposal(plan);
  const planGuests = Array.from({ length: 30 }, (_, i) => newGuest(asP, { name: `${FIRST[i % FIRST.length]} ${LAST[i % LAST.length]}`, side: i % 2 ? "groom" : "bride", group: i < 12 ? "Family" : "Friends", invited: 1 + (i % 4), reply: { "": { status: "yes", count: 1 + (i % 4) } } }));
  const planLayout = starterLayout("rounds", 80);
  const withGuests = { ...asP, guestList: { guests: planGuests }, layouts: { "": planLayout } };
  const planTables = tablesOf(planLayout);
  plan = fromProposal(plan, { ...withGuests, seating: { "": autoSeat(normalise(undefined, planTables).plan, planTables, householdsFor(withGuests, "", false)).plan } }, plan.createdAt);

  return { proposal: p, leads, vendors, tasks, plans: [plan], expenses };
}
