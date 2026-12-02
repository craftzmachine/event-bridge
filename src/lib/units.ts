// Lengths on floor plans are stored in metres. These turn them into what the planner reads (metres, centimetres, or
// feet and inches, the way Indian venues quote halls) and read typed lengths back. Pure, so units.test.ts checks it.

export type Unit = "m" | "ft" | "cm";

export const UNITS: { id: Unit; label: string; name: string }[] = [
  { id: "m", label: "m", name: "metres" },
  { id: "ft", label: "ft", name: "feet" },
  { id: "cm", label: "cm", name: "centimetres" },
];

const FT = 0.3048;
const IN = 0.0254;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** metres → the unit's own number (feet as a decimal) */
export const fromM = (m: number, unit: Unit) => (unit === "ft" ? m / FT : unit === "cm" ? m * 100 : m);
/** the unit's own number → metres */
export const toM = (n: number, unit: Unit) => (unit === "ft" ? n * FT : unit === "cm" ? n / 100 : n);

/** feet and whole inches: 7′ 10″, 12′, 9″ */
function feetInches(m: number): string {
  const sign = m < 0 ? "-" : "";
  let inches = Math.round(Math.abs(m) / IN);
  const ft = Math.floor(inches / 12);
  inches -= ft * 12;
  if (!ft) return `${sign}${inches}″`;
  return `${sign}${ft}′${inches ? ` ${inches}″` : ""}`;
}

/** a number without its unit: 2.4, 240, 7′ 10″ */
export function lenValue(m: number, unit: Unit): string {
  if (unit === "ft") return feetInches(m);
  if (unit === "cm") return `${Math.round(m * 100)}`;
  return `${r2(m)}`;
}

/** 2.4 m, 240 cm, 7′ 10″ */
export const fmtLen = (m: number, unit: Unit) => (unit === "ft" ? feetInches(m) : `${lenValue(m, unit)} ${unit}`);

/** 1.8 × 0.9 m, 180 × 90 cm, 5′ 11″ × 2′ 11″ */
export const fmtSize = (w: number, h: number, unit: Unit) => (unit === "ft" ? `${feetInches(w)} × ${feetInches(h)}` : `${lenValue(w, unit)} × ${lenValue(h, unit)} ${unit}`);

/** 12 m², 129 sq ft */
export const fmtArea = (m2: number, unit: Unit) => (unit === "ft" ? `${Math.round(m2 / (FT * FT))} sq ft` : `${r2(m2)} m²`);

/**
 * A typed length in metres, or null. Takes a plain number in the current unit, or any written unit whatever the current
 * one: 12'6", 12′ 6″, 12 ft 6 in, 12.5ft, 6in, 240cm, 2.4m, 2,4 (a decimal comma).
 */
export function parseLen(text: string, unit: Unit): number | null {
  const t = text.trim().toLowerCase().replace(/,/g, ".").replace(/[′’]/g, "'").replace(/[″”]/g, '"').replace(/''/g, '"');
  if (!t) return null;
  const num = "(\\d+(?:\\.\\d+)?|\\.\\d+)";
  const plain = new RegExp(`^${num}$`).exec(t);
  if (plain) return toM(Number(plain[1]), unit);
  const ftIn = new RegExp(`^(?:${num}\\s*(?:'|ft|feet|foot))?\\s*(?:${num}\\s*(?:"|in|inch|inches))?$`).exec(t);
  if (ftIn && (ftIn[1] || ftIn[2])) return (Number(ftIn[1] ?? 0) * FT) + (Number(ftIn[2] ?? 0) * IN);
  const other = new RegExp(`^${num}\\s*(cm|mm|m|metres?|meters?)$`).exec(t);
  if (other) {
    const n = Number(other[1]);
    return other[2] === "cm" ? n / 100 : other[2] === "mm" ? n / 1000 : n;
  }
  return null;
}

/**
 * Rewrites the metre sizes inside a sentence written in metres ("Ø 1.8 m", "1.8 × 0.9 m", "3 m long", "12 m²") into
 * the unit, so the counts and inventory, which build their text in metres, read in the planner's unit.
 */
export function unitText(text: string, unit: Unit): string {
  if (unit === "m") return text;
  return text
    .replace(/(\d+(?:\.\d+)?) m²/g, (_, a) => fmtArea(Number(a), unit))
    .replace(/(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) m\b(?!²)/g, (_, a, b) => fmtSize(Number(a), Number(b), unit))
    .replace(/(\d+(?:\.\d+)?) m\b(?!²)/g, (_, a) => fmtLen(Number(a), unit));
}

/** a sensible ruler step in metres for the unit at this zoom (pixels per metre): about one label every 60 px or more */
export function rulerStep(scale: number, unit: Unit): number {
  const steps = unit === "ft" ? [1, 2, 5, 10, 20, 50, 100, 200].map((n) => n * FT) : [0.5, 1, 2, 5, 10, 20, 50, 100];
  for (const s of steps) if (s * scale >= 60) return s;
  return steps[steps.length - 1];
}

/** a ruler's label at a major tick */
export const rulerLabel = (m: number, unit: Unit) => (unit === "ft" ? `${Math.round(m / FT)}` : unit === "cm" ? `${Math.round(m * 100)}` : `${Math.round(m * 10) / 10}`);
