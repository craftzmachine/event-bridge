// Ctrl+K: one box to jump to any app, wedding, proposal, enquiry, vendor, task, floor plan or help step. Loaded only
// when opened; it reads this device's lists then, so nothing is added to the shell's startup.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Proposal } from "../types";
import Icon from "./icons";
import { KIND_LABEL, buildIndex, rank, type QuickItem } from "../lib/quickSearch";
import { readLeads } from "../state/crm";
import { readTeamTasks } from "../state/tasks";
import { readList } from "../state/local";
import { VENDORS_KEY } from "../state/vendors";
import { FLOOR_PLANS_KEY } from "../state/floorPlans";
import { isVendor } from "../lib/vendors";
import { isFloorPlan } from "../lib/floorPlans";
import { HELP, searchHits } from "../lib/help";

export default function QuickSearch({ proposals, onOpen, onClose }: { proposals: Proposal[]; onOpen: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const index = useMemo(() => buildIndex({ proposals, leads: readLeads(), vendors: readList(VENDORS_KEY, isVendor), tasks: readTeamTasks(), plans: readList(FLOOR_PLANS_KEY, isFloorPlan) }), [proposals]);
  const results = useMemo<QuickItem[]>(() => {
    const found = rank(index, q, 24);
    // help steps last, so records come first
    const help = q.trim().length > 1
      ? searchHits(HELP, q, 6).map((h) => ({
          key: `h:${h.topic.id}:${h.kind}:${h.index}`, kind: "help" as const, title: h.topic.title, meta: h.text, icon: h.topic.icon,
          href: `#/help/${h.topic.id}${h.kind === "step" ? `/${h.index + 1}` : ""}`, text: "",
        }))
      : [];
    return [...found, ...help];
  }, [index, q]);

  useEffect(() => {
    setAt(0);
  }, [q]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => {
      before?.focus?.();
    };
  }, []);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${at}"]`)?.scrollIntoView({ block: "nearest" });
  }, [at]);

  const go = (i: QuickItem | undefined) => {
    if (!i) return;
    onClose();
    if (i.openId) onOpen(i.openId);
    else if (i.href) location.hash = i.href;
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setAt((n) => Math.min(results.length - 1, n + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAt((n) => Math.max(0, n - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[at]);
    } else if (e.key === "Tab") e.preventDefault();
  };

  let last = "";
  return createPortal(
    <>
      <div className="qs-scrim" onClick={onClose} aria-hidden="true" />
      <div className="qs-box" role="dialog" aria-modal="true" aria-label="Search everything" onKeyDown={onKey}>
        <div className="qs-field">
          <Icon name="search" size={18} />
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search weddings, clients, vendors, tasks, help…" aria-label="Search everything"
            role="combobox" aria-expanded="true" aria-controls="qs-results" aria-activedescendant={results[at] ? `qs-${at}` : undefined} />
          <kbd>Esc</kbd>
        </div>
        <ul ref={list} id="qs-results" className="qs-results" role="listbox" aria-label="Results">
          {results.map((r, i) => {
            const head = r.kind !== last ? KIND_LABEL[r.kind] : null;
            last = r.kind;
            return (
              <li key={r.key} role="presentation">
                {head && <p className="qs-group">{head}</p>}
                <button type="button" id={`qs-${i}`} data-i={i} role="option" aria-selected={i === at} className={i === at ? "is-on" : undefined}
                  onMouseMove={() => setAt(i)} onClick={() => go(r)}>
                  <Icon name={r.icon} size={18} />
                  <span className="qs-text">
                    <strong>{r.title}</strong>
                    {r.meta && <small>{r.meta}</small>}
                  </span>
                  <span className="qs-go" aria-hidden="true">↵</span>
                </button>
              </li>
            );
          })}
          {!results.length && <li className="qs-empty">Nothing matches “{q.trim()}”.</li>}
        </ul>
        <p className="qs-foot"><kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Ctrl</kbd>+<kbd>K</kbd> any time</p>
      </div>
    </>,
    document.body,
  );
}
