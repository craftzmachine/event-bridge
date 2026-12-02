// Writes the sample wedding (src/lib/sampleData.ts) into the stores on this device, and takes it out again. Proposals
// go through the app's own proposal store (passed in, so the open lists update); the office lists through their keys;
// expenses through the expenses IndexedDB. Only records whose id starts with SAMPLE_PREFIX are ever removed.
import type { Proposal } from "../types";
import type { SampleData } from "../lib/sampleData";
import { isLead } from "../lib/crm";
import { isVendor } from "../lib/vendors";
import { isTeamTask } from "../lib/tasks";
import { isFloorPlan } from "../lib/floorPlans";
import { readList, writeList } from "./local";
import { LEADS_KEY } from "./crm";
import { VENDORS_KEY } from "./vendors";
import { TASKS_KEY } from "./tasks";
import { FLOOR_PLANS_KEY } from "./floorPlans";
import { clearExpenses, listExpenses, putExpenses } from "./expenses";

/** every stored sample record's id starts with this (the builder is lazy-loaded, so these live here) */
export const SAMPLE_PREFIX = "sample-";
export const isSample = (x: { id: string } | string) => (typeof x === "string" ? x : x.id).startsWith(SAMPLE_PREFIX);
/** the list without sample records */
export const withoutSample = <T extends { id: string }>(list: T[]): T[] => list.filter((x) => !isSample(x));

export interface ProposalStore {
  list: Proposal[];
  importMany: (items: Proposal[]) => void;
  remove: (id: string) => void;
}

const LISTS = [
  { key: LEADS_KEY, is: isLead },
  { key: VENDORS_KEY, is: isVendor },
  { key: TASKS_KEY, is: isTeamTask },
  { key: FLOOR_PLANS_KEY, is: isFloorPlan },
] as const;

/** true when any sample record is on this device */
export const hasSample = (proposals: Proposal[]) => proposals.some(isSample) || LISTS.some(({ key, is }) => readList(key, is as (x: unknown) => x is { id: string }).some(isSample));

export async function loadSample(data: SampleData, store: ProposalStore) {
  store.importMany([data.proposal]);
  const add = <T extends { id: string }>(key: string, is: (x: unknown) => x is T, items: T[]) => writeList(key, [...items, ...withoutSample(readList(key, is))]);
  add(LEADS_KEY, isLead, data.leads);
  add(VENDORS_KEY, isVendor, data.vendors);
  add(TASKS_KEY, isTeamTask, data.tasks);
  add(FLOOR_PLANS_KEY, isFloorPlan, data.plans);
  try {
    // an IndexedDB open held up by another tab can wait forever, which left the button busy: give up after 5 s
    await Promise.race([putExpenses(data.expenses), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 5000))]);
  } catch {
    /* IndexedDB blocked or slow: the sample works without its expenses */
  }
}

export async function removeSample(store: ProposalStore) {
  const ids = store.list.filter(isSample).map((p) => p.id);
  for (const id of ids) store.remove(id);
  for (const { key, is } of LISTS) {
    const guard = is as (x: unknown) => x is { id: string };
    writeList(key, withoutSample(readList(key, guard)));
  }
  try {
    const all = await listExpenses();
    const byBook = new Map<string, string[]>();
    for (const e of all.filter((x) => isSample(x) || isSample(x.eventId))) byBook.set(e.eventId, [...(byBook.get(e.eventId) ?? []), e.id]);
    for (const [book, list] of byBook) await clearExpenses(book, list);
  } catch {
    /* IndexedDB blocked: nothing was stored there */
  }
}
