import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { NAME_MAX, seatsOf, type Seat, type TableDesign } from "../../lib/foodSeating";
import { CHAIRS, FLOWERS } from "../../lib/decor3d";
import type { SeatTableProps } from "./SeatTable";

/**
 * The long table, seen from above and in its design's colours: chairs, place settings, a runner with flowers and candles, and a name
 * plate beside every chair. With onName the plates are text boxes; without it they're read-only; `plain` has none.
 *
 * Seats are PITCH apart along the table. The plates sit in a grid of the same pitch (half a pitch, the seats of a
 * side, half a pitch), so they line up with the drawing at any size. In a narrow space the table stands upright: the same
 * drawing with x and y swapped, slimmer, so the names get the room.
 */
const PITCH = 100;
/** how far a chair stands out from the table */
const CHAIR = 60;
const seatX = (i: number) => PITCH * (i + 1);
/** narrower than this, the table stands upright: a name plate needs about 56 px, and a phone always gets it upright */
const uprightBelow = (d: Pick<TableDesign, "side" | "ends">) => Math.max(640, (d.side + 1) * 56 + (d.ends ? 260 : 0));

/** the design as the drawing's colours; the original wooden chair and blush flowers are the tokens' own */
function colours(d: TableDesign): CSSProperties {
  const chair = d.chair === "crossback" ? undefined : CHAIRS.find((c) => c.id === d.chair);
  const flowers = d.flowers === "blush" ? undefined : FLOWERS.find((f) => f.id === d.flowers);
  return {
    "--ft-n": d.side,
    "--ft-cloth": d.linen,
    "--ft-runner": d.runner,
    "--ft-runner-edge": `color-mix(in srgb, ${d.runner} 80%, var(--ft-wood))`,
    ...(chair && { "--ft-wood": chair.frame, "--ft-pad": chair.cushion, "--ft-pad-line": chair.frame }),
    ...(flowers && { "--ft-petal": flowers.floral, "--ft-petal-2": flowers.petal }),
  } as CSSProperties;
}

export default function LongTable({ design, seats, onName, lit, plain }: SeatTableProps) {
  const root = useRef<HTMLDivElement>(null);
  const { side: per, ends } = design;
  const all = useMemo(() => seatsOf({ side: per, ends }), [per, ends]);
  const below = plain ? 0 : uprightBelow({ side: per, ends });
  const [width, setWidth] = useState(() => window.innerWidth);
  const upright = width < below;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // a found seat comes into view
  useEffect(() => {
    if (lit) root.current?.querySelector(".is-lit")?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }, [lit, upright]);

  // Enter goes to the next chair, Shift+Enter back
  const onKey = (e: KeyboardEvent<HTMLInputElement>, no: number) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const next = root.current?.querySelector<HTMLInputElement>(`[data-seat="${no + (e.shiftKey ? -1 : 1)}"]`);
    if (next) next.focus();
    else e.currentTarget.blur();
  };

  const LABEL: Record<Seat["side"], string> = { top: `Seats 1 to ${per}`, bottom: `Seats ${per + 1} to ${per * 2}, facing them`, left: "At one end", right: "At the other end" };
  const plates = (side: Seat["side"]) => (
    <ol className={`ft-names is-${side}`} aria-label={LABEL[side]}>
      {all.filter((s) => s.side === side).map((s) => {
        const name = seats[s.id] ?? "";
        return (
          <li key={s.id} className={s.id === lit ? "is-lit" : undefined}>
            {onName ? (
              <input
                className={`ft-plate ${name.trim() ? "" : "is-empty"}`}
                data-seat={s.no}
                value={name}
                maxLength={NAME_MAX}
                placeholder={`Seat ${s.no}`}
                aria-label={`Guest at seat ${s.no}`}
                title={name || undefined}
                autoComplete="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint={s.no < all.length ? "next" : "done"}
                onChange={(e) => onName(s.id, e.target.value)}
                onKeyDown={(e) => onKey(e, s.no)}
              />
            ) : (
              <span className={`ft-plate ${name ? "" : "is-empty"}`} title={name || undefined}>
                {name || `Seat ${s.no}`}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );

  return (
    <div ref={root} className={`ft-table ${upright ? "is-upright" : ""} ${ends ? "has-ends" : ""} ${plain ? "is-plain" : ""}`} style={colours(design)}>
      {!plain && plates("top")}
      {!plain && ends && plates("left")}
      <Drawing upright={upright} per={per} ends={ends} lit={lit} />
      {!plain && ends && plates("right")}
      {!plain && plates("bottom")}
    </div>
  );
}

const LEAVES = Array.from({ length: 22 }, (_, i) => ({ a: i * 16.4 + (i % 3) * 5, r: 40 + ((i * 7) % 4) * 6 }));
const BLOOMS = [
  { x: 0, y: -2, r: 14, t: "a" }, { x: -27, y: -15, r: 12, t: "b" }, { x: 25, y: -18, r: 12, t: "a" },
  { x: -23, y: 18, r: 12, t: "a" }, { x: 26, y: 15, r: 13, t: "b" }, { x: 1, y: 29, r: 11, t: "a" },
  { x: -2, y: -31, r: 11, t: "b" }, { x: -43, y: 3, r: 9, t: "a" }, { x: 44, y: -2, r: 9, t: "a" },
] as const;

/** One arrangement, drawn around 0,0 and about 60 across each way. */
function Flowers() {
  return (
    <>
      <ellipse className="ft-shade" cx={3} cy={6} rx={54} ry={46} />
      {LEAVES.map(({ a, r }, i) => (
        <g key={i} transform={`rotate(${a})`}>
          <path className="ft-stem" d={`M10 0H${r + 8}`} />
          <ellipse className={i % 2 ? "ft-leaf" : "ft-leaf is-light"} cx={r + 6} cy={0} rx={10} ry={4.4} />
          <ellipse className={i % 2 ? "ft-leaf is-light" : "ft-leaf"} cx={r - 7} cy={6} rx={9} ry={4} transform={`rotate(32 ${r - 7} 6)`} />
          <ellipse className="ft-leaf" cx={r - 7} cy={-6} rx={9} ry={4} transform={`rotate(-32 ${r - 7} -6)`} />
        </g>
      ))}
      {BLOOMS.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${i * 23})`}>
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} className={`ft-petal is-${b.t}`} cx={b.r * 0.55} cy={0} rx={b.r * 0.56} ry={b.r * 0.4} transform={`rotate(${a})`} />
          ))}
          <circle className="ft-heart" r={b.r * 0.27} />
        </g>
      ))}
    </>
  );
}

function Drawing({ upright, per, ends, lit }: { upright: boolean; per: number; ends: boolean; lit?: string }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, "");
  return useMemo(() => {
    const LENGTH = PITCH * (per + 1);
    const depth = upright ? 184 : 270;
    const across = depth + CHAIR * 2;
    const mid = across / 2;
    const plate = upright ? 23 : 28;
    const runner = depth * 0.29;
    // an arrangement at each end and about every four seats, with two candles in each gap; a tiny table gets one
    const n = LENGTH < (ends ? 500 : 350) ? 1 : Math.max(2, Math.round((LENGTH - 108) / 373) + 1);
    const first = ends ? 172 : 54; // clear of an end chair's plate
    const gap = (LENGTH - first * 2) / Math.max(1, n - 1);
    const flowers = n === 1 ? [LENGTH / 2] : Array.from({ length: n }, (_, i) => first + i * gap);
    const candles = flowers.slice(0, -1).flatMap((x) => [x + gap * 0.32, x + gap * 0.655]);
    const seat = (
      <>
        {/* the chair, partly under the table; the setting in front of it. Drawn for the top side. */}
        <g className="ft-chair">
          <rect className="ft-shade" x={-35} y={6} width={74} height={70} rx={12} />
          <rect className="ft-wood" x={-37} y={2} width={74} height={74} rx={13} />
          <rect className="ft-pad" x={-30} y={9} width={60} height={70} rx={9} />
          <path className="ft-pad-line" d="M-25 17Q0 13 25 17" />
        </g>
      </>
    );
    const setting = (
      <g transform={`translate(0 ${CHAIR + plate + 6})`}>
        <circle className="ft-shade" cx={2} cy={3} r={plate + 1} />
        <circle className="ft-china" r={plate} />
        <circle className="ft-rim" r={plate - 1.5} />
        <circle className="ft-rim is-inner" r={plate * 0.68} />
        <path className="ft-cutlery" d={`M${-plate - 8} -14v9q0 5 0 5v17M${-plate - 11.5} -14v7q0 4 3.5 4t3.5 -4v-7`} />
        <path className="ft-cutlery" d={`M${plate + 8} -15v32`} />
        <path className="ft-blade" d={`M${plate + 8} -16q5 5 3.4 17h-3.4z`} />
        <g transform={`translate(${plate + 6} ${plate + (upright ? 1 : 10)})`}>
          <circle className="ft-glass" r={upright ? 7.5 : 9.5} />
          <circle className="ft-glass is-inner" r={upright ? 4.5 : 6} />
        </g>
      </g>
    );
    const bottom = `matrix(1 0 0 -1 0 ${across})`;
    const each = (what: JSX.Element) =>
      ["", bottom].map((t, side) => (
        <g key={side} transform={t || undefined}>
          {Array.from({ length: per }, (_, i) => (
            <g key={i} transform={`translate(${seatX(i)} 0)`}>{what}</g>
          ))}
        </g>
      ));
    // the chair at each end: the same drawing turned to face along the table
    const atEnds = (what: JSX.Element) =>
      ends && (
        <>
          <g transform={`matrix(0 1 1 0 -30 0) translate(${mid} 0)`}>{what}</g>
          <g transform={`matrix(0 1 -1 0 ${LENGTH + 30} 0) translate(${mid} 0)`}>{what}</g>
        </>
      );
    const spot = lit === "l1" ? [0, mid] : lit === "r1" ? [LENGTH, mid] : lit ? [seatX(Number(lit.slice(1)) - 1), lit[0] === "t" ? 34 : across - 34] : null;
    return (
      <svg className="ft-art" viewBox={upright ? `0 0 ${across} ${LENGTH}` : `0 0 ${LENGTH} ${across}`} aria-hidden focusable="false">
        <defs>
          <radialGradient id={`${id}-glow`}>
            <stop className="ft-glow-in" offset="0" />
            <stop className="ft-glow-out" offset="1" />
          </radialGradient>
        </defs>
        {/* upright: x and y swapped, so the top side becomes the left */}
        <g transform={upright ? "matrix(0 1 1 0 0 0)" : undefined}>
          {spot && <circle className="ft-lit" cx={spot[0]} cy={spot[1]} r={62} />}
          {each(seat)}
          {atEnds(seat)}
          <rect className="ft-shade" x={34} y={CHAIR + 5} width={LENGTH - 60} height={depth + 4} rx={16} />
          <rect className="ft-cloth" x={30} y={CHAIR} width={LENGTH - 60} height={depth} rx={14} />
          <rect className="ft-hem" x={36} y={CHAIR + 6} width={LENGTH - 72} height={depth - 12} rx={9} />
          <rect className="ft-runner" x={30} y={mid - runner / 2} width={LENGTH - 60} height={runner} />
          <path className="ft-runner-edge" d={`M30 ${mid - runner / 2 + 4}H${LENGTH - 30}M30 ${mid + runner / 2 - 4}H${LENGTH - 30}`} />
          {each(setting)}
          {atEnds(setting)}
          {candles.map((x, i) => (
            <g key={x} transform={`translate(${x} ${mid})`}>
              <circle r={34} fill={`url(#${id}-glow)`} />
              <circle className="ft-votive" r={i % 2 ? 12 : 15} />
              <circle className="ft-wax" r={i % 2 ? 8.5 : 11} />
              <circle className="ft-flame" r={3.4} />
            </g>
          ))}
          {flowers.map((x, i) => (
            <g key={x} transform={`translate(${x} ${mid}) rotate(${i * 41}) scale(${upright || per < 3 ? 0.72 : 1})`}>
              <Flowers />
            </g>
          ))}
        </g>
      </svg>
    );
  }, [upright, id, per, ends, lit]);
}
