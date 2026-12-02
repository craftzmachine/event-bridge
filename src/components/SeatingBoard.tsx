// Seat the guests on the floor plan: drag a household (or tap it, then tap a table) onto a table or a seat;
// auto-seat fills the rest keeping households and groups together. Drawn on the same Konva canvas as the layout editor.
import { lazy, Suspense, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { LayoutItem, Proposal } from "../types";
import { useConfig } from "../config/context";
import { KINDS } from "../lib/layout";
import { autoSeat, colourLegend, freeSeats, guestOf, householdsFor, issues, mealCounts, mealLine, normalise, seatAt, seatedKeys, tableOf, tablesOf, tidy, toneFor as toneOfGuest, unseat, type ColourBy, type Plan } from "../lib/seating";
import type { CanvasHandle, Tone } from "./layout/PlanCanvas";
import { usePlanView } from "./layout/planView";
import EmptyState from "./EmptyState";
import CapacityBar from "./layout/CapacityBar";
import { toast } from "../lib/toast";

const PlanCanvas = lazy(() => import("./layout/PlanCanvas"));

type Update = (fn: (cur: Proposal) => Proposal) => void;
const SIDE_TONE: Record<string, Tone> = { bride: "gold", groom: "ink2", both: "taupe", "": "stone" };
/** a seat tone as its CSS token, for the legend dots */
const TONE_VAR: Record<Tone, string> = { gold: "gold", ink2: "ink-2", taupe: "taupe", stone: "stone", danger: "danger", accent: "primary-accent" };

/** `layoutHref`: where "Open the layout" goes (a standalone floor plan lives under #/plans, not #/events) */
export default function SeatingBoard({ p, fnId, onUpdate, full = false, layoutHref = `#/events/${p.id}/layout` }: { p: Proposal; fnId: string; onUpdate: Update; full?: boolean; layoutHref?: string }) {
  const { brand } = useConfig();
  const layout = p.layouts?.[fnId];
  const tables = useMemo(() => tablesOf(layout), [layout]);
  const { plan, displaced } = useMemo(() => normalise(p.seating?.[fnId], tables), [p.seating, fnId, tables]);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const households = useMemo(() => householdsFor(p, fnId, unconfirmed), [p, fnId, unconfirmed]);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [openTable, setOpenTable] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ guestId: string; x: number; y: number } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const canvas = useRef<CanvasHandle>(null);
  const [view, setView] = usePlanView();

  const seated = seatedKeys(plan);
  const byId = new Map(households.map((h) => [h.guest.id, h]));
  const allGuests = new Map((p.guestList?.guests ?? []).map((g) => [g.id, g]));
  const toSeat = households.map((h) => ({ h, left: h.people.filter((x) => !seated.has(x.key)) })).filter((x) => x.left.length);
  const shown = toSeat.filter((x) => !q.trim() || x.h.guest.name.toLowerCase().includes(q.trim().toLowerCase()));
  const totalPeople = households.reduce((n, h) => n + h.people.length, 0);
  const capacity = tables.reduce((n, t) => n + (t.seats ?? 0), 0);
  const problems = issues(p, fnId, plan, displaced);
  // finding a guest who already has a seat: each matching household with the tables they sit at
  const found = q.trim()
    ? households
        .filter((h) => h.guest.name.toLowerCase().includes(q.trim().toLowerCase()))
        .map((h) => ({ h, at: [...new Set(h.people.map((x) => tableOf(plan, x.key)).filter((t): t is string => !!t))] }))
        .filter((x) => x.at.length)
    : [];
  const showTable = (id: string) => {
    const t = tables.find((x) => x.id === id);
    if (!t) return;
    setOpenTable(id);
    canvas.current?.zoomBy(1.3);
    canvas.current?.centreOn(t.x, t.y);
  };
  const tableName = (id: string) => {
    const t = tables.find((x) => x.id === id);
    return t?.label || (t ? KINDS[t.kind].label : "Table");
  };
  /** names a table ("Bride's family 1"), on the floor plan itself */
  const renameTable = (id: string, label: string) =>
    onUpdate((cur) => {
      const l = cur.layouts?.[fnId];
      if (!l) return cur;
      return { ...cur, layouts: { ...cur.layouts, [fnId]: { ...l, items: l.items.map((it) => (it.id === id ? { ...it, label: label.slice(0, 40) } : it)) } } };
    });

  const save = (next: Plan) => onUpdate((cur) => ({ ...cur, seating: { ...(cur.seating ?? {}), [fnId]: next } }));

  /** seat a household's unseated people (or all of them, to move) at a table, from a seat if given */
  const place = (guestId: string, tableId: string, seat?: number) => {
    const h = byId.get(guestId);
    if (!h) return;
    const notYet = h.people.filter((x) => !seated.has(x.key)).map((x) => x.key);
    const keys = notYet.length ? notYet : h.people.map((x) => x.key);
    const t = tables.find((x) => x.id === tableId);
    const next = seatAt(plan, tableId, keys, seat);
    if (!next) {
      setNote(`${t?.label || "That table"} has ${freeSeats(plan, tableId)} free seat${freeSeats(plan, tableId) === 1 ? "" : "s"}; ${h.guest.name} need${keys.length === 1 ? "s" : ""} ${keys.length}.`);
      return;
    }
    setNote("");
    save(next);
    setPicked(null);
  };

  // dragging a household from the list: a chip follows the pointer, and the drop target is whatever table is under it
  const startDrag = (e: RPointerEvent<HTMLElement>, guestId: string) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer already ended */
    }
    setDragging({ guestId, x: e.clientX, y: e.clientY });
  };
  const tableAt = (x: number, y: number) => {
    const hit = canvas.current?.hitAt(x, y);
    return hit && tables.some((t) => t.id === hit.itemId) ? hit : null;
  };
  const moveDrag = (e: RPointerEvent<HTMLElement>) => {
    if (!dragging) return;
    setDragging({ ...dragging, x: e.clientX, y: e.clientY });
    setOver(tableAt(e.clientX, e.clientY)?.itemId ?? null);
  };
  const endDrag = (e: RPointerEvent<HTMLElement>) => {
    if (!dragging) return;
    const hit = tableAt(e.clientX, e.clientY);
    if (hit) place(dragging.guestId, hit.itemId, hit.seat);
    else setPicked((cur) => (cur === dragging.guestId ? null : dragging.guestId));
    setDragging(null);
    setOver(null);
  };

  if (!layout || !tables.length)
    return (
      <EmptyState icon="pin" title={layout ? "No tables in this plan" : "Draw the floor plan first"} actions={<a className="btn-primary" href={layoutHref}>Open the layout</a>}>
        Seating uses the tables on this function's floor plan. Add round tables, long tables or chair rows there, then come back to seat your guests.
      </EmptyState>
    );

  const table = openTable ? tables.find((t) => t.id === openTable) : null;
  // seats coloured by side, group or meal, with the legend and the caterer's meal counts
  const legend = colourLegend(plan, allGuests, view.colourBy);
  const meals = mealCounts(plan, allGuests);
  const toneFor = (t: LayoutItem, i: number): Tone | undefined => {
    const k = plan[t.id]?.[i];
    return k ? toneOfGuest(legend, allGuests.get(guestOf(k)), view.colourBy) : undefined;
  };
  const seatName = (t: LayoutItem, i: number) => {
    const k = plan[t.id]?.[i];
    return k ? allGuests.get(guestOf(k))?.name ?? "Guest" : `${t.label || KINDS[t.kind].label}: empty seat`;
  };
  const dropping = dragging && over ? tables.find((t) => t.id === over) : null;

  return (
    <div className={full ? "grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-3 lg:grid-cols-[280px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]" : "grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]"}>
      <aside className={`grid content-start gap-3 rounded-lg border border-line bg-card p-4 ${full ? "max-h-[30dvh] overflow-auto lg:max-h-none lg:min-h-0" : "lg:max-h-[78vh] lg:overflow-auto"}`}>
        <div>
          <h3 className="m-0 text-sm font-medium text-ink-2">To seat</h3>
          <p className="m-0 mt-1 text-xs text-stone">{seated.size} of {totalPeople} seated · {capacity} seats</p>
        </div>
        <label className="check min-h-0 text-xs">
          <input type="checkbox" checked={unconfirmed} onChange={(e) => setUnconfirmed(e.target.checked)} />
          Include guests who haven't replied or said maybe
        </label>
        <input className="search" type="search" placeholder="Find a guest" aria-label="Find a guest, seated or not" value={q} onChange={(e) => setQ(e.target.value)} />
        {found.length > 0 && (
          <div className="grid gap-1">
            <p className="m-0 text-[11px] font-medium text-stone">Seated</p>
            <ul className="m-0 grid list-none gap-1 p-0">
              {found.slice(0, 8).map(({ h, at }) => (
                <li key={h.guest.id} className="flex flex-wrap items-center gap-1 text-sm">
                  <span className="min-w-0 flex-1 truncate text-ink">{h.guest.name}</span>
                  {at.map((id) => (
                    <button key={id} type="button" className="link-btn text-xs" onClick={() => showTable(id)} title="Show this table on the plan">{tableName(id)}</button>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {shown.map(({ h, left }) => (
            <li key={h.guest.id}>
              <button type="button" aria-pressed={picked === h.guest.id}
                onPointerDown={(e) => startDrag(e, h.guest.id)} onPointerMove={moveDrag} onPointerUp={endDrag}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPicked(picked === h.guest.id ? null : h.guest.id); } }}
                className={`flex w-full cursor-grab touch-none items-center gap-2 rounded-md border border-solid px-3 py-2 text-left text-sm ${picked === h.guest.id ? "border-gold bg-gold-soft" : "border-line bg-paper"}`}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--${SIDE_TONE[h.guest.side] === "ink2" ? "ink-2" : SIDE_TONE[h.guest.side]})` }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-ink">{h.guest.name}</span>
                {!h.confirmed && <span className="text-xs text-stone">?</span>}
                <span className="tabular-nums text-xs text-ink-2">{left.length}</span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="py-4 text-center text-xs text-stone">{toSeat.length ? (found.length ? "Everyone matching has a seat." : "No one matches.") : totalPeople ? "Everyone has a seat." : "No confirmed guests yet. Tick the box above to seat people ahead of their reply."}</li>}
        </ul>
        <div className="grid gap-2 border-0 border-t border-solid border-line pt-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-2">Colour by</span>
            <div className="flex overflow-hidden rounded-sm border border-solid border-line" role="group" aria-label="Colour seats by">
              {(["side", "group", "meal"] as ColourBy[]).map((b) => (
                <button key={b} type="button" aria-pressed={view.colourBy === b} onClick={() => setView({ colourBy: b })}
                  className={`border-0 px-2.5 py-1 text-xs capitalize ${view.colourBy === b ? "bg-primary text-on-primary" : "bg-card text-ink-2"}`}>{b}</button>
              ))}
            </div>
          </div>
          {legend.length > 0 ? (
            <ul className="m-0 grid list-none gap-1 p-0 text-xs" aria-label="Key">
              {legend.map((e) => (
                <li key={e.key} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--${TONE_VAR[e.tone]})` }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-ink">{e.label}</span>
                  <span className="tabular-nums text-stone">{e.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-xs text-stone">Seat people to see the colours.</p>
          )}
          {Object.keys(meals.total).length > 0 && <p className="m-0 text-xs text-ink-2"><span className="text-stone">Meals seated:</span> {mealLine(meals.total)}</p>}
        </div>
      </aside>

      <div className={full ? "flex min-h-0 min-w-0 flex-col" : "min-w-0"}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary btn-sm" disabled={!toSeat.length} onClick={() => {
            const r = autoSeat(plan, tables, households);
            save(r.plan);
            setNote(r.left ? `${r.left} still need a seat: add tables or seats in the layout.` : "Everyone has a seat. Drag anyone to move them.");
          }}>Auto-seat</button>
          <button type="button" className="btn-ghost btn-sm" disabled={!seated.size} onClick={() => { const before = plan; save(unseat(plan, [...seated])); toast("Everyone's off their seats.", { undo: () => save(before) }); }}>Clear all</button>
          {problems.some((x) => x.kind === "not-coming") && <button type="button" className="btn-ghost btn-sm" onClick={() => save(tidy(p, fnId, plan))}>Remove people not coming</button>}
          <button type="button" className="btn-ghost btn-sm ml-auto" disabled={busy} onClick={async () => {
            setBusy(true);
            try {
              const { downloadSeating } = await import("../lib/exportSeating");
              await downloadSeating(p, fnId, layout, plan, brand, view.units);
            } finally {
              setBusy(false);
            }
          }}>{busy ? "Preparing…" : "Download seating PDF"}</button>
        </div>
        {(note || picked) && (
          <p className="m-0 mb-2 text-sm text-gold-text" role="status">
            {picked ? `Now tap a table for ${byId.get(picked)?.guest.name}.` : note}
          </p>
        )}
        <CapacityBar seats={capacity} guests={totalPeople} seated={seated.size} />
        <div className={full ? "min-h-0 flex-1" : undefined}>
        <Suspense fallback={<div className="grid h-80 place-items-center rounded-lg border border-line bg-paper-2 text-sm text-stone">Opening the seating plan…</div>}>
          <PlanCanvas ref={canvas} fill={full} layout={layout} mode="seat" grid={false} selected={openTable ? [openTable] : []} highlight={over}
            seatTone={toneFor} seatTitle={seatName} seatName={(t, i) => { const k = plan[t.id]?.[i]; return k ? allGuests.get(guestOf(k))?.name : undefined; }}
            look={view.look} minimap rulers={view.rulers}
            tableTitle={(t) => `${t.label || KINDS[t.kind].label} · ${(plan[t.id] ?? []).filter(Boolean).length}/${t.seats}`}
            onSelect={() => setOpenTable(null)}
            onTableClick={(id, seat) => (picked ? place(picked, id, seat) : setOpenTable(id))}
            ariaLabel="Seating plan. Choose a guest from the list, then a table." />
        </Suspense>
        </div>
        {dropping && <p className="m-0 mt-1 text-xs text-gold-text" role="status">{dropping.label || "Table"}: {freeSeats(plan, dropping.id)} free</p>}
        {/* tables as buttons, for keyboards and screen readers */}
        <ul className="sr-only">
          {tables.map((t) => (
            <li key={t.id}><button type="button" onClick={() => (picked ? place(picked, t.id) : setOpenTable(t.id))}>{`${t.label || "Table"}, ${(plan[t.id] ?? []).filter(Boolean).length} of ${t.seats} seated`}</button></li>
          ))}
        </ul>

        {table && (
          <section className="mt-3 rounded-lg border border-line bg-card p-4" aria-labelledby="table-title">
            <div className="mb-2 flex items-center gap-2">
              <h3 id="table-title" className="m-0 mr-auto font-serif text-xl text-ink">{table.label || KINDS[table.kind].label} <span className="text-sm text-stone">· {(plan[table.id] ?? []).filter(Boolean).length} of {table.seats}</span></h3>
              {meals.byTable[table.id] && <span className="text-xs text-ink-2">{mealLine(meals.byTable[table.id])}</span>}
              <button type="button" className="link-btn" onClick={() => save(unseat(plan, (plan[table.id] ?? []).filter((k): k is string => !!k)))}>Clear table</button>
              <button type="button" className="vd-close" aria-label="Close" onClick={() => setOpenTable(null)}>×</button>
            </div>
            <label className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-2">
              Table name
              <input type="text" maxLength={40} value={table.label ?? ""} placeholder={`e.g. Bride's family 1`} onChange={(e) => renameTable(table.id, e.target.value)}
                className="min-w-0 flex-1 rounded-sm border border-line bg-paper px-2 py-1 text-sm text-ink" />
            </label>
            <ol className="m-0 grid gap-1 pl-5 text-sm sm:grid-cols-2">
              {(plan[table.id] ?? []).map((k, i) => (
                <li key={i} className="text-ink">
                  {k ? (
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate">{allGuests.get(guestOf(k))?.name ?? "Guest"}</span>
                      <button type="button" className="link-btn text-xs" onClick={() => save(unseat(plan, [k]))}>Unseat</button>
                    </span>
                  ) : <span className="text-stone">Empty</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {problems.length > 0 && (
          <section className="mt-3 rounded-lg border border-danger-line bg-danger-soft p-4 text-sm text-danger-ink" aria-label="Needs attention">
            <ul className="m-0 grid gap-1 pl-5">{problems.slice(0, 8).map((x, i) => <li key={i}>{x.text}</li>)}</ul>
            {problems.length > 8 && <p className="m-0 mt-1">…and {problems.length - 8} more.</p>}
          </section>
        )}
      </div>

      {dragging && (
        <div className="pointer-events-none fixed z-50 rounded-md border border-solid border-gold bg-card px-3 py-1.5 text-sm text-ink shadow-lg" style={{ left: dragging.x + 12, top: dragging.y + 12 }}>
          {byId.get(dragging.guestId)?.guest.name}
        </div>
      )}
    </div>
  );
}

