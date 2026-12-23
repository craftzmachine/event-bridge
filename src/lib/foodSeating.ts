/**
 * Food Seating (#/food-seating): one long table for thirty, fifteen a side, that a client fills with their guests'
 * names on a private link. The rules here are pure; server/foodSeating.ts repeats cleanSeats, so keep them in step.
 */
export const PER_SIDE = 15;
export const NAME_MAX = 40;
const SEAT_ID = /^[tb]([1-9]|1[0-5])$/;

/** seat id → the guest's name */
export type Seats = Record<string, string>;

export interface Seat {
  id: string;
  /** 1–30: along the top, then along the bottom */
  no: number;
  /** the top of the table (the left when it stands upright), or the bottom (the right) */
  side: "top" | "bottom";
}

export const SEATS: Seat[] = (["top", "bottom"] as const).flatMap((side, s) =>
  Array.from({ length: PER_SIDE }, (_, i) => ({ id: `${side[0]}${i + 1}`, no: s * PER_SIDE + i + 1, side })),
);

/** Only real seats with a name: plain text on one line, capped. */
export function cleanSeats(x: unknown): Seats {
  const out: Seats = {};
  if (!x || typeof x !== "object" || Array.isArray(x)) return out;
  for (const [id, v] of Object.entries(x as Record<string, unknown>)) {
    if (!SEAT_ID.test(id) || typeof v !== "string") continue;
    const name = v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, NAME_MAX).trim();
    if (name) out[id] = name;
  }
  return out;
}

export const namedCount = (seats: Seats | undefined) => Object.keys(cleanSeats(seats)).length;

/** The names as text for a message or the caterer: each side in order, empty seats marked. */
export function seatsText(client: string, seats: Seats | undefined): string {
  const s = cleanSeats(seats);
  const side = (label: string, which: Seat["side"]) => [label, ...SEATS.filter((x) => x.side === which).map((x) => `${x.no}. ${s[x.id] ?? "—"}`)].join("\n");
  return [`Food seating for ${client}: ${namedCount(s)} of ${SEATS.length} seats named`, side("One side", "top"), side("Facing them", "bottom")].join("\n\n");
}
