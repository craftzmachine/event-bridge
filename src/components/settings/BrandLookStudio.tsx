// Settings → Brand look: a company makes Event Bridge look like theirs. Start from a preset, then set the colours,
// fonts, corners and density; the preview beside it shows the result live (the derived tokens set on the preview
// box only), with a note whenever a colour was strengthened to stay readable.
import type { CSSProperties } from "react";
import { FONT_CHOICES, PRESETS, contrast, deriveTokens, type BrandLook } from "../../lib/brandLook";

const COLOURS: { key: "accent" | "surface" | "ink" | "deep"; label: string; hint: string }[] = [
  { key: "accent", label: "Brand colour", hint: "Rules, highlights, selected items" },
  { key: "surface", label: "Background", hint: "The page behind everything" },
  { key: "ink", label: "Text", hint: "Body text and headings" },
  { key: "deep", label: "Dark surface", hint: "Sidebar, heroes, main buttons" },
];

export default function BrandLookStudio({ look, onChange }: { look: BrandLook | null; onChange: (l: BrandLook | null) => void }) {
  const current = look ?? PRESETS[0].look;
  const { tokens, adjusted } = deriveTokens(current);
  const set = (patch: Partial<BrandLook>) => onChange({ ...current, ...patch });
  const fontsOf = (kind: "heading" | "body" | "script") => FONT_CHOICES.filter((f) => f.kind === kind);
  const stack = (id: string) => FONT_CHOICES.find((f) => f.id === id)?.stack || undefined;
  const ratio = (a: string, b: string) => contrast(tokens[a], tokens[b]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid content-start gap-6">
        <section className="rounded-lg border border-line bg-card p-5">
          <h2 className="m-0 font-serif text-2xl text-ink">Start from a look</h2>
          <p className="m-0 mt-1 text-sm text-ink-2">Pick the closest one, then make it yours below.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRESETS.map((p) => {
              const on = JSON.stringify(p.look) === JSON.stringify(current);
              return (
                <button key={p.id} type="button" aria-pressed={on} onClick={() => onChange(p.look)}
                  className={`flex flex-col gap-2 rounded-md border border-solid p-2 text-left text-xs ${on ? "border-gold bg-gold-soft text-ink" : "border-line bg-paper text-ink-2 hover:border-gold"}`}>
                  <span className="flex h-10 overflow-hidden rounded-sm border border-solid border-line" aria-hidden="true">
                    <i className="flex-1" style={{ background: p.look.surface }} />
                    <i className="flex-1" style={{ background: p.look.accent }} />
                    <i className="flex-1" style={{ background: p.look.deep }} />
                  </span>
                  <span style={{ fontFamily: stack(p.look.headingFont), fontSize: 15 }} className="text-ink">{p.label}</span>
                </button>
              );
            })}
          </div>
          <label className="check mt-4">
            <input type="checkbox" checked={current.base === "dark"} onChange={(e) => set({ base: e.target.checked ? "dark" : "light" })} />
            Dark background (light text on dark)
          </label>
        </section>

        <section className="rounded-lg border border-line bg-card p-5">
          <h2 className="m-0 font-serif text-2xl text-ink">Colours</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {COLOURS.map((c) => (
              <label key={c.key} className="field">
                <span>{c.label} <small className="text-stone">{c.hint}</small></span>
                <span className="flex items-center gap-2">
                  <input type="color" value={current[c.key]} onChange={(e) => set({ [c.key]: e.target.value } as Partial<BrandLook>)} className="h-10 w-14 cursor-pointer rounded-sm border border-solid border-line bg-card p-1" aria-label={`${c.label} colour`} />
                  <input value={current[c.key]} maxLength={7} onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && set({ [c.key]: e.target.value.toLowerCase() } as Partial<BrandLook>)} aria-label={`${c.label} hex`} className="font-mono" />
                </span>
              </label>
            ))}
          </div>
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0 text-xs">
            {([["Text", "--ink", "--paper", 7], ["Brand text", "--gold-text", "--paper", 4.5], ["Buttons", "--on-primary", "--primary", 4.5]] as const).map(([l, a, b, need]) => {
              const r = ratio(a, b);
              return <li key={l} className={`rounded-sm border border-solid px-2 py-1 ${r >= need ? "border-line text-ink-2" : "border-danger-line bg-danger-soft text-danger-ink"}`}>{l} {r.toFixed(1)}:1 {r >= need ? "✓" : "low"}</li>;
            })}
          </ul>
          {adjusted.map((a) => <p key={a} className="m-0 mt-2 text-xs text-gold-text">{a}</p>)}
        </section>

        <section className="rounded-lg border border-line bg-card p-5">
          <h2 className="m-0 font-serif text-2xl text-ink">Fonts, corners and spacing</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {([["headingFont", "Headings", "heading"], ["bodyFont", "Body text", "body"], ["scriptFont", "Script accents", "script"]] as const).map(([key, label, kind]) => (
              <label key={key} className="field">
                <span>{label}</span>
                <select value={current[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<BrandLook>)}>
                  {fontsOf(kind).map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
                <span className="mt-1 block text-lg text-ink" style={{ fontFamily: stack(current[key]) || stack(current.headingFont) }}>{kind === "script" ? "Anjali & Rahul" : kind === "heading" ? "Wedding proposal" : "Your guests will love it."}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-6">
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 text-xs font-medium text-ink-2">Corners</legend>
              <div className="flex gap-1">
                {(["sharp", "soft", "round"] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={current.radius === r} onClick={() => set({ radius: r })}
                    className={`border border-solid px-3 py-1.5 text-sm capitalize ${current.radius === r ? "border-gold bg-gold-soft text-ink" : "border-line bg-paper text-ink-2"}`}
                    style={{ borderRadius: r === "sharp" ? 3 : r === "soft" ? 8 : 18 }}>{r}</button>
                ))}
              </div>
            </fieldset>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 text-xs font-medium text-ink-2">Spacing</legend>
              <div className="flex gap-1">
                {(["comfortable", "compact"] as const).map((d) => (
                  <button key={d} type="button" aria-pressed={current.density === d} onClick={() => set({ density: d })}
                    className={`rounded-sm border border-solid px-3 py-1.5 text-sm capitalize ${current.density === d ? "border-gold bg-gold-soft text-ink" : "border-line bg-paper text-ink-2"}`}>{d}</button>
                ))}
              </div>
            </fieldset>
          </div>
        </section>
        {look && <button type="button" className="link-btn link-danger justify-self-start" onClick={() => onChange(null)}>Remove the brand look (back to the built-in themes)</button>}
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start" aria-label="Preview">
        <p className="m-0 mb-2 text-xs text-stone">Preview</p>
        <Preview style={tokens as unknown as CSSProperties} />
      </aside>
    </div>
  );
}

/** a small sample of the app in the look: sidebar, header, figures, a card with a form and a table */
function Preview({ style }: { style: CSSProperties }) {
  return (
    <div className="bl-preview" style={style}>
      <div className="bl-side">
        <span className="bl-logo" />
        {["Home", "Events", "Proposals", "Guests", "Expenses"].map((l, i) => <span key={l} className={i === 1 ? "is-on" : ""}>{l}</span>)}
      </div>
      <div className="bl-main">
        <p className="bl-crumb">← Dashboard › Events</p>
        <h3 className="bl-title">Anjali &amp; Rahul</h3>
        <p className="bl-script">Wedding · 12th February</p>
        <div className="bl-stats">
          <div><small>Coming</small><strong>212</strong></div>
          <div><small>Paid</small><strong>₹3.2L</strong></div>
        </div>
        <div className="bl-card">
          <label><small>Venue</small><span className="bl-input">Taj Green Cove</span></label>
          <table>
            <tbody>
              <tr><td>Mandap décor</td><td>₹1,20,000</td></tr>
              <tr><td>Stage lighting</td><td>₹45,000</td></tr>
            </tbody>
          </table>
          <div className="bl-buttons">
            <span className="bl-btn is-primary">Send proposal</span>
            <span className="bl-btn">Preview</span>
            <span className="bl-chip">Accepted</span>
          </div>
        </div>
      </div>
    </div>
  );
}
