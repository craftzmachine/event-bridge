import LongTable from "./LongTable";
import type { Seats } from "../../lib/foodSeating";

/** The heading and the table as the client sees them; the staff page's preview shows the same. */
export default function FoodSeatingPage({ seats, onName }: { seats: Seats; onName: (seat: string, name: string) => void }) {
  return (
    <section className="ft" aria-labelledby="ft-h">
      <header className="ft-head">
        <h2 id="ft-h">Who sits where?</h2>
        <p>Type each guest's name beside their chair. Press Enter to go to the next one.</p>
      </header>
      <LongTable seats={seats} onName={onName} />
    </section>
  );
}
