import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import ItemList from "../components/vendorManager/ItemList";
import VendorPanel from "../components/vendorManager/VendorPanel";
import PasteList from "../components/vendorManager/PasteList";
import { useConfig } from "../config/context";
import { putBack, toast, useIntent } from "../lib/toast";
import { formatDate, todayISO } from "../lib/format";
import { downloadList, readListFile } from "../state/local";
import { useVendors } from "../state/vendors";
import { useVendorSheets, VENDOR_MANAGER_FORMAT } from "../state/vendorManager";
import {
  applyCall, assigneesOf, blankRow, cleanSheet, counts, duplicateSheet, filterRows, isVmSheet, newSheet, outcomeLabel, outcomeTone,
  rowsFromParsed, starterRows, summary, vendorKey, VM_VIEWS, type VmEvent, type VmRow, type VmSheet, type VmView,
} from "../lib/vendorManager";

type Store = ReturnType<typeof useVendorSheets>;

function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const fn = () => setOn(m.matches);
    fn();
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  }, [query]);
  return on;
}

/**
 * #/vendor-manager: vendor coordination checklists, one per event, and #/vendor-manager/<id>: one checklist.
 * Standalone: the event is typed in, nothing comes from or goes to a proposal. Vendor names are suggested from the
 * rolodex (read only).
 */
export default function VendorManager({ path, account }: { path: string[]; account: string }) {
  const store = useVendorSheets();
  const sheets = useMemo(() => store.list.map((s) => cleanSheet(s) ?? s), [store.list]);
  const id = path[0];
  const open = id ? sheets.find((s) => s.id === id) : undefined;

  const create = () => {
    const s = newSheet();
    store.save(s);
    location.hash = `#/vendor-manager/${s.id}`;
  };
  useIntent("new", create);

  if (id && !open) {
    return (
      <div className="ev-page">
        <PageHeader help="vendor-manager" crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "Vendor Manager", href: "#/vendor-manager" }]} title="Checklist not found" />
        <main className="ev-main"><p>This checklist isn't on this device. <a href="#/vendor-manager">Back to all checklists</a></p></main>
      </div>
    );
  }
  return open ? <Sheet key={open.id} sheet={open} store={store} account={account} /> : <List sheets={sheets} store={store} onNew={create} />;
}

function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return <span className="vm-bar" role="img" aria-label={`${done} of ${total} confirmed`}><span style={{ width: `${pct}%` }} /></span>;
}

function List({ sheets, store, onNew }: { sheets: VmSheet[]; store: Store; onNew: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const today = todayISO();
  const sorted = [...sheets].sort((a, b) => (b.event.date || "").localeCompare(a.event.date || "") || b.updatedAt.localeCompare(a.updatedAt));

  async function importFile(file: File | undefined) {
    if (!file) return;
    const items = await readListFile(file, VENDOR_MANAGER_FORMAT, isVmSheet);
    const clean = items?.map(cleanSheet).filter((s): s is VmSheet => !!s);
    setMsg(clean ? `Imported ${store.importMany(clean)} checklist${clean.length === 1 ? "" : "s"}.` : "That file isn't a Vendor Manager export.");
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="ev-page">
      <PageHeader help="vendor-manager"
        crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "Vendor Manager" }]}
        title="Vendor Manager"
        subtitle="One checklist per event: who's supplying what, who's been called, and what's still open."
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>Import</button>
            <button type="button" className="btn-ghost" disabled={!sheets.length} onClick={() => downloadList(`Vendor_Manager_${today}.json`, VENDOR_MANAGER_FORMAT, sheets)}>Export</button>
            <button type="button" className="btn-primary" onClick={onNew}>New checklist</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
          </>
        }
      />
      <main className="ev-main">
        {msg && <p className="toast" role="status">{msg}</p>}
        {!sorted.length ? (
          <EmptyState icon="phone" title="No checklists yet" actions={<button type="button" className="btn-primary" onClick={onNew}>Start a checklist</button>}>
            Paste the event's list of what's needed, then log each vendor call in one tap and share it as Excel.
          </EmptyState>
        ) : (
          <ul className="vm-sheets">
            {sorted.map((s) => {
              const n = counts(s.rows, today);
              return (
                <li key={s.id}>
                  <a className="vm-sheet-link" href={`#/vendor-manager/${s.id}`}>
                    <span className="vm-sheet-main">
                      <strong>{s.event.name || "Untitled event"}</strong>
                      <span>{[s.event.date && formatDate(s.event.date), s.event.location].filter(Boolean).join(" · ") || "No date or place yet"}</span>
                    </span>
                    <span className="vm-sheet-stats">
                      <span>{n.confirmed} of {n.rows} confirmed</span>
                      <Progress done={n.confirmed} total={n.rows} />
                      <small>{n.toCall} to call{n.followUps ? ` · ${n.followUps} follow-up` : ""}{n.overdue ? ` · ${n.overdue} overdue` : ""}</small>
                    </span>
                  </a>
                  <span className="vm-sheet-actions">
                    <button type="button" className="link-btn" onClick={() => { store.save(duplicateSheet(s)); toast("Copied, with calls and notes cleared."); }}>Duplicate</button>
                    <button type="button" className="link-btn" onClick={() => {
                      const at = store.list.findIndex((x) => x.id === s.id);
                      const was = store.list[at];
                      store.remove(s.id);
                      toast(`Deleted ${s.event.name || "the checklist"}.`, { undo: () => store.restore(was, at) });
                    }}>Delete</button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

/** a small modal in the app's dialog style (a bottom sheet on phones) */
function Modal({ title, onClose, children, className = "" }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  // no close() on cleanup: it fires onClose, and React's dev double-run would dismiss the dialog
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return createPortal(
    <dialog ref={ref} className={`venue-dialog xi ${className}`} onClose={onClose} aria-label={title}>
      <header className="xi-head">
        <h2>{title}</h2>
        <button type="button" className="vd-close" onClick={onClose} aria-label="Close">×</button>
      </header>
      <div className="xi-body">{children}</div>
    </dialog>,
    document.body,
  );
}

function DetailsDialog({ event, onSave, onClose }: { event: VmEvent; onSave: (e: VmEvent) => void; onClose: () => void }) {
  const [e, setE] = useState(event);
  const set = (patch: Partial<VmEvent>) => setE((cur) => ({ ...cur, ...patch }));
  return (
    <Modal title="Event details" onClose={onClose}>
      <form className="vm-details" onSubmit={(ev) => { ev.preventDefault(); onSave(e); }}>
        <label className="field"><span>Event name</span><input autoFocus value={e.name} maxLength={120} placeholder="e.g. Bridal shower" onChange={(x) => set({ name: x.target.value })} /></label>
        <label className="field"><span>Location</span><input value={e.location} maxLength={160} placeholder="Venue and city" onChange={(x) => set({ location: x.target.value })} /></label>
        <label className="field"><span>Date</span><input type="date" value={e.date} onChange={(x) => set({ date: x.target.value })} /></label>
        <label className="field"><span>Coordinator</span><input value={e.coordinator} maxLength={80} placeholder="Who's running it" onChange={(x) => set({ coordinator: x.target.value })} /></label>
        <div className="xi-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function Sheet({ sheet, store, account }: { sheet: VmSheet; store: Store; account: string }) {
  const { brand } = useConfig();
  const vendors = useVendors();
  const narrow = useMedia("(max-width: 900px)");
  const today = todayISO();
  const [view, setView] = useState<VmView>("all");
  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState(() => !sheet.event.name && !sheet.rows.length);
  const [pasting, setPasting] = useState(false);
  const [busy, setBusy] = useState(false);

  const edit = (fn: (s: VmSheet) => VmSheet) => store.update(sheet.id, (cur) => ({ ...fn(cleanSheet(cur) ?? cur), updatedAt: new Date().toISOString() }));
  const setRows = (fn: (rows: VmRow[]) => VmRow[]) => edit((s) => ({ ...s, rows: fn(s.rows) }));
  const patchRow = (id: string, patch: Partial<VmRow>) => setRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  // a vendor's name and phone are shared by everything they supply
  const patchVendor = (id: string, patch: { vendor?: string; phone?: string }) =>
    setRows((rows) => {
      const key = vendorKey(rows.find((r) => r.id === id)?.vendor ?? "");
      return rows.map((r) => (r.id === id || (key && vendorKey(r.vendor) === key) ? { ...r, ...patch } : r));
    });
  const focusPanel = () => requestAnimationFrame(() => document.getElementById("vm-panel-req")?.focus());
  const addBlank = () => {
    const row = blankRow("vendors");
    setRows((rows) => [...rows, row]);
    setView("all");
    setQ("");
    setAssignee("");
    setSelectedId(row.id);
    focusPanel();
  };
  const remove = (row: VmRow) => {
    const at = sheet.rows.findIndex((r) => r.id === row.id);
    setRows((rows) => rows.filter((r) => r.id !== row.id));
    setSelectedId(null);
    toast(`Removed ${row.requirement || "the item"}.`, { undo: () => setRows((rows) => putBack(rows, row, at)) });
  };

  const sum = summary(sheet, today);
  const people = assigneesOf(sheet.rows);
  const shown = filterRows(sheet.rows, { view, q, assignee });
  const selected = selectedId ? sheet.rows.find((r) => r.id === selectedId) ?? null : null;
  const viewCount: Record<VmView, number> = { "to-call": sum.toCall, "follow-up": sum.followUps, confirmed: sum.confirmed, all: sum.rows };
  const title = sheet.event.name || "Untitled event";
  const line = [sheet.event.date && formatDate(sheet.event.date), sheet.event.location, sheet.event.coordinator && `Coordinator: ${sheet.event.coordinator}`].filter(Boolean).join(" · ");

  async function download() {
    setBusy(true);
    try {
      const { downloadVendorWorkbook } = await import("../lib/exportVendorManager");
      await downloadVendorWorkbook(sheet, brand);
    } catch {
      toast("Couldn't make the Excel file. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const panel = selected && (
    <VendorPanel
      row={selected}
      rows={sheet.rows}
      rolodex={vendors.all}
      company={brand.company}
      onPatch={(p) => patchRow(selected.id, p)}
      onVendor={(p) => patchVendor(selected.id, p)}
      onCall={(outcome, o) => {
        setRows((rows) => applyCall(rows, selected.id, outcome, { ...o, by: account }));
        if (narrow) setSelectedId(null);
      }}
      onSelect={setSelectedId}
      onRemove={() => remove(selected)}
    />
  );

  return (
    <div className="ev-page vm">
      <PageHeader help="vendor-manager"
        crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "Vendor Manager", href: "#/vendor-manager" }, { label: title }]}
        title={title}
        subtitle={line || "Add the date, place and coordinator under Event details."}
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDetails(true)}>Event details</button>
            <button type="button" className="btn-ghost" onClick={() => { const c = duplicateSheet(sheet); store.save(c); location.hash = `#/vendor-manager/${c.id}`; }}>Duplicate</button>
            <button type="button" className="btn-primary" disabled={busy || !sheet.rows.length} onClick={download}>{busy ? "Preparing…" : "Download Excel"}</button>
          </>
        }
      />
      <main className="ev-main">
        <datalist id="vm-rolodex">
          {vendors.all.map((v) => <option key={v.id} value={v.name}>{[v.contact, v.phone].filter(Boolean).join(" · ")}</option>)}
        </datalist>
        <datalist id="vm-people">{people.map((p) => <option key={p} value={p} />)}</datalist>

        {!sheet.rows.length ? (
          <EmptyState icon="phone" title="What does this event need?"
            actions={
              <>
                <button type="button" className="btn-primary" onClick={() => setPasting(true)}>Paste a list</button>
                <button type="button" className="btn-ghost" onClick={() => setRows(() => starterRows())}>Start from the usual items</button>
                <button type="button" className="btn-ghost" onClick={addBlank}>Add one item</button>
              </>
            }>
            Paste the list you already have (one item per line, like “5 Long Table” or “Swathi Sounds + 2 Cordless”), or start from the usual items in ten categories.
          </EmptyState>
        ) : (
          <>
            <section className="vm-overview" aria-label="Progress">
              <div className="vm-overview-main">
                <strong>{sum.confirmed} of {sum.rows} confirmed</strong>
                <Progress done={sum.confirmed} total={sum.rows} />
              </div>
              <span className="vm-overview-facts">
                {sum.toCall} to call · {sum.followUps} to follow up{sum.overdue ? <span className="vm-late"> ({sum.overdue} overdue)</span> : null}{sum.declined ? ` · ${sum.declined} declined` : ""} · {sum.contacts} contacts
              </span>
            </section>

            <div className="vm-bar-row">
              <div className="vm-views" role="group" aria-label="Show">
                {VM_VIEWS.map((v) => (
                  <button key={v.id} type="button" className={`vm-view${view === v.id ? " is-on" : ""}`} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                    {v.label}<span>{viewCount[v.id]}</span>
                  </button>
                ))}
              </div>
              <input type="search" className="vm-search" placeholder="Search items, vendors, notes" aria-label="Search the checklist" value={q} onChange={(e) => setQ(e.target.value)} />
              {people.length > 0 && (
                <select className="vm-person" aria-label="Team member" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                  <option value="">Everyone</option>
                  {people.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              )}
              <span className="vm-bar-actions">
                <button type="button" className="btn-ghost btn-sm" onClick={() => setPasting(true)}>Paste a list</button>
                <button type="button" className="btn-ghost btn-sm" onClick={addBlank}>+ Add item</button>
              </span>
            </div>

            <div className={`vm-layout${narrow ? "" : " has-panel"}`}>
              <div className="vm-list-col">
                {shown.length ? (
                  <ItemList rows={shown} byCat={sum.byCat} selectedId={selectedId} today={today} onSelect={(id) => setSelectedId(id === selectedId && !narrow ? null : id)} />
                ) : (
                  <div className="vm-none">
                    <p>{view === "to-call" ? "Everyone has been called." : view === "follow-up" ? "No follow-ups waiting." : view === "confirmed" ? "Nothing confirmed yet." : "Nothing matches."}</p>
                    {(q || assignee || view !== "all") && <button type="button" className="link-btn" onClick={() => { setView("all"); setQ(""); setAssignee(""); }}>Show everything</button>}
                  </div>
                )}
              </div>
              {!narrow && (
                <aside className="vm-panel" aria-label={selected ? `Details for ${selected.requirement || "the item"}` : "Item details"}>
                  {selected ? (
                    <>
                      <header className="vm-panel-head">
                        <h2>{selected.requirement || "Untitled item"}</h2>
                        <span className={`vm-pill tone-${outcomeTone(selected.outcome)}`}>{outcomeLabel(selected.outcome)}</span>
                        <button type="button" className="vm-close" aria-label="Close the panel" onClick={() => setSelectedId(null)}>×</button>
                      </header>
                      {panel}
                    </>
                  ) : (
                    <div className="vm-panel-empty">
                      <p><b>Pick an item</b> to call its vendor, log how the call went and set a follow-up.</p>
                      <p className="vm-hint">↑ and ↓ move through the list; Enter opens an item.</p>
                    </div>
                  )}
                </aside>
              )}
            </div>
            <p className="vm-hint vm-foot">Saved on this device as you go. Download Excel to share it: colleagues get dropdowns, filters and a summary that updates as they fill it in.</p>
          </>
        )}
      </main>

      {narrow && selected && (
        <Modal title={selected.requirement || "Untitled item"} className="vm-sheet-dialog" onClose={() => setSelectedId(null)}>
          {panel}
        </Modal>
      )}
      {details && <DetailsDialog event={sheet.event} onClose={() => setDetails(false)} onSave={(e) => { edit((s) => ({ ...s, event: e })); setDetails(false); }} />}
      {pasting && (
        <PasteList
          onClose={() => setPasting(false)}
          onAdd={(items) => {
            setRows((rows) => [...rows, ...rowsFromParsed(items)]);
            setPasting(false);
            setView("all");
            toast(`Added ${items.length} item${items.length === 1 ? "" : "s"}.`);
          }}
        />
      )}
    </div>
  );
}
