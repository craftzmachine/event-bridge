// A floor plan as a 3D scene description, in metres with y up: the plan's x stays x and its y becomes z. Pure, so
// layout3d.test.ts checks it in Node; src/components/layout/Plan3D.tsx draws it with three.js. Tables are dressed
// (cloths to the floor, chargers, plates and glasses at every seat, centrepieces with candles), the stage and mandap
// are decorated, and every light source is listed in `glows` for the evening look and the bloom.
import type { LayoutItem, VenueLayout } from "../types";
import { CURVE_DEPTH, KINDS, curveGeom, curveMid, curvePoint, isDining, isTable, seatPositions } from "./layout";

/** named materials, so the renderer picks the look */
export type Paint =
  | "linen" | "gold" | "stage" | "wood" | "dark" | "floral" | "wall" | "dance" | "carpet"
  | "brass" | "flame" | "marigold" | "drape" | "glass" | "petal" | "screen" | "white" | "green" | "runner";

export type Shape = "box" | "cyl" | "sphere" | "cone" | "skirt" | "ring" | "arc";

export interface Part {
  /**
   * box: width (x) × height (y) × depth (z); cyl, cone, skirt (an open cloth flaring 8% to the floor): radius w,
   * height h; sphere: radii w, h, d; ring (a full torus) and arc (half of one, standing up): radius w
   */
  shape: Shape;
  /** centre */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** turn about the vertical axis, radians */
  rotY: number;
  /** tip about the item's own x axis first (garlands hanging, arches standing), radians */
  rotX?: number;
  paint: Paint;
  /** the plan item it belongs to */
  itemId: string;
}

export interface Chair {
  x: number;
  z: number;
  rotY: number;
  itemId: string;
  seat: number;
  /** the frame the renderer draws */
  style: ChairKind;
}

export type ChairKind = "chiavari" | "crossback";

export interface Label3D {
  text: string;
  x: number;
  y: number;
  z: number;
  /** table numbers are drawn as round badges */
  badge: boolean;
}

/** a small light source: a candle, a lamp flame, a light stand's head, an uplight */
export interface Glow {
  x: number;
  y: number;
  z: number;
  /** how far it lights, metres */
  reach: number;
  kind: "candle" | "flame" | "spot" | "uplight";
}

export interface Scene3D {
  w: number;
  d: number;
  parts: Part[];
  chairs: Chair[];
  labels: Label3D[];
  glows: Glow[];
  chairStyle: ChairKind;
  /** where people come in, and where they look (the stage or mandap), for the camera presets */
  entrance: { x: number; z: number };
  focus: { x: number; z: number };
}

export const HEIGHTS = { table: 0.76, stage: 0.6, mandap: 2.7, pillar: 2.6, counter: 0.95, wall: 2.4, chairSeat: 0.46, chairBack: 0.92, room: 4 };

const deg = (d: number) => (d * Math.PI) / 180;

/** a point in the item's own frame (metres from its centre) in room coordinates */
function place(it: LayoutItem, lx: number, lz: number) {
  const a = deg(it.rot);
  return { x: it.x + lx * Math.cos(a) - lz * Math.sin(a), z: it.y + lx * Math.sin(a) + lz * Math.cos(a) };
}

/** the lowest point of a part, for checks (rings and arcs stand up by their radius) */
export function bottomOf(p: Part): number {
  if (p.shape === "sphere") return p.y - p.h;
  // an arc stands on its two ends; a ring lies flat when tipped, else stands on its rim
  if (p.shape === "arc" || (p.shape === "ring" && p.rotX)) return p.y - p.w * 0.1;
  if (p.shape === "ring") return p.y - p.w * 1.1;
  return p.y - p.h / 2;
}

/** `chair` overrides the plan's own choice (a cross-back décor gives cross-back chairs, anything else Chiavari) */
export function buildScene(l: VenueLayout, opts: { chair?: ChairKind } = {}): Scene3D {
  const style: ChairKind = opts.chair ?? (l.decor?.chair === "crossback" ? "crossback" : "chiavari");
  const parts: Part[] = [];
  const chairs: Chair[] = [];
  const labels: Label3D[] = [];
  const glows: Glow[] = [];
  for (const it of l.items) {
    const hw = it.w / 2;
    const hd = it.h / 2;
    const add = (shape: Shape, lx: number, lz: number, y: number, w: number, h: number, d: number, paint: Paint, rotX?: number, turn = 0) => {
      const p = place(it, lx, lz);
      parts.push({ shape, x: p.x, y, z: p.z, w, h, d, rotY: -deg(it.rot + turn), ...(rotX ? { rotX } : {}), paint, itemId: it.id });
    };
    const glow = (lx: number, lz: number, y: number, reach: number, kind: Glow["kind"]) => {
      const p = place(it, lx, lz);
      glows.push({ x: p.x, y, z: p.z, reach, kind });
    };
    const seats = isTable(it) ? seatPositions(it) : [];
    seats.forEach((s, i) => {
      const p = place(it, s.x, s.y);
      chairs.push({ x: p.x, z: p.z, rotY: -deg(s.a + it.rot), itemId: it.id, seat: i, style });
    });
    // a place setting in front of each chair at a dining table: charger, plate, napkin, glass
    const setting = (s: { x: number; y: number; a: number }) => {
      // towards the table: opposite the way the chair's back points
      const dir = it.kind === "round" ? { x: -s.x, y: -s.y } : { x: -Math.sin(deg(s.a)), y: Math.cos(deg(s.a)) };
      const len = Math.hypot(dir.x, dir.y) || 1;
      const ux = dir.x / len;
      const uz = dir.y / len;
      const px = s.x + ux * 0.55;
      const pz = s.y + uz * 0.55;
      const top = HEIGHTS.table;
      add("cyl", px, pz, top + 0.006, 0.16, 0.012, 0, "gold");
      add("cyl", px, pz, top + 0.016, 0.12, 0.012, 0, "white");
      add("box", px, pz, top + 0.03, 0.09, 0.02, 0.05, "linen");
      // the glass sits to the guest's right, towards the table's centre
      add("cyl", px + ux * 0.12 - uz * 0.13, pz + uz * 0.12 + ux * 0.13, top + 0.09, 0.035, 0.16, 0, "glass");
    };
    switch (it.kind) {
      case "round":
        add("cyl", 0, 0, HEIGHTS.table - 0.015, hw + 0.02, 0.03, 0, "linen");
        add("skirt", 0, 0, (HEIGHTS.table - 0.02) / 2, hw + 0.02, HEIGHTS.table - 0.02, 0, "linen");
        seats.forEach(setting);
        // centrepiece: a gold stand, a ball of flowers, candles round it
        add("cyl", 0, 0, HEIGHTS.table + 0.03, Math.min(0.16, hw / 4), 0.02, 0, "gold");
        add("cyl", 0, 0, HEIGHTS.table + 0.3, 0.02, 0.56, 0, "gold");
        add("sphere", 0, 0, HEIGHTS.table + 0.7, 0.22, 0.2, 0.22, "floral");
        for (const a of [0, 2.1, 4.2]) {
          add("cyl", Math.cos(a) * 0.22, Math.sin(a) * 0.22, HEIGHTS.table + 0.05, 0.025, 0.08, 0, "white");
          glow(Math.cos(a) * 0.22, Math.sin(a) * 0.22, HEIGHTS.table + 0.11, 1.2, "candle");
        }
        break;
      case "rect":
        add("box", 0, 0, HEIGHTS.table - 0.015, it.w + 0.04, 0.03, it.h + 0.04, "linen");
        add("box", 0, 0, (HEIGHTS.table - 0.02) / 2, it.w + 0.04, HEIGHTS.table - 0.02, it.h + 0.04, "linen");
        add("box", 0, 0, HEIGHTS.table + 0.005, Math.max(0, it.w - 0.2), 0.01, Math.min(0.36, it.h / 2.5), "runner");
        seats.forEach(setting);
        // low flowers and candles down the runner
        for (let x = -hw + 0.6; x <= hw - 0.6 + 1e-9; x += 1.2) {
          add("sphere", x, 0, HEIGHTS.table + 0.09, 0.14, 0.08, 0.1, "floral");
          add("cyl", x + 0.3, 0, HEIGHTS.table + 0.05, 0.025, 0.08, 0, "white");
          glow(x + 0.3, 0, HEIGHTS.table + 0.11, 1, "candle");
        }
        break;
      case "curve": {
        // the top and the cloth to the floor as short straight pieces along the arc, flowers and candles down the middle
        const g = curveGeom(it);
        const n = Math.max(4, Math.ceil((g.half * 360) / Math.PI / 10));
        const mid = (g.R + g.r) / 2;
        const len = 2 * g.R * Math.sin(g.half / n) + 0.03;
        for (let i = 0; i < n; i++) {
          const phi = -g.half + ((2 * g.half) / n) * (i + 0.5);
          const c = curvePoint(g, phi, mid);
          const turn = (phi * 180) / Math.PI;
          add("box", c.x, c.y, HEIGHTS.table - 0.015, len, 0.03, CURVE_DEPTH + 0.04, "linen", undefined, turn);
          add("box", c.x, c.y, (HEIGHTS.table - 0.02) / 2, len, HEIGHTS.table - 0.02, CURVE_DEPTH + 0.04, "linen", undefined, turn);
          add("box", c.x, c.y, HEIGHTS.table + 0.005, len, 0.01, Math.min(0.3, CURVE_DEPTH / 2.5), "runner", undefined, turn);
        }
        seats.forEach(setting);
        const arcLen = mid * 2 * g.half;
        const blooms = Math.max(1, Math.floor(arcLen / 1.2));
        for (let i = 0; i < blooms; i++) {
          const phi = -g.half + ((2 * g.half) / blooms) * (i + 0.5);
          const c = curvePoint(g, phi, mid);
          add("sphere", c.x, c.y, HEIGHTS.table + 0.09, 0.14, 0.08, 0.1, "floral");
          const k = curvePoint(g, phi + 0.25 / mid, mid);
          add("cyl", k.x, k.y, HEIGHTS.table + 0.05, 0.025, 0.08, 0, "white");
          glow(k.x, k.y, HEIGHTS.table + 0.11, 1, "candle");
        }
        break;
      }
      case "highboy": {
        // a standing cocktail table in a fitted cover, a small posy and a candle
        const r = Math.min(hw, hd);
        add("skirt", 0, 0, 0.55, r * 0.75, 1.1, 0, "linen");
        add("cyl", 0, 0, 1.1, r, 0.03, 0, "linen");
        add("sphere", 0, 0, 1.17, 0.1, 0.07, 0.1, "floral");
        add("cyl", r * 0.4, 0, 1.15, 0.025, 0.08, 0, "white");
        glow(r * 0.4, 0, 1.21, 1, "candle");
        break;
      }
      case "lowtable":
        add("box", 0, 0, 0.2, it.w, 0.4, it.h, "wood");
        add("box", 0, 0, 0.41, it.w - 0.06, 0.02, it.h - 0.06, "gold");
        add("sphere", 0, 0, 0.5, 0.12, 0.08, 0.12, "floral");
        add("cyl", hw * 0.5, 0, 0.46, 0.025, 0.08, 0, "white");
        glow(hw * 0.5, 0, 0.52, 1, "candle");
        break;
      case "row":
        break;
      case "stage":
        add("box", 0, 0, HEIGHTS.stage / 2, it.w, HEIGHTS.stage, it.h, "stage");
        add("box", 0, 0, HEIGHTS.stage + 0.005, it.w - 0.1, 0.01, it.h - 0.1, "carpet");
        // two steps at the front (the plan's +y side)
        add("box", 0, hd + 0.2, HEIGHTS.stage / 3, Math.min(1.6, it.w), HEIGHTS.stage * (2 / 3), 0.4, "stage");
        add("box", 0, hd + 0.5, HEIGHTS.stage / 6, Math.min(1.6, it.w), HEIGHTS.stage / 3, 0.3, "stage");
        // a pleated drape behind, a floral arch on it and flowers along the front edge
        for (let x = -hw + 0.12; x <= hw - 0.12 + 1e-9; x += 0.2) add("cyl", x, -hd + 0.14, HEIGHTS.stage + 1.6, 0.12, 3.2, 0, "drape");
        add("arc", 0, -hd + 0.3, HEIGHTS.stage, Math.min(hw * 0.6, 2.2), 0, 0, "floral");
        for (let x = -hw + 0.3; x <= hw - 0.3 + 1e-9; x += 0.45) add("sphere", x, hd - 0.05, HEIGHTS.stage + 0.08, 0.14, 0.12, 0.12, x % 0.9 < 0.45 ? "floral" : "marigold");
        // seating for the couple
        add("box", 0, -hd + 1.1, HEIGHTS.stage + 0.25, 1.8, 0.5, 0.8, "gold");
        add("box", 0, -hd + 0.8, HEIGHTS.stage + 0.75, 1.8, 0.6, 0.15, "gold");
        glow(-hw + 0.3, hd - 0.3, HEIGHTS.stage + 0.1, 4, "uplight");
        glow(hw - 0.3, hd - 0.3, HEIGHTS.stage + 0.1, 4, "uplight");
        break;
      case "mandap": {
        add("box", 0, 0, 0.075, it.w, 0.15, it.h, "carpet");
        add("box", 0, 0, 0.16, it.w - 0.3, 0.02, it.h - 0.3, "marigold");
        const px = hw - 0.3;
        const pz = hd - 0.3;
        for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          // carved pillars: a base, a shaft, rings and a capital
          add("box", dx * px, dz * pz, 0.3, 0.4, 0.3, 0.4, "gold");
          add("cyl", dx * px, dz * pz, HEIGHTS.pillar / 2 + 0.2, 0.1, HEIGHTS.pillar - 0.4, 0, "gold");
          for (const y of [0.9, 1.6]) add("ring", dx * px, dz * pz, y, 0.14, 0, 0, "brass", Math.PI / 2);
          add("cyl", dx * px, dz * pz, HEIGHTS.pillar, 0.2, 0.12, 0, "brass");
        }
        // the canopy: a gold frame, a dome of drape and marigold strings hanging from each side
        add("box", 0, 0, HEIGHTS.mandap + 0.05, it.w, 0.1, it.h, "gold");
        add("sphere", 0, 0, HEIGHTS.mandap + 0.1, hw * 0.95, 0.9, hd * 0.95, "drape");
        add("sphere", 0, 0, HEIGHTS.mandap + 1.05, 0.15, 0.25, 0.15, "brass");
        for (const [x0, z0, x1, z1] of [[-px, -pz, px, -pz], [px, -pz, px, pz], [px, pz, -px, pz], [-px, pz, -px, -pz]]) {
          for (let k = 1; k < 6; k++) {
            const t = k / 6;
            add("cyl", x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, HEIGHTS.mandap - 0.55, 0.03, 1.1, 0, k % 2 ? "marigold" : "white");
          }
        }
        // the sacred fire and a nilavilakku at the front
        add("box", 0, 0, 0.3, 0.6, 0.3, 0.6, "brass");
        glow(0, 0, 0.55, 3, "flame");
        add("cyl", hw - 0.7, hd - 0.1, 0.55, 0.03, 1.1, 0, "brass");
        add("cyl", hw - 0.7, hd - 0.1, 1.1, 0.16, 0.04, 0, "brass");
        glow(hw - 0.7, hd - 0.1, 1.18, 2, "flame");
        break;
      }
      case "dance":
        add("box", 0, 0, 0.01, it.w, 0.02, it.h, "dance");
        break;
      case "bar":
      case "buffet":
        add("box", 0, 0, HEIGHTS.counter / 2, it.w, HEIGHTS.counter, it.h, "wood");
        add("box", 0, 0, HEIGHTS.counter + 0.01, it.w + 0.04, 0.03, it.h + 0.04, "linen");
        add("box", 0, hd + 0.02, HEIGHTS.counter / 2, it.w, HEIGHTS.counter - 0.1, 0.02, "drape");
        // chafing dishes or bottles along the top
        for (let x = -hw + 0.45; x <= hw - 0.45 + 1e-9; x += 0.9)
          if (it.kind === "buffet") add("cyl", x, 0, HEIGHTS.counter + 0.1, 0.2, 0.14, 0, "brass");
          else add("cyl", x, -hd + 0.15, HEIGHTS.counter + 0.17, 0.04, 0.3, 0, "glass");
        glow(0, 0, HEIGHTS.counter + 0.6, 3, "spot");
        break;
      case "dj":
        add("box", 0, 0, 0.5, it.w, 1, it.h, "dark");
        add("box", 0, 0, 1.05, it.w * 0.8, 0.1, it.h * 0.6, "screen");
        break;
      case "photo":
        for (const dx of [-1, 1]) add("box", dx * (hw - 0.05), 0, 1.1, 0.1, 2.2, 0.1, "gold");
        add("box", 0, 0, 2.2, it.w, 0.1, 0.1, "gold");
        add("box", 0, -hd + 0.05, 1.2, it.w - 0.2, 2, 0.05, "floral");
        add("arc", 0, -hd + 0.1, 0.2, Math.min(hw * 0.7, 1.2), 0, 0, "marigold");
        break;
      case "entrance":
        for (const dx of [-1, 1]) add("cyl", dx * hw, 0, HEIGHTS.pillar / 2, 0.15, HEIGHTS.pillar, 0, "floral");
        add("box", 0, 0, HEIGHTS.pillar, it.w + 0.3, 0.25, 0.3, "floral");
        for (const dx of [-1, 1]) glow(dx * hw, 0.4, 0.3, 3, "uplight");
        break;
      case "wall":
        add("box", 0, 0, HEIGHTS.wall / 2, it.w, HEIGHTS.wall, Math.max(0.1, it.h), "wall");
        break;
      case "aisle": {
        add("box", 0, 0, 0.01, it.w, 0.02, it.h, "carpet");
        // petals scattered down the runner
        const long = it.h >= it.w;
        const n = Math.max(4, Math.min(160, Math.floor(Math.max(it.w, it.h) * 6)));
        for (let i = 0; i < n; i++) {
          const t = -0.5 + (i + 0.5) / n;
          const side = ((i * 7919) % 100) / 100 - 0.5;
          add("cyl", long ? side * it.w * 0.8 : t * it.w, long ? t * it.h : side * it.h * 0.8, 0.025, 0.035, 0.005, 0, i % 3 ? "petal" : "marigold");
        }
        break;
      }
      case "pillar":
        add("cyl", 0, 0, HEIGHTS.room / 2, Math.min(hw, hd), HEIGHTS.room, 0, "wall");
        add("ring", 0, 0, 2.2, Math.min(hw, hd) + 0.02, 0, 0, "floral", Math.PI / 2);
        break;
      case "plant":
        add("cyl", 0, 0, 0.5, Math.min(hw, hd) * 0.3, 1, 0, "gold");
        add("sphere", 0, 0, 1.25, Math.min(hw, hd), Math.min(hw, hd) * 0.7, Math.min(hw, hd), "floral");
        add("sphere", 0, 0, 1.05, Math.min(hw, hd) * 0.9, 0.2, Math.min(hw, hd) * 0.9, "green");
        break;
      case "sofa":
        add("box", 0, 0, 0.22, it.w, 0.44, it.h, "linen");
        add("box", 0, -hd + 0.12, 0.6, it.w, 0.5, 0.24, "linen");
        for (const dx of [-1, 1]) add("box", dx * (hw - 0.08), 0, 0.5, 0.16, 0.3, it.h, "linen");
        add("box", 0, -hd + 0.3, 0.55, it.w * 0.3, 0.3, 0.12, "gold");
        break;
      case "screen":
        add("box", 0, 0, 1.75, it.w, 2.5, Math.max(0.1, it.h), "dark");
        add("box", 0, hd + 0.01, 1.75, it.w - 0.1, 2.4, 0.01, "screen");
        break;
      case "desk":
        add("box", 0, 0, HEIGHTS.counter / 2, it.w, HEIGHTS.counter, it.h, "wood");
        add("box", 0, 0, HEIGHTS.counter + 0.01, it.w + 0.04, 0.03, it.h + 0.04, "linen");
        add("sphere", hw - 0.3, 0, HEIGHTS.counter + 0.15, 0.15, 0.12, 0.15, "floral");
        break;
      case "gifts":
        add("box", 0, 0, (HEIGHTS.table - 0.04) / 2, it.w, HEIGHTS.table - 0.04, it.h, "linen");
        for (const [dx, s] of [[-0.5, 0.3], [0, 0.4], [0.5, 0.25]]) add("box", dx * hw, 0, HEIGHTS.table + s / 2, s, s, s, dx ? "gold" : "floral");
        break;
      case "kids":
        add("box", 0, 0, 0.01, it.w, 0.02, it.h, "floral");
        for (const [fx, fz] of [[-0.3, -0.25], [0.25, -0.1], [-0.1, 0.3]]) add("sphere", fx * it.w, fz * it.h, 0.3, 0.3, 0.3, 0.3, "marigold");
        break;
      case "arch":
        for (const dx of [-1, 1]) add("cyl", dx * (hw - 0.15), 0, 1.2, 0.09, 2.4, 0, "gold");
        add("arc", 0, 0, 2.3, hw - 0.15, 0, 0, "floral");
        add("arc", 0, 0.05, 2.3, hw - 0.3, 0, 0, "marigold");
        break;
      case "flowerwall":
        add("box", 0, 0, 1.2, it.w, 2.4, Math.max(0.1, it.h * 0.5), "floral");
        add("box", 0, 0, 0.05, it.w, 0.1, it.h, "wood");
        for (let x = -hw + 0.2; x <= hw - 0.2 + 1e-9; x += 0.4)
          for (let y = 0.4; y <= 2.2; y += 0.45) add("sphere", x, it.h * 0.25 + 0.04, y, 0.13, 0.13, 0.06, ((x + y) * 10) % 3 < 1 ? "white" : "petal");
        break;
      case "light":
        add("box", 0, 0, 1.5, 0.12, 3, 0.12, "dark");
        add("cone", 0, 0, 0.1, Math.min(hw, hd), 0.2, 0, "dark");
        add("box", 0, 0, 3.05, Math.min(0.5, it.w), 0.18, Math.min(0.3, it.h), "dark");
        glow(0, 0, 2.95, 6, "spot");
        break;
      case "lamp":
        // a nilavilakku: brass base, stem, tiers and five wicks
        add("cyl", 0, 0, 0.04, Math.min(hw, hd) * 0.7, 0.08, 0, "brass");
        add("cyl", 0, 0, 0.6, 0.03, 1.1, 0, "brass");
        add("cyl", 0, 0, 0.75, Math.min(hw, hd) * 0.45, 0.03, 0, "brass");
        add("cyl", 0, 0, 1.15, Math.min(hw, hd) * 0.55, 0.04, 0, "brass");
        add("sphere", 0, 0, 1.3, 0.05, 0.08, 0.05, "brass");
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          glow(Math.cos(a) * Math.min(hw, hd) * 0.5, Math.sin(a) * Math.min(hw, hd) * 0.5, 1.2, 1.5, "flame");
        }
        break;
      case "speaker":
        add("box", 0, 0, 0.8, it.w, 1.6, it.h, "dark");
        add("cyl", 0, hd + 0.005, 1.1, 0.16, 0.01, 0, "dark", Math.PI / 2);
        break;
      case "genset":
        add("box", 0, 0, 0.7, it.w, 1.4, it.h, "dark");
        add("box", 0, 0, 1.42, it.w * 0.9, 0.04, it.h * 0.9, "gold");
        break;
      case "umbrella":
        add("cyl", 0, 0, 1.2, 0.04, 2.4, 0, "wood");
        add("cone", 0, 0, 2.45, Math.min(hw, hd), 0.5, 0, "linen");
        break;
      default:
        break;
    }
    // names float above zones; tables get a number badge
    if (isDining(it)) {
      const n = /(\d+)\s*$/.exec(it.label ?? "");
      // a curve's label sits on the table top, not in the open middle of the arc
      const at = it.kind === "curve" ? place(it, curveMid(it).x, curveMid(it).y) : { x: it.x, z: it.y };
      labels.push({ text: n ? n[1] : it.label || KINDS[it.kind].label, x: at.x, y: 1.6, z: at.z, badge: !!n });
    } else if (it.kind === "label" || KINDS[it.kind].zone) {
      const top = it.kind === "mandap" ? HEIGHTS.mandap + 1.5 : it.kind === "stage" ? 4 : it.kind === "label" ? 0.6 : 2.6;
      labels.push({ text: it.label || KINDS[it.kind].label, x: it.x, y: top, z: it.y, badge: false });
    }
  }
  const find = (...kinds: LayoutItem["kind"][]) => l.items.find((i) => kinds.includes(i.kind));
  const ent = find("entrance");
  const foc = find("stage", "mandap");
  return {
    w: l.w,
    d: l.h,
    parts,
    chairs,
    labels,
    glows,
    chairStyle: style,
    entrance: ent ? { x: ent.x, z: ent.y } : { x: l.w / 2, z: l.h },
    focus: foc ? { x: foc.x, z: foc.y } : { x: l.w / 2, z: 0 },
  };
}

/** the room's string lights: lines across the width every few metres, each a sagging curve of bulbs */
export function stringLights(w: number, d: number, spacing = 4, bulb = 0.5): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [];
  const lines = Math.max(1, Math.floor(d / spacing));
  for (let k = 1; k <= lines; k++) {
    const z = (d / (lines + 1)) * k;
    const n = Math.max(2, Math.floor(w / bulb));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      out.push({ x: t * w, y: HEIGHTS.room - 0.3 - Math.sin(t * Math.PI) * Math.min(1, w / 20), z });
    }
  }
  return out;
}
