// Event Flow inside Event Bridge (#/flow): every wedding becomes a FlowSource, and the module gets the app's header,
// toasts, account and action screens. This folder is the only place that knows both sides.
import { useMemo, type CSSProperties } from "react";
import type { Proposal } from "../../types";
import EventFlowApp from "../../eventflow/EventFlowApp";
import type { EventFlowHost, FlowSource } from "../../eventflow";
import type { useProposals } from "../../state/proposals";
import { useConfig } from "../../config/context";
import PageHeader from "../../components/PageHeader";
import { eventDates, proposalTitle } from "../../lib/proposal";
import { formatDates, todayISO } from "../../lib/format";
import { waLink, waNumber } from "../../lib/whatsapp";
import { toast } from "../../lib/toast";
import { flowDates, flowSignals } from "./signals";
import { editFlow, flowOf, onFlow } from "./wedding";
import { ClosedCard, PANEL_STEPS, StepPanel } from "./panels";

export default function WeddingFlows({ path, store, account, onOpen }: { path: string[]; store: ReturnType<typeof useProposals>; account: string; onOpen: (id: string) => void }) {
  const { brand, catalog } = useConfig();
  const { list, update } = store;
  const today = todayISO();
  const openId = path[0];
  const sources = useMemo(() => {
    const source = (p: Proposal): FlowSource => {
      const dates = eventDates(p);
      const wa = waNumber(p.client.contact);
      const onUpdate = (fn: (cur: Proposal) => Proposal) => update(p.id, fn);
      return {
        id: p.id,
        title: p.client.name || "Untitled client",
        detail: [proposalTitle(p, catalog), dates.length ? formatDates(dates) : "Date to be confirmed", p.client.venue].filter(Boolean).join(" · "),
        dates: flowDates(p),
        days: dates,
        doc: flowOf(p),
        update: (fn) => onUpdate((cur) => editFlow(cur, fn)),
        signals: flowSignals(p, brand, today),
        actions: (
          <>
            {wa && <a className="btn-ghost" href={waLink(wa, `Dear ${p.client.name || "there"}, `)} target="_blank" rel="noopener noreferrer">WhatsApp client</a>}
            <a className="btn-ghost" href={`#/events/${p.id}`}>Open the workspace</a>
          </>
        ),
        renderPanel: (step, api) => (PANEL_STEPS.has(step.id) ? <StepPanel s={step} p={p} api={api} onUpdate={onUpdate} onOpen={onOpen} /> : null),
        renderClosed: () => <ClosedCard p={p} />,
      };
    };
    const shown = onFlow(list, today);
    // a link to a wedding that isn't on the list (a draft without a date) still opens
    const linked = openId && !shown.some((p) => p.id === openId) ? list.find((p) => p.id === openId) : undefined;
    return (linked ? [...shown, linked] : shown).map(source);
  }, [list, update, brand, catalog, today, openId, onOpen]);

  const host: EventFlowHost = {
    account,
    sources,
    notify: (message, undo) => void toast(message, undo ? { undo } : {}),
    renderHeader: (h) => <PageHeader help="flow" crumbs={[{ label: "Dashboard", href: "#/dashboard" }, ...h.crumbs]} title={h.title} subtitle={h.subtitle} actions={h.actions} />,
    emptyHint: "When a proposal is accepted or given a date, it shows up here with its first step. You can also start a flow for anything else.",
  };
  // what sticks in Event Flow stays clear of the top bar and the Wedding Quest button
  return <div style={{ "--ef-top": "65px", "--ef-bottom": "70px" } as CSSProperties}><EventFlowApp path={path} host={host} /></div>;
}
