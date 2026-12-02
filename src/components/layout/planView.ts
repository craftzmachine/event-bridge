// How the planner likes to see floor plans (furniture or plain shapes, rulers, 2D or 3D, seat colours, and the 3D
// view's mood, quality and labels), remembered on this device.
import { useEffect, useState } from "react";
import type { Look } from "./ItemNode";
import type { ColourBy } from "../../lib/seating";
import type { Unit } from "../../lib/units";

const KEY = "event-bridge.plan-view.v1";

export interface PlanView {
  look: Look;
  rulers: boolean;
  /** "3d" shows the plan in the WebGL viewer */
  mode: "2d" | "3d";
  /** what seats are coloured by on the seating board and in 3D */
  colourBy: ColourBy;
  /** 3D: warm evening lighting with glowing lights, or bright daylight */
  mood: "evening" | "day";
  /** 3D: "high" adds the glow (bloom) round lights; phones start on "standard" */
  quality: "high" | "standard";
  /** 3D: table numbers and names floating over the plan */
  labels: boolean;
  /** the editor's toolbar: the everyday tools, or every tool */
  ui: "simple" | "advanced";
  /** what lengths are shown and typed in; plans are always saved in metres */
  units: Unit;
}

const coarse = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
const DEFAULTS: PlanView = { look: "realistic", rulers: false, mode: "2d", colourBy: "side", mood: "evening", quality: "high", labels: true, ui: "simple", units: "m" };

function read(): PlanView {
  try {
    const stored = localStorage.getItem(KEY);
    const x = JSON.parse(stored ?? "{}") as Partial<PlanView>;
    return {
      look: x.look === "simple" ? "simple" : "realistic",
      rulers: x.rulers === true,
      mode: x.mode === "3d" ? "3d" : "2d",
      colourBy: x.colourBy === "group" || x.colourBy === "meal" ? x.colourBy : "side",
      mood: x.mood === "day" ? "day" : "evening",
      quality: x.quality === "standard" || x.quality === "high" ? x.quality : coarse() ? "standard" : "high",
      labels: x.labels !== false,
      // a first visit starts simple; people who already used the editor keep every tool
      ui: x.ui === "simple" || x.ui === "advanced" ? x.ui : stored === null ? "simple" : "advanced",
      units: x.units === "ft" || x.units === "cm" ? x.units : "m",
    };
  } catch {
    return { ...DEFAULTS, quality: coarse() ? "standard" : "high" };
  }
}

// every usePlanView on the page follows a change made by any of them (and by another tab)
const listeners = new Set<(v: PlanView) => void>();

export function usePlanView(): [PlanView, (patch: Partial<PlanView>) => void] {
  const [v, setV] = useState(read);
  useEffect(() => {
    listeners.add(setV);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setV(read());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(setV);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const set = (patch: Partial<PlanView>) => {
    const next = { ...v, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: for this visit only */
    }
    for (const l of listeners) l(next);
    setV(next);
  };
  return [v, set];
}
