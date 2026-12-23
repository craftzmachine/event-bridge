// Food Seating shares: the client types a guest's name beside each chair of one long table. The table is drawn by
// the site, so a share only records who it's for and the names. This file can't import from src/ (see CLAUDE.md),
// so it repeats cleanSeats from src/lib/foodSeating.ts. Keep the two in step.

/** t1–t15 along the top, b1–b15 along the bottom */
export const SEAT_ID = /^[tb]([1-9]|1[0-5])$/;
export const NAME_MAX = 40;

/** seat id → the guest's name */
export type Seats = Record<string, string>;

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

/** What a new Food Seating share stores: a marker the viewer recognises. Nothing from the browser is kept. */
export const foodSeatingBundle = () => ({ foodSeating: 1 });
