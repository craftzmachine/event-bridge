// Short messages that float at the bottom of the screen and go by themselves, optionally with an Undo. Deleting
// something reversible happens at once and offers Undo here, instead of asking first. Toaster.tsx shows them.
import { useEffect, useRef } from "react";

export interface Toast {
  id: number;
  message: string;
  undo?: () => void;
  ms: number;
}

let list: Toast[] = [];
let next = 1;
const subs = new Set<(list: Toast[]) => void>();
const emit = () => {
  for (const s of subs) s(list);
};

/** shows a message for a few seconds (longer with Undo); at most three at once */
export function toast(message: string, opts: { undo?: () => void; ms?: number } = {}): number {
  const t: Toast = { id: next++, message, undo: opts.undo, ms: opts.ms ?? (opts.undo ? 8000 : 4000) };
  list = [...list.slice(-2), t];
  emit();
  setTimeout(() => dismiss(t.id), t.ms);
  return t.id;
}

export function dismiss(id: number) {
  if (!list.some((t) => t.id === id)) return;
  list = list.filter((t) => t.id !== id);
  emit();
}

export function subscribe(fn: (list: Toast[]) => void): () => void {
  subs.add(fn);
  fn(list);
  return () => {
    subs.delete(fn);
  };
}

/** a list with the item put back at its old index (or at the end), unless it's already there */
export const putBack = <T extends { id: string }>(list: T[], item: T, index: number): T[] =>
  list.some((x) => x.id === item.id) ? list : [...list.slice(0, Math.max(0, index)), item, ...list.slice(Math.max(0, index))];

// ---------- one-off actions asked for in the address ----------
/** true (once) when the address asks for an action such as #/crm?new; the ?… is then dropped from the address */
export function takeIntent(word: "new" | "add"): boolean {
  const [path, q] = window.location.hash.split("?");
  if (!q || !q.split("&").includes(word)) return false;
  history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}${path}`);
  // replaceState fires no hashchange: tell App, so its copy of the address drops the ?… too and the same action
  // asked for again is a change it notices
  window.dispatchEvent(new Event(INTENT_EVENT));
  return true;
}
export const INTENT_EVENT = "event-bridge:intent";

/** runs `fn` when the address asks for `word`: on arrival, and again each time it's asked while the page is open */
export function useIntent(word: "new" | "add", fn: () => void) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    const check = () => {
      if (takeIntent(word)) latest.current();
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [word]);
}
