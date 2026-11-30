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
  lotus: { vb: "0 0 160 100", stretch: false },
  toran: { vb: "0 0 400 90", stretch: true },
  bells: { vb: "0 0 120 110", stretch: false },
  rings: { vb: "0 0 140 100", stretch: false },
  paisley: { vb: "0 0 80 120", stretch: false },
  rangoli: { vb: "0 0 200 200", stretch: false },
  corner: { vb: "0 0 100 100", stretch: false },
  sparkle: { vb: "0 0 100 100", stretch: false },
  swirl: { vb: "0 0 240 40", stretch: false },
  peacock: { vb: "0 0 60 160", stretch: false },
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
    case "lotus": {
      const petal = (rot: number, len: number, k: string, fill: string) => (
        <path key={k} d={`M80 92 C ${80 - len * 0.3} ${92 - len * 0.5}, ${80 - len * 0.14} ${92 - len * 0.9}, 80 ${92 - len} C ${80 + len * 0.14} ${92 - len * 0.9}, ${80 + len * 0.3} ${92 - len * 0.5}, 80 92Z`} transform={`rotate(${rot} 80 92)`} fill={fill} stroke={a} strokeWidth="1.2" />
      );
      return (
        <>
          {[-74, 74].map((r, i) => petal(r, 54, `o${i}`, b))}
          {[-50, 50].map((r, i) => petal(r, 68, `m${i}`, b))}
          {[-24, 24].map((r, i) => petal(r, 80, `i${i}`, b))}
          {petal(0, 88, "c", a)}
          <path d="M14 95 Q80 103 146 95" fill="none" stroke={a} strokeWidth="1.5" />
        </>
      );
    }
    case "toran": {
      // marigold strings hanging from a rope, with mango leaves between: colour a for the flowers, b for the leaves
      const ropeY = (x: number) => 6 + 20 * (x / 400) * (1 - x / 400);
      return (
        <>
          <path d="M0 6 Q200 16 400 6" fill="none" stroke={a} strokeWidth="2" />
          {Array.from({ length: 10 }, (_, i) => {
            const x = 20 + i * 40;
            const n = i % 2 ? 5 : 7;
            return (
              <g key={i}>
                {Array.from({ length: n }, (_, j) => <circle key={j} cx={x} cy={ropeY(x) + 7 + j * 9} r="5" fill={a} stroke={b} strokeWidth="0.5" />)}
                <path d={`M${x + 20} ${ropeY(x + 20) + 1} q 9 14 0 30 q -9 -16 0 -30z`} fill={b} />
              </g>
            );
          })}
        </>
      );
    }
    case "bells": {
      const bell = (cx: number, y0: number) => (
        <g key={cx}>
          <line x1={cx} y1={4 + 10 * (cx / 120) * (1 - cx / 120) * 4} x2={cx} y2={y0} stroke={a} strokeWidth="1.2" />
          <path d={`M${cx - 5} ${y0} h10 C ${cx + 5} ${y0 + 10}, ${cx + 18} ${y0 + 14}, ${cx + 20} ${y0 + 34} H ${cx - 20} C ${cx - 18} ${y0 + 14}, ${cx - 5} ${y0 + 10}, ${cx - 5} ${y0}Z`} fill={a} />
          <rect x={cx - 22} y={y0 + 34} width="44" height="4" rx="2" fill={a} />
          <circle cx={cx} cy={y0 + 43} r="4" fill={b} />
        </g>
      );
      return (
        <>
          <path d="M4 4 Q60 24 116 4" fill="none" stroke={a} strokeWidth="2" />
          {bell(22, 40)}
          {bell(98, 40)}
          {bell(60, 60)}
        </>
      );
    }
    case "rings":
      return (
        <>
          <circle cx="55" cy="62" r="32" fill="none" stroke={a} strokeWidth="6" />
          <circle cx="87" cy="62" r="32" fill="none" stroke={a} strokeWidth="6" />
          <path d="M55 12 l9 9 -9 12 -9 -12z" fill={b} stroke={a} strokeWidth="1.5" />
        </>
      );
    case "paisley": {
      const d = "M40 115 C 8 112, 4 70, 22 50 C 34 36, 56 30, 58 14 C 60 4, 48 2, 46 10 C 72 8, 76 50, 66 78 C 58 102, 52 114, 40 115Z";
      return (
        <>
          <path d={d} fill="none" stroke={a} strokeWidth="2" />
          <path d={d} transform="translate(14 30) scale(0.65)" fill={b} stroke={a} strokeWidth="1.5" />
          <circle cx="40" cy="84" r="5" fill={a} />
          {[[12, 96], [8, 74], [16, 54], [64, 96], [72, 70]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill={a} />)}
        </>
      );
    }
    case "rangoli":
      // a kolam: a dot grid looped through with lines
      return (
        <g transform="translate(100 100)">
          <circle r="90" fill="none" stroke={a} strokeWidth="1.2" />
          {[0, 45, 90, 135].map((r) => <ellipse key={r} rx="82" ry="30" transform={`rotate(${r})`} fill="none" stroke={a} strokeWidth="1.6" />)}
          {[0, 45, 90, 135].map((r) => <ellipse key={`i${r}`} rx="38" ry="13" transform={`rotate(${r})`} fill={b} stroke={a} strokeWidth="1" />)}
          {[-60, -30, 0, 30, 60].flatMap((x) => [-60, -30, 0, 30, 60].filter((y) => Math.hypot(x, y) < 80).map((y) => <circle key={`${x},${y}`} cx={x} cy={y} r="3" fill={a} />))}
          <circle r="9" fill={a} />
        </g>
      );
    case "corner":
      // tucked into the top-left corner; rotate the element for the others
      return (
        <>
          <path d="M4 96 V4 H96" fill="none" stroke={a} strokeWidth="2.4" />
          <path d="M14 96 V14 H96" fill="none" stroke={a} strokeWidth="1" />
          <path d="M14 56 A42 42 0 0 1 56 14" fill="none" stroke={b} strokeWidth="1.6" />
          <path d="M14 4 l10 10 -10 10 -10 -10z" fill={a} />
          {[36, 52, 68, 84].map((p) => (
            <g key={p}>
              <circle cx={p} cy="9" r="1.8" fill={a} />
              <circle cx="9" cy={p} r="1.8" fill={a} />
            </g>
          ))}
        </>
      );
    case "sparkle": {
      const star = (cx: number, cy: number, r: number, fill: string) => (
        <path key={`${cx}-${cy}`} d={`M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`} fill={fill} />
      );
      return (
        <>
          {star(40, 46, 34, a)}
          {star(78, 20, 14, b)}
          {star(80, 78, 10, a)}
          {star(16, 88, 7, b)}
        </>
      );
    }
    case "swirl": {
      const half = (
        <>
          <path d="M108 20 C 96 4, 72 2, 62 18 C 54 32, 34 34, 30 22 C 27 13, 39 10, 43 17" fill="none" stroke={a} strokeWidth="1.6" />
          <path d="M62 18 C 50 6, 30 10, 22 18 C 16 24, 8 22, 2 20" fill="none" stroke={a} strokeWidth="1.2" />
          <circle cx="86" cy="28" r="2.2" fill={a} />
        </>
      );
      return (
        <>
          {half}
          <g transform="translate(240 0) scale(-1 1)">{half}</g>
          <path d="M120 10 l10 10 -10 10 -10 -10z" fill={b} stroke={a} strokeWidth="1.2" />
        </>
      );
    }
    case "peacock":
      // colour a for the stem, barbs and eye, b for the eye's ring
      return (
        <>
          {Array.from({ length: 16 }, (_, i) => {
            const y = 58 + i * 6.4;
            const s = 20 - i * 0.9;
            return (
              <g key={i}>
                <line x1="30" y1={y} x2={30 - s} y2={y - 14} stroke={a} strokeWidth="0.8" />
                <line x1="30" y1={y} x2={30 + s} y2={y - 14} stroke={a} strokeWidth="0.8" />
              </g>
            );
          })}
          <path d="M30 158 Q28 100 30 40" fill="none" stroke={a} strokeWidth="1.6" />
          <ellipse cx="30" cy="34" rx="22" ry="30" fill={a} opacity="0.35" />
          <ellipse cx="30" cy="36" rx="15" ry="20" fill={b} />
          <ellipse cx="30" cy="38" rx="9" ry="12" fill={a} />
          <ellipse cx="30" cy="40" rx="4" ry="5.5" fill={b} />
        </>
      );
  }
}
