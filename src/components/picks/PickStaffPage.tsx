import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useCopy } from "../ShareResult";
import Loading from "../Loading";
import ShareStaffPage from "./ShareStaffPage";
import type { Share } from "../../lib/shares";
import { chosen, commentsOnly, itemNo, picksText, type PickBook, type PickItem, type Picks } from "../../lib/experience";

/** A brochure a client picks from: the Experience Collection or the shower games. */
export type PickCollection = PickBook<PickItem & { chapter: string }> & { chapters: { id: string; name: string }[] };

/** What differs between the Experience Collection page and the shower games page. */
export interface PickKind<C extends PickCollection> {
  /** the share kind, and the form field that asks the server for one */
  kind: "experience" | "games";
  /** shown in the breadcrumb and sent as the share's title */
  title: string;
  heading: string;
  help: string;
  /** "experience" or "game", for counts ("3 games chosen") */
  noun: string;
  /** the badge in the list: EXP or GAME */
  badge: string;
  previewTab: string;
  loadingLabel: string;
  load: () => Promise<C>;
  subtitle: (c: C | null) => string;
  lede: ReactNode;
  /** an empty list's line */
  empty: string;
  renderBook: (c: C, mode: "preview" | "results", picks?: Picks, client?: string) => ReactNode;
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** The staff page for a brochure clients pick from (#/experience, #/games): ShareStaffPage with the brochure's preview and each client's picks. */
export default function PickStaffPage<C extends PickCollection>({ k, onReauth }: { k: PickKind<C>; onReauth: () => void }) {
  const [c, setC] = useState<C | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    k.load().then(setC, (e: Error) => setError(e.message));
  }, [k]);

  return (
    <ShareStaffPage
      onReauth={onReauth}
      k={{
        ...k,
        subtitle: k.subtitle(c),
        answers: "choices",
        what: "their choices",
        error,
        status: (s) => {
          const picked = c ? chosen(c, s.picks).length : Object.values(s.picks ?? {}).filter((p) => p.on).length;
          return picked ? `${plural(picked, k.noun)} chosen` : "Nothing chosen yet";
        },
        preview: c ? k.renderBook(c, "preview") : !error && <Loading label={k.loadingLabel} />,
        renderResults: (s, onClose) => c && <Results k={k} s={s} c={c} onClose={onClose} />,
      }}
    />
  );
}

/** One client's choices: the list (with Copy for WhatsApp or email), and the book with their ticks and comments. */
function Results<C extends PickCollection>({ k, s, c, onClose }: { k: PickKind<C>; s: Share; c: C; onClose: () => void }) {
  const { copied, copy } = useCopy();
  const [book, setBook] = useState(false);
  const list = useMemo(() => chosen(c, s.picks), [c, s.picks]);
  const others = useMemo(() => commentsOnly(c, s.picks), [c, s.picks]);
  const chapterOf = (id: string) => c.chapters.find((x) => x.id === id);
  return (
    <section className="xc-results" aria-labelledby="xc-results-h">
      <div className="xc-summary">
        <div className="xc-results-head">
          <div>
            <p className="xc-eyebrow">{s.client}</p>
            <h2 id="xc-results-h">{list.length ? `${plural(list.length, k.noun)} chosen` : "Nothing chosen yet"}</h2>
          </div>
          <div className="xc-results-tools">
            <button className="btn-ghost btn-sm" onClick={() => copy("list", picksText(c, s.client, s.picks, k.noun))} disabled={!list.length && !others.length}>{copied ? "Copied ✓" : "Copy as text"}</button>
            <button className="btn-ghost btn-sm" onClick={() => setBook((b) => !b)}>{book ? "Hide the book" : "Show in the book"}</button>
            <button className="link-btn" onClick={onClose}>Close</button>
          </div>
        </div>
        {list.length > 0 && (
          <ol>
            {list.map(({ item, comment }) => (
              <li key={item.id}>
                <span>{itemNo(item.no)}</span>
                <strong>
                  {item.title} <small className="xc-results-ch">· {chapterOf(item.chapter)?.name}</small>
                </strong>
                {comment && <em>{comment}</em>}
              </li>
            ))}
          </ol>
        )}
        {others.length > 0 && (
          <>
            <p className="xc-eyebrow" style={{ marginTop: 20 }}>{`Comments on ${k.noun}s not chosen`}</p>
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
        {!list.length && !others.length && <p>{s.lastViewedAt ? "The client has opened the link but hasn't chosen anything yet." : "The client hasn't opened the link yet."}</p>}
      </div>
      {book && k.renderBook(c, "results", s.picks, s.client)}
    </section>
  );
}
