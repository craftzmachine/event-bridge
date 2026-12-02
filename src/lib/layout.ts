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
  // a quarter-circle segment 3 m across its outer edge; h follows from w and the sweep (curveHeight(3, 90))
  curve: { label: "Curved table", w: 3, h: 1.15, seats: 8 },
  highboy: { label: "Cocktail table (standing)", w: 0.7, h: 0.7, round: true, zone: true },
  lowtable: { label: "Coffee table", w: 1, h: 0.6, zone: true },
};

/** the editor's palette, in groups */
export const PALETTE_GROUPS: { title: string; kinds: LayoutKind[] }[] = [
  { title: "Seating", kinds: ["round", "rect", "curve", "row", "sofa", "highboy", "lowtable"] },
  { title: "Ceremony & stage", kinds: ["mandap", "stage", "aisle", "screen", "dance", "dj"] },
  { title: "Food & bar", kinds: ["buffet", "bar"] },
  { title: "Décor & lighting", kinds: ["arch", "flowerwall", "photo", "plant", "lamp", "light", "umbrella"] },
  { title: "Venue & services", kinds: ["entrance", "desk", "gifts", "kids", "speaker", "genset", "pillar", "wall", "label"] },
];
export const PALETTE: LayoutKind[] = PALETTE_GROUPS.flatMap((g) => g.kinds);

/** common sizes per kind (metres), offered in the editor's size panel */
export const SIZE_PRESETS: Partial<Record<LayoutKind, { label: string; w: number; h: number; seats?: number; sides?: 1 | 2 | 4 }[]>> = {
  mandap: [{ label: "4 × 4 m", w: 4, h: 4 }, { label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }, { label: "8 × 8 m", w: 8, h: 8 }],
  stage: [{ label: "6 × 3 m", w: 6, h: 3 }, { label: "8 × 4 m", w: 8, h: 4 }, { label: "10 × 5 m", w: 10, h: 5 }, { label: "12 × 6 m", w: 12, h: 6 }],
  dance: [{ label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }, { label: "8 × 8 m", w: 8, h: 8 }],
  aisle: [{ label: "1.2 × 8 m", w: 1.2, h: 8 }, { label: "1.5 × 10 m", w: 1.5, h: 10 }, { label: "2 × 12 m", w: 2, h: 12 }, { label: "2 × 16 m", w: 2, h: 16 }],
  round: [{ label: "Ø 1.5 m · 8", w: 1.5, h: 1.5, seats: 8 }, { label: "Ø 1.8 m · 10", w: 1.8, h: 1.8, seats: 10 }, { label: "Ø 2.1 m · 12", w: 2.1, h: 2.1, seats: 12 }],
  rect: [{ label: "1.8 × 0.75 m · 6", w: 1.8, h: 0.75, seats: 6 }, { label: "2.4 × 0.9 m · 8", w: 2.4, h: 0.9, seats: 8 }, { label: "3 × 0.9 m · 10", w: 3, h: 0.9, seats: 10 }, { label: "Square 1.5 m · 8", w: 1.5, h: 1.5, seats: 8, sides: 4 }],
  sofa: [{ label: "Armchair", w: 0.9, h: 0.85 }, { label: "2-seater", w: 1.6, h: 0.9 }, { label: "3-seater", w: 2.2, h: 0.9 }],
  lowtable: [{ label: "1 × 0.6 m", w: 1, h: 0.6 }, { label: "1.2 × 0.7 m", w: 1.2, h: 0.7 }, { label: "0.8 m square", w: 0.8, h: 0.8 }],
  highboy: [{ label: "Ø 0.6 m", w: 0.6, h: 0.6 }, { label: "Ø 0.7 m", w: 0.7, h: 0.7 }, { label: "Ø 0.8 m", w: 0.8, h: 0.8 }],
  row: [{ label: "6 chairs", w: 3, h: 0.6, seats: 6 }, { label: "10 chairs", w: 5, h: 0.6, seats: 10 }, { label: "16 chairs", w: 8, h: 0.6, seats: 16 }],
  screen: [{ label: "3 × 0.3 m", w: 3, h: 0.3 }, { label: "4 × 0.3 m", w: 4, h: 0.3 }, { label: "6 × 0.3 m", w: 6, h: 0.3 }],
  kids: [{ label: "4 × 4 m", w: 4, h: 4 }, { label: "5 × 5 m", w: 5, h: 5 }, { label: "6 × 6 m", w: 6, h: 6 }],
  arch: [{ label: "2.4 m", w: 2.4, h: 0.6 }, { label: "3 m", w: 3, h: 0.6 }, { label: "4 m", w: 4, h: 0.8 }],
  flowerwall: [{ label: "2.4 × 0.4 m", w: 2.4, h: 0.4 }, { label: "3 × 0.4 m", w: 3, h: 0.4 }, { label: "4 × 0.4 m", w: 4, h: 0.4 }],
  umbrella: [{ label: "Ø 2 m", w: 2, h: 2 }, { label: "Ø 2.5 m", w: 2.5, h: 2.5 }, { label: "Ø 3 m", w: 3, h: 3 }],
};

export const isTable = (it: Pick<LayoutItem, "kind">) => it.kind === "round" || it.kind === "rect" || it.kind === "curve" || it.kind === "row";
/** a table people dine at (numbered, dressed, counted for dinner), as opposed to a chair row */
export const isDining = (it: Pick<LayoutItem, "kind">) => it.kind === "round" || it.kind === "rect" || it.kind === "curve";
export const snap = (n: number, step = GRID) => Math.round(n / step) * step;
const r2 = (n: number) => Math.round(n * 100) / 100;

// ---- curved tables -----------------------------------------------------------------------------------------------
// A curved table is a ring segment: `w` is the chord across its outer edge, the sweep is `arc` degrees, the table is
// CURVE_DEPTH deep, and it bulges towards −y (the top). `h` is derived from w and the sweep (curveHeight), so the item's
// box is exactly the segment's bounding box and everything that works on boxes (bounds, clamping, the Transformer)
// keeps working.

export const CURVE_DEPTH = 0.75;
export const ARC_MIN = 30;
export const ARC_MAX = 180;
export const arcOf = (it: Pick<LayoutItem, "arc">) => Math.max(ARC_MIN, Math.min(ARC_MAX, it.arc ?? 90));

/** outer and inner radius, half the sweep (radians), the circle's centre (local y) and the box height */
export function curveGeom(it: Pick<LayoutItem, "w" | "arc">) {
  const half = (arcOf(it) * Math.PI) / 360;
  const R = it.w / 2 / Math.sin(half);
  const r = Math.max(0.05, R - CURVE_DEPTH);
  const h = R - r * Math.cos(half);
  return { R, r, half, cy: R - h / 2, h };
}
export const curveHeight = (w: number, arc?: number) => r2(curveGeom({ w, arc }).h);
/** the narrowest a curve may be, so its inner edge keeps a 0.4 m radius for chairs */
export const curveMinWidth = (arc?: number) => r2(2 * (CURVE_DEPTH + 0.4) * Math.sin((arcOf({ arc }) * Math.PI) / 360));
/** a point at angle φ (radians, clockwise from up) and radius ρ on a curve, in its own frame */
export const curvePoint = (g: { cy: number }, phi: number, rho: number) => ({ x: rho * Math.sin(phi), y: g.cy - rho * Math.cos(phi) });
/** where a curve's number or name goes: the middle of the table top */
export const curveMid = (it: Pick<LayoutItem, "w" | "arc">) => {
  const g = curveGeom(it);
  return curvePoint(g, 0, (g.R + g.r) / 2);
};
/** the outline as an SVG path, in the item's own frame */
export function curvePath(it: Pick<LayoutItem, "w" | "arc">): string {
  const g = curveGeom(it);
  const o0 = curvePoint(g, -g.half, g.R);
  const o1 = curvePoint(g, g.half, g.R);
  const i1 = curvePoint(g, g.half, g.r);
  const i0 = curvePoint(g, -g.half, g.r);
  const f = (n: number) => Math.round(n * 1000) / 1000;
  return `M${f(o0.x)} ${f(o0.y)}A${f(g.R)} ${f(g.R)} 0 0 1 ${f(o1.x)} ${f(o1.y)}L${f(i1.x)} ${f(i1.y)}A${f(g.r)} ${f(g.r)} 0 0 0 ${f(i0.x)} ${f(i0.y)}Z`;
}
/** a curve with a new width or sweep: the width kept wide enough, the height recomputed */
export function shapeCurve<T extends Pick<LayoutItem, "w" | "h" | "arc">>(it: T, w = it.w, arc = it.arc): T {
  const a = arc === undefined ? undefined : Math.round(arcOf({ arc }));
  const nw = r2(Math.max(curveMinWidth(a), w));
  return { ...it, w: nw, h: curveHeight(nw, a), ...(a === undefined ? {} : { arc: a }) };
}

/**
 * The item's shape as convex polygons in room metres: one rectangle, or a curve cut into short quads. Overlap tests and
 * footprints use these, so the open middle of a horseshoe isn't counted as table.
 */
export function outline(it: Pick<LayoutItem, "kind" | "x" | "y" | "w" | "h" | "rot" | "arc">, pad = 0): [number, number][][] {
  if (it.kind !== "curve") return [corners({ ...it, w: it.w + pad * 2, h: it.h + pad * 2 })];
  const g = curveGeom(it);
  const n = Math.max(2, Math.ceil(arcOf(it) / 15));
  const a = (it.rot * Math.PI) / 180;
  const toRoom = (p: { x: number; y: number }): [number, number] => [it.x + p.x * Math.cos(a) - p.y * Math.sin(a), it.y + p.x * Math.sin(a) + p.y * Math.cos(a)];
  const ext = pad / g.R;
  const inner = Math.max(0, g.r - pad);
  const out: [number, number][][] = [];
  for (let i = 0; i < n; i++) {
    // chords cut a centimetre or two off the arc's bulge, which is fine for overlaps and footprints
    const p0 = -g.half + (2 * g.half * i) / n - (i === 0 ? ext : 0);
    const p1 = -g.half + (2 * g.half * (i + 1)) / n + (i === n - 1 ? ext : 0);
    out.push([toRoom(curvePoint(g, p0, inner)), toRoom(curvePoint(g, p0, g.R + pad)), toRoom(curvePoint(g, p1, g.R + pad)), toRoom(curvePoint(g, p1, inner))]);
  }
  return out;
}

/** is a point (in the item's own frame) on a curved table, `pad` metres wider all round */
export function onCurve(it: Pick<LayoutItem, "w" | "arc">, lx: number, ly: number, pad = 0): boolean {
  const g = curveGeom(it);
  const dx = lx;
  const dy = g.cy - ly;
  const rho = Math.hypot(dx, dy);
  const phi = Math.atan2(dx, dy);
  return rho >= g.r - pad && rho <= g.R + pad && Math.abs(phi) <= g.half + pad / Math.max(rho, 0.01);
}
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
export function overlaps(a: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot"> & { kind?: LayoutKind; arc?: number }, b: Pick<LayoutItem, "x" | "y" | "w" | "h" | "rot"> & { kind?: LayoutKind; arc?: number }): boolean {
  // a curved table is several pieces: overlapping means some piece of one overlaps some piece of the other
  if (a.kind === "curve" || b.kind === "curve") {
    const pa = outline({ ...a, kind: a.kind ?? "rect" });
    const pb = outline({ ...b, kind: b.kind ?? "rect" });
    return pa.some((p) => pb.some((q) => convexOverlap(p, q)));
  }
  return convexOverlap(corners(a), corners(b));
}

/** do two items' bodies touch or come within `pad` metres (tables pushed together into one run) */
export function touching(a: LayoutItem, b: LayoutItem, pad = 0.05): boolean {
  const pa = outline(a, pad / 2);
  const pb = outline(b, pad / 2);
  return pa.some((p) => pb.some((q) => convexOverlap(p, q)));
}

/** separating axis test for two convex polygons; touching edges don't count */
function convexOverlap(pa: [number, number][], pb: [number, number][]): boolean {
  for (const poly of [pa, pb]) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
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
 * the table. Round: evenly round the edge. Long table: along both long sides, or the top side only (`sides` 1), or all
 * round (`sides` 4, the ends getting their share by length). Curved table: along the outer and inner edges by their
 * lengths, or the outer edge only. Chair row: in a line, facing up (the stage or mandap is at the top of a starter
 * plan).
 */
export function seatPositions(it: Pick<LayoutItem, "kind" | "w" | "h" | "seats"> & { sides?: 1 | 2 | 4; arc?: number }): { x: number; y: number; a: number }[] {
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
  if (it.kind === "curve") {
    const g = curveGeom(it);
    // by edge length, at least one inside when both sides are seated
    const outer = it.sides === 1 || n === 1 ? n : Math.min(n - 1, Math.max(1, Math.round((n * g.R) / (g.R + g.r))));
    const along = (count: number, rho: number, back: number) =>
      Array.from({ length: count }, (_, i) => {
        const phi = -g.half + ((2 * g.half) / count) * (i + 0.5);
        const p = curvePoint(g, phi, rho);
        return { x: r2(p.x), y: r2(p.y), a: r2((phi * 180) / Math.PI + back) };
      });
    return [...along(outer, g.R + 0.3, 0), ...along(n - outer, Math.max(0.1, g.r - 0.3), 180)];
  }
  const side = (count: number, y: number, a: number) => Array.from({ length: count }, (_, i) => ({ x: r2(-it.w / 2 + (it.w / count) * (i + 0.5)), y, a }));
  if (it.sides === 1) return side(n, -it.h / 2 - 0.3, 0);
  if (it.sides === 4 && n >= 4) {
    // the ends take their share by length (at least one each), the long sides the rest, top first
    const end = Math.max(1, Math.round((n * it.h) / (2 * (it.w + it.h))));
    const ends = Math.min(end, Math.floor((n - 2) / 2));
    const top = Math.ceil((n - ends * 2) / 2);
    const bottom = n - ends * 2 - top;
    const across = (count: number, x: number, a: number) => Array.from({ length: count }, (_, i) => ({ x, y: r2(-it.h / 2 + (it.h / count) * (i + 0.5)), a }));
    return [...side(top, -it.h / 2 - 0.3, 0), ...across(ends, it.w / 2 + 0.3, 90), ...side(bottom, it.h / 2 + 0.3, 180), ...across(ends, -it.w / 2 - 0.3, 270)];
  }
  // long table: half on each long side (the extra one on the top side)
  const top = Math.ceil(n / 2);
  const bottom = n - top;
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
    label: isDining({ kind }) ? nextTableLabel(items) : kind === "label" ? "Label" : k.label,
  };
}

/** a copy with fresh ids, for templates and duplicates */
export const cloneItems = (items: LayoutItem[], dx = 0, dy = 0) => items.map((i) => ({ ...i, id: uid(), x: r2(i.x + dx), y: r2(i.y + dy) }));

export type Starter =
  | "rounds" | "banquet" | "family" | "ushape" | "horseshoe" | "serpentine" | "square" | "cocktail" | "lounge" | "mixed"
  | "ceremony" | "sadya" | "party" | "engagement";
/** the common seating styles first, then layouts for particular functions */
export const STARTERS: { id: Starter; label: string; hint: string }[] = [
  { id: "rounds", label: "Round tables", hint: "Classic and social: guests can talk across the table. Stage, dance floor, buffet and rounds of 10" },
  { id: "banquet", label: "Banquet long tables", hint: "A head table and long tables of 8 for a sit-down meal" },
  { id: "family", label: "Family-style rows", hint: "One or several long rows of joined tables, for a family-style feel" },
  { id: "ushape", label: "U-shaped", hint: "Guests sit around three sides, the centre left open, the open end towards the stage" },
  { id: "horseshoe", label: "Horseshoe", hint: "Like a U, with a rounded end of curved tables" },
  { id: "serpentine", label: "Serpentine", hint: "Curved tables joined into flowing S-shaped rows" },
  { id: "square", label: "Square tables", hint: "Tables of 8, two a side: flexible for smaller groups, a modern look" },
  { id: "cocktail", label: "Cocktail-style", hint: "Mostly standing: high cocktail tables, a few small tables and lounge seats, bar and DJ" },
  { id: "lounge", label: "Lounge", hint: "Sofas, armchairs and coffee tables for a relaxed reception (lounge seats aren't in the seating chart)" },
  { id: "mixed", label: "Mixed seating", hint: "Round tables near the stage, a banquet table down one side and a lounge corner" },
  { id: "ceremony", label: "Mandap with chair rows", hint: "Mandap at the front, an aisle and rows of chairs" },
  { id: "sadya", label: "Sadya hall", hint: "Long lines of tables for a served sadya, with a serving area" },
  { id: "party", label: "Reception with dance floor", hint: "Stage and flower wall, a dance floor in the middle, rounds around it" },
  { id: "engagement", label: "Engagement", hint: "Stage with a flower wall and lamp, rounds of 8, a gifts table" },
];

/**
 * A first plan sized for the guests, for the planner to adjust. The room grows to fit; nothing overlaps.
 */
export function starterLayout(kind: Starter, guests: number): VenueLayout {
  const people = Math.max(10, Math.min(3000, Math.round(guests) || 100));
  if (kind === "sadya" || kind === "party" || kind === "engagement" || kind === "square") return sizedStarter(kind, people);
  if (kind === "family") return familyRows(people);
  if (kind === "ushape" || kind === "horseshoe") return uShapes(kind, people);
  if (kind === "serpentine") return serpentine(people);
  if (kind === "cocktail") return cocktail(people);
  if (kind === "lounge") return lounge(people);
  if (kind === "mixed") return mixed(people);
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
function sizedStarter(kind: "sadya" | "party" | "engagement" | "square", people: number): VenueLayout {
  const perGuest = { sadya: 1.1, party: 1.7, engagement: 1.6, square: 1.9 }[kind];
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
      // in the middle, but never up against the stage in a small room
      add("dance", w / 2, Math.max(h * 0.5, 9.2), { w: 6, h: 6 });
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
      add("stage", w / 2, 2.5, { w: 6, h: 3 });
      add("buffet", 1.1, h / 2, { rot: 90 });
      add("entrance", w / 2, h - 0.25);
    }
    const style = kind === "sadya" ? "sadya" : kind === "square" ? "long" : "rounds";
    const table = kind === "engagement" ? { w: 1.5, h: 1.5, seats: 8 } : kind === "square" ? { w: 1.5, h: 1.5, seats: 8, sides: 4 as const } : undefined;
    const r = autoLayout({ w, h, items }, { style, guests: people, ...(table ? { table } : {}) });
    if (!r.short || tries >= 12) return r.layout;
    area *= 1.15;
  }
}

// ---- the seating-style templates built by hand ---------------------------------------------------------------------

/** items for a template, placed exactly (not on the grid) so tables pushed together meet edge to edge */
/** rooms are sized in half metres, rounded up so nothing placed near a wall ends up outside */
const up = (n: number) => Math.ceil(n * 2 - 1e-9) / 2;

function placer() {
  const items: LayoutItem[] = [];
  const add = (k: LayoutKind, x: number, y: number, extra: Partial<LayoutItem> = {}) => {
    const it: LayoutItem = { ...newItem(k, { x, y }, items), x: r2(x), y: r2(y), ...extra };
    items.push(it);
    return it;
  };
  return { items, add };
}
/** a long table pushed into a run, seated on one side (1) or both (2) */
const RUN = { w: 2.4, h: 0.9 };
/** how far a chair reaches beyond a table's edge, to its back */
const CHAIR_REACH = 0.55;
/** the stage every hand-built template starts with: 8 × 3 m, its front edge at 4 m */
const STAGE_FRONT = 4;
/** room left in front of the stage, behind the last chairs and round the walls */
const FRONT_GAP = 2.2;
const BACK_GAP = 3;

/** Family style: long runs of joined tables from the stage backwards, guests on both sides. */
function familyRows(people: number): VenueLayout {
  const per = Math.floor(RUN.w / 0.55) * 2; // 8 a table
  const tables = Math.ceil(people / per);
  const runs = Math.max(1, Math.ceil(tables / 8));
  const each = Math.ceil(tables / runs);
  // centre to centre: the table, chairs both sides and a 1 m walk between chair backs
  const pitch = RUN.h + CHAIR_REACH * 2 + 1;
  const top = STAGE_FRONT + FRONT_GAP;
  const w = up(Math.max(16, runs * pitch + 7));
  const h = up(top + each * RUN.w + BACK_GAP + 1);
  const { items, add } = placer();
  add("stage", w / 2, 2.5, { w: 8, h: 3 });
  // the buffet along the left wall, clear of the first run's chairs
  add("buffet", 1.1, top + Math.min(each * RUN.w, 6) / 2, { rot: 90 });
  const x0 = w / 2 - ((runs - 1) * pitch) / 2;
  for (let r = 0; r < runs; r++)
    for (let t = 0; t < each && items.filter(isDining).length < tables; t++) add("rect", x0 + r * pitch, top + RUN.w * (t + 0.5), { rot: 90, seats: per });
  add("entrance", w / 2, h - 0.25);
  return { w, h, items: renumberTables(items) };
}

/**
 * U-shapes or horseshoes: guests on the outside only, the middle open for serving, the open end towards the stage. One
 * unit seats up to about 50; bigger weddings get several side by side.
 */
function uShapes(kind: "ushape" | "horseshoe", people: number): VenueLayout {
  const armSeats = Math.floor(RUN.w / 0.55); // 4 on one side of a 2.4 m table
  const units = Math.max(1, Math.ceil(people / 48));
  const need = Math.ceil(people / units);
  // the U's base: long tables; the horseshoe's: a half-circle of curved table
  const R = 2.4;
  const depth = kind === "horseshoe" ? CURVE_DEPTH : RUN.h;
  const curveSeats = seatsFor("curve", 2 * R, R, { sides: 1, arc: 180 });
  const tablesNeeded = Math.ceil(need / armSeats);
  const base = kind === "ushape" ? Math.max(2, Math.min(5, Math.round(tablesNeeded / 3))) : 0;
  const baseSeats = kind === "ushape" ? base * armSeats : curveSeats;
  const arms = Math.max(1, Math.ceil((need - baseSeats) / (2 * armSeats)));
  const inner = kind === "ushape" ? base * RUN.w : 2 * R;
  const unitW = inner + CHAIR_REACH * 2;
  const unitH = arms * RUN.w + (kind === "ushape" ? RUN.h : R + 0.02) + CHAIR_REACH;
  const cols = Math.min(units, 3);
  const rows = Math.ceil(units / cols);
  const gap = 1.4;
  const top = STAGE_FRONT + FRONT_GAP;
  const w = up(Math.max(14, cols * unitW + (cols - 1) * gap + 4));
  const h = up(top + rows * unitH + (rows - 1) * gap + BACK_GAP);
  const { items, add } = placer();
  add("stage", w / 2, 2.5, { w: 8, h: 3 });
  const left = w / 2 - (cols * unitW + (cols - 1) * gap) / 2;
  for (let u = 0; u < units; u++) {
    const ux = left + (u % cols) * (unitW + gap) + CHAIR_REACH;
    const uy = top + Math.floor(u / cols) * (unitH + gap);
    const baseY = uy + arms * RUN.w;
    // arms: the left one seated on its left, the right one on its right (a long table's seats are on its top side)
    const armX = kind === "ushape" ? [ux + RUN.h / 2, ux + inner - RUN.h / 2] : [ux + R - (R + (R - depth)) / 2, ux + R + (R + (R - depth)) / 2];
    for (let k = 0; k < arms; k++) {
      add("rect", armX[0], uy + RUN.w * (k + 0.5), { rot: 270, h: depth, sides: 1, seats: armSeats });
      add("rect", armX[1], uy + RUN.w * (k + 0.5), { rot: 90, h: depth, sides: 1, seats: armSeats });
    }
    if (kind === "ushape") for (let b = 0; b < base; b++) add("rect", ux + RUN.w * (b + 0.5), baseY + RUN.h / 2, { rot: 180, sides: 1, seats: armSeats });
    // the curve turned over, so it bulges away from the stage; its ends meet the arms
    else add("curve", ux + R, baseY + 0.02 + R / 2, { ...shapeCurve({ w: 2 * R, h: R, arc: 180 }), rot: 180, sides: 1, seats: curveSeats });
  }
  add("entrance", w / 2, h - 0.25);
  return { w, h, items: renumberTables(items) };
}

/** Serpentine: 90° curved tables joined end to end, turning each way in turn, seated on both sides. */
function serpentine(people: number): VenueLayout {
  // each piece spans 89° of a 90° step, so neighbours meet with a 2–3 cm gap instead of sharing an edge exactly
  const R = 1.5 / Math.SQRT1_2;
  const proto = shapeCurve({ w: 2 * R * Math.sin((44.5 * Math.PI) / 180), h: 0, arc: 89 });
  const g = curveGeom(proto);
  const seats = 8;
  const total = Math.ceil(people / seats);
  // the next circle's centre is past the shared end, so the outer edge of one runs into the inner edge of the next
  const step = (g.R + g.r) * Math.SQRT1_2;
  const perRow = Math.max(2, Math.min(total, Math.floor(20 / step) + 1));
  const rows = Math.ceil(total / perRow);
  // one row, its first circle centre at 0,0
  const row = (n: number) =>
    Array.from({ length: n }, (_, k) => {
      const flip = k % 2 === 1;
      const cx = k * step;
      const cy = flip ? -step : 0;
      return { x: cx, y: flip ? cy + g.cy : cy - g.cy, rot: flip ? 180 : 0 };
    });
  const sample = row(perRow).map((p) => ({ ...proto, ...p, id: "", kind: "curve" as const, seats }));
  const chairYs = sample.flatMap((it) => seatPositions(it).map((s) => seatInRoom(it, s).y));
  const minY = Math.min(...chairYs) - 0.25;
  const maxY = Math.max(...chairYs) + 0.25;
  const xs = sample.flatMap((it) => seatPositions(it).map((s) => seatInRoom(it, s).x));
  const minX = Math.min(...xs) - 0.25;
  const maxX = Math.max(...xs) + 0.25;
  const pitch = maxY - minY + TABLE_WALK;
  const top = STAGE_FRONT + FRONT_GAP;
  const w = up(Math.max(14, maxX - minX + 4));
  const h = up(top + rows * pitch - TABLE_WALK + BACK_GAP);
  const { items, add } = placer();
  add("stage", w / 2, 2.5, { w: 8, h: 3 });
  const dx = w / 2 - (minX + maxX) / 2;
  let left = total;
  for (let r = 0; r < rows; r++) {
    const n = Math.min(perRow, left);
    left -= n;
    for (const p of row(n)) add("curve", p.x + dx, p.y + top - minY + r * pitch, { ...proto, rot: p.rot, seats });
  }
  add("entrance", w / 2, h - 0.25);
  return { w, h, items: renumberTables(items) };
}
/** between two rows of chairs: chair backs and room to walk */
const TABLE_WALK = 1.05;

/** a lounge corner: two sofas facing over a coffee table, an armchair at each end; about 8 people */
const LOUNGE = { w: 3.75, h: 3.4, people: 8 };
function addLounge(add: ReturnType<typeof placer>["add"], x: number, y: number) {
  add("lowtable", x, y, { w: 1.2, h: 0.7 });
  add("sofa", x, y - 1.25);
  add("sofa", x, y + 1.25, { rot: 180 });
  add("sofa", x - 1.45, y, { w: 0.9, h: 0.85, rot: 270, label: "Armchair" });
  add("sofa", x + 1.45, y, { w: 0.9, h: 0.85, rot: 90, label: "Armchair" });
}

/**
 * Spots for `n` small items of size `s` on a grid across the room's free floor, `gap` metres from everything else (and
 * from chairs), well clear of the entrance.
 */
function freeSpots(items: LayoutItem[], room: { w: number; h: number }, n: number, s: number, gap: number): { x: number; y: number }[] {
  const blocks = items.map((i) => {
    const b = bounds(i);
    const d = (isTable(i) ? CHAIR_REACH : 0) + gap + (i.kind === "entrance" ? 1.5 : 0);
    return { x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d };
  });
  const out: { x: number; y: number }[] = [];
  const pitch = s + gap;
  for (let y = 1 + s / 2; y <= room.h - 1 - s / 2 && out.length < n; y += pitch)
    for (let x = 1 + s / 2; x <= room.w - 1 - s / 2 && out.length < n; x += pitch) {
      const box = { x0: x - s / 2, y0: y - s / 2, x1: x + s / 2, y1: y + s / 2 };
      if (!blocks.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) out.push({ x: r2(x), y: r2(y) });
    }
  return out;
}

/**
 * Cocktail: mostly standing at high tables (about six round each), small rounds of 4 for a fifth of the guests (the
 * elders), a lounge corner, the bar and DJ.
 */
function cocktail(people: number): VenueLayout {
  const highboys = Math.ceil(people / 6);
  const seated = Math.max(4, Math.ceil(people / 5));
  let area = people * 1.1 + 90;
  for (let tries = 0; ; tries++) {
    const w = snap(Math.max(16, Math.sqrt(area * 1.4)), 0.5);
    const h = snap(Math.max(14, area / w), 0.5);
    const { items, add } = placer();
    add("bar", w / 2, 1.2);
    add("dj", w - 2.2, 1.5);
    for (const [x, y] of [[0.8, 0.8], [0.8, h - 0.8], [w - 0.8, h - 0.8]] as const) add("light", x, y);
    addLounge(add, 1 + LOUNGE.w / 2, h / 2);
    add("entrance", w / 2, h - 0.25);
    const r = autoLayout({ w, h, items }, { style: "rounds", guests: seated, table: { w: 1.2, h: 1.2, seats: 4 } });
    const spots = freeSpots(r.layout.items, { w, h }, highboys, 0.7, 1.3);
    if ((!r.short && spots.length >= highboys) || tries >= 14) {
      const l = r.layout;
      const made = spots.map((p) => newItem("highboy", p, l.items));
      return { ...l, items: [...l.items, ...made.map((m, i) => ({ ...m, x: spots[i].x, y: spots[i].y }))] };
    }
    area *= 1.15;
  }
}

/** Lounge: clusters of sofas, armchairs and a coffee table, with the bar and DJ; no seating-chart tables. */
function lounge(people: number): VenueLayout {
  const n = Math.max(1, Math.ceil(people / LOUNGE.people));
  const cols = Math.max(2, Math.ceil(Math.sqrt(n * 1.2)));
  const rows = Math.ceil(n / cols);
  const gx = LOUNGE.w + 1.6;
  const gy = LOUNGE.h + 1.6;
  const top = 4;
  const w = up(Math.max(14, cols * gx + 2.4));
  const h = up(top + rows * gy + BACK_GAP);
  const { items, add } = placer();
  add("bar", w / 2, 1.2);
  add("dj", w - 2.2, 1.5);
  for (const [x, y] of [[0.8, 0.8], [0.8, h - 0.8], [w - 0.8, h - 0.8]] as const) add("light", x, y);
  const x0 = w / 2 - ((cols - 1) * gx) / 2;
  for (let i = 0; i < n; i++) addLounge(add, x0 + (i % cols) * gx, top + LOUNGE.h / 2 + Math.floor(i / cols) * gy);
  add("entrance", w / 2, h - 0.25);
  return { w, h, items };
}

/**
 * Mixed: a banquet run down the left side for the family, round tables near the stage for everyone else, and a lounge
 * corner at the back.
 */
function mixed(people: number): VenueLayout {
  const runTables = Math.max(2, Math.min(5, Math.round(people / 40)));
  const runSeats = runTables * 8;
  let area = people * 1.8 + 140;
  for (let tries = 0; ; tries++) {
    const w = snap(Math.max(20, Math.sqrt(area * 1.4)), 0.5);
    const h = snap(Math.max(16, area / w), 0.5);
    const { items, add } = placer();
    add("stage", w / 2, 2.5, { w: 8, h: 3 });
    add("dance", w / 2, 7.5, { w: 5, h: 5 });
    const runTop = STAGE_FRONT + FRONT_GAP;
    const runX = 1 + CHAIR_REACH + RUN.h / 2;
    // a stand-in so the round tables keep clear of the run and its chairs; swapped for the tables afterwards
    const hold = add("gifts", runX, runTop + (runTables * RUN.w) / 2, { w: RUN.h + CHAIR_REACH * 2, h: runTables * RUN.w + 0.2, label: "hold" });
    addLounge(add, w - 1 - LOUNGE.w / 2, h - BACK_GAP - LOUNGE.h / 2);
    add("entrance", w / 2, h - 0.25);
    const r = autoLayout({ w, h, items }, { style: "rounds", guests: Math.max(0, people - runSeats) });
    if (!r.short || tries >= 14) {
      const out = placer();
      out.items.push(...r.layout.items.filter((i) => i.id !== hold.id));
      for (let t = 0; t < runTables; t++) out.add("rect", runX, runTop + RUN.w * (t + 0.5), { rot: 90, seats: 8 });
      return { ...r.layout, items: renumberTables(out.items) };
    }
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

export const SEATS_MAX: Partial<Record<LayoutKind, number>> = { round: 24, rect: 24, curve: 24, row: 40 };

/**
 * chairs that fit a table of this size: about 0.55 m of edge per chair round a table, 0.5 m per chair in a row. A long
 * table seated on one side counts that side; all round, the perimeter less the corners. A curve counts the edges it
 * seats.
 */
export function seatsFor(kind: LayoutKind, w: number, h: number, opts: { sides?: 1 | 2 | 4; arc?: number } = {}): number {
  const max = SEATS_MAX[kind] ?? 0;
  if (!max) return 0;
  let n: number;
  if (kind === "round") n = (Math.PI * Math.min(w, h)) / 0.55;
  else if (kind === "curve") {
    const g = curveGeom({ w, arc: opts.arc });
    n = ((opts.sides === 1 ? g.R : g.R + g.r) * 2 * g.half) / 0.55;
  } else if (kind === "rect") n = opts.sides === 1 ? w / 0.55 : opts.sides === 4 ? (2 * (w + h) - 1.2) / 0.55 : (2 * w) / 0.55;
  // chairs line up along w (seatPositions), so a table or row stood on end holds what fits along w
  else n = w / 0.5;
  return Math.max(1, Math.min(max, Math.floor(n + 1e-6)));
}

/**
 * A resized item: round tables stay round, nothing smaller than 0.4 m (walls 0.1 m deep), and a table's seats
 * follow its new size when `fitSeats` is set (the canvas does this on resize, so a smaller table loses chairs).
 */
export function resizeItem(it: LayoutItem, w: number, h: number, fitSeats = true): LayoutItem {
  // a curve's height follows its width and sweep
  if (it.kind === "curve") {
    const next = shapeCurve(it, snap(w, 0.05));
    return fitSeats ? { ...next, seats: seatsFor("curve", next.w, next.h, next) } : next;
  }
  const minH = it.kind === "wall" ? 0.1 : 0.4;
  let nw = Math.max(0.4, snap(w, 0.05));
  let nh = Math.max(minH, snap(h, 0.05));
  if (KINDS[it.kind].round) nw = nh = Math.max(nw, nh);
  const next = { ...it, w: r2(nw), h: r2(nh) };
  return fitSeats && isTable(it) ? { ...next, seats: seatsFor(it.kind, nw, nh, it) } : next;
}

// ---- tools: numbering, grids of tables, measuring ---------------------------------------------

/** "Table 7" → 7; a label without a trailing number → null */
export function tableNumber(label: string | undefined): number | null {
  const m = /(\d+)\s*$/.exec(label ?? "");
  return m ? Number(m[1]) : null;
}

/** Numbers round and long tables "Table 1…n" left to right, then top to bottom (rows within half a metre count as one). */
export function renumberTables(items: LayoutItem[]): LayoutItem[] {
  const tables = items.filter(isDining).sort((a, b) => (Math.abs(a.y - b.y) < 0.5 ? a.x - b.x : a.y - b.y));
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
  if (it.kind === "curve" ? onCurve(it, lx, ly, pad) : KINDS[it.kind].round ? (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1 : Math.abs(lx) <= rx && Math.abs(ly) <= ry) return true;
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
