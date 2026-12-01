// Smart auto-layout: tables (or chair rows) placed for the guests in the room's free space, keeping everything
// else (stage, mandap, dance floor, bars, entrances, walls). Gaps follow the safety checks in safety.ts: room to
// walk between chairs, space in front of the stage and mandap, a clear entrance. Pure, so autoLayout.test.ts
// checks the result passes checkPlan.
import type { LayoutItem, LayoutKind, VenueLayout } from "../types";
import { bounds, isTable, newItem, renumberTables } from "./layout";
import { ENTRANCE_CLEAR, STAGE_GAP_MIN, TABLE_GAP_MIN } from "./safety";

export type AutoStyle = "rounds" | "long" | "sadya" | "rows";

export const AUTO_STYLES: { id: AutoStyle; label: string; hint: string }[] = [
  { id: "rounds", label: "Round tables", hint: "Reception and dinner, 8–12 a table" },
  { id: "long", label: "Long tables", hint: "Banquet, 6–10 a table" },
  { id: "sadya", label: "Sadya rows", hint: "Long tables in lines, served at the table" },
  { id: "rows", label: "Chair rows", hint: "Ceremony, facing the stage or mandap" },
];

export interface AutoOptions {
  style: AutoStyle;
  guests: number;
  /** table size and seats (and, for long tables, which sides are seated); the style's usual one when left out */
  table?: { w: number; h: number; seats: number; sides?: 1 | 2 | 4 };
  /** the centre aisle for chair rows (m) */
  aisle?: number;
}

export interface AutoResult {
  layout: VenueLayout;
  tables: number;
  seats: number;
  /** guests without a seat when the room is full */
  short: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** a chair's centre is 0.3 m off the table's edge and its back 0.25 m beyond that */
const CHAIR = 0.55;

export const DEFAULT_TABLE: Record<AutoStyle, { kind: LayoutKind; w: number; h: number; seats: number }> = {
  rounds: { kind: "round", w: 1.8, h: 1.8, seats: 10 },
  long: { kind: "rect", w: 2.4, h: 0.9, seats: 8 },
  sadya: { kind: "rect", w: 6.6, h: 0.75, seats: 24 },
  rows: { kind: "row", w: 5, h: 0.6, seats: 10 },
};

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const grow = (b: Box, d: number): Box => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d });
const hit = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** how far each kept item keeps seating away */
function clearance(k: LayoutKind): number | null {
  if (k === "label" || k === "umbrella" || k === "aisle") return null;
  if (k === "stage" || k === "mandap") return STAGE_GAP_MIN;
  if (k === "entrance") return ENTRANCE_CLEAR;
  if (k === "buffet" || k === "bar") return 1.5;
  return 1;
}

export function autoLayout(l: VenueLayout, o: AutoOptions): AutoResult {
  const spec: { kind: LayoutKind; w: number; h: number; seats: number; sides?: 1 | 2 | 4 } = { ...DEFAULT_TABLE[o.style], ...(o.table ?? {}) };
  // a long table seated all round needs room for chairs at its ends too
  const ends = spec.kind === "rect" && spec.sides === 4;
  const guests = Math.max(1, Math.round(o.guests));
  const kept = l.items.filter((i) => !isTable(i) && !(o.style === "rows" && i.kind === "aisle" && i.label === "Aisle (auto)"));
  const blocked = kept.map((i) => ({ c: clearance(i.kind), b: bounds(i) })).filter((x): x is { c: number; b: Box } => x.c !== null).map((x) => grow(x.b, x.c));
  const focus = kept.find((i) => i.kind === "stage" || i.kind === "mandap");
  const fits = (b: Box) => b.x0 >= 0.3 && b.y0 >= 0.3 && b.x1 <= l.w - 0.3 && b.y1 <= l.h - 0.3 && !blocked.some((x) => hit(b, x));
  const placed: LayoutItem[] = [];
  let seats = 0;
  const take = (x: number, y: number) => {
    const it = { ...newItem(spec.kind, { x, y }, [...kept, ...placed]), x: r2(x), y: r2(y), w: spec.w, h: spec.h, seats: spec.seats, ...(spec.sides && spec.sides !== 2 ? { sides: spec.sides } : {}) };
    placed.push(it);
    seats += spec.seats;
  };

  if (spec.kind === "row") {
    // two blocks of rows either side of a centre aisle, from the front backwards
    const aisle = Math.max(1, o.aisle ?? 1.5);
    const cx = focus ? focus.x : l.w / 2;
    const pitch = 1.1;
    const startY = focus ? bounds(focus).y1 + STAGE_GAP_MIN + 0.6 : 1.5;
    let first: number | null = null;
    let last = 0;
    for (let y = startY; y < l.h - 0.6 && seats < guests; y += pitch)
      for (const side of [-1, 1]) {
        if (seats >= guests) break;
        const x = cx + side * (aisle / 2 + spec.w / 2);
        const box = { x0: x - spec.w / 2 - 0.1, y0: y - 0.55, x1: x + spec.w / 2 + 0.1, y1: y + 0.3 };
        if (!fits(box)) continue;
        take(x, y);
        first ??= y;
        last = y;
      }
    if (first !== null && !kept.some((i) => i.kind === "aisle")) {
      const a = { ...newItem("aisle", { x: cx, y: (first + last) / 2 }), x: r2(cx), y: r2((first - 0.6 + last + 0.6) / 2), w: aisle, h: r2(last - first + 1.2), label: "Aisle (auto)" };
      kept.push(a);
    }
  } else {
    // a grid of table centres, spaced so chairs are TABLE_GAP_MIN apart, filled nearest the stage first
    const round = spec.kind === "round";
    // chair centres sit 0.3 m off the edge, and safety.ts wants TABLE_GAP_MIN between two chairs' backs (0.25 m each)
    const between = 2 * 0.3 + 2 * 0.25 + TABLE_GAP_MIN + 0.1;
    const stepX = round || ends ? spec.w + between : spec.w + 0.5 + TABLE_GAP_MIN + 0.1;
    const stepY = round ? stepX : spec.h + between;
    const extX = round || ends ? spec.w / 2 + CHAIR : spec.w / 2 + 0.1;
    const extY = spec.h / 2 + CHAIR;
    const nx = Math.max(1, Math.floor((l.w - 0.6 - 2 * extX) / stepX) + 1);
    const ny = Math.max(1, Math.floor((l.h - 0.6 - 2 * extY) / stepY) + 1);
    const x0 = (l.w - (nx - 1) * stepX) / 2;
    const y0 = (l.h - (ny - 1) * stepY) / 2;
    const spots: { x: number; y: number; d: number }[] = [];
    for (let r = 0; r < ny; r++)
      for (let c = 0; c < nx; c++) {
        const x = x0 + c * stepX;
        const y = y0 + r * stepY;
        spots.push({ x, y, d: focus ? Math.hypot(x - focus.x, y - focus.y) : r * 1000 + c });
      }
    spots.sort((a, b) => a.d - b.d);
    for (const s of spots) {
      if (seats >= guests) break;
      if (fits({ x0: s.x - extX, y0: s.y - extY, x1: s.x + extX, y1: s.y + extY })) take(s.x, s.y);
    }
  }
  const items = renumberTables([...kept, ...placed]);
  return { layout: { ...l, items }, tables: placed.length, seats, short: Math.max(0, guests - seats) };
}
