import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "../../lib/api";
import { FIND_MIN, NAME_MAX, seatLine, type FoundSeat, type TableDesign } from "../../lib/foodSeating";
import SeatTable from "./SeatTable";

/**
 * Find my seat: what a guest sees from the QR poster. They type their name, the server returns only their own seat and
 * who's beside them, and the table lights up their chair (in 3D the camera goes to it).
 */
export default function FindSeat({ id, design, logo, company, onFail }: { id: string; design: TableDesign; logo: string; company: string; onFail: (e: unknown) => void }) {
  const [name, setName] = useState("");
  const [found, setFound] = useState<FoundSeat[] | null>(null);
  const [mine, setMine] = useState<FoundSeat | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const heading = design.name || "Find your seat";
  useEffect(() => {
    const before = document.title;
    document.title = design.name ? `Find your seat · ${design.name}` : "Find your seat";
    return () => {
      document.title = before;
    };
  }, [design.name]);

  async function find(e: FormEvent) {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ found: FoundSeat[] }>(`view/answers?id=${id}`, { json: { find: name } });
      setFound(r.found);
      setMine(r.found.length === 1 ? r.found[0] : null);
      (document.activeElement as HTMLElement | null)?.blur(); // put the phone's keyboard away
    } catch (ex) {
      const e2 = ex as ApiError;
      if (e2.status === 401 || e2.status === 410) onFail(ex);
      else setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  const short = [...name.trim()].length < FIND_MIN;
  return (
    <div className="ft-guest">
      <header className="ft-guest-top"><img src={logo} alt={company} /></header>
      <main className="ft">
        <header className="ft-head">
          <h1>{heading}</h1>
          <p>Type your name to see where you're sitting.</p>
        </header>
        <form className="ft-find" onSubmit={find}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="Your name" aria-label="Your name" autoComplete="name" autoCapitalize="words" spellCheck={false} enterKeyHint="search" />
          <button type="submit" disabled={busy || !name.trim()}>{busy ? "Looking…" : "Find"}</button>
        </form>
        <div className="ft-found" role="status" aria-live="polite">
          {err && <p>{err}</p>}
          {found && !mine && found.length === 0 && (
            <p>{short ? `Type at least ${FIND_MIN} letters of your name, or all of it.` : "We couldn't find that name. Try your first name only, or ask the team at the entrance."}</p>
          )}
          {found && !mine && found.length > 1 && (
            <>
              <p>Which one is you?</p>
              {found.map((f) => (
                <button key={f.id} type="button" onClick={() => setMine(f)}>{f.name}</button>
              ))}
            </>
          )}
          {mine && (
            <>
              <h3>{mine.name}</h3>
              <p>{seatLine(mine)}</p>
            </>
          )}
        </div>
        {mine && <SeatTable design={design} seats={Object.fromEntries([mine, ...mine.beside].map((s) => [s.id, s.name]))} lit={mine.id} />}
      </main>
    </div>
  );
}
