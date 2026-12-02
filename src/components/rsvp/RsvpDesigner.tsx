// The RSVP Maker inside a wedding's Guests tab: design the invitation (look, words, each function's time and place,
// replies), see it live in a phone-sized preview, then create or update the link and send it guest by guest on
// WhatsApp. Everything is saved on the proposal as you type; "Update RSVP link" sends the latest to the server.
import { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import type { FunctionDetails, Guest, Proposal, RsvpSettings } from "../../types";
import { useConfig } from "../../config/context";
import { api, ApiError } from "../../lib/api";
import { MEALS_DEFAULT, WA_TEXT_DEFAULT, guestFunctions, inviteKey, inviteMessage, inviteSnapshot, listOf, mergeRsvp, rsvpLink, type WireReply } from "../../lib/guestList";
import { INVITE_DESIGNS, isMapUrl } from "../../lib/invite";
import { functionHeading } from "../../lib/functions";
import { waLink, waNumber } from "../../lib/whatsapp";
import { THEMES as PAGE_THEMES_LIST } from "../../state/appearance";
import { useCopy } from "../ShareResult";
import InvitePreview from "./InvitePreview";
import { toast } from "../../lib/toast";
import { cardImages, cardTokens } from "../../lib/inviteCard";
import { loadCardImages, useCardImages } from "../../state/cardImages";
import CardSvg from "./CardSvg";

const CardEditor = lazy(() => import("./CardEditor"));
import { OrnamentTop } from "./ornaments";

type Update = (fn: (cur: Proposal) => Proposal) => void;
type Step = "design" | "words" | "functions" | "replies" | "share";
const STEPS: { id: Step; label: string }[] = [
  { id: "design", label: "Design" },
  { id: "words", label: "Words" },
  { id: "functions", label: "Functions" },
  { id: "replies", label: "Replies" },
  { id: "share", label: "Share" },
];

/** "Anjali & Rahul", or the client's name */
export const coupleTitle = (p: Proposal) => {
  const c = listOf(p).rsvp?.couple;
  return c && (c[0].trim() || c[1].trim()) ? [c[0].trim(), c[1].trim()].filter(Boolean).join(" & ") : p.client.name || "our wedding";
};

export default function RsvpDesigner({ p, onUpdate, syncNote }: { p: Proposal; onUpdate: Update; syncNote: string }) {
  const { brand } = useConfig();
  const rsvp: RsvpSettings = listOf(p).rsvp ?? { meals: MEALS_DEFAULT, open: false };
  const [step, setStep] = useState<Step>("design");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { copied, copy } = useCopy();
  const set = (patch: Partial<RsvpSettings>) => onUpdate((cur) => ({ ...cur, guestList: { ...listOf(cur), rsvp: { ...(listOf(cur).rsvp ?? { meals: MEALS_DEFAULT, open: false }), ...patch } } }));
  const setTheme = (theme: string) => onUpdate((cur) => ({ ...cur, pageTheme: theme || undefined }));
  const setDetail = (fnId: string, patch: Partial<FunctionDetails>) =>
    onUpdate((cur) => {
      const r = listOf(cur).rsvp ?? { meals: MEALS_DEFAULT, open: false };
      return { ...cur, guestList: { ...listOf(cur), rsvp: { ...r, details: { ...(r.details ?? {}), [fnId]: { ...(r.details?.[fnId] ?? {}), ...patch } } } } };
    });
  const markSent = (id: string) => onUpdate((cur) => ({ ...cur, guestList: { ...listOf(cur), guests: listOf(cur).guests.map((g) => (g.id === id ? { ...g, sentAt: new Date().toISOString() } : g)) } }));

  const invite = inviteSnapshot(p, brand, rsvp);
  /** back to the drawn design, with Undo to get the card back */
  const stopCard = () => {
    const card = rsvp.card;
    set({ card: undefined });
    toast("Using the drawn design now.", { undo: () => set({ card }) });
  };
  const cardPics = useCardImages(cardImages(rsvp.card));
  const sampleGuest = listOf(p).guests[0]?.name || "Guest name";
  const live = !!rsvp.shareId && !!rsvp.token;
  const stale = live && rsvp.synced !== inviteKey(invite);
  const fns = guestFunctions(p);
  const guests = listOf(p).guests;

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      // the card's pictures live on this device; they go to the server with the link
      const ids = cardImages(invite.card);
      const images = await loadCardImages(ids);
      if (ids.some((i) => !images[i])) throw Object.assign(new Error("A picture on the card isn't on this device. Open Edit card and replace it, then try again."), { status: 400 });
      const r = live
        ? await api<{ rsvp: { id: string; token: string } }>(`staff/rsvp?id=${rsvp.shareId}`, { method: "PUT", json: { invite, images } })
        : await api<{ rsvp: { id: string; token: string } }>("staff/rsvp", { method: "POST", json: { invite, proposalId: p.id, images } });
      set({ shareId: r.rsvp.id, token: r.rsvp.token, synced: inviteKey(invite) });
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 404) set({ shareId: undefined, token: undefined, synced: undefined });
      setError(err.status === 0 ? "Couldn't reach the RSVP service. Check the connection, or ask your admin to set up sharing." : err.message);
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    if (!window.confirm("Turn off the RSVP link? Guests won't be able to open it. Replies already in stay on the list.")) return;
    setBusy(true);
    setError("");
    try {
      // bring in the latest replies first: once the link is off the server can't hand them over any more
      const r = await api<{ replies: Record<string, WireReply> }>(`staff/rsvp?id=${rsvp.shareId}`);
      onUpdate((cur) => mergeRsvp(cur, r.replies) ?? cur);
      await api(`staff/rsvp?id=${rsvp.shareId}`, { method: "DELETE" });
    } catch (e) {
      const err = e as ApiError;
      // a link that's already gone is off; anything else (signed out, offline) leaves it live, so say so and keep it
      if (err.status !== 404) {
        setError(err.status === 0 ? "Couldn't reach the RSVP service, so the link is still on. Try again when you're back online." : `${err.message} The link is still on.`);
        setBusy(false);
        return;
      }
    }
    set({ shareId: undefined, token: undefined, synced: undefined });
    setBusy(false);
  };

  // guests who can get a personal link on WhatsApp, and the next one not sent yet
  const sendable = live ? guests.filter((g) => g.source !== "rsvp" && waNumber(g.phone)) : [];
  const next = sendable.find((g) => !g.sentAt);
  const messageFor = (g: Guest) => inviteMessage(g, coupleTitle(p), rsvpLink(rsvp.token!, g.code), rsvp.deadline, rsvp.waText);

  const field = "field";
  return (
    <section className="rounded-lg border border-line bg-card p-4 sm:p-5" aria-labelledby="rsvp-title" id="rsvp">
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h2 id="rsvp-title" className="m-0 font-serif text-2xl text-ink">RSVP invitation</h2>
          <p className="m-0 mt-1 text-sm text-ink-2">
            {live ? (stale ? "Live, with changes not sent yet: update the link so guests see them." : "Live. Each guest's personal link shows only their own invitation.") : "Design the invitation, then create the link and send it on WhatsApp."}
          </p>
        </div>
        {live && <button type="button" className="link-btn link-danger" disabled={busy} onClick={turnOff}>Turn off</button>}
        <button type="button" className="btn-primary btn-sm" disabled={busy || (!guests.length && !rsvp.open)} onClick={send}>
          {busy ? "Saving…" : live ? (stale ? "Update RSVP link" : "Up to date") : "Create RSVP link"}
        </button>
      </div>

      <div className="rd-grid">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap gap-1" role="tablist" aria-label="Invitation steps">
            {STEPS.map((s, i) => (
              <button key={s.id} type="button" role="tab" aria-selected={step === s.id} onClick={() => setStep(s.id)}
                className={`rounded-sm border border-solid px-3 py-1.5 text-sm ${step === s.id ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink-2"}`}>
                <span className="mr-1 text-xs text-stone">{i + 1}</span>{s.label}
              </button>
            ))}
          </div>

          {step === "design" && (
            <div className="grid gap-4">
              <div className="rd-cardbox">
                {rsvp.card ? (
                  <>
                    <button type="button" className="rd-cardthumb" onClick={() => setEditing(true)} aria-label="Edit the invitation card">
                      <CardSvg card={rsvp.card} tokens={cardTokens(invite, sampleGuest)} images={cardPics} label="Your invitation card" />
                    </button>
                    <div className="grid content-start gap-2">
                      <strong className="font-serif text-xl text-ink">Your own card</strong>
                      <p className="m-0 text-sm text-ink-2">Guests see this card, with the reply form under it.</p>
                      <button type="button" className="btn-primary btn-sm justify-self-start" onClick={() => setEditing(true)}>Edit card</button>
                      <button type="button" className="link-btn justify-self-start" onClick={stopCard}>Use a drawn design instead</button>
                    </div>
                  </>
                ) : (
                  <div className="grid gap-2">
                    <strong className="font-serif text-xl text-ink">Design your own card</strong>
                    <p className="m-0 text-sm text-ink-2">Start from a template or a blank card, then move, resize and restyle everything: text, ornaments, shapes and your photos. Download it as an image or a print-ready PDF too.</p>
                    <button type="button" className="btn-primary btn-sm justify-self-start" onClick={() => setEditing(true)}>Open the card editor</button>
                  </div>
                )}
              </div>
              {!rsvp.card && <p className="m-0 text-xs text-stone">Or pick a drawn design:</p>}
              <div className={`grid grid-cols-2 gap-2${rsvp.card ? " hidden" : ""}`}>
                {INVITE_DESIGNS.map((d) => {
                  const on = (rsvp.design ?? "kasavu") === d.id;
                  return (
                    <button key={d.id} type="button" aria-pressed={on} onClick={() => set({ design: d.id })} className={`rd-design ${on ? "is-on" : ""}`} data-page-theme={p.pageTheme}>
                      <span className="rd-design-art"><OrnamentTop design={d.id} /></span>
                      <strong>{d.label}</strong>
                      <small>{d.hint}</small>
                    </button>
                  );
                })}
              </div>
              <label className={field}>
                <span>Colours</span>
                <select value={p.pageTheme ?? ""} onChange={(e) => setTheme(e.target.value)}>
                  <option value="">The site's default</option>
                  {PAGE_THEMES_LIST.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
            </div>
          )}

          {step === "words" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={field}><span>First name</span><input maxLength={60} placeholder="Anjali" value={rsvp.couple?.[0] ?? ""} onChange={(e) => set({ couple: [e.target.value, rsvp.couple?.[1] ?? ""] })} /></label>
              <label className={field}><span>Second name</span><input maxLength={60} placeholder="Rahul" value={rsvp.couple?.[1] ?? ""} onChange={(e) => set({ couple: [rsvp.couple?.[0] ?? "", e.target.value] })} /></label>
              <label className={`${field} sm:col-span-2`}><span>Opening line</span><input maxLength={120} placeholder="Together with their families, invite you to celebrate their wedding" value={rsvp.headline ?? ""} onChange={(e) => set({ headline: e.target.value })} /></label>
              <label className={`${field} sm:col-span-2`}><span>Message to guests <small className="text-stone">(optional)</small></span><textarea rows={3} maxLength={1000} value={rsvp.message ?? ""} onChange={(e) => set({ message: e.target.value })} /></label>
              <label className={`${field} sm:col-span-2`}><span>Dress code <small className="text-stone">(optional)</small></span><input maxLength={200} placeholder="Traditional Kerala wear; gold and ivory" value={rsvp.dress ?? ""} onChange={(e) => set({ dress: e.target.value })} /></label>
              <label className={`${field} sm:col-span-2`}><span>Their story <small className="text-stone">(optional)</small></span><textarea rows={4} maxLength={1500} value={rsvp.story ?? ""} onChange={(e) => set({ story: e.target.value })} /></label>
            </div>
          )}

          {step === "functions" && (
            <div className="grid gap-3">
              {fns.map((f) => {
                const d = rsvp.details?.[f.id] ?? {};
                const badMap = !!d.map?.trim() && !isMapUrl(d.map.trim());
                return (
                  <fieldset key={f.id} className="m-0 grid gap-3 rounded-md border border-solid border-line p-3 sm:grid-cols-2">
                    <legend className="px-1 text-sm font-medium text-ink">{functionHeading(f)}</legend>
                    <label className={field}><span>Time</span><input type="time" value={d.time ?? ""} onChange={(e) => setDetail(f.id, { time: e.target.value || undefined })} /></label>
                    <label className={field}><span>Venue</span><input maxLength={120} placeholder={p.client.venue || "Venue"} value={d.venueName ?? ""} onChange={(e) => setDetail(f.id, { venueName: e.target.value })} /></label>
                    <label className={`${field} sm:col-span-2`}><span>Address</span><input maxLength={300} value={d.address ?? ""} onChange={(e) => setDetail(f.id, { address: e.target.value })} /></label>
                    <label className={`${field} sm:col-span-2`}>
                      <span>Google Maps link <small className="text-stone">(Share → Copy link in Google Maps)</small></span>
                      <input inputMode="url" placeholder="https://maps.app.goo.gl/…" value={d.map ?? ""} onChange={(e) => setDetail(f.id, { map: e.target.value })} aria-invalid={badMap} />
                      {badMap && <small className="text-danger-ink">Only Google Maps links (https://maps.app.goo.gl/… or google.com/maps) are shown to guests.</small>}
                    </label>
                  </fieldset>
                );
              })}
              {!fns.some((f) => f.date) && <p className="m-0 text-xs text-stone">Add the dates in the proposal (or its functions) so guests see them and can add them to their calendar.</p>}
            </div>
          )}

          {step === "replies" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={field}><span>Reply by</span><input type="date" value={rsvp.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value || undefined })} /></label>
              <label className={field}>
                <span>Meal choices <small className="text-stone">(comma separated; blank for none)</small></span>
                <input value={rsvp.meals.join(", ")} onChange={(e) => set({ meals: e.target.value.split(",").map((m) => m.trimStart()) })} />
              </label>
              <label className="check sm:col-span-2">
                <input type="checkbox" checked={rsvp.open} onChange={(e) => set({ open: e.target.checked })} />
                Let people who aren't on the list reply with their name and phone (an open link to share in a group)
              </label>
            </div>
          )}

          {step === "share" && (
            <div className="grid gap-4">
              {!live ? (
                <p className="m-0 rounded-md bg-gold-wash p-3 text-sm text-ink">Create the RSVP link first (top right). Then send it here, guest by guest.</p>
              ) : (
                <>
                  {rsvp.open && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-paper-2 p-3 text-sm">
                      <code className="min-w-0 flex-1 truncate">{rsvpLink(rsvp.token!)}</code>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => copy("open", rsvpLink(rsvp.token!))}>{copied === "open" ? "Copied" : "Copy open link"}</button>
                    </div>
                  )}
                  <div className="rounded-md border border-line p-3">
                    <p className="m-0 text-sm text-ink">
                      <strong>{sendable.filter((g) => g.sentAt).length}</strong> of {sendable.length} guests with a phone number sent
                      {guests.length > sendable.length && <span className="text-stone"> · {guests.length - sendable.length} without a WhatsApp number</span>}
                    </p>
                    {next ? (
                      <a className="btn-primary btn-sm mt-3" href={waLink(waNumber(next.phone), messageFor(next))} target="_blank" rel="noopener noreferrer" onClick={() => markSent(next.id)}>
                        Send to {next.name} on WhatsApp →
                      </a>
                    ) : (
                      sendable.length > 0 && <p className="m-0 mt-2 text-sm text-gold-text">Everyone with a number has been sent their invitation.</p>
                    )}
                  </div>
                </>
              )}
              <label className={field}>
                <span>WhatsApp message <small className="text-stone">{"{name}, {couple}, {link} and {date} are filled in for each guest"}</small></span>
                <textarea rows={4} maxLength={800} placeholder={WA_TEXT_DEFAULT} value={rsvp.waText ?? ""} onChange={(e) => set({ waText: e.target.value })} />
              </label>
            </div>
          )}

          {stale && <p className="m-0 mt-3 text-xs text-gold-text">You've changed the invitation or guests since the link was last updated. Update it so guests see the latest.</p>}
          {(error || syncNote) && <p className="m-0 mt-3 text-sm text-danger-ink" role="alert">{error || syncNote}</p>}
        </div>

        <InvitePreview invite={{ ...invite, images: cardPics }} guests={guests.filter((g) => g.source !== "rsvp")} rsvp={rsvp} couple={coupleTitle(p)} theme={p.pageTheme} />
      </div>
      {editing && createPortal(
        <Suspense fallback={<div className="ce ce-loading">Opening the card editor…</div>}>
          <CardEditor
            initial={rsvp.card}
            tokens={cardTokens(invite, sampleGuest)}
            name={coupleTitle(p)}
            brand={brand}
            onSave={(card) => set({ card })}
            onRemove={rsvp.card ? stopCard : undefined}
            onClose={() => setEditing(false)}
          />
        </Suspense>,
        document.fullscreenElement ?? document.body,
      )}
    </section>
  );
}
