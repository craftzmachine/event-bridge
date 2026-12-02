// Deletes events with everything connected to them (see src/lib/masterDelete.ts): the proposal itself (guests, RSVP
// replies, layouts and seating, checklist, coordination sheets, payments, questionnaires all live inside it), its
// expenses, advances and handovers, its invitation pictures, the CRM enquiries that became it and its team tasks.
// Its links on the server (RSVP link, shared page or PDF, client portal) are turned off first, as far as the server
// answers; this device's data goes either way.
import type { Proposal } from "../types";
import { api } from "../lib/api";
import { cardImageIds, connected, serverLinks } from "../lib/masterDelete";
import { isLead } from "../lib/crm";
import { isTeamTask } from "../lib/tasks";
import { readList, writeList } from "./local";
import { LEADS_KEY } from "./crm";
import { TASKS_KEY } from "./tasks";
import { wipeEvent } from "./expenses";
import { deleteCardImages } from "./cardImages";

export interface DeleteReport {
  events: number;
  leads: number;
  tasks: number;
  /** server links that couldn't be turned off (offline, or signed out of the server) */
  linksLeft: number;
}

export async function deleteEvents(events: Proposal[], remove: (id: string) => void): Promise<DeleteReport> {
  const ids = events.map((p) => p.id);
  let linksLeft = 0;
  for (const p of events) {
    const { rsvp, shares } = serverLinks(p);
    const calls = [...(rsvp ? [`staff/rsvp?id=${rsvp}`] : []), ...shares.map((id) => `shares?id=${id}`)];
    for (const path of calls) {
      try {
        await api(path, { method: "DELETE" });
      } catch (e) {
        // already gone on the server is fine
        if ((e as { status?: number }).status !== 404) linksLeft++;
      }
    }
  }
  const leads = readList(LEADS_KEY, isLead);
  const tasks = readList(TASKS_KEY, isTeamTask);
  const linked = connected(ids, leads, tasks);
  const goneLeads = new Set(linked.leads.map((l) => l.id));
  const goneTasks = new Set(linked.tasks.map((t) => t.id));
  writeList(LEADS_KEY, leads.filter((l) => !goneLeads.has(l.id)));
  writeList(TASKS_KEY, tasks.filter((t) => !goneTasks.has(t.id)));
  for (const p of events) {
    try {
      await wipeEvent(p.id);
    } catch {
      /* IndexedDB blocked: there were no expenses stored here */
    }
    const pics = cardImageIds(p);
    if (pics.length) await deleteCardImages(pics).catch(() => {});
    remove(p.id);
  }
  return { events: events.length, leads: linked.leads.length, tasks: linked.tasks.length, linksLeft };
}
