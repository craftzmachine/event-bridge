// Vendor Manager: a standalone vendor coordination checklist for one event. Ten categories (vendors, hostesses,
// lighting, sound, stage, entertainment, catering, security, transport, power), each a list of requirements with who
// supplies it, whether they've been called, follow-up, confirmation, the team member on it and notes. It is not tied
// to a proposal: the event details are typed in. Pure, so vendorManager.test.ts runs it in Node.

export type VmCatId = "vendors" | "hostesses" | "lighting" | "sound" | "stage" | "entertainment" | "catering" | "security" | "transport" | "power";
export type YesNo = "yes" | "no" | "";
export type VmStatus = "pending" | "tentative" | "confirmed" | "declined";

export interface VmRow {
  id: string;
  cat: VmCatId;
  requirement: string;
  /** null until the team knows */
  qty: number | null;
  vendor: string;
  phone: string;
  called: YesNo;
  followUp: YesNo;
  status: VmStatus;
  assignee: string;
  notes: string;
}

export interface VmEvent {
  name: string;
  location: string;
  /** YYYY-MM-DD or "" */
  date: string;
  coordinator: string;
}

export interface VmSheet {
  id: string;
  event: VmEvent;
  rows: VmRow[];
  createdAt: string;
  updatedAt: string;
}

export interface VmCategory {
  id: VmCatId;
  label: string;
  /** starter requirements for a new checklist; quantities and contacts stay blank */
  starters: string[];
}

export const VM_CATEGORIES: VmCategory[] = [
  { id: "vendors", label: "Vendors and suppliers", starters: ["Florist", "Rentals (furniture, linen, crockery)", "Photography and videography", "Printing and signage"] },
  { id: "hostesses", label: "Hostesses and hospitality staff", starters: ["Welcome hostesses", "Registration / guest desk", "Ushers", "VIP and family hospitality"] },
  { id: "lighting", label: "Lighting and lighting effects", starters: ["Stage and mandap lighting", "Ambient and uplighting", "Special effects (cold pyro, haze)", "Lighting technician"] },
  { id: "sound", label: "Sound systems and technicians", starters: ["PA system", "Wireless microphones", "DJ console and monitors", "Sound technician"] },
  { id: "stage", label: "Stage, décor and designer installations", starters: ["Stage / mandap build", "Backdrop and floral installation", "Entrance and pathway décor", "Photo booth / installation"] },
  { id: "entertainment", label: "Entertainment and performers", starters: ["Live band / musicians", "Dancers / cultural performers", "Emcee / anchor", "Kids' entertainment"] },
  { id: "catering", label: "Catering and refreshments", starters: ["Main caterer", "Welcome drinks", "Live counters", "Service staff"] },
  { id: "security", label: "Security and safety", starters: ["Security guards", "Bouncers / crowd control", "First aid / ambulance", "Fire safety"] },
  { id: "transport", label: "Transport and logistics", starters: ["Guest shuttles", "Couple and family cars", "Valet parking", "Goods transport / loading"] },
  { id: "power", label: "Power supply and backup", starters: ["Generator", "Backup generator / UPS", "Electrician on duty", "Power distribution and cabling"] },
];

export const VM_STATUSES: { id: VmStatus; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "tentative", label: "Tentative" },
  { id: "confirmed", label: "Confirmed" },
  { id: "declined", label: "Declined" },
];

export const catLabel = (id: VmCatId) => VM_CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const statusLabel = (s: VmStatus) => VM_STATUSES.find((x) => x.id === s)?.label ?? s;

const CAT_IDS = new Set<string>(VM_CATEGORIES.map((c) => c.id));
const STATUS_IDS = new Set<string>(VM_STATUSES.map((s) => s.id));
const rid = () => Math.random().toString(36).slice(2, 10);
const str = (x: unknown, max = 300) => (typeof x === "string" ? x.slice(0, max) : "");
const yn = (x: unknown): YesNo => (x === "yes" || x === "no" ? x : "");

export function blankRow(cat: VmCatId, requirement = ""): VmRow {
  return { id: `r-${rid()}`, cat, requirement, qty: null, vendor: "", phone: "", called: "", followUp: "", status: "pending", assignee: "", notes: "" };
}

export function newSheet(now = new Date().toISOString()): VmSheet {
  return {
    id: `vm-${rid()}${Date.now().toString(36).slice(-4)}`,
    event: { name: "", location: "", date: "", coordinator: "" },
    rows: VM_CATEGORIES.flatMap((c) => c.starters.map((s) => blankRow(c.id, s))),
    createdAt: now,
    updatedAt: now,
  };
}

/** a copy for another event: the same requirements and suppliers, with calls, confirmations and notes cleared */
export function duplicateSheet(s: VmSheet, now = new Date().toISOString()): VmSheet {
  const base = newSheet(now);
  return {
    ...base,
    event: { ...s.event, name: s.event.name ? `${s.event.name} (copy)` : "", date: "" },
    rows: s.rows.map((r) => ({ ...r, id: `r-${rid()}`, called: "", followUp: "", status: "pending", notes: "" })),
  };
}

function cleanRow(x: unknown): VmRow | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  if (typeof r.cat !== "string" || !CAT_IDS.has(r.cat)) return null;
  const qty = typeof r.qty === "number" && Number.isFinite(r.qty) && r.qty >= 0 ? Math.round(r.qty) : null;
  return {
    id: str(r.id, 40) || `r-${rid()}`,
    cat: r.cat as VmCatId,
    requirement: str(r.requirement, 160),
    qty,
    vendor: str(r.vendor, 120),
    phone: str(r.phone, 40),
    called: yn(r.called),
    followUp: yn(r.followUp),
    status: typeof r.status === "string" && STATUS_IDS.has(r.status) ? (r.status as VmStatus) : "pending",
    assignee: str(r.assignee, 80),
    notes: str(r.notes, 600),
  };
}

/** a saved or imported checklist, with missing fields filled in; null when it isn't one */
export function cleanSheet(x: unknown): VmSheet | null {
  if (!x || typeof x !== "object") return null;
  const s = x as Record<string, unknown>;
  if (typeof s.id !== "string" || !s.id || !Array.isArray(s.rows)) return null;
  const e = (s.event && typeof s.event === "object" ? s.event : {}) as Record<string, unknown>;
  const date = str(e.date, 10);
  return {
    id: s.id,
    event: { name: str(e.name, 120), location: str(e.location, 160), date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "", coordinator: str(e.coordinator, 80) },
    rows: s.rows.map(cleanRow).filter((r): r is VmRow => r !== null),
    createdAt: str(s.createdAt, 40),
    updatedAt: str(s.updatedAt, 40),
  };
}

export function isVmSheet(x: unknown): x is VmSheet {
  if (!x || typeof x !== "object") return false;
  const s = x as Record<string, unknown>;
  return typeof s.id === "string" && Array.isArray(s.rows) && !!s.event && typeof s.event === "object";
}

/** a row counts as a contact once it names a vendor or a phone number */
export const isContact = (r: VmRow) => !!(r.vendor.trim() || r.phone.trim());
export const isPending = (r: VmRow) => r.status === "pending" || r.status === "tentative";

export interface VmCounts {
  rows: number;
  contacts: number;
  called: number;
  notCalled: number;
  pending: number;
  confirmed: number;
  declined: number;
  followUps: number;
}

export function counts(rows: VmRow[]): VmCounts {
  return {
    rows: rows.length,
    contacts: rows.filter(isContact).length,
    called: rows.filter((r) => r.called === "yes").length,
    notCalled: rows.filter((r) => r.called !== "yes").length,
    pending: rows.filter(isPending).length,
    confirmed: rows.filter((r) => r.status === "confirmed").length,
    declined: rows.filter((r) => r.status === "declined").length,
    followUps: rows.filter((r) => r.followUp === "yes").length,
  };
}

export function summary(s: VmSheet): VmCounts & { byCat: { cat: VmCategory; counts: VmCounts }[] } {
  return { ...counts(s.rows), byCat: VM_CATEGORIES.map((cat) => ({ cat, counts: counts(s.rows.filter((r) => r.cat === cat.id)) })) };
}

export type VmView = "all" | "not-called" | "follow-up" | "pending" | "confirmed";
export const VM_VIEWS: { id: VmView; label: string }[] = [
  { id: "all", label: "All" },
  { id: "not-called", label: "Not called" },
  { id: "follow-up", label: "Follow-up" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
];

export function filterRows(rows: VmRow[], f: { view?: VmView; q?: string; assignee?: string }): VmRow[] {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.view === "not-called" && r.called === "yes") return false;
    if (f.view === "follow-up" && r.followUp !== "yes") return false;
    if (f.view === "pending" && !isPending(r)) return false;
    if (f.view === "confirmed" && r.status !== "confirmed") return false;
    if (f.assignee && r.assignee.trim().toLowerCase() !== f.assignee.toLowerCase()) return false;
    if (!words.length) return true;
    const text = [r.requirement, r.vendor, r.phone, r.assignee, r.notes, catLabel(r.cat)].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** the team members named on a checklist, for the filter */
export const assigneesOf = (rows: VmRow[]) => [...new Set(rows.map((r) => r.assignee.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
