// The Vendor Manager's panel for one item: who supplies it (rolodex names suggested), Call and WhatsApp, the call's
// outcome in one tap (optionally for every open item from the same vendor), the item's details and the call log.
// A column beside the list on wide screens; VendorManager puts it in a bottom sheet on phones.
import { useEffect, useState } from "react";
import { formatDate, todayISO } from "../../lib/format";
import { waLink, waNumber } from "../../lib/whatsapp";
import {
  isOpen, outcomeLabel, outcomeTone, sameVendor, vendorKey, VM_CATEGORIES, VM_OUTCOMES,
  type VmCatId, type VmLogged, type VmRow,
} from "../../lib/vendorManager";

export interface PanelVendor {
  name: string;
  phone?: string;
  contact?: string;
}

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return todayISO(d);
};

const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

export default function VendorPanel({ row, rows, rolodex, company, onPatch, onVendor, onCall, onSelect, onRemove }: {
  row: VmRow;
  rows: VmRow[];
  rolodex: PanelVendor[];
  company: string;
  /** changes this item only */
  onPatch: (patch: Partial<VmRow>) => void;
  /** renames the vendor or changes the phone on this item and every other item from the same vendor */
  onVendor: (patch: { vendor?: string; phone?: string }) => void;
  onCall: (outcome: VmLogged, o: { note: string; followUpAt: string; all: boolean }) => void;
  onSelect: (id: string) => void;
  onRemove: () => void;
}) {
  const [note, setNote] = useState("");
  const [all, setAll] = useState(true);
  useEffect(() => {
    setNote("");
  }, [row.id]);

  const family = sameVendor(rows, row);
  const others = family.filter((r) => r.id !== row.id);
  const openOthers = others.filter(isOpen).length;
  const tel = row.phone.replace(/[^\d+]/g, "");
  const wa = waNumber(row.phone);
  const name = row.vendor.trim();
  const following = row.outcome === "callback" || row.outcome === "noanswer";
  const byName = (v: string) => rolodex.find((x) => vendorKey(x.name) === vendorKey(v));

  return (
    <div className="vm-panel-body">
      <div className="vm-who">
        <span className="vm-avatar" aria-hidden="true">{initials(name || row.requirement)}</span>
        <div className="vm-who-fields">
          <input className="vm-who-name" list="vm-rolodex" value={row.vendor} placeholder="Vendor or contact name" aria-label="Vendor or contact name"
            onChange={(e) => {
              const vendor = e.target.value;
              const hit = !row.phone.trim() ? byName(vendor)?.phone : undefined;
              onVendor(hit ? { vendor, phone: hit } : { vendor });
            }} />
          <input className="vm-who-phone" type="tel" inputMode="tel" value={row.phone} placeholder="Phone number" aria-label="Phone number" onChange={(e) => onVendor({ phone: e.target.value })} />
        </div>
      </div>
      <div className="vm-contact">
        {tel.length >= 6 ? <a className="btn-ghost btn-sm" href={`tel:${tel}`}>☎ Call</a> : <span className="vm-hint">Add a phone number to call from here.</span>}
        {wa && <a className="btn-ghost btn-sm" href={waLink(wa, `Hello ${name || ""}, this is the ${company} team about the ${row.requirement || "booking"}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
      </div>

      <section className="vm-block" aria-labelledby="vm-call-h">
        <h3 id="vm-call-h">How did the call go?</h3>
        <input className="vm-note" value={note} maxLength={300} placeholder="Note for this call (optional)" aria-label="Note for this call" onChange={(e) => setNote(e.target.value)} />
        <div className="vm-outcomes" role="group" aria-label="Call outcome">
          {VM_OUTCOMES.map((o) => (
            <button key={o.id} type="button" className={`vm-outcome tone-${o.tone}${row.outcome === o.id ? " is-on" : ""}`} aria-pressed={row.outcome === o.id}
              onClick={() => {
                onCall(o.id, { note, followUpAt: o.id === "callback" || o.id === "noanswer" ? row.followUpAt || tomorrow() : "", all: all && openOthers > 0 });
                setNote("");
              }}>
              {o.label}
            </button>
          ))}
        </div>
        {openOthers > 0 && (
          <label className="vm-check">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            {openOthers === 1 ? `Also for the other open item from ${name}` : `Also for the other ${openOthers} open items from ${name}`}
          </label>
        )}
        {following && (
          <label className="vm-follow">
            <span>{row.outcome === "callback" ? "Call back on" : "Try again on"}</span>
            <input type="date" value={row.followUpAt} onChange={(e) => onPatch({ followUpAt: e.target.value })} />
          </label>
        )}
      </section>

      <section className="vm-block" aria-labelledby="vm-item-h">
        <h3 id="vm-item-h">Item</h3>
        <div className="vm-fields">
          <label className="field vm-span"><span>What's needed</span><input id="vm-panel-req" value={row.requirement} maxLength={160} onChange={(e) => onPatch({ requirement: e.target.value })} /></label>
          <label className="field"><span>Number required</span>
            <input type="number" min={0} inputMode="numeric" value={row.qty ?? ""} placeholder="Not known yet"
              onChange={(e) => onPatch({ qty: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })} />
          </label>
          <label className="field"><span>Category</span>
            <select value={row.cat} onChange={(e) => onPatch({ cat: e.target.value as VmCatId })}>
              {VM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.short}</option>)}
            </select>
          </label>
          <label className="field vm-span"><span>Assigned team member</span><input list="vm-people" value={row.assignee} maxLength={80} placeholder="Who's following this up" onChange={(e) => onPatch({ assignee: e.target.value })} /></label>
          <label className="field vm-span"><span>Notes</span><textarea rows={2} value={row.notes} maxLength={600} onChange={(e) => onPatch({ notes: e.target.value })} /></label>
        </div>
      </section>

      {others.length > 0 && (
        <section className="vm-block" aria-labelledby="vm-also-h">
          <h3 id="vm-also-h">Also from {name}</h3>
          <ul className="vm-also">
            {others.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onSelect(r.id)}>
                  <span>{r.qty !== null ? `${r.qty} × ` : ""}{r.requirement || "Untitled item"}</span>
                  <span className={`vm-pill tone-${outcomeTone(r.outcome)}`}>{outcomeLabel(r.outcome)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="vm-block" aria-labelledby="vm-log-h">
        <h3 id="vm-log-h">Activity</h3>
        {row.log.length ? (
          <ol className="vm-log">
            {[...row.log].reverse().map((c, i) => (
              <li key={i}>
                <span className={`vm-dot tone-${VM_OUTCOMES.find((o) => o.id === c.outcome)?.tone ?? "muted"}`} aria-hidden="true" />
                <span>
                  <b>{outcomeLabel(c.outcome)}</b>{c.note ? `: ${c.note}` : ""}
                  <small>{[when(c.at), c.by.split("@")[0]].filter(Boolean).join(" · ")}</small>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="vm-hint">No calls logged yet.</p>
        )}
        {row.followUpAt && following && <p className="vm-hint">Next: {formatDate(row.followUpAt)}</p>}
      </section>

      <button type="button" className="link-btn link-danger vm-remove" onClick={onRemove}>Remove this item</button>
    </div>
  );
}
