// Ctrl+K quick search: one index over the apps, this device's weddings and proposals, enquiries, vendors, team
// tasks and floor plans, ranked as you type. Pure, so quickSearch.test.ts checks it; the dialog is
// src/components/QuickSearch.tsx and adds help steps from src/lib/help.ts on top.
import type { Proposal } from "../types";
import type { Lead } from "./crm";
import type { Vendor } from "./vendors";
import type { TeamTask } from "./tasks";
import type { FloorPlan } from "./floorPlans";
import { APPS } from "./nav";
import type { IconName } from "./nav";
import { eventDates } from "./proposal";
import { formatDates } from "./format";

export type QuickKind = "app" | "action" | "wedding" | "proposal" | "enquiry" | "vendor" | "task" | "plan" | "help";

export interface QuickItem {
  key: string;
  kind: QuickKind;
  title: string;
  meta: string;
  icon: IconName;
  /** where it goes; a proposal without dates opens in the Studio instead (openId) */
  href?: string;
  openId?: string;
  /** lower-cased words to match */
  text: string;
}

export const KIND_LABEL: Record<QuickKind, string> = { app: "Apps", action: "Actions", wedding: "Weddings", proposal: "Proposals", enquiry: "Enquiries", vendor: "Vendors", task: "Tasks", plan: "Floor plans", help: "Help" };
const ORDER: QuickKind[] = ["app", "action", "wedding", "proposal", "enquiry", "vendor", "plan", "task", "help"];

/** things to do straight away: each page opens its form when the address asks (#/crm?new; see takeIntent) */
export const ACTIONS: QuickItem[] = [
  { key: "do:proposal", kind: "action", title: "New proposal", meta: "Start a quotation in Proposal Studio", icon: "file", href: "#/studio?new", text: "new create proposal quotation quote" },
  { key: "do:expense", kind: "action", title: "Record an expense", meta: "With its GPay screenshot or receipt", icon: "wallet", href: "#/expenses?add", text: "add record new expense spend receipt gpay payment" },
  { key: "do:enquiry", kind: "action", title: "New enquiry", meta: "Add a lead to the CRM", icon: "users", href: "#/crm?new", text: "add new enquiry lead client crm" },
  { key: "do:plan", kind: "action", title: "New floor plan", meta: "A layout not tied to a wedding", icon: "plan", href: "#/plans?new", text: "add new create floor plan layout seating" },
  { key: "do:task", kind: "action", title: "Add a task", meta: "A team task with a due date", icon: "check", href: "#/tasks?new", text: "add new task todo to do" },
  { key: "do:vendor", kind: "action", title: "Add a vendor", meta: "To the vendor rolodex", icon: "book", href: "#/vendors?new", text: "add new vendor supplier rolodex" },
];

const low = (...parts: (string | undefined | null)[]) => parts.filter(Boolean).join(" ").toLowerCase();

export function buildIndex(d: { proposals: Proposal[]; leads?: Lead[]; vendors?: Vendor[]; tasks?: TeamTask[]; plans?: FloorPlan[] }): QuickItem[] {
  const out: QuickItem[] = [
    ...APPS.map((a) => ({ key: `app:${a.id}`, kind: "app" as const, title: a.label, meta: a.description, icon: a.icon, href: a.href, text: low(a.label, a.description) })),
    { key: "app:settings", kind: "app", title: "Settings", meta: "Company details, logo, terms and catalogue", icon: "settings", href: "#/settings", text: "settings company logo terms catalogue gst" },
    { key: "app:help", kind: "app", title: "Help", meta: "How to use each app", icon: "help", href: "#/help", text: "help guide how to" },
    ...ACTIONS,
  ];
  for (const p of d.proposals) {
    const dates = eventDates(p);
    const name = p.client.name || "Untitled client";
    const meta = [dates.length ? formatDates(dates) : "", p.client.venue, p.ref].filter(Boolean).join(" · ");
    const text = low(p.client.name, p.client.venue, p.client.location, p.ref, p.client.contact);
    if (dates.length || p.status === "accepted") out.push({ key: `w:${p.id}`, kind: "wedding", title: name, meta, icon: "calendar", href: `#/events/${p.id}`, text });
    else out.push({ key: `p:${p.id}`, kind: "proposal", title: name, meta: meta || "Draft proposal", icon: "file", openId: p.id, text });
  }
  for (const l of d.leads ?? []) out.push({ key: `l:${l.id}`, kind: "enquiry", title: l.name, meta: [l.source, l.dates[0], l.phone].filter(Boolean).join(" · "), icon: "users", href: "#/crm", text: low(l.name, l.phone, l.email, l.source) });
  for (const v of d.vendors ?? []) out.push({ key: `v:${v.id}`, kind: "vendor", title: v.name, meta: [v.category, v.phone].filter(Boolean).join(" · "), icon: "book", href: "#/vendors", text: low(v.name, v.category, v.phone) });
  for (const t of d.tasks ?? []) out.push({ key: `t:${t.id}`, kind: "task", title: t.title, meta: t.due ? `Due ${t.due}` : "Team task", icon: "check", href: "#/tasks", text: low(t.title) });
  for (const f of d.plans ?? []) out.push({ key: `f:${f.id}`, kind: "plan", title: f.name, meta: [f.venue, `${f.layout?.items.length ?? 0} items`].filter(Boolean).join(" · "), icon: "plan", href: `#/plans/${f.id}`, text: low(f.name, f.venue) });
  return out;
}

/**
 * Items holding every word of the query, best first: a title that starts with the query, then a word in the title
 * that does, then anywhere; apps lead on equal footing. An empty query gives the apps, then the actions.
 */
export function rank(items: QuickItem[], query: string, limit = 30): QuickItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.filter((i) => i.kind === "app" || i.kind === "action");
  const terms = q.split(/\s+/);
  const scored: { i: QuickItem; s: number; n: number }[] = [];
  items.forEach((i, n) => {
    const title = i.title.toLowerCase();
    const hay = `${title} ${i.text}`;
    if (!terms.every((t) => hay.includes(t))) return;
    let s = title.startsWith(q) ? 30 : title.split(/\s+/).some((w) => w.startsWith(terms[0])) ? 20 : 10;
    if (i.kind === "app") s += 5;
    scored.push({ i, s, n });
  });
  return scored.sort((a, b) => b.s - a.s || ORDER.indexOf(a.i.kind) - ORDER.indexOf(b.i.kind) || a.n - b.n).slice(0, limit).map((x) => x.i);
}
