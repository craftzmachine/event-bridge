// The ornaments the card editor places: drawn in their own viewBox with the element's two colours, so they print
// the same everywhere (the guest page, the editor, the PNG and PDF). Bands, dividers and frames stretch to their box;
// the rest keep their shape.
import type { ReactNode } from "react";
import type { CardOrnament } from "../../types";

export const ORN_VIEW: Record<CardOrnament, { vb: string; stretch: boolean }> = {
  kasavu: { vb: "0 0 400 28", stretch: true },
  floral: { vb: "0 0 120 120", stretch: false },
  temple: { vb: "0 0 400 120", stretch: false },
  lamp: { vb: "0 0 60 120", stretch: false },
  divider: { vb: "0 0 120 12", stretch: true },
  mandala: { vb: "0 0 200 200", stretch: false },
  leaves: { vb: "0 0 200 60", stretch: false },
  frame: { vb: "0 0 100 140", stretch: true },
};

/** the ornament's drawing, in its viewBox, in colour `a` (lines and fills) and `b` (soft fills, flames) */
export function ornamentArt(orn: CardOrnament, a: string, b: string): ReactNode {
  switch (orn) {
    case "kasavu":
      return (
        <>
          <rect x="0" y="2" width="400" height="3" fill={a} />
          <rect x="0" y="23" width="400" height="1.5" fill={a} />
          {Array.from({ length: 40 }, (_, i) => <path key={i} d={`M${i * 10 + 5} 9 l4 5 -4 5 -4 -5z`} fill={i % 2 ? b : a} />)}
        </>
      );
    case "floral": {
      const flower = (cx: number, cy: number, r: number, k: number) => (
        <g key={k}>
          {Array.from({ length: 5 }, (_, i) => {
            const t = (i / 5) * Math.PI * 2;
            const px = cx + Math.cos(t) * r;
            const py = cy + Math.sin(t) * r;
            return <ellipse key={i} cx={px} cy={py} rx={r * 0.9} ry={r * 0.6} transform={`rotate(${(t * 180) / Math.PI} ${px} ${py})`} fill={b} stroke={a} strokeWidth="0.8" />;
          })}
          <circle cx={cx} cy={cy} r={r * 0.55} fill={a} />
        </g>
      );
      // a spray tucked into the top-left corner; rotate the element for the other corners
      return (
        <>
          <path d="M8 112 C 20 70, 50 30, 112 8" fill="none" stroke={a} strokeWidth="1.4" />
          {[[26, 76, -50], [44, 50, -40], [70, 30, -30]].map(([x, y, r], i) => (
            <ellipse key={i} cx={x} cy={y} rx="10" ry="4" transform={`rotate(${r} ${x} ${y})`} fill="none" stroke={a} strokeWidth="1" />
          ))}
          {flower(16, 16, 11, 1)}
          {flower(44, 22, 7, 2)}
          {flower(20, 46, 7, 3)}
        </>
      );
    }
    case "temple":
      return (
        <>
          <path d="M40 118 V70 Q40 20 200 8 Q360 20 360 70 V118" fill="none" stroke={a} strokeWidth="2.5" />
          <path d="M58 118 V74 Q58 34 200 24 Q342 34 342 74 V118" fill="none" stroke={a} strokeWidth="1" />
          <path d="M188 8 l12 -8 12 8z" fill={a} />
          {[24, 376].map((x) => (
            <g key={x}>
              <path d={`M${x - 10} 118 h20 l-4 -6 h-12z`} fill={a} />
              <rect x={x - 1.5} y="86" width="3" height="26" fill={a} />
              <path d={`M${x - 9} 86 q9 6 18 0z`} fill={a} />
              <path d={`M${x} 70 q5 8 0 14 q-5 -6 0 -14z`} fill={b} />
            </g>
          ))}
        </>
      );
    case "lamp":
      // a nilavilakku: flame, wick tray, stem with knots, a wide foot
      return (
        <>
          <path d="M30 6 q8 12 0 22 q-8 -10 0 -22z" fill={b} />
          <path d="M12 32 h36 l-6 8 h-24z" fill={a} />
          <rect x="27" y="40" width="6" height="50" fill={a} />
          {[52, 66, 80].map((y) => <ellipse key={y} cx="30" cy={y} rx="7" ry="3" fill={a} />)}
          <path d="M14 104 q16 -14 32 0z" fill={a} />
          <rect x="6" y="104" width="48" height="6" rx="2" fill={a} />
          <rect x="12" y="112" width="36" height="4" rx="2" fill={a} />
        </>
      );
    case "divider":
      return (
        <>
          <line x1="0" y1="6" x2="48" y2="6" stroke={a} strokeWidth="0.8" />
          <path d="M60 1 l5 5 -5 5 -5 -5z" fill={a} />
          <line x1="72" y1="6" x2="120" y2="6" stroke={a} strokeWidth="0.8" />
        </>
      );
    case "mandala":
      return (
        <g transform="translate(100 100)">
          {[90, 70, 50].map((r, k) => (
            <g key={r}>
              <circle r={r} fill="none" stroke={a} strokeWidth="1" />
              {Array.from({ length: 16 - k * 4 }, (_, i) => {
                const n = 16 - k * 4;
                const t = (i / n) * 360;
                return <ellipse key={i} cx="0" cy={-r + 8} rx="5" ry="10" transform={`rotate(${t})`} fill="none" stroke={a} strokeWidth="1" />;
              })}
            </g>
          ))}
          {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="0" cy="-18" rx="7" ry="16" transform={`rotate(${i * 45})`} fill={b} stroke={a} strokeWidth="1" />)}
          <circle r="8" fill={a} />
        </g>
      );
    case "leaves":
      return (
        <>
          <path d="M6 30 Q100 54 194 30" fill="none" stroke={a} strokeWidth="1.5" />
          {Array.from({ length: 11 }, (_, i) => {
            const x = 14 + i * 17;
            const y = 30 + Math.sin((i / 10) * Math.PI) * 11;
            const up = i % 2 === 0;
            return <ellipse key={i} cx={x} cy={y + (up ? -7 : 7)} rx="7" ry="3.5" transform={`rotate(${up ? -35 : 35} ${x} ${y + (up ? -7 : 7)})`} fill={a} />;
          })}
          {[50, 100, 150].map((x) => <circle key={x} cx={x} cy={30 + Math.sin((x / 200) * Math.PI) * 11 + 2} r="4" fill={b} />)}
        </>
      );
    case "frame":
      return (
        <>
          <rect x="3" y="3" width="94" height="134" fill="none" stroke={a} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          <rect x="6" y="6" width="88" height="128" fill="none" stroke={a} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        </>
      );
  }
}
