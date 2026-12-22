// The whole flow at a glance: a column per stage, its steps in order, and the connections between them. Drag a card to
// move it (by its handle on touch), drag its connector onto another card to make that one wait, press + to add.
// Everything a drag does has a keyboard and a panel way too.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import type { FlowStage, FlowStep, FlowView, StageWhen, StepView } from "../core/types";
import { dueLabel } from "../core/engine";
import Connections, { type Draft } from "./Connections";
import { Mark, shortName } from "./bits";

export interface BoardActions {
  select: (id: string) => void;
  /** a plain step ticked or un-ticked from its card */
  toggle: (s: StepView) => void;
  move: (id: string, stage: string, index: number) => void;
  add: (stage: string, index: number, step: { title: string } | FlowStep) => void;
  remove: (id: string) => void;
  connect: (from: string, to: string) => void;
  editStage: (id: string, patch: Partial<Omit<FlowStage, "id">>) => void;
  removeStage: (id: string) => void;
}

interface Drag {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  w: number;
  stage: string;
  index: number;
}

const WHEN: { id: StageWhen; label: string }[] = [
  { id: "before", label: "Before the event" },
  { id: "day", label: "From the first day" },
  { id: "after", label: "After the last day" },
];

export default function Board({ view, today, selected, stacked, suggestions, canTick, actions, composer, setComposer }: {
  view: FlowView;
  today: string;
  selected: string | null;
  /** one column, as on a phone */
  stacked: boolean;
  /** standard steps this flow no longer has */
  suggestions: FlowStep[];
  /** steps finished with a tick, rather than on a host's action screen */
  canTick: (s: StepView) => boolean;
  actions: BoardActions;
  composer: { stage: string; index: number } | null;
  setComposer: (c: { stage: string; index: number } | null) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [stageOpen, setStageOpen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const moved = useRef(false);
  const refocus = useRef<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const byStage = (id: string) => view.steps.filter((s) => s.stage === id);

  // a gesture still running when the page closes lets go of its listeners
  useEffect(() => () => stop.current?.(), []);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    lanes.current?.querySelector<HTMLElement>(`[data-ef-card="${CSS.escape(refocus.current)}"] .ef-card-main`)?.focus();
    refocus.current = null;
  });

  /** follows the pointer until it's released; Esc or a cancelled touch gives up */
  const track = (e: RPointerEvent, on: { move: (x: number, y: number) => void; end: (ok: boolean) => void; tick?: (x: number, y: number) => void }) => {
    stop.current?.();
    let x = e.clientX;
    let y = e.clientY;
    const id = e.pointerId;
    const timer = on.tick ? window.setInterval(() => on.tick!(x, y), 16) : 0;
    const finish = (ok: boolean) => {
      stop.current?.();
      on.end(ok);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      x = ev.clientX;
      y = ev.clientY;
      on.move(x, y);
    };
    const up = (ev: PointerEvent) => ev.pointerId === id && finish(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === id && finish(false);
    const key = (ev: globalThis.KeyboardEvent) => ev.key === "Escape" && (ev.stopPropagation(), finish(false));
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    stop.current = () => {
      window.clearInterval(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      stop.current = null;
    };
  };

  /** the stage under a point and the place in it, leaving out the card being moved */
  const placeAt = (x: number, y: number, id: string) => {
    let best: HTMLElement | null = null;
    let near = Infinity;
    lanes.current?.querySelectorAll<HTMLElement>("[data-ef-stage]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = stacked ? Math.max(r.top - y, y - r.bottom, 0) : Math.max(r.left - x, x - r.right, 0);
      if (d < near) {
        near = d;
        best = el;
      }
    });
    if (!best) return null;
    const cards = [...(best as HTMLElement).querySelectorAll<HTMLElement>("[data-ef-card]")].filter((c) => c.dataset.efCard !== id);
    const index = cards.filter((c) => {
      const r = c.getBoundingClientRect();
      return r.top + r.height / 2 < y;
    }).length;
    return { stage: (best as HTMLElement).dataset.efStage!, index };
  };

  const startDrag = (e: RPointerEvent<HTMLLIElement>, s: StepView) => {
    const from = e.target as HTMLElement;
    moved.current = false;
    if (e.button !== 0 || from.closest("[data-ef-nodrag]")) return;
    // a finger on the card scrolls the page; the handle is what moves it
    if (e.pointerType !== "mouse" && !from.closest(".ef-grip")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    let live: Drag | null = null;
    track(e, {
      move: (x, y) => {
        if (!live && Math.hypot(x - start.x, y - start.y) < 6) return;
        moved.current = true;
        const at = placeAt(x, y, s.id);
        live = { id: s.id, x, y, dx: start.x - r.left, dy: start.y - r.top, w: r.width, stage: at?.stage ?? s.stage, index: at?.index ?? 0 };
        setDrag(live);
      },
      tick: (x, y) => {
        if (!live) return;
        const b = board.current?.getBoundingClientRect();
        if (b && !stacked) board.current!.scrollLeft += x > b.right - 40 ? 10 : x < b.left + 40 ? -10 : 0;
        const dy = y > window.innerHeight - 60 ? 10 : y < 90 ? -10 : 0;
        if (dy) window.scrollBy(0, dy);
      },
      end: (ok) => {
        setDrag(null);
        // the click that follows a drag isn't a click on the card
        setTimeout(() => (moved.current = false), 0);
        if (ok && live) place(s, live.stage, live.index);
      },
    });
  };

  const startLink = (e: RPointerEvent, s: StepView) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const at = (x: number, y: number) => {
      const o = lanes.current!.getBoundingClientRect();
      setDraft({ from: s.id, x: x - o.left, y: y - o.top });
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-ef-card]");
      return el && el.dataset.efCard !== s.id ? el.dataset.efCard! : null;
    };
    let target: string | null = null;
    track(e, {
      move: (x, y) => {
        target = at(x, y);
        setOver(target);
      },
      end: (ok) => {
        setDraft(null);
        setOver(null);
        if (ok && target) actions.connect(s.id, target);
      },
    });
  };

  /** moves a step and says where it went, for people who can't see it */
  const place = (s: StepView, stage: string, index: number) => {
    const here = byStage(s.stage).indexOf(s);
    if (stage === s.stage && index === here) return;
    actions.move(s.id, stage, index);
    const lane = view.stages.find((g) => g.id === stage)!;
    setSaid(`${s.title || "Step"} moved to place ${index + 1} in ${lane.label}.`);
  };

  const onKey = (e: KeyboardEvent, s: StepView) => {
    if (e.key === "Delete" && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const column = byStage(s.stage);
      const i = column.indexOf(s);
      refocus.current = (column[i + 1] ?? column[i - 1])?.id ?? null;
      actions.remove(s.id);
      return;
    }
    if (!e.altKey || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const i = byStage(s.stage).indexOf(s);
    const g = view.stages.findIndex((x) => x.id === s.stage);
    refocus.current = s.id;
    if (e.key === "ArrowUp" && i > 0) place(s, s.stage, i - 1);
    else if (e.key === "ArrowDown" && i < byStage(s.stage).length - 1) place(s, s.stage, i + 1);
    else if (e.key === "ArrowLeft" && g > 0) place(s, view.stages[g - 1].id, i);
    else if (e.key === "ArrowRight" && g < view.stages.length - 1) place(s, view.stages[g + 1].id, i);
  };

  const card = (s: StepView, index: number) => {
    const now = view.now?.id === s.id;
    const tick = canTick(s) && !s.auto;
    const links = s.waitsFor.length;
    return (
      <li
        key={s.id}
        data-ef-card={s.id}
        className={`ef-card is-${s.status}${now ? " is-now" : ""}${selected === s.id ? " is-selected" : ""}${drag?.id === s.id ? " is-dragging" : ""}${over === s.id ? " is-target" : ""}${s.late ? " is-late" : ""}`}
        onPointerDown={(e) => startDrag(e, s)}
        onPointerEnter={() => setHover(s.id)}
        onPointerLeave={() => setHover((h) => (h === s.id ? null : h))}
      >
        <button type="button" className="ef-plus" data-ef-nodrag aria-label={`Add a step before ${s.title}`} title="Add a step here" onClick={() => setComposer({ stage: s.stage, index })}>+</button>
        {tick ? (
          <button type="button" className="ef-tick" data-ef-nodrag aria-label={s.status === "done" ? `Reopen ${s.title}` : `Mark ${s.title} done`} title={s.status === "done" ? "Reopen" : "Mark done"} onClick={() => actions.toggle(s)}>
            <Mark status={s.status} now={now} />
          </button>
        ) : (
          <span className="ef-tick"><Mark status={s.status} now={now} /></span>
        )}
        <button
          type="button"
          className="ef-card-main"
          aria-pressed={selected === s.id}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight Delete"
          onClick={() => {
            if (!moved.current) actions.select(s.id);
          }}
          onKeyDown={(e) => onKey(e, s)}
        >
          {now && <span className="ef-now">Now</span>}
          <span className="ef-card-title">{s.title || "Untitled step"}</span>
          <span className="ef-card-meta">
            {links > 0 ? <span>Waits for {links === 1 ? s.waitsFor[0].title : `${links} steps`}</span> : null}
            <span className={s.late ? "ef-late" : undefined}>{dueLabel(s, today)}</span>
            {s.assignee && <span>{shortName(s.assignee)}</span>}
            {s.optional && s.status !== "done" && <span>Optional</span>}
          </span>
        </button>
        <span className="ef-grip" aria-hidden="true" title="Drag to move">
          <svg viewBox="0 0 10 16" width="10" height="16"><path d="M3 3v.01M7 3v.01M3 8v.01M7 8v.01M3 13v.01M7 13v.01" /></svg>
        </span>
        {!stacked && <span className="ef-port" data-ef-nodrag title="Drag onto another step to make it wait for this one" onPointerDown={(e) => startLink(e, s)} />}
      </li>
    );
  };

  const dragged = drag && view.steps.find((s) => s.id === drag.id);

  return (
    <div ref={board} className={`ef-board${stacked ? " is-stacked" : ""}${drag ? " is-moving" : ""}${draft ? " is-linking" : ""}`}>
      <div ref={lanes} className="ef-lanes" style={stacked ? undefined : { gridTemplateColumns: `repeat(${view.stages.length}, minmax(var(--ef-lane), 1fr))` }}>
        {!stacked && <Connections lanes={lanes} steps={view.steps} lit={hover ?? selected} draft={draft} />}
        {view.stages.map((g) => {
          const steps = byStage(g.id);
          const done = steps.filter((s) => s.status === "done" || s.status === "missed").length;
          const items = steps.map(card);
          // the drop line and the composer sit between cards; the moved card doesn't count towards its new place
          if (drag?.stage === g.id) {
            const rest = steps.filter((s) => s.id !== drag.id);
            const before = rest[drag.index];
            items.splice(before ? steps.indexOf(before) : steps.length, 0, <li key="drop" className="ef-drop" aria-hidden="true" />);
          }
          const adding = composer?.stage === g.id;
          if (adding) {
            const at = Math.min(composer.index, steps.length);
            items.splice(
              at,
              0,
              <Composer
                key="composer"
                suggestions={suggestions.filter((s) => s.stage === g.id || !view.stages.some((x) => x.id === s.stage))}
                onAdd={(step) => {
                  actions.add(g.id, at, step);
                  setComposer({ stage: g.id, index: at + 1 });
                }}
                onClose={() => setComposer(null)}
              />,
            );
          }
          return (
            <section key={g.id} data-ef-stage={g.id} className={`ef-lane${view.stage?.id === g.id ? " is-at" : ""}${drag?.stage === g.id ? " is-over" : ""}`} aria-label={g.label}>
              <div className="ef-lane-head">
                <button type="button" className="ef-lane-name" aria-expanded={stageOpen === g.id} title="Edit this stage" onClick={() => setStageOpen(stageOpen === g.id ? null : g.id)}>
                  <h3>{g.label}</h3>
                  <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M8.2 1.8l2 2L4 10l-2.4.4L2 8z" /></svg>
                </button>
                <span className="ef-lane-count" aria-label={`${done} of ${steps.length} finished`}>{done}/{steps.length}</span>
              </div>
              {stageOpen === g.id && (
                <div className="ef-lane-edit">
                  <label className="ef-field"><span>Stage name</span><input autoFocus value={g.label} maxLength={40} onChange={(e) => actions.editStage(g.id, { label: e.target.value })} onKeyDown={(e) => e.key === "Enter" && setStageOpen(null)} /></label>
                  <label className="ef-field"><span>Its steps open</span><select value={g.when} onChange={(e) => actions.editStage(g.id, { when: e.target.value as StageWhen })}>{WHEN.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}</select></label>
                  <div className="ef-row">
                    <button type="button" className="ef-btn" onClick={() => setStageOpen(null)}>Done</button>
                    {steps.length === 0 && view.stages.length > 1 && <button type="button" className="ef-link is-danger" onClick={() => { setStageOpen(null); actions.removeStage(g.id); }}>Delete stage</button>}
                  </div>
                </div>
              )}
              <ol className="ef-cards">{items}</ol>
              {!adding && <button type="button" className="ef-add" onClick={() => setComposer({ stage: g.id, index: steps.length })}>+ Add step</button>}
            </section>
          );
        })}
      </div>
      {drag && dragged && (
        <div className="ef-ghost" aria-hidden="true" style={{ width: drag.w, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px) rotate(1.2deg)` }}>
          <Mark status={dragged.status} now={view.now?.id === dragged.id} />
          <span className="ef-card-title">{dragged.title || "Untitled step"}</span>
        </div>
      )}
      <p className="ef-sr" role="status">{said}</p>
    </div>
  );
}

/** Type a step, press Enter, type the next. Esc, or leaving it empty, closes it. */
function Composer({ suggestions, onAdd, onClose }: { suggestions: FlowStep[]; onAdd: (step: { title: string } | FlowStep) => void; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const root = useRef<HTMLLIElement>(null);
  const add = () => {
    if (!title.trim()) return onClose();
    onAdd({ title: title.trim() });
    setTitle("");
  };
  return (
    <li
      ref={root}
      className="ef-composer"
      onBlur={(e) => {
        if (root.current?.contains(e.relatedTarget as Node)) return;
        if (title.trim()) onAdd({ title: title.trim() });
        onClose();
      }}
    >
      <input
        autoFocus
        value={title}
        maxLength={120}
        aria-label="New step"
        placeholder="What needs doing?"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") add();
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
        }}
      />
      <div className="ef-row">
        {/* keep the field focused, so leaving it doesn't add the step twice */}
        <button type="button" className="ef-btn is-main" onMouseDown={(e) => e.preventDefault()} onClick={add}>{title.trim() ? "Add" : "Close"}</button>
        <small>Enter adds it and starts the next</small>
      </div>
      {suggestions.length > 0 && (
        <div className="ef-suggest">
          <small>Standard steps you removed</small>
          {suggestions.map((s) => <button key={s.id} type="button" className="ef-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => onAdd(s)}>+ {s.title}</button>)}
        </div>
      )}
    </li>
  );
}
