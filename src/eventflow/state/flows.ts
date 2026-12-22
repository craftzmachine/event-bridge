// Flows that belong to no wedding, and the team's own templates: kept in this browser. One store per key, outside
// React, so an Undo pressed after its page closed still lands, and every open copy (other tabs too) agrees.
import { useSyncExternalStore } from "react";
import type { FlowTemplate, SoloFlow } from "../core/types";
import { isDate, todayISO } from "../core/dates";
import { planOf, readPlan } from "../core/engine";

export const FLOWS_KEY = "event-bridge.flows.v1";
export const TEMPLATES_KEY = "event-bridge.flow-templates.v1";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function readFlow(x: unknown): SoloFlow | null {
  const f = x as Partial<SoloFlow> | null;
  if (!f || typeof f !== "object" || typeof f.id !== "string" || !f.id || !f.doc || typeof f.doc !== "object") return null;
  const start = isDate(f.start) ? f.start : "";
  const end = isDate(f.end) && start && f.end >= start ? f.end : start;
  const createdAt = isNaN(Date.parse(str(f.createdAt))) ? new Date().toISOString() : str(f.createdAt);
  const steps = f.doc.steps && typeof f.doc.steps === "object" ? f.doc.steps : {};
  const doc = { owner: str(f.doc.owner) || undefined, cover: str(f.doc.cover) || undefined, plan: planOf(f.doc), steps };
  return { id: f.id, name: str(f.name), place: str(f.place), start, end, createdAt, updatedAt: str(f.updatedAt) || createdAt, doc };
}

function readTemplate(x: unknown): FlowTemplate | null {
  const t = x as Partial<FlowTemplate> | null;
  const plan = t && typeof t === "object" ? readPlan(t.plan) : null;
  return plan && typeof t!.id === "string" && t!.id ? { id: t!.id, name: str(t!.name) || "Untitled template", plan } : null;
}

const readAll = <T,>(x: unknown, read: (x: unknown) => T | null): T[] =>
  (Array.isArray(x) ? x : []).flatMap((i) => {
    const item = read(i);
    return item ? [item] : [];
  });

function createStore<T extends { id: string }>(key: string, read: (x: unknown) => T | null) {
  let cache: T[] | null = null;
  const subs = new Set<() => void>();
  const load = (): T[] => {
    try {
      return readAll(JSON.parse(localStorage.getItem(key) ?? "[]"), read);
    } catch {
      return [];
    }
  };
  const get = () => (cache ??= load());
  const change = (fn: (list: T[]) => T[]) => {
    // nobody is subscribed (the page closed): another tab may have written since, so read again first
    if (!subs.size) cache = null;
    cache = fn(get());
    try {
      localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      /* storage full or blocked: the change lasts for this visit */
    }
    subs.forEach((s) => s());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== key && e.key !== null) return;
    cache = null;
    subs.forEach((s) => s());
  };
  const subscribe = (fn: () => void) => {
    if (!subs.size) window.addEventListener("storage", onStorage);
    subs.add(fn);
    return () => {
      subs.delete(fn);
      if (!subs.size) window.removeEventListener("storage", onStorage);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, get, get),
    add: (item: T, index = 0) => change((l) => (l.some((x) => x.id === item.id) ? l : [...l.slice(0, index), item, ...l.slice(index)])),
    update: (id: string, fn: (item: T) => T) => change((l) => l.map((x) => (x.id === id ? fn(x) : x))),
    remove: (id: string) => change((l) => l.filter((x) => x.id !== id)),
    /** adds items from a file, replacing ones with the same id */
    merge: (items: T[]) => change((l) => [...items, ...l.filter((x) => !items.some((y) => y.id === x.id))]),
    indexOf: (id: string) => get().findIndex((x) => x.id === id),
  };
}

export const flowStore = createStore(FLOWS_KEY, readFlow);
export const templateStore = createStore(TEMPLATES_KEY, readTemplate);

/** "f-" keeps these ids apart from a host's, which share the same address. */
export const newFlowId = () => `f-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;

const FORMAT = "event-flow";
export function downloadFlows(flows: SoloFlow[], templates: FlowTemplate[]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: FORMAT, v: 1, flows, templates }, null, 2)], { type: "application/json" }));
  a.download = `Event_flows_${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** What an exported file holds; null when it isn't one. */
export function parseFlows(text: string): { flows: SoloFlow[]; templates: FlowTemplate[] } | null {
  try {
    const x = JSON.parse(text);
    return x?.format === FORMAT ? { flows: readAll(x.flows, readFlow), templates: readAll(x.templates, readTemplate) } : null;
  } catch {
    return null;
  }
}
