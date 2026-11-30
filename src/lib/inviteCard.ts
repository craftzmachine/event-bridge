// The freeform invitation card (the RSVP Maker's card editor): fonts, text tokens, text layout, geometry helpers,
// templates and cleaning. Pure, so the editor, the guest page, the image export and the tests share one set of rules.
// cleanCard is mirrored on the server in server/card.ts (server code can't import src/); keep the two in step.
import type { CardEl, CardFont, CardOrnament, InviteCard } from "../types";
import { bounds } from "./layout";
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
];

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
export const duplicateEls = (els: CardEl[], offset = 24): CardEl[] => els.map((e) => ({ ...e, id: newId(), x: e.x + offset, y: e.y + offset, locked: false }));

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
  const base = shape === "line" ? { w: 500, h: 4, fill: "#b79a68" } : shape === "circle" ? { w: 300, h: 300, fill: "#f2e6cf" } : shape === "arch" ? { w: 440, h: 600, fill: "#f2e6cf", stroke: "#b79a68", strokeW: 4 } : { w: 600, h: 300, fill: "#f2e6cf", radius: 16 };
  return { id: newId(), t: "shape", shape, x: CARD_W / 2, y: CARD_H / 2, rot: 0, ...base, ...patch };
}
export function imageEl(src: string, natural: { w: number; h: number }, patch: Partial<Extract<CardEl, { t: "image" }>> = {}): Extract<CardEl, { t: "image" }> {
  const w = 600;
  const h = Math.round((w * natural.h) / Math.max(1, natural.w));
  return { id: newId(), t: "image", src, x: CARD_W / 2, y: CARD_H / 2, w, h, rot: 0, mask: "none", fit: "cover", ...patch };
}

export const newCard = (): InviteCard => ({ w: CARD_W, h: CARD_H, bg: { color: "#fbf6ec" }, els: [], showDetails: true });

// ---------- templates ----------
export interface CardTemplate {
  id: string;
  label: string;
  card: () => InviteCard;
}

const at = <T extends CardEl>(el: T, x: number, y: number, patch: Partial<T> = {}): T => ({ ...el, x, y, ...patch });

export const TEMPLATES: CardTemplate[] = [
  {
    id: "kasavu",
    label: "Kasavu",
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
      els.push({ ...base, t: "image", src: e.src, mask: oneOf(e.mask, ["none", "round", "circle", "arch"] as const, "none"), fit: oneOf(e.fit, ["cover", "contain"] as const, "cover") });
    } else if (e.t === "shape") {
      els.push({
        ...base, t: "shape",
        shape: oneOf(e.shape, ["rect", "circle", "line", "arch"] as const, "rect"),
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
export const copyCard = (c: InviteCard): InviteCard => ({ ...c, bg: { ...c.bg }, els: c.els.map((e) => ({ ...e, id: newId() })) });
