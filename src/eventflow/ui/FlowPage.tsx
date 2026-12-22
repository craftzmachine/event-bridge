// One flow: its progress, the board, and the open step. On a wide screen the step panel sits beside the board and
// follows what's next until you pick something; on a tablet it slides over, on a phone it's a sheet from the bottom.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { FlowSource, HeaderProps } from "../host";
import type { FlowDoc, FlowStep, FlowTemplate, StepView } from "../core/types";
import { canConnect, dueLabel, planOf, viewOf } from "../core/engine";
import * as ed from "../core/edit";
import { WEDDING_PLAN } from "../core/templates";
import { countdown, shortDate } from "../core/dates";
import Board from "./Board";
import StepPanel, { type PanelActions } from "./StepPanel";
import { SaveTemplate, UseTemplate } from "./forms";
import { Progress, useMedia } from "./bits";

export default function FlowPage({ source, account, today, base, templates, notify, header, onSaveTemplate, onDeleteTemplate, onDetails, onDelete }: {
  source: FlowSource;
  account: string;
  today: string;
  base: string;
  templates: FlowTemplate[];
  notify: (message: string, undo?: () => void) => void;
  header: (h: HeaderProps) => ReactNode;
  onSaveTemplate: (name: string, plan: FlowTemplate["plan"]) => void;
  onDeleteTemplate: (t: FlowTemplate) => void;
  /** only for flows that live in this module */
  onDetails?: () => void;
  onDelete?: () => void;
}) {
  const wide = useMedia("(min-width: 1100px)");
  const stacked = useMedia("(max-width: 760px)");
  // undefined: follow the next step (wide screens); null: nothing open
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const [composer, setComposer] = useState<{ stage: string; index: number } | null>(null);
  const [dialog, setDialog] = useState<"" | "use" | "save">("");
  const menu = useRef<HTMLDetailsElement>(null);

  const { doc, update } = source;
  const plan = planOf(doc);
  const view = viewOf(doc, source.dates, source.signals, today);
  const known = picked && view.steps.some((s) => s.id === picked) ? picked : picked === null ? null : undefined;
  const openId = known === undefined ? (wide ? (view.now?.id ?? null) : null) : known;
  const open = view.steps.find((s) => s.id === openId) ?? null;
  const titleOf = (id: string) => view.steps.find((s) => s.id === id)?.title || "Untitled step";

  // the options menu closes on a press elsewhere, like any menu
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, []);

  const change = (fn: (d: FlowDoc) => FlowDoc) => update(fn);
  const done = (s: StepView, note?: string) => {
    change((d) => ed.markDone(d, s.id, account, note));
    setPicked(undefined);
    notify(`Done: ${s.title || "step"}.`, () => change((d) => ed.reopenStep(d, s.id)));
  };
  const snooze = (s: StepView, until: string, reason: string) => {
    const before = { until: s.state.snoozeUntil ?? "", reason: s.state.reason ?? "" };
    change((d) => ed.snoozeStep(d, s.id, until, reason, account));
    if (until) setPicked(undefined);
    notify(until ? `Put off until ${shortDate(until, today)}.` : "Back on the list.", () => change((d) => ed.snoozeStep(d, s.id, before.until, before.reason, account)));
  };
  const move = (id: string, stage: string, index: number) => {
    const from = ed.placeOf(plan, id);
    if (!from) return;
    change((d) => ed.moveStep(d, id, stage, index));
    // small steps up and down need no message; a new stage is easy to do by accident
    if (from.stage !== stage) notify(`Moved to ${view.stages.find((g) => g.id === stage)?.label}.`, () => change((d) => ed.moveStep(d, id, from.stage, from.index)));
  };
  const remove = (id: string) => {
    const { removed } = ed.removeStep(doc, id);
    if (!removed) return;
    change((d) => ed.removeStep(d, id).doc);
    if (openId === id) setPicked(wide ? undefined : null);
    notify(`Deleted “${removed.step.title || "step"}”.`, () => change((d) => ed.restoreStep(d, removed)));
  };
  const add = (stage: string, index: number, step: { title: string } | FlowStep) => {
    const next: FlowStep = "id" in step ? { ...step, stage } : { id: ed.newId(), stage, title: step.title };
    change((d) => ed.addStep(d, next, index));
  };
  const connect = (from: string, to: string) => {
    if (plan.steps.find((s) => s.id === to)?.after?.includes(from)) return notify("Those two are already connected.");
    if (!canConnect(plan, from, to)) return notify(`That would go round in a circle: “${titleOf(from)}” already waits for “${titleOf(to)}”.`);
    change((d) => ed.connect(d, from, to));
    notify(`“${titleOf(to)}” now waits for “${titleOf(from)}”.`, () => change((d) => ed.disconnect(d, from, to)));
  };
  const usePlan = (next: FlowTemplate["plan"] | undefined, message: string) => {
    const before = doc.plan;
    change((d) => ed.setPlan(d, next));
    setPicked(undefined);
    setDialog("");
    notify(message, () => change((d) => ed.setPlan(d, before)));
  };

  const panelFor = (s: StepView): PanelActions => ({
    done: (note) => done(s, note),
    reopen: () => change((d) => ed.reopenStep(d, s.id)),
    snooze: (until, reason) => snooze(s, until, reason),
    edit: (patch) => change((d) => ed.editStep(d, s.id, patch)),
    move: (stage, index) => move(s.id, stage, index),
    connect: (from) => connect(from, s.id),
    disconnect: (from) => {
      change((d) => ed.disconnect(d, from, s.id));
      notify(`No longer waits for “${titleOf(from)}”.`, () => change((d) => ed.connect(d, from, s.id)));
    },
    addAfter: () => {
      if (!wide) setPicked(null);
      setComposer({ stage: s.stage, index: ed.placeOf(plan, s.id)!.index + 1 });
    },
    duplicate: () => {
      const at = ed.placeOf(plan, s.id)!;
      const { id: _, ...rest } = plan.steps.find((x) => x.id === s.id)!;
      const copy = { ...rest, id: ed.newId(), title: `${s.title} (copy)` };
      change((d) => ed.addStep(d, copy, at.index + 1));
      setPicked(copy.id);
    },
    remove: () => remove(s.id),
    select: setPicked,
    close: () => setPicked(null),
    follow: () => setPicked(undefined),
  });

  const act = (fn: () => void) => () => {
    if (menu.current) menu.current.open = false;
    fn();
  };
  const custom = !!doc.plan;

  const screen = open && (source.renderPanel?.(open, { account, done: (n) => done(open, n), snooze: (u, r) => snooze(open, u, r) }) ?? null);
  const panel = open && (
    // working in the panel pins it to its step, so it doesn't move on by itself while a form is half filled in
    <div className="ef-pin" onPointerDownCapture={() => known === undefined && setPicked(open.id)} onFocusCapture={() => known === undefined && setPicked(open.id)}>
      <StepPanel key={open.id} step={open} view={view} today={today} action={screen} actions={panelFor(open)} />
    </div>
  );
  const nextStrip = view.now && open?.id !== view.now.id && (
    <button type="button" className={`ef-next${view.now.late ? " is-late" : ""}`} onClick={() => setPicked(view.now!.id)}>
      <span className="ef-now">Now</span>
      <strong>{view.now.title || "Untitled step"}</strong>
      <span className={view.now.late ? "ef-late" : undefined}>{dueLabel(view.now, today)}</span>
      <span aria-hidden="true">→</span>
    </button>
  );

  return (
    <div className="ef-page">
      {header({
        crumbs: [{ label: "Event Flow", href: base }, { label: source.title }],
        title: source.title,
        subtitle: [countdown(source.dates.start, source.dates.end, today), source.detail].filter(Boolean).join(" · "),
        actions: (
          <>
            {source.actions}
            <details ref={menu} className="ef-menu">
              <summary className="ef-btn">Flow options</summary>
              <div className="ef-menu-box">
                <label className="ef-field"><span>Whose flow is it? (sign-in email)</span><input key={doc.owner} defaultValue={doc.owner ?? ""} placeholder={account} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (doc.owner ?? "")) change((d) => ({ ...d, owner: v || undefined })); }} /></label>
                <label className="ef-field"><span>Covered on the day by</span><input key={doc.cover} defaultValue={doc.cover ?? ""} placeholder="A colleague's name or email" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (doc.cover ?? "")) change((d) => ({ ...d, cover: v || undefined })); }} /></label>
                <hr />
                {onDetails && <button type="button" onClick={act(onDetails)}>Change name and dates…</button>}
                <button type="button" onClick={act(() => change((d) => ed.addStage(d, { id: ed.newId(), label: "New stage", when: "before" })))}>Add a stage</button>
                <button type="button" onClick={act(() => setDialog("use"))}>Use a template…</button>
                <button type="button" onClick={act(() => setDialog("save"))}>Save as a template…</button>
                {!onDelete && custom && <button type="button" onClick={act(() => usePlan(undefined, "Back to the standard steps."))}>Back to the standard steps</button>}
                {onDelete && <button type="button" className="is-danger" onClick={act(onDelete)}>Delete this flow</button>}
              </div>
            </details>
          </>
        ),
      })}
      <main className="ef-main">
        <div className="ef-status">
          <Progress view={view} labels={!stacked} />
          <p>{view.closed ? "All done" : view.steps.length ? `${view.finished} of ${view.steps.length} finished` : "No steps yet"}{doc.cover ? ` · covered by ${doc.cover}` : ""}</p>
        </div>
        {view.closed && <section className="ef-closing is-ok" aria-label="Closed"><h2>All done</h2>{source.renderClosed?.()}</section>}
        {view.closeBlockers.length > 0 && (
          <section className="ef-closing is-warn" aria-label="Not closed yet">
            <h2>Every step is finished, but this can't close yet</h2>
            <ul>
              {view.closeBlockers.map((b) => {
                const standard = WEDDING_PLAN.steps.find((s) => s.id === b.stepId);
                const here = view.steps.some((s) => s.id === b.stepId);
                return (
                  <li key={b.stepId}>
                    {b.text}{" "}
                    {here ? <button type="button" className="ef-link" onClick={() => setPicked(b.stepId)}>Open the step</button> : standard && <button type="button" className="ef-link" onClick={() => { change((d) => ed.addStep(d, standard)); setPicked(standard.id); }}>Add “{standard.title}” back</button>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {nextStrip}
        <div className={`ef-work${wide && panel ? " has-panel" : ""}`}>
          <Board
            view={view}
            today={today}
            selected={openId}
            stacked={stacked}
            suggestions={onDelete ? [] : ed.missingStandard(plan)}
            canTick={(s) => !source.renderPanel || source.renderPanel(s, { account, done: () => {}, snooze: () => {} }) === null}
            composer={composer}
            setComposer={setComposer}
            actions={{
              select: setPicked,
              toggle: (s) => {
                if (s.status === "done") change((d) => ed.reopenStep(d, s.id));
                else if (s.blockers.length) setPicked(s.id);
                else done(s);
              },
              move,
              add,
              remove,
              connect,
              editStage: (id, patch) => change((d) => ed.editStage(d, id, patch)),
              removeStage: (id) => change((d) => ed.removeStage(d, id)),
            }}
          />
          {wide && panel && <aside className="ef-panel" aria-label={open!.title || "Step"}>{panel}</aside>}
        </div>
      </main>
      {!wide && panel && <Sheet label={open!.title || "Step"} onClose={() => setPicked(null)}>{panel}</Sheet>}
      {dialog === "use" && <UseTemplate templates={templates} onUse={(t) => usePlan(t.plan, `Now using “${t.name}”.`)} onDelete={onDeleteTemplate} onClose={() => setDialog("")} />}
      {dialog === "save" && <SaveTemplate plan={plan} onSave={(name) => { onSaveTemplate(name, plan); setDialog(""); }} onClose={() => setDialog("")} />}
    </div>
  );
}

/** The step panel over the page: focus moves in, stays in, and goes back where it was. */
function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !ref.current) return;
      const all = [...ref.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input:not(:disabled), select, textarea, summary")].filter((x) => x.offsetParent !== null);
      const last = all[all.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === all[0] || at === ref.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        all[0]?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = scroll;
      before?.focus();
    };
  }, []);
  return createPortal(
    <div className="ef">
      <div className="ef-scrim" onClick={onClose} />
      <div ref={ref} className="ef-panel is-sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
    </div>,
    document.body,
  );
}
