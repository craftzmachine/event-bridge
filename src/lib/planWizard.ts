// The floor plan's start wizard and capacity readout: a room sized from a directory venue (its stated area, or its
// capacity), typed in, or sized for the guests; a starting plan with the stage or mandap and the entrance placed,
// then autoLayout seats everyone; and how the seats compare with the guests coming. Pure, so it's tested in Node.
import type { LayoutItem, Venue, VenueLayout } from "../types";
import { ROOM_MAX, ROOM_MIN, newItem, snap } from "./layout";
import { autoLayout, type AutoResult, type AutoStyle } from "./autoLayout";

/** floor area each guest needs in the style, in m², walkways included */
export const AREA_PER_GUEST: Record<AutoStyle, number> = { rounds: 2.4, long: 2.2, sadya: 1.8, rows: 1.6 };
/** room for the stage or mandap, the entrance and the edges */
const FIXED_AREA = 120;
const SQ_FT = 0.092903;

/** square metres from a directory size such as "1,875 sq m", "c. 2,000 sq ft" or "Largest 1,917 sq ft"; null if none */
export function parseArea(size?: string): number | null {
  if (!size) return null;
  const m = size.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(sq\.?\s*m(?:etres?|eters?)?\b|m2|m²|sqm|sq\.?\s*f(?:ee)?t|sqft|ft2|ft²)/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  return /f/i.test(m[2]) ? n * SQ_FT : n;
}

/** a 3:2 room of about this many m², kept within the editor's limits */
export function roomOfArea(area: number): { w: number; h: number } {
  const clamp = (v: number) => Math.max(ROOM_MIN, Math.min(ROOM_MAX, v));
  const w = clamp(snap(Math.sqrt(area * 1.5), 0.5));
  const h = clamp(snap(area / w, 0.5));
  return { w, h };
}

/** the room the guests need in the style */
export const roomForGuests = (guests: number, style: AutoStyle) => roomOfArea(Math.max(1, guests) * AREA_PER_GUEST[style] + FIXED_AREA);

/**
 * A room from a directory venue: its largest space, by its stated area or, without one, by the room its capacity
 * needs in the style. Null when no space states either. `from` says which, for the wizard to show.
 */
export function roomFromVenue(v: Pick<Venue, "spaces">, style: AutoStyle): { w: number; h: number; space: string; from: "area" | "capacity" } | null {
  const sized = (v.spaces ?? []).flatMap((s): { s: (typeof s); area: number; from: "area" | "capacity" }[] => {
    const a = parseArea(s.size);
    if (a !== null) return [{ s, area: a, from: "area" }];
    if (s.capacity) return [{ s, area: s.capacity * AREA_PER_GUEST[style] + FIXED_AREA, from: "capacity" }];
    return [];
  });
  const best = sized.sort((a, b) => b.area - a.area)[0];
  return best ? { ...roomOfArea(best.area), space: best.s.name, from: best.from } : null;
}

export interface WizardOptions {
  w: number;
  h: number;
  style: AutoStyle;
  guests: number;
  focus: "stage" | "mandap" | "none";
  entrance: boolean;
}

/** the starting plan: the stage or mandap at the top, the entrance at the bottom, then tables or rows for the guests */
export function wizardLayout(o: WizardOptions): AutoResult {
  const items: LayoutItem[] = [];
  const add = (k: LayoutItem["kind"], x: number, y: number, extra: Partial<LayoutItem> = {}) => {
    items.push({ ...newItem(k, { x, y }, items), ...extra });
  };
  if (o.focus === "stage") {
    const w = Math.min(8, Math.max(4, o.w - 6));
    add("stage", o.w / 2, 0.6 + 2, { w, h: 4 });
  } else if (o.focus === "mandap") {
    const s = Math.min(5, Math.max(3, Math.min(o.w, o.h) - 6));
    add("mandap", o.w / 2, 0.6 + s / 2, { w: s, h: s });
  }
  if (o.entrance) add("entrance", o.w / 2, o.h - 0.25);
  const base: VenueLayout = { w: o.w, h: o.h, items };
  return autoLayout(base, { style: o.style, guests: Math.max(1, o.guests), ...(o.style === "rows" ? { aisle: 1.5 } : {}) });
}

/** the wizard's plan, with the room grown 20% at a time (up to 16 times) until everyone fits */
export function wizardToFit(o: WizardOptions): { options: WizardOptions; result: AutoResult } {
  let options = o;
  let result = wizardLayout(options);
  for (let i = 0; i < 16 && result.short > 0 && (options.w < ROOM_MAX || options.h < ROOM_MAX); i++) {
    const room = roomOfArea(options.w * options.h * 1.2);
    options = { ...options, ...room };
    result = wizardLayout(options);
  }
  return { options, result };
}

export type CapacityState = "fits" | "tight" | "short" | "empty";
/** how the seats compare with the guests: tight when under 5% (at least 2) are spare */
export function capacityStatus(seats: number, guests: number): { state: CapacityState; spare: number; short: number } {
  const short = Math.max(0, guests - seats);
  const spare = Math.max(0, seats - guests);
  if (guests <= 0) return { state: "empty", spare, short: 0 };
  if (short > 0) return { state: "short", spare: 0, short };
  return { state: spare < Math.max(2, Math.ceil(guests * 0.05)) ? "tight" : "fits", spare, short: 0 };
}
