// One step: what to do about it on top, everything that can be changed about it below. Changes save as they're made.
import { useState, type ReactNode } from "react";
import type { DueRule, FlowStep, FlowView, StepView } from "../core/types";
import { canConnect, dueLabel } from "../core/engine";
import { addDays, shortDate, todayISO } from "../core/dates";
import { Mark, shortName } from "./bits";

export interface PanelActions {
  done: (note?: string) => void;
  reopen: () => void;
  snooze: (until: string, reason: string) => void;
  edit: (patch: Partial<Omit<FlowStep, "id" | "stage" | "after">>) => void;
  move: (stage: string, index: number) => void;
  connect: (from: string) => void;
  disconnect: (from: string) => void;
  addAfter: () => void;
  duplicate: () => void;
  remove: () => void;
  select: (id: string) => void;
  close: () => void;
  /** go back to following whatever is next */
  follow: () => void;
}

export default function StepPanel({ step: s, view, today, action, actions }: { step: StepView; view: FlowView; today: string; action: ReactNode | null; actions: PanelActions }) {
  // a step that ticks itself while it's open keeps its screen (a receipt to send, more to record)
  const [wasDone] = useState(s.status === "done");
  const done = s.status === "done";
  const stage = view.stages.find((g) => g.id === s.stage)!;
  const column = view.steps.filter((x) => x.stage === s.stage);
  const at = column.findIndex((x) => x.id === s.id);
  const plan = { stages: view.stages, steps: view.steps };
  const options = view.steps.filter((x) => canConnect(plan, x.id, s.id));
  const waits = (s.after ?? []).map((id) => view.steps.find((x) => x.id === id)).filter((x): x is StepView => !!x);
  const label = dueLabel(s, today);

  return (
    <>
      <div className="ef-panel-head">
        <Mark status={s.status} now={view.now?.id === s.id} />
        <span className="ef-panel-where">{view.now?.id === s.id ? "Now" : stage.label}{label && <> · <span className={s.late ? "ef-late" : undefined}>{label}</span></>}</span>
        <button type="button" className="ef-x" aria-label="Close this step" onClick={actions.close}>×</button>
      </div>
      <div className="ef-panel-body">
        <textarea className="ef-title" rows={1} aria-label="Step title" maxLength={120} placeholder="Untitled step" value={s.title} onChange={(e) => actions.edit({ title: e.target.value.replace(/\n/g, " ") })} />
        {s.why && <p className="ef-why">{s.why}</p>}

        {done && (
          <div className="ef-done" role="status">
            <span>
              {s.auto ? "Done, ticked automatically" : `Done${s.state.by ? ` by ${shortName(s.state.by)}` : ""}${s.state.at ? `, ${shortDate(todayISO(new Date(s.state.at)), today)}` : ""}`}
              {s.state.note ? `. ${s.state.note}` : ""}
            </span>
            {!s.auto && <button type="button" className="ef-link" onClick={actions.reopen}>Reopen</button>}
          </div>
        )}
        {s.status === "missed" && <p className="ef-note is-warn">Nobody finished this before the event. It no longer holds anything up, but you can still do it.</p>}
        {s.status === "later" && <p className="ef-note">{stage.when === "day" ? "Opens on the event's first day." : "Opens after the event."} You can do it early.</p>}
        {s.waitsFor.length > 0 && (
          <p className="ef-note">
            Waits for {s.waitsFor.map((w, i) => <span key={w.id}>{i > 0 && ", "}<button type="button" className="ef-link" onClick={() => actions.select(w.id)}>{w.title || "Untitled step"}</button></span>)}. You can still go ahead.
          </p>
        )}

        {(!done || !wasDone) &&
          (action !== null ? (
            <div className="ef-action">{action}</div>
          ) : (
            !done && (
              <div className="ef-action">
                {s.blockers.length > 0 && <ul className="ef-note is-warn">{s.blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
                {s.notes && <p className="ef-notes">{s.notes}</p>}
                <button type="button" className="ef-btn is-main is-big" disabled={s.blockers.length > 0} onClick={() => actions.done()}>Mark done</button>
              </div>
            )
          ))}
        {(s.status === "open" || s.status === "waiting" || s.status === "snoozed") && <Snooze s={s} today={today} onSnooze={actions.snooze} />}
        {done && view.now && <button type="button" className="ef-btn is-next" onClick={actions.follow}>Next: {view.now.title || "Untitled step"} →</button>}

        <details className="ef-details" open={action === null}>
          <summary>Step details</summary>
          <div className="ef-form">
            <DueField rule={s.due} dueOn={s.dueOn} today={today} onChange={(due) => actions.edit({ due })} />
            <label className="ef-field"><span>Who does it</span><input value={s.assignee ?? ""} placeholder="Name or email" onChange={(e) => actions.edit({ assignee: e.target.value || undefined })} /></label>
            <div className="ef-field">
              <span id="ef-waits">Waits for</span>
              {waits.length > 0 && (
                <ul className="ef-waits">
                  {waits.map((w) => <li key={w.id}><Mark status={w.status} /><span>{w.title || "Untitled step"}</span><button type="button" className="ef-x" aria-label={`Stop waiting for ${w.title}`} onClick={() => actions.disconnect(w.id)}>×</button></li>)}
                </ul>
              )}
              {options.length > 0 && (
                <select aria-labelledby="ef-waits" value="" onChange={(e) => e.target.value && actions.connect(e.target.value)}>
                  <option value="">{waits.length ? "Add another step…" : "Nothing. Choose a step…"}</option>
                  {view.stages.map((g) => {
                    const own = options.filter((o) => o.stage === g.id);
                    return own.length ? <optgroup key={g.id} label={g.label}>{own.map((o) => <option key={o.id} value={o.id}>{o.title || "Untitled step"}</option>)}</optgroup> : null;
                  })}
                </select>
              )}
            </div>
            <label className="ef-field"><span>Why it matters</span><textarea rows={2} value={s.why ?? ""} onChange={(e) => actions.edit({ why: e.target.value || undefined })} /></label>
            <label className="ef-field"><span>Notes for the team</span><textarea rows={2} value={s.notes ?? ""} onChange={(e) => actions.edit({ notes: e.target.value || undefined })} /></label>
            <div className="ef-field">
              <span id="ef-place">Place in the flow</span>
              <div className="ef-row">
                <select aria-labelledby="ef-place" value={s.stage} onChange={(e) => actions.move(e.target.value, Infinity)}>{view.stages.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
                <button type="button" className="ef-btn is-icon" aria-label="Move up" title="Move up" disabled={at === 0} onClick={() => actions.move(s.stage, at - 1)}>↑</button>
                <button type="button" className="ef-btn is-icon" aria-label="Move down" title="Move down" disabled={at === column.length - 1} onClick={() => actions.move(s.stage, at + 1)}>↓</button>
              </div>
            </div>
          </div>
        </details>
      </div>
      <div className="ef-panel-foot">
        <button type="button" className="ef-link" onClick={actions.addAfter}>Add a step after</button>
        <button type="button" className="ef-link" onClick={actions.duplicate}>Duplicate</button>
        <button type="button" className="ef-link is-danger" onClick={actions.remove}>Delete</button>
      </div>
    </>
  );
}

const REASONS = ["Waiting for the client", "Waiting for the team", "Client asked to wait", "Something else"];

function Snooze({ s, today, onSnooze }: { s: StepView; today: string; onSnooze: (until: string, reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [until, setUntil] = useState(addDays(today, 2));
  if (s.status === "snoozed")
    return (
      <p className="ef-note">
        Put off until {shortDate(s.state.snoozeUntil!, today)}{s.state.reason ? ` (${s.state.reason})` : ""}. <button type="button" className="ef-link" onClick={() => onSnooze("", "")}>Bring it back now</button>
      </p>
    );
  if (!open) return <button type="button" className="ef-link ef-later" onClick={() => setOpen(true)}>I can't do this yet</button>;
  return (
    <div className="ef-snooze">
      <label className="ef-field"><span>Why?</span><select autoFocus value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
      <label className="ef-field"><span>Remind me on</span><input type="date" value={until} min={addDays(today, 1)} onChange={(e) => setUntil(e.target.value)} /></label>
      {s.state.reason && <p className="ef-note">Last time: {s.state.reason}</p>}
      <div className="ef-row">
        <button type="button" className="ef-btn" disabled={!until || until <= today} onClick={() => { onSnooze(until, reason); setOpen(false); }}>Remind me then</button>
        <button type="button" className="ef-link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

type Kind = "none" | "on" | "booked" | "before" | "start" | "end";

/** "7 days before the event", or a date. */
function DueField({ rule, dueOn, today, onChange }: { rule?: DueRule; dueOn: string; today: string; onChange: (r?: DueRule) => void }) {
  const kind: Kind = !rule ? "none" : "on" in rule ? "on" : rule.from === "start" && rule.days < 0 ? "before" : rule.from;
  const days = rule && "days" in rule ? Math.abs(rule.days) : 0;
  const make = (k: Kind, n: number): DueRule | undefined => (k === "none" ? undefined : k === "on" ? { on: dueOn || today } : k === "before" ? { from: "start", days: -Math.max(n, 1) } : { from: k, days: n });
  return (
    <div className="ef-field">
      <span id="ef-due">When it's due</span>
      <div className="ef-row">
        {kind !== "none" && kind !== "on" && <input className="ef-days" type="number" inputMode="numeric" min={kind === "before" ? 1 : 0} max={999} aria-label="Days" value={days} onChange={(e) => onChange(make(kind, Math.min(999, Math.abs(Math.round(Number(e.target.value) || 0)))))} />}
        <select aria-labelledby="ef-due" value={kind} onChange={(e) => onChange(make(e.target.value as Kind, days || (e.target.value === "start" ? 0 : 7)))}>
          <option value="none">No due date</option>
          <option value="on">On a date</option>
          <option value="booked">days after booking</option>
          <option value="before">days before the event</option>
          <option value="start">days from the first day</option>
          <option value="end">days after the event</option>
        </select>
        {kind === "on" && <input type="date" aria-label="Due date" value={rule && "on" in rule ? rule.on : ""} onChange={(e) => e.target.value && onChange({ on: e.target.value })} />}
      </div>
      {rule && kind !== "on" && <small>{dueOn ? shortDate(dueOn, today) : "Dated once the event has a date"}{"auto" in rule && rule.auto && dueOn ? ", set automatically until you change it" : ""}</small>}
    </div>
  );
}
