// #/invites, the RSVP Maker: every wedding's invitation at a glance (its design, whether the link is live or needs
// updating, who's coming and who hasn't answered, how many have been sent theirs), with a way into each wedding's
// designer in its Guests tab.
import { useMemo, useState } from "react";
import type { Proposal } from "../types";
import { useConfig } from "../config/context";
import { eventDates } from "../lib/proposal";
import { formatDate, formatDates, todayISO } from "../lib/format";
import { matchesSearch, proposalStatus } from "../lib/status";
import { inviteKey, inviteSnapshot, listOf, rsvpSummary } from "../lib/guestList";
import { INVITE_DESIGNS } from "../lib/invite";
import { waNumber } from "../lib/whatsapp";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import { OrnamentTop } from "../components/rsvp/ornaments";

type State = "none" | "draft" | "live" | "stale";
const STATE: Record<State, { label: string; cls: string }> = {
  none: { label: "Not started", cls: "border-line text-stone" },
  draft: { label: "Designed, not sent", cls: "border-taupe bg-paper-2 text-ink-2" },
  live: { label: "Live", cls: "border-gold bg-gold-soft text-ink" },
  stale: { label: "Needs update", cls: "border-danger-line bg-danger-soft text-danger-ink" },
};

export default function Invites({ list }: { list: Proposal[] }) {
  const { brand } = useConfig();
  const [q, setQ] = useState("");
  const today = todayISO();
  const rows = useMemo(
    () =>
      list
        .filter((p) => proposalStatus(p) !== "lost")
        .map((p) => {
          const l = listOf(p);
          const r = l.rsvp;
          const live = !!r?.shareId && !!r?.token;
          const state: State = live ? (r!.synced !== inviteKey(inviteSnapshot(p, brand, r!)) ? "stale" : "live") : r?.design || r?.couple ? "draft" : "none";
          const sum = rsvpSummary(p);
          const sendable = l.guests.filter((g) => g.source !== "rsvp" && waNumber(g.phone));
          return {
            p,
            state,
            first: eventDates(p)[0] ?? "",
            households: l.guests.length,
            coming: Math.max(0, ...sum.map((s) => s.yes)),
            waiting: Math.max(0, ...sum.map((s) => s.pending)),
            sent: sendable.filter((g) => g.sentAt).length,
            sendable: sendable.length,
            deadline: r?.deadline,
            design: r?.design ?? "kasavu",
            names: r?.couple && (r.couple[0] || r.couple[1]) ? r.couple.filter(Boolean).join(" & ") : p.client.name || "Untitled client",
          };
        })
        .sort((a, b) => (a.first || "9").localeCompare(b.first || "9")),
    [list, brand],
  );
  const shown = rows.filter((r) => matchesSearch(r.p, q) || r.names.toLowerCase().includes(q.trim().toLowerCase()));
  const live = rows.filter((r) => r.state === "live" || r.state === "stale").length;

  return (
    <div className="ev-page">
      <PageHeader help="invites"
        crumbs={[{ label: "Dashboard", href: "#/dashboard" }, { label: "RSVP Maker" }]}
        title="RSVP Maker"
        subtitle={`${live} live invitation${live === 1 ? "" : "s"} · ${rows.reduce((t, r) => t + r.coming, 0)} guests coming · ${rows.reduce((t, r) => t + r.waiting, 0)} households yet to reply`} />
      <main className="mx-auto grid w-full max-w-[1240px] gap-4 px-[var(--gutter)] pb-16 pt-2">
        {rows.length === 0 ? (
          <EmptyState icon="mail" title="No weddings yet" actions={<a className="btn-primary" href="#/studio">Open Proposal Studio</a>}>
            Each wedding gets its own invitation. Start a proposal, add its guests, then design the RSVP here.
          </EmptyState>
        ) : (
          <>
            <input className="search max-w-md" type="search" placeholder="Search weddings" aria-label="Search weddings" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((r) => (
                <li key={r.p.id} className="flex flex-col gap-3 rounded-lg border border-line bg-card p-4">
                  <div className="iv-thumb" data-page-theme={r.p.pageTheme}>
                    <div className="iv-thumb-art"><OrnamentTop design={r.design} /></div>
                    <span className="iv-thumb-names">{r.names}</span>
                    <span className="iv-thumb-style">{INVITE_DESIGNS.find((d) => d.id === r.design)?.label}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="mr-auto min-w-0">
                      <h2 className="m-0 truncate font-serif text-xl text-ink">{r.p.client.name || "Untitled client"}</h2>
                      <p className="m-0 text-sm text-ink-2">{r.first ? formatDates(eventDates(r.p)) : "Date to be confirmed"}</p>
                    </div>
                    <span className={`whitespace-nowrap rounded-sm border border-solid px-2 py-0.5 text-xs ${STATE[r.state].cls}`}>{STATE[r.state].label}</span>
                  </div>
                  <dl className="m-0 grid grid-cols-3 gap-2 text-center">
                    <div><dt className="text-xs text-stone">Households</dt><dd className="m-0 font-serif text-2xl text-ink">{r.households}</dd></div>
                    <div><dt className="text-xs text-stone">Coming</dt><dd className="m-0 font-serif text-2xl text-ink">{r.coming}</dd></div>
                    <div><dt className="text-xs text-stone">To reply</dt><dd className="m-0 font-serif text-2xl text-ink">{r.waiting}</dd></div>
                  </dl>
                  <p className="m-0 text-xs text-stone">
                    {r.sendable ? `${r.sent} of ${r.sendable} sent on WhatsApp` : r.households ? "No WhatsApp numbers yet" : "No guests yet"}
                    {r.deadline ? ` · reply by ${formatDate(r.deadline)}${r.deadline < today ? " (closed)" : ""}` : ""}
                  </p>
                  <a className="btn-primary btn-sm mt-auto justify-center" href={`#/events/${r.p.id}/guests`}>{r.state === "none" ? "Design invitation" : "Open designer"}</a>
                </li>
              ))}
            </ul>
            {!shown.length && <p className="hint">No wedding matches “{q}”.</p>}
          </>
        )}
      </main>
    </div>
  );
}
