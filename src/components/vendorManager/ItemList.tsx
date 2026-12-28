// The Vendor Manager's list: slim category headers and one quiet line per item (quantity, item, vendor, outcome).
// A row is a button that opens the vendor panel; ↑ and ↓ move between rows.
import type { KeyboardEvent } from "react";
import { formatDate } from "../../lib/format";
import { isOverdue, outcomeLabel, outcomeTone, VM_CATEGORIES, type VmCounts, type VmRow } from "../../lib/vendorManager";

export default function ItemList({ rows, byCat, selectedId, today, onSelect }: {
  rows: VmRow[];
  byCat: { counts: VmCounts }[];
  selectedId: string | null;
  today: string;
  onSelect: (id: string) => void;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(".vm-item")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    items[Math.max(0, Math.min(items.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };

  return (
    <div className="vm-list" onKeyDown={onKey}>
      {VM_CATEGORIES.map((cat, ci) => {
        const mine = rows.filter((r) => r.cat === cat.id);
        if (!mine.length) return null;
        const n = byCat[ci].counts;
        return (
          <section key={cat.id} className="vm-group" aria-labelledby={`vm-g-${cat.id}`}>
            <h2 id={`vm-g-${cat.id}`} className="vm-group-head">
              <span>{cat.label}</span>
              <span className="vm-group-count">{n.confirmed}/{n.rows}</span>
            </h2>
            <ul className="vm-items">
              {mine.map((r) => {
                const tone = outcomeTone(r.outcome);
                const late = isOverdue(r, today);
                const sub = r.vendor.trim() || (r.outcome ? "No vendor named" : "Not called yet");
                const when = r.followUpAt ? `${late ? "Overdue · " : ""}${formatDate(r.followUpAt)}` : "";
                const tel = r.phone.replace(/[^\d+]/g, "");
                return (
                  <li key={r.id} className={selectedId === r.id ? "is-selected" : undefined}>
                    <button type="button" className="vm-item" aria-current={selectedId === r.id ? "true" : undefined} onClick={() => onSelect(r.id)}>
                      <span className={`vm-qty${r.qty === null ? " is-blank" : ""}`} aria-label={r.qty === null ? "Quantity not known" : `Quantity ${r.qty}`}>{r.qty ?? "–"}</span>
                      <span className="vm-item-text">
                        <span className="vm-item-name">{r.requirement || "Untitled item"}</span>
                        <span className="vm-item-sub">{sub}{when && <span className={late ? "vm-late" : undefined}> · {when}</span>}</span>
                      </span>
                      <span className={`vm-pill tone-${tone}`}>{outcomeLabel(r.outcome)}</span>
                    </button>
                    {tel.length >= 6 && <a className="vm-item-call" href={`tel:${tel}`} aria-label={`Call ${r.vendor || r.phone}`}>☎</a>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
