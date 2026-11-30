// The designed RSVP invitation: the couple's names in script, the headline and message, a countdown, a card per
// function (date, time, venue, address, Get directions, Add to calendar), the dress code and their story, then
// whatever the page puts below (the reply form). The guest page renders it for real; the RSVP designer renders it in
// a phone-sized preview. Drawn designs only; colours come from the page theme.
import type { ReactNode } from "react";
import type { InviteDesign } from "../../types";
import type { RsvpInvite } from "../../lib/guestList";
import { formatDate, todayISO } from "../../lib/format";
import { daysUntil, icsFor, timeLabel } from "../../lib/invite";
import { saveBlob } from "../../lib/files";
import { Divider, OrnamentBottom, OrnamentTop } from "./ornaments";
import { cardTokens } from "../../lib/inviteCard";
import CardSvg from "./CardSvg";

/** what the page draws: the invitation without its guest list, plus the card's pictures (id → URL) when there's a card */
export type InvitationData = Omit<RsvpInvite, "guests" | "open"> & { open?: boolean; images?: Record<string, string> };

export default function Invitation({ invite, guestName, preview = false, children, today = todayISO() }: {
  invite: InvitationData;
  guestName?: string;
  /** the designer's preview: links and calendar buttons don't act */
  preview?: boolean;
  children?: ReactNode;
  today?: string;
}) {
  const design: InviteDesign = invite.design ?? "kasavu";
  const card = invite.card;
  // with a card, the function cards (directions, add to calendar) follow it unless the planner turned them off
  const showFns = !card || card.showDetails !== false;
  const [a, b] = invite.couple ?? ["", ""];
  const first = invite.fns.map((f) => f.date).filter(Boolean).sort()[0];
  const days = first ? daysUntil(first, today) : null;
  const addToCalendar = (f: InvitationData["fns"][number]) => {
    const place = [f.venueName, f.address || f.venue].filter(Boolean).join(", ");
    const ics = icsFor({ uid: `${f.id || "fn"}-${f.date}@event-bridge`, title: `${f.label}: ${invite.title}`, date: f.date, time: f.time, place, details: f.map ? `Directions: ${f.map}` : undefined });
    saveBlob(new Blob([ics], { type: "text/calendar" }), `${f.label.replace(/[^\w-]+/g, "_") || "Celebration"}.ics`);
  };

  return (
    <article className={`inv ${card ? "inv-card" : `inv-${design}`}`} data-page-theme={invite.theme} aria-label="Invitation">
      {card ? (
        <div className="inv-card-art">
          <CardSvg card={card} tokens={cardTokens(invite, guestName)} images={invite.images ?? {}} className="inv-card-svg" label={`Invitation: ${cardTokens(invite).couple}`} />
        </div>
      ) : (
      <>
      <div className="inv-top"><OrnamentTop design={design} /></div>
      <header className="inv-head">
        <p className="inv-kicker">{invite.headline || "You're invited to celebrate the wedding of"}</p>
        {a || b ? (
          <h1 className="inv-names">
            <span>{a}</span>
            {a && b && <span className="inv-amp">&amp;</span>}
            <span>{b}</span>
          </h1>
        ) : (
          <h1 className="inv-names"><span>{invite.title}</span></h1>
        )}
        {guestName && <p className="inv-dear">Dear {guestName}</p>}
        {invite.message && <p className="inv-message">{invite.message}</p>}
        {days !== null && days >= 0 && (
          <p className="inv-countdown">{days === 0 ? "Today!" : days === 1 ? "Tomorrow" : <><strong>{days}</strong> days to go</>}</p>
        )}
      </header>
      </>
      )}

      {showFns && <Divider design={design} />}
      {showFns && (
      <section className="inv-fns" aria-label="Celebrations">
        {invite.fns.map((f) => (
          <div key={f.id || f.label} className="inv-fn">
            <h2>{f.label}</h2>
            <p className="inv-when">{[f.date && formatDate(f.date), timeLabel(f.time)].filter(Boolean).join(" · ") || "Date to be announced"}</p>
            {(f.venueName || f.venue) && <p className="inv-where">{f.venueName || f.venue}</p>}
            {f.address && <p className="inv-address">{f.address}</p>}
            <div className="inv-actions">
              {f.map && (preview
                ? <span className="inv-btn" aria-disabled="true">Get directions</span>
                : <a className="inv-btn" href={f.map} target="_blank" rel="noopener noreferrer">Get directions</a>)}
              {f.date && <button type="button" className="inv-btn" disabled={preview} onClick={() => addToCalendar(f)}>Add to calendar</button>}
            </div>
          </div>
        ))}
      </section>
      )}

      {(invite.dress || invite.story) && <Divider design={design} />}
      {invite.dress && <p className="inv-dress"><span>Dress code</span>{invite.dress}</p>}
      {invite.story && (
        <section className="inv-story" aria-label="Our story">
          <h2>Our story</h2>
          <p>{invite.story}</p>
        </section>
      )}
      {invite.deadline && <p className="inv-deadline">Kindly reply by {formatDate(invite.deadline)}</p>}

      {children && <div className="inv-reply">{children}</div>}
      {!card && <div className="inv-bottom"><OrnamentBottom design={design} /></div>}
      {invite.host && <p className="inv-host">Planned with {invite.host}</p>}
    </article>
  );
}
