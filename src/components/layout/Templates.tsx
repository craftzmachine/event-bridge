// The templates gallery: every starter (and the planner's saved venue plans) with a small live drawing, sized for the
// guests. Used by the Layout tab's start screen and by "Templates" inside the editor.
import { useMemo, useState } from "react";
import type { VenueLayout } from "../../types";
import { KINDS, STARTERS, cloneItems, curvePath, drawOrder, isDining, isTable, layoutCapacity, seatPositions, starterLayout, type Starter } from "../../lib/layout";
import { removeTemplate, saveTemplate, templatesFor } from "../../state/layouts";
import { toast } from "../../lib/toast";

/** a small top-down drawing of a plan, in the theme's colours */
export function PlanThumb({ layout, title }: { layout: VenueLayout; title: string }) {
  const pad = 0.6;
  return (
    <svg viewBox={`${-pad} ${-pad} ${layout.w + pad * 2} ${layout.h + pad * 2}`} role="img" aria-label={title} className="tg-thumb" preserveAspectRatio="xMidYMid meet">
      <rect x={0} y={0} width={layout.w} height={layout.h} fill="var(--paper)" stroke="var(--ink-2)" strokeWidth={0.15} />
      {drawOrder(layout.items).filter((i) => !i.hidden && i.kind !== "label").map((it) => {
        const k = KINDS[it.kind];
        const table = isTable(it);
        const fill = it.kind === "wall" ? "var(--ink-2)" : table ? "var(--card)" : "var(--gold-soft)";
        const stroke = table ? "var(--gold)" : "var(--taupe)";
        return (
          <g key={it.id} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}>
            {/* chairs as dots, so a U or a horseshoe shows which side is seated */}
            {isDining(it) && seatPositions(it).map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={0.17} fill="var(--taupe)" />)}
            {it.kind === "curve" ? <path d={curvePath(it)} fill={fill} stroke={stroke} strokeWidth={0.12} />
              : k.round ? <ellipse rx={it.w / 2} ry={it.h / 2} fill={fill} stroke={stroke} strokeWidth={0.12} />
              : <rect x={-it.w / 2} y={-it.h / 2} width={it.w} height={it.h} rx={0.1} fill={fill} stroke={stroke} strokeWidth={0.12} />}
          </g>
        );
      })}
    </svg>
  );
}

export default function TemplateGallery({ guests, venue, onPick }: { guests: number; venue: string; onPick: (l: VenueLayout, name: string) => void }) {
  const starters = useMemo(() => STARTERS.map((s) => ({ ...s, layout: starterLayout(s.id as Starter, guests) })), [guests]);
  const [, refresh] = useState(0);
  const saved = templatesFor(venue);
  return (
    <div className="grid gap-5">
      <div className="tg-grid">
        {starters.map((s) => (
          <button key={s.id} type="button" className="tg-card" onClick={() => onPick(s.layout, s.label)}>
            <PlanThumb layout={s.layout} title={`${s.label}: preview`} />
            <span className="tg-name">{s.label}</span>
            <span className="tg-hint">{s.hint}</span>
            <span className="tg-meta">
              {s.layout.items.some(isTable)
                ? `${s.layout.items.filter(isDining).length || s.layout.items.filter(isTable).length} ${s.layout.items.some(isDining) ? "tables" : "rows"} · ${layoutCapacity(s.layout)} seats`
                : "Lounge seating, no chart"} · {s.layout.w} × {s.layout.h} m
            </span>
          </button>
        ))}
      </div>
      {saved.length > 0 && (
        <div>
          <h3 className="m-0 mb-2 text-sm font-medium text-ink-2">Saved venue plans</h3>
          <div className="tg-grid">
            {saved.map((t) => (
              <div key={t.id} className="tg-card tg-saved">
                <button type="button" className="tg-pick" onClick={() => onPick({ ...t.layout, items: cloneItems(t.layout.items) }, t.name)}>
                  <PlanThumb layout={t.layout} title={`${t.name}: preview`} />
                  <span className="tg-name">{t.name}</span>
                  <span className="tg-meta">{t.venue || "Any venue"} · {layoutCapacity(t.layout)} seats</span>
                </button>
                <button type="button" className="link-btn link-danger tg-remove" aria-label={`Delete saved plan ${t.name}`} onClick={() => { removeTemplate(t.id); refresh((n) => n + 1); toast(`Deleted the saved plan "${t.name}".`, { undo: () => { saveTemplate({ name: t.name, venue: t.venue, layout: t.layout }); refresh((n) => n + 1); } }); }}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
