// The signed-in apps: the sidebar lists them in groups (APP_GROUPS), and the Dashboard shows them as tiles.
export type NavId = "dashboard" | "events" | "flow" | "guests" | "invites" | "plans" | "studio" | "crm" | "tasks" | "vendors" | "vendor-manager" | "questionnaires" | "portal" | "expenses" | "venues" | "visualize" | "experience" | "games" | "food-seating" | "help" | "settings";
export type IconName = "home" | "calendar" | "file" | "wallet" | "pin" | "eye" | "users" | "check" | "book" | "list" | "heart" | "help" | "settings" | "seats" | "plan" | "mail" | "flow" | "sparkle" | "party" | "table" | "phone";

export interface AppItem {
  id: Exclude<NavId, "dashboard" | "help" | "settings">;
  label: string;
  /** one line on the Dashboard tile */
  description: string;
  href: string;
  icon: IconName;
}

export const APPS: AppItem[] = [
  { id: "events", label: "Events", description: "Every wedding in play, each with its own workspace", href: "#/events", icon: "calendar" },
  { id: "guests", label: "Guests & Seating", description: "Guest lists, RSVP links, floor plans and seating for every wedding", href: "#/guests", icon: "seats" },
  { id: "invites", label: "RSVP Maker", description: "Design each wedding's invitation and send everyone their RSVP link", href: "#/invites", icon: "mail" },
  { id: "plans", label: "Floor Plans", description: "Venue layouts, seating and chair counts that aren't tied to a wedding", href: "#/plans", icon: "plan" },
  { id: "food-seating", label: "Food Seating", description: "Design a long table; clients type who sits where", href: "#/food-seating", icon: "table" },
  { id: "flow", label: "Event Flow", description: "Your next step for every wedding you sold, from booking to thank-you", href: "#/flow", icon: "flow" },
  { id: "studio", label: "Proposal Studio", description: "Build, price and send proposals", href: "#/studio", icon: "file" },
  { id: "crm", label: "CRM", description: "Enquiries from first message to booking, and your clients", href: "#/crm", icon: "users" },
  { id: "tasks", label: "Tasks", description: "The team's tasks and every wedding's checklist, as a list, board or calendar", href: "#/tasks", icon: "check" },
  { id: "vendors", label: "Vendors", description: "The rolodex: who to call, what they charge, what you've paid", href: "#/vendors", icon: "book" },
  { id: "vendor-manager", label: "Vendor Manager", description: "Each event's vendor coordination checklist: who's called, confirmed or pending", href: "#/vendor-manager", icon: "phone" },
  { id: "questionnaires", label: "Questionnaires", description: "Ask families what they want, once, and keep the answers", href: "#/questionnaires", icon: "list" },
  { id: "portal", label: "Client Portal", description: "Each family's private page: proposal, to-dos, payments, questions", href: "#/portal", icon: "heart" },
  { id: "expenses", label: "Expenses", description: "Event and company spending, advances and handovers", href: "#/expenses", icon: "wallet" },
  { id: "venues", label: "Venue Directory", description: "Halls, hotels and resorts around Thiruvananthapuram", href: "#/venues", icon: "pin" },
  { id: "visualize", label: "Visualize Proposal", description: "Password-protected, view-only links for clients", href: "#/visualize", icon: "eye" },
  { id: "experience", label: "Experience Collection", description: "Live counters and keepsake stations clients tick and comment on", href: "#/experience", icon: "sparkle" },
  { id: "games", label: "Shower Games", description: "Bridal shower games clients pick for their party", href: "#/games", icon: "party" },
];

/** the sidebar's groups, in order; every app appears in exactly one (nav.test.ts) */
export const APP_GROUPS: { label: string; apps: AppItem["id"][] }[] = [
  { label: "Weddings", apps: ["events", "guests", "invites", "plans", "food-seating"] },
  { label: "Sales", apps: ["studio", "flow", "crm", "portal", "visualize", "experience", "games"] },
  { label: "Operations", apps: ["tasks", "vendors", "vendor-manager", "questionnaires", "expenses", "venues"] },
];

/** "#/expenses/company" → "expenses"; a hash outside the app (landing, login, a client's link) → null. */
export function navCurrent(hash: string): NavId | null {
  const head = hash.replace(/^#\/?/, "").split("/")[0].toLowerCase();
  if (head === "dashboard" || head === "help" || head === "settings") return head;
  return APPS.find((x) => x.id === head)?.id ?? null;
}
