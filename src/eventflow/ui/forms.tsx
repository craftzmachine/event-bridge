// The dialogs: a new flow (or its name and dates), choosing a template, and saving one.
import { useState } from "react";
import type { FlowPlan, FlowTemplate, SoloFlow } from "../core/types";
import { Dialog } from "./bits";

export type FlowDetails = Pick<SoloFlow, "name" | "place" | "start" | "end">;

const count = (n: number) => `${n} step${n === 1 ? "" : "s"}`;

function TemplateList({ templates, value, onChange, onDelete }: { templates: FlowTemplate[]; value: string; onChange: (id: string) => void; onDelete?: (t: FlowTemplate) => void }) {
  return (
    <div className="ef-templates" role="radiogroup" aria-label="Template">
      {templates.map((t) => (
        <div key={t.id} className={`ef-template${value === t.id ? " is-on" : ""}`}>
          <label>
            <input type="radio" name="ef-template" checked={value === t.id} onChange={() => onChange(t.id)} />
            <span>
              <strong>{t.name}</strong>
              <small>{t.plan.steps.length ? count(t.plan.steps.length) : "No steps yet"} · {t.plan.stages.map((g) => g.label).join(", ")}</small>
            </span>
          </label>
          {!t.builtIn && onDelete && <button type="button" className="ef-link is-danger" onClick={() => onDelete(t)}>Delete</button>}
        </div>
      ))}
    </div>
  );
}

export function FlowForm({ flow, templates, onSave, onDeleteTemplate, onClose }: {
  /** set when changing an existing flow's details */
  flow?: SoloFlow;
  templates: FlowTemplate[];
  onSave: (d: FlowDetails, template: FlowTemplate) => void;
  onDeleteTemplate?: (t: FlowTemplate) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<FlowDetails>({ name: flow?.name ?? "", place: flow?.place ?? "", start: flow?.start ?? "", end: flow?.end ?? "" });
  const [pick, setPick] = useState(templates[0].id);
  const set = (patch: Partial<FlowDetails>) => setD((x) => ({ ...x, ...patch }));
  const chosen = templates.find((t) => t.id === pick) ?? templates[0];
  return (
    <Dialog title={flow ? "Name and dates" : "New flow"} onClose={onClose}>
      <form
        className="ef-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (d.name.trim()) onSave({ name: d.name.trim(), place: d.place.trim(), start: d.start, end: d.start && d.end > d.start ? d.end : d.start }, chosen);
        }}
      >
        <label className="ef-field"><span>What's the event?</span><input autoFocus required maxLength={120} value={d.name} placeholder="e.g. Techno Corp annual day" onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="ef-two">
          <label className="ef-field"><span>First day (optional)</span><input type="date" value={d.start} onChange={(e) => set({ start: e.target.value })} /></label>
          <label className="ef-field"><span>Last day, if longer</span><input type="date" min={d.start} disabled={!d.start} value={d.end > d.start ? d.end : ""} onChange={(e) => set({ end: e.target.value })} /></label>
        </div>
        <label className="ef-field"><span>Where (optional)</span><input maxLength={120} value={d.place} onChange={(e) => set({ place: e.target.value })} /></label>
        {!flow && (
          <div className="ef-field">
            <span>Start from</span>
            <TemplateList templates={templates} value={chosen.id} onChange={setPick} onDelete={onDeleteTemplate} />
          </div>
        )}
        <div className="ef-row is-end">
          <button type="button" className="ef-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ef-btn is-main" disabled={!d.name.trim()}>{flow ? "Save" : "Create flow"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function UseTemplate({ templates, onUse, onDelete, onClose }: { templates: FlowTemplate[]; onUse: (t: FlowTemplate) => void; onDelete: (t: FlowTemplate) => void; onClose: () => void }) {
  const [pick, setPick] = useState(templates[0].id);
  const chosen = templates.find((t) => t.id === pick) ?? templates[0];
  return (
    <Dialog title="Use a template" onClose={onClose}>
      <p className="ef-why">This replaces the steps in this flow. What's already done stays done for steps the template shares, and you can undo it.</p>
      <TemplateList templates={templates} value={chosen.id} onChange={setPick} onDelete={onDelete} />
      <div className="ef-row is-end">
        <button type="button" className="ef-btn" onClick={onClose}>Cancel</button>
        <button type="button" className="ef-btn is-main" onClick={() => onUse(chosen)}>Use these steps</button>
      </div>
    </Dialog>
  );
}

export function SaveTemplate({ plan, onSave, onClose }: { plan: FlowPlan; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  return (
    <Dialog title="Save as a template" onClose={onClose}>
      <form
        className="ef-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim());
        }}
      >
        <p className="ef-why">Keeps the stages, {count(plan.steps.length)}, their order and connections for your next flow. Progress and fixed dates aren't included.</p>
        <label className="ef-field"><span>Template name</span><input autoFocus required maxLength={80} value={name} placeholder="e.g. Our beach wedding" onChange={(e) => setName(e.target.value)} /></label>
        <div className="ef-row is-end">
          <button type="button" className="ef-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ef-btn is-main" disabled={!name.trim()}>Save template</button>
        </div>
      </form>
    </Dialog>
  );
}
