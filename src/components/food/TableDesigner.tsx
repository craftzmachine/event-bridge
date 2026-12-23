import type { ReactNode } from "react";
import { chip, Row, Swatches } from "../layout/Decor3DPanel";
import { CHAIRS, FLOORS, FLOWERS, MOODS } from "../../lib/decor3d";
import { CLOTHS, LOOKS, lookOf, NAME_MAX, RUNNERS, seatCount, TABLE_SEATS_MAX, withSeats, type TableDesign } from "../../lib/foodSeating";
import SeatTable from "./SeatTable";

function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: { id: T; label: string }[]; value: T | undefined; onPick: (v: T) => void }) {
  return (
    <Row label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} className={chip(value === o.id)} onClick={() => onPick(o.id)}>{o.label}</button>
      ))}
    </Row>
  );
}

function Colour({ label, value, options, onPick }: { label: string; value: string; options: string[]; onPick: (v: string) => void }) {
  return (
    <div className="flex items-end gap-2">
      <Swatches label={label} value={value} options={options} onPick={onPick} />
      <input type="color" value={value} onChange={(e) => onPick(e.target.value)} aria-label={`${label}: any colour`} title="Any colour" className="h-7 w-9 flex-none cursor-pointer rounded-sm border border-solid border-line bg-card p-0.5" />
    </div>
  );
}

/** Food Seating's table designer: seats, looks and colours beside the table, which follows every change. */
export default function TableDesigner({ design, onChange, children }: { design: TableDesign; onChange: (d: TableDesign) => void; children?: ReactNode }) {
  const set = (patch: Partial<TableDesign>) => onChange({ ...design, ...patch });
  const n = seatCount(design);
  const least = design.ends ? 4 : 2;
  return (
    <div className="ft-designer">
      <div className="ft-designer-controls">
        <label className="field">
          <span>Name (the client's heading)</span>
          <input value={design.name} maxLength={NAME_MAX} placeholder="e.g. Haldi lunch" onChange={(e) => set({ name: e.target.value })} />
        </label>
        <Row label="Seats">
          <button type="button" className={chip(false)} aria-label="Two fewer seats" disabled={n <= least} onClick={() => onChange(withSeats(design, n - 2))}>−</button>
          <output className="min-w-9 self-center text-center text-base text-ink" aria-live="polite">{n}</output>
          <button type="button" className={chip(false)} aria-label="Two more seats" disabled={n >= TABLE_SEATS_MAX} onClick={() => onChange(withSeats(design, n + 2))}>+</button>
          {[10, 20, 30, 40, 60].map((x) => (
            <button key={x} type="button" aria-pressed={n === x} className={chip(n === x)} onClick={() => onChange(withSeats(design, x))}>{x}</button>
          ))}
        </Row>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
          {/* the total stays the same: the end chairs come from the sides */}
          <input type="checkbox" checked={design.ends} onChange={(e) => onChange(withSeats({ ...design, ends: e.target.checked }, n))} />
          A chair at each end
        </label>
        <Choice label="Looks" options={LOOKS} value={lookOf(design)} onPick={(id) => set(LOOKS.find((l) => l.id === id)!.style)} />
        <Colour label="Tablecloth" value={design.linen} options={CLOTHS} onPick={(linen) => set({ linen })} />
        <Colour label="Runner" value={design.runner} options={RUNNERS} onPick={(runner) => set({ runner })} />
        <Choice label="Flowers" options={FLOWERS} value={design.flowers} onPick={(flowers) => set({ flowers })} />
        <Choice label="Chairs" options={CHAIRS} value={design.chair} onPick={(chair) => set({ chair })} />
        <Choice label="Floor (in 3D)" options={FLOORS} value={design.floor} onPick={(floor) => set({ floor })} />
        <Choice label="Light (in 3D)" options={MOODS} value={design.mood} onPick={(mood) => set({ mood })} />
        {children}
      </div>
      <div className="ft">
        <SeatTable design={design} seats={{}} plain save />
      </div>
    </div>
  );
}
