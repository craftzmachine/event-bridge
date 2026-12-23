import { useMemo, useState } from "react";
import Plan3D from "../layout/Plan3D";
import { NAME_MAX, seatsOf } from "../../lib/foodSeating";
import { chairIds, tableLayout } from "../../lib/foodSeating3d";
import type { SeatTableProps } from "./SeatTable";

/** The designed table in the floor plans' 3D view: names over the plates, and a tap on a chair opens a box for its name. */
export default function Table3D({ design, seats, onName, lit, plain, save }: SeatTableProps) {
  const { side, ends } = design;
  const list = useMemo(() => seatsOf({ side, ends }), [side, ends]);
  const chairs = useMemo(() => chairIds({ side, ends }), [side, ends]);
  const full = useMemo(() => tableLayout(design), [design]);
  // the room only changes with the number of chairs, so a new colour doesn't move the camera
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => full.items, [side, ends]);
  const layout = useMemo(() => ({ ...full, items }), [full, items]);
  const names = useMemo(
    () => (plain ? [] : chairs.flatMap((id, chair) => (seats[id]?.trim() ? [{ chair, text: seats[id].trim() }] : []))),
    [chairs, seats, plain],
  );

  const [at, setAt] = useState<string | null>(null);
  const seat = onName ? list.find((s) => s.id === at) : undefined;
  const go = (by: number) => setAt(list[(seat ? list.indexOf(seat) : 0) + by]?.id ?? null);
  const markId = lit ?? seat?.id;

  return (
    <div className="ft-3d">
      <Plan3D
        layout={layout}
        title={design.name || "Food Seating"}
        table={{
          names,
          mark: markId ? chairs.indexOf(markId) : undefined,
          fly: !!lit,
          onChair: onName ? (i) => setAt(chairs[i]) : undefined,
          save,
          overlay: seat && onName && (
            <div className="ft-3d-name" onKeyDown={(e) => e.key === "Escape" && setAt(null)}>
              <button type="button" aria-label="Previous seat" disabled={seat.no === 1} onClick={() => go(-1)}>‹</button>
              <label>
                <span>Seat {seat.no}</span>
                <input
                  key={seat.id}
                  autoFocus
                  value={seats[seat.id] ?? ""}
                  maxLength={NAME_MAX}
                  placeholder="Guest's name"
                  autoComplete="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  enterKeyHint={seat.no < list.length ? "next" : "done"}
                  onChange={(e) => onName(seat.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    go(e.shiftKey ? -1 : 1);
                  }}
                />
              </label>
              <button type="button" aria-label="Next seat" disabled={seat.no === list.length} onClick={() => go(1)}>›</button>
              <button type="button" aria-label="Close" onClick={() => setAt(null)}>✕</button>
            </div>
          ),
        }}
      />
    </div>
  );
}
