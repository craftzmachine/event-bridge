// The wedding day's run of show (the event workspace's Day-of tab): timed items per function, who they involve,
// who else may see them, and delays that move one item or everything after it. Pure, so tests run it in Node.
// Internal for now: nothing here reaches a client output (pageSnapshot/portalSnapshot pick their own fields).
import type { DayAudience, DayItem, DayItemState, EventFunction, Proposal } from "../types";
import { isTime } from "./invite";
import { sheetFor } from "./coordination";
import { functionsOf } from "./functions";

export const DURATIONS = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180];
export const DELAYS = [5, 10, 15, 30];
export const AUDIENCES: { id: DayAudience; label: string; hint: string }[] = [
  { id: "couple", label: "Couple", hint: "Shown in the family's portal" },
  { id: "vendors", label: "All vendors", hint: "Every vendor, not only the tagged ones" },
  { id: "guests", label: "Guests", hint: "Shown on the RSVP page" },
];

const rid = () => Math.random().toString(36).slice(2, 10);

/** "18:40" → 1120; anything else → null */
export const toMins = (t: string | undefined): number | null => (isTime(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
/** 1120 → "18:40", wrapping past midnight */
export const fromMins = (n: number): string => {
  const m = ((Math.round(n) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** when an item ends, or "" for an untimed item or a moment */
export const endOf = (i: DayItem): string => {
  const t = toMins(i.time);
  return t === null || !i.mins ? "" : fromMins(t + i.mins);
};
/** "15 min", "1 h 30 min" */
export const minsLabel = (n: number) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ""}`);

export function newItem(fn: string, patch: Partial<DayItem> = {}): DayItem {
  return { id: rid(), fn, time: "", mins: 0, title: "", place: "", notes: "", vendors: [], owner: "", audience: [], state: "todo", ...patch };
}

/** Tolerant read of a saved item (older or hand-edited data); null when it isn't one. */
function readItem(x: unknown): DayItem | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Partial<DayItem>;
  if (typeof o.id !== "string" || typeof o.title !== "string") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    ...newItem(str(o.fn)),
    ...o,
    time: isTime(o.time) ? o.time : "",
    planned: isTime(o.planned) ? o.planned : undefined,
    mins: typeof o.mins === "number" && o.mins >= 0 ? o.mins : 0,
    place: str(o.place),
    notes: str(o.notes),
    owner: str(o.owner),
    vendors: Array.isArray(o.vendors) ? o.vendors.filter((v): v is string => typeof v === "string") : [],
    audience: Array.isArray(o.audience) ? o.audience.filter((a): a is DayAudience => a === "couple" || a === "guests" || a === "vendors") : [],
    state: o.state === "live" || o.state === "done" ? o.state : "todo",
  };
}

/** Timed items in time order, then untimed ones in the order they were added. */
export function sortItems(items: DayItem[]): DayItem[] {
  return items
    .map((i, n) => ({ i, n, t: toMins(i.time) }))
    .sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.n - b.n)
    .map((x) => x.i);
}

/** Every saved item, cleaned. */
export const allItems = (p: Proposal): DayItem[] => (Array.isArray(p.dayOf?.items) ? p.dayOf.items.map(readItem).filter((i): i is DayItem => !!i) : []);

/** The proposal's function ids, or [""] when it has none (as sheetFunctions gives). */
const functionIds = (p: Proposal) => {
  const ids = functionsOf(p).map((f) => f.id);
  return ids.length ? ids : [""];
};

/** One function's items, in running order. An item whose function no longer exists belongs to the first. */
export function itemsOf(p: Proposal, fn: string, fnIds: string[] = functionIds(p)): DayItem[] {
  const first = fnIds[0] ?? "";
  return sortItems(allItems(p).filter((i) => (fnIds.includes(i.fn) ? i.fn : first) === fn));
}

/** The proposal with that item saved (added when new). */
export function putItem(p: Proposal, item: DayItem): Proposal {
  const items = allItems(p);
  const at = items.findIndex((i) => i.id === item.id);
  return { ...p, dayOf: { items: at < 0 ? [...items, item] : items.map((i, n) => (n === at ? item : i)) } };
}

/** The proposal without that item, and where it was (for Undo). */
export function dropItem(p: Proposal, id: string): { p: Proposal; item?: DayItem; index: number } {
  const items = allItems(p);
  const index = items.findIndex((i) => i.id === id);
  if (index < 0) return { p, index };
  return { p: { ...p, dayOf: { items: items.filter((_, n) => n !== index) } }, item: items[index], index };
}

/** Puts a removed item back where it was. */
export function restoreItem(p: Proposal, item: DayItem, index: number): Proposal {
  const items = allItems(p).filter((i) => i.id !== item.id);
  items.splice(Math.min(index, items.length), 0, item);
  return { ...p, dayOf: { items } };
}

/** Items from the coordination sheet's execution timeline that the run of show doesn't have yet (matched by title). */
export function fromCoordination(p: Proposal, fn: EventFunction): DayItem[] {
  const have = new Set(allItems(p).filter((i) => i.fn === fn.id).map((i) => i.title.trim().toLowerCase()));
  return sheetFor(p, fn)
    .timeline.filter((c) => c.action.trim() && !have.has(c.action.trim().toLowerCase()))
    .map((c) => newItem(fn.id, { title: c.action.trim(), owner: c.owner.trim(), time: isTime(c.time) ? c.time : "" }));
}

export interface TimeChange {
  id: string;
  title: string;
  from: string;
  to: string;
}

/**
 * What a delay would change: the item alone, or it and every later timed item of the same function. Finished
 * items never move; untimed items have nothing to move. Negative minutes bring things forward.
 */
export function planDelay(items: DayItem[], id: string, mins: number, scope: "one" | "after"): TimeChange[] {
  const target = items.find((i) => i.id === id);
  const start = toMins(target?.time);
  if (!target || start === null || !mins) return [];
  return items
    .filter((i) => i.state !== "done" && i.fn === target.fn)
    .filter((i) => (scope === "one" ? i.id === id : i.id === id || (toMins(i.time) ?? -1) >= start))
    .map((i) => ({ id: i.id, title: i.title, from: i.time, to: fromMins((toMins(i.time) as number) + mins) }));
}

/** The proposal with those time changes made; each item keeps its first planned time. */
export function applyChanges(p: Proposal, changes: TimeChange[]): Proposal {
  const by = new Map(changes.map((c) => [c.id, c]));
  return { ...p, dayOf: { items: allItems(p).map((i) => (by.has(i.id) ? { ...i, planned: i.planned ?? i.time, time: by.get(i.id)!.to } : i)) } };
}

/** Who a change to these items reaches beyond the team. */
export function affected(items: DayItem[], ids: string[]): { vendors: string[]; allVendors: boolean; couple: boolean; guests: boolean } {
  const hit = items.filter((i) => ids.includes(i.id));
  const vendors = [...new Set(hit.flatMap((i) => i.vendors.map((v) => v.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b));
  return {
    vendors,
    allVendors: hit.some((i) => i.audience.includes("vendors")),
    couple: hit.some((i) => i.audience.includes("couple")),
    guests: hit.some((i) => i.audience.includes("guests")),
  };
}

/** The item moved to a new state, recording when it started or finished. */
export function withState(i: DayItem, state: DayItemState, at = new Date().toISOString()): DayItem {
  if (state === "todo") return { ...i, state, startedAt: undefined, doneAt: undefined };
  if (state === "live") return { ...i, state, startedAt: i.startedAt ?? at, doneAt: undefined };
  return { ...i, state, startedAt: i.startedAt ?? at, doneAt: at };
}

/**
 * The live view of one function: what's on now, what's next, the rest, and what's done. `now` is minutes since
 * midnight on the function's day (null on any other day), which gives how late the next item is running.
 */
export function liveView(items: DayItem[], now: number | null) {
  const sorted = sortItems(items);
  const todo = sorted.filter((i) => i.state === "todo");
  const next = todo[0];
  const due = toMins(next?.time);
  return {
    now: sorted.filter((i) => i.state === "live"),
    next,
    later: todo.slice(1),
    done: sorted.filter((i) => i.state === "done"),
    lateBy: now !== null && due !== null && now > due ? now - due : 0,
  };
}
