// Shared by the Visualize Proposal page and "Share with client" in the Builder.
import type { TableDesign } from "./foodSeating";

/** Mirrors server/visualize.ts `forStaff`: what staff may see of a share. */
export interface Share {
  id: string;
  token: string;
  client: string;
  title: string;
  kind: "pdf" | "xlsx" | "page" | "portal" | "experience" | "games" | "food-seating";
  fileName: string;
  size: number;
  pages?: number;
  sheets?: number;
  createdAt: number;
  expiresAt: number;
  createdBy: string;
  views: number;
  lastViewedAt?: number;
  expired: boolean;
  /** the Proposal Studio proposal it was shared from, when shared from the Builder */
  proposalId?: string;
  /** the client's answer on the shared page */
  decision?: ShareDecision;
  /** a portal's questionnaire answers: { [questionnaireId]: { answers, at } } */
  answers?: Record<string, { answers: Record<string, string | string[]>; at: number }>;
  /** when a portal's contents were last refreshed */
  updatedAt?: number;
  /** an Experience Collection link: what the client has ticked and commented, and when they last saved */
  picks?: Record<string, { on: boolean; comment?: string }>;
  picksAt?: number;
  /** a Food Seating link: the guest names by seat, and when the client last saved */
  seats?: Record<string, string>;
  seatsAt?: number;
  /** a Food Seating link: the table staff designed (read it with cleanDesign), and the token of its guests' link once made */
  design?: TableDesign;
  guestToken?: string;
}

/** the short badge and the one-line description of a share's kind, for share lists */
export function kindLabel(s: Pick<Share, "kind" | "pages" | "sheets">): { badge: string; line: string } {
  switch (s.kind) {
    case "pdf":
      return { badge: "PDF", line: `${s.pages} page${s.pages === 1 ? "" : "s"}` };
    case "xlsx":
      return { badge: "XLS", line: `${s.sheets} sheet${s.sheets === 1 ? "" : "s"}` };
    case "page":
      return { badge: "WEB", line: "Web page" };
    case "portal":
      return { badge: "WEB", line: "Client portal" };
    case "experience":
      return { badge: "EXP", line: "Experience Collection" };
    case "games":
      return { badge: "GAME", line: "Bridal Shower Games" };
    case "food-seating":
      return { badge: "SEAT", line: "Food Seating" };
  }
}

export interface ShareDecision {
  kind: "approved" | "changes";
  comment?: string;
  at: number;
}

export const MAX_SHARE_BYTES = 4 * 1024 * 1024;
export const EXPIRY_DAYS = [7, 30, 90];

export const shareLink = (token: string) => `${location.origin}${location.pathname}#/view/${token}`;
export const shortDate = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** Easy to read aloud or type on a phone: no 0/O or 1/l/I. */
export function generatePassword() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const s = Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => abc[n % abc.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

/**
 * Each proposal's latest client answer: from the share recorded on it (`shareId`), or else the newest share
 * made from it. A newer share without an answer yet means there's nothing to show.
 */
export function clientAnswers(list: { id: string; shareId?: string }[], shares: Share[]): Map<string, ShareDecision> {
  const out = new Map<string, ShareDecision>();
  for (const p of list) {
    const latest = shareFor(p, shares);
    if (latest?.decision) out.set(p.id, latest.decision);
  }
  return out;
}

/** The share recorded on the proposal (`shareId`), or else the newest share made from it. */
export function shareFor(p: { id: string; shareId?: string }, shares: Share[]): Share | undefined {
  const own = p.shareId ? shares.find((s) => s.id === p.shareId) : undefined;
  return own ?? shares.filter((s) => s.proposalId === p.id).sort((a, b) => b.createdAt - a.createdAt)[0];
}

/** "Approved 3 Dec 2026" / "Changes requested 3 Dec 2026" */
export const decisionLine = (d: ShareDecision) => `${d.kind === "approved" ? "Approved" : "Changes requested"} ${shortDate(d.at)}`;
