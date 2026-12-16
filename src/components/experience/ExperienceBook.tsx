import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { assetUrl } from "../../lib/asset";
import { COMMENT_MAX, itemNo, itemsOf, type ExperienceChapter, type ExperienceCollection, type ExperienceItem, type Pick, type Picks } from "../../lib/experience";

/**
 * The Experience Collection, drawn page by page like the brochure (cover, introduction, contents, a chapter opener
 * and spreads of two experiences a page, closing page). Sizes are in brochure points (`--pt`, a 595-wide page) so
 * the proportions match the PDF; narrow screens stack each experience instead. Colours are fixed paper tones
 * (`--xc-*` in tokens.css), so it looks like the brochure in every theme.
 *
 * One page shows at a time, like turning the PDF's pages: a chapter bar on top, ‹ › arrows, ← → keys and a swipe
 * on phones. `page`/`onPage` let the parent turn it (else it keeps its own page); `tail` is an extra last page.
 *
 * mode "client": every experience has a tick box and a comment, changed through onPick.
 * mode "results": the client's picks, read-only. mode "preview": neither.
 */
export type BookMode = "preview" | "client" | "results";

/** the chapter-bar tab of the `tail` page */
export const SELECTION_TAB = "selection";

interface Props {
  c: ExperienceCollection;
  mode: BookMode;
  picks?: Picks;
  onPick?: (id: string, patch: Partial<Pick>) => void;
  /** shown on the cover ("Prepared for …") */
  client?: string;
  /** an extra last page, under the "Your selection" tab */
  tail?: ReactNode;
  page?: number;
  onPage?: (page: number) => void;
}

const noSave = (e: { preventDefault: () => void }) => e.preventDefault();

function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return <img className={`xc-photo ${className}`} src={assetUrl(src)} alt={alt} loading="lazy" decoding="async" draggable={false} onContextMenu={noSave} onDragStart={noSave} />;
}

/** One page of the book: a sheet that keeps the brochure's proportions and can grow for the controls. */
function Sheet({ kind, id, children }: { kind: string; id?: string; children: ReactNode }) {
  return (
    <section className={`xc-sheet xc-${kind}`} id={id}>
      <div className="xc-page">{children}</div>
    </section>
  );
}

function RunningHead({ crest, text }: { crest: string; text: string }) {
  return (
    <header className="xc-head">
      <img className="xc-head-crest" src={assetUrl(crest)} alt="" draggable={false} onContextMenu={noSave} />
      <span>{text}</span>
    </header>
  );
}

const Foot = ({ left, page }: { left: string; page: number }) => (
  <footer className="xc-foot">
    <span>{left}</span>
    <span>{String(page).padStart(2, "0")}</span>
  </footer>
);

/** A chapter's experiences as brochure pages: two a page, except a full-page ("tall") one, which stands alone. */
function pagesOf(items: ExperienceItem[]) {
  const pages: ExperienceItem[][] = [];
  for (const it of items) {
    const last = pages[pages.length - 1];
    if (it.layout.startsWith("tall") || !last || last.length === 2 || last[0].layout.startsWith("tall")) pages.push([it]);
    else last.push(it);
  }
  return pages;
}

function Choice({ item, mode, pick, onPick }: { item: ExperienceItem; mode: BookMode; pick?: Pick; onPick?: Props["onPick"] }) {
  if (mode === "preview") return null;
  const on = !!pick?.on;
  if (mode === "results")
    return (
      <div className={`xc-choice is-read ${on ? "is-on" : ""}`}>
        <p className="xc-choice-state">{on ? "✓ Chosen by the client" : "Not chosen"}</p>
        {pick?.comment && <p className="xc-choice-note">“{pick.comment}”</p>}
      </div>
    );
  return (
    <div className={`xc-choice ${on ? "is-on" : ""}`}>
      <label className="xc-tick">
        <input type="checkbox" checked={on} onChange={(e) => onPick?.(item.id, { on: e.target.checked })} />
        <span className="xc-box" aria-hidden />
        <span>{on ? "Added to my selection" : "Add to my selection"}</span>
      </label>
      <textarea
        className="xc-note"
        rows={2}
        maxLength={COMMENT_MAX}
        placeholder="Your comments (optional)"
        aria-label={`Your comments on ${item.title}`}
        value={pick?.comment ?? ""}
        onChange={(e) => onPick?.(item.id, { comment: e.target.value })}
      />
    </div>
  );
}

function Item({ item, mode, pick, onPick, flip }: { item: ExperienceItem; mode: BookMode; pick?: Pick; onPick?: Props["onPick"]; flip: boolean }) {
  return (
    <article className={`xc-item ${flip ? "is-flip" : ""} ${item.layout.startsWith("tall") ? "is-tall" : ""} ${pick?.on ? "is-picked" : ""}`} id={`xc-item-${item.id}`}>
      <div className="xc-item-text">
        <p className="xc-no">{itemNo(item.no)}</p>
        <h3 className="xc-title">{item.title}</h3>
        <p className="xc-body">{item.text}</p>
        <Choice item={item} mode={mode} pick={pick} onPick={onPick} />
      </div>
      <div className={`xc-photos xc-l-${item.layout}`}>
        {item.photos.map((p, i) => (
          <Photo key={p} src={p} alt={`${item.title}, photo ${i + 1}`} />
        ))}
      </div>
    </article>
  );
}

function ChapterOpener({ ch, index }: { ch: ExperienceChapter; index: number }) {
  return (
    <Sheet kind="chapter" id={`xc-ch-${ch.id}`}>
      <div className="xc-chapter-side">
        <p className="xc-eyebrow">Chapter {ch.numeral}</p>
        <div className="xc-chapter-lower">
          <p className="xc-numeral" aria-hidden>{ch.numeral}</p>
          <h2 className="xc-chapter-name">{ch.name}</h2>
          <p className="xc-chapter-sub">{ch.subtitle}</p>
          <p className="xc-chapter-blurb">{ch.blurb}</p>
        </div>
      </div>
      <Photo className="xc-chapter-photo" src={ch.photo} alt={`${ch.name}: ${ch.subtitle}`} />
      <span className="sr-only">Chapter {index + 1}</span>
    </Sheet>
  );
}


/** One page of the book as the pager sees it: which chapter-bar tab it belongs to and the photos to preload. */
interface Leaf {
  key: string;
  tab: string;
  photos: string[];
  node: ReactNode;
}

const typing = (el: EventTarget | null) => {
  const t = el as HTMLElement | null;
  return !!t && typeof t.tagName === "string" && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
};

const reduceMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function ExperienceBook({ c, mode, picks, onPick, client, tail, page: pageProp, onPage }: Props) {
  // brochure page numbers: cover 1, introduction 2, contents 3, then each chapter's opener and its pages
  const plan = useMemo(() => {
    let n = 3;
    return c.chapters.map((ch) => {
      const opener = ++n;
      const pages = pagesOf(itemsOf(c, ch.id)).map((items) => ({ items, n: ++n }));
      return { ch, opener, pages };
    });
  }, [c]);

  const [own, setOwn] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false); // false until the first page has shown
  const touch = useRef<{ x: number; y: number } | null>(null);

  const leaves: Leaf[] = [];
  const firstOf = new Map<string, number>();
  const add = (leaf: Leaf) => {
    if (!firstOf.has(leaf.tab)) firstOf.set(leaf.tab, leaves.length);
    leaves.push(leaf);
  };
  const go = (to: number) => {
    const next = Math.max(0, Math.min(leaves.length - 1, to));
    if (next === page) return;
    setDir(next > page ? 1 : -1);
    if (pageProp === undefined) setOwn(next);
    onPage?.(next);
  };
  const goTab = (tab: string) => go(firstOf.get(tab) ?? 0);

  add({
    key: "cover",
    tab: "welcome",
    photos: [c.cover, c.crest],
    node: (
      <Sheet kind="cover">
        <Photo className="xc-cover-photo" src={c.cover} alt="Engraved champagne flutes tied with pink satin ribbons" />
        <div className="xc-cover-panel">
          <img className="xc-cover-crest" src={assetUrl(c.crest)} alt="Parinay Weddings" draggable={false} onContextMenu={noSave} />
          <h1 className="xc-cover-title">
            The Experience <em>Collection</em>
          </h1>
          <span className="xc-rule" aria-hidden />
          <p className="xc-cover-tag">{c.tagline}</p>
          {client && <p className="xc-cover-for">Prepared for {client}</p>}
        </div>
      </Sheet>
    ),
  });

  add({
    key: "intro",
    tab: "welcome",
    photos: c.intro.photos,
    node: (
      <Sheet kind="intro">
        <RunningHead crest={c.crest} text="The Experience Collection" />
        <div className="xc-intro-body">
          <p className="xc-eyebrow">{c.intro.eyebrow}</p>
          <h2 className="xc-display">
            {c.intro.heading} <em>{c.intro.accent}</em>
          </h2>
          {c.intro.paragraphs.map((t) => (
            <p key={t} className="xc-lead">{t}</p>
          ))}
          <ol className="xc-pillars">
            {c.intro.pillars.map((p, i) => (
              <li key={p.title}>
                <span className="xc-roman">{["i.", "ii.", "iii.", "iv."][i]}</span>
                <strong>{p.title}</strong>
                <span>{p.text}</span>
              </li>
            ))}
          </ol>
          <div className="xc-strip">
            {c.intro.photos.map((p, i) => (
              <Photo key={p} src={p} alt={`Experiences at a Parinay wedding, photo ${i + 1}`} />
            ))}
          </div>
        </div>
        <Foot left="Parinay Weddings" page={2} />
      </Sheet>
    ),
  });

  add({
    key: "contents",
    tab: "welcome",
    photos: [],
    node: (
      <Sheet kind="contents">
        <RunningHead crest={c.crest} text="The Experience Collection" />
        <div className="xc-intro-body">
          <p className="xc-eyebrow">Contents</p>
          <h2 className="xc-display xc-display-two">
            Seven worlds of <em>experience</em>
          </h2>
          <ul className="xc-toc">
            {c.chapters.map((ch) => {
              const n = itemsOf(c, ch.id).length;
              const picked = picks ? itemsOf(c, ch.id).filter((i) => picks[i.id]?.on).length : 0;
              return (
                <li key={ch.id}>
                  <button type="button" onClick={() => goTab(ch.id)}>
                    <span className="xc-toc-num">{ch.numeral}</span>
                    <span className="xc-toc-name">{ch.name}</span>
                    <span className="xc-toc-sub">{ch.subtitle}</span>
                    <span className="xc-toc-count">
                      {n} experiences{picked ? <b> · {picked} chosen</b> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <Foot left="Parinay Weddings" page={3} />
      </Sheet>
    ),
  });

  plan.forEach(({ ch, pages }, ci) => {
    add({ key: `ch-${ch.id}`, tab: ch.id, photos: [ch.photo], node: <ChapterOpener ch={ch} index={ci} /> });
    for (const { items, n } of pages)
      add({
        key: `p-${n}`,
        tab: ch.id,
        photos: items.flatMap((it) => it.photos),
        node: (
          <Sheet kind={items[0].layout.startsWith("tall") ? "spread is-single" : "spread"}>
            <RunningHead crest={c.crest} text={`${ch.numeral} · ${ch.name} — ${ch.subtitle}`} />
            <div className="xc-spread-body">
              {items.map((it, i) => (
                <Item key={it.id} item={it} mode={mode} pick={picks?.[it.id]} onPick={onPick} flip={i === 1} />
              ))}
            </div>
            <Foot left="The Experience Collection" page={n} />
          </Sheet>
        ),
      });
  });

  add({
    key: "closing",
    tab: "closing",
    photos: [],
    node: (
      <Sheet kind="closing">
        <div className="xc-closing-body">
          <p className="xc-eyebrow">{c.closing.eyebrow}</p>
          <h2 className="xc-display">
            {c.closing.heading} <em>{c.closing.accent}</em>
          </h2>
          <p className="xc-lead">{c.closing.text}</p>
          <ol className="xc-points">
            {c.closing.points.map((t, i) => (
              <li key={t}>
                <span className="xc-roman">{["i", "ii", "iii", "iv"][i]}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <img className="xc-closing-crest" src={assetUrl(c.crest)} alt="Parinay Weddings — Happily ever after" draggable={false} onContextMenu={noSave} />
        </div>
      </Sheet>
    ),
  });

  if (tail) add({ key: "tail", tab: SELECTION_TAB, photos: [], node: <section className="xc-sheet xc-tail">{tail}</section> });

  const page = Math.max(0, Math.min(leaves.length - 1, pageProp ?? own));
  const leaf = leaves[page];

  const tabs = [
    { id: "welcome", label: "Welcome", count: 0 },
    ...c.chapters.map((ch) => ({ id: ch.id, label: `${ch.numeral} · ${ch.name}`, count: picks ? itemsOf(c, ch.id).filter((i) => picks[i.id]?.on).length : 0 })),
    { id: "closing", label: "Closing", count: 0 },
    ...(tail ? [{ id: SELECTION_TAB, label: "Your selection", count: 0 }] : []),
  ];

  // turning a page: back to the top of the book if it scrolled past it, and the next pages' photos fetched early
  useEffect(() => {
    if (moved.current && root.current && root.current.getBoundingClientRect().top < 0)
      root.current.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" });
    moved.current = true;
    for (const near of [leaves[page + 1], leaves[page + 2], leaves[page - 1]])
      for (const p of near?.photos ?? []) new Image().src = assetUrl(p);
    // keep the current chapter's tab in view in the bar (sideways only, never the page)
    const bar = root.current?.querySelector<HTMLElement>(".xc-chapters");
    const tab = bar?.querySelector<HTMLElement>(".is-on");
    if (bar && tab && (tab.offsetLeft < bar.scrollLeft || tab.offsetLeft + tab.offsetWidth > bar.scrollLeft + bar.clientWidth))
      bar.scrollTo({ left: tab.offsetLeft - 16, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  // ← → turn the page, except while writing a comment
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || typing(e.target) || e.defaultPrevented) return;
      if (e.key === "ArrowRight") goRef.current(pageRef.current + 1);
      else if (e.key === "ArrowLeft") goRef.current(pageRef.current - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pageRef = useRef(page);
  pageRef.current = page;

  const last = leaves.length - 1;
  const shown = String(page + 1).padStart(2, "0");

  return (
    <div className="xc xc-book" ref={root} onContextMenu={noSave}>
      <nav className="xc-chapters" aria-label="Chapters">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === leaf.tab ? "is-on" : ""}
            aria-current={t.id === leaf.tab ? "true" : undefined}
            onClick={() => goTab(t.id)}
          >
            {t.label}
            {t.count > 0 && <b aria-label={`${t.count} chosen`}>{t.count}</b>}
          </button>
        ))}
      </nav>

      <div
        className="xc-stage"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = e.touches.length === 1 && !typing(e.target) ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - s.x;
          const dy = t.clientY - s.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx < 0 ? 1 : -1));
        }}
      >
        <button type="button" className="xc-turn is-prev" onClick={() => go(page - 1)} disabled={page === 0} aria-label="Previous page">
          <span aria-hidden>‹</span>
        </button>
        <div key={leaf.key} className={`xc-leaf ${dir > 0 ? "is-fwd" : "is-back"}`}>
          {leaf.node}
        </div>
        <button type="button" className="xc-turn is-next" onClick={() => go(page + 1)} disabled={page === last} aria-label="Next page">
          <span aria-hidden>›</span>
        </button>
      </div>

      <div className="xc-pager">
        <button type="button" onClick={() => go(page - 1)} disabled={page === 0}>
          ‹ Previous
        </button>
        <span className="xc-pageno" aria-live="polite">
          Page {shown} <i>of</i> {String(leaves.length).padStart(2, "0")}
        </span>
        <button type="button" onClick={() => go(page + 1)} disabled={page === last}>
          Next ›
        </button>
        <span className="xc-progress" aria-hidden>
          <span style={{ width: `${((page + 1) / leaves.length) * 100}%` }} />
        </span>
      </div>
    </div>
  );
}
