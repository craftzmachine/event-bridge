import { useCallback, useState } from "react";
import ShareStaffPage from "../components/picks/ShareStaffPage";
import FoodSeatingPage from "../components/food/FoodSeatingPage";
import LongTable from "../components/food/LongTable";
import { useCopy } from "../components/ShareResult";
import { namedCount, SEATS, seatsText, type Seats } from "../lib/foodSeating";
import type { Share } from "../lib/shares";

/** Food Seating (#/food-seating): send a client one long table for thirty to fill with names, and see who sits where. */
export default function FoodSeating({ onReauth }: { onReauth: () => void }) {
  return (
    <ShareStaffPage
      onReauth={onReauth}
      k={{
        kind: "food-seating",
        title: "Food Seating",
        heading: "Food Seating",
        help: "food-seating",
        badge: "SEAT",
        previewTab: "Preview the table",
        subtitle: `One long table for ${SEATS.length}: the client types who sits where`,
        lede: (
          <>
            Send the client a private link to the table. Anyone with the link opens it straight away, with no password, so send it only to the
            client. They type a guest's name beside each chair; the names save as they go and show up here.
          </>
        ),
        empty: "Not sent to anyone yet. Create a private link to send the first client their table.",
        answers: "seating",
        what: "the names they entered",
        status: (s) => {
          const n = namedCount(s.seats);
          return n ? `${n} of ${SEATS.length} seats named` : "No names yet";
        },
        preview: <Preview />,
        renderResults: (s, onClose) => <Results key={s.id} s={s} onClose={onClose} />,
      }}
    />
  );
}

/** The table as the client gets it. Names can be tried out here; they aren't saved. */
function Preview() {
  const [seats, setSeats] = useState<Seats>({});
  const onName = useCallback((id: string, name: string) => setSeats((cur) => ({ ...cur, [id]: name })), []);
  return (
    <>
      <FoodSeatingPage seats={seats} onName={onName} />
      <p className="ft-hint">This is a preview: names typed here aren't saved.</p>
    </>
  );
}

function Results({ s, onClose }: { s: Share; onClose: () => void }) {
  const { copied, copy } = useCopy();
  const n = namedCount(s.seats);
  return (
    <section className="ft ft-results" aria-labelledby="ft-results-h">
      <header className="ft-results-head">
        <div>
          <p className="ft-for">{s.client}</p>
          <h2 id="ft-results-h">{n ? `${n} of ${SEATS.length} seats named` : "No names yet"}</h2>
          {!n && <p>{s.lastViewedAt ? "The client has opened the link but hasn't typed any names yet." : "The client hasn't opened the link yet."}</p>}
        </div>
        <div className="ft-results-tools">
          <button className="btn-ghost btn-sm" onClick={() => copy("list", seatsText(s.client, s.seats))} disabled={!n}>{copied ? "Copied ✓" : "Copy as text"}</button>
          <button className="link-btn" onClick={onClose}>Close</button>
        </div>
      </header>
      <LongTable seats={s.seats ?? {}} />
    </section>
  );
}
