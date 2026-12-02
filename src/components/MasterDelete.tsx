// The master delete dialog: says exactly what will go, asks for the master password, then deletes the events with
// everything connected to them (src/state/eventDelete.ts). There's no Undo, so the password is asked every time.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Proposal } from "../types";
import { DANGER, checkMaster, connected } from "../lib/masterDelete";
import { readLeads } from "../state/crm";
import { readTeamTasks } from "../state/tasks";
import { deleteEvents } from "../state/eventDelete";
import { toast } from "../lib/toast";

export default function MasterDelete({ events, title, onClose, onDone, remove }: {
  events: Proposal[];
  /** "Delete this event" or "Clean sheet" */
  title: string;
  onClose: () => void;
  onDone: () => void;
  remove: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pw, setPw] = useState("");
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const linked = connected(events.map((p) => p.id), readLeads(), readTeamTasks());
  const guests = events.reduce((n, p) => n + (p.guestList?.guests.length ?? 0), 0);
  const names = events.map((p) => p.client.name || "Untitled client");

  const go = async () => {
    if (!checkMaster(pw)) {
      setWrong(true);
      return;
    }
    setBusy(true);
    try {
      const r = await deleteEvents(events, remove);
      toast(
        `Deleted ${r.events === 1 ? names[0] : `${r.events} events`} and all ${r.events === 1 ? "its" : "their"} data${[r.leads && `${r.leads} enquir${r.leads === 1 ? "y" : "ies"}`, r.tasks && `${r.tasks} team task${r.tasks === 1 ? "" : "s"}`].filter(Boolean).map((x) => `, ${x}`).join("")}.` +
          (r.linksLeft ? ` ${r.linksLeft} shared link${r.linksLeft === 1 ? "" : "s"} couldn't be turned off on the server: sign in again and revoke ${r.linksLeft === 1 ? "it" : "them"} in Visualize Proposal.` : ""),
      );
      onDone();
    } catch {
      setBusy(false);
      toast("That didn't finish. Nothing more was deleted; try again.");
    }
  };

  return createPortal(
    <dialog ref={ref} className="venue-dialog" aria-labelledby="md-title" onClose={onClose} onCancel={(e) => busy && e.preventDefault()}>
      <form method="dialog" className="grid gap-4 p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <h2 id="md-title" className="m-0 font-serif text-2xl text-ink">{title}</h2>
        <div className="rounded-md border border-solid border-danger bg-danger-soft p-3 text-sm text-danger-ink">
          <p className="m-0 font-medium">This can't be undone.</p>
          <p className="m-0 mt-1">
            {events.length === 1 ? <strong>{names[0]}</strong> : <strong>{events.length} events</strong>} will be deleted from this device with everything connected:
            the proposal, {guests ? `${guests} guest households and their RSVP replies` : "the guest list and RSVP replies"}, floor plans and seating, checklist,
            coordination sheets, payments, questionnaires, expenses, advances and handovers
            {linked.leads.length ? `, ${linked.leads.length} CRM enquir${linked.leads.length === 1 ? "y" : "ies"}` : ""}
            {linked.tasks.length ? `, ${linked.tasks.length} team task${linked.tasks.length === 1 ? "" : "s"}` : ""}.
            RSVP links, shared pages and client portals are turned off.
          </p>
          {events.length > 1 && events.length <= 12 && <p className="m-0 mt-2 text-xs">{names.join(" · ")}</p>}
        </div>
        <label className="field">
          <span>Master password</span>
          <input type="password" autoComplete="off" autoCapitalize="off" autoCorrect="off" inputMode="numeric" autoFocus value={pw}
            onChange={(e) => { setPw(e.target.value); setWrong(false); }} aria-invalid={wrong} aria-describedby={wrong ? "md-wrong" : undefined} />
        </label>
        {wrong && <p id="md-wrong" className="m-0 text-sm text-danger-ink" role="alert">That isn't the master password. Nothing was deleted.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => ref.current?.close()} disabled={busy}>Cancel</button>
          <button type="submit" className="btn-ghost" style={DANGER} disabled={busy || !pw.trim() || !events.length}>
            {busy ? "Deleting…" : events.length === 1 ? "Delete event and its data" : `Delete ${events.length} events`}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
