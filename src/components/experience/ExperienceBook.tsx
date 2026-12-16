import { useEffect, useMemo, useRef, useState, type ReactNode, type UIEvent } from "react";
import { assetUrl } from "../../lib/asset";
import { COMMENT_MAX, itemNo, itemsOf, type ExperienceChapter, type ExperienceCollection, type ExperienceItem, type Pick, type Picks } from "../../lib/experience";

/**
 * The Experience Collection as one compact, scrolling page in the brochure's paper colours and type: an opening
 * band (cover photo, title, introduction), a sticky chapter bar that follows the scroll, and each chapter as a slim
 * photo band over a grid of cards (one card per experience, its photos in a small swipeable carousel). On phones a
 * chapter's cards are a sideways row, so the page scrolls chapter by chapter.
 *
 * mode "client": every card has an "Add to my selection" toggle and a note, changed through onPick.
 * mode "results": the client's picks, read-only. mode "preview": neither.
 */
export type BookMode = "preview" | "client" | "results";

interface Props {
  c: ExperienceCollection;
  mode: BookMode;
  picks?: Picks;
  onPick?: (id: string, patch: Partial<Pick>) => void;
  /** shown in the opening band ("Prepared for …") */
  client?: string;
}

const noSave = (e: { preventDefault: () => void }) => e.preventDefault();
const smooth = (): ScrollBehavior =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/** Scrolls to a card and makes it glow for a moment (the client's "View" in their selection). */
export function showCard(id: string) {
  const el = document.getElementById(`xc-item-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: smooth(), block: "center", inline: "center" });
  el.classList.remove("is-flash");
  void el.offsetWidth;
  el.classList.add("is-flash");
  window.setTimeout(() => el.classList.remove("is-flash"), 1800);
}

function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return <img className={`xc-photo ${className}`} src={assetUrl(src)} alt={alt} loading="lazy" decoding="async" draggable={false} onContextMenu={noSave} onDragStart={noSave} />;
}

/** An item's photos, one at a time: swipe or scroll sideways, or the ‹ › buttons and dots. */
function Carousel({ photos, title, picked }: { photos: string[]; title: string; picked: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const go = (i: number) => {
    const t = track.current;
    if (t) t.scrollTo({ left: i * t.clientWidth, behavior: smooth() });
  };
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const t = e.currentTarget;
    setAt(Math.round(t.scrollLeft / Math.max(1, t.clientWidth)));
  };
  const many = photos.length > 1;
  return (
    <div className={`xc-pics ${picked ? "is-picked" : ""}`}>
      <div className="xc-pics-track" ref={track} onScroll={many ? onScroll : undefined}>
        {photos.map((p, i) => (
          <Photo key={p} src={p} alt={`${title}, photo ${i + 1} of ${photos.length}`} />
        ))}
      </div>
      {picked && <span className="xc-pics-tick" aria-hidden>✓</span>}
      {many && (
        <>
          <button type="button" className="xc-pics-btn is-prev" onClick={() => go(at - 1)} disabled={at === 0} aria-label={`Previous photo of ${title}`}>
            ‹
          </button>
          <button type="button" className="xc-pics-btn is-next" onClick={() => go(at + 1)} disabled={at >= photos.length - 1} aria-label={`Next photo of ${title}`}>
            ›
          </button>
          <span className="xc-dots" aria-hidden>
            {photos.map((p, i) => (
              <i key={p} className={i === at ? "is-on" : ""} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}

function Choice({ item, mode, pick, onPick }: { item: ExperienceItem; mode: BookMode; pick?: Pick; onPick?: Props["onPick"] }) {
  const [noteOpen, setNoteOpen] = useState(!!pick?.comment);
  if (mode === "preview") return null;
  const on = !!pick?.on;
  if (mode === "results")
    return (
      <div className={`xc-choice is-read ${on ? "is-on" : ""}`}>
        <p className="xc-choice-state">{on ? "✓ Chosen" : "Not chosen"}</p>
        {pick?.comment && <p className="xc-choice-note">“{pick.comment}”</p>}
      </div>
    );
  return (
    <div className={`xc-choice ${on ? "is-on" : ""}`}>
      <div className="xc-choice-row">
        <label className="xc-toggle">
          <input type="checkbox" checked={on} onChange={(e) => onPick?.(item.id, { on: e.target.checked })} />
          <span className="xc-toggle-mark" aria-hidden />
          <span>{on ? "Added" : "Add to my selection"}</span>
        </label>
        {!noteOpen && (
          <button type="button" className="xc-note-link" onClick={() => setNoteOpen(true)} aria-label={`Add a note on ${item.title}`}>
            + Add a note
          </button>
        )}
      </div>
      {noteOpen && (
        <textarea
          className="xc-note"
          rows={2}
          maxLength={COMMENT_MAX}
          autoFocus={!pick?.comment}
          placeholder="Your note for the planner"
          aria-label={`Your note on ${item.title}`}
          value={pick?.comment ?? ""}
          onChange={(e) => onPick?.(item.id, { comment: e.target.value })}
        />
      )}
    </div>
  );
}

function Card({ item, mode, pick, onPick }: { item: ExperienceItem; mode: BookMode; pick?: Pick; onPick?: Props["onPick"] }) {
  return (
    <article className={`xc-card ${pick?.on ? "is-picked" : ""}`} id={`xc-item-${item.id}`}>
      <Carousel photos={item.photos} title={item.title} picked={!!pick?.on} />
      <div className="xc-card-text">
        <p className="xc-no">{itemNo(item.no)}</p>
        <h3 className="xc-title">{item.title}</h3>
        <p className="xc-body">{item.text}</p>
        <Choice item={item} mode={mode} pick={pick} onPick={onPick} />
      </div>
    </article>
  );
}

/** A chapter's cards: a grid, or on phones a sideways row with a "3 / 9" count. */
function Row({ count, children }: { count: number; children: ReactNode }) {
  const [at, setAt] = useState(0);
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const t = e.currentTarget;
    const card = t.firstElementChild as HTMLElement | null;
    if (!card || t.scrollWidth <= t.clientWidth + 4) return;
    setAt(Math.min(count - 1, Math.round(t.scrollLeft / (card.offsetWidth + 12))));
  };
  return (
    <>
      <div className="xc-grid" onScroll={onScroll}>
        {children}
      </div>
      {count > 1 && (
        <p className="xc-swipe" aria-hidden>
          <span>Swipe</span> {at + 1} / {count}
        </p>
      )}
    </>
  );
}

function ChapterBand({ ch }: { ch: ExperienceChapter }) {
  return (
    <header className="xc-band">
      <div className="xc-band-text">
        <p className="xc-band-num" aria-hidden>{ch.numeral}</p>
        <div>
          <h2 className="xc-band-name">
            <span className="sr-only">Chapter {ch.numeral}: </span>
            {ch.name}
          </h2>
          <p className="xc-band-sub">{ch.subtitle}</p>
          <p className="xc-band-blurb">{ch.blurb}</p>
        </div>
      </div>
      <Photo className="xc-band-photo" src={ch.photo} alt="" />
    </header>
  );
}

export default function ExperienceBook({ c, mode, picks, onPick, client }: Props) {
  const [active, setActive] = useState("welcome");
  const [only, setOnly] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const isPicked = (id: string) => !!picks?.[id]?.on;
  const filtering = only && mode !== "preview";

  const chapters = useMemo(() => c.chapters.map((ch) => ({ ch, items: itemsOf(c, ch.id) })), [c]);

  // the chapter in view lights up its tab
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = [...document.querySelectorAll<HTMLElement>(".xc [data-xc-section]")];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (seen) setActive((seen.target as HTMLElement).dataset.xcSection ?? "welcome");
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters, filtering]);

  // the chapter bar sticks just under the page's own sticky top bar (the viewer's or the shell's), whatever its height
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const top = document.querySelector<HTMLElement>(".cv-bar, .shell-bar");
    const el = root.current;
    if (!top || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => el.style.setProperty("--xc-top", `${Math.round(top.getBoundingClientRect().height)}px`));
    ro.observe(top);
    return () => ro.disconnect();
  }, []);

  // keep the active tab in view in the bar (sideways only, never the page)
  useEffect(() => {
    const b = bar.current;
    const tab = b?.querySelector<HTMLElement>(".is-on");
    if (b && tab && (tab.offsetLeft < b.scrollLeft || tab.offsetLeft + tab.offsetWidth > b.scrollLeft + b.clientWidth))
      b.scrollTo({ left: tab.offsetLeft - 24, behavior: smooth() });
  }, [active]);

  const goTo = (id: string) => {
    setActive(id);
    document.getElementById(`xc-sec-${id}`)?.scrollIntoView({ behavior: smooth(), block: "start" });
  };

  const shown = chapters
    .map(({ ch, items }) => ({ ch, items: filtering ? items.filter((i) => isPicked(i.id)) : items }))
    .filter(({ items }) => items.length > 0);

  return (
    <div className="xc" ref={root} onContextMenu={noSave}>
      <section className="xc-hero" id="xc-sec-welcome" data-xc-section="welcome">
        <Photo className="xc-hero-photo" src={c.cover} alt="Engraved champagne flutes tied with pink satin ribbons" />
        <div className="xc-hero-panel">
          <img className="xc-hero-crest" src={assetUrl(c.crest)} alt="Parinay Weddings" draggable={false} onContextMenu={noSave} />
          <h1 className="xc-hero-title">
            The Experience <em>Collection</em>
          </h1>
          <p className="xc-hero-tag">{c.tagline}</p>
          {client && <p className="xc-hero-for">Prepared for {client}</p>}
          {mode === "client" && <p className="xc-hero-how">Tick what you'd love at your celebration and add a note to anything. Your choices save as you go.</p>}
        </div>
      </section>

      <section className="xc-intro">
        <p className="xc-eyebrow">{c.intro.eyebrow}</p>
        <h2 className="xc-display">
          {c.intro.heading} <em>{c.intro.accent}</em>
        </h2>
        <p className="xc-lead">{c.intro.paragraphs[0]}</p>
        {c.intro.paragraphs.length > 1 && (
          <details className="xc-more">
            <summary>Read more</summary>
            {c.intro.paragraphs.slice(1).map((t) => (
              <p key={t} className="xc-lead">{t}</p>
            ))}
          </details>
        )}
        <ol className="xc-pillars">
          {c.intro.pillars.map((p, i) => (
            <li key={p.title}>
              <span className="xc-roman">{["i", "ii", "iii", "iv"][i]}</span>
              <strong>{p.title}</strong>
              <span>{p.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <nav className="xc-bar-ch" aria-label="Chapters">
        <div className="xc-tabs-row" ref={bar}>
          <button type="button" className={active === "welcome" ? "is-on" : ""} onClick={() => goTo("welcome")}>
            Welcome
          </button>
          {chapters.map(({ ch, items }) => {
            const n = picks ? items.filter((i) => isPicked(i.id)).length : 0;
            return (
              <button key={ch.id} type="button" className={active === ch.id ? "is-on" : ""} onClick={() => goTo(ch.id)} disabled={filtering && n === 0}>
                <i>{ch.numeral}</i> {ch.name}
                {n > 0 && <b aria-label={`, ${n} chosen`}>{n}</b>}
              </button>
            );
          })}
        </div>
        {mode !== "preview" && (
          <label className={`xc-only ${only ? "is-on" : ""}`}>
            <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
            <span className="xc-only-switch" aria-hidden />
            <span>{mode === "client" ? "Only my selection" : "Only their choices"}</span>
          </label>
        )}
      </nav>

      {shown.length === 0 && (
        <p className="xc-empty">
          {mode === "client" ? "Nothing chosen yet. Turn off “Only my selection” and tick the experiences you'd love." : "The client hasn't chosen anything yet."}
        </p>
      )}

      {shown.map(({ ch, items }) => (
        <section key={ch.id} className="xc-chapter" id={`xc-sec-${ch.id}`} data-xc-section={ch.id} aria-label={`${ch.name}: ${ch.subtitle}`}>
          <ChapterBand ch={ch} />
          <Row count={items.length}>
            {items.map((it) => (
              <Card key={it.id} item={it} mode={mode} pick={picks?.[it.id]} onPick={onPick} />
            ))}
          </Row>
        </section>
      ))}

      <section className="xc-closing" id="xc-sec-closing" data-xc-section="closing">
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
      </section>
    </div>
  );
}
