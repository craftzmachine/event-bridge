// The freeform invitation card (the RSVP Maker's card editor): fonts, text tokens, text layout, geometry helpers,
// templates and cleaning. Pure, so the editor, the guest page, the image export and the tests share one set of rules.
// cleanCard is mirrored on the server in server/card.ts (server code can't import src/); keep the two in step.
import type { CardCrop, CardEl, CardFont, CardMask, CardOrnament, CardShape, InviteCard } from "../types";
import { bounds } from "./layout";
import { contrast, luminance } from "./brandLook";
import { formatDates } from "./format";

export const CARD_W = 1000;
export const CARD_H = 1400;
export const CARD_ELS_MAX = 60;
export const CARD_IMAGES_MAX = 5;
export const CARD_TEXT_MAX = 600;
/** one picture, as a data: URL (base64 text), after shrinking */
export const CARD_IMAGE_MAX_CHARS = 350_000;

export const CARD_FONTS: { id: CardFont; label: string; family: string; kind: "serif" | "sans" | "script" | "caps" }[] = [
  { id: "cormorant", label: "Cormorant", family: '"Cormorant Garamond", Georgia, serif', kind: "serif" },
  { id: "playfair", label: "Playfair Display", family: '"Playfair Display", Georgia, serif', kind: "serif" },
  { id: "lora", label: "Lora", family: "Lora, Georgia, serif", kind: "serif" },
  { id: "cinzel", label: "Cinzel", family: "Cinzel, Georgia, serif", kind: "caps" },
  { id: "poppins", label: "Poppins", family: "Poppins, system-ui, sans-serif", kind: "sans" },
  { id: "inter", label: "Inter", family: "Inter, system-ui, sans-serif", kind: "sans" },
  { id: "manrope", label: "Manrope", family: "Manrope, system-ui, sans-serif", kind: "sans" },
  { id: "pinyon", label: "Pinyon Script", family: '"Pinyon Script", "Great Vibes", cursive', kind: "script" },
  { id: "greatvibes", label: "Great Vibes", family: '"Great Vibes", "Pinyon Script", cursive', kind: "script" },
];
export const fontFamily = (f: CardFont) => CARD_FONTS.find((x) => x.id === f)?.family ?? CARD_FONTS[0].family;

export const CARD_ORNAMENTS: { id: CardOrnament; label: string; ratio: number }[] = [
  { id: "kasavu", label: "Kasavu band", ratio: 400 / 28 },
  { id: "floral", label: "Floral corner", ratio: 1 },
  { id: "temple", label: "Temple arch", ratio: 400 / 120 },
  { id: "lamp", label: "Nilavilakku", ratio: 60 / 120 },
  { id: "divider", label: "Divider", ratio: 120 / 12 },
  { id: "mandala", label: "Mandala", ratio: 1 },
  { id: "leaves", label: "Leaf garland", ratio: 200 / 60 },
  { id: "frame", label: "Frame", ratio: 100 / 140 },
  { id: "lotus", label: "Lotus", ratio: 160 / 100 },
  { id: "toran", label: "Marigold toran", ratio: 400 / 90 },
  { id: "bells", label: "Temple bells", ratio: 120 / 110 },
  { id: "rings", label: "Rings", ratio: 140 / 100 },
  { id: "paisley", label: "Paisley", ratio: 80 / 120 },
  { id: "rangoli", label: "Kolam", ratio: 1 },
  { id: "corner", label: "Corner", ratio: 1 },
  { id: "sparkle", label: "Sparkles", ratio: 1 },
  { id: "swirl", label: "Flourish", ratio: 240 / 40 },
  { id: "peacock", label: "Peacock feather", ratio: 60 / 160 },
];

/** the editor's shapes; a photo added into one takes its mask (photoMask) */
export const CARD_SHAPES: { id: CardShape; label: string }[] = [
  { id: "rect", label: "Box" },
  { id: "circle", label: "Circle" },
  { id: "line", label: "Line" },
  { id: "arch", label: "Arch" },
  { id: "diamond", label: "Diamond" },
  { id: "heart", label: "Heart" },
  { id: "star", label: "Star" },
  { id: "hexagon", label: "Hexagon" },
];
export const CARD_MASKS: { id: CardMask; label: string }[] = [
  { id: "none", label: "Square" },
  { id: "round", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "arch", label: "Arch" },
  { id: "diamond", label: "Diamond" },
  { id: "heart", label: "Heart" },
  { id: "hexagon", label: "Hexagon" },
];
/** the photo mask for a frame shape (a star has none, so it frames as a square) */
export const photoMask = (s: Extract<CardEl, { t: "shape" }>): CardMask =>
  s.shape === "rect" ? ((s.radius ?? 0) > 0 ? "round" : "none") : CARD_MASKS.some((m) => m.id === s.shape) ? (s.shape as CardMask) : "none";

/** a palette to pick from, on top of the colour picker */
export const CARD_SWATCHES = ["#b79a68", "#8a6a2f", "#d9b56a", "#7a1f2b", "#b8202c", "#d9566b", "#f0c4c0", "#2f5d50", "#3e5236", "#2f3b5c", "#5a1f3c", "#1d1915", "#4a3f35", "#ffffff", "#fbf6ec", "#f7f1e6"];

// ---------- tokens ----------
export const TOKENS = ["{couple}", "{bride}", "{groom}", "{date}", "{venue}", "{guest}"] as const;
export interface TokenValues {
  couple?: string;
  bride?: string;
  groom?: string;
  date?: string;
  venue?: string;
  /** the household's name on a personal link; a line with {guest} is left out when there's none */
  guest?: string;
}

/** the token values for an invitation: the couple (or the title), every function date, the first venue, the guest */
export function cardTokens(i: { title: string; couple?: [string, string]; fns: { date: string; venue: string; venueName?: string }[] }, guest?: string): TokenValues {
  const [a, b] = i.couple ?? ["", ""];
  const dates = [...new Set(i.fns.map((f) => f.date).filter(Boolean))].sort();
  const venue = i.fns.map((f) => f.venueName || f.venue).find(Boolean);
  return {
    couple: a && b ? `${a} & ${b}` : a || b || i.title,
    bride: a || i.title,
    groom: b || undefined,
    date: dates.length ? formatDates(dates) : undefined,
    venue,
    guest,
  };
}

/** fills in {couple}, {bride}, {groom}, {date}, {venue} and {guest}; a line with a token that has no value is dropped */
export function fillTokens(text: string, v: TokenValues): string {
  return text
    .split("\n")
    .flatMap((line) => {
      let missing = false;
      const out = line.replace(/\{(couple|bride|groom|date|venue|guest)\}/g, (_, k: keyof TokenValues) => {
        const val = v[k]?.trim();
        if (!val) missing = true;
        return val ?? "";
      });
      // "Dear {guest}" on an open link, or a venue not chosen yet: leave the line out rather than show half of it
      return missing ? [] : [out];
    })
    .join("\n");
}

// ---------- text layout ----------
export type Measure = (text: string, font: CardFont, size: number, weight: number, italic: boolean) => number;
type TextEl = Extract<CardEl, { t: "text" }>;

/** the canvas font string for a text element */
export const canvasFont = (el: Pick<TextEl, "font" | "size" | "weight" | "italic">) => `${el.italic ? "italic " : ""}${el.weight} ${el.size}px ${fontFamily(el.font)}`;

/** word-wraps a text element's (already filled) text to its width; explicit line breaks are kept */
export function layoutText(el: Pick<TextEl, "w" | "font" | "size" | "weight" | "italic" | "line" | "spacing">, text: string, measure: Measure) {
  const width = (s: string) => measure(s, el.font, el.size, el.weight, !!el.italic) + Math.max(0, s.length - 1) * el.spacing;
  const lines: { text: string; width: number }[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push({ text: "", width: 0 });
      continue;
    }
    let cur = words[0];
    for (const w of words.slice(1)) {
      const next = `${cur} ${w}`;
      if (width(next) <= el.w) cur = next;
      else {
        lines.push({ text: cur, width: width(cur) });
        cur = w;
      }
    }
    lines.push({ text: cur, width: width(cur) });
  }
  const lineH = el.size * el.line;
  return { lines, lineH, height: Math.max(1, lines.length) * lineH };
}

/** where a line's baseline sits, measured from the top of the text box */
export const baselineAt = (i: number, lineH: number, size: number) => i * lineH + (lineH - size) / 2 + size * 0.8;

// ---------- geometry ----------
export const elBounds = (el: Pick<CardEl, "x" | "y" | "w" | "h" | "rot">) => bounds(el);

/** the element's centre after moving it, kept so at least a quarter of it stays on the card */
export function moveEl<T extends CardEl>(el: T, dx: number, dy: number, card: Pick<InviteCard, "w" | "h">): T {
  const x = Math.max(-el.w / 4, Math.min(card.w + el.w / 4, el.x + dx));
  const y = Math.max(-el.h / 4, Math.min(card.h + el.h / 4, el.y + dy));
  return { ...el, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

/** images and ornaments keep their shape unless told otherwise */
export const keepsAspect = (el: CardEl) => el.t === "image" || el.t === "orn";

export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/**
 * Resizes from a handle, in the element's own (rotated) frame, keeping the opposite edge in place. `dx, dy` are the
 * pointer's movement in card units. Text gets wider or narrower (its height follows its lines).
 */
export function resizeEl<T extends CardEl>(el: T, edge: Edge, dx: number, dy: number, aspect = keepsAspect(el)): T {
  const r = (el.rot * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  // the pointer's movement in the element's frame
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  const sx = edge.includes("e") ? 1 : edge.includes("w") ? -1 : 0;
  const sy = edge.includes("s") ? 1 : edge.includes("n") ? -1 : 0;
  let w = Math.max(12, el.w + sx * lx);
  let h = Math.max(12, el.h + sy * ly);
  if (aspect && sx && sy) {
    const k = Math.max(w / el.w, h / el.h);
    w = Math.max(12, el.w * k);
    h = Math.max(12, el.h * k);
  } else if (aspect && sx) h = (el.h * w) / el.w;
  else if (aspect && sy) w = (el.w * h) / el.h;
  if (el.t === "text") h = el.h;
  // move the centre so the opposite side stays put
  const cw = ((w - el.w) / 2) * sx;
  const ch = ((h - el.h) / 2) * sy;
  const x = el.x + cw * c - ch * s;
  const y = el.y + cw * s + ch * c;
  return { ...el, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
}

/** the angle (degrees, snapped to 15° unless `free`) from an element's centre to a point */
export function angleTo(el: Pick<CardEl, "x" | "y">, px: number, py: number, free = false) {
  const a = (Math.atan2(py - el.y, px - el.x) * 180) / Math.PI + 90;
  const n = ((a % 360) + 360) % 360;
  const out = free ? Math.round(n) : Math.round(n / 15) * 15;
  return out === 360 ? 0 : out;
}

export type AlignTo = "left" | "centre" | "right" | "top" | "middle" | "bottom";

/** lines elements up with each other, or with the card when there's only one */
export function alignEls(els: CardEl[], ids: string[], to: AlignTo, card: Pick<InviteCard, "w" | "h">): CardEl[] {
  const sel = els.filter((e) => ids.includes(e.id));
  if (!sel.length) return els;
  const bs = sel.map(elBounds);
  const box = sel.length === 1 ? { x0: 0, y0: 0, x1: card.w, y1: card.h } : { x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) };
  return els.map((e) => {
    if (!ids.includes(e.id) || e.locked) return e;
    const b = elBounds(e);
    const dx = to === "left" ? box.x0 - b.x0 : to === "right" ? box.x1 - b.x1 : to === "centre" ? (box.x0 + box.x1) / 2 - (b.x0 + b.x1) / 2 : 0;
    const dy = to === "top" ? box.y0 - b.y0 : to === "bottom" ? box.y1 - b.y1 : to === "middle" ? (box.y0 + box.y1) / 2 - (b.y0 + b.y1) / 2 : 0;
    return { ...e, x: e.x + dx, y: e.y + dy };
  });
}

/** moves elements up or down the stack (the last drawn is on top) */
export function reorderEls(els: CardEl[], ids: string[], how: "front" | "back" | "forward" | "backward"): CardEl[] {
  const picked = els.filter((e) => ids.includes(e.id));
  const rest = els.filter((e) => !ids.includes(e.id));
  if (how === "front") return [...rest, ...picked];
  if (how === "back") return [...picked, ...rest];
  const out = [...els];
  const order = how === "forward" ? [...out.keys()].reverse() : [...out.keys()];
  for (const i of order) {
    if (!ids.includes(out[i].id)) continue;
    const j = how === "forward" ? i + 1 : i - 1;
    if (j < 0 || j >= out.length || ids.includes(out[j].id)) continue;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const newId = () => Math.random().toString(36).slice(2, 10);

/** copies of elements with fresh ids, offset so they don't sit exactly on the originals */
export const duplicateEls = (els: CardEl[], offset = 24): CardEl[] => {
  // copies of a group make a new group, so they don't move with the originals
  const groups = new Map<string, string>();
  return els.map((e) => {
    const copy: CardEl = { ...e, id: newId(), x: e.x + offset, y: e.y + offset, locked: false };
    if (e.group) {
      if (!groups.has(e.group)) groups.set(e.group, newId());
      copy.group = groups.get(e.group);
    }
    return copy;
  });
};

// ---------- groups ----------
/** the ids plus every other member of their groups */
export function withGroups(els: CardEl[], ids: string[]): string[] {
  const groups = new Set(els.filter((e) => ids.includes(e.id) && e.group).map((e) => e.group));
  return els.filter((e) => ids.includes(e.id) || (e.group && groups.has(e.group))).map((e) => e.id);
}
/** puts the elements in one new group (two or more), or takes them out of their groups */
export function groupEls(els: CardEl[], ids: string[], on: boolean): CardEl[] {
  if (on && ids.length < 2) return els;
  const g = newId();
  return els.map((e) => {
    if (!ids.includes(e.id)) return e;
    if (on) return { ...e, group: g };
    const rest = { ...e };
    delete rest.group;
    return rest;
  });
}

// ---------- photos in frames ----------
/** the rectangle a photo is drawn in, under its frame's clip: cover (or contain) sized, times the zoom, placed so the
 *  focus point decides which part shows; a cover photo always fills its frame. Null without the photo's proportions. */
export function photoRect(el: Pick<Extract<CardEl, { t: "image" }>, "x" | "y" | "w" | "h" | "ar" | "crop" | "fit">) {
  if (!el.ar) return null;
  const z = el.crop?.zoom ?? 1;
  const fx = el.crop?.x ?? 0.5;
  const fy = el.crop?.y ?? 0.5;
  const wide = el.ar > el.w / el.h;
  const cover = el.fit !== "contain";
  // cover: the short side fills the frame; contain: the long side does
  const dw = (wide === cover ? el.h * el.ar : el.w) * z;
  const dh = (wide === cover ? el.h : el.w / el.ar) * z;
  const x0 = el.x - el.w / 2;
  const y0 = el.y - el.h / 2;
  return { x: x0 + (el.w - dw) * fx, y: y0 + (el.h - dh) * fy, w: dw, h: dh };
}

/** the focus point after dragging the photo by (dx, dy) card units, turned into the frame's own (unrotated) direction */
export function panCrop(el: Extract<CardEl, { t: "image" }>, start: CardCrop, dx: number, dy: number): CardCrop {
  const r = photoRect({ ...el, crop: start });
  if (!r) return start;
  const rad = (-el.rot * Math.PI) / 180;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
  const clamp = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
  return {
    zoom: start.zoom,
    x: Math.abs(el.w - r.w) > 0.5 ? clamp(start.x + lx / (el.w - r.w)) : start.x,
    y: Math.abs(el.h - r.h) > 0.5 ? clamp(start.y + ly / (el.h - r.h)) : start.y,
  };
}

// ---------- colour palettes ----------
export interface CardPalette {
  id: string;
  label: string;
  bg: string;
  bg2: string;
  /** main text */
  ink: string;
  /** secondary text */
  ink2: string;
  /** names, ornaments, rules */
  accent: string;
  /** soft fills close to the background */
  soft: string;
}
export const CARD_PALETTES: CardPalette[] = [
  { id: "gold", label: "Gold & ivory", bg: "#fbf6ec", bg2: "#f3e8d2", ink: "#3b2f22", ink2: "#5c4a35", accent: "#a07a35", soft: "#e9dcc3" },
  { id: "rose", label: "Rose gold", bg: "#fff5f3", bg2: "#fbe3df", ink: "#4a2a2e", ink2: "#6e434a", accent: "#a85a69", soft: "#f2cfc9" },
  { id: "silver", label: "Silver", bg: "#f7f8fa", bg2: "#e9ecf0", ink: "#1f2933", ink2: "#4a5563", accent: "#64707e", soft: "#d5dae1" },
  { id: "maroon", label: "Maroon & gold", bg: "#fffaf0", bg2: "#f6ead2", ink: "#4a1018", ink2: "#6b2a33", accent: "#8f2232", soft: "#ead7b0" },
  { id: "marigold", label: "Marigold", bg: "#fff3c4", bg2: "#ffe08a", ink: "#4a2c0a", ink2: "#6b4512", accent: "#a84c0c", soft: "#f5c26b" },
  { id: "emerald", label: "Emerald", bg: "#0f3b33", bg2: "#082520", ink: "#f3ead2", ink2: "#d8ccae", accent: "#d9b56a", soft: "#2f5d50" },
  { id: "royal", label: "Royal blue", bg: "#14213d", bg2: "#0b1426", ink: "#ffffff", ink2: "#dfe4ee", accent: "#d9b56a", soft: "#2a3a5e" },
  { id: "midnight", label: "Midnight", bg: "#111418", bg2: "#1d2229", ink: "#f5f1e6", ink2: "#c9c3b6", accent: "#c9a45c", soft: "#2b3139" },
];

/** HSL saturation, 0–1 */
const saturation = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const mx = Math.max(...c);
  const mn = Math.min(...c);
  const l = (mx + mn) / 2;
  return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
};
/** which palette role a colour played on the old background */
export function colourRole(color: string, bg: string): "soft" | "ink" | "ink2" | "accent" {
  const cr = contrast(color, bg);
  if (cr < 1.6) return "soft";
  if (saturation(color) > 0.35 && luminance(color) > 0.02 && luminance(color) < 0.75) return "accent";
  return cr >= 7 ? "ink" : "ink2";
}

/** the card in another palette: the background, then each colour by the role it played; photos are untouched */
export function recolourCard(card: InviteCard, p: CardPalette): InviteCard {
  const old = card.bg.color;
  const to = (c: string) => p[colourRole(c, old)];
  const els = card.els.map((e): CardEl => {
    if (e.t === "text") return { ...e, color: to(e.color) };
    if (e.t === "orn") return { ...e, color: to(e.color), ...(e.color2 ? { color2: to(e.color2) } : {}) };
    if (e.t === "shape") return { ...e, ...(e.fill ? { fill: to(e.fill) } : {}), ...(e.stroke ? { stroke: to(e.stroke) } : {}) };
    return e;
  });
  return { ...card, bg: { ...card.bg, color: p.bg, ...(card.bg.color2 ? { color2: p.bg2 } : {}) }, els };
}

// ---------- new elements ----------
export function textEl(text: string, patch: Partial<TextEl> = {}): TextEl {
  return { id: newId(), t: "text", text, x: CARD_W / 2, y: CARD_H / 2, w: 760, h: 80, rot: 0, font: "cormorant", size: 56, color: "#4a3f35", weight: 500, align: "center", line: 1.2, spacing: 0, ...patch };
}
export function ornEl(orn: CardOrnament, patch: Partial<Extract<CardEl, { t: "orn" }>> = {}): Extract<CardEl, { t: "orn" }> {
  const ratio = CARD_ORNAMENTS.find((o) => o.id === orn)?.ratio ?? 1;
  const w = orn === "kasavu" ? CARD_W : orn === "frame" ? 860 : orn === "floral" ? 280 : orn === "lamp" ? 120 : orn === "divider" ? 320 : orn === "mandala" ? 360 : 600;
  return { id: newId(), t: "orn", orn, x: CARD_W / 2, y: CARD_H / 2, w, h: Math.round(w / ratio), rot: 0, color: "#b79a68", ...patch };
}
export function shapeEl(shape: Extract<CardEl, { t: "shape" }>["shape"], patch: Partial<Extract<CardEl, { t: "shape" }>> = {}): Extract<CardEl, { t: "shape" }> {
  const base = shape === "line" ? { w: 500, h: 4, fill: "#b79a68" } : shape === "circle" ? { w: 300, h: 300, fill: "#f2e6cf" } : shape === "arch" ? { w: 440, h: 600, fill: "#f2e6cf", stroke: "#b79a68", strokeW: 4 }
    : shape === "rect" ? { w: 600, h: 300, fill: "#f2e6cf", radius: 16 }
    : { w: 360, h: shape === "heart" ? 320 : shape === "hexagon" ? 312 : 360, fill: "#f2e6cf", stroke: "#b79a68", strokeW: 4 };
  return { id: newId(), t: "shape", shape, x: CARD_W / 2, y: CARD_H / 2, rot: 0, ...base, ...patch };
}
export function imageEl(src: string, natural: { w: number; h: number }, patch: Partial<Extract<CardEl, { t: "image" }>> = {}): Extract<CardEl, { t: "image" }> {
  const w = 600;
  const h = Math.round((w * natural.h) / Math.max(1, natural.w));
  const ar = natural.w > 0 && natural.h > 0 ? Math.round((natural.w / natural.h) * 1000) / 1000 : undefined;
  return { id: newId(), t: "image", src, x: CARD_W / 2, y: CARD_H / 2, w, h, rot: 0, mask: "none", fit: "cover", ...(ar ? { ar } : {}), ...patch };
}

export const newCard = (): InviteCard => ({ w: CARD_W, h: CARD_H, bg: { color: "#fbf6ec" }, els: [], showDetails: true });

// ---------- templates ----------
export interface CardTemplate {
  id: string;
  label: string;
  group: TemplateGroup;
  card: () => InviteCard;
}
export type TemplateGroup = "wedding" | "functions" | "photo";
export const TEMPLATE_GROUPS: { id: TemplateGroup; label: string }[] = [
  { id: "wedding", label: "Wedding" },
  { id: "functions", label: "Haldi, Mehndi & Sangeet" },
  { id: "photo", label: "Photo & save the date" },
];

/** four copies of a corner ornament, one in each corner, `inset` from the edges */
const corners = (patch: Partial<Extract<CardEl, { t: "orn" }>>, inset: number) =>
  ([[inset, inset, 0], [CARD_W - inset, inset, 90], [CARD_W - inset, CARD_H - inset, 180], [inset, CARD_H - inset, 270]] as const).map(([x, y, rot]) =>
    at(ornEl("corner", { ...patch, rot }), x, y));
/** a shape drawn as an outline only */
const outlined = <T extends Extract<CardEl, { t: "shape" }>>(el: T): T => {
  const c = { ...el };
  delete c.fill;
  return c;
};

const at = <T extends CardEl>(el: T, x: number, y: number, patch: Partial<T> = {}): T => ({ ...el, x, y, ...patch });

export const TEMPLATES: CardTemplate[] = [
  {
    id: "kasavu",
    label: "Kasavu",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#fbf6ec" },
      els: [
        at(ornEl("kasavu", { color: "#b79a68", color2: "#e9dcc3" }), 500, 70),
        at(textEl("Together with their families", { font: "cormorant", size: 40, italic: true, color: "#6b5a3e", h: 60 }), 500, 260),
        at(textEl("{bride}", { font: "pinyon", size: 140, color: "#8a6a2f", h: 170, w: 900, weight: 400 }), 500, 430),
        at(textEl("&", { font: "cormorant", size: 70, color: "#b79a68", h: 90, w: 200 }), 500, 560),
        at(textEl("{groom}", { font: "pinyon", size: 140, color: "#8a6a2f", h: 170, w: 900, weight: 400 }), 500, 690),
        at(ornEl("divider", { color: "#b79a68" }), 500, 840),
        at(textEl("{date}", { font: "cinzel", size: 38, spacing: 4, color: "#4a3f35", h: 60 }), 500, 930),
        at(textEl("{venue}", { font: "cormorant", size: 38, color: "#4a3f35", h: 110 }), 500, 1040),
        at(textEl("Dear {guest}", { font: "cormorant", size: 34, italic: true, color: "#8a6a2f", h: 50 }), 500, 1180),
        at(ornEl("kasavu", { color: "#b79a68", color2: "#e9dcc3", rot: 180 }), 500, 1330),
      ],
    }),
  },
  {
    id: "floral",
    label: "Floral",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#fff8f6" },
      els: [
        at(ornEl("floral", { color: "#c9867f", color2: "#f6d9d4" }), 150, 150),
        at(ornEl("floral", { color: "#c9867f", color2: "#f6d9d4", rot: 90 }), 850, 150),
        at(ornEl("floral", { color: "#c9867f", color2: "#f6d9d4", rot: 270 }), 150, 1250),
        at(ornEl("floral", { color: "#c9867f", color2: "#f6d9d4", rot: 180 }), 850, 1250),
        at(textEl("You're invited to the wedding of", { font: "playfair", size: 36, italic: true, color: "#8c5a55", h: 60 }), 500, 380),
        at(textEl("{couple}", { font: "greatvibes", size: 120, color: "#a8545a", h: 300, w: 820, weight: 400, line: 1.1 }), 500, 600),
        at(textEl("{date}", { font: "playfair", size: 40, color: "#5c3b38", h: 60 }), 500, 860),
        at(textEl("{venue}", { font: "lora", size: 34, color: "#5c3b38", h: 100 }), 500, 960),
        at(textEl("Dear {guest}", { font: "playfair", size: 32, italic: true, color: "#a8545a", h: 50 }), 500, 1100),
      ],
    }),
  },
  {
    id: "temple",
    label: "Temple",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#2b1b12", color2: "#1a100a" },
      els: [
        at(ornEl("frame", { color: "#d9b56a", w: 900, h: 1300 }), 500, 700),
        at(ornEl("temple", { color: "#d9b56a", color2: "#f0d9a0", w: 760, h: 228 }), 500, 260),
        at(textEl("Shubh Vivah", { font: "cinzel", size: 44, spacing: 8, color: "#f0d9a0", h: 60 }), 500, 450),
        at(textEl("{couple}", { font: "cormorant", size: 96, color: "#f6e7c4", h: 240, w: 800, weight: 600, line: 1.1 }), 500, 640),
        at(ornEl("divider", { color: "#d9b56a" }), 500, 820),
        at(textEl("{date}", { font: "cinzel", size: 36, spacing: 3, color: "#f0d9a0", h: 60 }), 500, 900),
        at(textEl("{venue}", { font: "cormorant", size: 36, color: "#e9dcc3", h: 110 }), 500, 1000),
        at(ornEl("lamp", { color: "#d9b56a", color2: "#ffb347" }), 170, 1160),
        at(ornEl("lamp", { color: "#d9b56a", color2: "#ffb347" }), 830, 1160),
        at(textEl("Dear {guest}", { font: "cormorant", size: 34, italic: true, color: "#f0d9a0", h: 50 }), 500, 1170),
      ],
    }),
  },
  {
    id: "minimal",
    label: "Minimal",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#ffffff" },
      els: [
        at(textEl("THE WEDDING OF", { font: "inter", size: 28, spacing: 10, color: "#1d1915", weight: 500, h: 40 }), 500, 360),
        at(textEl("{bride}\n&\n{groom}", { font: "playfair", size: 96, color: "#1d1915", h: 360, w: 820, weight: 400, line: 1.15 }), 500, 600),
        at(shapeEl("line", { w: 160, h: 2, fill: "#1d1915" }), 500, 830),
        at(textEl("{date}", { font: "inter", size: 32, color: "#1d1915", weight: 400, h: 50 }), 500, 900),
        at(textEl("{venue}", { font: "inter", size: 28, color: "#4a3f35", weight: 400, h: 90 }), 500, 980),
        at(textEl("Dear {guest}", { font: "playfair", size: 30, italic: true, color: "#4a3f35", h: 50 }), 500, 1140),
      ],
    }),
  },
  {
    id: "photo",
    label: "Photo frame",
    group: "photo",
    card: () => ({
      ...newCard(),
      bg: { color: "#f7f1e6" },
      els: [
        at(shapeEl("arch", { w: 560, h: 680, fill: "#e9dcc3", stroke: "#b79a68", strokeW: 6 }), 500, 450),
        at(textEl("Add your photo from Photos, then shape it as an arch", { font: "inter", size: 26, color: "#8a7a62", weight: 400, w: 400, h: 70 }), 500, 470),
        at(textEl("{couple}", { font: "pinyon", size: 100, color: "#8a6a2f", h: 140, w: 900, weight: 400 }), 500, 900),
        at(textEl("{date}", { font: "cinzel", size: 34, spacing: 4, color: "#4a3f35", h: 50 }), 500, 1020),
        at(textEl("{venue}", { font: "cormorant", size: 34, color: "#4a3f35", h: 100 }), 500, 1110),
        at(ornEl("leaves", { color: "#7c8f5a", w: 420, h: 126 }), 500, 1270),
      ],
    }),
  },
  {
    id: "modern",
    label: "Modern night",
    group: "photo",
    card: () => ({
      ...newCard(),
      bg: { color: "#1d2b3a", color2: "#0f1720" },
      els: [
        at(ornEl("mandala", { color: "#d9b56a", opacity: 0.25, w: 900, h: 900 }), 500, 560),
        at(textEl("SAVE THE DATE", { font: "poppins", size: 30, spacing: 12, color: "#d9b56a", weight: 600, h: 44 }), 500, 300),
        at(textEl("{couple}", { font: "playfair", size: 104, color: "#ffffff", h: 260, w: 860, weight: 500, line: 1.1 }), 500, 560),
        at(textEl("{date}", { font: "poppins", size: 36, color: "#ffffff", weight: 500, h: 54 }), 500, 830),
        at(textEl("{venue}", { font: "poppins", size: 28, color: "#c9d3dd", weight: 400, h: 90 }), 500, 920),
        at(textEl("Dear {guest}", { font: "playfair", size: 32, italic: true, color: "#d9b56a", h: 50 }), 500, 1120),
      ],
    }),
  },
  {
    id: "lotus",
    label: "Lotus",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#fff6f4", color2: "#fbe7e4" },
      els: [
        ...corners({ color: "#c79a5a", color2: "#e8c9a0", w: 180, h: 180 }, 110),
        at(ornEl("lotus", { color: "#c76b86", color2: "#f6d9e0", w: 320, h: 200 }), 500, 250),
        at(textEl("With the blessings of our elders", { font: "cormorant", size: 36, italic: true, color: "#8c5a62", h: 56 }), 500, 420),
        at(textEl("{bride}", { font: "greatvibes", size: 130, color: "#a8455e", h: 160, w: 900, weight: 400 }), 500, 560),
        at(textEl("weds", { font: "cinzel", size: 30, spacing: 8, color: "#c79a5a", h: 44 }), 500, 670),
        at(textEl("{groom}", { font: "greatvibes", size: 130, color: "#a8455e", h: 160, w: 900, weight: 400 }), 500, 780),
        at(ornEl("swirl", { color: "#c79a5a", color2: "#f6d9e0", w: 420, h: 70 }), 500, 900),
        at(textEl("{date}", { font: "cinzel", size: 34, spacing: 3, color: "#6b3f4a", h: 50 }), 500, 980),
        at(textEl("{venue}", { font: "cormorant", size: 34, color: "#6b3f4a", h: 100 }), 500, 1080),
        at(textEl("Dear {guest}", { font: "cormorant", size: 32, italic: true, color: "#a8455e", h: 50 }), 500, 1200),
      ],
    }),
  },
  {
    id: "kolam",
    label: "Kolam",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#fffdf8" },
      els: [
        at(outlined(shapeEl("rect", { w: 920, h: 1320, stroke: "#b8202c", strokeW: 6, radius: 0 })), 500, 700),
        at(outlined(shapeEl("rect", { w: 888, h: 1288, stroke: "#d9b56a", strokeW: 2, radius: 0 })), 500, 700),
        at(ornEl("rangoli", { color: "#b8202c", color2: "#f3c969", w: 380, h: 380 }), 500, 330),
        at(textEl("Subha Muhurtham", { font: "cinzel", size: 40, spacing: 6, color: "#b8202c", h: 56 }), 500, 580),
        at(textEl("{couple}", { font: "cormorant", size: 90, weight: 600, color: "#7a1f2b", h: 220, w: 820, line: 1.1 }), 500, 740),
        at(ornEl("divider", { color: "#d9b56a" }), 500, 890),
        at(textEl("{date}", { font: "cinzel", size: 34, spacing: 3, color: "#4a3f35", h: 50 }), 500, 960),
        at(textEl("{venue}", { font: "cormorant", size: 34, color: "#4a3f35", h: 100 }), 500, 1060),
        at(textEl("Dear {guest}", { font: "cormorant", size: 32, italic: true, color: "#b8202c", h: 50 }), 500, 1190),
      ],
    }),
  },
  {
    id: "church",
    label: "Church wedding",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#ffffff", color2: "#f5f1ea" },
      els: [
        at(ornEl("bells", { color: "#b79a68", color2: "#8a6a2f", w: 260, h: 238 }), 500, 230),
        at(textEl("Together with their families", { font: "cormorant", size: 36, italic: true, color: "#6b5a3e", h: 56 }), 500, 430),
        at(textEl("{bride}", { font: "pinyon", size: 120, color: "#4a3f35", h: 150, w: 900, weight: 400 }), 500, 560),
        at(textEl("&", { font: "cormorant", size: 64, color: "#b79a68", h: 80, w: 200 }), 500, 660),
        at(textEl("{groom}", { font: "pinyon", size: 120, color: "#4a3f35", h: 150, w: 900, weight: 400 }), 500, 770),
        at(textEl("request the pleasure of your company at their Holy Matrimony", { font: "cormorant", size: 34, color: "#4a3f35", h: 110 }), 500, 910),
        at(textEl("{date}", { font: "cinzel", size: 32, spacing: 3, color: "#4a3f35", h: 50 }), 500, 1030),
        at(textEl("{venue}", { font: "cormorant", size: 32, color: "#6b5a3e", h: 100 }), 500, 1120),
        at(textEl("Dear {guest}", { font: "cormorant", size: 30, italic: true, color: "#8a6a2f", h: 46 }), 500, 1210),
        at(ornEl("leaves", { color: "#7c8f5a", color2: "#d9b56a", w: 360, h: 108 }), 500, 1300),
      ],
    }),
  },
  {
    id: "nikah",
    label: "Nikah",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#0f3b33", color2: "#082520" },
      els: [
        ...corners({ color: "#d9b56a", color2: "#3f7a6a", w: 180, h: 180 }, 120),
        at(ornEl("sparkle", { color: "#d9b56a", color2: "#f3e3b5", w: 140, h: 140 }), 500, 230),
        at(textEl("Nikah", { font: "cinzel", size: 56, spacing: 10, color: "#d9b56a", h: 72 }), 500, 400),
        at(textEl("{couple}", { font: "cormorant", size: 96, weight: 600, color: "#f3e3b5", h: 250, w: 800, line: 1.1 }), 500, 600),
        at(ornEl("divider", { color: "#d9b56a" }), 500, 770),
        at(textEl("{date}", { font: "cinzel", size: 32, spacing: 3, color: "#d9b56a", h: 50 }), 500, 850),
        at(textEl("{venue}", { font: "cormorant", size: 34, color: "#e9dcc3", h: 100 }), 500, 950),
        at(textEl("Dear {guest}", { font: "cormorant", size: 32, italic: true, color: "#d9b56a", h: 50 }), 500, 1080),
        at(ornEl("swirl", { color: "#d9b56a", color2: "#0f3b33", w: 420, h: 70 }), 500, 1180),
      ],
    }),
  },
  {
    id: "reception",
    label: "Reception",
    group: "wedding",
    card: () => ({
      ...newCard(),
      bg: { color: "#14213d", color2: "#0b1426" },
      els: [
        at(ornEl("frame", { color: "#d9b56a", w: 880, h: 1280 }), 500, 700),
        ...corners({ color: "#d9b56a", color2: "#8a6a2f", w: 160, h: 160 }, 140),
        at(ornEl("rings", { color: "#d9b56a", color2: "#ffffff", w: 220, h: 157 }), 500, 290),
        at(textEl("WEDDING RECEPTION", { font: "cinzel", size: 34, spacing: 8, color: "#d9b56a", h: 50 }), 500, 450),
        at(textEl("{couple}", { font: "playfair", size: 96, weight: 500, color: "#ffffff", h: 250, w: 800, line: 1.1 }), 500, 630),
        at(ornEl("swirl", { color: "#d9b56a", color2: "#14213d", w: 420, h: 70 }), 500, 800),
        at(textEl("{date}", { font: "cinzel", size: 32, spacing: 3, color: "#d9b56a", h: 50 }), 500, 880),
        at(textEl("{venue}", { font: "cormorant", size: 36, color: "#e9e4d8", h: 100 }), 500, 980),
        at(textEl("Dear {guest}", { font: "cormorant", size: 32, italic: true, color: "#d9b56a", h: 50 }), 500, 1110),
      ],
    }),
  },
  {
    id: "haldi",
    label: "Haldi",
    group: "functions",
    card: () => ({
      ...newCard(),
      bg: { color: "#fff3c4", color2: "#ffe08a" },
      els: [
        at(ornEl("toran", { color: "#e8891c", color2: "#4f7a3a", w: 1000, h: 225 }), 500, 112),
        at(textEl("Join us for the Haldi of", { font: "playfair", size: 36, italic: true, color: "#7a4a12", h: 56 }), 500, 340),
        at(textEl("Haldi", { font: "greatvibes", size: 170, color: "#c75b12", h: 200, w: 900, weight: 400 }), 500, 480),
        at(textEl("{couple}", { font: "playfair", size: 64, weight: 600, color: "#4f7a3a", h: 170, w: 820, line: 1.1 }), 500, 670),
        at(ornEl("swirl", { color: "#c75b12", color2: "#ffe08a", w: 420, h: 70 }), 500, 800),
        at(textEl("{date}", { font: "poppins", size: 34, color: "#7a4a12", h: 50 }), 500, 880),
        at(textEl("{venue}", { font: "poppins", size: 28, weight: 400, color: "#7a4a12", h: 90 }), 500, 970),
        at(textEl("Wear yellow, bring your smile", { font: "playfair", size: 30, italic: true, color: "#c75b12", h: 50 }), 500, 1100),
        at(textEl("Dear {guest}", { font: "playfair", size: 30, italic: true, color: "#4f7a3a", h: 50 }), 500, 1190),
        at(ornEl("leaves", { color: "#4f7a3a", color2: "#e8891c", w: 420, h: 126 }), 500, 1310),
      ],
    }),
  },
  {
    id: "mehndi",
    label: "Mehndi",
    group: "functions",
    card: () => ({
      ...newCard(),
      bg: { color: "#1f3d2b", color2: "#12261a" },
      els: [
        at(ornEl("mandala", { color: "#d9b56a", opacity: 0.18, w: 760, h: 760 }), 500, 640),
        at(ornEl("paisley", { color: "#d9b56a", color2: "#2f5d3f", w: 160, h: 240, rot: -20 }), 140, 200),
        at(ornEl("paisley", { color: "#d9b56a", color2: "#2f5d3f", w: 160, h: 240, rot: 20 }), 860, 200),
        at(ornEl("paisley", { color: "#d9b56a", color2: "#2f5d3f", w: 160, h: 240, rot: 200 }), 140, 1200),
        at(ornEl("paisley", { color: "#d9b56a", color2: "#2f5d3f", w: 160, h: 240, rot: 160 }), 860, 1200),
        at(textEl("Mehndi Night", { font: "cinzel", size: 44, spacing: 8, color: "#d9b56a", h: 60 }), 500, 420),
        at(textEl("{couple}", { font: "greatvibes", size: 120, weight: 400, color: "#f3e3b5", h: 300, w: 820, line: 1.1 }), 500, 630),
        at(ornEl("divider", { color: "#d9b56a" }), 500, 830),
        at(textEl("{date}", { font: "cinzel", size: 32, spacing: 3, color: "#d9b56a", h: 50 }), 500, 910),
        at(textEl("{venue}", { font: "cormorant", size: 34, color: "#e9dcc3", h: 100 }), 500, 1010),
        at(textEl("Dear {guest}", { font: "cormorant", size: 32, italic: true, color: "#d9b56a", h: 50 }), 500, 1130),
      ],
    }),
  },
  {
    id: "sangeet",
    label: "Sangeet",
    group: "functions",
    card: () => ({
      ...newCard(),
      bg: { color: "#3b0f4a", color2: "#7a1f5a" },
      els: [
        at(ornEl("sparkle", { color: "#f3c969", color2: "#f08ab5", w: 200, h: 200 }), 180, 200),
        at(ornEl("sparkle", { color: "#f08ab5", color2: "#f3c969", w: 140, h: 140 }), 830, 330),
        at(ornEl("sparkle", { color: "#f3c969", color2: "#f08ab5", w: 120, h: 120 }), 820, 1200),
        at(textEl("LET'S DANCE", { font: "poppins", size: 30, spacing: 12, weight: 600, color: "#f3c969", h: 44 }), 500, 380),
        at(textEl("Sangeet", { font: "greatvibes", size: 200, weight: 400, color: "#ffffff", h: 230, w: 900 }), 500, 540),
        at(textEl("{couple}", { font: "poppins", size: 46, weight: 600, color: "#f08ab5", h: 140, w: 820 }), 500, 720),
        at(textEl("{date}", { font: "poppins", size: 34, color: "#ffffff", h: 50 }), 500, 880),
        at(textEl("{venue}", { font: "poppins", size: 28, weight: 400, color: "#e8c9e0", h: 90 }), 500, 970),
        at(shapeEl("line", { w: 200, h: 3, fill: "#f3c969" }), 500, 1060),
        at(textEl("Dear {guest}", { font: "playfair", size: 32, italic: true, color: "#f3c969", h: 50 }), 500, 1150),
      ],
    }),
  },
  {
    id: "engagement",
    label: "Engagement",
    group: "photo",
    card: () => ({
      ...newCard(),
      bg: { color: "#fbefea" },
      els: [
        at(shapeEl("circle", { w: 520, h: 520, fill: "#f2d9d0", stroke: "#c9867f", strokeW: 6 }), 500, 420),
        at(textEl("Add your photo from Photos, then shape it as a circle", { font: "inter", size: 26, weight: 400, color: "#8c5a55", w: 360, h: 70 }), 500, 420),
        at(ornEl("rings", { color: "#c9867f", color2: "#ffffff", w: 180, h: 129 }), 500, 770),
        at(textEl("ENGAGEMENT", { font: "poppins", size: 30, spacing: 12, weight: 600, color: "#c9867f", h: 44 }), 500, 890),
        at(textEl("{couple}", { font: "greatvibes", size: 100, weight: 400, color: "#a8545a", h: 140, w: 900 }), 500, 1000),
        at(textEl("{date}", { font: "poppins", size: 32, color: "#5c3b38", h: 50 }), 500, 1120),
        at(textEl("{venue}", { font: "poppins", size: 26, weight: 400, color: "#5c3b38", h: 80 }), 500, 1200),
        at(textEl("Dear {guest}", { font: "playfair", size: 28, italic: true, color: "#a8545a", h: 44 }), 500, 1300),
      ],
    }),
  },
  {
    id: "savedate",
    label: "Save the date",
    group: "photo",
    card: () => ({
      ...newCard(),
      bg: { color: "#1d1915" },
      els: [
        at(shapeEl("rect", { w: 1000, h: 800, fill: "#3a332b", radius: 0 }), 500, 400),
        at(textEl("Select this box, then add your photo from Photos", { font: "inter", size: 28, weight: 400, color: "#c9bfae", w: 500, h: 80 }), 500, 400),
        at(textEl("SAVE THE DATE", { font: "poppins", size: 34, spacing: 14, weight: 600, color: "#d9b56a", h: 50 }), 500, 880),
        at(textEl("{couple}", { font: "playfair", size: 84, weight: 500, color: "#ffffff", h: 120, w: 900 }), 500, 990),
        at(textEl("{date}", { font: "poppins", size: 36, color: "#ffffff", h: 54 }), 500, 1110),
        at(textEl("{venue}", { font: "poppins", size: 26, weight: 400, color: "#c9bfae", h: 80 }), 500, 1190),
        at(textEl("Invitation to follow", { font: "playfair", size: 30, italic: true, color: "#d9b56a", h: 44 }), 500, 1300),
      ],
    }),
  },
];

// ---------- cleaning (mirrored in server/card.ts) ----------
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const hex = (s: unknown): s is string => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n * 100) / 100)) : d;
};
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const FONT_IDS = CARD_FONTS.map((f) => f.id);
const ORN_IDS = CARD_ORNAMENTS.map((o) => o.id);
export const isImageId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]{6,24}$/.test(s);

/** a card from anywhere (a saved draft, a template file, the network), rebuilt field by field; null when unusable */
export function cleanCard(raw: unknown): InviteCard | null {
  if (!isObj(raw) || !Array.isArray(raw.els)) return null;
  const W = CARD_W;
  const H = CARD_H;
  const bgRaw = isObj(raw.bg) ? raw.bg : {};
  const bg: InviteCard["bg"] = { color: hex(bgRaw.color) ? bgRaw.color.toLowerCase() : "#ffffff" };
  if (hex(bgRaw.color2)) bg.color2 = bgRaw.color2.toLowerCase();
  if (isImageId(bgRaw.image)) {
    bg.image = bgRaw.image;
    bg.imageOpacity = num(bgRaw.imageOpacity, 0, 1, 1);
  }
  const els: CardEl[] = [];
  const seen = new Set<string>();
  for (const e of raw.els.slice(0, CARD_ELS_MAX)) {
    if (!isObj(e) || typeof e.id !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    const base = {
      id: e.id,
      x: num(e.x, -W, 2 * W, W / 2),
      y: num(e.y, -H, 2 * H, H / 2),
      w: num(e.w, 4, 3 * W, 200),
      h: num(e.h, 2, 3 * H, 100),
      rot: num(e.rot, -360, 360, 0),
      ...(e.opacity !== undefined ? { opacity: num(e.opacity, 0, 1, 1) } : {}),
      ...(e.locked === true ? { locked: true } : {}),
      ...(e.hidden === true ? { hidden: true } : {}),
      ...(typeof e.group === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(e.group) ? { group: e.group } : {}),
    };
    if (e.t === "text" && typeof e.text === "string") {
      els.push({
        ...base, t: "text",
        text: e.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").slice(0, CARD_TEXT_MAX),
        font: oneOf(e.font, FONT_IDS, "cormorant"),
        size: num(e.size, 8, 400, 48),
        color: hex(e.color) ? e.color.toLowerCase() : "#1d1915",
        weight: ([400, 500, 600, 700] as const).includes(Number(e.weight) as 400) ? (Number(e.weight) as 400 | 500 | 600 | 700) : 400,
        ...(e.italic === true ? { italic: true } : {}),
        align: oneOf(e.align, ["left", "center", "right"] as const, "center"),
        line: num(e.line, 0.7, 3, 1.2),
        spacing: num(e.spacing, -5, 40, 0),
      });
    } else if (e.t === "image" && isImageId(e.src)) {
      els.push({
        ...base, t: "image", src: e.src, mask: oneOf(e.mask, CARD_MASKS.map((m) => m.id), "none"), fit: oneOf(e.fit, ["cover", "contain"] as const, "cover"),
        ...(e.ar !== undefined && Number.isFinite(Number(e.ar)) ? { ar: num(e.ar, 0.1, 10, 1) } : {}),
        ...(isObj(e.crop) ? { crop: { x: num(e.crop.x, 0, 1, 0.5), y: num(e.crop.y, 0, 1, 0.5), zoom: num(e.crop.zoom, 1, 4, 1) } } : {}),
      });
    } else if (e.t === "shape") {
      els.push({
        ...base, t: "shape",
        shape: oneOf(e.shape, CARD_SHAPES.map((s) => s.id), "rect"),
        ...(hex(e.fill) ? { fill: e.fill.toLowerCase() } : {}),
        ...(hex(e.stroke) ? { stroke: e.stroke.toLowerCase(), strokeW: num(e.strokeW, 0, 60, 2) } : {}),
        ...(e.radius !== undefined ? { radius: num(e.radius, 0, 500, 0) } : {}),
      });
    } else if (e.t === "orn") {
      els.push({ ...base, t: "orn", orn: oneOf(e.orn, ORN_IDS, "divider"), color: hex(e.color) ? e.color.toLowerCase() : "#b79a68", ...(hex(e.color2) ? { color2: e.color2.toLowerCase() } : {}) });
    }
  }
  // at most CARD_IMAGES_MAX different pictures (background included)
  const imgs = new Set<string>(bg.image ? [bg.image] : []);
  const kept = els.filter((e) => {
    if (e.t !== "image") return true;
    if (imgs.has(e.src)) return true;
    if (imgs.size >= CARD_IMAGES_MAX) return false;
    imgs.add(e.src);
    return true;
  });
  return { w: W, h: H, bg, els: kept, showDetails: raw.showDetails !== false };
}

/** the picture ids a card uses */
export const cardImages = (c: InviteCard | undefined): string[] => (c ? [...new Set([...(c.bg.image ? [c.bg.image] : []), ...c.els.flatMap((e) => (e.t === "image" ? [e.src] : []))])] : []);

/** a fresh copy (new element ids) of a template or saved card, for another wedding */
export const copyCard = (c: InviteCard): InviteCard => ({ ...c, bg: { ...c.bg }, els: duplicateEls(c.els, 0).map((e, i) => (c.els[i].locked ? { ...e, locked: true } : stripLocked(e))) });
const stripLocked = (e: CardEl): CardEl => {
  const c = { ...e };
  delete c.locked;
  return c;
};
