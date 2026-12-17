// The plans Event Bridge is sold on, shown on the landing page: the three cards (PLANS) and the "Compare all features"
// table (PLAN_FEATURES). Keep in step with docs/PRODUCT_PLAN.md (section 2). Prices are indicative, per company per
// month, in rupees, before GST. List only what's built today (no roadmap items); nothing in the app is gated by plan.
export interface Plan {
  id: "starter" | "professional" | "enterprise";
  name: string;
  forWho: string;
  /** rupees a month; null = quoted */
  price: number | null;
  /** for a quoted plan, the usual starting price a month */
  from?: number;
  users: string;
  /** the card's list: the first line of a bigger plan is "Everything in …" */
  features: string[];
  highlight?: boolean;
}
export type Tier = Plan["id"];

/** Yearly billing: two months free. */
export const yearly = (monthly: number) => monthly * 10;

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    forWho: "Solo planners and small studios",
    price: 1499,
    users: "2 users",
    features: [
      "Proposal Studio with PDF and Excel export",
      "Your logo, terms and catalogue",
      "CRM, Event Flow, tasks and vendors",
      "Events, checklists and payments",
      "Guest list with RSVP links and 2D floor plans",
      "10 client shares a month",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    forWho: "Growing planning teams",
    price: 4999,
    users: "10 users",
    highlight: true,
    features: [
      "Everything in Starter",
      "Brand look: your colours and fonts",
      "RSVP Maker with the invitation card editor",
      "Seating, auto-layout and the 3D venue view",
      "Unlimited shares, Client Portal, Experience Collection and Shower Games",
      "Expenses, staff advances, costs and margin",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    forWho: "Agencies and multi-branch companies",
    price: null,
    from: 14999,
    users: "25+ users",
    features: [
      "Everything in Professional",
      "Brand look and catalogue set up for you",
      "A venue directory for your city",
      "Team training",
      "A dedicated manager",
      "Priority support",
    ],
  },
];

export interface AddOn {
  name: string;
  /** rupees */
  price: number;
  /** "/ user / month", "one-off" … */
  per: string;
  note: string;
}

/** Extras on top of a plan (docs/PRODUCT_PLAN.md, section 2). */
export const ADDONS: AddOn[] = [
  { name: "Extra users", price: 299, per: "/ user / month", note: "On Professional; ₹199 on Enterprise." },
  { name: "Catalogue set-up", price: 9999, per: "one-off", note: "We turn your Excel quotations, terms and price list into your catalogue and three packages." },
  { name: "Venue directory for your city", price: 14999, per: "one-off", note: "Researched and sourced venues, capacities and links. Included in Enterprise." },
  { name: "Team training", price: 2999, per: "per session", note: "A live 90-minute session for your team." },
];

export interface PlanRow {
  label: string;
  /** true = included, false = not included, text = included with that limit */
  values: Record<Tier, boolean | string>;
}

const all = (label: string): PlanRow => ({ label, values: { starter: true, professional: true, enterprise: true } });
const pro = (label: string): PlanRow => ({ label, values: { starter: false, professional: true, enterprise: true } });
const row = (label: string, starter: boolean | string, professional: boolean | string, enterprise: boolean | string): PlanRow => ({ label, values: { starter, professional, enterprise } });

export const PLAN_FEATURES: { group: string; rows: PlanRow[] }[] = [
  {
    group: "Proposals & sales",
    rows: [
      all("Proposal Studio: catalogue, quantities, upgrades, additional options"),
      all("PDF and Excel export with your logo and terms"),
      all("Excel → proposal import"),
      all("Multiple dates and functions"),
      row("Packages (saved starting points)", "3", "Unlimited", "Unlimited + team library"),
      pro("Internal costs, margin and minimum-margin warning"),
      row("Share with client (private web page or PDF)", "10 / month", "Unlimited", "Unlimited"),
      all("Client approval or change request"),
      pro("Client Portal"),
      pro("Visualize Proposal (watermarked, view-only)"),
      all("CRM: enquiries, follow-ups, clients"),
      all("Event Flow: the next step for every wedding"),
      pro("Experience Collection and Shower Games pick pages"),
    ],
  },
  {
    group: "Weddings",
    rows: [
      all("Events and the wedding workspace"),
      all("Wedding checklist"),
      pro("On-site coordination sheet"),
      all("Payment schedule and receipts"),
      row("Guest list and personal RSVP links", "300 guests", "2,000 per wedding", "Unlimited"),
      row("RSVP Maker invitation designs", "1", "All 4", "All 4"),
      pro("Invitation card editor with 16 templates"),
      pro("Open RSVP link for family groups"),
      row("Questionnaires", "1 template", "Unlimited", "Unlimited"),
    ],
  },
  {
    group: "Floor plans",
    rows: [
      all("2D floor plan editor and starters"),
      all("Standalone Floor Plans"),
      pro("Seating: drag and drop, auto-seat, seating PDF"),
      pro("Templates and auto-layout"),
      pro("Safety checks"),
      pro("Counts and vendor inventory (PDF, Excel)"),
      pro("Venue drawing underlay and print to scale"),
      pro("3D view"),
      pro("3D Style panel, dance lights and photo mode"),
    ],
  },
  {
    group: "Operations",
    rows: [
      all("Tasks: list, board and calendar"),
      row("Vendors with spend per vendor", "50 vendors", "Unlimited", "Unlimited"),
      row("Expenses with proof", "Event only", "Event and company", "Event and company"),
      pro("Staff advances and settlement"),
      pro("Handover packs and independent review"),
      row("Venue Directory", "Thiruvananthapuram", "Thiruvananthapuram", "Your city"),
    ],
  },
  {
    group: "Your brand & team",
    rows: [
      all("Company settings: details, logo, terms, catalogue"),
      pro("Brand look: your colours, fonts and style"),
      all("Six themes and three font styles"),
      all("Sidebar, Ctrl+K search and phone dock"),
      all("In-app help and documentation"),
      all("Wedding Quest onboarding"),
      row("Users", "2", "10", "25+"),
      row("Support", "Email", "Email + WhatsApp", "Dedicated manager"),
      row("Set-up help", false, "Onboarding call", "Brand look and catalogue done for you"),
    ],
  },
];
