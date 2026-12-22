// Small pieces the screens share.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FlowView, StepStatus } from "../core/types";

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const read = () => setOn(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, [query]);
  return on;
}

/** "a@x.in" → "a" */
export const shortName = (who: string) => who.split("@")[0];

/** A step's state as a mark: a tick, a clock for put off, a link for waiting, a filled dot for now. */
export function Mark({ status, now }: { status: StepStatus; now?: boolean }) {
  return (
    <svg className={`ef-mark is-${status}${now ? " is-now" : ""}`} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.25" />
      {status === "done" ? (
        <path d="M6.2 10.3l2.5 2.5 5-5.4" />
      ) : status === "missed" ? (
        <path d="M10 6v4.6M10 13.6v.1" />
      ) : status === "snoozed" ? (
        <path d="M10 6v4.2l2.6 1.6" />
      ) : status === "waiting" ? (
        <path d="M7.8 7v6M12.2 7v6" />
      ) : now ? (
        <circle className="ef-mark-dot" cx="10" cy="10" r="3.6" />
      ) : null}
    </svg>
  );
}

/** One segment per stage, filled by how much of it is finished. */
export function Progress({ view, labels }: { view: FlowView; labels?: boolean }) {
  return (
    <div className={`ef-progress${labels ? " has-labels" : ""}`} role="img" aria-label={view.closed ? "All done" : `${view.finished} of ${view.steps.length} steps finished${view.stage ? `, now in ${view.stage.label}` : ""}`}>
      {view.stages.map((g) => {
        const steps = view.steps.filter((s) => s.stage === g.id);
        const done = steps.filter((s) => s.status === "done" || s.status === "missed").length;
        return (
          <span key={g.id} className={`ef-progress-stage${view.stage?.id === g.id ? " is-at" : ""}`} style={{ flexGrow: labels ? 1 : Math.max(steps.length, 1) }}>
            <span className="ef-progress-bar"><span style={{ width: `${steps.length ? (done / steps.length) * 100 : view.closed ? 100 : 0}%` }} /></span>
            {labels && <span className="ef-progress-label">{g.label}</span>}
          </span>
        );
      })}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // not closed in a cleanup: close() fires onClose, and React's development double run would dismiss it at once
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="ef ef-dialog" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="ef-dialog-in">
        <div className="ef-dialog-head">
          <h2>{title}</h2>
          <button type="button" className="ef-x" aria-label="Close" onClick={() => ref.current?.close()}>×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
