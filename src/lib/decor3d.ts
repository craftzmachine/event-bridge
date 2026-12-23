// How the 3D floor plan is dressed and lit: the colours a plan's décor choices give the scene's paints, the light a
// mood and time of day give (sun, sky, lamps), the named presets, the uplights along the walls and "Surprise me".
// Pure, so decor3d.test.ts checks it in Node; src/components/layout/Plan3D.tsx draws with it and
// src/components/layout/Decor3DPanel.tsx edits it. Colours here are scene colours (WebGL), not theme tokens.
import type { ChairStyle, Decor3D, DecorMood, FloorFinish, FlowerTone } from "../types";

export const MOODS: { id: DecorMood; label: string }[] = [
  { id: "golden", label: "Golden evening" },
  { id: "candle", label: "Candlelight" },
  { id: "royal", label: "Royal" },
  { id: "garden", label: "Garden" },
  { id: "party", label: "Party" },
  { id: "day", label: "Daylight" },
];

export const CHAIRS: { id: ChairStyle; label: string; frame: string; cushion: string; metal: boolean }[] = [
  { id: "gold", label: "Gold Chiavari", frame: "#d4b36f", cushion: "#f3ead8", metal: true },
  { id: "silver", label: "Silver Chiavari", frame: "#c9cdd3", cushion: "#f4f4f2", metal: true },
  { id: "white", label: "White Chiavari", frame: "#f1eee7", cushion: "#f7f3ea", metal: false },
  { id: "crossback", label: "Wooden cross-back", frame: "#7a5434", cushion: "#d9cdb8", metal: false },
];

export const FLOWERS: { id: FlowerTone; label: string; floral: string; petal: string }[] = [
  { id: "blush", label: "Blush", floral: "#f0c4c0", petal: "#d9566b" },
  { id: "white", label: "White", floral: "#f6f2ea", petal: "#fbf8f2" },
  { id: "marigold", label: "Marigold", floral: "#f5a524", petal: "#e8761a" },
  { id: "red", label: "Red roses", floral: "#b8202c", petal: "#8f1424" },
  { id: "purple", label: "Orchid", floral: "#9a6bc4", petal: "#6d3b9c" },
];

export const FLOORS: { id: FloorFinish; label: string }[] = [
  { id: "stone", label: "Stone" },
  { id: "wood", label: "Wood" },
  { id: "marble", label: "Marble" },
  { id: "carpet", label: "Carpet" },
];

/** swatches the panel offers; any "#rrggbb" is accepted */
export const LINENS = ["#f7f1e6", "#ffffff", "#e9d3a3", "#f2d4d0", "#c9d6c3", "#2d2a3e", "#7a1f2b"];
export const DRAPES = ["#fbf6ee", "#f3dfc0", "#f3d9df", "#d8e4d0", "#3b2d52", "#16141c", "#8a1f2c"];
export const CARPETS = ["#8a2f2b", "#5a1f3c", "#2f3b5c", "#3e5236", "#b08a4f", "#d8cfc2"];
export const UPLIGHTS = ["#ffb36b", "#ff4fa3", "#7a4cff", "#2fb7ff", "#4fd18b", "#ff3b30", "#ffffff"];

export const DEFAULT_DECOR: Required<Omit<Decor3D, "uplight" | "timeOfDay" | "runner">> = {
  mood: "golden", stringLights: "warm", linen: LINENS[0], chair: "gold", flowers: "blush", drape: DRAPES[0], carpet: CARPETS[0], floor: "stone", danceLights: false,
};

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);

export interface DecorPaints {
  linen: string;
  /** a runner's cloth colour; undefined is the metallic gold */
  runner?: string;
  drape: string;
  carpet: string;
  floral: string;
  petal: string;
  chairFrame: string;
  chairCushion: string;
  /** a metal frame (Chiavari) or a painted/wooden one */
  chairMetal: boolean;
  chairStyle: "chiavari" | "crossback";
  floor: FloorFinish;
  stringLights: "off" | "warm" | "colour";
}

/** the scene colours a plan's décor gives (unknown or missing values fall back to the default look) */
export function decorPaints(d: Decor3D | undefined): DecorPaints {
  const x = d ?? {};
  const chair = CHAIRS.find((c) => c.id === x.chair) ?? CHAIRS[0];
  const fl = FLOWERS.find((f) => f.id === x.flowers) ?? FLOWERS[0];
  return {
    linen: hex(x.linen, DEFAULT_DECOR.linen),
    ...(typeof x.runner === "string" && HEX.test(x.runner) ? { runner: x.runner.toLowerCase() } : {}),
    drape: hex(x.drape, DEFAULT_DECOR.drape),
    carpet: hex(x.carpet, DEFAULT_DECOR.carpet),
    floral: fl.floral,
    petal: fl.petal,
    chairFrame: chair.frame,
    chairCushion: chair.cushion,
    chairMetal: chair.metal,
    chairStyle: chair.id === "crossback" ? "crossback" : "chiavari",
    floor: FLOORS.some((f) => f.id === x.floor) ? x.floor! : "stone",
    stringLights: x.stringLights === "off" || x.stringLights === "colour" ? x.stringLights : "warm",
  };
}

export interface MoodLights {
  /** the sun (or moon): direction from the room's centre, colour and strength */
  sun: { elevation: number; azimuth: number; color: string; intensity: number };
  /** background and fog */
  sky: string;
  hemi: { sky: string; ground: string; intensity: number };
  /** 0 (lamps off in full daylight) to about 1.5: string lights, candles, flames, uplights */
  lamps: number;
  /** the string lights' warm colour, and the uplights' when the plan sets none */
  lampColor: string;
  uplight: string;
  /** environment reflections */
  env: number;
  /** after dark: the bloom and the point lights are on */
  night: boolean;
  /** cycle colours (party) */
  cycle: boolean;
}

interface MoodSpec { night: string; lamp: string; uplight: string; lampK: number; hemi: string; time: number; cycle?: boolean }
const MOOD: Record<DecorMood, MoodSpec> = {
  golden: { night: "#15110e", lamp: "#ffcf8a", uplight: "#ffb36b", lampK: 1, hemi: "#ffd9a8", time: 0.92 },
  candle: { night: "#0c0907", lamp: "#ff9f45", uplight: "#ff8a3d", lampK: 0.7, hemi: "#ffb46b", time: 0.96 },
  royal: { night: "#110c1e", lamp: "#ecd29a", uplight: "#7a4cff", lampK: 1.1, hemi: "#b7a3ff", time: 0.92 },
  garden: { night: "#0e1510", lamp: "#fff1c9", uplight: "#9bd17a", lampK: 0.9, hemi: "#e6f3cf", time: 0.8 },
  party: { night: "#0a0812", lamp: "#ff6fd8", uplight: "#ff3fa4", lampK: 1.3, hemi: "#ff9be0", time: 0.95, cycle: true },
  day: { night: "#15110e", lamp: "#ffcf8a", uplight: "#ffb36b", lampK: 1, hemi: "#fff8ec", time: 0.45 },
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * clamp(t)).toString(16).padStart(2, "0")).join("")}`;
}

/** the time a mood starts at when the plan sets none */
export const moodTime = (m: DecorMood | undefined) => MOOD[m ?? "golden"]?.time ?? MOOD.golden.time;

/**
 * the light for a mood at a time of day (0 sunrise → 0.5 midday → 0.85 sunset → 1 night). The sun rises in the east
 * (+x), climbs to about 70° and sets in the west; past sunset the moon gives a faint cool key light.
 */
export function moodLights(mood: DecorMood | undefined, timeOfDay?: number): MoodLights {
  const m = MOOD[mood ?? "golden"] ?? MOOD.golden;
  const t = clamp(typeof timeOfDay === "number" && Number.isFinite(timeOfDay) ? timeOfDay : m.time);
  const arc = clamp(t / 0.85);
  const up = t <= 0.85 ? Math.sin(arc * Math.PI) : 0;
  // daylight comes up quickly after sunrise and fades through the golden hour
  const day = clamp(up * 2.2);
  const elevation = t <= 0.85 ? Math.max(0.06, up * 1.22) : 0.9;
  const azimuth = Math.PI * arc;
  const low = 1 - clamp(up * 3);
  const sunColor = t <= 0.85 ? mix("#fffaf0", "#ff9a52", low) : "#aebbe0";
  const sky = mix(m.night, mix("#d9d2c6", "#e8b48a", low * 0.7), day);
  const lamps = m.lampK * (1 - day * 0.9);
  return {
    sun: { elevation, azimuth, color: sunColor, intensity: t <= 0.85 ? 0.35 + day * 1.15 : 0.22 },
    sky,
    hemi: { sky: mix(m.hemi, "#fff8ec", day), ground: mix("#2a1d14", "#8d7e6a", day), intensity: 0.16 + day * 0.5 },
    lamps,
    lampColor: m.lamp,
    uplight: m.uplight,
    env: 0.14 + day * 0.32,
    night: day < 0.45,
    cycle: !!m.cycle,
  };
}

export const DECOR_PRESETS: { id: string; label: string; decor: Decor3D }[] = [
  { id: "kerala", label: "Kerala traditional", decor: { mood: "golden", linen: "#f7f1e6", chair: "white", flowers: "marigold", drape: "#f3dfc0", carpet: "#8a2f2b", floor: "wood", stringLights: "warm", uplight: "#ffb36b", danceLights: false } },
  { id: "royal", label: "Royal", decor: { mood: "royal", linen: "#2d2a3e", chair: "gold", flowers: "red", drape: "#3b2d52", carpet: "#5a1f3c", floor: "marble", stringLights: "warm", uplight: "#7a4cff", danceLights: false } },
  { id: "garden", label: "Garden party", decor: { mood: "garden", linen: "#ffffff", chair: "crossback", flowers: "white", drape: "#d8e4d0", carpet: "#3e5236", floor: "wood", stringLights: "warm", uplight: "#4fd18b", danceLights: false } },
  { id: "glamour", label: "Glamour night", decor: { mood: "party", linen: "#16141c", chair: "silver", flowers: "purple", drape: "#16141c", carpet: "#2f3b5c", floor: "marble", stringLights: "colour", uplight: "#ff4fa3", danceLights: true } },
  { id: "pastel", label: "Pastel dream", decor: { mood: "golden", timeOfDay: 0.8, linen: "#f2d4d0", chair: "white", flowers: "blush", drape: "#f3d9df", carpet: "#d8cfc2", floor: "stone", stringLights: "warm", uplight: "#ff9ec7", danceLights: false } },
];

/** the preset a décor matches exactly, if any (for the panel's highlight) */
export function presetOf(d: Decor3D | undefined): string | undefined {
  if (!d) return undefined;
  return DECOR_PRESETS.find((p) => (Object.keys(p.decor) as (keyof Decor3D)[]).every((k) => d[k] === p.decor[k]))?.id;
}

/** a random but coherent look: one mood, colours from the swatches */
export function surpriseDecor(rand: () => number = Math.random): Decor3D {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length) % a.length];
  const mood = pick(MOODS.filter((m) => m.id !== "day")).id;
  return {
    mood,
    linen: pick(LINENS),
    chair: pick(CHAIRS).id,
    flowers: pick(FLOWERS).id,
    drape: pick(DRAPES),
    carpet: pick(CARPETS),
    floor: pick(FLOORS).id,
    stringLights: mood === "party" ? "colour" : pick(["warm", "colour"] as const),
    uplight: pick(UPLIGHTS),
    danceLights: mood === "party" || rand() < 0.3,
  };
}

/** the most uplights drawn (each is a real spotlight, so they're capped) */
export const UPLIGHT_MAX = 8;

/**
 * uplights along the walls, evenly spaced on the two long walls, each standing 0.3 m in from the
 * wall and aimed at it 3 m up
 */
export function uplightSpots(w: number, d: number, max = UPLIGHT_MAX): { x: number; z: number; tx: number; tz: number }[] {
  const n = Math.max(0, Math.min(max, UPLIGHT_MAX));
  const out: { x: number; z: number; tx: number; tz: number }[] = [];
  if (!n || w <= 0 || d <= 0) return out;
  const along = (len: number, k: number) => Array.from({ length: k }, (_, i) => (len / k) * (i + 0.5));
  const longX = w >= d;
  const first = Math.ceil(n / 2);
  // the two long walls (the back wall first, so an odd count favours it)
  for (const [k, far] of [[first, false], [n - first, true]] as const) {
    for (const t of along(longX ? w : d, k)) {
      if (longX) out.push({ x: t, z: far ? d - 0.3 : 0.3, tx: t, tz: far ? d : 0 });
      else out.push({ x: far ? w - 0.3 : 0.3, z: t, tx: far ? w : 0, tz: t });
    }
  }
  return out;
}
