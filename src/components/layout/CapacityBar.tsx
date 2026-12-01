// Seats against guests, always in view over the floor plan: a filled bar and one line ("212 seats · 240 guests ·
// 28 short"), with Add tables when people are left without a seat.
import { capacityStatus } from "../../lib/planWizard";

export default function CapacityBar({ seats, guests, onAdd, seated }: {
  seats: number;
  /** guests to seat at this function */
  guests: number;
  /** opens Auto-layout; left out on the seating board */
  onAdd?: () => void;
  /** the seating board: how many already have a seat */
  seated?: number;
}) {
  const s = capacityStatus(seats, guests);
  const pct = guests > 0 ? Math.min(100, Math.round((seats / guests) * 100)) : 100;
  const tone = s.state === "short" ? "bg-danger" : s.state === "tight" ? "bg-gold-text" : "bg-gold";
  return (
    <div className="mb-2 grid gap-1" role="status" aria-label="Seats and guests">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
        <span>
          <strong className="text-ink">{seats}</strong> seats
          {guests > 0 ? <> · <strong className="text-ink">{guests}</strong> guests</> : " · no guest count yet"}
          {seated !== undefined && guests > 0 && <> · {seated} seated</>}
        </span>
        {s.state === "short" && <span className="font-medium text-danger-ink">{s.short} short</span>}
        {s.state === "tight" && <span className="text-gold-text">Only {s.spare} spare</span>}
        {s.state === "fits" && <span className="text-gold-text">✓ {s.spare} spare</span>}
        {s.state === "short" && onAdd && (
          <button type="button" className="link-btn text-xs" onClick={onAdd}>Add tables…</button>
        )}
      </div>
      {guests > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
          <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
