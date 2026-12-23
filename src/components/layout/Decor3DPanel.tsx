// The 3D view's 🎨 Style panel: presets, mood and time of day, uplight colour, linen, chairs, flowers, drapes, carpet,
// floor, string lights, dance lights and labels. A collapsible card over the 3D canvas; the choices are the plan's own
// (VenueLayout.decor, saved through Plan3D's onDecor). Swatches show scene colours; the chrome uses theme tokens only.
import { useId, useState } from "react";
import type { Decor3D } from "../../types";
import {
  CARPETS, CHAIRS, DECOR_PRESETS, DRAPES, FLOORS, FLOWERS, LINENS, MOODS, UPLIGHTS, moodLights, moodTime, presetOf, surpriseDecor,
} from "../../lib/decor3d";

export const chip = (on: boolean) =>
  `rounded-sm border border-solid px-2.5 py-1 text-xs ${on ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink-2"}`;

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs text-stone">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function Swatches({ label, value, options, onPick }: { label: string; value: string | undefined; options: string[]; onPick: (v: string) => void }) {
  return (
    <Row label={label}>
      {options.map((c) => (
        <button key={c} type="button" aria-label={`${label} ${c}`} aria-pressed={value === c} title={c} onClick={() => onPick(c)}
          className={`size-7 cursor-pointer rounded-full border-2 border-solid p-0 ${value === c ? "border-gold" : "border-line"}`} style={{ background: c }} />
      ))}
    </Row>
  );
}

const timeName = (t: number) => (t < 0.12 ? "Sunrise" : t < 0.35 ? "Morning" : t < 0.6 ? "Midday" : t < 0.76 ? "Afternoon" : t < 0.86 ? "Sunset" : t < 0.93 ? "Dusk" : "Night");

export default function Decor3DPanel({ decor, onChange, labels, onLabels }: {
  decor: Decor3D;
  onChange: (next: Decor3D) => void;
  labels: boolean;
  onLabels: (on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const set = (patch: Decor3D) => onChange({ ...decor, ...patch });
  const preset = presetOf(decor);
  const time = decor.timeOfDay ?? moodTime(decor.mood);
  const uplight = decor.uplight ?? moodLights(decor.mood, time).uplight;
  return (
    <div className="pointer-events-auto absolute right-2 top-2 z-10 flex max-h-[calc(100%-1rem)] w-[min(320px,calc(100%-1rem))] flex-col items-end">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className="rounded-sm border border-solid border-line bg-card px-3 py-1.5 text-sm text-ink">
        🎨 Style {open ? "▴" : "▾"}
      </button>
      {open && (
        <div id={id} role="region" aria-label="3D style"
          className="mt-1.5 grid w-full gap-3 overflow-y-auto rounded-md border border-solid border-line bg-card p-3 text-ink">
          <Row label="Looks">
            {DECOR_PRESETS.map((p) => (
              <button key={p.id} type="button" aria-pressed={preset === p.id} className={chip(preset === p.id)} onClick={() => onChange({ ...p.decor })}>{p.label}</button>
            ))}
            <button type="button" className={chip(false)} onClick={() => onChange(surpriseDecor())} title="A random look from the swatches">🎲 Surprise me</button>
          </Row>
          <Row label="Mood">
            {MOODS.map((m) => (
              <button key={m.id} type="button" aria-pressed={(decor.mood ?? "golden") === m.id} className={chip((decor.mood ?? "golden") === m.id)}
                onClick={() => set({ mood: m.id, timeOfDay: undefined })}>{m.label}</button>
            ))}
          </Row>
          <label className="grid gap-1.5">
            <span className="flex justify-between text-xs text-stone"><span>Time of day</span><span className="text-ink-2">{timeName(time)}</span></span>
            <input type="range" min={0} max={100} step={1} value={Math.round(time * 100)} className="w-full accent-gold"
              onChange={(e) => set({ timeOfDay: Number(e.target.value) / 100 })} />
          </label>
          <Row label="Uplights">
            {UPLIGHTS.map((c) => (
              <button key={c} type="button" aria-label={`Uplight ${c}`} aria-pressed={uplight === c} onClick={() => set({ uplight: c })}
                className={`size-7 cursor-pointer rounded-full border-2 border-solid p-0 ${uplight === c ? "border-gold" : "border-line"}`} style={{ background: c }} />
            ))}
            <label className="flex items-center gap-1 text-xs text-ink-2" title="Any colour">
              <input type="color" value={uplight} onChange={(e) => set({ uplight: e.target.value })} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" aria-label="Uplight colour" />
            </label>
          </Row>
          <Row label="String lights">
            {(["off", "warm", "colour"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={(decor.stringLights ?? "warm") === v} className={chip((decor.stringLights ?? "warm") === v)}
                onClick={() => set({ stringLights: v })}>{v === "off" ? "Off" : v === "warm" ? "Warm" : "Colour"}</button>
            ))}
          </Row>
          <Swatches label="Table linen" value={decor.linen ?? LINENS[0]} options={LINENS} onPick={(linen) => set({ linen })} />
          <Row label="Chairs">
            {CHAIRS.map((c) => (
              <button key={c.id} type="button" aria-pressed={(decor.chair ?? "gold") === c.id} className={chip((decor.chair ?? "gold") === c.id)} onClick={() => set({ chair: c.id })}>{c.label}</button>
            ))}
          </Row>
          <Row label="Flowers">
            {FLOWERS.map((f) => (
              <button key={f.id} type="button" aria-pressed={(decor.flowers ?? "blush") === f.id} className={`${chip((decor.flowers ?? "blush") === f.id)} flex items-center gap-1.5`} onClick={() => set({ flowers: f.id })}>
                <span aria-hidden className="inline-block size-3 rounded-full" style={{ background: f.floral }} />{f.label}
              </button>
            ))}
          </Row>
          <Swatches label="Drapes" value={decor.drape ?? DRAPES[0]} options={DRAPES} onPick={(drape) => set({ drape })} />
          <Swatches label="Carpet" value={decor.carpet ?? CARPETS[0]} options={CARPETS} onPick={(carpet) => set({ carpet })} />
          <Row label="Floor">
            {FLOORS.map((f) => (
              <button key={f.id} type="button" aria-pressed={(decor.floor ?? "stone") === f.id} className={chip((decor.floor ?? "stone") === f.id)} onClick={() => set({ floor: f.id })}>{f.label}</button>
            ))}
          </Row>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!!decor.danceLights} className={chip(!!decor.danceLights)} onClick={() => set({ danceLights: !decor.danceLights })}>🪩 Dance lights</button>
            <button type="button" aria-pressed={labels} className={chip(labels)} onClick={() => onLabels(!labels)}>Labels</button>
          </div>
        </div>
      )}
    </div>
  );
}
