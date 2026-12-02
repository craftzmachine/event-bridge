// The master delete: removing an event (or every event, a "clean sheet") with everything connected to it, behind a
// password. Like sign-in, this is a browser-side gate against a slip of the hand, not security: only a hash of the
// password is kept here, never the password. Pure, so masterDelete.test.ts checks it.
import type { Proposal } from "../types";
import { sha256 } from "../auth/sha256";
import { eventsFor } from "./events";
import type { Lead } from "./crm";
import type { TeamTask } from "./tasks";

/** sha256("event-bridge-master:" + password). To change the password, put the new hash here. */
const MASTER_HASH = "0d4387ce01b82be6ef5157704d42806c1f7b39efd6d1e96e6bf384d4b2032201";

/** .btn-ghost is unlayered CSS, so the danger colours go inline (Tailwind utilities would lose to it) */
export const DANGER = { borderColor: "var(--danger-line)", color: "var(--danger-ink)", background: "var(--danger-soft)" } as const;

/** spaces and dashes are ignored, so "98462 56246" works too */
export const checkMaster = (typed: string, hash = MASTER_HASH) => sha256(`event-bridge-master:${typed.normalize("NFKC").replace(/[\s-]/g, "")}`) === hash;

/** what a clean sheet removes: every event (accepted or dated proposals, lost ones included) */
export const allEvents = (list: Proposal[], today: string) => eventsFor(list, "all", today);

/** what goes with these events besides the proposals: the CRM enquiries that became them and their team tasks */
export function connected(ids: string[], leads: Lead[], tasks: TeamTask[]) {
  const pick = new Set(ids);
  return {
    leads: leads.filter((l) => !!l.proposalId && pick.has(l.proposalId)),
    tasks: tasks.filter((t) => !!t.eventId && pick.has(t.eventId)),
  };
}

/** the server links an event has (RSVP link, shared page or PDF, client portal), to turn off with it */
export const serverLinks = (p: Proposal) => ({
  rsvp: p.guestList?.rsvp?.shareId,
  shares: [p.shareId, p.portalShareId].filter((x): x is string => !!x),
});

/** the picture ids its invitation card uses, kept in this device's card-image store */
export const cardImageIds = (p: Proposal) => (p.guestList?.rsvp?.card?.els ?? []).flatMap((e: object) => ("imageId" in e && typeof e.imageId === "string" ? [e.imageId] : []));
