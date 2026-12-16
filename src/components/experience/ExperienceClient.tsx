import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../../lib/api";
import { chosen, cleanPicks, commentsOnly, itemNo, loadExperiences, type ExperienceCollection, type Pick, type Picks } from "../../lib/experience";
import ExperienceBook from "./ExperienceBook";
import Loading from "../Loading";

type SaveState = "idle" | "waiting" | "saving" | "saved" | "error";
const SAVE_AFTER_MS = 1200;

/**
 * The client's side of an Experience Collection link: the book with a tick and a comment on every experience,
 * saved to the server a moment after each change (POST /api/view/answers, the whole selection each time), and once
 * more when the page is hidden. A lost session (401) or an ended link (410) goes back to the password gate.
 */
export default function ExperienceClient({ id, client, initial, onFail }: { id: string; client: string; initial: Picks; onFail: (e: unknown) => void }) {
  const [c, setC] = useState<ExperienceCollection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [picks, setPicks] = useState<Picks>(initial);
  const [state, setState] = useState<SaveState>("idle");
  const [page, setPage] = useState(0);
  const latest = useRef(picks);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // saves run one after another, so an older selection can never land after a newer one
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    loadExperiences().then(setC, (e: Error) => setLoadError(e.message));
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      setState("saving");
      try {
        await api(`view/answers?id=${id}`, { json: { picks: cleanPicks(latest.current) } });
        setState(dirty.current ? "waiting" : "saved");
      } catch (e) {
        const err = e as ApiError;
        dirty.current = true;
        setState("error");
        if (err.status === 401 || err.status === 410) onFail(e);
      }
    });
  }, [id, onFail]);

  const onPick = useCallback(
    (itemId: string, patch: Partial<Pick>) => {
      setPicks((cur) => {
        const next = { ...cur, [itemId]: { ...(cur[itemId] ?? { on: false }), ...patch } };
        latest.current = next;
        return next;
      });
      dirty.current = true;
      setState("waiting");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_AFTER_MS);
    },
    [flush],
  );

  // leaving or hiding the page: send what's waiting straight away; keepalive lets it finish after the page goes
  useEffect(() => {
    const now = () => {
      if (!dirty.current) return;
      clearTimeout(timer.current);
      dirty.current = false;
      fetch(`./api/view/answers?id=${id}`, {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ picks: cleanPicks(latest.current) }),
      }).then(
        (r) => setState(r.ok ? "saved" : "error"),
        () => {
          dirty.current = true;
          setState("error");
        },
      );
    };
    const hidden = () => document.visibilityState === "hidden" && now();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", now);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", now);
      clearTimeout(timer.current);
    };
  }, [id]);

  if (loadError) return <p className="xc-loading" role="alert">{loadError}</p>;
  if (!c) return <Loading label="Opening the Experience Collection…" />;

  const list = chosen(c, picks);
  const others = commentsOnly(c, picks);
  const stateText =
    state === "saving" || state === "waiting" ? "Saving…" : state === "saved" ? "Saved ✓" : state === "error" ? "Not saved yet" : "Your choices save as you go";

  const summary = (
      <div className="xc-summary" id="xc-summary" aria-labelledby="xc-summary-h">
        <p className="xc-eyebrow">Your selection</p>
        <h2 id="xc-summary-h">{list.length ? `${list.length} experience${list.length === 1 ? "" : "s"} chosen` : "Nothing chosen yet"}</h2>
        {list.length ? (
          <ol>
            {list.map(({ item, comment }) => (
              <li key={item.id}>
                <span>{itemNo(item.no)}</span>
                <strong>{item.title}</strong>
                {comment && <em>{comment}</em>}
              </li>
            ))}
          </ol>
        ) : (
          <p>Tick “Add to my selection” on any experience you'd like at your celebration, and add a comment if you wish.</p>
        )}
        {others.length > 0 && (
          <>
            <p className="xc-eyebrow" style={{ marginTop: 20 }}>Your comments on others</p>
            <ol>
              {others.map(({ item, comment }) => (
                <li key={item.id}>
                  <span>{itemNo(item.no)}</span>
                  <strong>{item.title}</strong>
                  <em>{comment}</em>
                </li>
              ))}
            </ol>
          </>
        )}
        <p style={{ marginTop: 16 }}>Your planner sees your choices as you make them. You can come back and change them while this link is active.</p>
      </div>
  );

  return (
    <div className="xc-client">
      <ExperienceBook c={c} mode="client" picks={picks} onPick={onPick} client={client} tail={summary} page={page} onPage={setPage} />
      <div className="xc-bar" role="status" aria-live="polite">
        <strong>{list.length} selected</strong>
        <span className={`xc-bar-state ${state === "error" ? "is-error" : ""}`}>{stateText}</span>
        {state === "error" && (
          <button type="button" onClick={() => { dirty.current = true; flush(); }}>Try again</button>
        )}
        <button type="button" onClick={() => setPage(Number.MAX_SAFE_INTEGER)}>See my selection</button>
      </div>
    </div>
  );
}
