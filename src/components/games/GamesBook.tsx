import { useEffect, useMemo, useRef, useState } from "react";
import { assetUrl } from "../../lib/asset";
import { COMMENT_MAX, itemNo, type Pick, type Picks } from "../../lib/experience";
import { ENERGY, PREP, dots, gamesOf, type Game, type GameChapter, type GameCollection, type Level, type SampleCard } from "../../lib/games";

/**
 * The bridal shower games as one compact page in the brochure's blush palette: an opening band, "six easy picks"
 * with a strip that fills as the client picks from each chapter, a sticky chapter bar (scroll-spy, pick counts, an
 * energy filter and "Only my selection"), then each chapter's game cards with How to play folded away, and the
 * brochure's sample cards, run of show and how-we-run-it notes. On phones the cards stack full width.
 *
 * mode "client": every card has an "Add to our shower" toggle and a note, changed through onPick.
 * mode "results": the client's picks, read-only. mode "preview": neither.
 */
export type GamesMode = "preview" | "client" | "results";

interface Props {
  c: GameCollection;
  mode: GamesMode;
  picks?: Picks;
  onPick?: (id: string, patch: Partial<Pick>) => void;
  client?: string;
  only?: boolean;
  onOnly?: (only: boolean) => void;
}

const noSave = (e: { preventDefault: () => void }) => e.preventDefault();
const smooth = (): ScrollBehavior =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
const FLOATERS = ["💍", "🥂", "👰", "🍰", "🎀", "💐", "💌", "🎉"];

/** Scrolls to a game's card and makes it glow for a moment (the client's "View" in their selection). */
export function showGame(id: string) {
  const el = document.getElementById(`gm-item-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: smooth(), block: "center" });
  el.classList.remove("is-flash");
  void el.offsetWidth;
  el.classList.add("is-flash");
  window.setTimeout(() => el.classList.remove("is-flash"), 1800);
}

function Rating({ label, n, words }: { label: string; n: Level; words: readonly string[] }) {
  return (
    <span className="gm-chip" title={`${label}: ${words[n]}`}>
      <span className="gm-dots" aria-hidden>{dots(n)}</span> {words[n]}
    </span>
  );
}

function Choice({ game, mode, pick, onPick }: { game: Game; mode: GamesMode; pick?: Pick; onPick?: Props["onPick"] }) {
  const [noteOpen, setNoteOpen] = useState(!!pick?.comment);
  if (mode === "preview") return null;
  const on = !!pick?.on;
  if (mode === "results")
    return (
      <div className={`gm-choice is-read ${on ? "is-on" : ""}`}>
        <p className="gm-choice-state">{on ? "✓ Chosen" : "Not chosen"}</p>
        {pick?.comment && <p className="gm-choice-note">“{pick.comment}”</p>}
      </div>
    );
  return (
    <div className={`gm-choice ${on ? "is-on" : ""}`}>
      <div className="gm-choice-row">
        <label className="gm-toggle">
          <input type="checkbox" checked={on} onChange={(e) => onPick?.(game.id, { on: e.target.checked })} />
          <span className="gm-toggle-mark" aria-hidden />
          <span>{on ? "Added" : "Add to our shower"}</span>
        </label>
        {!noteOpen && (
          <button type="button" className="gm-note-link" onClick={() => setNoteOpen(true)} aria-label={`Add a note on ${game.title}`}>
            + Add a note
          </button>
        )}
      </div>
      {noteOpen && (
        <textarea
          className="gm-note"
          rows={2}
          maxLength={COMMENT_MAX}
          autoFocus={!pick?.comment}
          placeholder="Your note for the planner"
          aria-label={`Your note on ${game.title}`}
          value={pick?.comment ?? ""}
          onChange={(e) => onPick?.(game.id, { comment: e.target.value })}
        />
      )}
    </div>
  );
}

function Card({ game, mode, pick, onPick }: { game: Game; mode: GamesMode; pick?: Pick; onPick?: Props["onPick"] }) {
  return (
    <article className={`gm-card ${pick?.on ? "is-picked" : ""}`} id={`gm-item-${game.id}`}>
      {game.fav && <span className="gm-fav">★ {game.fav}</span>}
      <header className="gm-card-head">
        <span className="gm-emoji" aria-hidden>{game.emoji}</span>
        <div>
          <p className="gm-no">{itemNo(game.no)}</p>
          <h3 className="gm-title">{game.title}</h3>
        </div>
        {pick?.on && <span className="gm-tick" aria-hidden>✓</span>}
      </header>
      <p className="gm-tagline">{game.tagline}</p>
      <p className="gm-chips">
        <span className="gm-chip">⏱ {game.time}</span>
        <span className="gm-chip">👥 {game.players}</span>
        <Rating label="Energy" n={game.energy} words={ENERGY} />
        <Rating label="Prep" n={game.prep} words={PREP} />
      </p>
      <details className="gm-how">
        <summary>How to play</summary>
        <ol>
          {game.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className="gm-touch">
          <span aria-hidden>✨</span> {game.touch}
        </p>
        <p className="gm-need">
          <strong>You'll need:</strong> {game.need}
        </p>
      </details>
      <Choice game={game} mode={mode} pick={pick} onPick={onPick} />
    </article>
  );
}

function ChapterBand({ ch, n, count }: { ch: GameChapter; n: number; count: number }) {
  return (
    <header className="gm-band">
      <span className="gm-band-emoji" aria-hidden>{ch.emoji}</span>
      <div>
        <p className="gm-band-num">Chapter {String(n).padStart(2, "0")} · {count} ideas</p>
        <h2 className="gm-band-name">{ch.name}</h2>
        <p className="gm-band-sub">{ch.subtitle}</p>
        <p className="gm-band-blurb">{ch.blurb}</p>
      </div>
      <p className="gm-band-pick">
        Pick <strong>{ch.pick}</strong>
        <span>{ch.role}</span>
      </p>
    </header>
  );
}

function Sample({ card }: { card: SampleCard }) {
  return (
    <article className="gm-sample">
      <h3>
        {card.title} <em>{card.accent}</em>
      </h3>
      <p className="gm-sample-ins">{card.instruction}</p>
      <ul className={`gm-sample-rows is-${card.style}`}>
        {card.rows.map((r) => {
          const [a, b] = r.split("|");
          return (
            <li key={r}>
              {card.style === "pairs" ? (
                <>
                  <span>○ {a}</span>
                  <i>or</i>
                  <span>{b} ○</span>
                </>
              ) : card.style === "answers" ? (
                <>
                  <span className="gm-sample-clue">{a}</span>
                  <em>{b}</em>
                </>
              ) : card.style === "vote" ? (
                <>
                  <span>{a}</span>
                  <span className="gm-sample-vote">
                    <b>Bride</b> <b>Groom</b>
                  </span>
                </>
              ) : (
                <>
                  <span>{a}</span>
                  <span className="gm-sample-line" aria-hidden />
                </>
              )}
            </li>
          );
        })}
      </ul>
      <p className="gm-sample-foot">Parinay · Shower games</p>
    </article>
  );
}

export default function GamesBook({ c, mode, picks, onPick, client, only: onlyProp, onOnly }: Props) {
  const [active, setActive] = useState("welcome");
  const [ownOnly, setOwnOnly] = useState(false);
  const only = onlyProp ?? ownOnly;
  const setOnly = onOnly ?? setOwnOnly;
  const [energy, setEnergy] = useState<0 | Level>(0);
  const bar = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const isPicked = (id: string) => !!picks?.[id]?.on;
  const filtering = only && mode !== "preview";

  const chapters = useMemo(() => c.chapters.map((ch) => ({ ch, games: gamesOf(c, ch.id) })), [c]);
  const shown = chapters
    .map(({ ch, games }) => ({ ch, games: games.filter((g) => (!filtering || isPicked(g.id)) && (!energy || g.energy === energy)) }))
    .filter(({ games }) => games.length > 0);
  const picked = c.items.filter((g) => isPicked(g.id)).length;
  const goal = c.chapters.reduce((n, ch) => n + ch.pick, 0);

  // the chapter in view lights up its tab
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = [...(root.current?.querySelectorAll<HTMLElement>("[data-gm-section]") ?? [])];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (seen) setActive((seen.target as HTMLElement).dataset.gmSection ?? "welcome");
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters, filtering, energy]);

  // the chapter bar sticks just under the page's own sticky top bar, whatever its height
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
    document.getElementById(`gm-sec-${id}`)?.scrollIntoView({ behavior: smooth(), block: "start" });
  };
  const jumpToGame = (id: string) => {
    setEnergy(0);
    setOnly(false);
    window.setTimeout(() => showGame(id), 30);
  };

  return (
    <div className="gm" ref={root} onContextMenu={noSave}>
      <section className="gm-hero" id="gm-sec-welcome" data-gm-section="welcome">
        <span className="gm-floaters" aria-hidden>
          {FLOATERS.map((f, i) => (
            <i key={f} style={{ ["--i" as string]: i }}>{f}</i>
          ))}
        </span>
        <img className="gm-crest" src={assetUrl(c.crest)} alt="Parinay Weddings" draggable={false} onContextMenu={noSave} />
        <h1 className="gm-hero-title">
          Let the <em>Games</em> Begin
        </h1>
        <p className="gm-hero-tag">{c.tagline}</p>
        <p className="gm-pills">
          <span>{c.items.length} ideas</span>
          <span>{c.chapters.length} chapters</span>
          <span>Ready to run</span>
        </p>
        {client && <p className="gm-hero-for">Prepared for {client}</p>}
        {mode === "client" && <p className="gm-hero-how">Tick the games you'd love at your shower and add a note to any of them. Your choices save as you go.</p>}
      </section>

      <section className="gm-start">
        <div className="gm-start-text">
          <p className="gm-eyebrow">{c.intro.eyebrow}</p>
          <h2 className="gm-display">
            {c.intro.heading} <em>{c.intro.accent}</em>
          </h2>
          <p className="gm-lead">{c.intro.text}</p>
          <details className="gm-key">
            <summary>How to read a game card</summary>
            <ul>
              {c.intro.key.map((k) => (
                <li key={k.label}>
                  <span aria-hidden>{k.icon}</span> <strong>{k.label}</strong> — {k.text}
                </li>
              ))}
            </ul>
          </details>
        </div>
        <div className="gm-start-side">
          <ol className="gm-strip" aria-label="Suggested picks from each chapter">
            {chapters.map(({ ch, games }) => {
              const n = games.filter((g) => isPicked(g.id)).length;
              const done = n >= ch.pick;
              return (
                <li key={ch.id}>
                  <button type="button" className={done ? "is-done" : n ? "is-some" : ""} onClick={() => goTo(ch.id)}>
                    <span className="gm-strip-emoji" aria-hidden>{done ? "✓" : ch.emoji}</span>
                    <span className="gm-strip-pick">{mode === "client" || mode === "results" ? `${n} of ${ch.pick}` : `pick ${ch.pick}`}</span>
                    <strong>{ch.short}</strong>
                  </button>
                </li>
              );
            })}
          </ol>
          {mode !== "preview" && (
            <p className="gm-strip-total">
              <strong>{picked}</strong> of about {goal} picked{picked >= goal ? " — lovely, that's a full shower" : ""}
            </p>
          )}
          <p className="gm-favs-label">Our favourites</p>
          <ul className="gm-favs">
            {c.items
              .filter((g) => g.fav)
              .map((g) => (
                <li key={g.id}>
                  <button type="button" onClick={() => jumpToGame(g.id)}>
                    <span aria-hidden>{g.emoji}</span> {g.title}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </section>

      <nav className="gm-bar" aria-label="Chapters">
        <div className="gm-tabs" ref={bar}>
          {chapters.map(({ ch, games }) => {
            const n = picks ? games.filter((g) => isPicked(g.id)).length : 0;
            return (
              <button key={ch.id} type="button" className={active === ch.id ? "is-on" : ""} onClick={() => goTo(ch.id)} disabled={!shown.some((s) => s.ch.id === ch.id)}>
                <span aria-hidden>{ch.emoji}</span> {ch.short}
                {n > 0 && <b aria-label={`, ${n} chosen`}>{n}</b>}
              </button>
            );
          })}
        </div>
        <label className="gm-energy">
          <span className="sr-only">Energy</span>
          <select value={energy} onChange={(e) => setEnergy(Number(e.target.value) as 0 | Level)}>
            <option value={0}>Any energy</option>
            <option value={1}>Calm</option>
            <option value={2}>Lively</option>
            <option value={3}>Loud</option>
          </select>
        </label>
        {mode !== "preview" && (
          <label className={`xc-only gm-only ${only ? "is-on" : ""}`}>
            <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
            <span className="xc-only-switch" aria-hidden />
            <span>{mode === "client" ? "Only my selection" : "Only their choices"}</span>
          </label>
        )}
      </nav>

      {shown.length === 0 && (
        <p className="gm-empty">
          {filtering && !picked
            ? mode === "client"
              ? "Nothing chosen yet. Turn off “Only my selection” and tick the games you'd love."
              : "The client hasn't chosen anything yet."
            : "No games match. Try another energy level."}
        </p>
      )}

      {shown.map(({ ch, games }) => (
        <section key={ch.id} className="gm-chapter" id={`gm-sec-${ch.id}`} data-gm-section={ch.id} aria-label={ch.name}>
          <ChapterBand ch={ch} n={c.chapters.indexOf(ch) + 1} count={gamesOf(c, ch.id).length} />
          <div className="gm-grid">
            {games.map((g) => (
              <Card key={g.id} game={g} mode={mode} pick={picks?.[g.id]} onPick={onPick} />
            ))}
          </div>
        </section>
      ))}

      <section className="gm-extra" id="gm-sec-samples">
        <p className="gm-eyebrow">{c.samples.eyebrow}</p>
        <h2 className="gm-display">
          {c.samples.heading} <em>{c.samples.accent}</em>
        </h2>
        <p className="gm-lead">{c.samples.text}</p>
        <div className="gm-samples">
          {c.samples.cards.map((card) => (
            <Sample key={card.title + card.accent} card={card} />
          ))}
        </div>
      </section>

      <section className="gm-extra">
        <details className="gm-run" open={typeof window === "undefined" || window.innerWidth > 640}>
          <summary>
            <span className="gm-eyebrow">{c.runOfShow.eyebrow}</span>
            <span className="gm-display">
              {c.runOfShow.heading} <em>{c.runOfShow.accent}</em>
            </span>
          </summary>
          <p className="gm-lead">{c.runOfShow.text}</p>
          <ol className="gm-timeline">
            {c.runOfShow.rows.map((r) => (
              <li key={r.time}>
                <time>{r.time}</time>
                <span className="gm-timeline-emoji" aria-hidden>{r.emoji}</span>
                <div>
                  <strong>{r.title}</strong>
                  <span>{r.line}</span>
                </div>
                <em>{r.tag}</em>
              </li>
            ))}
          </ol>
        </details>
      </section>

      <section className="gm-extra">
        <p className="gm-eyebrow">{c.howWeRun.eyebrow}</p>
        <h2 className="gm-display">
          {c.howWeRun.heading} <em>{c.howWeRun.accent}</em>
        </h2>
        <ul className="gm-how-we">
          {c.howWeRun.points.map((p) => (
            <li key={p.title}>
              <span aria-hidden>{p.emoji}</span>
              <strong>{p.title}</strong>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
        <p className="gm-leave">
          <strong>Leave it to us ·</strong> {c.howWeRun.footer}
        </p>
      </section>

      <section className="gm-closing">
        <p className="gm-eyebrow">{c.closing.eyebrow}</p>
        <h2 className="gm-display">
          {c.closing.heading} <em>{c.closing.accent}</em>
        </h2>
        <p className="gm-lead">{c.closing.text}</p>
        <img className="gm-crest" src={assetUrl(c.crest)} alt="" draggable={false} onContextMenu={noSave} />
      </section>
    </div>
  );
}
