/**
 * Food Seating (#/food-seating): one long table that staff design, a client fills with their guests' names on a
 * private link, and guests look themselves up at. The rules here are pure. server/foodSeating.ts repeats cleanDesign,
 * seatIds and cleanSeats (and looks up guests), so keep them in step.
 */
import type { ChairStyle, DecorMood, FloorFinish, FlowerTone } from "../types";
import { CHAIRS, FLOORS, FLOWERS, MOODS } from "./decor3d";

export const NAME_MAX = 40;
export const TABLE_SEATS_MAX = 60;
export const FIND_MIN = 3;

/** seat id → the guest's name */
export type Seats = Record<string, string>;

export interface TableDesign {
  /** shown to the client as the page's heading, e.g. "Haldi lunch" */
  name: string;
  /** chairs along each long side */
  side: number;
  /** a chair at each end too */
  ends: boolean;
  /** the cloth and the runner, "#rrggbb" */
  linen: string;
  runner: string;
  flowers: FlowerTone;
  chair: ChairStyle;
  /** the floor and the light show in 3D only */
  floor: FloorFinish;
  mood: DecorMood;
}

/** the table every link had before tables could be designed */
export const DEFAULT_DESIGN: TableDesign = { name: "", side: 15, ends: false, linen: "#fdf4e4", runner: "#ecc896", flowers: "blush", chair: "crossback", floor: "marble", mood: "golden" };

/** swatches the designer offers; any "#rrggbb" is accepted */
export const CLOTHS = ["#fdf4e4", "#ffffff", "#f3ead6", "#fff8f5", "#f2d4d0", "#c9d6c3", "#2d2a3e"];
export const RUNNERS = ["#ecc896", "#efc4bb", "#d9a441", "#7a1f2b", "#c9d6c3", "#2f3b5c", "#ffffff"];

type Style = Omit<TableDesign, "name" | "side" | "ends">;
/** the designer's quick looks: everything but the name and the seats */
export const LOOKS: { id: string; label: string; style: Style }[] = [
  { id: "ivory", label: "Ivory & gold", style: { linen: "#fdf4e4", runner: "#ecc896", flowers: "blush", chair: "crossback", floor: "marble", mood: "golden" } },
  { id: "blush", label: "Blush", style: { linen: "#fff8f5", runner: "#efc4bb", flowers: "white", chair: "white", floor: "marble", mood: "day" } },
  { id: "kerala", label: "Kerala", style: { linen: "#fffaf0", runner: "#d9a441", flowers: "marigold", chair: "gold", floor: "stone", mood: "golden" } },
  { id: "royal", label: "Royal", style: { linen: "#f3ead6", runner: "#7a1f2b", flowers: "red", chair: "gold", floor: "carpet", mood: "royal" } },
  { id: "garden", label: "Garden", style: { linen: "#ffffff", runner: "#c9d6c3", flowers: "purple", chair: "crossback", floor: "wood", mood: "garden" } },
];
export const lookOf = (d: TableDesign) => LOOKS.find((l) => (Object.keys(l.style) as (keyof Style)[]).every((k) => l.style[k] === d[k]))?.id;

const line = (v: string) => v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, NAME_MAX).trim();
const sideMax = (ends: boolean) => (TABLE_SEATS_MAX - (ends ? 2 : 0)) / 2;

/** A design with every field known and in range; anything missing or unexpected takes the default. */
export function cleanDesign(x: unknown): TableDesign {
  const d = (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
  const one = <T extends string>(v: unknown, list: { id: T }[], def: T): T => list.find((o) => o.id === v)?.id ?? def;
  const hex = (v: unknown, def: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def);
  const ends = d.ends === true;
  const side = typeof d.side === "number" && Number.isFinite(d.side) ? Math.min(sideMax(ends), Math.max(1, Math.round(d.side))) : DEFAULT_DESIGN.side;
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

type Shape = Pick<TableDesign, "side" | "ends">;

export const seatCount = (d: Shape) => d.side * 2 + (d.ends ? 2 : 0);

/** the same table with this many chairs in all (an even number), keeping its ends when there's room */
export function withSeats<T extends Shape>(d: T, total: number): T {
  const n = Math.min(TABLE_SEATS_MAX, Math.max(d.ends ? 4 : 2, Math.round(total / 2) * 2));
  return { ...d, side: (n - (d.ends ? 2 : 0)) / 2 };
}

export interface Seat {
  id: string;
  /** 1, 2, …: along the top, along the bottom, then the two ends */
  no: number;
  /** the top of the table (the left when it stands upright), the bottom (the right), or an end */
  side: "top" | "bottom" | "left" | "right";
}

export function seatIds(d: Shape): string[] {
  const row = (s: string) => Array.from({ length: d.side }, (_, i) => `${s}${i + 1}`);
  return [...row("t"), ...row("b"), ...(d.ends ? ["l1", "r1"] : [])];
}

const SIDE = { t: "top", b: "bottom", l: "left", r: "right" } as const;
export const seatsOf = (d: Shape): Seat[] => seatIds(d).map((id, i) => ({ id, no: i + 1, side: SIDE[id[0] as keyof typeof SIDE] }));

/** Only the table's own seats with a name: plain text on one line, capped. */
export function cleanSeats(x: unknown, d: Shape): Seats {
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

export const namedCount = (seats: Seats | undefined, d: Shape) => Object.keys(cleanSeats(seats, d)).length;

/** the guests who would have no chair if the table changed from one design to another */
export function lostNames(seats: Seats | undefined, from: Shape, to: Shape): string[] {
  const kept = new Set(seatIds(to));
  return Object.entries(cleanSeats(seats, from)).filter(([id]) => !kept.has(id)).map(([, name]) => name);
}

/** a guest's own seat, as the server finds it (findSeats in server/foodSeating.ts) */
export interface FoundSeat {
  id: string;
  no: number;
  name: string;
  beside: { id: string; name: string }[];
}

/** "Seat 7, between Meera and Rohit" */
export function seatLine(f: FoundSeat): string {
  const [a, b] = f.beside;
  return `Seat ${f.no}${a && b ? `, between ${a.name} and ${b.name}` : a ? `, beside ${a.name}` : ""}`;
}

/** The names as text for a message or the caterer: each side in order, empty seats marked. */
export function seatsText(client: string, seats: Seats | undefined, d: TableDesign): string {
  const s = cleanSeats(seats, d);
  const all = seatsOf(d);
  const part = (label: string, sides: Seat["side"][]) => [label, ...all.filter((x) => sides.includes(x.side)).map((x) => `${x.no}. ${s[x.id] ?? "—"}`)].join("\n");
  return [
    `${d.name || "Food seating"} for ${client}: ${namedCount(s, d)} of ${all.length} seats named`,
    part("One side", ["top"]),
    part("Facing them", ["bottom"]),
    ...(d.ends ? [part("At the ends", ["left", "right"])] : []),
  ].join("\n\n");
}
