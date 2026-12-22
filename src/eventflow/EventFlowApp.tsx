// Event Flow's screens: the list of flows (path []) and one flow (path [id]). With a host it also shows the host's
// records and uses its header and messages; without one it runs on its own flows alone.
import { useState } from "react";
import type { EventFlowHost, FlowSource, HeaderProps } from "./host";
import type { FlowTemplate, SoloFlow } from "./core/types";
import { addDays, daysBetween, shortDate, todayISO } from "./core/dates";
import { asTemplate } from "./core/edit";
import { BUILT_IN } from "./core/templates";
import { downloadFlows, flowStore, newFlowId, parseFlows, templateStore } from "./state/flows";
import FlowPage from "./ui/FlowPage";
import Home from "./ui/Home";
import { FlowForm } from "./ui/forms";
import "./eventflow.css";

const NONE: EventFlowHost = {};
let messageTimer = 0;

function soloSource(f: SoloFlow, today: string): FlowSource {
  const days = f.start ? Array.from({ length: Math.min(60, daysBetween(f.start, f.end || f.start) + 1) }, (_, i) => addDays(f.start, i)) : [];
  const when = !f.start ? "Date to be confirmed" : f.end > f.start ? `${shortDate(f.start, today)} to ${shortDate(f.end, today)}` : shortDate(f.start, today);
  return {
    id: f.id,
    title: f.name || "Untitled flow",
    detail: [when, f.place].filter(Boolean).join(" · "),
    dates: { booked: todayISO(new Date(f.createdAt)), start: f.start, end: f.end },
    days,
    doc: f.doc,
    update: (fn) => flowStore.update(f.id, (cur) => ({ ...cur, doc: fn(cur.doc), updatedAt: new Date().toISOString() })),
  };
}

export default function EventFlowApp({ path = [], base = "#/flow", host = NONE }: { path?: string[]; base?: string; host?: EventFlowHost }) {
  const today = todayISO();
  const account = host.account ?? "";
  const solo = flowStore.use();
  const own = templateStore.use();
  const templates = [...own, ...BUILT_IN];
  const [form, setForm] = useState<"" | "new" | "edit">("");
  const [message, setMessage] = useState<{ text: string; undo?: () => void } | null>(null);

  const notify =
    host.notify ??
    ((text: string, undo?: () => void) => {
      setMessage({ text, undo });
      window.clearTimeout(messageTimer);
      messageTimer = window.setTimeout(() => setMessage(null), undo ? 8000 : 4000);
    });
  const header =
    host.renderHeader ??
    ((h: HeaderProps) => (
      <header className="ef-head">
        <div>
          {h.crumbs.length > 1 && <a href={h.crumbs[0].href}>← {h.crumbs[0].label}</a>}
          <h1>{h.title}</h1>
          {h.subtitle && <p>{h.subtitle}</p>}
        </div>
        <div className="ef-row">{h.actions}</div>
      </header>
    ));

  const deleteTemplate = (t: FlowTemplate) => {
    const at = templateStore.indexOf(t.id);
    templateStore.remove(t.id);
    notify(`Deleted the template “${t.name}”.`, () => templateStore.add(t, at));
  };
  const id = path[0];
  const mine = solo.find((f) => f.id === id);
  const source = mine ? soloSource(mine, today) : host.sources?.find((s) => s.id === id);

  let page;
  if (id && !source)
    page = (
      <>
        {header({ crumbs: [{ label: "Event Flow", href: base }, { label: "Not found" }], title: "Flow not found", subtitle: "It isn't on this device. It may have been deleted, or made on another one." })}
        <main className="ef-main"><a className="ef-link" href={base}>See all flows</a></main>
      </>
    );
  else if (source)
    page = (
      <FlowPage
        key={source.id}
        source={source}
        account={account}
        today={today}
        base={base}
        templates={templates}
        notify={notify}
        header={header}
        onSaveTemplate={(name, plan) => {
          const t = { id: `t-${newFlowId()}`, name, plan: asTemplate(plan) };
          templateStore.add(t);
          notify(`Saved the template “${name}”.`, () => templateStore.remove(t.id));
        }}
        onDeleteTemplate={deleteTemplate}
        onDetails={mine && (() => setForm("edit"))}
        onDelete={
          mine &&
          (() => {
            const at = flowStore.indexOf(mine.id);
            flowStore.remove(mine.id);
            window.location.hash = base;
            notify(`Deleted “${mine.name}”.`, () => flowStore.add(mine, at));
          })
        }
      />
    );
  else
    page = (
      <>
        {header({ crumbs: [{ label: "Event Flow" }], title: "Event Flow", subtitle: "The next step for every event, from booking to the final thank-you.", actions: <button type="button" className="ef-btn is-main" onClick={() => setForm("new")}>New flow</button> })}
        <Home
          sources={[...(host.sources ?? []), ...solo.map((f) => soloSource(f, today))]}
          account={account}
          today={today}
          base={base}
          emptyHint={host.emptyHint}
          onNew={() => setForm("new")}
          onExport={solo.length || own.length ? () => downloadFlows(solo, own) : undefined}
          onImport={async (file) => {
            const x = parseFlows(await file.text().catch(() => ""));
            if (!x) return notify("That isn't an Event Flow file.");
            flowStore.merge(x.flows);
            templateStore.merge(x.templates);
            notify(`Imported ${x.flows.length} flow${x.flows.length === 1 ? "" : "s"} and ${x.templates.length} template${x.templates.length === 1 ? "" : "s"}.`);
          }}
        />
      </>
    );

  return (
    <div className="ef">
      {page}
      {form === "new" && (
        <FlowForm
          templates={templates}
          onDeleteTemplate={deleteTemplate}
          onClose={() => setForm("")}
          onSave={(d, t) => {
            const at = new Date().toISOString();
            const f: SoloFlow = { ...d, id: newFlowId(), doc: { owner: account || undefined, plan: t.plan, steps: {} }, createdAt: at, updatedAt: at };
            flowStore.add(f);
            setForm("");
            window.location.hash = `${base}/${f.id}`;
          }}
        />
      )}
      {form === "edit" && mine && (
        <FlowForm
          flow={mine}
          templates={templates}
          onClose={() => setForm("")}
          onSave={(d) => {
            flowStore.update(mine.id, (f) => ({ ...f, ...d, updatedAt: new Date().toISOString() }));
            setForm("");
          }}
        />
      )}
      {message && (
        <div className="ef-toast" role="status">
          {message.text}
          {message.undo && <button type="button" onClick={() => { message.undo!(); setMessage(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}
