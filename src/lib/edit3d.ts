// Editing the floor plan from its 3D view: moving, turning and resizing items, duplicating and removing them, and the
// tool keys (Q select, W move, E rotate, R resize, Z zoom). Pure, so edit3d.test.ts checks it in Node; Plan3D.tsx
// turns gizmo drags into these calls and commits once a gesture ends.
import type { LayoutItem, VenueLayout } from "../types";
import { GRID, ITEMS_MAX, SEATS_MAX, clampToRoom, cloneItems, isTable, nextTableLabel, resizeItem, snap } from "./layout";

export type Tool3D = "select" | "move" | "rotate" | "resize" | "zoom";
/** the tools in toolbar order, with their keys (the usual 3D editor convention) */
export const TOOLS_3D: { id: Tool3D; key: string; label: string; hint: string }[] = [
  { id: "select", key: "Q", label: "Select", hint: "Click an item to select it; drag to look round" },
  { id: "move", key: "W", label: "Move", hint: "Drag the arrows to move the selection across the floor" },
  { id: "rotate", key: "E", label: "Rotate", hint: "Drag the ring to turn it, in 15° steps (Shift: any angle)" },
  { id: "resize", key: "R", label: "Resize", hint: "Drag the handles to change its width and length" },
  { id: "zoom", key: "Z", label: "Zoom", hint: "Drag up or down to zoom; click to zoom in there, Alt-click to zoom out" },
];
export const toolForKey = (key: string): Tool3D | null => TOOLS_3D.find((t) => t.key === key.toUpperCase())?.id ?? null;

/** the same keys in the 2D editor: which handles the selection gets (Z is the zoom tool there too) */
export type Gizmo2D = Exclude<Tool3D, "zoom">;
export const TOOLS_2D: { id: Tool3D; key: string; label: string; hint: string }[] = [
  { id: "select", key: "Q", label: "Select", hint: "Resize handles and the rotate knob; drag to move" },
  { id: "move", key: "W", label: "Move", hint: "No handles: drag items to move them" },
  { id: "rotate", key: "E", label: "Rotate", hint: "Only the rotate knob (Shift+E / Shift+Q turn 15°)" },
  { id: "resize", key: "R", label: "Resize", hint: "Only the resize handles; round tables stay round" },
  { id: "zoom", key: "Z", label: "Zoom", hint: "Click to zoom in, Alt-click to zoom out, drag up or down" },
];

/** a key press in a field that takes text: shortcuts leave it alone */
export function isTypingTarget(el: EventTarget | null): boolean {
  const t = el as (HTMLElement & { isContentEditable?: boolean }) | null;
  if (!t || typeof t.tagName !== "string") return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !!t.isContentEditable;
}

/**
 * a key press inside a dialog, drawer or panel laid over the plan (templates, auto-layout, help): the plan's shortcuts
 * leave it to that dialog. `root` is the editor itself, so a dialog that holds the whole editor doesn't count.
 */
export function inOverlay(el: EventTarget | null, root?: Element | null): boolean {
  const t = el as Element | null;
  if (!t || typeof t.closest !== "function") return false;
  const d = t.closest('[role="dialog"], dialog, [aria-modal="true"]');
  return !!d && !(root && d.contains(root));
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const norm = (deg: number) => ((Math.round(deg * 100) / 100) % 360 + 360) % 360;

/** the item at a new centre, on the grid unless `free`, kept inside the room */
export function moveTo(it: LayoutItem, x: number, y: number, room: Pick<VenueLayout, "w" | "h">, free = false): LayoutItem {
  return clampToRoom({ ...it, x: free ? r2(x) : snap(x, GRID), y: free ? r2(y) : snap(y, GRID) }, room);
}

/** the item turned to an angle (degrees clockwise), in 15° steps unless `free` */
export function rotateTo(it: LayoutItem, deg: number, room: Pick<VenueLayout, "w" | "h">, free = false): LayoutItem {
  return clampToRoom({ ...it, rot: norm(free ? deg : Math.round(deg / 15) * 15) }, room);
}

/** the item at a new width and length; round tables stay round and tables refit their chairs */
export const resizeTo = (it: LayoutItem, w: number, h: number, room: Pick<VenueLayout, "w" | "h">): LayoutItem => clampToRoom(resizeItem(it, w, h), room);

/** a 3D object's position and turn as a plan centre and angle (the scene puts plan y on z and turns by −rot) */
export const fromWorld = (pos: { x: number; z: number }, rotY: number) => ({ x: pos.x, y: pos.z, rot: norm((-rotY * 180) / Math.PI) });

/** the selection moved by (dx, dy) metres, locked items staying put */
export const nudge = (items: LayoutItem[], ids: string[], dx: number, dy: number, room: Pick<VenueLayout, "w" | "h">): LayoutItem[] =>
  items.map((it) => (ids.includes(it.id) && !it.locked ? clampToRoom({ ...it, x: r2(it.x + dx), y: r2(it.y + dy) }, room) : it));

/** the selection turned about its shared centre (a single item about its own), locked items staying put */
export function rotateGroup(items: LayoutItem[], ids: string[], by: number, room: Pick<VenueLayout, "w" | "h">): LayoutItem[] {
  const sel = items.filter((i) => ids.includes(i.id) && !i.locked);
  if (!sel.length) return items;
  const cx = sel.reduce((s, i) => s + i.x, 0) / sel.length;
  const cy = sel.reduce((s, i) => s + i.y, 0) / sel.length;
  const a = (by * Math.PI) / 180;
  return items.map((it) => {
    if (!sel.includes(it)) return it;
    const dx = it.x - cx;
    const dy = it.y - cy;
    return clampToRoom({ ...it, x: r2(cx + dx * Math.cos(a) - dy * Math.sin(a)), y: r2(cy + dx * Math.sin(a) + dy * Math.cos(a)), rot: norm(it.rot + by) }, room);
  });
}

/** removes the selection, keeping locked items */
export const removeItems = (items: LayoutItem[], ids: string[]): LayoutItem[] => items.filter((it) => !ids.includes(it.id) || it.locked);

/**
 * Copies of the selection 1 m along (kept in the room), unlocked, with tables given the next free numbers.
 * Returns the new list and the copies' ids; nothing is added past ITEMS_MAX.
 */
export function duplicateItems(items: LayoutItem[], ids: string[], room: Pick<VenueLayout, "w" | "h">): { items: LayoutItem[]; ids: string[] } {
  const room0 = ITEMS_MAX - items.length;
  const src = items.filter((i) => ids.includes(i.id)).slice(0, Math.max(0, room0));
  const out = [...items];
  const added: string[] = [];
  for (const c of cloneItems(src, 1, 1)) {
    const copy: LayoutItem = clampToRoom({ ...c, locked: undefined, ...(isTable(c) && c.kind !== "row" && /^Table \d+$/.test(c.label ?? "") ? { label: nextTableLabel(out) } : {}) }, room);
    delete copy.locked;
    out.push(copy);
    added.push(copy.id);
  }
  return { items: out, ids: added };
}

/** seats at a table, kept within what it can hold */
export const setSeats = (it: LayoutItem, n: number): LayoutItem => (isTable(it) ? { ...it, seats: Math.max(1, Math.min(n, SEATS_MAX[it.kind] ?? n)) } : it);
