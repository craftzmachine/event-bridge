// Venue floor plans: tables, stage, mandap and the rest, placed in metres in a room, one plan per function.
// Pure geometry and templates, so layout.test.ts runs it in Node; the editor is src/components/LayoutEditor.tsx.
import type { LayoutItem, LayoutKind, Proposal, VenueLayout } from "../types";
import { autoLayout } from "./autoLayout";

export const GRID = 0.25;
export const ROOM_MIN = 5;
export const ROOM_MAX = 200;
export const ITEMS_MAX = 600;

export interface KindInfo {
  label: string;
  /** default size in metres */
  w: number;
  h: number;
  /** seats by default, for tables and chair rows */
  seats?: number;
  round?: boolean;
  /** drawn as a solid block (stage, mandap…) rather than furniture */
  zone?: boolean;
}

export const KINDS: Record<LayoutKind, KindInfo> = {
  round: { label: "Round table", w: 1.8, h: 1.8, seats: 10, round: true },
  rect: { label: "Long table", w: 2.4, h: 0.9, seats: 8 },
  row: { label: "Chair row", w: 5, h: 0.6, seats: 10 },
  stage: { label: "Stage", w: 8, h: 4, zone: true },
  mandap: { label: "Mandap", w: 5, h: 5, zone: true },
  dance: { label: "Dance floor", w: 6, h: 6, zone: true },
  bar: { label: "Bar / juice counter", w: 4, h: 1, zone: true },
  buffet: { label: "Buffet counter", w: 6, h: 1.2, zone: true },
  entrance: { label: "Entrance", w: 3, h: 0.5, zone: true },
  dj: { label: "DJ / sound", w: 2.5, h: 1.5, zone: true },
  photo: { label: "Photo booth", w: 3, h: 2.5, zone: true },
  wall: { label: "Wall / divider", w: 6, h: 0.2, zone: true },
  label: { label: "Text label", w: 4, h: 0.8 },
  aisle: { label: "Aisle / runner", w: 1.5, h: 10, zone: true },
  pillar: { label: "Pillar", w: 0.6, h: 0.6, round: true, zone: true },
  sofa: { label: "Sofa / lounge", w: 2.2, h: 0.9, zone: true },
  screen: { label: "LED wall / screen", w: 4, h: 0.3, zone: true },
  plant: { label: "Flower stand", w: 0.6, h: 0.6, round: true, zone: true },
  desk: { label: "Welcome desk", w: 2, h: 0.7, zone: true },
  gifts: { label: "Gifts table", w: 2, h: 0.8, zone: true },
  kids: { label: "Kids' area", w: 5, h: 5, zone: true },
  arch: { label: "Floral arch", w: 3, h: 0.6, zone: true },
  flowerwall: { label: "Flower wall / backdrop", w: 3, h: 0.4, zone: true },
  light: { label: "Light stand", w: 0.5, h: 0.5, round: true, zone: true },
  lamp: { label: "Nilavilakku (lamp)", w: 0.5, h: 0.5, round: true, zone: true },
  speaker: { label: "Speaker", w: 0.6, h: 0.6, zone: true },
  genset: { label: "Generator", w: 2.5, h: 1.2, zone: true },
  umbrella: { label: "Umbrella", w: 2.5, h: 2.5, round: true, zone: true },
};

/** the editor's palette, in groups */
export const PALETTE_GROUPS: { title: string; kinds: LayoutKind[] }[] = [
  { title: "Seating", kinds: ["round", "rect", "row", "sofa"] },
  { title: "Ceremony & stage", kinds: ["mandap", "stage", "aisle", "screen", "dance", "dj"] },
  { title: "Food & bar", kinds: ["buffet", "bar"] },
  { title: "Décor & lighting", kinds: ["arch", "flowerwall", "photo", "plant", "lamp", "light", "umbrella"] },
  { title: "Venue & services", kinds: ["entrance", "desk", "gifts", "kids", "speaker", "genset", "pillar", "wall", "label"] },
];
export const PALETTE: LayoutKind[] = PALETTE_GROUPS.flatMap((g) => g.kinds);

/** common sizes per kind (metres), offered in the editor's size panel */
export const SIZE_PRESETS: Partial<Record<LayoutKind, { label: string; w: number; h: number; seats?: number }[]>> = {
  mandap: [{ label: "4 × 4 m", w: 4, h: 4 }, { label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }, { label: "8 × 8 m", w: 8, h: 8 }],
  stage: [{ label: "6 × 3 m", w: 6, h: 3 }, { label: "8 × 4 m", w: 8, h: 4 }, { label: "10 × 5 m", w: 10, h: 5 }, { label: "12 × 6 m", w: 12, h: 6 }],
  dance: [{ label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }, { label: "8 × 8 m", w: 8, h: 8 }],
  aisle: [{ label: "1.2 × 8 m", w: 1.2, h: 8 }, { label: "1.5 × 10 m", w: 1.5, h: 10 }, { label: "2 × 12 m", w: 2, h: 12 }, { label: "2 × 16 m", w: 2, h: 16 }],
  round: [{ label: "Ø 1.5 m · 8", w: 1.5, h: 1.5, seats: 8 }, { label: "Ø 1.8 m · 10", w: 1.8, h: 1.8, seats: 10 }, { label: "Ø 2.1 m · 12", w: 2.1, h: 2.1, seats: 12 }],
  rect: [{ label: "1.8 × 0.75 m · 6", w: 1.8, h: 0.75, seats: 6 }, { label: "2.4 × 0.9 m · 8", w: 2.4, h: 0.9, seats: 8 }, { label: "3 × 0.9 m · 10", w: 3, h: 0.9, seats: 10 }],
  row: [{ label: "6 chairs", w: 3, h: 0.6, seats: 6 }, { label: "10 chairs", w: 5, h: 0.6, seats: 10 }, { label: "16 chairs", w: 8, h: 0.6, seats: 16 }],
  screen: [{ label: "3 × 0.3 m", w: 3, h: 0.3 }, { label: "4 × 0.3 m", w: 4, h: 0.3 }, { label: "6 × 0.3 m", w: 6, h: 0.3 }],
  kids: [{ label: "4 × 4 m", w: 4, h: 4 }, { label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }],
  arch: [{ label: "2.4 m", w: 2.4, h: 0.6 }, { label: "3 m", w: 3, h: 0.6 }, { label: "4 m", w: 4, h: 0.8 }],
  flowerwall: [{ label: "2.4 × 0.4 m", w: 2.4, h: 0.4 }, { label: "3 × 0.4 m", w: 3, h: 0.4 }, { label: "4 × 0.4 m", w: 4, h: 0.4 }],
  umbrella: [{ label: "Ø 2 m", w: 2, h: 2 }, { label: "Ø 2.5 m", w: 2.5, h: 2.5 }, { label: "Ø 3 m", w: 3, h: 3 }],
};

export const isTable = (it: Pick<LayoutItem, "kind">) => it.kind === "round" || it.kind === "rect" || it.kind === "row";
export const snap = (n: number, step = GRID) => Math.round(n / step) * step;
const r2 = (n: number) => Math.round(n * 100) / 100;
const uid = () => Math.random().toString(36).slice(2, 9);

export const emptyLayout = (w = 30, h = 20): VenueLayout => ({ w, h, items: [] });
export const layoutOf = (p: Pick<Proposal, "layouts">, fnId: string): VenueLayout | undefined => p.layouts?.[fnId];

/** the corners of an item after rotation, in room metres */
export function corners(it: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot">): [number, number][] {
  const a = (it.rot * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dy]) => {
    const px = (dx * it.w) / 2;
    const py = (dy * it.h) / 2;
    return [it.x + px * c - py * s, it.y + px * s + py * c] as [number, number];
  });
}

/** the axis-aligned box around an item after rotation */
export function bounds(it: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot">) {
  const pts = corners(it);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** moves an item back inside the room if any part of it is outside */
export function clampToRoom(it: LayoutItem, room: Pick<VenueLayout, "w" | "h">): LayoutItem {
  const b = bounds(it);
  let dx = 0;
  let dy = 0;
  if (b.x0 < 0) dx = -b.x0;
  else if (b.x1 > room.w) dx = room.w - b.x1;
  if (b.y0 < 0) dy = -b.y0;
  else if (b.y1 > room.h) dy = room.h - b.y1;
  return dx || dy ? { ...it, x: r2(it.x + dx), y: r2(it.y + dy) } : it;
}

/** do two items' rotated shapes overlap? (separating axis test on the two rectangles) */
export function overlaps(a: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot">, b: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot">): boolean {
  const pa = corners(a);
  const pb = corners(b);
  for (const poly of [pa, pb]) {
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % 4];
      const nx = y2 - y1;
      const ny = x1 - x2;
      const proj = (pts: [number, number][]) => pts.map(([x, y]) => x * nx + y * ny);
      const A = proj(pa);
      const B = proj(pb);
      if (Math.max(...A) <= Math.min(...B) + 1e-6 || Math.max(...B) <= Math.min(...A) + 1e-6) return false;
    }
  }
  return true;
}

/**
 * ids of items that overlap another. Labels and walls may cross things, and an aisle runner is a floor covering, so it
 * only clashes with seating standing on it.
 */
export function clashes(items: LayoutItem[]): Set<string> {
  const solid = items.filter((i) => i.kind !== "label" && i.kind !== "wall");
  const out = new Set<string>();
  const floor = (i: LayoutItem) => i.kind === "aisle";
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++)
      if ((floor(solid[i]) || floor(solid[j])) && !isTable(floor(solid[i]) ? solid[j] : solid[i])) continue;
      else if (overlaps(solid[i], solid[j])) {
        out.add(solid[i].id);
        out.add(solid[j].id);
      }
  return out;
}

/**
 * Where each seat of a table sits, in the item's own frame (centre 0,0, before rotation). `a` is where the chair's
 * back points, in degrees clockwise from up (−y), so a chair drawn with its back at local −y and rotated by `a` faces
 * the table. Round: evenly round the edge. Long table: along both long sides. Chair row: in a line, facing up (the
 * stage or mandap is at the top of a starter plan).
 */
export function seatPositions(it: Pick<LayoutItem, "kind" | "w" | "h" | "seats">): { x: number; y: number; a: number }[] {
  const n = Math.max(0, Math.floor(it.seats ?? 0));
  if (!n) return [];
  if (it.kind === "round") {
    const rr = Math.min(it.w, it.h) / 2 + 0.3;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: r2(Math.cos(a) * rr), y: r2(Math.sin(a) * rr), a: (a * 180) / Math.PI + 90 };
    });
  }
  if (it.kind === "row") return Array.from({ length: n }, (_, i) => ({ x: r2(-it.w / 2 + (it.w / n) * (i + 0.5)), y: 0, a: 180 }));
  // long table: half on each long side (the extra one on the top side)
  const top = Math.ceil(n / 2);
  const bottom = n - top;
  const side = (count: number, y: number, a: number) => Array.from({ length: count }, (_, i) => ({ x: r2(-it.w / 2 + (it.w / count) * (i + 0.5)), y, a }));
  return [...side(top, -it.h / 2 - 0.3, 0), ...side(bottom, it.h / 2 + 0.3, 180)];
}

/** seats in a seat position, turned to the room's frame */
export function seatInRoom(it: LayoutItem, s: { x: number; y: number }) {
  const a = (it.rot * Math.PI) / 180;
  return { x: it.x + s.x * Math.cos(a) - s.y * Math.sin(a), y: it.y + s.x * Math.sin(a) + s.y * Math.cos(a) };
}

export const layoutCapacity = (l: VenueLayout | undefined) => (l?.items ?? []).filter(isTable).reduce((t, i) => t + (i.seats ?? 0), 0);

/** the next table number ("Table 7"), counting the tables already there */
export function nextTableLabel(items: LayoutItem[]): string {
  const used = new Set(items.map((i) => i.label));
  for (let n = 1; ; n++) if (!used.has(`Table ${n}`)) return `Table ${n}`;
}

export function newItem(kind: LayoutKind, at: { x: number; y: number }, items: LayoutItem[] = []): LayoutItem {
  const k = KINDS[kind];
  return {
    id: uid(),
    kind,
    x: snap(at.x),
    y: snap(at.y),
    w: k.w,
    h: k.h,
    rot: 0,
    ...(k.seats ? { seats: k.seats } : {}),
    label: kind === "round" || kind === "rect" ? nextTableLabel(items) : kind === "label" ? "Label" : k.label,
  };
}

/** a copy with fresh ids, for templates and duplicates */
export const cloneItems = (items: LayoutItem[], dx = 0, dy = 0) => items.map((i) => ({ ...i, id: uid(), x: r2(i.x + dx), y: r2(i.y + dy) }));

export type Starter = "rounds" | "banquet" | "ceremony" | "sadya" | "party" | "engagement" | "cocktail";
export const STARTERS: { id: Starter; label: string; hint: string }[] = [
  { id: "rounds", label: "Reception rounds", hint: "Stage, dance floor, buffet and round tables of 10" },
  { id: "banquet", label: "Banquet long tables", hint: "Head table and long tables of 8 for a sit-down meal" },
  { id: "ceremony", label: "Mandap with chair rows", hint: "Mandap at the front, an aisle and rows of chairs" },
  { id: "sadya", label: "Sadya hall", hint: "Long lines of tables for a served sadya, with a serving area" },
  { id: "party", label: "Reception with dance floor", hint: "Stage and flower wall, a dance floor in the middle, rounds around it" },
  { id: "engagement", label: "Engagement", hint: "Stage with a flower wall and lamp, rounds of 8, a gifts table" },
  { id: "cocktail", label: "Cocktail & lounge", hint: "Bar, DJ, sofas, lights and small rounds of 6" },
];

/**
 * A first plan sized for the guests, for the planner to adjust. The room grows to fit; nothing overlaps.
 */
export function starterLayout(kind: Starter, guests: number): VenueLayout {
  const people = Math.max(10, Math.min(3000, Math.round(guests) || 100));
  if (kind === "sadya" || kind === "party" || kind === "engagement" || kind === "cocktail") return sizedStarter(kind, people);
  const items: LayoutItem[] = [];
  const add = (k: LayoutKind, x: number, y: number, extra: Partial<LayoutItem> = {}) => {
    const it = { ...newItem(k, { x, y }, items), ...extra };
    items.push(it);
    return it;
  };
  if (kind === "ceremony") {
    const perRow = 10;
    const rows = Math.ceil(people / (perRow * 2));
    const w = Math.max(24, perRow * 0.5 * 2 + 4 + 4);
    const h = 4 + 6 + rows * 1.1 + 4;
    add("mandap", w / 2, 4.5);
    for (let r = 0; r < rows; r++) {
      const y = 9 + r * 1.1;
      add("row", w / 2 - 3.5 - 0.25, y, { seats: perRow, label: `Row ${r + 1} L` });
      add("row", w / 2 + 3.5 + 0.25, y, { seats: perRow, label: `Row ${r + 1} R` });
    }
    // a runner down the middle, from the mandap to the back row
    const aisleEnd = 9 + (rows - 1) * 1.1 + 0.6;
    add("aisle", w / 2, (7.2 + aisleEnd) / 2, { w: 1.5, h: snap(aisleEnd - 7.2), label: "Aisle" });
    add("entrance", w / 2, h - 0.5);
    return { w: snap(w), h: snap(h), items };
  }
  const seats = kind === "rounds" ? 10 : 8;
  const tables = Math.ceil(people / seats);
  const cellW = kind === "rounds" ? 3.6 : 3.4;
  const cellH = kind === "rounds" ? 3.6 : 2.8;
  const cols = Math.max(4, Math.ceil(Math.sqrt(tables * 1.4)));
  const rowsN = Math.ceil(tables / cols);
  const w = Math.max(24, cols * cellW + 4);
  const top = kind === "rounds" ? 13 : 7;
  const h = top + rowsN * cellH + 5;
  if (kind === "rounds") {
    add("stage", w / 2, 3);
    add("dance", w / 2, 9);
    add("buffet", 4.5, h - 1.5);
    add("bar", w - 4, h - 1.5);
  } else {
    add("stage", w / 2, 2.5, { w: 6, h: 3 });
    add("rect", w / 2, 5.2, { w: 6, seats: 10, label: "Head table" });
    add("buffet", w / 2, h - 1.5);
  }
  const x0 = (w - cols * cellW) / 2 + cellW / 2;
  for (let i = 0; i < tables; i++) add(kind === "rounds" ? "round" : "rect", x0 + (i % cols) * cellW, top + Math.floor(i / cols) * cellH + cellH / 2, { seats });
  add("entrance", w / 2, h - 0.25);
  return { w: snap(w), h: snap(h), items };
}

/**
 * The newer starters: the room's fixed pieces placed for its size, then autoLayout seats the guests. The room grows
 * until everyone fits.
 */
function sizedStarter(kind: "sadya" | "party" | "engagement" | "cocktail", people: number): VenueLayout {
  const perGuest = { sadya: 1.1, party: 1.7, engagement: 1.6, cocktail: 1.5 }[kind];
  let area = people * perGuest + 120;
  for (let tries = 0; ; tries++) {
    const w = snap(Math.max(20, Math.sqrt(area * 1.5)), 0.5);
    const h = snap(Math.max(14, area / w), 0.5);
    const items: LayoutItem[] = [];
    const add = (k: LayoutKind, x: number, y: number, extra: Partial<LayoutItem> = {}) => {
      items.push({ ...newItem(k, { x, y }, items), ...extra });
    };
    if (kind === "sadya") {
      add("buffet", w / 2, 1.2, { w: Math.min(10, w - 6), label: "Serving area" });
      add("entrance", w / 2, h - 0.25);
    } else if (kind === "party") {
      add("flowerwall", w / 2, 0.6, { w: 6 });
      add("stage", w / 2, 3.2, { w: 8, h: 4 });
      add("dance", w / 2, h * 0.5, { w: 6, h: 6 });
      add("photo", 3, 2.5);
      add("buffet", 5, h - 1.5);
      add("bar", w - 4, h - 1.5);
      add("entrance", w / 2, h - 0.25);
    } else if (kind === "engagement") {
      add("flowerwall", w / 2, 0.6, { w: 5 });
      add("stage", w / 2, 2.8, { w: 6, h: 3 });
      add("lamp", w / 2 + 4.2, 2.8);
      add("gifts", w - 3, h - 2);
      add("entrance", w / 2, h - 0.25);
    } else {
      add("bar", w / 2, 1.2);
      add("dj", w - 2.5, 1.5);
      for (const [x, y] of [[0.8, 0.8], [w - 0.8, h - 0.8], [0.8, h - 0.8], [w - 0.8, 0.8]] as const) add("light", x, y);
      for (let i = 0; i < 3; i++) add("sofa", 1.5, 4 + i * 3.5, { rot: 90 });
      add("entrance", w / 2, h - 0.25);
    }
    const style = kind === "sadya" ? "sadya" : "rounds";
    const table = kind === "engagement" ? { w: 1.5, h: 1.5, seats: 8 } : kind === "cocktail" ? { w: 1.2, h: 1.2, seats: 6 } : undefined;
    const r = autoLayout({ w, h, items }, { style, guests: people, ...(table ? { table } : {}) });
    if (!r.short || tries >= 12) return r.layout;
    area *= 1.15;
  }
}

// ---- editing helpers for the canvas editor ----------------------------------------------------

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Guide {
  /** "v": a vertical line at x = at; "h": a horizontal line at y = at; from/to along the other axis */
  dir: "v" | "h";
  at: number;
  from: number;
  to: number;
}

/**
 * Smart guides: when an edge or centre of the moving box comes within `tol` metres of another box's edge or
 * centre (or the room's centre lines), how far to nudge it to line up, and the lines to draw.
 */
export function snapGuides(moving: Box, others: Box[], tol = 0.15, room?: { w: number; h: number }): { dx: number; dy: number; guides: Guide[] } {
  const xs = (b: Box) => [b.x0, (b.x0 + b.x1) / 2, b.x1];
  const ys = (b: Box) => [b.y0, (b.y0 + b.y1) / 2, b.y1];
  const targets = room ? [...others, { x0: room.w / 2, x1: room.w / 2, y0: room.h / 2, y1: room.h / 2 }] : others;
  let bestX: { d: number; at: number; box: Box } | null = null;
  let bestY: { d: number; at: number; box: Box } | null = null;
  for (const o of targets) {
    for (const m of xs(moving))
      for (const t of xs(o)) {
        const d = t - m;
        if (Math.abs(d) <= tol && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, at: t, box: o };
      }
    for (const m of ys(moving))
      for (const t of ys(o)) {
        const d = t - m;
        if (Math.abs(d) <= tol && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, at: t, box: o };
      }
  }
  const guides: Guide[] = [];
  const dx = bestX?.d ?? 0;
  const dy = bestY?.d ?? 0;
  if (bestX) guides.push({ dir: "v", at: bestX.at, from: Math.min(moving.y0 + dy, bestX.box.y0), to: Math.max(moving.y1 + dy, bestX.box.y1) });
  if (bestY) guides.push({ dir: "h", at: bestY.at, from: Math.min(moving.x0 + dx, bestY.box.x0), to: Math.max(moving.x1 + dx, bestY.box.x1) });
  return { dx, dy, guides };
}

export const SEATS_MAX: Partial<Record<LayoutKind, number>> = { round: 24, rect: 24, row: 40 };

/** chairs that fit a table of this size: about 0.55 m of edge per chair round a table, 0.5 m per chair in a row */
export function seatsFor(kind: LayoutKind, w: number, h: number): number {
  const max = SEATS_MAX[kind] ?? 0;
  if (!max) return 0;
  const n = kind === "round" ? (Math.PI * Math.min(w, h)) / 0.55 : kind === "rect" ? (2 * Math.max(w, h)) / 0.55 : Math.max(w, h) / 0.5;
  return Math.max(1, Math.min(max, Math.floor(n + 1e-6)));
}

/**
 * A resized item: round tables stay round, nothing smaller than 0.4 m (walls 0.1 m deep), and a table's seats
 * follow its new size when `fitSeats` is set (the canvas does this on resize, so a smaller table loses chairs).
 */
export function resizeItem(it: LayoutItem, w: number, h: number, fitSeats = true): LayoutItem {
  const minH = it.kind === "wall" ? 0.1 : 0.4;
  let nw = Math.max(0.4, snap(w, 0.05));
  let nh = Math.max(minH, snap(h, 0.05));
  if (KINDS[it.kind].round) nw = nh = Math.max(nw, nh);
  const next = { ...it, w: r2(nw), h: r2(nh) };
  return fitSeats && isTable(it) ? { ...next, seats: seatsFor(it.kind, nw, nh) } : next;
}

// ---- tools: numbering, grids of tables, measuring ---------------------------------------------

/** "Table 7" → 7; a label without a trailing number → null */
export function tableNumber(label: string | undefined): number | null {
  const m = /(\d+)\s*$/.exec(label ?? "");
  return m ? Number(m[1]) : null;
}

/** Numbers round and long tables "Table 1…n" left to right, then top to bottom (rows within half a metre count as one). */
export function renumberTables(items: LayoutItem[]): LayoutItem[] {
  const tables = items.filter((i) => i.kind === "round" || i.kind === "rect").sort((a, b) => (Math.abs(a.y - b.y) < 0.5 ? a.x - b.x : a.y - b.y));
  const n = new Map(tables.map((t, i) => [t.id, `Table ${i + 1}`]));
  return items.map((i) => (n.has(i.id) ? { ...i, label: n.get(i.id) } : i));
}

/**
 * A grid of `rows × cols` items centred on `origin`, `gapX`/`gapY` metres apart edge to edge, numbered on from the
 * tables already in the plan.
 */
export function arrayItems(kind: LayoutKind, rows: number, cols: number, gapX: number, gapY: number, origin: { x: number; y: number }, existing: LayoutItem[], seats?: number): LayoutItem[] {
  const k = KINDS[kind];
  const stepX = k.w + Math.max(0, gapX) + (isTable({ kind }) ? 0.6 : 0);
  const stepY = k.h + Math.max(0, gapY) + (isTable({ kind }) ? 0.6 : 0);
  const out: LayoutItem[] = [];
  const all = [...existing];
  for (let r = 0; r < Math.max(1, rows); r++)
    for (let c = 0; c < Math.max(1, cols); c++) {
      const it = newItem(kind, { x: origin.x + (c - (cols - 1) / 2) * stepX, y: origin.y + (r - (rows - 1) / 2) * stepY }, all);
      const next = seats && isTable(it) ? { ...it, seats: Math.min(SEATS_MAX[kind] ?? seats, seats) } : it;
      out.push(next);
      all.push(next);
    }
  return out;
}

export const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);

// ---- drawing order, hit tests and selection ---------------------------------------------------

/**
 * Items draw in tiers, so a dance floor or aisle added after the tables never covers them: floor coverings, then
 * furniture, then walls and pillars, then labels. Within a tier the array order decides (later is in front).
 */
const FLOOR_TIER = new Set<LayoutKind>(["aisle", "dance", "kids", "stage", "mandap", "entrance", "umbrella"]);
export function tierOf(kind: LayoutKind): number {
  if (FLOOR_TIER.has(kind)) return 0;
  if (kind === "wall" || kind === "pillar") return 2;
  if (kind === "label") return 3;
  return 1;
}
export const TIER_NAMES = ["Floor & stage", "Furniture & décor", "Walls & pillars", "Labels"];

/** back to front, as the canvas, the PDF and the image draw them */
export function drawOrder<T extends Pick<LayoutItem, "kind">>(items: T[]): T[] {
  return items.map((it, i) => ({ it, i })).sort((a, b) => tierOf(a.it.kind) - tierOf(b.it.kind) || a.i - b.i).map((x) => x.it);
}

/** does a room point fall on the item: its rotated body (ellipse for round ones) or one of its chairs, `pad` metres wider */
export function hits(it: LayoutItem, p: { x: number; y: number }, pad = 0): boolean {
  const a = (it.rot * Math.PI) / 180;
  const dx = p.x - it.x;
  const dy = p.y - it.y;
  const lx = dx * Math.cos(a) + dy * Math.sin(a);
  const ly = -dx * Math.sin(a) + dy * Math.cos(a);
  const rx = it.w / 2 + pad;
  const ry = it.h / 2 + pad;
  if (KINDS[it.kind].round ? (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1 : Math.abs(lx) <= rx && Math.abs(ly) <= ry) return true;
  return isTable(it) && seatPositions(it).some((s) => Math.hypot(lx - s.x, ly - s.y) <= 0.3 + pad);
}

/** the visible items under a point, front first (for Alt-click to reach the one underneath) */
export function itemsAt(items: LayoutItem[], p: { x: number; y: number }, pad = 0): LayoutItem[] {
  return drawOrder(items.filter((i) => !i.hidden)).reverse().filter((i) => hits(i, p, pad));
}

/**
 * Box selection, the CAD way: dragged left to right ("inside") picks items wholly inside the box; right to left
 * ("touch") picks anything the box touches. Hidden items are never picked.
 */
export function boxSelect(items: LayoutItem[], box: { x0: number; y0: number; x1: number; y1: number }, mode: "inside" | "touch"): string[] {
  const x0 = Math.min(box.x0, box.x1);
  const x1 = Math.max(box.x0, box.x1);
  const y0 = Math.min(box.y0, box.y1);
  const y1 = Math.max(box.y0, box.y1);
  const area = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rot: 0 };
  return items.filter((it) => {
    if (it.hidden) return false;
    const b = bounds(it);
    if (mode === "inside") return b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
    return b.x1 >= x0 && b.x0 <= x1 && b.y1 >= y0 && b.y0 <= y1 && overlaps(it, area);
  }).map((i) => i.id);
}

/**
 * Z-order within a tier: to the front or back, or one step past the next item of the same tier. The array order is
 * what's stored; drawOrder applies the tiers on top.
 */
export function reorder(items: LayoutItem[], ids: string[], how: "front" | "back" | "forward" | "backward"): LayoutItem[] {
  const pick = new Set(ids);
  if (how === "front") return [...items.filter((i) => !pick.has(i.id)), ...items.filter((i) => pick.has(i.id))];
  if (how === "back") return [...items.filter((i) => pick.has(i.id)), ...items.filter((i) => !pick.has(i.id))];
  const out = [...items];
  const step = how === "forward" ? 1 : -1;
  const idx = out.map((_, i) => i).filter((i) => pick.has(out[i].id));
  for (const i of how === "forward" ? idx.reverse() : idx) {
    const t = tierOf(out[i].kind);
    let j = i + step;
    while (j >= 0 && j < out.length && tierOf(out[j].kind) !== t) j += step;
    if (j < 0 || j >= out.length || pick.has(out[j].id)) continue;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
