import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { NAME_MAX, PER_SIDE, SEATS, type Seat, type Seats } from "../../lib/foodSeating";

/**
 * The long table for thirty, seen from above: chairs, place settings, a runner with flowers and candles, and a name
 * plate beside every chair. With onName the plates are text boxes; without it they're read-only.
 *
 * Seats are PITCH apart along the table. The plates sit in a grid of the same pitch (half a pitch, fifteen seats,
 * half a pitch), so they line up with the drawing at any size. In a narrow space the table stands upright: the same
 * drawing with x and y swapped, slimmer, so the names get the room.
 */
const PITCH = 100;
const LENGTH = PITCH * (PER_SIDE + 1);
/** how far a chair stands out from the table */
const CHAIR = 60;
/** narrower than this, the table stands upright */
const UPRIGHT_BELOW = 900;
const seatX = (i: number) => PITCH * (i + 1);

interface Props {
  seats: Seats;
  /** called as a name is typed; leave out for a read-only table */
  onName?: (seatId: string, name: string) => void;
}

export default function LongTable({ seats, onName }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [upright, setUpright] = useState(() => window.innerWidth < UPRIGHT_BELOW);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setUpright(e.contentRect.width < UPRIGHT_BELOW));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Enter goes to the next chair, Shift+Enter back
  const onKey = (e: KeyboardEvent<HTMLInputElement>, no: number) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const next = root.current?.querySelector<HTMLInputElement>(`[data-seat="${no + (e.shiftKey ? -1 : 1)}"]`);
    if (next) next.focus();
    else e.currentTarget.blur();
  };

  const plates = (side: Seat["side"]) => (
    <ol className={`ft-names is-${side}`} aria-label={side === "top" ? "Seats 1 to 15" : "Seats 16 to 30, facing them"}>
      {SEATS.filter((s) => s.side === side).map((s) => {
        const name = seats[s.id] ?? "";
        return (
          <li key={s.id}>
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
                enterKeyHint={s.no < SEATS.length ? "next" : "done"}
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
    <div ref={root} className={`ft-table ${upright ? "is-upright" : ""}`}>
      {plates("top")}
      <Drawing upright={upright} />
      {plates("bottom")}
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

function Drawing({ upright }: { upright: boolean }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, "");
  return useMemo(() => {
    const depth = upright ? 184 : 270;
    const across = depth + CHAIR * 2;
    const mid = across / 2;
    const plate = upright ? 23 : 28;
    const runner = depth * 0.29;
    const flowers = [54, 427, 800, 1173, 1546];
    const candles = [170, 295, 545, 675, 925, 1055, 1305, 1430];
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
          {Array.from({ length: PER_SIDE }, (_, i) => (
            <g key={i} transform={`translate(${seatX(i)} 0)`}>{what}</g>
          ))}
        </g>
      ));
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
          {each(seat)}
          <rect className="ft-shade" x={34} y={CHAIR + 5} width={LENGTH - 60} height={depth + 4} rx={16} />
          <rect className="ft-cloth" x={30} y={CHAIR} width={LENGTH - 60} height={depth} rx={14} />
          <rect className="ft-hem" x={36} y={CHAIR + 6} width={LENGTH - 72} height={depth - 12} rx={9} />
          <rect className="ft-runner" x={30} y={mid - runner / 2} width={LENGTH - 60} height={runner} />
          <path className="ft-runner-edge" d={`M30 ${mid - runner / 2 + 4}H${LENGTH - 30}M30 ${mid + runner / 2 - 4}H${LENGTH - 30}`} />
          {each(setting)}
          {candles.map((x, i) => (
            <g key={x} transform={`translate(${x} ${mid})`}>
              <circle r={34} fill={`url(#${id}-glow)`} />
              <circle className="ft-votive" r={i % 2 ? 12 : 15} />
              <circle className="ft-wax" r={i % 2 ? 8.5 : 11} />
              <circle className="ft-flame" r={3.4} />
            </g>
          ))}
          {flowers.map((x, i) => (
            <g key={x} transform={`translate(${x} ${mid}) rotate(${i * 41}) scale(${upright ? 0.72 : 1})`}>
              <Flowers />
            </g>
          ))}
        </g>
      </svg>
    );
  }, [upright, id]);
}
