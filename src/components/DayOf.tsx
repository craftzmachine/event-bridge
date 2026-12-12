// The event workspace's Day-of tab: the wedding day's run of show, per function. Plan builds it (times, places,
// vendors, owner, who else may see each item); Live runs it on the day (now / next / later, start, done, delay).
// Every change builds on the latest saved proposal. Publishing to vendors and guests comes in a later release.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { DayAudience, DayItem, EventFunction, Proposal } from "../types";
import { useConfig } from "../config/context";
import { useVendors } from "../state/vendors";
import { sheetFunctions } from "../lib/coordination";
import { eventDates, proposalTitle } from "../lib/proposal";
import { formatDate, todayISO } from "../lib/format";
import { timeLabel } from "../lib/invite";
import { waLink, waNumber } from "../lib/whatsapp";
import { toast } from "../lib/toast";
import {
  affected,
  allItems,
  applyChanges,
  AUDIENCES,
  DELAYS,
  dropItem,
  DURATIONS,
  endOf,
  fromCoordination,
  itemsOf,
  liveView,
  minsLabel,
  newItem,
  planDelay,
  putItem,
  restoreItem,
  withState,
  type TimeChange,
} from "../lib/dayOf";
import EmptyState from "./EmptyState";

type Update = (fn: (cur: Proposal) => Proposal) => void;

const nowMins = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const when = (t: string) => timeLabel(t) || "Not timed";

export default function DayOf({ p, onUpdate }: { p: Proposal; onUpdate: Update }) {
  const { catalog } = useConfig();
  const fns = sheetFunctions(p, proposalTitle(p, catalog) || "Event");
  const fnIds = fns.map((f) => f.id);
  const today = todayISO();
  const onDay = (f: EventFunction) => (f.id ? f.date === today : eventDates(p).includes(today));
  const [fnId, setFnId] = useState((fns.find(onDay) ?? fns[0]).id);
  const fn = fns.find((f) => f.id === fnId) ?? fns[0];
  const [mode, setMode] = useState<"plan" | "live">(fns.some(onDay) ? "live" : "plan");
  const items = itemsOf(p, fn.id, fnIds);

  const edit = (id: string, change: (i: DayItem) => DayItem) =>
    onUpdate((cur) => {
      const it = allItems(cur).find((i) => i.id === id);
      return it ? putItem(cur, change(it)) : cur;
    });
  const remove = (id: string) => {
    let gone: { item?: DayItem; index: number } = { index: -1 };
    onUpdate((cur) => {
      const r = dropItem(cur, id);
      gone = r;
      return r.p;
    });
    const it = items.find((i) => i.id === id);
    toast(`Removed “${it?.title || "item"}”.`, { undo: () => onUpdate((cur) => (gone.item ? restoreItem(cur, gone.item, gone.index) : cur)) });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 font-serif text-2xl text-ink">Day-of timeline</h2>
          <p className="hint">The run of show for each function. Plan it ahead; switch to Live on the day to start, finish and delay items.</p>
        </div>
        <div className="seg" role="group" aria-label="View">
          <button type="button" className={mode === "plan" ? "is-on" : ""} aria-pressed={mode === "plan"} onClick={() => setMode("plan")}>Plan</button>
          <button type="button" className={mode === "live" ? "is-on" : ""} aria-pressed={mode === "live"} onClick={() => setMode("live")}>Live</button>
        </div>
      </div>
      {fns.length > 1 && (
        <label className="field max-w-xs">
          <span>Function</span>
          <select value={fn.id} onChange={(e) => setFnId(e.target.value)}>
            {fns.map((f) => <option key={f.id} value={f.id}>{f.label}{f.date ? ` — ${formatDate(f.date)}` : ""}</option>)}
          </select>
        </label>
      )}
      {mode === "plan" ? (
        <Plan p={p} fn={fn} items={items} onUpdate={onUpdate} edit={edit} remove={remove} />
      ) : (
        <Live fn={fn} items={items} onDay={onDay(fn)} onUpdate={onUpdate} edit={edit} onPlan={() => setMode("plan")} />
      )}
    </div>
  );
}

/* ---------- Plan ---------- */

function Plan({ p, fn, items, onUpdate, edit, remove }: {
  p: Proposal;
  fn: EventFunction;
  items: DayItem[];
  onUpdate: Update;
  edit: (id: string, change: (i: DayItem) => DayItem) => void;
  remove: (id: string) => void;
}) {
  const { all } = useVendors();
  const names = useMemo(() => [...new Set(all.map((v) => v.name))].sort((a, b) => a.localeCompare(b)), [all]);
  const fromSheet = fromCoordination(p, fn);
  const [openId, setOpenId] = useState("");

  const add = () => {
    const last = items.filter((i) => i.time).at(-1);
    const item = newItem(fn.id, { time: last ? endOf(last) || last.time : "" });
    onUpdate((cur) => putItem(cur, item));
    setOpenId(item.id);
  };
  const build = () => {
    onUpdate((cur) => fromCoordination(cur, fn).reduce(putItem, cur));
    toast(`Added ${fromSheet.length} item${fromSheet.length === 1 ? "" : "s"} from the coordination sheet.`);
  };

  const tools = (
    <>
      <button type="button" className="btn-primary" onClick={add}>Add item</button>
      {fromSheet.length > 0 && <button type="button" className="btn-ghost" onClick={build}>Build from coordination sheet ({fromSheet.length})</button>}
    </>
  );

  if (!items.length)
    return (
      <EmptyState icon="list" title={`No timeline for ${fn.label} yet`} actions={tools}>
        Add the day's moments with their times, places and vendors, or start from the coordination sheet's cues.
      </EmptyState>
    );

  return (
    <>
      <div className="flex flex-wrap gap-2">{tools}</div>
      <datalist id="day-vendors">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((i) => (
          <PlanRow key={i.id} item={i} open={openId === i.id} onToggle={(o) => setOpenId(o ? i.id : "")} edit={(c) => edit(i.id, c)} onRemove={() => remove(i.id)} />
        ))}
      </ol>
      <p className="hint">Items are kept in time order. Notes and the owner stay with the team; vendors, guests and the couple will only ever see what each item is shared with.</p>
    </>
  );
}

function PlanRow({ item: i, open, onToggle, edit, onRemove }: {
  item: DayItem;
  open: boolean;
  onToggle: (open: boolean) => void;
  edit: (change: (i: DayItem) => DayItem) => void;
  onRemove: () => void;
}) {
  const [vendor, setVendor] = useState("");
  const addVendor = () => {
    const v = vendor.trim();
    if (v) edit((x) => (x.vendors.some((y) => y.toLowerCase() === v.toLowerCase()) ? x : { ...x, vendors: [...x.vendors, v] }));
    setVendor("");
  };
  const toggleAudience = (a: DayAudience, on: boolean) => edit((x) => ({ ...x, audience: on ? [...new Set([...x.audience, a])] : x.audience.filter((y) => y !== a) }));
  const summary = [i.place, i.vendors.join(", "), i.owner && `Owner: ${i.owner}`].filter(Boolean).join(" · ");
  const shared = AUDIENCES.filter((a) => i.audience.includes(a.id)).map((a) => a.label);

  return (
    <li className={`side-card m-0 flex flex-col gap-2 ${i.state === "done" ? "opacity-70" : ""}`}>
      <div className="grid grid-cols-[8.75rem_minmax(0,1fr)] items-end gap-2 sm:grid-cols-[8.75rem_minmax(0,1fr)_8rem_auto]">
        <label className="field m-0">
          <span>Time</span>
          <input type="time" value={i.time} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, time: v, planned: undefined })); }} />
        </label>
        <label className="field m-0">
          <span>What happens</span>
          <input value={i.title} maxLength={120} placeholder="e.g. Baraat arrives at the gate" autoFocus={open && !i.title} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, title: v })); }} />
        </label>
        <label className="field m-0">
          <span>Takes</span>
          <select value={i.mins} onChange={(e) => { const v = Number(e.target.value); edit((x) => ({ ...x, mins: v })); }}>
            {[...new Set([...DURATIONS, i.mins])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d ? minsLabel(d) : "A moment"}</option>)}
          </select>
        </label>
        <button type="button" className="link-btn link-danger justify-self-start" onClick={onRemove}>Remove</button>
      </div>
      {i.planned && i.planned !== i.time && <p className="hint m-0">Moved from {timeLabel(i.planned)}.</p>}
      <details open={open} onToggle={(e) => onToggle((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer text-sm text-ink-2">
          {summary || "Place, vendors, owner and sharing"}
          {shared.length > 0 && <span className="text-gold-text"> · Shared with {shared.join(", ")}</span>}
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="field m-0">
            <span>Where</span>
            <input value={i.place} maxLength={120} placeholder="e.g. Main lawn, mandap" onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, place: v })); }} />
          </label>
          <label className="field m-0">
            <span>Owner on the team</span>
            <input value={i.owner} maxLength={60} placeholder="e.g. C2 – Anu" onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, owner: v })); }} />
          </label>
          <div className="field m-0 sm:col-span-2">
            <span>Vendors involved</span>
            {i.vendors.length > 0 && (
              <ul className="m-0 mb-2 flex list-none flex-wrap gap-2 p-0">
                {i.vendors.map((v) => (
                  <li key={v} className="flex items-center gap-1 rounded-md border border-line bg-paper-2 px-2 py-1 text-sm text-ink">
                    {v}
                    <button type="button" className="border-0 bg-transparent px-1 text-ink-2" aria-label={`Remove ${v}`} onClick={() => edit((x) => ({ ...x, vendors: x.vendors.filter((y) => y !== v) }))}>×</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input list="day-vendors" value={vendor} maxLength={80} placeholder="Type or pick from your vendors" aria-label="Add a vendor"
                onChange={(e) => setVendor(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addVendor(); } }} />
              <button type="button" className="btn-ghost" onClick={addVendor} disabled={!vendor.trim()}>Add</button>
            </div>
          </div>
          <fieldset className="field m-0 border-0 p-0 sm:col-span-2">
            <span>Also share with</span>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {AUDIENCES.map((a) => (
                <label key={a.id} className="flex items-center gap-2 whitespace-nowrap text-sm text-ink" title={a.hint}>
                  {/* inline size: .field input rules would stretch it */}
                  <input type="checkbox" style={{ width: 16, height: 16, minHeight: 0, margin: 0 }} checked={i.audience.includes(a.id)} onChange={(e) => toggleAudience(a.id, e.target.checked)} />
                  {a.label}
                </label>
              ))}
            </div>
            <small className="hint">Tagged vendors always see their own items. Leave all unticked to keep it with the team.</small>
          </fieldset>
          <label className="field m-0 sm:col-span-2">
            <span>Team notes</span>
            <textarea rows={2} value={i.notes} maxLength={600} placeholder="Only the team sees these" onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, notes: v })); }} />
          </label>
        </div>
      </details>
    </li>
  );
}

/* ---------- Live ---------- */

function Live({ fn, items, onDay, onUpdate, edit, onPlan }: {
  fn: EventFunction;
  items: DayItem[];
  onDay: boolean;
  onUpdate: Update;
  edit: (id: string, change: (i: DayItem) => DayItem) => void;
  onPlan: () => void;
}) {
  const [clock, setClock] = useState(nowMins);
  useEffect(() => {
    const t = window.setInterval(() => setClock(nowMins()), 30_000);
    return () => {
      window.clearInterval(t);
    };
  }, []);
  const [delayId, setDelayId] = useState("");
  const v = liveView(items, onDay ? clock : null);

  if (!items.length)
    return (
      <EmptyState icon="list" title={`Nothing to run for ${fn.label} yet`} actions={<button type="button" className="btn-primary" onClick={onPlan}>Plan the timeline</button>}>
        Add the day's moments in Plan first, then come back here on the day.
      </EmptyState>
    );

  const setState = (i: DayItem, s: DayItem["state"]) => {
    // starting the next item finishes whatever is still on
    onUpdate((cur) => {
      let next = cur;
      if (s === "live") for (const x of allItems(cur).filter((y) => y.fn === i.fn && y.state === "live" && y.id !== i.id)) next = putItem(next, withState(x, "done"));
      const it = allItems(next).find((y) => y.id === i.id);
      return it ? putItem(next, withState(it, s)) : next;
    });
  };

  const card = (i: DayItem, actions: ReactNode, tone = "") => (
    <div className={`side-card m-0 flex flex-col gap-2 ${tone}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="font-serif text-xl text-ink">{i.title || "Untitled item"}</strong>
        <span className="text-sm text-ink-2">
          {when(i.time)}{endOf(i) && ` – ${timeLabel(endOf(i))}`}
          {i.planned && i.planned !== i.time && <s className="ml-2 text-stone">{timeLabel(i.planned)}</s>}
        </span>
      </div>
      {(i.place || i.vendors.length > 0) && <p className="m-0 text-sm text-ink-2">{[i.place, i.vendors.join(", ")].filter(Boolean).join(" · ")}</p>}
      {i.notes && <p className="m-0 text-sm text-stone">{i.notes}</p>}
      {delayId === i.id ? <DelayPanel item={i} items={items} label={fn.label} onUpdate={onUpdate} onClose={() => setDelayId("")} /> : <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
  const delayBtn = (i: DayItem) => i.time && <button type="button" className="btn-ghost" onClick={() => setDelayId(i.id)}>Delay…</button>;

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm text-ink-2">
        {onDay ? <>Now <strong className="text-ink">{timeLabel(`${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`)}</strong></> : fn.date ? `${fn.label} is on ${formatDate(fn.date)}. You can still practise here.` : "This function has no date yet."}
        {` · ${v.done.length} of ${items.length} done`}
      </p>
      {v.lateBy > 0 && v.next && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink" role="status">
          <span>Running {minsLabel(v.lateBy)} behind: “{v.next.title}” was due at {timeLabel(v.next.time)}.</span>
          {delayId !== v.next.id && <button type="button" className="btn-ghost" onClick={() => setDelayId(v.next!.id)}>Delay it…</button>}
        </div>
      )}

      {v.now.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="On now">
          <h3 className="m-0 font-caps text-xs tracking-wider text-gold-text">On now</h3>
          {v.now.map((i) => <div key={i.id}>{card(i, <>
            <button type="button" className="btn-primary" onClick={() => setState(i, "done")}>Done</button>
            {delayBtn(i)}
            <button type="button" className="link-btn" onClick={() => setState(i, "todo")}>Not started</button>
          </>, "border-gold")}</div>)}
        </section>
      )}
      {v.next && (
        <section className="flex flex-col gap-2" aria-label="Next">
          <h3 className="m-0 font-caps text-xs tracking-wider text-gold-text">Next</h3>
          {card(v.next, <>
            <button type="button" className="btn-primary" onClick={() => setState(v.next!, "live")}>Start</button>
            {delayBtn(v.next)}
            <button type="button" className="link-btn" onClick={() => setState(v.next!, "done")}>Mark done</button>
          </>)}
        </section>
      )}
      {v.later.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Later">
          <h3 className="m-0 font-caps text-xs tracking-wider text-gold-text">Later</h3>
          <ol className="side-card m-0 flex list-none flex-col p-0">
            {v.later.map((i) => (
              <li key={i.id} className="flex flex-col gap-2 border-0 border-b border-line px-4 py-3 last:border-b-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="w-20 shrink-0 text-sm text-ink">{when(i.time)}{i.planned && i.planned !== i.time && <s className="block text-2xs text-stone">{timeLabel(i.planned)}</s>}</span>
                  <span className="min-w-0 flex-1 text-ink">{i.title || "Untitled item"}{i.vendors.length > 0 && <small className="block text-ink-2">{i.vendors.join(", ")}</small>}</span>
                  {delayId !== i.id && i.time && <button type="button" className="link-btn" onClick={() => setDelayId(i.id)}>Delay…</button>}
                </div>
                {delayId === i.id && <DelayPanel item={i} items={items} label={fn.label} onUpdate={onUpdate} onClose={() => setDelayId("")} />}
              </li>
            ))}
          </ol>
        </section>
      )}
      {!v.now.length && !v.next && <p className="m-0 text-ink">Everything for {fn.label} is done.</p>}
      {v.done.length > 0 && (
        <details className="side-card m-0">
          <summary className="cursor-pointer text-sm text-ink-2">Done ({v.done.length})</summary>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
            {v.done.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 text-sm text-ink-2">
                <span className="w-20">{when(i.time)}</span>
                <span className="flex-1">{i.title}</span>
                <button type="button" className="link-btn" onClick={() => edit(i.id, (x) => withState(x, "todo"))}>Undo</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="hint">Changes are saved on this device. Sending them to vendors and guests is coming next; for now, use the WhatsApp links after a delay.</p>
    </div>
  );
}

function DelayPanel({ item, items, label, onUpdate, onClose }: { item: DayItem; items: DayItem[]; label: string; onUpdate: Update; onClose: () => void }) {
  const { all } = useVendors();
  const [mins, setMins] = useState(15);
  const [scope, setScope] = useState<"one" | "after">("after");
  const [done, setDone] = useState<TimeChange[] | null>(null);
  const changes = done ?? planDelay(items, item.id, mins, scope);
  const who = affected(items, changes.map((c) => c.id));
  const phoneOf = (name: string) => waNumber(all.find((v) => v.name.trim().toLowerCase() === name.toLowerCase())?.phone);
  const message = (name: string) => {
    const mine = changes.filter((c) => items.find((i) => i.id === c.id)?.vendors.some((v) => v.trim().toLowerCase() === name.toLowerCase()));
    const lines = (mine.length ? mine : changes).map((c) => `• ${c.title || "Item"}: ${timeLabel(c.from)} → ${timeLabel(c.to)}`);
    return `Hello ${name}, a timing change for the ${label}:\n${lines.join("\n")}\nPlease plan accordingly. Thank you.`;
  };

  const apply = () => {
    const before = new Map(items.map((i) => [i.id, { time: i.time, planned: i.planned }]));
    const made = changes;
    onUpdate((cur) => applyChanges(cur, made));
    setDone(made);
    toast(`Moved ${made.length} item${made.length === 1 ? "" : "s"} by ${minsLabel(Math.abs(mins))}.`, {
      undo: () => onUpdate((cur) => ({ ...cur, dayOf: { items: allItems(cur).map((i) => (made.some((c) => c.id === i.id) ? { ...i, ...before.get(i.id) } : i)) } })),
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line bg-paper-2 p-3">
      {!done && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {DELAYS.map((d) => (
              <button key={d} type="button" className={mins === d ? "btn-primary" : "btn-ghost"} aria-pressed={mins === d} onClick={() => setMins(d)}>+{d} min</button>
            ))}
            <label className="flex items-center gap-2 text-sm text-ink-2">
              or
              <input type="number" className="w-20" value={mins} min={-180} max={240} step={5} aria-label="Minutes to move (negative brings it forward)"
                onChange={(e) => setMins(Math.max(-180, Math.min(240, Math.round(Number(e.target.value) || 0))))} />
              min
            </label>
          </div>
          <div className="seg" role="group" aria-label="What moves">
            <button type="button" className={scope === "after" ? "is-on" : ""} aria-pressed={scope === "after"} onClick={() => setScope("after")}>This and everything after</button>
            <button type="button" className={scope === "one" ? "is-on" : ""} aria-pressed={scope === "one"} onClick={() => setScope("one")}>Only this item</button>
          </div>
        </>
      )}
      {changes.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {changes.map((c) => (
            <li key={c.id} className="flex gap-3 text-ink"><span className="w-36 shrink-0 text-ink-2">{timeLabel(c.from)} → <strong className="text-ink">{timeLabel(c.to)}</strong></span>{c.title || "Untitled item"}</li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-ink-2">Pick how many minutes to move it.</p>
      )}
      {changes.length > 0 && (
        <div className="text-sm text-ink-2">
          {who.vendors.length || who.allVendors || who.couple || who.guests ? (
            <>
              <p className="m-0">
                {done ? "Let them know:" : "This affects:"} {[...who.vendors, who.allVendors && "all vendors", who.couple && "the couple", who.guests && "guests"].filter(Boolean).join(", ")}
              </p>
              {done && who.vendors.length > 0 && (
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                  {who.vendors.map((n) => (
                    <li key={n}>
                      <a className="btn-ghost" href={waLink(phoneOf(n), message(n))} target="_blank" rel="noopener noreferrer">WhatsApp {n}{phoneOf(n) ? "" : " (pick contact)"}</a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="m-0">Only the team is affected: none of these items has vendors or sharing set.</p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {done ? (
          <button type="button" className="btn-primary" onClick={onClose}>Close</button>
        ) : (
          <>
            <button type="button" className="btn-primary" disabled={!changes.length} onClick={apply}>Move {changes.length || ""} item{changes.length === 1 ? "" : "s"}</button>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}
