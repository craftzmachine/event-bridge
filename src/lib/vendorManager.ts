// Vendor Manager: a standalone vendor coordination checklist for one event. Items sit in ten categories (vendors,
// hostesses, lighting, sound, stage, entertainment, catering, security, transport, power), each with who supplies it
// and one call outcome (to call, confirmed, call back, no answer, declined) plus a log of every call. It is not tied
// to a proposal: the event details are typed in. Pure, so vendorManager.test.ts runs it in Node.

export type VmCatId = "vendors" | "hostesses" | "lighting" | "sound" | "stage" | "entertainment" | "catering" | "security" | "transport" | "power";
/** "" = not called yet */
export type VmOutcome = "" | "confirmed" | "callback" | "noanswer" | "declined";
export type VmLogged = Exclude<VmOutcome, "">;

export interface VmCall {
  at: string;
  by: string;
  outcome: VmLogged;
  note: string;
}

export interface VmRow {
  id: string;
  cat: VmCatId;
  requirement: string;
  /** null until the team knows */
  qty: number | null;
  vendor: string;
  phone: string;
  outcome: VmOutcome;
  /** YYYY-MM-DD, for call back and no answer */
  followUpAt: string;
  assignee: string;
  notes: string;
  log: VmCall[];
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
  short: string;
  /** the usual requirements, offered when a checklist starts */
  starters: string[];
}

export const VM_CATEGORIES: VmCategory[] = [
  { id: "vendors", label: "Vendors and suppliers", short: "Suppliers", starters: ["Florist", "Rentals (furniture, linen, crockery)", "Photography and videography", "Printing and signage"] },
  { id: "hostesses", label: "Hostesses and hospitality staff", short: "Hostesses", starters: ["Welcome hostesses", "Registration / guest desk", "Ushers"] },
  { id: "lighting", label: "Lighting and lighting effects", short: "Lighting", starters: ["Stage and mandap lighting", "Ambient and uplighting", "Lighting technician"] },
  { id: "sound", label: "Sound systems and technicians", short: "Sound", starters: ["PA system", "Wireless microphones", "Sound technician"] },
  { id: "stage", label: "Stage, décor and designer installations", short: "Stage and décor", starters: ["Stage / mandap build", "Backdrop and floral installation", "Entrance décor"] },
  { id: "entertainment", label: "Entertainment and performers", short: "Entertainment", starters: ["Emcee / anchor", "DJ", "Live band / performers"] },
  { id: "catering", label: "Catering and refreshments", short: "Catering", starters: ["Main caterer", "Welcome drinks", "Cake"] },
  { id: "security", label: "Security and safety", short: "Security", starters: ["Security guards", "First aid"] },
  { id: "transport", label: "Transport and logistics", short: "Transport", starters: ["Guest shuttles", "Valet parking"] },
  { id: "power", label: "Power supply and backup", short: "Power", starters: ["Generator", "Electrician on duty"] },
];

export const VM_OUTCOMES: { id: VmLogged; label: string; tone: "ok" | "warn" | "muted" | "bad" }[] = [
  { id: "confirmed", label: "Confirmed", tone: "ok" },
  { id: "callback", label: "Call back", tone: "warn" },
  { id: "noanswer", label: "No answer", tone: "muted" },
  { id: "declined", label: "Declined", tone: "bad" },
];

export const catLabel = (id: VmCatId) => VM_CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const outcomeLabel = (o: VmOutcome) => (o ? VM_OUTCOMES.find((x) => x.id === o)?.label ?? o : "To call");
export const outcomeTone = (o: VmOutcome) => (o ? VM_OUTCOMES.find((x) => x.id === o)?.tone ?? "muted" : "todo");

const CAT_IDS = new Set<string>(VM_CATEGORIES.map((c) => c.id));
const OUTCOME_IDS = new Set<string>(VM_OUTCOMES.map((o) => o.id));
const rid = () => Math.random().toString(36).slice(2, 10);
const str = (x: unknown, max = 300) => (typeof x === "string" ? x.slice(0, max) : "");
const day = (x: unknown) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : "");
export const LOG_MAX = 50;

export function blankRow(cat: VmCatId, requirement = ""): VmRow {
  return { id: `r-${rid()}`, cat, requirement, qty: null, vendor: "", phone: "", outcome: "", followUpAt: "", assignee: "", notes: "", log: [] };
}

/** a new checklist: empty, or with the usual requirements in every category */
export function newSheet(now = new Date().toISOString(), starters = false): VmSheet {
  return {
    id: `vm-${rid()}${Date.now().toString(36).slice(-4)}`,
    event: { name: "", location: "", date: "", coordinator: "" },
    rows: starters ? starterRows() : [],
    createdAt: now,
    updatedAt: now,
  };
}

export const starterRows = () => VM_CATEGORIES.flatMap((c) => c.starters.map((s) => blankRow(c.id, s)));

/** a copy for another event: the same items and suppliers, with calls and notes cleared */
export function duplicateSheet(s: VmSheet, now = new Date().toISOString()): VmSheet {
  return {
    ...newSheet(now),
    event: { ...s.event, name: s.event.name ? `${s.event.name} (copy)` : "", date: "" },
    rows: s.rows.map((r) => ({ ...r, id: `r-${rid()}`, outcome: "", followUpAt: "", notes: "", log: [] })),
  };
}

/** a row saved before outcomes (Called?, Follow-up, Confirmation) gets the outcome those meant */
function migrateOutcome(r: Record<string, unknown>): VmOutcome {
  if (typeof r.outcome === "string" && (r.outcome === "" || OUTCOME_IDS.has(r.outcome))) return r.outcome as VmOutcome;
  if (r.status === "confirmed") return "confirmed";
  if (r.status === "declined") return "declined";
  if (r.followUp === "yes" || r.status === "tentative" || r.called === "yes") return "callback";
  return "";
}

function cleanCall(x: unknown): VmCall | null {
  if (!x || typeof x !== "object") return null;
  const c = x as Record<string, unknown>;
  if (typeof c.outcome !== "string" || !OUTCOME_IDS.has(c.outcome)) return null;
  return { at: str(c.at, 40), by: str(c.by, 120), outcome: c.outcome as VmLogged, note: str(c.note, 300) };
}

function cleanRow(x: unknown): VmRow | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  if (typeof r.cat !== "string" || !CAT_IDS.has(r.cat)) return null;
  const qty = typeof r.qty === "number" && Number.isFinite(r.qty) && r.qty >= 0 ? Math.round(r.qty) : null;
  const outcome = migrateOutcome(r);
  return {
    id: str(r.id, 40) || `r-${rid()}`,
    cat: r.cat as VmCatId,
    requirement: str(r.requirement, 160),
    qty,
    vendor: str(r.vendor, 120),
    phone: str(r.phone, 40),
    outcome,
    followUpAt: outcome === "callback" || outcome === "noanswer" ? day(r.followUpAt) : "",
    assignee: str(r.assignee, 80),
    notes: str(r.notes, 600),
    log: Array.isArray(r.log) ? r.log.map(cleanCall).filter((c): c is VmCall => c !== null).slice(-LOG_MAX) : [],
  };
}

/** a saved or imported checklist, with missing fields filled in; null when it isn't one */
export function cleanSheet(x: unknown): VmSheet | null {
  if (!x || typeof x !== "object") return null;
  const s = x as Record<string, unknown>;
  if (typeof s.id !== "string" || !s.id || !Array.isArray(s.rows)) return null;
  const e = (s.event && typeof s.event === "object" ? s.event : {}) as Record<string, unknown>;
  return {
    id: s.id,
    event: { name: str(e.name, 120), location: str(e.location, 160), date: day(e.date), coordinator: str(e.coordinator, 80) },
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

/** case- and space-insensitive vendor name, "" for none */
export const vendorKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
export const isContact = (r: VmRow) => !!(r.vendor.trim() || r.phone.trim());
export const isOpen = (r: VmRow) => r.outcome !== "confirmed" && r.outcome !== "declined";
export const needsFollowUp = (r: VmRow) => r.outcome === "callback" || r.outcome === "noanswer";
export const isOverdue = (r: VmRow, today: string) => needsFollowUp(r) && !!r.followUpAt && r.followUpAt < today;

/** a call's result for one row, logged; a follow-up date only stays for call back and no answer */
export function logCall(r: VmRow, outcome: VmLogged, o: { by: string; at?: string; note?: string; followUpAt?: string }): VmRow {
  const follow = outcome === "callback" || outcome === "noanswer";
  return {
    ...r,
    outcome,
    followUpAt: follow ? day(o.followUpAt) : "",
    log: [...r.log, { at: o.at ?? new Date().toISOString(), by: o.by, outcome, note: (o.note ?? "").trim().slice(0, 300) }].slice(-LOG_MAX),
  };
}

/** logs the call on a row and, with `all`, on every other open row from the same vendor */
export function applyCall(rows: VmRow[], rowId: string, outcome: VmLogged, o: Parameters<typeof logCall>[2] & { all?: boolean }): VmRow[] {
  const target = rows.find((r) => r.id === rowId);
  if (!target) return rows;
  const key = vendorKey(target.vendor);
  return rows.map((r) => (r.id === rowId || (o.all && key && vendorKey(r.vendor) === key && isOpen(r)) ? logCall(r, outcome, o) : r));
}

/** the rows from a vendor, for the panel */
export const sameVendor = (rows: VmRow[], r: VmRow) => {
  const key = vendorKey(r.vendor);
  return key ? rows.filter((x) => vendorKey(x.vendor) === key) : [r];
};

export interface VmCounts {
  rows: number;
  contacts: number;
  called: number;
  toCall: number;
  followUps: number;
  overdue: number;
  pending: number;
  confirmed: number;
  declined: number;
}

export function counts(rows: VmRow[], today = ""): VmCounts {
  return {
    rows: rows.length,
    contacts: rows.filter(isContact).length,
    called: rows.filter((r) => r.outcome !== "").length,
    toCall: rows.filter((r) => r.outcome === "").length,
    followUps: rows.filter(needsFollowUp).length,
    overdue: today ? rows.filter((r) => isOverdue(r, today)).length : 0,
    pending: rows.filter(isOpen).length,
    confirmed: rows.filter((r) => r.outcome === "confirmed").length,
    declined: rows.filter((r) => r.outcome === "declined").length,
  };
}

export function summary(s: VmSheet, today = ""): VmCounts & { byCat: { cat: VmCategory; counts: VmCounts }[] } {
  return { ...counts(s.rows, today), byCat: VM_CATEGORIES.map((cat) => ({ cat, counts: counts(s.rows.filter((r) => r.cat === cat.id), today) })) };
}

export type VmView = "to-call" | "follow-up" | "confirmed" | "all";
export const VM_VIEWS: { id: VmView; label: string }[] = [
  { id: "to-call", label: "To call" },
  { id: "follow-up", label: "Follow-up" },
  { id: "confirmed", label: "Confirmed" },
  { id: "all", label: "All" },
];

/** the rows a view shows, in sheet order; Follow-up puts the soonest date first (undated last) */
export function filterRows(rows: VmRow[], f: { view?: VmView; q?: string; assignee?: string }): VmRow[] {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const out = rows.filter((r) => {
    if (f.view === "to-call" && r.outcome !== "") return false;
    if (f.view === "follow-up" && !needsFollowUp(r)) return false;
    if (f.view === "confirmed" && r.outcome !== "confirmed") return false;
    if (f.assignee && r.assignee.trim().toLowerCase() !== f.assignee.toLowerCase()) return false;
    if (!words.length) return true;
    const text = [r.requirement, r.vendor, r.phone, r.assignee, r.notes, catLabel(r.cat)].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  if (f.view === "follow-up") out.sort((a, b) => (a.followUpAt || "9999").localeCompare(b.followUpAt || "9999"));
  return out;
}

/** the team members named on a checklist, for the filter */
export const assigneesOf = (rows: VmRow[]) => [...new Set(rows.map((r) => r.assignee.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

// ---------- paste a list ----------

const GUESSES: [RegExp, VmCatId][] = [
  [/\b(cordless|mic|mics|microphones?|speakers?|tops?|base|bass|sub|subwoofer|amp|mixer|sound|pa|dj config|console)\b/i, "sound"],
  [/\b(emcee|mc|anchor|dj|band|singer|dancers?|performers?|magician|artists?|musicians?|nadaswaram|chenda)\b/i, "entertainment"],
  [/\b(hostess(es)?|ushers?|hospitality|butlers?|welcome staff)\b/i, "hostesses"],
  [/\b(cake|catering|caterer|food|drinks?|mocktails?|counters?|dessert|snacks?|waiters?|buffet)\b/i, "catering"],
  [/\b(lights?|lighting|uplights?|par|moving heads?|fairy|led|cold pyro|haze|spotlights?)\b/i, "lighting"],
  [/\b(stage|backdrop|d[ée]cor|flowers?|floral|arch|mandap|installation|centrepieces?|centerpieces?|props?)\b/i, "stage"],
  [/\b(security|guards?|bouncers?|first aid|ambulance|fire)\b/i, "security"],
  [/\b(cars?|bus|buses|shuttles?|tempo|van|valet|transport|driver)\b/i, "transport"],
  [/\b(generator|genset|power|ups|electrician|cabling|kva)\b/i, "power"],
  [/\b(tables?|chairs?|cross ?back|tiffany|chiavari|sofas?|linen|tents?|rentals?|furniture|cutlery|crockery|photo|video)\b/i, "vendors"],
];

export const guessCategory = (text: string): VmCatId => GUESSES.find(([re]) => re.test(text))?.[1] ?? "vendors";

export interface ParsedItem {
  qty: number | null;
  item: string;
  vendor: string;
  cat: VmCatId;
}

const tidy = (s: string) => {
  const t = s.replace(/^[\s\-–•*·.,:;]+|[\s\-–•*·.,:;]+$/g, "").replace(/\s+/g, " ");
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};

/** "2 Cordless", "Single 2 Tops", "DJ config" → quantity (the first number, or null) and the words left */
function splitQty(part: string): { qty: number | null; item: string } {
  const m = /(\d+)/.exec(part);
  if (!m) return { qty: null, item: tidy(part) };
  const item = tidy(part.slice(0, m.index) + " " + part.slice(m.index + m[1].length));
  return { qty: Math.min(Number(m[1]), 100000), item };
}

/**
 * One item per line. The first number is the quantity (none means unknown). "Swathi Sounds + 2 Cordless + DJ config"
 * is a vendor and what they supply: when a line has "+" and its first part has no number, that part is the vendor.
 * The category is a guess from the words; the paste dialog shows everything to correct before adding.
 */
export function parseList(text: string): ParsedItem[] {
  const out: ParsedItem[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("+").map((p) => p.trim()).filter(Boolean);
    let vendor = "";
    let items = parts;
    if (parts.length > 1 && !/\d/.test(parts[0])) {
      vendor = tidy(parts[0]);
      items = parts.slice(1);
    }
    for (const p of items) {
      const { qty, item } = splitQty(p);
      if (!item) continue;
      out.push({ qty, item, vendor, cat: guessCategory(`${item} ${vendor}`) });
    }
  }
  return out.slice(0, 300);
}

export const rowsFromParsed = (items: ParsedItem[]): VmRow[] =>
  items.filter((p) => p.item.trim()).map((p) => ({ ...blankRow(p.cat, p.item.trim().slice(0, 160)), qty: p.qty, vendor: p.vendor.trim().slice(0, 120) }));
