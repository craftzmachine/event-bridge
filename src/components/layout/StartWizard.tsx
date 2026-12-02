// The floor plan's start: three short steps (the room, the style, the guests) with a live drawing of the plan, then
// Create. The room comes from a directory venue, a typed size, or the guests; a room too small for everyone offers to
// grow. The template gallery and an empty room stay one click away for people who want them.
import { useMemo, useState } from "react";
import type { Proposal, VenueLayout } from "../../types";
import { useConfig } from "../../config/context";
import { confirmedHeadcount } from "../../lib/guestList";
import { AUTO_STYLES, type AutoStyle } from "../../lib/autoLayout";
import { ROOM_MAX, ROOM_MIN, emptyLayout } from "../../lib/layout";
import { roomForGuests, roomFromVenue, wizardLayout, wizardToFit, type WizardOptions } from "../../lib/planWizard";
import TemplateGallery, { PlanThumb } from "./Templates";
import NumInput from "./NumInput";
import LenInput from "./LenInput";
import { usePlanView } from "./planView";
import { UNITS, fmtSize } from "../../lib/units";

type Step = 0 | 1 | 2;
const STEPS = ["The room", "The style", "The guests"];
type RoomFrom = "venue" | "typed" | "guests";

export default function StartWizard({ p, onPick }: { p: Proposal; onPick: (l: VenueLayout) => void }) {
  const [{ units }] = usePlanView();
  const unitName = UNITS.find((u) => u.id === units)?.name ?? "metres";
  const { venues } = useConfig();
  const list = venues.venues;
  const startGuests = Math.max(confirmedHeadcount(p), p.client.guests ?? 0) || 100;
  const matched = list.find((v) => v.name.toLowerCase() === (p.client.venue ?? "").trim().toLowerCase());
  const [step, setStep] = useState<Step>(0);
  const [roomFrom, setRoomFrom] = useState<RoomFrom>(matched ? "venue" : "guests");
  const [venueId, setVenueId] = useState(matched?.id ?? list[0]?.id ?? "");
  const [typed, setTyped] = useState({ w: 30, h: 20 });
  const [style, setStyle] = useState<AutoStyle>("rounds");
  const [focus, setFocus] = useState<WizardOptions["focus"]>("stage");
  const [entrance, setEntrance] = useState(true);
  const [guests, setGuests] = useState(startGuests);
  const [grown, setGrown] = useState<{ w: number; h: number } | null>(null);
  const [gallery, setGallery] = useState(false);

  const venue = list.find((v) => v.id === venueId);
  const fromVenue = venue ? roomFromVenue(venue, style) : null;
  const base = roomFrom === "venue" && fromVenue ? fromVenue : roomFrom === "typed" ? typed : null;
  const options: WizardOptions = useMemo(() => {
    const room = grown ?? base ?? roomForGuests(guests, style);
    return { w: room.w, h: room.h, style, guests, focus, entrance };
  }, [grown, base?.w, base?.h, guests, style, focus, entrance]);
  // sized for the guests: grow until everyone fits; a venue or typed room stays as given until asked
  const result = useMemo(() => (roomFrom === "guests" && !grown ? wizardToFit(options).result : wizardLayout(options)), [options, roomFrom, grown]);
  const bigger = useMemo(() => (result.short > 0 ? wizardToFit(options).options : null), [result.short, options]);
  const room = result.layout;
  const resetGrow = () => setGrown(null);

  const roomChoice = (id: RoomFrom, label: string, body?: React.ReactNode) => (
    <label className={`grid gap-2 rounded-md border border-solid p-3 ${roomFrom === id ? "border-gold bg-gold-wash" : "border-line bg-paper"}`}>
      <span className="flex items-center gap-2 text-sm text-ink">
        <input type="radio" name="room-from" checked={roomFrom === id} onChange={() => { setRoomFrom(id); resetGrow(); }} />
        {label}
      </span>
      {roomFrom === id && body}
    </label>
  );

  return (
    <section className="rounded-lg border border-line bg-card p-5 sm:p-6" aria-labelledby="sw-title">
      <h2 id="sw-title" className="m-0 font-serif text-2xl text-ink">Start the floor plan</h2>
      <p className="m-0 mt-1 text-sm text-ink-2">Three quick choices and the tables are laid out for you. Everything can be moved and changed afterwards.</p>

      <ol className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" aria-current={step === i ? "step" : undefined} onClick={() => setStep(i as Step)}
              className={`rounded-full border border-solid px-3 py-1 text-xs ${step === i ? "border-gold bg-gold-soft text-ink" : "border-line bg-paper text-ink-2"}`}>
              {i + 1}. {s}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="grid content-start gap-3">
          {step === 0 && (
            <>
              {list.length > 0 && roomChoice("venue", "A venue from the directory", (
                <span className="grid gap-1">
                  <select aria-label="Venue" value={venueId} onChange={(e) => { setVenueId(e.target.value); resetGrow(); }} className="rounded-sm border border-line bg-card px-2 py-1.5 text-sm">
                    {list.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                  <span className="text-xs text-stone">
                    {fromVenue
                      ? `${fromVenue.space}: ${fmtSize(fromVenue.w, fromVenue.h, units)}, ${fromVenue.from === "area" ? "from its stated size" : "estimated from its capacity"}. Check it on site.`
                      : "This venue doesn't list a size or capacity, so the room will be sized for your guests."}
                  </span>
                </span>
              ))}
              {roomChoice("typed", "I know the size", (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <LenInput aria-label={`Width in ${unitName}`} min={ROOM_MIN} max={ROOM_MAX} value={typed.w} className="w-20 rounded-sm border border-line bg-card px-2 py-1"
                    onChange={(w) => { setTyped((t) => ({ ...t, w })); resetGrow(); }} />
                  ×
                  <LenInput aria-label={`Length in ${unitName}`} min={ROOM_MIN} max={ROOM_MAX} value={typed.h} className="w-20 rounded-sm border border-line bg-card px-2 py-1"
                    onChange={(h) => { setTyped((t) => ({ ...t, h })); resetGrow(); }} />
                  {unitName}
                </span>
              ))}
              {roomChoice("guests", "Size it for my guests", <span className="text-xs text-stone">The room grows until everyone has a seat.</span>)}
            </>
          )}
          {step === 1 && (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {AUTO_STYLES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={style === s.id} onClick={() => { setStyle(s.id); if (s.id === "rows" && focus === "stage") setFocus("mandap"); resetGrow(); }}
                    className={`grid gap-0.5 rounded-md border border-solid p-3 text-left ${style === s.id ? "border-gold bg-gold-wash" : "border-line bg-paper"}`}>
                    <strong className="text-sm font-medium text-ink">{s.label}</strong>
                    <span className="text-xs text-stone">{s.hint}</span>
                  </button>
                ))}
              </div>
              <label className="flex flex-wrap items-center gap-2 text-sm text-ink">
                At the front:
                <select value={focus} onChange={(e) => { setFocus(e.target.value as WizardOptions["focus"]); resetGrow(); }} className="rounded-sm border border-line bg-card px-2 py-1.5">
                  <option value="stage">A stage</option>
                  <option value="mandap">A mandap</option>
                  <option value="none">Nothing</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={entrance} onChange={(e) => { setEntrance(e.target.checked); resetGrow(); }} />
                An entrance at the back
              </label>
            </>
          )}
          {step === 2 && (
            <label className="grid max-w-xs gap-1 text-sm text-ink">
              How many guests?
              <NumInput whole min={1} max={5000} value={guests} className="rounded-sm border border-line bg-card px-2 py-1.5"
                onChange={(n) => { setGuests(n); resetGrow(); }} />
              <span className="text-xs text-stone">{startGuests !== guests ? `The wedding has ${startGuests}.` : "From the guest list and the proposal."}</span>
            </label>
          )}

          <div className="mt-1 flex flex-wrap gap-2">
            {step > 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setStep((step - 1) as Step)}>Back</button>}
            {step < 2 && <button type="button" className="btn-ghost btn-sm" onClick={() => setStep((step + 1) as Step)}>Next</button>}
            <button type="button" className="btn-primary btn-sm" onClick={() => onPick(room)}>Create the plan</button>
          </div>
        </div>

        <figure className="m-0 grid content-start gap-2" aria-live="polite">
          <div className="rounded-md border border-line bg-paper p-2"><PlanThumb layout={room} title="The plan so far" /></div>
          <figcaption className="text-xs text-ink-2">
            {fmtSize(room.w, room.h, units)} · {result.tables} {style === "rows" ? "rows" : "tables"} · {result.seats} seats for {guests} guests
            {result.short > 0 ? (
              <span className="mt-1 block text-danger-ink">{result.short} guests don't fit.</span>
            ) : (
              <span className="mt-1 block text-gold-text">Everyone has a seat.</span>
            )}
          </figcaption>
          {bigger && (
            <button type="button" className="btn-ghost btn-sm justify-self-start" onClick={() => setGrown({ w: bigger.w, h: bigger.h })}>
              Make the room bigger ({fmtSize(bigger.w, bigger.h, units)})
            </button>
          )}
        </figure>
      </div>

      <div className="mt-5 flex flex-wrap gap-3 border-0 border-t border-solid border-line pt-4 text-sm">
        <button type="button" className="link-btn" aria-expanded={gallery} onClick={() => setGallery(!gallery)}>{gallery ? "Hide the templates" : "Or browse all templates"}</button>
        <button type="button" className="link-btn" onClick={() => onPick(emptyLayout())}>Start with an empty {fmtSize(30, 20, units)} room</button>
      </div>
      {gallery && (
        <div className="mt-4">
          <TemplateGallery guests={guests} venue={p.client.venue} onPick={(l) => onPick(l)} />
        </div>
      )}
    </section>
  );
}
