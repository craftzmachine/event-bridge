import { useCallback, useMemo, useState } from "react";
import ShareStaffPage from "../components/picks/ShareStaffPage";
import FoodSeatingPage from "../components/food/FoodSeatingPage";
import SeatTable from "../components/food/SeatTable";
import TableDesigner from "../components/food/TableDesigner";
import { useCopy } from "../components/ShareResult";
import { useConfig } from "../config/context";
import { type ApiError, upload } from "../lib/api";
import { cleanDesign, lostNames, namedCount, seatCount, seatsText, TABLE_SEATS_MAX, type Seats, type TableDesign } from "../lib/foodSeating";
import { shareLink, type Share } from "../lib/shares";

// the last design made on this device, where the next one starts
const KEY = "event-bridge.food-seating.v1";
function readDesign(): TableDesign {
  try {
    return cleanDesign(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return cleanDesign(null);
  }
}

/** Food Seating (#/food-seating): design one long table, send it to a client to fill with names, and see who sits where. */
export default function FoodSeating({ onReauth }: { onReauth: () => void }) {
  const [design, setDesign] = useState(readDesign);
  const change = (d: TableDesign) => {
    setDesign(d);
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* private mode: the design lasts for this visit */
    }
  };
  return (
    <ShareStaffPage
      onReauth={onReauth}
      k={{
        kind: "food-seating",
        title: "Food Seating",
        heading: "Food Seating",
        help: "food-seating",
        badge: "SEAT",
        previewTab: "Preview as the client",
        subtitle: `Design one long table for up to ${TABLE_SEATS_MAX}; the client types who sits where`,
        lede: (
          <>
            Design the table, then send the client a private link to it. Anyone with the link opens it straight away, with no password, so send it
            only to the client. They type a guest's name beside each chair; the names save as they go and show up here.
          </>
        ),
        setup: (
          <section className="ft-setup" aria-labelledby="ft-setup-h">
            <h2 id="ft-setup-h">Design the table</h2>
            <p>A new link sends the table as it looks here.</p>
            <TableDesigner design={design} onChange={change} />
          </section>
        ),
        fields: () => ({ design: JSON.stringify(design) }),
        empty: "Not sent to anyone yet. Create a private link to send the first client their table.",
        answers: "seating",
        what: "the names they entered",
        status: (s) => {
          const d = cleanDesign(s.design);
          const n = namedCount(s.seats, d);
          return `${d.name ? `${d.name} · ` : ""}${n ? `${n} of ${seatCount(d)} seats named` : "No names yet"}`;
        },
        preview: <Preview design={design} />,
        renderResults: (s, onClose, onChanged) => <Results key={s.id} s={s} onClose={onClose} onChanged={onChanged} />,
      }}
    />
  );
}

/** The table as the client gets it. Names can be tried out here; they aren't saved. */
function Preview({ design }: { design: TableDesign }) {
  const [seats, setSeats] = useState<Seats>({});
  const onName = useCallback((id: string, name: string) => setSeats((cur) => ({ ...cur, [id]: name })), []);
  return (
    <>
      <FoodSeatingPage design={design} seats={seats} onName={onName} />
      <p className="ft-hint">This is a preview: names typed here aren't saved.</p>
    </>
  );
}

function Results({ s, onClose, onChanged }: { s: Share; onClose: () => void; onChanged: (s: Share) => void }) {
  const { brand } = useConfig();
  const { copied, copy } = useCopy();
  const design = useMemo(() => cleanDesign(s.design), [s.design]);
  const [draft, setDraft] = useState<TableDesign | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const n = namedCount(s.seats, design);

  /** PUT /api/shares: a new design, or the guests' link (made the first time it's asked for) */
  async function put(what: string, fields: Record<string, string>) {
    setBusy(what);
    setErr("");
    try {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      const { share } = await upload<{ share: Share }>(`shares?id=${s.id}`, form, () => {}, "PUT");
      onChanged(share);
      return share;
    } catch (e) {
      setErr((e as ApiError).message);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function saveDesign() {
    if (!draft) return;
    const lost = lostNames(s.seats, design, draft);
    if (lost.length && !confirm(`The smaller table has no chair for ${lost.join(", ")}. Save it anyway?`)) return;
    if (await put("design", { design: JSON.stringify(draft) })) setDraft(null);
  }

  async function guestLink(what: "copy" | "poster") {
    const share = s.guestToken ? s : await put(what, { guest: "1" });
    if (!share?.guestToken) return;
    const link = shareLink(share.guestToken);
    if (what === "copy") return copy("guest", link);
    setBusy("poster");
    try {
      const { downloadSeatPoster } = await import("../lib/exportSeatPoster");
      await downloadSeatPoster(design.name, link, brand);
    } catch {
      setErr("The poster couldn't be made. Try again.");
    } finally {
      setBusy("");
    }
  }

  if (draft)
    return (
      <section className="ft-setup" aria-labelledby="ft-edit-h">
        <h2 id="ft-edit-h">Edit {s.client}'s table</h2>
        <p>The link and the names stay. If the client has the page open, they see the change when they reload it.</p>
        <TableDesigner design={draft} onChange={setDraft}>
          {err && <p className="error" role="alert">{err}</p>}
          <div className="ft-edit-actions">
            <button className="btn-primary" onClick={saveDesign} disabled={!!busy}>{busy ? "Saving…" : "Save design"}</button>
            <button className="link-btn" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </TableDesigner>
      </section>
    );

  return (
    <section className="ft ft-results" aria-labelledby="ft-results-h">
      <header className="ft-results-head">
        <div>
          <p className="ft-for">{design.name ? `${design.name} · ` : ""}{s.client}</p>
          <h2 id="ft-results-h">{n ? `${n} of ${seatCount(design)} seats named` : "No names yet"}</h2>
          {!n && <p>{s.lastViewedAt ? "The client has opened the link but hasn't typed any names yet." : "The client hasn't opened the link yet."}</p>}
        </div>
        <div className="ft-results-tools">
          {!s.expired && <button className="btn-ghost btn-sm" onClick={() => setDraft(design)}>Edit design</button>}
          <button className="btn-ghost btn-sm" onClick={() => copy("list", seatsText(s.client, s.seats, design))} disabled={!n}>{copied === "list" ? "Copied ✓" : "Copy as text"}</button>
          <button className="link-btn" onClick={onClose}>Close</button>
        </div>
      </header>
      {err && <p className="error" role="alert">{err}</p>}
      <SeatTable design={design} seats={s.seats ?? {}} save />
      {!s.expired && (
        <div className="ft-guest-tools">
          <div>
            <h3>Find my seat</h3>
            <p>Put the poster at the entrance. Guests scan it, type their name, and their chair lights up. They see only their own seat and who's beside them, and can't change anything.</p>
          </div>
          <div className="ft-results-tools">
            <button className="btn-ghost btn-sm" onClick={() => guestLink("poster")} disabled={!!busy}>{busy === "poster" ? "Making the poster…" : "Download QR poster"}</button>
            <button className="btn-ghost btn-sm" onClick={() => guestLink("copy")} disabled={!!busy}>{copied === "guest" ? "Copied ✓" : "Copy guest link"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
