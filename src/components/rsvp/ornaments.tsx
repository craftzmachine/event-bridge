// Drawn ornaments for the RSVP invitation designs: a Kerala kasavu band, floral corners, a temple arch with lamps,
// and minimal rules. Inline SVG in the theme's colours (CSS variables), so they follow the invitation's page theme.
import type { InviteDesign } from "../../types";

const GOLD = "var(--gold)";
const SOFT = "var(--gold-soft)";

/** a woven gold band: two rules with a row of small diamonds between them */
function KasavuBand({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 400 28" className="inv-band" preserveAspectRatio="none" aria-hidden="true" style={flip ? { transform: "scaleY(-1)" } : undefined}>
      <rect x="0" y="2" width="400" height="3" fill={GOLD} />
      <rect x="0" y="23" width="400" height="1.5" fill={GOLD} />
      {Array.from({ length: 40 }, (_, i) => (
        <path key={i} d={`M${i * 10 + 5} 9 l4 5 -4 5 -4 -5z`} fill={i % 2 ? SOFT : GOLD} />
      ))}
    </svg>
  );
}

/** a spray of five-petal flowers and leaves for a corner */
function FloralCorner({ className }: { className: string }) {
  const flower = (cx: number, cy: number, r: number, k: number) => (
    <g key={k}>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return <ellipse key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} rx={r * 0.9} ry={r * 0.6} transform={`rotate(${(a * 180) / Math.PI} ${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r})`} fill={SOFT} stroke={GOLD} strokeWidth="0.8" />;
      })}
      <circle cx={cx} cy={cy} r={r * 0.55} fill={GOLD} />
    </g>
  );
  return (
    <svg viewBox="0 0 120 120" className={`inv-corner ${className}`} aria-hidden="true">
      <path d="M4 110 C 30 80, 50 60, 100 8" fill="none" stroke={GOLD} strokeWidth="1.4" />
      {[[30, 76, -40], [52, 52, -30], [74, 32, -50]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="10" ry="4" transform={`rotate(${r} ${x} ${y})`} fill="none" stroke={GOLD} strokeWidth="1" />
      ))}
      {flower(18, 96, 9, 1)}
      {flower(60, 46, 7, 2)}
      {flower(96, 14, 8, 3)}
    </svg>
  );
}

/** a temple gopuram-like arch over the names, with a lamp at each side */
function TempleArch() {
  return (
    <svg viewBox="0 0 400 120" className="inv-arch" aria-hidden="true">
      <path d="M40 118 V70 Q40 20 200 8 Q360 20 360 70 V118" fill="none" stroke={GOLD} strokeWidth="2.5" />
      <path d="M58 118 V74 Q58 34 200 24 Q342 34 342 74 V118" fill="none" stroke={GOLD} strokeWidth="1" />
      <path d="M188 8 l12 -8 12 8z" fill={GOLD} />
      {[24, 376].map((x) => (
        <g key={x}>
          <path d={`M${x - 10} 118 h20 l-4 -6 h-12z`} fill={GOLD} />
          <rect x={x - 1.5} y="86" width="3" height="26" fill={GOLD} />
          <path d={`M${x - 9} 86 q9 6 18 0z`} fill={GOLD} />
          <path d={`M${x} 70 q5 8 0 14 q-5 -6 0 -14z`} fill="var(--gold-text)" opacity="0.85" />
        </g>
      ))}
    </svg>
  );
}

function MinimalRule() {
  return (
    <svg viewBox="0 0 400 12" className="inv-rule" aria-hidden="true">
      <line x1="60" y1="6" x2="180" y2="6" stroke={GOLD} strokeWidth="1" />
      <circle cx="200" cy="6" r="3.5" fill="none" stroke={GOLD} strokeWidth="1" />
      <line x1="220" y1="6" x2="340" y2="6" stroke={GOLD} strokeWidth="1" />
    </svg>
  );
}

/** what goes above the names */
export function OrnamentTop({ design }: { design: InviteDesign }) {
  if (design === "kasavu") return <KasavuBand />;
  if (design === "temple") return <TempleArch />;
  if (design === "floral") return <><FloralCorner className="is-tl" /><FloralCorner className="is-tr" /></>;
  return <MinimalRule />;
}

/** what closes the invitation */
export function OrnamentBottom({ design }: { design: InviteDesign }) {
  if (design === "kasavu") return <KasavuBand flip />;
  if (design === "floral") return <><FloralCorner className="is-bl" /><FloralCorner className="is-br" /></>;
  return <MinimalRule />;
}

/** a small divider between sections */
export function Divider({ design }: { design: InviteDesign }) {
  return (
    <svg viewBox="0 0 120 12" className="inv-divider" aria-hidden="true">
      <line x1="0" y1="6" x2="48" y2="6" stroke={GOLD} strokeWidth="0.8" />
      {design === "floral" ? <circle cx="60" cy="6" r="4" fill={SOFT} stroke={GOLD} strokeWidth="0.8" /> : <path d="M60 1 l5 5 -5 5 -5 -5z" fill={GOLD} />}
      <line x1="72" y1="6" x2="120" y2="6" stroke={GOLD} strokeWidth="0.8" />
    </svg>
  );
}
