// How the planner likes to see floor plans (furniture or plain shapes, rulers, 2D or 3D, seat colours, and the 3D
// view's mood, quality and labels), remembered on this device.
import { useState } from "react";
import type { Look } from "./ItemNode";
import type { ColourBy } from "../../lib/seating";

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
}

const coarse = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
const DEFAULTS: PlanView = { look: "realistic", rulers: false, mode: "2d", colourBy: "side", mood: "evening", quality: "high", labels: true };

function read(): PlanView {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<PlanView>;
    return {
      look: x.look === "simple" ? "simple" : "realistic",
      rulers: x.rulers === true,
      mode: x.mode === "3d" ? "3d" : "2d",
      colourBy: x.colourBy === "group" || x.colourBy === "meal" ? x.colourBy : "side",
      mood: x.mood === "day" ? "day" : "evening",
      quality: x.quality === "standard" || x.quality === "high" ? x.quality : coarse() ? "standard" : "high",
      labels: x.labels !== false,
    };
  } catch {
    return { ...DEFAULTS, quality: coarse() ? "standard" : "high" };
  }
}

export function usePlanView(): [PlanView, (patch: Partial<PlanView>) => void] {
  const [v, setV] = useState(read);
  const set = (patch: Partial<PlanView>) =>
    setV((cur) => {
      const next = { ...cur, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: for this visit only */
      }
      return next;
    });
  return [v, set];
}
