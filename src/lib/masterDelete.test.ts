import { describe, expect, it } from "vitest";
import { sha256 } from "../auth/sha256";
import { checkMaster, connected, serverLinks } from "./masterDelete";
import type { Lead } from "./crm";
import type { TeamTask } from "./tasks";
import type { Proposal } from "../types";

describe("master delete", () => {
  // a throwaway password and its hash, never the real one
  const hash = sha256("event-bridge-master:12345");

  it("accepts only the master password, ignoring spaces and dashes", () => {
    expect(checkMaster("12345", hash)).toBe(true);
    expect(checkMaster(" 123 45 ", hash)).toBe(true);
    expect(checkMaster("123-45", hash)).toBe(true);
    expect(checkMaster("12346", hash)).toBe(false);
    expect(checkMaster("", hash)).toBe(false);
  });

  it("takes the enquiries and team tasks linked to the deleted events, and nothing else", () => {
    const leads = [{ id: "l1", proposalId: "a" }, { id: "l2", proposalId: "b" }, { id: "l3" }] as Lead[];
    const tasks = [{ id: "t1", eventId: "a" }, { id: "t2" }, { id: "t3", eventId: "c" }] as TeamTask[];
    const c = connected(["a", "c"], leads, tasks);
    expect(c.leads.map((l) => l.id)).toEqual(["l1"]);
    expect(c.tasks.map((t) => t.id)).toEqual(["t1", "t3"]);
  });

  it("lists the server links to turn off", () => {
    const p = { shareId: "s1", portalShareId: "s2", guestList: { guests: [], rsvp: { shareId: "r1" } } } as unknown as Proposal;
    expect(serverLinks(p)).toEqual({ rsvp: "r1", shares: ["s1", "s2"] });
  });
});
