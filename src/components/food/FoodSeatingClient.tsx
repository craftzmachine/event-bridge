import { useCallback } from "react";
import useAutosave from "../picks/useAutosave";
import { cleanSeats, namedCount, SEATS, type Seats } from "../../lib/foodSeating";
import FoodSeatingPage from "./FoodSeatingPage";

/** what a save sends */
const body = (seats: Seats) => ({ seats: cleanSeats(seats) });

/** The client's side of a Food Seating link: the table with a name to type beside each chair, saved as they go. */
export default function FoodSeatingClient({ id, initial, onFail }: { id: string; initial: Seats; onFail: (e: unknown) => void }) {
  const { value, change, state, stateText, retry } = useAutosave(id, initial, body, onFail);
  const onName = useCallback((seat: string, name: string) => change((cur) => ({ ...cur, [seat]: name })), [change]);

  return (
    <div className="xc-client ft-client">
      <FoodSeatingPage seats={value} onName={onName} />
      <div className="xc-bar">
        <div className="xc-bar-info">
          <strong className="xc-bar-count">
            <span>{namedCount(value)}</span> of {SEATS.length} named
          </strong>
          <span className={`xc-bar-state is-${state}`} role="status" aria-live="polite">
            {stateText}
          </span>
        </div>
        {state === "error" && (
          <button type="button" onClick={retry}>Try again</button>
        )}
      </div>
    </div>
  );
}
