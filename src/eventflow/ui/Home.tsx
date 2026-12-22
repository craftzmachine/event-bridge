// Every flow with the one thing due on it: what needs you now, what's coming up, and what's closed.
import { useMemo, useRef, useState } from "react";
import type { FlowSource } from "../host";
import type { FlowView } from "../core/types";
import { compareViews, dueLabel, isMine, viewOf } from "../core/engine";
import { countdown } from "../core/dates";
import { Progress } from "./bits";

type Filter = "mine" | "all" | "today";
interface Row {
  s: FlowSource;
  view: FlowView;
  today: boolean;
}

export default function Home({ sources, account, today, base, emptyHint, onNew, onExport, onImport }: {
  sources: FlowSource[];
  account: string;
  today: string;
  base: string;
  emptyHint?: string;
  onNew: () => void;
  onExport?: () => void;
  onImport: (file: File) => void;
}) {
  const [filter, setFilter] = useState<Filter>("mine");
  const [q, setQ] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const rows = useMemo<Row[]>(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return sources
      .filter((s) => (filter === "mine" ? isMine(s.doc, account) : filter === "today" ? s.days.includes(today) : true))
      .filter((s) => words.every((w) => `${s.title} ${s.detail}`.toLowerCase().includes(w)))
      .map((s) => ({ s, view: viewOf(s.doc, s.dates, s.signals, today), today: s.days.includes(today) }))
      .sort(compareViews);
  }, [sources, account, today, filter, q]);
  const pressing = (r: Row) => !r.view.closed && (r.today || (!!r.view.now?.dueOn && r.view.now.dueOn <= today) || r.view.closeBlockers.length > 0);
  const groups = [
    { title: "Needs you now", rows: rows.filter(pressing) },
    { title: "Coming up", rows: rows.filter((r) => !r.view.closed && !pressing(r)) },
  ].filter((g) => g.rows.length);
  const closed = rows.filter((r) => r.view.closed);

  const row = ({ s, view, today: isToday }: Row) => (
    <li key={s.id}>
      <a href={`${base}/${s.id}`} className={`ef-flow${view.now?.late ? " is-late" : ""}`}>
        <span className="ef-flow-who"><strong>{s.title}</strong><span>{s.detail}</span></span>
        <Progress view={view} />
        <span className="ef-flow-next">
          {view.closed ? (
            <span>All done</span>
          ) : view.now ? (
            <><strong>{view.now.title || "Untitled step"}</strong><span className={view.now.late ? "ef-late" : undefined}>{[isToday && "Event today", dueLabel(view.now, today)].filter(Boolean).join(" · ")}</span></>
          ) : (
            <><strong>{view.closeBlockers.length ? "Not closed yet" : view.steps.length ? "Nothing to do yet" : "No steps yet"}</strong><span>{view.closeBlockers[0]?.text ?? countdown(s.dates.start, s.dates.end, today)}</span></>
          )}
        </span>
      </a>
    </li>
  );

  return (
    <main className="ef-main">
      <div className="ef-tools">
        <div className="ef-seg" role="group" aria-label="Show">
          {(["mine", "all", "today"] as const).map((f) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "mine" ? "Mine" : f === "all" ? "All" : "Today"}</button>)}
        </div>
        <input type="search" className="ef-search" aria-label="Search flows" placeholder="Search by name or venue" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 && (
        <div className="ef-empty">
          <h2>{q.trim() ? "No flows match" : filter === "today" ? "No events today" : "No flows yet"}</h2>
          <p>{q.trim() ? "Try fewer words, or look under All." : filter === "today" ? "Events happening today show up here." : (emptyHint ?? "A flow takes an event from the first step to the last. Start one from a template and make it yours.")}</p>
          {!q.trim() && filter !== "today" && <button type="button" className="ef-btn is-main" onClick={onNew}>New flow</button>}
        </div>
      )}
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <h2 className="ef-group">{g.title} <span>{g.rows.length}</span></h2>
          <ul className="ef-flows">{g.rows.map(row)}</ul>
        </section>
      ))}
      {closed.length > 0 && (
        <details className="ef-closed">
          <summary>Closed ({closed.length})</summary>
          <ul className="ef-flows">{closed.map(row)}</ul>
        </details>
      )}
      <p className="ef-files">
        Flows you start here and your templates are saved on this device.{" "}
        {onExport && <button type="button" className="ef-link" onClick={onExport}>Export them</button>}{" "}
        <button type="button" className="ef-link" onClick={() => file.current?.click()}>Import a file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />
      </p>
    </main>
  );
}
