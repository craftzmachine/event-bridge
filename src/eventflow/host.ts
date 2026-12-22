// The whole contract between Event Flow and the app around it. The module works with no host at all (its own flows
// only); a host adds its records as sources, and may draw a step's action screen. See src/integrations/eventflow.
import type { ReactNode } from "react";
import type { FlowDates, FlowDoc, FlowSignals, StepView } from "./core/types";

/** What a host's action screen can do to its step. */
export interface PanelApi {
  account: string;
  done: (note?: string) => void;
  snooze: (until: string, reason: string) => void;
}

export interface FlowSource {
  id: string;
  title: string;
  /** a line about the event: what, when, where */
  detail: string;
  dates: FlowDates;
  /** every day the event runs on, for "today" (a wedding's days needn't be consecutive) */
  days: string[];
  doc: FlowDoc;
  /** changes the latest saved document */
  update: (fn: (doc: FlowDoc) => FlowDoc) => void;
  signals?: FlowSignals;
  /** links for the flow's header */
  actions?: ReactNode;
  /** the action screen for a step; null = the module's own (Mark done) */
  renderPanel?: (step: StepView, api: PanelApi) => ReactNode | null;
  /** shown once the flow has closed */
  renderClosed?: () => ReactNode;
}

export interface HeaderProps {
  crumbs: { label: string; href?: string }[];
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export interface EventFlowHost {
  /** who is signed in: the owner of flows they touch first */
  account?: string;
  sources?: FlowSource[];
  /** a short message, with Undo when it can be undone */
  notify?: (message: string, undo?: () => void) => void;
  renderHeader?: (h: HeaderProps) => ReactNode;
  /** shown when there are no flows at all */
  emptyHint?: string;
}
