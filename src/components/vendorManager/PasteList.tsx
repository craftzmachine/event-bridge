// Paste a list: one item per line ("5 Long Table", "Swathi Sounds + 2 Cordless + DJ config"), read into items with a
// quantity, a vendor and a guessed category, shown to correct before anything is added.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { parseList, VM_CATEGORIES, type ParsedItem, type VmCatId } from "../../lib/vendorManager";

const EXAMPLE = "5 Long Table\n30 Cross back\nProfessional EMCEE\nSwathi Sounds + 2 Cordless + DJ config";

export default function PasteList({ onAdd, onClose }: { onAdd: (items: ParsedItem[]) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [items, setItems] = useState<ParsedItem[] | null>(null);
  const [error, setError] = useState("");
  // no close() on cleanup: it fires onClose, and React's dev double-run would dismiss the dialog
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const read = () => {
    const parsed = parseList(text);
    if (!parsed.length) return setError("Paste at least one line, like “5 Long Table”.");
    setError("");
    setItems(parsed);
  };
  const set = (i: number, patch: Partial<ParsedItem>) => setItems((l) => l && l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const ready = (items ?? []).filter((x) => x.item.trim());

  return createPortal(
    <dialog ref={ref} className="venue-dialog xi vm-paste" onClose={onClose} aria-labelledby="vm-paste-h">
      <header className="xi-head">
        <h2 id="vm-paste-h">{items ? `Check ${items.length} item${items.length === 1 ? "" : "s"}` : "Paste a list"}</h2>
        <button type="button" className="vd-close" onClick={onClose} aria-label="Close">×</button>
      </header>
      <div className="xi-body">
        {!items ? (
          <>
            <p className="vm-hint">One item per line. A number becomes the quantity; “Vendor + 2 item + item” adds what that vendor supplies. You'll check everything before it's added.</p>
            <textarea className="vm-paste-text" rows={9} value={text} placeholder={EXAMPLE} aria-label="The list" aria-describedby="vm-paste-err" autoFocus
              onChange={(e) => { setText(e.target.value); setError(""); }} />
            <p id="vm-paste-err" className="vm-error" aria-live="polite">{error}</p>
            <div className="xi-actions">
              <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
              <button type="button" className="btn-primary" onClick={read}>Read the list</button>
            </div>
          </>
        ) : (
          <>
            <p className="vm-hint">Fix anything that was read wrongly. The category is a guess.</p>
            <div className="vm-paste-table">
              <div className="vm-paste-head" aria-hidden="true"><span>Qty</span><span>Item</span><span>Vendor</span><span>Category</span><span /></div>
              {items.map((x, i) => (
                <div key={i} className="vm-paste-row">
                  <input type="number" min={0} inputMode="numeric" value={x.qty ?? ""} placeholder="–" aria-label={`Quantity, line ${i + 1}`}
                    onChange={(e) => set(i, { qty: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })} />
                  <input value={x.item} maxLength={160} aria-label={`Item, line ${i + 1}`} onChange={(e) => set(i, { item: e.target.value })} />
                  <input value={x.vendor} maxLength={120} placeholder="Vendor" aria-label={`Vendor, line ${i + 1}`} onChange={(e) => set(i, { vendor: e.target.value })} />
                  <select value={x.cat} aria-label={`Category, line ${i + 1}`} onChange={(e) => set(i, { cat: e.target.value as VmCatId })}>
                    {VM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.short}</option>)}
                  </select>
                  <button type="button" className="vm-paste-drop" aria-label={`Leave out line ${i + 1}`} onClick={() => setItems((l) => l && l.filter((_, j) => j !== i))}>×</button>
                </div>
              ))}
            </div>
            <div className="xi-actions">
              <button type="button" className="btn-ghost" onClick={() => setItems(null)}>Back</button>
              <button type="button" className="btn-primary" disabled={!ready.length} onClick={() => onAdd(ready)}>Add {ready.length} item{ready.length === 1 ? "" : "s"}</button>
            </div>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
