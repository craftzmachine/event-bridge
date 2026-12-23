import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import useAutosave from "./useAutosave";
import { chosen, cleanPicks, commentsOnly, itemNo, type PickBook, type PickItem, type Pick, type Picks } from "../../lib/experience";
import Loading from "../Loading";

export interface BookProps {
  picks: Picks;
  onPick: (id: string, patch: Partial<Pick>) => void;
  only: boolean;
  onOnly: (only: boolean) => void;
  client: string;
}

/** What differs between the Experience Collection and the shower games on the client's side. */
export interface PickClientKind<C extends PickBook> {
  load: () => Promise<C>;
  renderBook: (c: C, p: BookProps) => ReactNode;
  /** scrolls to an item's card and flashes it */
  showCard: (id: string) => void;
  /** the small picture in the selection drawer: a photo or an emoji */
  thumb: (item: C["items"][number]) => ReactNode;
  /** "experience" or "game" */
  noun: string;
  /** the toggle's wording, quoted in the empty drawer */
  addLabel: string;
  loadingLabel: string;
  /** an extra class on the wrapper, for the games' own palette */
  className?: string;
}
/** what a save sends */
const body = (picks: Picks) => ({ picks: cleanPicks(picks) });

/**
 * The client's side of a pick link (the Experience Collection, the shower games): the book with a tick and a comment on every item,
 * saved to the server a moment after each change (POST /api/view/answers, the whole selection each time), and once
 * more when the page is hidden. The link opens without a password; a lost session (401) opens it again, and an
 * ended link (410) shows that it has ended.
 */
export default function PickClient<C extends PickBook<PickItem>>({ k, id, client, initial, onFail }: { k: PickClientKind<C>; id: string; client: string; initial: Picks; onFail: (e: unknown) => void }) {
  const [c, setC] = useState<C | null>(null);
  const [loadError, setLoadError] = useState("");
  const { value: picks, change, state, stateText, retry } = useAutosave(id, initial, body, onFail);
  const [drawer, setDrawer] = useState(false);
  const [only, setOnly] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    k.load().then(setC, (e: Error) => setLoadError(e.message));
  }, [k]);

  const onPick = useCallback(
    (itemId: string, patch: Partial<Pick>) => change((cur) => ({ ...cur, [itemId]: { ...(cur[itemId] ?? { on: false }), ...patch } })),
    [change],
  );

  // the selection drawer: focus its close button, Esc closes it, and focus goes back where it was
  useEffect(() => {
    if (!drawer) return;
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      back?.focus?.({ preventScroll: true });
    };
  }, [drawer]);

  if (loadError) return <p className="xc-loading" role="alert">{loadError}</p>;
  if (!c) return <Loading label={k.loadingLabel} />;

  const list = chosen(c, picks);
  const others = commentsOnly(c, picks);

  const view = (itemId: string) => {
    setDrawer(false);
    window.setTimeout(() => k.showCard(itemId), 60);
  };

  return (
    <div className={`xc-client ${k.className ?? ""}`}>
      {k.renderBook(c, { picks, onPick, only, onOnly: setOnly, client })}
      <div className="xc-bar">
        <div className="xc-bar-info">
          <strong className="xc-bar-count">
            <span>{list.length}</span> selected
          </strong>
          <span className={`xc-bar-state is-${state}`} role="status" aria-live="polite">
            {stateText}
          </span>
        </div>
        {state === "error" && (
          <button type="button" onClick={retry}>Try again</button>
        )}
        {/* phones: the "Only my selection" switch lives here, by the thumb */}
        <label className={`xc-only xc-bar-only ${only ? "is-on" : ""}`}>
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          <span className="xc-only-switch" aria-hidden />
          <span>Mine</span>
        </label>
        <button type="button" className="is-main" onClick={() => setDrawer(true)} aria-haspopup="dialog" aria-expanded={drawer}>
          My selection
        </button>
      </div>

      {drawer && (
        <div className="xc-drawer-scrim" onClick={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <aside className="xc-drawer" role="dialog" aria-modal="true" aria-labelledby="xc-drawer-h">
            <header className="xc-drawer-head">
              <div>
                <p className="xc-eyebrow">Your selection</p>
                <h2 id="xc-drawer-h">{list.length ? `${list.length} ${k.noun}${list.length === 1 ? "" : "s"} chosen` : "Nothing chosen yet"}</h2>
              </div>
              <button type="button" className="xc-drawer-close" ref={closeBtn} onClick={() => setDrawer(false)} aria-label="Close your selection">
                ×
              </button>
            </header>
            <div className="xc-drawer-body">
              {list.length ? (
                <ol className="xc-picklist">
                  {list.map(({ item, comment }) => (
                    <li key={item.id}>
                      {k.thumb(item)}
                      <div>
                        <span className="xc-no">{itemNo(item.no)}</span>
                        <strong>{item.title}</strong>
                        {comment && <em>“{comment}”</em>}
                        <span className="xc-picklist-actions">
                          <button type="button" onClick={() => view(item.id)}>View</button>
                          <button type="button" onClick={() => onPick(item.id, { on: false })}>Remove</button>
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="xc-drawer-empty">Tick “{k.addLabel}” on any {k.noun} you'd love, and add a note if you wish.</p>
              )}
              {others.length > 0 && (
                <>
                  <p className="xc-eyebrow xc-drawer-sub">Your notes on others</p>
                  <ol className="xc-picklist is-notes">
                    {others.map(({ item, comment }) => (
                      <li key={item.id}>
                        {k.thumb(item)}
                        <div>
                          <span className="xc-no">{itemNo(item.no)}</span>
                          <strong>{item.title}</strong>
                          <em>“{comment}”</em>
                          <span className="xc-picklist-actions">
                            <button type="button" onClick={() => view(item.id)}>View</button>
                            <button type="button" onClick={() => onPick(item.id, { on: true })}>Add it</button>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
            <p className="xc-drawer-foot">Your planner sees your choices as you make them. You can come back and change them while this link is active.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
