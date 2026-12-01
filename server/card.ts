// The RSVP invitation's freeform card, checked on the server. This mirrors cleanCard in src/lib/inviteCard.ts (server
// code can't import src/), so keep the two in step: the same caps, fonts, ornaments and field rules. Pictures arrive
// beside the invitation as data: URLs and are stored encrypted in the file store, never in Redis.

export const CARD_W = 1000;
export const CARD_H = 1400;
export const CARD_ELS_MAX = 60;
export const CARD_IMAGES_MAX = 5;
export const CARD_TEXT_MAX = 600;
export const CARD_IMAGE_MAX_CHARS = 350_000;

export const FONT_IDS = ["cormorant", "playfair", "lora", "cinzel", "poppins", "inter", "manrope", "pinyon", "greatvibes"] as const;
export const ORN_IDS = ["kasavu", "floral", "temple", "lamp", "divider", "mandala", "leaves", "frame", "lotus", "toran", "bells", "rings", "paisley", "rangoli", "corner", "sparkle", "swirl", "peacock"] as const;
export const SHAPE_IDS = ["rect", "circle", "line", "arch", "diamond", "heart", "star", "hexagon"] as const;
export const MASK_IDS = ["none", "round", "circle", "arch", "diamond", "heart", "hexagon"] as const;

type Rec = Record<string, unknown>;
export interface Card {
  w: number;
  h: number;
  bg: { color: string; color2?: string; image?: string; imageOpacity?: number };
  els: Rec[];
  showDetails: boolean;
}

const isObj = (x: unknown): x is Rec => !!x && typeof x === "object" && !Array.isArray(x);
const hex = (s: unknown): s is string => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n * 100) / 100)) : d;
};
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
export const isImageId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]{6,24}$/.test(s);

export function validateCard(raw: unknown): Card | null {
  if (!isObj(raw) || !Array.isArray(raw.els)) return null;
  const W = CARD_W;
  const H = CARD_H;
  const bgRaw = isObj(raw.bg) ? raw.bg : {};
  const bg: Card["bg"] = { color: hex(bgRaw.color) ? bgRaw.color.toLowerCase() : "#ffffff" };
  if (hex(bgRaw.color2)) bg.color2 = bgRaw.color2.toLowerCase();
  if (isImageId(bgRaw.image)) {
    bg.image = bgRaw.image;
    bg.imageOpacity = num(bgRaw.imageOpacity, 0, 1, 1);
  }
  const els: Rec[] = [];
  const seen = new Set<string>();
  for (const e of raw.els.slice(0, CARD_ELS_MAX)) {
    if (!isObj(e) || typeof e.id !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    const base: Rec = {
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
        weight: [400, 500, 600, 700].includes(Number(e.weight)) ? Number(e.weight) : 400,
        ...(e.italic === true ? { italic: true } : {}),
        align: oneOf(e.align, ["left", "center", "right"] as const, "center"),
        line: num(e.line, 0.7, 3, 1.2),
        spacing: num(e.spacing, -5, 40, 0),
      });
    } else if (e.t === "image" && isImageId(e.src)) {
      els.push({
        ...base, t: "image", src: e.src, mask: oneOf(e.mask, MASK_IDS, "none"), fit: oneOf(e.fit, ["cover", "contain"] as const, "cover"),
        ...(e.ar !== undefined && Number.isFinite(Number(e.ar)) ? { ar: num(e.ar, 0.1, 10, 1) } : {}),
        ...(isObj(e.crop) ? { crop: { x: num(e.crop.x, 0, 1, 0.5), y: num(e.crop.y, 0, 1, 0.5), zoom: num(e.crop.zoom, 1, 4, 1) } } : {}),
      });
    } else if (e.t === "shape") {
      els.push({
        ...base, t: "shape",
        shape: oneOf(e.shape, SHAPE_IDS, "rect"),
        ...(hex(e.fill) ? { fill: e.fill.toLowerCase() } : {}),
        ...(hex(e.stroke) ? { stroke: e.stroke.toLowerCase(), strokeW: num(e.strokeW, 0, 60, 2) } : {}),
        ...(e.radius !== undefined ? { radius: num(e.radius, 0, 500, 0) } : {}),
      });
    } else if (e.t === "orn") {
      els.push({ ...base, t: "orn", orn: oneOf(e.orn, ORN_IDS, "divider"), color: hex(e.color) ? e.color.toLowerCase() : "#b79a68", ...(hex(e.color2) ? { color2: e.color2.toLowerCase() } : {}) });
    }
  }
  const imgs = new Set<string>(bg.image ? [bg.image] : []);
  const kept = els.filter((e) => {
    if (e.t !== "image") return true;
    const src = e.src as string;
    if (imgs.has(src)) return true;
    if (imgs.size >= CARD_IMAGES_MAX) return false;
    imgs.add(src);
    return true;
  });
  return { w: W, h: H, bg, els: kept, showDetails: raw.showDetails !== false };
}

/** the picture ids a card uses */
export const cardImageIds = (c: Card | undefined): string[] =>
  c ? [...new Set([...(c.bg.image ? [c.bg.image] : []), ...c.els.flatMap((e) => (e.t === "image" ? [e.src as string] : []))])] : [];

/** only the pictures the card uses, each a small WebP, JPEG or PNG data: URL; anything else is an error */
export function validateImages(raw: unknown, ids: string[]): { images: Record<string, string> } | { error: string } {
  const out: Record<string, string> = {};
  if (!ids.length) return { images: out };
  if (!isObj(raw)) return { error: "The invitation's pictures didn't arrive. Try again." };
  for (const id of ids) {
    const v = raw[id];
    if (typeof v !== "string") return { error: "A picture on the card is missing. Open the card editor on the device it was added on, or replace it." };
    if (v.length > CARD_IMAGE_MAX_CHARS) return { error: "A picture on the card is too large. Replace it with a smaller one." };
    if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(v)) return { error: "A picture on the card isn't a usable image." };
    out[id] = v;
  }
  return { images: out };
}
