import { useMemo, useRef, useState } from "react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import { useConfig } from "../config/context";
import { putBack, toast, useIntent } from "../lib/toast";
import { formatDate, todayISO } from "../lib/format";
import { downloadList, readListFile } from "../state/local";
import { useVendors } from "../state/vendors";
import { useVendorSheets, VENDOR_MANAGER_FORMAT } from "../state/vendorManager";
import {
  assigneesOf, blankRow, cleanSheet, counts, duplicateSheet, filterRows, isVmSheet, newSheet, summary,
  VM_CATEGORIES, VM_STATUSES, VM_VIEWS, type VmCatId, type VmRow, type VmSheet, type VmStatus, type VmView, type YesNo,
} from "../lib/vendorManager";

type Store = ReturnType<typeof useVendorSheets>;

/**
 * #/vendor-manager: vendor coordination checklists, one per event, and #/vendor-manager/<id>: one checklist.
 * Standalone: the event is typed in, nothing comes from or goes to a proposal. Vendor names are suggested from the
 * rolodex (read only).
 */
export default function VendorManager({ path }: { path: string[] }) {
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
  return open ? <Sheet sheet={open} store={store} /> : <List sheets={sheets} store={store} onNew={create} />;
}

function List({ sheets, store, onNew }: { sheets: VmSheet[]; store: Store; onNew: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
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
        subtitle="One coordination checklist per event: who's supplying what, who's been called, and what's still pending."
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>Import</button>
            <button type="button" className="btn-ghost" disabled={!sheets.length} onClick={() => downloadList(`Vendor_Manager_${todayISO()}.json`, VENDOR_MANAGER_FORMAT, sheets)}>Export</button>
            <button type="button" className="btn-primary" onClick={onNew}>New checklist</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
          </>
        }
      />
      <main className="ev-main">
        {msg && <p className="toast" role="status">{msg}</p>}
        {!sorted.length ? (
          <EmptyState icon="phone" title="No checklists yet" actions={<button type="button" className="btn-primary" onClick={onNew}>Start a checklist</button>}>
            A new checklist comes with the ten usual categories, from lighting and sound to security and power backup, ready for names and numbers.
          </EmptyState>
        ) : (
          <ul className="vm-cards">
            {sorted.map((s) => {
              const n = counts(s.rows);
              const pct = n.rows ? Math.round((n.confirmed / n.rows) * 100) : 0;
              return (
                <li key={s.id} className="vm-card">
                  <a className="vm-card-main" href={`#/vendor-manager/${s.id}`}>
                    <strong>{s.event.name || "Untitled event"}</strong>
                    <span>{[s.event.date && formatDate(s.event.date), s.event.location].filter(Boolean).join(" · ") || "No date or location yet"}</span>
                    {s.event.coordinator && <span className="vm-muted">Coordinator: {s.event.coordinator}</span>}
                    <span className="vm-progress" aria-label={`${n.confirmed} of ${n.rows} confirmed`}><span style={{ width: `${pct}%` }} /></span>
                    <span className="vm-card-stats">
                      <b>{n.confirmed}</b>/{n.rows} confirmed · <b>{n.pending}</b> pending · <b>{n.notCalled}</b> to call
                    </span>
                  </a>
                  <div className="vm-card-actions">
                    <button type="button" className="link-btn" onClick={() => { const c = duplicateSheet(s); store.save(c); toast("Copied the checklist, with calls and confirmations cleared."); }}>Duplicate</button>
                    <button type="button" className="link-btn" onClick={() => {
                      const at = store.list.findIndex((x) => x.id === s.id);
                      const was = store.list[at];
                      store.remove(s.id);
                      toast(`Deleted ${s.event.name || "the checklist"}.`, { undo: () => store.restore(was, at) });
                    }}>Delete</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

function Sheet({ sheet, store }: { sheet: VmSheet; store: Store }) {
  const { brand } = useConfig();
  const vendors = useVendors();
  const [view, setView] = useState<VmView>("all");
  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("");
  const [closed, setClosed] = useState<Set<VmCatId>>(new Set());
  const [busy, setBusy] = useState(false);

  const edit = (fn: (s: VmSheet) => VmSheet) => store.update(sheet.id, (cur) => ({ ...fn(cleanSheet(cur) ?? cur), updatedAt: new Date().toISOString() }));
  const setRow = (rowId: string, patch: Partial<VmRow>) => edit((s) => ({ ...s, rows: s.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }));
  const setEvent = (patch: Partial<VmSheet["event"]>) => edit((s) => ({ ...s, event: { ...s.event, ...patch } }));
  const addRow = (cat: VmCatId) => {
    const row = blankRow(cat);
    edit((s) => {
      const lastOf = s.rows.map((r) => r.cat).lastIndexOf(cat);
      return { ...s, rows: [...s.rows.slice(0, lastOf + 1), row, ...s.rows.slice(lastOf + 1)] };
    });
    // if a filter would hide the new row, show everything
    setView("all");
    setQ("");
    setAssignee("");
    setClosed((c) => { const n = new Set(c); n.delete(cat); return n; });
    requestAnimationFrame(() => document.getElementById(`vm-req-${row.id}`)?.focus());
  };
  const removeRow = (row: VmRow) => {
    const at = sheet.rows.findIndex((r) => r.id === row.id);
    edit((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== row.id) }));
    toast(`Removed ${row.requirement || "the row"}.`, { undo: () => edit((s) => ({ ...s, rows: putBack(s.rows, row, at) })) });
  };

  const sum = summary(sheet);
  const people = assigneesOf(sheet.rows);
  const filtering = view !== "all" || !!q.trim() || !!assignee;
  const shown = new Set(filterRows(sheet.rows, { view, q, assignee }).map((r) => r.id));
  const phoneOf = new Map(vendors.all.filter((v) => v.phone).map((v) => [v.name.trim().toLowerCase(), v.phone!]));
  const viewCount: Record<VmView, number> = { all: sum.rows, "not-called": sum.notCalled, "follow-up": sum.followUps, pending: sum.pending, confirmed: sum.confirmed };
  const pct = sum.rows ? Math.round((sum.confirmed / sum.rows) * 100) : 0;
  const title = sheet.event.name || "Untitled event";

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

  return (
    <div className="ev-page vm">
      <PageHeader help="vendor-manager"
        crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "Vendor Manager", href: "#/vendor-manager" }, { label: title }]}
        title={title}
        subtitle={[sheet.event.date && formatDate(sheet.event.date), sheet.event.location].filter(Boolean).join(" · ") || "Vendor coordination checklist"}
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => { const c = duplicateSheet(sheet); store.save(c); location.hash = `#/vendor-manager/${c.id}`; }}>Duplicate</button>
            <button type="button" className="btn-primary" disabled={busy} onClick={download}>{busy ? "Preparing…" : "Download Excel"}</button>
          </>
        }
      />
      <main className="ev-main">
        <div className="vm-top">
          <section className="vm-event" aria-label="Event details">
            <h2>Event details</h2>
            <div className="vm-event-grid">
              <label className="field"><span>Event name</span><input value={sheet.event.name} placeholder="e.g. Menon–Nair wedding" onChange={(e) => setEvent({ name: e.target.value })} /></label>
              <label className="field"><span>Location</span><input value={sheet.event.location} placeholder="Venue and city" onChange={(e) => setEvent({ location: e.target.value })} /></label>
              <label className="field"><span>Date</span><input type="date" value={sheet.event.date} onChange={(e) => setEvent({ date: e.target.value })} /></label>
              <label className="field"><span>Coordinator</span><input value={sheet.event.coordinator} placeholder="Who's running it" onChange={(e) => setEvent({ coordinator: e.target.value })} /></label>
            </div>
          </section>
          <section className="vm-summary" aria-label="Summary">
            <div className="vm-fig"><span>Total contacts</span><strong>{sum.contacts}</strong><small>of {sum.rows} requirements</small></div>
            <div className="vm-fig is-ok"><span>Called</span><strong>{sum.called}</strong><small>{sum.notCalled} still to call</small></div>
            <div className="vm-fig is-warn"><span>Pending</span><strong>{sum.pending}</strong><small>{sum.followUps} need a follow-up</small></div>
            <div className="vm-fig is-ok"><span>Confirmed</span><strong>{sum.confirmed}</strong><small>{pct}% of the list{sum.declined ? ` · ${sum.declined} declined` : ""}</small></div>
            <span className="vm-progress vm-progress-wide" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
          </section>
        </div>

        <div className="vm-toolbar">
          <div className="vm-views" role="group" aria-label="Show">
            {VM_VIEWS.map((v) => (
              <button key={v.id} type="button" className={`vm-view${view === v.id ? " is-on" : ""}`} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                {v.label} <span>{viewCount[v.id]}</span>
              </button>
            ))}
          </div>
          <input type="search" className="vm-search" placeholder="Search requirement, vendor, phone or note" aria-label="Search the checklist" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Team member" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <button type="button" className="link-btn" onClick={() => setClosed(closed.size ? new Set() : new Set(VM_CATEGORIES.map((c) => c.id)))}>{closed.size ? "Expand all" : "Collapse all"}</button>
        </div>

        <datalist id="vm-vendors">
          {vendors.all.map((v) => <option key={v.id} value={v.name}>{[v.contact, v.phone].filter(Boolean).join(" · ")}</option>)}
        </datalist>
        <datalist id="vm-people">{people.map((p) => <option key={p} value={p} />)}</datalist>

        {VM_CATEGORIES.map((cat, ci) => {
          const rows = sheet.rows.filter((r) => r.cat === cat.id);
          const visible = rows.filter((r) => shown.has(r.id));
          if (filtering && !visible.length) return null;
          const n = sum.byCat[ci].counts;
          const isClosed = closed.has(cat.id) && !filtering;
          return (
            <section key={cat.id} className={`vm-cat tone-${ci % 5}`} aria-labelledby={`vm-cat-${cat.id}`}>
              <button type="button" className="vm-cat-head" aria-expanded={!isClosed} onClick={() => setClosed((c) => { const s = new Set(c); if (s.has(cat.id)) s.delete(cat.id); else s.add(cat.id); return s; })}>
                <span className="vm-cat-num">{String(ci + 1).padStart(2, "0")}</span>
                <h2 id={`vm-cat-${cat.id}`}>{cat.label}</h2>
                <span className="vm-cat-meta">
                  {n.confirmed}/{n.rows} confirmed{n.notCalled ? ` · ${n.notCalled} to call` : ""}{n.followUps ? ` · ${n.followUps} follow-up` : ""}
                </span>
                <span className="vm-chev" aria-hidden="true">{isClosed ? "+" : "−"}</span>
              </button>
              {!isClosed && (
                <>
                  {rows.length > 0 && (
                    <div className="vm-table-wrap">
                      <table className="vm-table">
                        <thead>
                          <tr>
                            <th scope="col">Category / Requirement</th>
                            <th scope="col" className="vm-c-qty">No. required</th>
                            <th scope="col">Vendor / Contact</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Called?</th>
                            <th scope="col">Follow-up?</th>
                            <th scope="col">Confirmation</th>
                            <th scope="col">Assigned to</th>
                            <th scope="col">Notes</th>
                            <th scope="col"><span className="sr-only">Remove</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((r) => (
                            <RowView key={r.id} row={r} phoneOf={phoneOf} onSet={(p) => setRow(r.id, p)} onRemove={() => removeRow(r)} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <button type="button" className="vm-add" onClick={() => addRow(cat.id)}>+ Add requirement</button>
                </>
              )}
            </section>
          );
        })}
        {filtering && shown.size === 0 && <div className="empty-state"><p>Nothing matches. <button type="button" className="link-btn" onClick={() => { setView("all"); setQ(""); setAssignee(""); }}>Show everything</button></p></div>}
        <p className="vm-muted vm-foot">Saved on this device as you type. Download Excel to share it: the file keeps the dropdowns, filters and a summary that updates as colleagues fill it in.</p>
      </main>
    </div>
  );
}

function YesNoToggle({ value, label, onChange }: { value: YesNo; label: string; onChange: (v: YesNo) => void }) {
  return (
    <span className="vm-yn" role="group" aria-label={label}>
      {(["yes", "no"] as const).map((v) => (
        <button key={v} type="button" className={value === v ? `is-${v}` : ""} aria-pressed={value === v} onClick={() => onChange(value === v ? "" : v)}>
          {v === "yes" ? "Yes" : "No"}
        </button>
      ))}
    </span>
  );
}

function RowView({ row: r, phoneOf, onSet, onRemove }: { row: VmRow; phoneOf: Map<string, string>; onSet: (p: Partial<VmRow>) => void; onRemove: () => void }) {
  const name = r.requirement || "this requirement";
  return (
    <tr className={`vm-row is-${r.status}`}>
      <td data-label="Requirement"><input id={`vm-req-${r.id}`} className="vm-in vm-in-req" value={r.requirement} placeholder="What's needed" aria-label="Requirement" onChange={(e) => onSet({ requirement: e.target.value })} /></td>
      <td data-label="No. required" className="vm-c-qty">
        <input className="vm-in vm-in-qty" type="number" min={0} inputMode="numeric" value={r.qty ?? ""} aria-label={`Number required for ${name}`}
          onChange={(e) => { const v = e.target.value; onSet({ qty: v === "" ? null : Math.max(0, Math.round(Number(v))) }); }} />
      </td>
      <td data-label="Vendor / Contact">
        <input className="vm-in vm-in-vendor" list="vm-vendors" value={r.vendor} placeholder="Name" aria-label={`Vendor for ${name}`}
          onChange={(e) => {
            const vendor = e.target.value;
            const phone = !r.phone.trim() ? phoneOf.get(vendor.trim().toLowerCase()) : undefined;
            onSet(phone ? { vendor, phone } : { vendor });
          }} />
      </td>
      <td data-label="Phone">
        <span className="vm-phone">
          <input className="vm-in vm-in-phone" type="tel" value={r.phone} placeholder="Number" aria-label={`Phone for ${name}`} onChange={(e) => onSet({ phone: e.target.value })} />
          {r.phone.replace(/[^\d+]/g, "").length >= 6 && <a className="vm-call" href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${r.vendor || r.phone}`} title="Call">☎</a>}
        </span>
      </td>
      <td data-label="Called?"><YesNoToggle value={r.called} label={`Called for ${name}?`} onChange={(v) => onSet({ called: v })} /></td>
      <td data-label="Follow-up?"><YesNoToggle value={r.followUp} label={`Follow-up for ${name}?`} onChange={(v) => onSet({ followUp: v })} /></td>
      <td data-label="Confirmation">
        <select className={`vm-status is-${r.status}`} value={r.status} aria-label={`Confirmation for ${name}`} onChange={(e) => onSet({ status: e.target.value as VmStatus })}>
          {VM_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </td>
      <td data-label="Assigned to"><input className="vm-in" list="vm-people" value={r.assignee} placeholder="Team member" aria-label={`Team member for ${name}`} onChange={(e) => onSet({ assignee: e.target.value })} /></td>
      <td data-label="Notes"><input className="vm-in vm-in-notes" value={r.notes} placeholder="Notes" aria-label={`Notes for ${name}`} onChange={(e) => onSet({ notes: e.target.value })} /></td>
      <td className="vm-c-del"><button type="button" className="vm-del" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove}>×</button></td>
    </tr>
  );
}
