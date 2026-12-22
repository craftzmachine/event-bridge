// The action screen for each standard step of a wedding: what Event Flow shows in its step panel. They read and change
// the Proposal (payments, guests, add-ons, problems, sign-offs); on the day they read the Day-of timeline, which ops
// runs. Rules live in wedding.ts; every change builds on the latest saved proposal.
import { useEffect, useState, type ReactNode } from "react";
import type { EventFunction, FlowIssueKind, PaymentMethod, Proposal } from "../../types";
import type { PanelApi, StepView } from "../../eventflow";
import { useConfig } from "../../config/context";
import { eventDates, proposalTitle } from "../../lib/proposal";
import { formatDate, formatDates, formatINR, todayISO } from "../../lib/format";
import { METHODS, schedule } from "../../lib/payments";
import { computeTotals } from "../../lib/totals";
import { applyGuests, capacityWarning } from "../../lib/guests";
import { confirmedHeadcount } from "../../lib/guestList";
import { sheetFor } from "../../lib/coordination";
import { itemsOf, liveView } from "../../lib/dayOf";
import { timeLabel } from "../../lib/invite";
import { waLink, waNumber } from "../../lib/whatsapp";
import { toast } from "../../lib/toast";
import {
  addIssue,
  addOnLine,
  addOnProblems,
  addOnsOf,
  addPayment,
  balanceMessage,
  flowFunctions,
  flowOf,
  handoverNote,
  helloMessage,
  ISSUE_KINDS,
  issueMessage,
  openIssues,
  receiptMessage,
  setIssueOutcome,
  setPromises,
  signOff,
  thanksMessage,
  type AddOn,
} from "./wedding";

type Update = (fn: (cur: Proposal) => Proposal) => void;

/** the standard steps with a screen here; any other step gets Event Flow's own */
export const PANEL_STEPS = new Set(["check-deal", "booking", "tell-team", "hello", "questionnaire", "guest-count", "balance", "final-check", "day", "final-bill", "collect-rest", "issues", "review", "referral"]);

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayISO(d);
};

export function ClosedCard({ p }: { p: Proposal }) {
  const { brand } = useConfig();
  const pay = schedule(p, brand);
  const flow = flowOf(p);
  const addOns = addOnsOf(p);
  return (
    <dl className="ev-totals m-0">
        <div><dt>Billed (incl. GST)</dt><dd>{formatINR(pay.total)}</dd></div>
        <div><dt>Collected</dt><dd>{formatINR(pay.received)}</dd></div>
        <div><dt>Added on the day</dt><dd>{addOns.length} item{addOns.length === 1 ? "" : "s"}</dd></div>
        <div><dt>Problems</dt><dd>{flow.issues.length ? `${flow.issues.length}, all followed up` : "None"}</dd></div>
      </dl>
  );
}

function Blockers({ list }: { list: string[] }) {
  if (!list.length) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-1 rounded-md bg-warn-soft p-3 text-sm text-warn-ink">
      {list.map((b) => <li key={b} className="m-0">⚠ {b}</li>)}
    </ul>
  );
}

const Big = ({ children, ...rest }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => (
  <button type="button" className="btn-primary min-h-12 self-start px-6 text-base" {...rest}>{children}</button>
);
const WaButton = ({ to, text, children }: { to: string | null; text: string; children: ReactNode }) => (
  <a className="btn-ghost" href={waLink(to, text)} target="_blank" rel="noopener noreferrer">{children}</a>
);
const Message = ({ text }: { text: string }) => <pre className="m-0 whitespace-pre-wrap rounded-md border border-line bg-paper p-3 font-[inherit] text-sm text-ink">{text}</pre>;

// ---- one step's screen ----------------------------------------------------------------------------------------

export function StepPanel({ s, p, api, onUpdate, onOpen }: { s: StepView; p: Proposal; api: PanelApi; onUpdate: Update; onOpen: (id: string) => void }) {
  const { account, done } = api;
  const { brand, catalog, venues } = useConfig();
  const today = todayISO();
  const wa = waNumber(p.client.contact);
  const pay = schedule(p, brand, today);
  const nextDue = pay.milestones.find((m) => m.state !== "paid");
  const owed = nextDue ? Math.round((nextDue.amount - nextDue.paid) * 100) / 100 : pay.balance;
  const flow = flowOf(p);

  switch (s.id) {
    case "check-deal": {
      const t = computeTotals(p, brand.gstPct);
      return (
        <>
          <dl className="ev-totals">
            <div><dt>When</dt><dd>{eventDates(p).length ? formatDates(eventDates(p)) : "Not set"}</dd></div>
            <div><dt>Where</dt><dd>{p.client.venue || "Not set"}</dd></div>
            <div><dt>Guests</dt><dd>{p.client.guests ?? "Not set"}</dd></div>
            <div><dt>Client phone</dt><dd>{p.client.contact || "Not set"}</dd></div>
            <div><dt>Grand Total</dt><dd>{formatINR(t.grandTotal)}</dd></div>
            <div><dt>Payments</dt><dd>{pay.milestones.map((m) => `${formatINR(m.amount)}${m.due ? ` by ${formatDate(m.due)}` : ""}`).join(" · ")}</dd></div>
          </dl>
          <Blockers list={s.blockers} />
          <div className="flex flex-wrap gap-2">
            <Big disabled={s.blockers.length > 0} onClick={() => done()}>Looks right</Big>
            <button type="button" className="btn-ghost" onClick={() => onOpen(p.id)}>Something's wrong: open the proposal</button>
          </div>
        </>
      );
    }
    case "booking":
    case "balance":
    case "collect-rest":
      return (
        <>
          {s.status !== "done" && <p className="m-0 text-lg text-ink">{s.id === "booking" ? "Booking amount" : "Still to collect"}: <strong>{formatINR(s.id === "booking" ? owed : pay.balance)}</strong>{nextDue?.due && s.id !== "collect-rest" ? <span className="text-ink-2"> · due {formatDate(nextDue.due)}</span> : null}</p>}
          <PayForm p={p} amount={s.id === "booking" ? owed : pay.balance} onUpdate={onUpdate} />
          {s.id !== "booking" && s.status !== "done" && <WaButton to={wa} text={balanceMessage(p, brand, pay.balance, s.id === "balance" ? nextDue?.due ?? "" : "")}>Send a reminder on WhatsApp</WaButton>}
          {s.id === "collect-rest" && s.status !== "done" && <WriteOff onDone={(why) => done(`Written off: ${why}`)} />}
          {s.status !== "done" && <p className="m-0 text-xs text-ink-2">This step ticks itself once the payment is recorded.</p>}
        </>
      );
    case "tell-team": {
      const note = handoverNote(p, proposalTitle(p, catalog), flow.promises ?? "");
      return (
        <>
          <label className="field m-0">
            <span>Anything you promised that isn't written in the proposal?</span>
            <textarea rows={3} defaultValue={flow.promises ?? ""} placeholder="e.g. Free welcome drinks, extra 30 min of the band. Write “Nothing extra” if there's nothing."
              onChange={(e) => { const v = e.target.value; onUpdate((cur) => setPromises(cur, v)); }} />
          </label>
          <Message text={note} />
          <Blockers list={s.blockers} />
          <div className="flex flex-wrap gap-2">
            <Big disabled={s.blockers.length > 0} onClick={() => { navigator.clipboard?.writeText(note).catch(() => {}); window.open(waLink(null, note), "_blank", "noopener"); done(); }}>Send to team</Big>
          </div>
          <p className="m-0 text-xs text-ink-2">WhatsApp opens with the note ready: pick the team group and press Send.</p>
        </>
      );
    }
    case "hello": {
      const text = helloMessage(p, brand, today);
      return (
        <>
          <Message text={text} />
          <div className="flex flex-wrap gap-2">
            <WaButton to={wa} text={text}>Send on WhatsApp</WaButton>
            <Big onClick={() => done()}>Sent</Big>
          </div>
        </>
      );
    }
    case "questionnaire":
      return (
        <>
          <p className="m-0 text-sm text-ink">Send the family the questionnaire from the wedding's Questionnaires tab. This step ticks itself once it's sent.</p>
          <div className="flex flex-wrap gap-2">
            <a className="btn-primary min-h-12 px-6 text-base" href={`#/events/${p.id}/questionnaires`}>Open questionnaires</a>
            <button type="button" className="btn-ghost" onClick={() => done("Not needed")}>Not needed for this wedding</button>
          </div>
        </>
      );
    case "guest-count":
      return <GuestCount p={p} onUpdate={onUpdate} done={done} warning={capacityWarning(p, venues.venues)} />;
    case "final-check":
      return <FinalCheck p={p} done={done} />;
    case "day":
      return <DayPanel p={p} account={account} onUpdate={onUpdate} />;
    case "final-bill": {
      const t = computeTotals(p, brand.gstPct);
      const addOns = addOnsOf(p);
      return (
        <>
          <dl className="ev-totals">
            <div><dt>Grand Total</dt><dd>{formatINR(t.grandTotal)}</dd></div>
            <div><dt>Added on the day</dt><dd>{addOns.length ? addOns.map((l) => `${l.name} (${l.rate === null ? "as per actuals" : formatINR(l.qty * l.rate)})`).join(", ") : "Nothing"}</dd></div>
            <div><dt>Received</dt><dd>{formatINR(pay.received)}</dd></div>
            <div><dt>Still to collect</dt><dd><strong>{formatINR(pay.balance)}</strong></dd></div>
          </dl>
          <Blockers list={s.blockers} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" disabled={s.blockers.length > 0} onClick={async () => {
              const { downloadPdf } = await import("../../lib/exportPdf");
              await downloadPdf(p, catalog, brand);
            }}>Download the final bill (PDF)</button>
            <WaButton to={wa} text={`Dear ${p.client.name || "there"}, please find the final bill attached. Still to collect: ${formatINR(pay.balance)}. Thank you! ${brand.company}`}>Send on WhatsApp</WaButton>
            <Big disabled={s.blockers.length > 0} onClick={() => done()}>Sent</Big>
          </div>
          {s.blockers.length > 0 && <button type="button" className="link-btn self-start" onClick={() => onOpen(p.id)}>Open the proposal to add the rate</button>}
        </>
      );
    }
    case "issues":
      return (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {openIssues(p).map((i) => <IssueRow key={i.id} kind={i.kind} note={i.note} at={i.at} onSet={(o, n) => onUpdate((cur) => setIssueOutcome(cur, i.id, o, n))} />)}
        </ul>
      );
    case "review": {
      const text = thanksMessage(p, brand);
      return (
        <>
          <Message text={text} />
          {!brand.reviewUrl && <p className="m-0 text-xs text-ink-2">Tip: add your review link (reviewUrl) to the company settings file and it goes into this message.</p>}
          <div className="flex flex-wrap gap-2">
            <WaButton to={wa} text={text}>Send on WhatsApp</WaButton>
            <Big onClick={() => done("Left a review")}>They left a review</Big>
            {s.state.snoozeUntil ? (
              <button type="button" className="btn-ghost" onClick={() => done("No review")}>They won't, close it</button>
            ) : (
              <button type="button" className="btn-ghost" onClick={() => api.snooze(inDays(5), "Asked; waiting for the review")}>Not yet: remind me in 5 days</button>
            )}
          </div>
        </>
      );
    }
    case "referral":
      return (
        <div className="flex flex-wrap gap-2">
          <a className="btn-primary min-h-12 px-6 text-base" href="#/crm?new" onClick={() => done("Referral added")}>Add a referral</a>
          <button type="button" className="btn-ghost" onClick={() => done("Skipped")}>No referrals, skip</button>
        </div>
      );
  }
  return null;
}

function PayForm({ p, amount, onUpdate, onSaved }: { p: Proposal; amount: number; onUpdate: Update; onSaved?: () => void }) {
  const { brand } = useConfig();
  const [amt, setAmt] = useState(String(Math.max(amount, 0)));
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [ref, setRef] = useState("");
  const [saved, setSaved] = useState<{ text: string } | null>(null);
  useEffect(() => setAmt(String(Math.max(amount, 0))), [amount]);
  const n = Number(amt);
  const save = () => {
    let msg = "";
    let id = "";
    onUpdate((cur) => {
      const r = addPayment(cur, { amount: n, date, method, reference: ref });
      msg = receiptMessage(cur, brand, r.payment);
      id = r.payment.id;
      return r.p;
    });
    setSaved({ text: msg });
    setRef("");
    toast(`Recorded ${formatINR(n)}.`, { undo: () => onUpdate((cur) => ({ ...cur, payments: { plan: cur.payments?.plan, received: (cur.payments?.received ?? []).filter((x) => x.id !== id) } })) });
    onSaved?.();
  };
  // the form goes once it's saved: it would refill with the next amount due, one tap from a payment nobody made
  if (saved)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="m-0 text-sm text-ink">Payment recorded.</p>
        <WaButton to={waNumber(p.client.contact)} text={saved.text}>Send the receipt on WhatsApp</WaButton>
        <button type="button" className="link-btn" onClick={() => setSaved(null)}>Record another payment</button>
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="field m-0"><span>Amount (₹)</span><input type="number" inputMode="decimal" min={0} value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
        <label className="field m-0"><span>Date</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field m-0"><span>How</span><select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        <label className="field m-0"><span>UPI / cheque ref (optional)</span><input value={ref} onChange={(e) => setRef(e.target.value)} /></label>
      </div>
      <Big disabled={!(n > 0) || !date} onClick={save}>Mark as paid</Big>
    </div>
  );
}

function WriteOff({ onDone }: { onDone: (why: string) => void }) {
  const [why, setWhy] = useState<string | null>(null);
  if (why === null) return <button type="button" className="link-btn self-start text-sm" onClick={() => setWhy("")}>Write off what's left…</button>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="field m-0 min-w-64 flex-1"><span>Why is it being written off?</span><input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Agreed discount for the band delay" /></label>
      <button type="button" className="btn-ghost" disabled={!why.trim()} onClick={() => onDone(why.trim())}>Write off</button>
    </div>
  );
}

function GuestCount({ p, onUpdate, done, warning }: { p: Proposal; onUpdate: Update; done: (note?: string) => void; warning: string | null }) {
  const { brand } = useConfig();
  const confirmed = confirmedHeadcount(p);
  const [n, setN] = useState(String(p.client.guests ?? (confirmed || "")));
  const want = Number(n);
  const changed = want > 0 && want !== p.client.guests;
  const preview = changed ? computeTotals({ ...p, lines: applyGuests(p.lines, want) }, brand.gstPct).grandTotal : null;
  return (
    <>
      <p className="m-0 text-sm text-ink">In the proposal: <strong>{p.client.guests ?? "not set"}</strong>{confirmed ? <> · confirmed through RSVPs: <strong>{confirmed}</strong></> : null}</p>
      <label className="field m-0 max-w-xs"><span>Guest count</span><input type="number" min={1} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
      {preview !== null && <p className="m-0 text-sm text-warn-ink">Changing to {want} makes the Grand Total {formatINR(preview)} (now {formatINR(computeTotals(p, brand.gstPct).grandTotal)}).</p>}
      {warning && <p className="m-0 text-sm text-danger">{warning}</p>}
      <div className="flex flex-wrap gap-2">
        {changed ? (
          <Big onClick={() => { onUpdate((cur) => ({ ...cur, client: { ...cur.client, guests: want }, lines: applyGuests(cur.lines, want) })); done(`Changed to ${want}`); }}>Change to {want}</Big>
        ) : (
          <Big disabled={!p.client.guests} onClick={() => done(`Kept ${p.client.guests}`)}>Keep {p.client.guests ?? ""}</Big>
        )}
      </div>
    </>
  );
}

const FINAL_CHECKS = ["Timings are OK", "The guest count is final", "Any new requests are written below", "We know who meets us at the venue"];

function FinalCheck({ p, done }: { p: Proposal; done: (note?: string) => void }) {
  const [ticks, setTicks] = useState<boolean[]>(FINAL_CHECKS.map(() => false));
  const [asks, setAsks] = useState("");
  return (
    <>
      {p.client.contact && <a className="btn-ghost self-start" href={`tel:${p.client.contact.replace(/[^\d+]/g, "")}`}>Call the client</a>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {FINAL_CHECKS.map((c, i) => (
          <li key={c} className="m-0">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-ink">
              <input type="checkbox" className="h-5 w-5" checked={ticks[i]} onChange={(e) => setTicks((t) => t.map((x, j) => (j === i ? e.target.checked : x)))} />
              {c}
            </label>
          </li>
        ))}
      </ul>
      <label className="field m-0"><span>New requests (for the team)</span><textarea rows={2} value={asks} onChange={(e) => setAsks(e.target.value)} placeholder="Leave empty if there are none" /></label>
      <Big disabled={!ticks.every(Boolean)} onClick={() => done(asks.trim() ? `New requests: ${asks.trim()}` : undefined)}>Done</Big>
    </>
  );
}

function IssueRow({ kind, note, at, onSet }: { kind: FlowIssueKind; note: string; at: string; onSet: (o: "sorted" | "manager", note: string) => void }) {
  const [text, setText] = useState("");
  return (
    <li className="side-card m-0 flex flex-col gap-2">
      <span className="text-ink"><strong>{ISSUE_KINDS.find((k) => k.id === kind)!.label}</strong> · {note || "No note"} <span className="text-sm text-ink-2">({formatDate(at.slice(0, 10))})</span></span>
      <label className="field m-0"><span>What was done about it?</span><input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Apologised and took 10% off the band" /></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!text.trim()} onClick={() => onSet("sorted", text)}>Sorted</button>
        <button type="button" className="btn-ghost" onClick={() => onSet("manager", text)}>Needs a manager</button>
      </div>
    </li>
  );
}

// ---- on the day ---------------------------------------------------------------------------------------------

const nowMins = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

function DayPanel({ p, account, onUpdate }: { p: Proposal; account: string; onUpdate: Update }) {
  const today = todayISO();
  const fns = flowFunctions(p);
  const fnIds = fns.map((f) => f.id);
  const [fnId, setFnId] = useState((fns.find((f) => f.date === today) ?? fns.find((f) => !flowOf(p).signoffs[f.id]) ?? fns[0]).id);
  const fn = fns.find((f) => f.id === fnId) ?? fns[0];
  const [panel, setPanel] = useState<"" | "addon" | "issue" | "paid">("");
  const { brand } = useConfig();
  const pay = schedule(p, brand, today);
  const items = itemsOf(p, fn.id, fnIds);
  const live = liveView(items, fn.date === today || (!fn.id && eventDates(p).includes(today)) ? nowMins() : null);
  const moved = items.filter((i) => i.planned && i.planned !== i.time);
  const lead = sheetFor(p, fn as EventFunction).details.lead;
  const wa = waNumber(p.client.contact);
  const flow = flowOf(p);
  const fnIssues = flow.issues.filter((i) => i.fn === fn.id);
  const fnAddOns = p.lines.filter((l) => l.addedOn && (l.fn ?? "") === fn.id);

  return (
    <div className="flex flex-col gap-4">
      {fns.length > 1 && (
        <div className="seg self-start" role="group" aria-label="Function">
          {fns.map((f) => (
            <button key={f.id} type="button" className={f.id === fn.id ? "is-on" : ""} aria-pressed={f.id === fn.id} onClick={() => setFnId(f.id)}>
              {f.label}{flow.signoffs[f.id] ? " ✓" : ""}
            </button>
          ))}
        </div>
      )}

      {moved.length > 0 && (
        <div className="rounded-md bg-warn-soft p-3 text-sm text-warn-ink">
          Times changed: {moved.map((i) => `${i.title} now ${timeLabel(i.time)}`).join(" · ")}
          <a className="link-btn ml-2" href={waLink(wa, `Dear ${p.client.name || "there"}, a small change to the timings: ${moved.map((i) => `${i.title} is now at ${timeLabel(i.time)}`).join("; ")}.`)} target="_blank" rel="noopener noreferrer">Tell the client</a>
        </div>
      )}

      {items.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="side-card m-0">
            <span className="text-xs font-semibold uppercase tracking-wide text-gold-text">Now</span>
            <p className="m-0 text-lg text-ink">{live.now.length ? live.now.map((i) => i.title).join(", ") : "Nothing running"}</p>
          </div>
          <div className="side-card m-0">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-2">Next</span>
            <p className="m-0 text-lg text-ink">{live.next ? `${timeLabel(live.next.time) || "Not timed"} · ${live.next.title}` : "Nothing left"}</p>
            {live.lateBy > 0 && <p className="m-0 text-sm text-danger">Running {live.lateBy} min late</p>}
          </div>
        </div>
      ) : (
        <p className="m-0 text-sm text-ink-2">No Day-of timeline for {fn.label} yet. Ops builds it in the wedding's <a className="link-btn" href={`#/events/${p.id}/dayof`}>Day-of tab</a>.</p>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {p.client.contact && <a className="btn-ghost" href={`tel:${p.client.contact.replace(/[^\d+]/g, "")}`}>Call the client</a>}
        {wa && <a className="btn-ghost" href={waLink(wa, `Dear ${p.client.name || "there"}, `)} target="_blank" rel="noopener noreferrer">WhatsApp the client</a>}
        {lead.phone && <a className="btn-ghost" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>Call {lead.name || "the ops lead"}</a>}
      </div>

      <div className="flex flex-col gap-2">
        {([["addon", "Client asked for something"], ["issue", "Something went wrong"], ["paid", "Got paid"]] as const).map(([id, label]) => (
          <button key={id} type="button" className={`${panel === id ? "btn-primary" : "btn-ghost"} min-h-14 text-base`} aria-expanded={panel === id} onClick={() => setPanel(panel === id ? "" : id)}>{label}</button>
        ))}
      </div>
      {panel === "addon" && <AddOnForm fnId={fn.id} onSave={(a) => {
        let uid = "";
        onUpdate((cur) => { const r = addOnLine(cur, a, today); uid = r.line.uid; return r.p; });
        toast(`Added “${a.name}” to the bill.`, { undo: () => onUpdate((cur) => ({ ...cur, lines: cur.lines.filter((l) => l.uid !== uid) })) });
        setPanel("");
      }} />}
      {panel === "issue" && <IssueForm p={p} fn={fn} onSave={(kind, note) => {
        let id = "";
        onUpdate((cur) => { const r = addIssue(cur, kind, note, fn.id, account); id = r.issue.id; return r.p; });
        toast("Problem logged.", { undo: () => onUpdate((cur) => ({ ...cur, flow: { ...flowOf(cur), issues: flowOf(cur).issues.filter((i) => i.id !== id) } })) });
        setPanel("");
      }} lead={lead.phone} />}
      {panel === "paid" && <PayForm p={p} amount={pay.balance} onUpdate={onUpdate} />}

      {(fnAddOns.length > 0 || fnIssues.length > 0) && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {fnAddOns.map((l) => <li key={l.uid} className="m-0 text-ink">+ {l.qty} {l.unit} {l.name} · {l.rate === null ? "as per actuals" : formatINR(l.qty * l.rate)} · OK'd by {l.approvedBy}</li>)}
          {fnIssues.map((i) => <li key={i.id} className="m-0 text-warn-ink">⚠ {ISSUE_KINDS.find((k) => k.id === i.kind)!.label}: {i.note}</li>)}
        </ul>
      )}

      <SignOff key={fn.id} signed={flow.signoffs[fn.id]} label={fn.label} onSign={(happy, note, name) => {
        onUpdate((cur) => signOff(cur, fn.id, { happy, note, name, by: account }));
        toast(`${fn.label}: sign-off saved.`);
      }} />
    </div>
  );
}

function AddOnForm({ fnId, onSave }: { fnId: string; onSave: (a: AddOn) => void }) {
  const { catalog } = useConfig();
  const [a, setA] = useState<AddOn>({ name: "", category: catalog.categories[0]?.id ?? "", unit: "nos", qty: 1, rate: 0, notes: "", fn: fnId, approvedBy: "" });
  const [actuals, setActuals] = useState(false);
  const set = (patch: Partial<AddOn>) => setA((x) => ({ ...x, ...patch }));
  const pick = (name: string) => {
    const e = catalog.elements.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    if (e) {
      setActuals(e.defaultPrice === null);
      set({ name: e.name, elementId: e.id, category: e.category, unit: e.unit, rate: e.defaultPrice });
    } else set({ name, elementId: null });
  };
  const final = { ...a, rate: actuals ? null : a.rate };
  const problems = addOnProblems(final);
  return (
    <div className="side-card m-0 flex flex-col gap-2">
      <datalist id="flow-elements">{catalog.elements.map((e) => <option key={e.id} value={e.name} />)}</datalist>
      <label className="field m-0"><span>What did they ask for?</span><input list="flow-elements" value={a.name} onChange={(e) => pick(e.target.value)} placeholder="Search the catalogue or type it" /></label>
      <div className="grid grid-cols-2 items-end gap-2">
        <label className="field m-0"><span>How many</span><input type="number" min={0} inputMode="decimal" value={a.qty} onChange={(e) => set({ qty: Number(e.target.value) })} /></label>
        <label className="field m-0"><span>Rate (₹ each)</span><input type="number" min={0} inputMode="decimal" disabled={actuals} value={a.rate ?? ""} onChange={(e) => set({ rate: e.target.value === "" ? 0 : Number(e.target.value) })} /></label>
        <label className="col-span-2 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={actuals} onChange={(e) => setActuals(e.target.checked)} /> No fixed rate (as per actuals)</label>
      </div>
      <label className="field m-0"><span>{actuals ? "Why is there no rate? (required)" : "Note (optional)"}</span><input value={a.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      <label className="field m-0"><span>Who OK'd it? (their name)</span><input value={a.approvedBy} onChange={(e) => set({ approvedBy: e.target.value })} placeholder="Ask the client to type their name here" /></label>
      {problems.length > 0 && a.name && <p className="m-0 text-sm text-warn-ink">{problems.join(" ")}</p>}
      <Big disabled={problems.length > 0} onClick={() => onSave(final)}>Add to the bill{!actuals && a.rate ? ` · ${formatINR(a.qty * a.rate)}` : ""}</Big>
    </div>
  );
}

function IssueForm({ p, fn, lead, onSave }: { p: Proposal; fn: { id: string; label: string }; lead: string; onSave: (kind: FlowIssueKind, note: string) => void }) {
  const [kind, setKind] = useState<FlowIssueKind>("late-vendor");
  const [note, setNote] = useState("");
  return (
    <div className="side-card m-0 flex flex-col gap-2">
      <div className="seg flex-wrap self-start" role="group" aria-label="What went wrong">
        {ISSUE_KINDS.map((k) => <button key={k.id} type="button" className={kind === k.id ? "is-on" : ""} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
      </div>
      <label className="field m-0"><span>What happened?</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The band is 30 minutes late" /></label>
      <Big disabled={!note.trim()} onClick={() => { window.open(waLink(waNumber(lead), issueMessage(p, kind, note, fn.label)), "_blank", "noopener"); onSave(kind, note); }}>Tell ops</Big>
      <p className="m-0 text-xs text-ink-2">WhatsApp opens with the message ready{lead ? " for the ops lead" : ""}. The problem is logged so it's followed up after the event.</p>
    </div>
  );
}

function SignOff({ signed, label, onSign }: { signed?: { happy: boolean; note: string; name: string; at: string }; label: string; onSign: (happy: boolean, note: string, name: string) => void }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  if (signed)
    return (
      <p className={`m-0 rounded-md p-3 text-sm ${signed.happy ? "bg-ok-soft text-ok-ink" : "bg-warn-soft text-warn-ink"}`}>
        {label}: {signed.happy ? "the client is happy" : "the client has concerns"}{signed.name ? ` (${signed.name})` : ""}{signed.note ? ` · ${signed.note}` : ""}
      </p>
    );
  return (
    <div className="flex flex-col gap-2 border-0 border-t border-line pt-3">
      <strong className="text-ink">End of {label}: how did it go?</strong>
      <div className="grid gap-2">
        <label className="field m-0"><span>Client's name (optional)</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field m-0"><span>One line (optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Big onClick={() => onSign(true, note, name)}>Client is happy</Big>
        <button type="button" className="btn-ghost" onClick={() => onSign(false, note, name)}>Client has concerns</button>
      </div>
    </div>
  );
}
