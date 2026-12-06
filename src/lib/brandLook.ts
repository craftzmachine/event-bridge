// A company's own look for Event Bridge (white-labelling): an accent, background, text and dark-surface colour, fonts,
// corner roundness and density, turned into the full set of theme tokens the CSS uses. Text colours are nudged until
// they meet WCAG AA contrast, and the studio says when that happened. Pure, so brandLook.test.ts checks it; the
// Brand look tab in Settings edits it and src/state/brandLook.ts applies it as the "brand" theme.

export interface BrandLook {
  /** whether the background is light or dark (decides how the other tokens are derived) */
  base: "light" | "dark";
  /** the brand colour: rules, fills, highlights */
  accent: string;
  /** the page background */
  surface: string;
  /** body text */
  ink: string;
  /** dark surfaces: heroes, the sidebar, primary buttons on light themes */
  deep: string;
  headingFont: string;
  bodyFont: string;
  scriptFont: string;
  radius: "sharp" | "soft" | "round";
  density: "compact" | "comfortable";
}

export interface FontChoice {
  id: string;
  label: string;
  stack: string;
  kind: "heading" | "body" | "script";
}

/** every font here is in index.html's Google Fonts link (the CSP allows only Google Fonts for stylesheets) */
export const FONT_CHOICES: FontChoice[] = [
  { id: "cormorant", label: "Cormorant Garamond", stack: '"Cormorant Garamond", Georgia, serif', kind: "heading" },
  { id: "playfair", label: "Playfair Display", stack: '"Playfair Display", Georgia, serif', kind: "heading" },
  { id: "lora", label: "Lora", stack: "Lora, Georgia, serif", kind: "heading" },
  { id: "cinzel", label: "Cinzel", stack: "Cinzel, Georgia, serif", kind: "heading" },
  { id: "poppins-h", label: "Poppins", stack: "Poppins, system-ui, sans-serif", kind: "heading" },
  { id: "inter", label: "Inter", stack: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif", kind: "body" },
  { id: "manrope", label: "Manrope", stack: "Manrope, system-ui, sans-serif", kind: "body" },
  { id: "poppins", label: "Poppins", stack: "Poppins, system-ui, sans-serif", kind: "body" },
  { id: "lora-b", label: "Lora", stack: "Lora, Georgia, serif", kind: "body" },
  { id: "pinyon", label: "Pinyon Script", stack: '"Pinyon Script", "Great Vibes", cursive', kind: "script" },
  { id: "greatvibes", label: "Great Vibes", stack: '"Great Vibes", "Pinyon Script", cursive', kind: "script" },
  { id: "none", label: "No script (use the heading font)", stack: "", kind: "script" },
];

export const PRESETS: { id: string; label: string; look: BrandLook }[] = [
  { id: "parinay", label: "Parinay", look: { base: "light", accent: "#b79a68", surface: "#fbf8f2", ink: "#2e2620", deep: "#241d18", headingFont: "cormorant", bodyFont: "inter", scriptFont: "pinyon", radius: "soft", density: "comfortable" } },
  { id: "maroon", label: "Royal maroon", look: { base: "light", accent: "#8c1d2f", surface: "#fdf8f4", ink: "#2b1a1c", deep: "#3a0f17", headingFont: "playfair", bodyFont: "inter", scriptFont: "greatvibes", radius: "soft", density: "comfortable" } },
  { id: "teal", label: "Temple teal", look: { base: "light", accent: "#0f7b74", surface: "#f6faf8", ink: "#16302d", deep: "#0d2b28", headingFont: "cinzel", bodyFont: "manrope", scriptFont: "pinyon", radius: "sharp", density: "comfortable" } },
  { id: "blush", label: "Blush minimal", look: { base: "light", accent: "#c77d8a", surface: "#ffffff", ink: "#2d2a2b", deep: "#3b2e31", headingFont: "lora", bodyFont: "poppins", scriptFont: "greatvibes", radius: "round", density: "comfortable" } },
  { id: "midnight", label: "Midnight gold", look: { base: "dark", accent: "#d4af37", surface: "#0e1116", ink: "#ece6d8", deep: "#07090c", headingFont: "playfair", bodyFont: "inter", scriptFont: "pinyon", radius: "soft", density: "comfortable" } },
  { id: "garden", label: "Garden green", look: { base: "light", accent: "#4f7a3a", surface: "#f8faf3", ink: "#1f2a1a", deep: "#1e2b18", headingFont: "lora", bodyFont: "manrope", scriptFont: "greatvibes", radius: "round", density: "comfortable" } },
  { id: "mono", label: "Mono modern", look: { base: "light", accent: "#111111", surface: "#ffffff", ink: "#111111", deep: "#111111", headingFont: "poppins-h", bodyFont: "inter", scriptFont: "none", radius: "sharp", density: "compact" } },
];

// ---- colour maths (sRGB hex) ----------------------------------------------------------------------------------

const HEX = /^#([0-9a-f]{6})$/i;
export const isHex = (s: unknown): s is string => typeof s === "string" && HEX.test(s);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

/** a + (b − a) × t, per channel */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/** WCAG relative luminance */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21 */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** the colour moved towards black or white (whichever the background isn't) until it reaches the ratio */
export function fixContrast(color: string, bg: string, ratio = 4.5): string {
  if (contrast(color, bg) >= ratio) return color;
  const towards = luminance(bg) > 0.5 ? "#000000" : "#ffffff";
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const c = mix(color, towards, t);
    if (contrast(c, bg) >= ratio) return c;
  }
  return towards;
}

/** black or white text, whichever reads better on the colour */
export const textOn = (bg: string) => (contrast("#ffffff", bg) >= contrast("#111111", bg) ? "#ffffff" : "#111111");

// ---- the tokens ---------------------------------------------------------------------------------------------------

export interface DerivedLook {
  tokens: Record<string, string>;
  /** inputs that had to be adjusted for readability, in plain words */
  adjusted: string[];
}

const RADII: Record<BrandLook["radius"], [number, number, number]> = { sharp: [3, 6, 10], soft: [6, 12, 18], round: [10, 18, 26] };
const font = (id: string, kind: FontChoice["kind"]) => FONT_CHOICES.find((f) => f.id === id && f.kind === kind)?.stack ?? FONT_CHOICES.find((f) => f.kind === kind)!.stack;

/** every CSS custom property the brand theme sets */
/** A status colour (ok, warn) as base, soft fill, line and ink, the ink readable on both the soft fill and cards. */
function statusTokens(name: string, base: string, paper: string, card: string, dark: boolean): Record<string, string> {
  const soft = mix(base, paper, dark ? 0.84 : 0.88);
  const ink = fixContrast(fixContrast(mix(base, dark ? "#ffffff" : "#000000", 0.35), soft, 4.5), card, 4.5);
  return {
    [`--${name}`]: base,
    [`--${name}-soft`]: soft,
    [`--${name}-line`]: mix(base, paper, dark ? 0.6 : 0.65),
    [`--${name}-ink`]: ink,
  };
}

export function deriveTokens(look: BrandLook): DerivedLook {
  const adjusted: string[] = [];
  const dark = look.base === "dark";
  const paper = look.surface;
  const card = dark ? mix(paper, "#ffffff", 0.035) : mix(paper, "#ffffff", 0.6);
  const ink = fixContrast(look.ink, paper, 7);
  if (ink !== look.ink) adjusted.push("The text colour was made darker or lighter so it's easy to read.");
  const goldText = fixContrast(look.accent, dark ? card : paper, 4.5);
  if (goldText !== look.accent) adjusted.push("Small text in the accent colour uses a stronger shade so it stays readable.");
  const deep = look.deep;
  const onDeep = textOn(deep);
  const onAccent = textOn(look.accent);
  const heading = font(look.headingFont, "heading");
  const script = look.scriptFont === "none" ? heading : font(look.scriptFont, "script");
  const [r1, r2, r3] = RADII[look.radius];
  const compact = look.density === "compact";
  const tokens: Record<string, string> = {
    "--paper": paper,
    "--paper-2": dark ? mix(paper, "#ffffff", 0.06) : mix(paper, ink, 0.04),
    "--card": card,
    "--ink": ink,
    "--ink-2": fixContrast(mix(ink, paper, 0.3), paper, 4.5),
    "--stone": fixContrast(mix(ink, paper, 0.48), paper, 3),
    "--taupe": mix(look.accent, paper, 0.55),
    "--line": mix(ink, paper, dark ? 0.84 : 0.88),
    "--gold": look.accent,
    "--gold-text": goldText,
    "--gold-light": mix(look.accent, "#ffffff", 0.35),
    "--gold-soft": mix(look.accent, paper, dark ? 0.84 : 0.82),
    "--gold-wash": mix(look.accent, paper, dark ? 0.92 : 0.94),
    "--espresso": deep,
    "--on-espresso": onDeep,
    "--on-accent": onAccent,
    "--danger": dark ? "#e5675a" : "#a4493d",
    "--danger-soft": dark ? mix("#e5675a", paper, 0.82) : "#fbeeec",
    "--danger-line": dark ? mix("#e5675a", paper, 0.6) : "#ecc9c3",
    "--danger-ink": dark ? "#f6b0a8" : "#7d3127",
    ...statusTokens("ok", dark ? "#8fbf87" : "#4f7a52", paper, card, dark),
    ...statusTokens("warn", dark ? "#e0a54a" : "#b7791f", paper, card, dark),
    "--primary": dark ? look.accent : deep,
    "--on-primary": dark ? onAccent : onDeep,
    "--primary-accent": dark ? onAccent : mix(look.accent, "#ffffff", 0.35),
    "--r-sm": `${r1}px`,
    "--r": `${r2}px`,
    "--r-lg": `${r3}px`,
    "--tap": compact ? "38px" : "44px",
    "--gutter": compact ? "clamp(12px, 2.4vw, 28px)" : "clamp(16px, 3vw, 40px)",
    "--serif": heading,
    "--caps": heading,
    "--script": script,
    "--sans": font(look.bodyFont, "body"),
  };
  return { tokens, adjusted };
}

/** the brand theme as CSS: colours on [data-theme="brand"], fonts only while the Classic font mode is on */
export function lookCss(look: BrandLook): string {
  const { tokens } = deriveTokens(look);
  const fonts = new Set(["--serif", "--caps", "--script", "--sans"]);
  const decl = (pick: (k: string) => boolean) => Object.entries(tokens).filter(([k]) => pick(k)).map(([k, v]) => `${k}:${v}`).join(";");
  return `:root[data-theme="brand"]{${decl((k) => !fonts.has(k))};color-scheme:${look.base}}`
    + `:root[data-theme="brand"][data-font="classic"]{${decl((k) => fonts.has(k))}}`;
}

/** a saved or imported look, checked field by field; null when it can't be used */
export function validateLook(x: unknown): BrandLook | null {
  if (!x || typeof x !== "object") return null;
  const l = x as Record<string, unknown>;
  const has = (id: unknown, kind: FontChoice["kind"]) => typeof id === "string" && FONT_CHOICES.some((f) => f.id === id && f.kind === kind);
  if (l.base !== "light" && l.base !== "dark") return null;
  if (![l.accent, l.surface, l.ink, l.deep].every(isHex)) return null;
  if (!has(l.headingFont, "heading") || !has(l.bodyFont, "body") || !has(l.scriptFont, "script")) return null;
  if (l.radius !== "sharp" && l.radius !== "soft" && l.radius !== "round") return null;
  if (l.density !== "compact" && l.density !== "comfortable") return null;
  return {
    base: l.base, accent: (l.accent as string).toLowerCase(), surface: (l.surface as string).toLowerCase(), ink: (l.ink as string).toLowerCase(), deep: (l.deep as string).toLowerCase(),
    headingFont: l.headingFont as string, bodyFont: l.bodyFont as string, scriptFont: l.scriptFont as string, radius: l.radius, density: l.density,
  };
}
