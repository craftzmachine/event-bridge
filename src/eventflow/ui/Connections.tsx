// The lines between connected steps, drawn behind the cards. Positions are measured from the cards themselves, so
// they follow any layout; the line being drawn from a card's connector goes to the pointer.
import { useCallback, useEffect, useId, useLayoutEffect, useState, type RefObject } from "react";
import type { StepView } from "../core/types";

export interface Draft {
  from: string;
  /** pointer, in the lanes' own coordinates */
  x: number;
  y: number;
}
interface Line {
  key: string;
  d: string;
  met: boolean;
  lit: boolean;
}
interface Box {
  l: number;
  r: number;
  cy: number;
}

function route(a: Box, b: Box): string {
  // the next column (or further right): out of the right side, into the left
  if (b.l >= a.r) {
    const k = Math.max(18, (b.l - a.r) / 2);
    return `M${a.r} ${a.cy} C${a.r + k} ${a.cy} ${b.l - k} ${b.cy} ${b.l - 3} ${b.cy}`;
  }
  // a column to the left
  if (b.r <= a.l) {
    const k = Math.max(18, (a.l - b.r) / 2);
    return `M${a.l} ${a.cy} C${a.l - k} ${a.cy} ${b.r + k} ${b.cy} ${b.r + 3} ${b.cy}`;
  }
  // the same column: a loop on the right
  return `M${a.r} ${a.cy} C${a.r + 24} ${a.cy} ${b.r + 24} ${b.cy} ${b.r + 3} ${b.cy}`;
}

export default function Connections({ lanes, steps, lit, draft }: { lanes: RefObject<HTMLDivElement>; steps: StepView[]; lit: string | null; draft: Draft | null }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [pull, setPull] = useState("");
  const id = useId().replace(/:/g, "");

  const measure = useCallback(() => {
    const root = lanes.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const boxes = new Map<string, Box>();
    root.querySelectorAll<HTMLElement>("[data-ef-card]").forEach((el) => {
      const r = el.getBoundingClientRect();
      boxes.set(el.dataset.efCard!, { l: r.left - o.left, r: r.right - o.left, cy: r.top - o.top + r.height / 2 });
    });
    const next = steps.flatMap((s) =>
      (s.after ?? []).flatMap((from) => {
        const a = boxes.get(from);
        const b = boxes.get(s.id);
        return a && b ? [{ key: `${from}>${s.id}`, d: route(a, b), met: !s.waitsFor.some((w) => w.id === from), lit: lit === from || lit === s.id }] : [];
      }),
    );
    setLines((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));
    const a = draft && boxes.get(draft.from);
    setPull(a ? `M${a.r} ${a.cy} C${a.r + 30} ${a.cy} ${draft.x - 30} ${draft.y} ${draft.x} ${draft.y}` : "");
  }, [lanes, steps, lit, draft]);

  useLayoutEffect(measure);
  useEffect(() => {
    if (!lanes.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(lanes.current);
    return () => ro.disconnect();
  }, [lanes, measure]);

  return (
    <svg className="ef-links" aria-hidden="true">
      <defs>
        <marker id={`${id}a`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1l5 3-5 3" className="ef-links-head" />
        </marker>
      </defs>
      {lines.map((l) => (
        <path key={l.key} d={l.d} className={`${l.met ? "is-met" : ""}${l.lit ? " is-lit" : ""}`} markerEnd={`url(#${id}a)`} />
      ))}
      {pull && <path d={pull} className="is-draft" />}
    </svg>
  );
}
