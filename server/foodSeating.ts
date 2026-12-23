// Food Seating shares: staff design one long table, the client types a guest's name beside each chair, and guests can
// look up their own seat. The table is drawn by the site, so a share only records who it's for, the design and the
// names. This file can't import from src/ (see CLAUDE.md), so it repeats the rules of src/lib/foodSeating.ts. Keep the
// two in step (foodSeating.test.ts compares them).

export const NAME_MAX = 40;
export const TABLE_SEATS_MAX = 60;
/** letters a guest must type before the server looks them up */
export const FIND_MIN = 3;
const FIND_MAX = 5;

/** seat id → the guest's name */
export type Seats = Record<string, string>;

export interface TableDesign {
  name: string;
  /** chairs along each long side */
  side: number;
  /** a chair at each end too */
  ends: boolean;
  linen: string;
  runner: string;
  flowers: string;
  chair: string;
  floor: string;
  mood: string;
}

const FLOWERS = ["blush", "white", "marigold", "red", "purple"];
const CHAIRS = ["gold", "silver", "white", "crossback"];
const FLOORS = ["stone", "wood", "marble", "carpet"];
const MOODS = ["golden", "candle", "royal", "garden", "party", "day"];

/** the table every link had before tables could be designed */
export const DEFAULT_DESIGN: TableDesign = { name: "", side: 15, ends: false, linen: "#fdf4e4", runner: "#ecc896", flowers: "blush", chair: "crossback", floor: "marble", mood: "golden" };

const line = (v: string) => v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, NAME_MAX).trim();

/** A design with every field known and in range; anything missing or unexpected takes the default. */
export function cleanDesign(x: unknown): TableDesign {
  const d = (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
  const one = (v: unknown, ids: string[], def: string) => (typeof v === "string" && ids.includes(v) ? v : def);
  const hex = (v: unknown, def: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def);
  const ends = d.ends === true;
  const max = (TABLE_SEATS_MAX - (ends ? 2 : 0)) / 2;
  const side = typeof d.side === "number" && Number.isFinite(d.side) ? Math.min(max, Math.max(1, Math.round(d.side))) : DEFAULT_DESIGN.side;
  return {
    name: typeof d.name === "string" ? line(d.name) : "",
    side,
    ends,
    linen: hex(d.linen, DEFAULT_DESIGN.linen),
    runner: hex(d.runner, DEFAULT_DESIGN.runner),
    flowers: one(d.flowers, FLOWERS, DEFAULT_DESIGN.flowers),
    chair: one(d.chair, CHAIRS, DEFAULT_DESIGN.chair),
    floor: one(d.floor, FLOORS, DEFAULT_DESIGN.floor),
    mood: one(d.mood, MOODS, DEFAULT_DESIGN.mood),
  };
}

/** the chairs' ids in seat-number order: along the top, along the bottom, then the two ends */
export function seatIds(d: Pick<TableDesign, "side" | "ends">): string[] {
  const row = (s: string) => Array.from({ length: d.side }, (_, i) => `${s}${i + 1}`);
  return [...row("t"), ...row("b"), ...(d.ends ? ["l1", "r1"] : [])];
}

/** Only the table's own seats with a name: plain text on one line, capped. */
export function cleanSeats(x: unknown, d: Pick<TableDesign, "side" | "ends">): Seats {
  const out: Seats = {};
  if (!x || typeof x !== "object" || Array.isArray(x)) return out;
  const raw = x as Record<string, unknown>;
  for (const id of seatIds(d)) {
    const v = Object.prototype.hasOwnProperty.call(raw, id) ? raw[id] : undefined;
    const name = typeof v === "string" ? line(v) : "";
    if (name) out[id] = name;
  }
  return out;
}

/** the chairs next to this one, round the corner to an end chair when the table has them */
export function besideIds(d: Pick<TableDesign, "side" | "ends">, id: string): string[] {
  if (id === "l1") return ["t1", "b1"];
  if (id === "r1") return [`t${d.side}`, `b${d.side}`];
  const row = id[0];
  const n = Number(id.slice(1));
  return [n > 1 ? `${row}${n - 1}` : d.ends ? "l1" : "", n < d.side ? `${row}${n + 1}` : d.ends ? "r1" : ""].filter(Boolean);
}

export interface FoundSeat {
  id: string;
  no: number;
  name: string;
  /** the named guests on either side */
  beside: { id: string; name: string }[];
}

const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/**
 * Guests whose name matches what one typed: the start of the name or of any word in it. Shorter than FIND_MIN letters,
 * only the whole name matches ("Om"), so nobody can page through the list. At most five.
 */
export function findSeats(x: unknown, d: Pick<TableDesign, "side" | "ends">, query: unknown): FoundSeat[] {
  const q = typeof query === "string" ? fold(query.slice(0, 80)) : "";
  if (!q) return [];
  const seats = cleanSeats(x, d);
  const short = [...q].length < FIND_MIN;
  return seatIds(d)
    .map((id, i) => ({ id, no: i + 1, name: seats[id] ?? "" }))
    .filter((s) => {
      const n = fold(s.name);
      return !!n && (short ? n === q : ` ${n}`.includes(` ${q}`));
    })
    .slice(0, FIND_MAX)
    .map((s) => ({ ...s, beside: besideIds(d, s.id).filter((b) => seats[b]).map((b) => ({ id: b, name: seats[b] })) }));
}

/** What a new Food Seating share stores as its page: a marker. The design and the names are on the share record. */
export const foodSeatingBundle = () => ({ foodSeating: 1 });
