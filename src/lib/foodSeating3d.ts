/**
 * A Food Seating table as a floor plan with one long table, so the 3D view (Plan3D, buildScene) can draw it. Pure.
 */
import type { LayoutItem, VenueLayout } from "../types";
import { seatIds, type TableDesign } from "./foodSeating";

/** the table's own id in the plan */
export const TABLE_ID = "table";
/** metres of table per chair; with DEPTH it keeps seatPositions at one chair on each end (tested up to 60 seats) */
const PITCH = 0.65;
const DEPTH = 0.9;
/** clear floor round the table */
const MARGIN = 3;

export function tableLayout(d: TableDesign): VenueLayout {
  const w = Math.round((d.side * PITCH + 0.5) * 100) / 100;
  const room = { w: Math.round((w + MARGIN * 2) * 100) / 100, h: DEPTH + MARGIN * 2 };
  const table: LayoutItem = { id: TABLE_ID, kind: "rect", x: room.w / 2, y: room.h / 2, w, h: DEPTH, rot: 0, seats: seatIds(d).length, sides: d.ends ? 4 : 2, label: d.name || undefined };
  return {
    ...room,
    items: [table],
    decor: { mood: d.mood, linen: d.linen, runner: d.runner, flowers: d.flowers, chair: d.chair, floor: d.floor, drape: "#fbf6ee", stringLights: "off" },
  };
}

/** our seat ids in the order seatPositions gives the chairs: the top, the right end, the bottom, the left end */
export function chairIds(d: Pick<TableDesign, "side" | "ends">): string[] {
  const ids = seatIds(d);
  const top = ids.slice(0, d.side);
  const bottom = ids.slice(d.side, d.side * 2);
  return d.ends ? [...top, "r1", ...bottom, "l1"] : [...top, ...bottom];
}
