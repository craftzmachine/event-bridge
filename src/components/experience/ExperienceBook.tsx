import { Fragment, useMemo, type ReactNode } from "react";
import { assetUrl } from "../../lib/asset";
import { COMMENT_MAX, itemNo, itemsOf, type ExperienceChapter, type ExperienceCollection, type ExperienceItem, type Pick, type Picks } from "../../lib/experience";

/**
 * The Experience Collection, drawn page by page like the brochure (cover, introduction, contents, a chapter opener
 * and spreads of two experiences a page, closing page). Sizes are in brochure points (`--pt`, a 595-wide page) so
 * the proportions match the PDF; narrow screens stack each experience instead. Colours are fixed paper tones
 * (`--xc-*` in tokens.css), so it looks like the brochure in every theme.
 *
 * mode "client": every experience has a tick box and a comment, changed through onPick.
 * mode "results": the client's picks, read-only. mode "preview": neither.
 */
export type BookMode = "preview" | "client" | "results";

interface Props {
  c: ExperienceCollection;
  mode: BookMode;
  picks?: Picks;
  onPick?: (id: string, patch: Partial<Pick>) => void;
  /** shown on the cover ("Prepared for …") */
  client?: string;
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

const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function ExperienceBook({ c, mode, picks, onPick, client }: Props) {
  // brochure page numbers: cover 1, introduction 2, contents 3, then each chapter's opener and its pages
  const plan = useMemo(() => {
    let n = 3;
    return c.chapters.map((ch) => {
      const opener = ++n;
      const pages = pagesOf(itemsOf(c, ch.id)).map((items) => ({ items, n: ++n }));
      return { ch, opener, pages };
    });
  }, [c]);

  return (
    <div className="xc" onContextMenu={noSave}>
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
                  <button type="button" onClick={() => jump(`xc-ch-${ch.id}`)}>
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

      {plan.map(({ ch, pages }, ci) => (
        <Fragment key={ch.id}>
          <ChapterOpener ch={ch} index={ci} />
          {pages.map(({ items, n }) => (
            <Sheet key={n} kind={items[0].layout.startsWith("tall") ? "spread is-single" : "spread"}>
              <RunningHead crest={c.crest} text={`${ch.numeral} · ${ch.name} — ${ch.subtitle}`} />
              <div className="xc-spread-body">
                {items.map((it, i) => (
                  <Item key={it.id} item={it} mode={mode} pick={picks?.[it.id]} onPick={onPick} flip={i === 1} />
                ))}
              </div>
              <Foot left="The Experience Collection" page={n} />
            </Sheet>
          ))}
        </Fragment>
      ))}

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
    </div>
  );
}
