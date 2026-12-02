// "✨ Auto-layout": choose a style, the guests and a table size, see what fits, and apply it as one undoable change.
// The stage, mandap, dance floor, bars and the rest stay where they are; the tables are laid out again.
import { useMemo, useState } from "react";
import type { VenueLayout } from "../../types";
import { AUTO_STYLES, DEFAULT_TABLE, autoLayout, type AutoStyle } from "../../lib/autoLayout";
import { SIZE_PRESETS, isTable } from "../../lib/layout";
import NumInput from "./NumInput";
import LenInput from "./LenInput";
import { usePlanView } from "./planView";

export default function AutoLayoutDialog({ layout, guests: start, onApply, onClose }: { layout: VenueLayout; guests: number; onApply: (l: VenueLayout, note: string) => void; onClose: () => void }) {
  const [{ units }] = usePlanView();
  const [style, setStyle] = useState<AutoStyle>("rounds");
  const [guests, setGuests] = useState(start);
  const [size, setSize] = useState(0);
  const [aisle, setAisle] = useState(1.5);
  const kind = DEFAULT_TABLE[style].kind;
  const sizes = style === "sadya" ? [] : (SIZE_PRESETS[kind] ?? []).filter((s) => s.seats);
  // the preset's seating sides too (a square table seats all round)
  const table = sizes[size] && sizes[size].seats ? { w: sizes[size].w, h: sizes[size].h, seats: sizes[size].seats!, ...(sizes[size].sides ? { sides: sizes[size].sides } : {}) } : undefined;
  const r = useMemo(() => autoLayout(layout, { style, guests, ...(table ? { table } : {}), aisle }), [layout, style, guests, table?.w, table?.h, table?.seats, table?.sides, aisle]);
  const replaced = layout.items.filter(isTable).length;
  const unit = style === "rows" ? "rows" : "tables";

  return (
    <div data-plan-menu role="dialog" aria-label="Auto-layout" className="absolute left-1/2 top-16 z-40 grid w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 gap-3 rounded-lg border border-solid border-line bg-card p-4">
      <h3 className="m-0 font-serif text-xl text-ink">✨ Auto-layout</h3>
      <p className="m-0 text-xs text-ink-2">Lays out the tables for your guests with room to walk, space in front of the stage and a clear entrance. Everything else stays where it is.</p>
      <div className="grid grid-cols-2 gap-1.5">
        {AUTO_STYLES.map((s) => (
          <button key={s.id} type="button" aria-pressed={style === s.id} onClick={() => { setStyle(s.id); setSize(0); }}
            className={`rounded-sm border border-solid px-2 py-1.5 text-left text-xs ${style === s.id ? "border-gold bg-gold-soft text-ink" : "border-line bg-paper text-ink-2"}`}>
            <strong className="block font-medium text-ink">{s.label}</strong>
            {s.hint}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="field w-24">
          <span>Guests</span>
          <NumInput whole min={1} max={3000} value={guests} onChange={setGuests} />
        </label>
        {sizes.length > 0 && (
          <label className="field">
            <span>{style === "rows" ? "Row" : "Table"}</span>
            <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
              {sizes.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
            </select>
          </label>
        )}
        {style === "rows" && (
          <label className="field w-28">
            <span>Centre aisle ({units})</span>
            <LenInput min={1} max={4} value={aisle} onChange={setAisle} />
          </label>
        )}
      </div>
      <p className={`m-0 rounded-sm px-2 py-1.5 text-sm ${r.short ? "bg-danger-soft text-danger-ink" : "bg-gold-wash text-ink"}`} role="status">
        {r.tables} {unit} · {r.seats} seats · {r.short ? `${r.short} guests don't fit: try ${style === "rounds" ? "long tables or bigger tables" : "another style"}, or make the room bigger` : "everyone fits"}
      </p>
      {replaced > 0 && <p className="m-0 text-xs text-stone">Replaces the {replaced} tables and rows in the plan. Undo brings them back.</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary btn-sm" disabled={!r.tables} onClick={() => onApply(r.layout, `${r.tables} ${unit} laid out · ${r.seats} seats${r.short ? ` · ${r.short} guests don't fit` : ""}.`)}>Apply</button>
      </div>
    </div>
  );
}
