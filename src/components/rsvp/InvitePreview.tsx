// The RSVP designer's preview: what a guest sees, as a chosen guest (their name on the card and the greeting) or as
// someone on the open link, on a phone, on a larger screen, or as the WhatsApp message they get. Full screen shows
// the same view bigger. Nothing here acts: links and calendar buttons are inert (Invitation's `preview`).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Guest, RsvpSettings } from "../../types";
import { inviteMessage, rsvpLink } from "../../lib/guestList";
import { cardTokens } from "../../lib/inviteCard";
import Invitation, { type InvitationData } from "./Invitation";
import CardSvg from "./CardSvg";

type View = "phone" | "screen" | "whatsapp";
const VIEWS: { id: View; label: string }[] = [
  { id: "phone", label: "Phone" },
  { id: "screen", label: "Large screen" },
  { id: "whatsapp", label: "WhatsApp" },
];
const OPEN = "__open";

export default function InvitePreview({ invite, guests, rsvp, couple, theme }: {
  invite: InvitationData;
  guests: Guest[];
  rsvp: RsvpSettings;
  /** "Anjali & Rahul", for the WhatsApp message */
  couple: string;
  /** the proposal's page theme, which the guest page uses */
  theme?: string;
}) {
  const [view, setView] = useState<View>("phone");
  const [as, setAs] = useState<string>(guests[0]?.id ?? OPEN);
  const [full, setFull] = useState(false);
  // a guest removed from the list falls back to the first one
  const guest = as === OPEN ? undefined : guests.find((g) => g.id === as) ?? guests[0];
  const name = guest ? guest.name || "Guest name" : undefined;

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  const page = <Invitation invite={invite} guestName={name} preview />;
  const link = rsvp.token ? rsvpLink(rsvp.token, guest?.code) : "(the RSVP link, once you create it)";
  const message = inviteMessage({ name: guest?.name || "everyone" }, couple, link, rsvp.deadline, rsvp.waText);

  const body = (big: boolean) =>
    view === "phone" ? (
      <div className={`rd-phone${big ? " rd-phone-big" : ""}`}>
        <div className="rd-screen bg-paper" data-page-theme={theme}>{page}</div>
      </div>
    ) : view === "screen" ? (
      <div className={`rd-desk${big ? " rd-desk-big" : ""}`}>
        <div className="rd-desk-bar" aria-hidden="true"><span /><span /><span /><i>Your RSVP link</i></div>
        <div className="rd-desk-screen bg-paper" data-page-theme={theme}>{page}</div>
      </div>
    ) : (
      <div className={`rd-wa${big ? " rd-wa-big" : ""}`}>
        <div className="rd-wa-head"><strong>{guest ? guest.name || "Guest name" : "Family group"}</strong><small>{guest?.phone || (guest ? "No phone number yet" : "Open link")}</small></div>
        <div className="rd-wa-chat">
          {invite.card && (
            <div className="rd-wa-bubble rd-wa-pic">
              <CardSvg card={invite.card} tokens={cardTokens(invite, name)} images={invite.images ?? {}} label="The invitation card as a picture" />
              <small>If you send the card picture first (⤓ PNG in the card editor)</small>
            </div>
          )}
          <div className="rd-wa-bubble">
            <p className="m-0 whitespace-pre-wrap">{message}</p>
            <small>Sent from your WhatsApp: nothing goes automatically</small>
          </div>
        </div>
      </div>
    );

  return (
    <div className="rd-preview" aria-label="Preview">
      <div className="rd-viewbar">
        <div className="ce-seg" role="group" aria-label="Preview on">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} className={view === v.id ? "is-on" : ""} onClick={() => setView(v.id)}>{v.label}</button>
          ))}
        </div>
        <label className="rd-as">
          <span>As</span>
          <select value={guest ? guest.id : OPEN} onChange={(e) => setAs(e.target.value)}>
            {guests.map((g) => <option key={g.id} value={g.id}>{g.name || "Unnamed guest"}</option>)}
            <option value={OPEN}>Someone on the open link</option>
          </select>
        </label>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setFull(true)}>Full screen</button>
      </div>
      {body(false)}
      <p className="m-0 mt-2 text-center text-xs text-stone">
        {guest ? `What ${guest.name || "this guest"} sees on their personal link` : "What someone sees on the open link: no name, and they add theirs"}
      </p>
      {full && createPortal(
        <div className="rd-full" role="dialog" aria-modal="true" aria-label="Invitation preview" onClick={(e) => { if (e.target === e.currentTarget) setFull(false); }}>
          <div className="rd-full-bar">
            <div className="ce-seg" role="group" aria-label="Preview on">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} className={view === v.id ? "is-on" : ""} onClick={() => setView(v.id)}>{v.label}</button>
              ))}
            </div>
            <button type="button" className="btn-primary btn-sm" autoFocus onClick={() => setFull(false)}>Close</button>
          </div>
          {body(true)}
        </div>,
        document.fullscreenElement ?? document.body,
      )}
    </div>
  );
}
