// The freeform invitation card, drawn as one inline SVG (1000 × 1400 units). The same renderer serves the guest's
// RSVP page, the card editor and the RSVP Maker's thumbnails; text is wrapped with layoutText and the browser's own
// text measurements, so what the planner sees is what the guest gets. The PNG/PDF export draws the same card through
// src/lib/exportCard.ts.
import { useEffect, useId, useState, type PointerEvent as RPointerEvent } from "react";
import type { CardEl, InviteCard } from "../../types";
import { baselineAt, canvasFont, fillTokens, fontFamily, layoutText, photoRect, type Measure, type TokenValues } from "../../lib/inviteCard";
import { ORN_VIEW, ornamentArt } from "./cardOrnaments";

let ctx: CanvasRenderingContext2D | null = null;
/** the browser's own width for a run of text in a card font */
export const measureText: Measure = (s, font, size, weight, italic) => {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return s.length * size * 0.5;
  ctx.font = canvasFont({ font, size, weight: weight as 400, italic });
  return ctx.measureText(s).width;
};

/** re-renders once web fonts finish loading, so text wraps with the real letter widths */
export function useFontsReady() {
  const [, bump] = useState(0);
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    const on = () => bump((n) => n + 1);
    fonts.addEventListener?.("loadingdone", on);
    void fonts.ready.then(on);
    return () => fonts.removeEventListener?.("loadingdone", on);
  }, []);
}

/** the filled text and its wrapped lines; the height comes from the lines, not the stored h */
export function textLayout(el: Extract<CardEl, { t: "text" }>, tokens: TokenValues) {
  const text = fillTokens(el.text, tokens);
  return { text, ...layoutText(el, text, measureText) };
}

export default function CardSvg({ card, tokens, images, className, label = "Invitation card", textless = false, transparent = false, onElDown }: {
  card: InviteCard;
  tokens: TokenValues;
  /** image id → URL (object or data URL) */
  images: Record<string, string>;
  className?: string;
  label?: string;
  /** leave the text out (the image export draws text itself) */
  textless?: boolean;
  /** leave the background out (the image export draws the card in layers) */
  transparent?: boolean;
  /** the editor: a press on an element */
  onElDown?: (id: string, e: RPointerEvent<SVGGElement>) => void;
}) {
  useFontsReady();
  const uid = useId().replace(/[^A-Za-z0-9]/g, "");
  const bgId = `bg-${uid}`;
  return (
    <svg viewBox={`0 0 ${card.w} ${card.h}`} className={className} role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
      <defs>
        {card.bg.color2 && (
          <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={card.bg.color} />
            <stop offset="1" stopColor={card.bg.color2} />
          </linearGradient>
        )}
      </defs>
      {!transparent && <rect width={card.w} height={card.h} fill={card.bg.color2 ? `url(#${bgId})` : card.bg.color} />}
      {!transparent && card.bg.image && images[card.bg.image] && (
        <image href={images[card.bg.image]} width={card.w} height={card.h} preserveAspectRatio="xMidYMid slice" opacity={card.bg.imageOpacity ?? 1} />
      )}
      {card.els.map((el) => (el.hidden ? null : (
        <g key={el.id} data-id={el.id} transform={el.rot ? `rotate(${el.rot} ${el.x} ${el.y})` : undefined} opacity={el.opacity ?? 1}
          onPointerDown={onElDown ? (e) => onElDown(el.id, e) : undefined} style={onElDown ? { cursor: el.locked ? "default" : "move" } : undefined}>
          <Element el={el} tokens={tokens} images={images} textless={textless} uid={uid} />
        </g>
      )))}
    </svg>
  );
}

function Element({ el, tokens, images, textless, uid }: { el: CardEl; tokens: TokenValues; images: Record<string, string>; textless: boolean; uid: string }) {
  const x0 = el.x - el.w / 2;
  const y0 = el.y - el.h / 2;
  if (el.t === "text") {
    if (textless) return <rect x={x0} y={y0} width={el.w} height={el.h} fill="transparent" />;
    const { lines, lineH, height } = textLayout(el, tokens);
    const top = el.y - height / 2;
    const ax = el.align === "left" ? x0 : el.align === "right" ? x0 + el.w : el.x;
    return (
      <>
        {/* an invisible box, so a press anywhere on the text picks it */}
        <rect x={x0} y={top} width={el.w} height={Math.max(height, 10)} fill="transparent" />
        <text x={ax} textAnchor={el.align === "left" ? "start" : el.align === "right" ? "end" : "middle"} fontFamily={fontFamily(el.font)} fontSize={el.size}
          fontWeight={el.weight} fontStyle={el.italic ? "italic" : undefined} fill={el.color} letterSpacing={el.spacing || undefined} style={{ whiteSpace: "pre" }}>
          {lines.map((l, i) => <tspan key={i} x={ax} y={top + baselineAt(i, lineH, el.size)}>{l.text}</tspan>)}
        </text>
      </>
    );
  }
  if (el.t === "image") {
    const url = images[el.src];
    const clip = `clip-${uid}-${el.id}`;
    return (
      <>
        <defs>
          <clipPath id={clip}>
            <MaskShape el={el} />
          </clipPath>
        </defs>
        {url ? (
          photoRect(el) ? (
            <g clipPath={`url(#${clip})`}>
              <image href={url} x={photoRect(el)!.x} y={photoRect(el)!.y} width={photoRect(el)!.w} height={photoRect(el)!.h} preserveAspectRatio="none" />
            </g>
          ) : (
            <image href={url} x={x0} y={y0} width={el.w} height={el.h} preserveAspectRatio={el.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice"} clipPath={`url(#${clip})`} />
          )
        ) : (
          <g clipPath={`url(#${clip})`}>
            <rect x={x0} y={y0} width={el.w} height={el.h} fill="#e9e2d6" />
            <text x={el.x} y={el.y} textAnchor="middle" fontFamily="Inter, sans-serif" fontSize={Math.min(28, el.w / 10)} fill="#8a7a62">Photo not on this device</text>
          </g>
        )}
      </>
    );
  }
  if (el.t === "shape") {
    const fill = el.fill ?? "none";
    const stroke = el.stroke;
    const sw = stroke ? el.strokeW ?? 2 : 0;
    if (el.shape === "circle") return <ellipse cx={el.x} cy={el.y} rx={el.w / 2} ry={el.h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    const d = outlinePath(el.shape, x0, y0, el.w, el.h);
    if (d) return <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
    return <rect x={x0} y={y0} width={el.w} height={el.h} rx={el.shape === "rect" ? el.radius ?? 0 : el.h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }
  const v = ORN_VIEW[el.orn];
  return (
    <>
      <rect x={x0} y={y0} width={el.w} height={el.h} fill="transparent" />
      <svg x={x0} y={y0} width={el.w} height={el.h} viewBox={v.vb} preserveAspectRatio={v.stretch ? "none" : "xMidYMid meet"} overflow="visible">
        {ornamentArt(el.orn, el.color, el.color2 ?? el.color)}
      </svg>
    </>
  );
}

/** an arch: straight sides and a round top */
export const archPath = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(w / 2, h);
  return `M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z`;
};

/** the outline of the path-drawn shapes and photo masks, in the box (x, y, w, h); null for boxes, circles and lines */
export function outlinePath(kind: string, x: number, y: number, w: number, h: number): string | null {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (kind) {
    case "arch":
      return archPath(x, y, w, h);
    case "diamond":
      return `M${cx} ${y} L${x + w} ${cy} L${cx} ${y + h} L${x} ${cy} Z`;
    case "hexagon":
      return `M${x + w * 0.25} ${y} H${x + w * 0.75} L${x + w} ${cy} L${x + w * 0.75} ${y + h} H${x + w * 0.25} L${x} ${cy} Z`;
    case "heart":
      return `M${cx} ${y + h} C${x + w * 0.2} ${y + h * 0.72}, ${x} ${y + h * 0.5}, ${x} ${y + h * 0.28} C${x} ${y + h * 0.08}, ${x + w * 0.2} ${y}, ${x + w * 0.3} ${y} C${x + w * 0.4} ${y}, ${cx} ${y + h * 0.08}, ${cx} ${y + h * 0.22} C${cx} ${y + h * 0.08}, ${x + w * 0.6} ${y}, ${x + w * 0.7} ${y} C${x + w * 0.8} ${y}, ${x + w} ${y + h * 0.08}, ${x + w} ${y + h * 0.28} C${x + w} ${y + h * 0.5}, ${x + w * 0.8} ${y + h * 0.72}, ${cx} ${y + h} Z`;
    case "star": {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 ? 0.4 : 1;
        return `${(cx + Math.cos(a) * r * w / 2).toFixed(1)} ${(cy + Math.sin(a) * r * h / 2 + h * 0.05).toFixed(1)}`;
      });
      return `M${pts.join(" L")} Z`;
    }
    default:
      return null;
  }
}

function MaskShape({ el }: { el: Extract<CardEl, { t: "image" }> }) {
  const x0 = el.x - el.w / 2;
  const y0 = el.y - el.h / 2;
  if (el.mask === "circle") return <ellipse cx={el.x} cy={el.y} rx={el.w / 2} ry={el.h / 2} />;
  const d = outlinePath(el.mask, x0, y0, el.w, el.h);
  if (d) return <path d={d} />;
  return <rect x={x0} y={y0} width={el.w} height={el.h} rx={el.mask === "round" ? Math.min(el.w, el.h) * 0.08 : 0} />;
}
