// The floor plan in 3D (WebGL, three.js through @react-three/fiber), for planners and families: dressed
// tables (cloths to the floor, chargers, plates, glasses, centrepieces with candles), Chiavari or cross-back chairs, a
// draped stage, a decorated mandap, a stone, wood, marble or carpet floor, draped walls, string lights, coloured
// uplights and, on request, moving beams over the dance floor. The plan's décor (VenueLayout.decor, edited in the
// 🎨 Style panel and saved through onDecor) picks the colours, the mood and the time of day (src/lib/decor3d.ts).
// Soft shadows, reflections from three's own RoomEnvironment, and on High quality after dark a soft glow round every
// light (bloom). Camera presets glide; Showcase circles the room; Photo mode hides the controls and adds a vignette;
// ✨ sets off sparklers; Save image renders at twice the size with a caption. Everything is instanced, so a big plan
// stays smooth. With onLayout it is also an editor: Q select, W move, E rotate, R resize (three's TransformControls on
// a proxy, committed on release through src/lib/edit3d.ts), Z zoom, Ctrl+D duplicate, Delete, arrows, its own undo, and
// a panel for the selected item's name, size, turn, seats and lock. Lazy-loaded with three.js; nothing is fetched from
// outside the site.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Decor3D, LayoutItem, VenueLayout } from "../../types";
import { buildScene, HEIGHTS, stringLights, type Glow, type Label3D, type Paint, type Part, type Scene3D, type Shape } from "../../lib/layout3d";
import { decorPaints, moodLights, uplightSpots, type DecorPaints, type MoodLights } from "../../lib/decor3d";
import { saveBlob } from "../../lib/files";
import type { Tone } from "./PlanCanvas";
import { usePlanView } from "./planView";
import { fmtLen, fmtSize, type Unit } from "../../lib/units";
import Decor3DPanel from "./Decor3DPanel";
import { GRID, KINDS, isTable, snap } from "../../lib/layout";
import { duplicateItems, inOverlay, isTypingTarget, moveTo, nudge, removeItems, resizeTo, rotateGroup, rotateTo, setSeats, TOOLS_3D, toolForKey, type Tool3D } from "../../lib/edit3d";

const TOOL_ICON: Record<Tool3D, string> = { select: "⬚", move: "✥", rotate: "⟳", resize: "⤡", zoom: "🔍" };
type Pick = (itemId: string | undefined, e: ThreeEvent<MouseEvent>) => void;

const PAINT: Record<Paint, { color: string; roughness: number; metalness?: number; emissive?: string; glow?: number; opacity?: number }> = {
  linen: { color: "#f7f1e6", roughness: 0.92 },
  gold: { color: "#d4b36f", roughness: 0.28, metalness: 0.85 },
  brass: { color: "#b88a3e", roughness: 0.3, metalness: 0.9 },
  stage: { color: "#5e2723", roughness: 0.75 },
  carpet: { color: "#8a2f2b", roughness: 1 },
  wood: { color: "#5e3f2a", roughness: 0.55 },
  dark: { color: "#262220", roughness: 0.5, metalness: 0.2 },
  floral: { color: "#f0c4c0", roughness: 0.95 },
  petal: { color: "#d9566b", roughness: 0.9 },
  marigold: { color: "#f39a1d", roughness: 0.85 },
  green: { color: "#4f6b3a", roughness: 0.9 },
  wall: { color: "#ece4d6", roughness: 0.95 },
  drape: { color: "#fbf6ee", roughness: 1 },
  white: { color: "#ffffff", roughness: 0.35 },
  glass: { color: "#dfeef2", roughness: 0.05, opacity: 0.38 },
  dance: { color: "#ffffff", roughness: 0.15 },
  runner: { color: "#d4b36f", roughness: 0.8 },
  flame: { color: "#ffb347", roughness: 1, emissive: "#ff9a2e", glow: 4 },
  screen: { color: "#1c2b3a", roughness: 0.3, emissive: "#8fb6ff", glow: 1.4 },
};
/** the paints the plan's décor recolours */
const colourOf = (paint: Paint, d: DecorPaints) =>
  paint === "linen" ? d.linen : paint === "drape" ? d.drape : paint === "carpet" ? d.carpet : paint === "floral" ? d.floral : paint === "petal" ? d.petal : paint === "runner" && d.runner ? d.runner : PAINT[paint].color;
const TONE_COLOR: Record<Tone, string> = { gold: "#d8b878", ink2: "#6a7f9c", taupe: "#a3ab92", stone: "#c9bfb0", danger: "#c0604a", accent: "#5b9a9b" };

type Preset = "overview" | "top" | "entrance" | "stage" | "walk" | "showcase" | "free";
const PRESETS: { id: Preset; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "top", label: "Top" },
  { id: "entrance", label: "From the entrance" },
  { id: "stage", label: "From the stage" },
  { id: "walk", label: "Walk" },
];

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Food Seating's way of using this view (components/food/Table3D): one long table with the guests' names over the
 * plates, its own few viewpoints, and none of the floor-plan tools. Chairs are the table's seat numbers from 0.
 */
export interface TableView {
  names: { chair: number; text: string }[];
  /** the chair marked with a ring of light */
  mark?: number;
  /** also bring the camera to the marked chair */
  fly?: boolean;
  /** a chair, or the place in front of it, was tapped */
  onChair?: (chair: number) => void;
  /** offer Save image */
  save?: boolean;
  /** shown over the scene, e.g. the box a name is typed in */
  overlay?: ReactNode;
}
const TABLE_PRESETS: { id: Preset; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "entrance", label: "Along the table" },
  { id: "top", label: "From above" },
  { id: "showcase", label: "◎ Turn around" },
];

/** renders one frame at a chosen pixel ratio and returns the canvas (set by the scene, used by Save image) */
type Snapshot = (scale: number) => HTMLCanvasElement | null;

export default function Plan3D({ layout, title, seatTone, seatName, full = false, onDecor, onLayout, table }: {
  layout: VenueLayout;
  /** fullscreen: fill the space below the toolbar */
  full?: boolean;
  title: string;
  seatTone?: (it: LayoutItem, seat: number) => Tone | undefined;
  seatName?: (it: LayoutItem, seat: number) => string | undefined;
  /** saves the plan's décor (debounced); without it, style changes last for this visit */
  onDecor?: (decor: Decor3D) => void;
  /** saves an edit made in 3D (select, move, rotate, resize, duplicate, delete); without it, 3D is view-only */
  onLayout?: (next: VenueLayout) => void;
  table?: TableView;
}) {
  const [view, setView] = usePlanView();
  // the décor: shown at once, saved a moment after the last change (the time slider moves continuously)
  const [decor, setDecorNow] = useState<Decor3D>(() => layout.decor ?? {});
  const savedDecor = useRef(JSON.stringify(layout.decor ?? {}));
  const pending = useRef<{ t: number; d: Decor3D } | null>(null);
  const onDecorRef = useRef(onDecor);
  onDecorRef.current = onDecor;
  useEffect(() => {
    const s = JSON.stringify(layout.decor ?? {});
    if (s !== savedDecor.current && !pending.current) {
      savedDecor.current = s;
      setDecorNow(layout.decor ?? {});
    }
  }, [layout.decor]);
  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    window.clearTimeout(p.t);
    pending.current = null;
    savedDecor.current = JSON.stringify(p.d);
    onDecorRef.current?.(p.d);
  }, []);
  useEffect(() => flush, [flush]);
  const changeDecor = (d: Decor3D) => {
    setDecorNow(d);
    if (pending.current) window.clearTimeout(pending.current.t);
    pending.current = { d, t: window.setTimeout(flush, 350) };
  };

  const paints = useMemo(() => decorPaints(decor), [decor]);
  // an older plan without a mood follows the device's Evening/Day choice
  const mood = decor.mood ?? (view.mood === "day" ? "day" : "golden");
  const ml = useMemo(() => moodLights(mood, decor.timeOfDay), [mood, decor.timeOfDay]);
  const uplight = decor.uplight ?? ml.uplight;
  const scene = useMemo(() => buildScene(layout, { chair: paints.chairStyle }),
    // the décor is saved on the layout, so rebuild only when the room or the furniture changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout.w, layout.h, layout.items, paints.chairStyle]);
  const [preset, setPreset] = useState<Preset>("overview");
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [burst, setBurst] = useState(0);
  const snapshot = useRef<Snapshot | null>(null);
  const items = useMemo(() => new Map(layout.items.map((i) => [i.id, i])), [layout.items]);
  const ok = useMemo(hasWebGL, []);
  // stable, so hovering a chair (which re-renders for the name tip) doesn't rebuild every chair
  const toneOf = useCallback((c: Scene3D["chairs"][number]) => {
    const it = items.get(c.itemId);
    return it && seatTone ? seatTone(it, c.seat) : undefined;
  }, [items, seatTone]);
  // one table: its names over the plates, the odd ones a little higher so neighbours' names don't cover each other
  const names = table?.names;
  const plates = useMemo(() => names?.flatMap(({ chair, text }) => {
    const c = scene.chairs[chair];
    if (!c) return [];
    const short = text.length > 22 ? `${text.slice(0, 21)}…` : text;
    return [{ text: short, x: c.x + Math.sin(c.rotY) * 0.5, y: HEIGHTS.table + (chair % 2 ? 0.62 : 0.4), z: c.z + Math.cos(c.rotY) * 0.5, badge: false, h: 0.22 }];
  }), [names, scene.chairs]);
  const marked = table?.mark === undefined ? undefined : scene.chairs[table.mark];
  const flyTo = table?.fly ? marked : undefined;
  // the glide leaves the chosen viewpoint, so pressing it again goes back
  useEffect(() => {
    if (flyTo) setPreset("free");
  }, [flyTo]);
  /** a tap anywhere at a place goes to its nearest chair, so the chair itself needn't be hit */
  const pickChair = (_: unknown, e: ThreeEvent<MouseEvent>) => {
    if (!table?.onChair || e.delta > 6) return;
    e.stopPropagation();
    let best = { d: 1, seat: -1 };
    for (const c of scene.chairs) {
      const d = Math.hypot(c.x - e.point.x, c.z - e.point.z);
      if (d < best.d) best = { d, seat: c.seat };
    }
    if (best.seat >= 0) table.onChair(best.seat);
  };
  const night = ml.night;
  const bg = ml.sky;
  const dance = useMemo(() => scene.parts.filter((p) => p.paint === "dance"), [scene.parts]);

  // ---------- editing in 3D (only with onLayout): tools, selection, undo, keys ----------
  const editable = !!onLayout;
  const [tool, setTool] = useState<Tool3D>("select");
  const [sel, setSel] = useState<string[]>([]);
  const [hist, setHist] = useState<{ past: VenueLayout[]; future: VenueLayout[] }>({ past: [], future: [] });
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const orbit = useRef<OrbitControls | null>(null);
  /** true while the gizmo is hovered or dragged, so a press on it doesn't also pick what's behind */
  const gizmoBusy = useRef<() => boolean>(() => false);
  const readout = useRef<HTMLParagraphElement>(null);
  const editing = editable && preset !== "walk" && preset !== "showcase" && !photo;
  const selIds = sel.filter((id) => items.has(id));
  const room = { w: layout.w, h: layout.h };
  /** one edit: kept for undo (with the décor as it is now) and saved */
  const commitItems = (next: LayoutItem[]) => {
    const cur = layoutRef.current;
    if (!onLayout || next === cur.items) return;
    const out = { ...cur, items: next };
    setHist((h) => ({ past: [...h.past.slice(-79), cur], future: [] }));
    layoutRef.current = out;
    onLayout(out);
  };
  const undo = () => {
    if (!hist.past.length || !onLayout) return;
    const prev = { ...hist.past[hist.past.length - 1], decor: layoutRef.current.decor };
    setHist({ past: hist.past.slice(0, -1), future: [layoutRef.current, ...hist.future] });
    layoutRef.current = prev;
    onLayout(prev);
  };
  const redo = () => {
    if (!hist.future.length || !onLayout) return;
    const next = { ...hist.future[0], decor: layoutRef.current.decor };
    setHist({ past: [...hist.past, layoutRef.current], future: hist.future.slice(1) });
    layoutRef.current = next;
    onLayout(next);
  };
  const chooseTool = (t: Tool3D) => {
    setTool(t);
    // a tool needs the editable view: leave Walk and Showcase for the free camera
    if (preset === "walk" || preset === "showcase") setPreset("free");
  };
  const duplicate = () => {
    if (!selIds.length) return;
    const d = duplicateItems(layoutRef.current.items, selIds, room);
    if (!d.ids.length) return;
    commitItems(d.items);
    setSel(d.ids);
  };
  const remove = () => {
    if (!selIds.length) return;
    commitItems(removeItems(layoutRef.current.items, selIds));
    setSel((s) => s.filter((id) => layoutRef.current.items.find((i) => i.id === id)?.locked));
  };
  const patchOne = (id: string, fn: (it: LayoutItem) => LayoutItem) => commitItems(layoutRef.current.items.map((i) => (i.id === id ? fn(i) : i)));
  /** a click on a part of the scene: picks its item (Shift adds), unless the press was a drag or on the gizmo */
  const pick = (id: string | undefined, e: ThreeEvent<MouseEvent>) => {
    if (!editing || !id || gizmoBusy.current() || e.delta > 4) return;
    e.stopPropagation();
    setSel((s) => (e.nativeEvent.shiftKey ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id]));
  };

  // the keys, while the 3D view can be edited: Q W E R Z tools, Ctrl+D, Delete, arrows, Ctrl+Z / Y, Esc
  useEffect(() => {
    if (!editable || photo || preset === "walk") return;
    const key = (e: KeyboardEvent) => {
      // the help drawer, a dialog or the Style panel keep their keys (Esc, arrows, Delete) to themselves
      if (isTypingTarget(e.target) || e.altKey || inOverlay(e.target) || (e.target as Element | null)?.closest?.('[role="region"]')) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      let handled = true;
      if (mod) {
        if (k === "d" && selIds.length) duplicate();
        else if (k === "z" && !e.shiftKey) undo();
        else if ((k === "z" && e.shiftKey) || k === "y") redo();
        else handled = false;
      } else if (toolForKey(k) && !e.shiftKey) chooseTool(toolForKey(k)!);
      else if ((k === "delete" || k === "backspace") && selIds.length) remove();
      else if (k.startsWith("arrow") && selIds.length) {
        const n = e.shiftKey ? 1 : GRID;
        commitItems(nudge(layoutRef.current.items, selIds, k === "arrowleft" ? -n : k === "arrowright" ? n : 0, k === "arrowup" ? -n : k === "arrowdown" ? n : 0, room));
      } else if (k === "escape" && (selIds.length || tool !== "select")) {
        if (selIds.length) setSel([]);
        else setTool("select");
        // handled here, so fullscreen stays until the next Esc
        e.stopImmediatePropagation();
      } else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  // photo mode: Esc leaves it
  useEffect(() => {
    if (!photo) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPhoto(false);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [photo]);

  if (!ok)
    return (
      <div className="grid h-80 place-items-center rounded-lg border border-line bg-paper-2 p-6 text-center text-sm text-ink-2">
        This browser can't show 3D (WebGL is turned off or not supported). The 2D plan has everything you need.
      </div>
    );

  // twice the size on screen, with the plan's name in a caption strip along the bottom (and the vignette in photo mode)
  const save = () => {
    setSaving(true);
    requestAnimationFrame(() => {
      try {
        const src = snapshot.current?.(2);
        if (!src) return;
        const strip = Math.round(src.height * 0.07);
        const out = document.createElement("canvas");
        out.width = src.width;
        out.height = src.height + strip;
        const g = out.getContext("2d")!;
        g.drawImage(src, 0, 0);
        if (photo) {
          const r = Math.hypot(src.width, src.height) / 2;
          const v = g.createRadialGradient(src.width / 2, src.height / 2, r * 0.45, src.width / 2, src.height / 2, r);
          v.addColorStop(0, "rgba(0,0,0,0)");
          v.addColorStop(1, "rgba(0,0,0,0.6)");
          g.fillStyle = v;
          g.fillRect(0, 0, src.width, src.height);
        }
        g.fillStyle = "#1d1915";
        g.fillRect(0, src.height, out.width, strip);
        g.fillStyle = "#e9dcc3";
        g.font = `500 ${Math.round(strip * 0.42)}px Georgia, 'Times New Roman', serif`;
        g.textBaseline = "middle";
        g.fillText(title || "Floor plan", strip * 0.5, src.height + strip / 2);
        g.textAlign = "right";
        g.fillStyle = "#b9a684";
        g.font = `${Math.round(strip * 0.3)}px system-ui, sans-serif`;
        g.fillText(`${layout.w} × ${layout.h} m`, out.width - strip * 0.5, src.height + strip / 2);
        out.toBlob((b) => b && saveBlob(b, `${title.replace(/[^\w-]+/g, "_") || "Plan"}_3D.png`), "image/png");
      } finally {
        setSaving(false);
      }
    });
  };

  const seg = (on: boolean) => `border-0 px-3 py-1.5 text-sm ${on ? "bg-primary text-on-primary" : "bg-card text-ink-2"}`;
  const toggle = (on: boolean) => `rounded-sm border border-solid px-3 py-1.5 text-sm ${on ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink"}`;
  return (
    <div className={full ? "relative flex h-full min-h-0 flex-col" : "relative"}>
      {!photo && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="3D views">
          {editable && (
            <>
              <span className="flex overflow-hidden rounded-sm border border-solid border-line" role="group" aria-label="Edit tools">
                {TOOLS_3D.map((t) => (
                  <button key={t.id} type="button" aria-pressed={editing && tool === t.id} aria-keyshortcuts={t.key} className={seg(editing && tool === t.id)}
                    title={`${t.label} (${t.key}): ${t.hint}`} onClick={() => chooseTool(t.id)}>
                    {TOOL_ICON[t.id]} {t.label} <kbd className="p3-kbd">{t.key}</kbd>
                  </button>
                ))}
              </span>
              <span className="flex gap-1" role="group" aria-label="Edit">
                <button type="button" className={toggle(false)} disabled={!hist.past.length} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo" aria-keyshortcuts="Control+Z">↶</button>
                <button type="button" className={toggle(false)} disabled={!hist.future.length} onClick={redo} title="Redo (Ctrl+Y)" aria-label="Redo" aria-keyshortcuts="Control+Y">↷</button>
                <button type="button" className={toggle(false)} disabled={!editing || !selIds.length} onClick={duplicate} title="Duplicate the selection (Ctrl+D)" aria-keyshortcuts="Control+D">⧉ Duplicate</button>
                <button type="button" className={toggle(false)} disabled={!editing || !selIds.length} onClick={remove} title="Delete the selection (Delete)" aria-keyshortcuts="Delete">Delete</button>
              </span>
              <span className="mx-0.5 h-6 w-px bg-line" aria-hidden="true" />
            </>
          )}
          {(table ? TABLE_PRESETS : PRESETS).map((p) => (
            <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => setPreset(p.id)} className={toggle(preset === p.id)}>
              {p.label}
            </button>
          ))}
          {!table && <button type="button" aria-pressed={preset === "showcase"} onClick={() => setPreset(preset === "showcase" ? "free" : "showcase")} title="Slowly circle the room, for showing the family"
            className={toggle(preset === "showcase")}>
            ◎ Showcase
          </button>}
          {table?.save && <button type="button" className="btn-ghost btn-sm ml-auto" disabled={saving} onClick={save}>{saving ? "Saving…" : "⤓ Save image"}</button>}
          {!table && <span className="ml-auto flex flex-wrap items-center gap-1.5">
            <span className="flex overflow-hidden rounded-sm border border-solid border-line" role="group" aria-label="Quality">
              <button type="button" aria-pressed={view.quality === "high"} className={seg(view.quality === "high")} onClick={() => setView({ quality: "high" })} title="Soft glow round the lights; best on a laptop">High</button>
              <button type="button" aria-pressed={view.quality === "standard"} className={seg(view.quality === "standard")} onClick={() => setView({ quality: "standard" })} title="Faster on phones and older computers">Standard</button>
            </span>
            <button type="button" className={toggle(burst > 0)} onClick={() => setBurst(Date.now())} title="Sparklers by the stage and a few bursts overhead">✨ Sparklers</button>
            <button type="button" className={toggle(false)} onClick={() => { setPhoto(true); setTip(null); }} title="Hide the controls and labels for a clean picture (Esc to leave)">📷 Photo mode</button>
            <button type="button" className="btn-ghost btn-sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "⤓ Save image"}</button>
          </span>}
        </div>
      )}
      <div className={`relative ${full ? "min-h-[320px] flex-1" : "h-[min(72vh,640px)] min-h-[320px]"} overflow-hidden rounded-lg border border-line`} style={{ background: bg, touchAction: "none" }}
        onPointerLeave={() => setTip(null)}>
        <Canvas shadows={{ type: THREE.PCFSoftShadowMap }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 45, near: 0.1, far: 1000 }}
          onPointerMissed={editing ? () => { if (!gizmoBusy.current() && tool !== "zoom") setSel([]); } : undefined}
          onCreated={({ gl: r }) => {
            r.toneMapping = THREE.ACESFilmicToneMapping;
            r.toneMappingExposure = 1;
            r.outputColorSpace = THREE.SRGBColorSpace;
          }}>
          <color attach="background" args={[bg]} />
          <fog attach="fog" args={[bg, Math.max(scene.w, scene.d) * 1.6, Math.max(scene.w, scene.d) * 4]} />
          <Environment intensity={ml.env} />
          <Lights scene={scene} ml={ml} />
          <Uplights scene={scene} color={uplight} ml={ml} />
          {decor.danceLights && dance.length > 0 && <DanceBeams floors={dance} ml={ml} />}
          <Room scene={scene} ml={ml} paints={paints} />
          <Parts parts={scene.parts} paints={paints} onPick={editing ? pick : table?.onChair ? pickChair : undefined} />
          <Glows glows={scene.glows} ml={ml} />
          <Chairs scene={scene} paints={paints} tone={toneOf} onPick={editing ? (i, e) => pick(scene.chairs[i]?.itemId, e) : table?.onChair ? pickChair : undefined} onHover={seatName && !photo ? (i, e) => {
            const c = scene.chairs[i];
            const it = items.get(c.itemId);
            const name = it ? seatName(it, c.seat) : undefined;
            setTip(name ? { text: name, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY } : null);
          } : undefined} />
          {plates ? <Labels labels={plates} /> : view.labels && !photo && <Labels labels={scene.labels} />}
          {marked && <Mark x={marked.x} z={marked.z} />}
          {burst > 0 && <Sparks key={burst} scene={scene} onDone={() => setBurst(0)} />}
          <Camera scene={scene} preset={preset} orbit={orbit} zooming={editing && tool === "zoom"} onInteract={() => setPreset((p) => (table || p === "showcase" ? "free" : p))}
            table={table ? layout.items[0]?.w : undefined} chair={flyTo} />
          {editing && (
            <Gizmo items={layout.items} room={room} sel={selIds} tool={tool} orbit={orbit} busy={gizmoBusy} readout={readout} onCommit={commitItems} />
          )}
          {editing && tool === "zoom" && <ZoomTool orbit={orbit} scene={scene} />}
          {/* the glow only matters after dark; in daylight it would bloom every bright surface */}
          {view.quality === "high" && night ? <Bloom snapshot={snapshot} /> : <PlainSnapshot snapshot={snapshot} />}
        </Canvas>
        {photo && <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)" }} />}
        {tip && <div className="pointer-events-none absolute z-10 whitespace-nowrap rounded-sm bg-espresso px-2 py-1 text-xs text-on-espresso" style={{ left: tip.x + 12, top: tip.y - 28 }}>{tip.text}</div>}
        {photo ? (
          <div className="absolute right-2 top-2 z-10 flex gap-1.5">
            <button type="button" className="btn-ghost btn-sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "⤓ Save image"}</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setPhoto(false)}>✕ Leave photo mode</button>
          </div>
        ) : (
          <>
            {editing && selIds.length > 0 ? (
              <SelectionPanel items={layout.items.filter((i) => selIds.includes(i.id))} room={room}
                onPatch={patchOne} onRotateBy={(by) => commitItems(rotateGroup(layoutRef.current.items, selIds, by, room))}
                onDuplicate={duplicate} onRemove={remove} onDone={() => setSel([])} />
            ) : table ? table.overlay : (
              <Decor3DPanel decor={decor} onChange={changeDecor} labels={view.labels} onLabels={(labels) => setView({ labels })} />
            )}
            <p className="pointer-events-none absolute bottom-2 left-3 m-0 max-w-[70%] text-xs" style={{ color: night ? "#cfc5b6" : "#4a4038" }}>
              {table ? `Drag to look round · scroll or pinch to zoom${table.onChair ? " · tap a chair to type a name" : ""}`
                : preset === "walk"
                ? `Drag to look around · W A S D or arrow keys to walk${editable ? " · pick a tool to edit" : ""}`
                : preset === "showcase" ? "Showcase: touch or drag to take over"
                : editing ? `${TOOLS_3D.find((t) => t.id === tool)!.label} (${TOOLS_3D.find((t) => t.id === tool)!.key}): ${TOOLS_3D.find((t) => t.id === tool)!.hint}${selIds.length ? " · Esc to deselect" : ""}`
                : "Drag to orbit · right-drag to pan · scroll or pinch to zoom"}
            </p>
            <p ref={readout} aria-live="polite" className="pointer-events-none absolute bottom-8 left-1/2 m-0 -translate-x-1/2 rounded-sm bg-espresso px-2 py-1 text-xs text-on-espresso empty:hidden" />
            {editing && (
              // the plan's items as buttons, so a keyboard can select one and use the panel or the arrow keys
              <ul className="sr-only" aria-label="Items in the plan">
                {layout.items.filter((i) => !i.hidden).map((i) => (
                  <li key={i.id}><button type="button" aria-pressed={selIds.includes(i.id)} onClick={() => setSel([i.id])}>{`${i.label || KINDS[i.kind].label}${i.locked ? ", locked" : ""}`}</button></li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** three's own studio lighting as an environment map, so gold, glass and the dance floor reflect */
function Environment({ intensity }: { intensity: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
      room.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
    };
  }, [gl, scene]);
  useEffect(() => {
    (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = intensity;
  }, [scene, intensity]);
  return null;
}

/** the lights that matter most: the stage, the mandap's fire and lamps, the bars, then candles nearest the focus */
function pickLights(glows: Glow[], focus: { x: number; z: number }, max: number): Glow[] {
  const rank = { uplight: 0, flame: 1, spot: 2, candle: 3 } as const;
  return [...glows].sort((a, b) => rank[a.kind] - rank[b.kind] || Math.hypot(a.x - focus.x, a.z - focus.z) - Math.hypot(b.x - focus.x, b.z - focus.z)).slice(0, max);
}

function Lights({ scene, ml }: { scene: Scene3D; ml: MoodLights }) {
  const size = Math.max(scene.w, scene.d);
  const light = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(scene.w / 2, 0, scene.d / 2);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera;
    cam.left = -size * 0.8;
    cam.right = size * 0.8;
    cam.top = size * 0.8;
    cam.bottom = -size * 0.8;
    cam.far = size * 4;
    cam.updateProjectionMatrix();
  }, [scene.w, scene.d, size]);
  // the sun from the east (+x) at sunrise over to the west, a little towards the front of the room
  const { elevation: el, azimuth: az } = ml.sun;
  const r = size * 1.3;
  const sun: [number, number, number] = [scene.w / 2 + Math.cos(az) * Math.cos(el) * r, Math.max(1.5, Math.sin(el) * r), scene.d / 2 + Math.cos(el) * r * 0.35];
  // the point lights are always there (counted once), so changing the mood never recompiles every material
  const points = useMemo(() => pickLights(scene.glows, scene.focus, 8), [scene.glows, scene.focus]);
  const k = ml.night ? ml.lamps : ml.lamps * 0.4;
  return (
    <>
      <hemisphereLight args={[ml.hemi.sky, ml.hemi.ground, ml.hemi.intensity]} />
      <directionalLight ref={light} position={sun} intensity={ml.sun.intensity} color={ml.sun.color} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} />
      {/* light from the string lights overhead */}
      <pointLight position={[scene.w * 0.25, HEIGHTS.room - 0.6, scene.d / 2]} intensity={7 * k} distance={size} decay={1.2} color={ml.lampColor} />
      <pointLight position={[scene.w * 0.75, HEIGHTS.room - 0.6, scene.d / 2]} intensity={7 * k} distance={size} decay={1.2} color={ml.lampColor} />
      {points.map((g, i) => (
        <pointLight key={i} position={[g.x, g.y + (g.kind === "uplight" ? 0.4 : 0.15), g.z]} intensity={(g.kind === "candle" ? 0.35 : g.kind === "uplight" ? 2.5 : 1.6) * k} distance={g.reach * 2.2} decay={2}
          color={g.kind === "uplight" ? "#ffb36b" : g.kind === "spot" ? "#fff0d6" : "#ffab4a"} />
      ))}
    </>
  );
}

const PUCK = new THREE.CylinderGeometry(0.12, 0.14, 0.12, 20);
/** coloured uplights standing along the long walls, washing them with colour (capped: each is a real spotlight) */
function Uplights({ scene, color, ml }: { scene: Scene3D; color: string; ml: MoodLights }) {
  const spots = useMemo(() => uplightSpots(scene.w, scene.d, Math.max(2, Math.min(8, Math.round((scene.w + scene.d) / 6)))), [scene.w, scene.d]);
  const k = ml.night ? ml.lamps : ml.lamps * 0.3;
  return (
    <>
      {spots.map((s, i) => <Uplight key={i} s={s} color={color} intensity={26 * k} glow={ml.night ? 3 : 0.6} />)}
    </>
  );
}

function Uplight({ s, color, intensity, glow }: { s: { x: number; z: number; tx: number; tz: number }; color: string; intensity: number; glow: number }) {
  const ref = useRef<THREE.SpotLight>(null);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    l.target.position.set(s.tx, 3, s.tz);
    l.target.updateMatrixWorld();
  }, [s]);
  return (
    <>
      <spotLight ref={ref} position={[s.x, 0.15, s.z]} color={color} intensity={intensity} distance={7} angle={0.5} penumbra={0.7} decay={1.4} />
      <mesh position={[s.x, 0.06, s.z]} geometry={PUCK}>
        <meshStandardMaterial color="#1b1816" emissive={color} emissiveIntensity={glow} toneMapped={false} roughness={0.4} />
      </mesh>
    </>
  );
}

// a beam: an open cone with its tip at the origin, pointing down −y, one unit long
const BEAM = (() => {
  const g = new THREE.ConeGeometry(1, 1, 24, 1, true);
  g.translate(0, -0.5, 0);
  return g;
})();
/** moving coloured beams over the dance floor: spotlights from the ceiling sweeping the floor, with glowing cones */
function DanceBeams({ floors, ml }: { floors: Part[]; ml: MoodLights }) {
  const f = floors[0];
  const n = 4;
  const lights = useRef<(THREE.SpotLight | null)[]>([]);
  const cones = useRef<(THREE.Mesh | null)[]>([]);
  const from = useMemo(() => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 4;
    return new THREE.Vector3(f.x + Math.cos(a) * f.w * 0.35, HEIGHTS.room - 0.15, f.z + Math.sin(a) * f.d * 0.35);
  }), [f.x, f.z, f.w, f.d]);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const down = useMemo(() => new THREE.Vector3(0, -1, 0), []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < n; i++) {
      const l = lights.current[i];
      const c = cones.current[i];
      if (!l || !c) continue;
      // each beam traces its own figure over the floor
      const tx = f.x + Math.sin(t * (0.7 + i * 0.13) + i * 1.7) * f.w * 0.45;
      const tz = f.z + Math.cos(t * (0.9 + i * 0.11) + i) * f.d * 0.45;
      l.target.position.set(tx, 0, tz);
      l.target.updateMatrixWorld();
      col.setHSL((t * 0.08 + i / n) % 1, 1, 0.55);
      l.color.copy(col);
      dir.set(tx - from[i].x, -from[i].y, tz - from[i].z);
      const len = dir.length();
      c.position.copy(from[i]);
      c.quaternion.setFromUnitVectors(down, dir.normalize());
      c.scale.set(len * 0.18, len, len * 0.18);
      (c.material as THREE.MeshBasicMaterial).color.copy(col).multiplyScalar(ml.night ? 0.5 : 0.25);
    }
  });
  return (
    <>
      {from.map((p, i) => (
        <group key={i}>
          <spotLight ref={(r) => { lights.current[i] = r; }} position={p} intensity={ml.night ? 40 : 15} distance={HEIGHTS.room * 2.5} angle={0.22} penumbra={0.4} decay={1.2} />
          <mesh ref={(r) => { cones.current[i] = r; }} geometry={BEAM} renderOrder={2}>
            <meshBasicMaterial transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** a canvas texture drawn once: the floor finish, soft pleats for the drapes */
function useCanvasTexture(draw: (g: CanvasRenderingContext2D, n: number) => void, repeat: [number, number], deps: unknown[]) {
  const t = useMemo(() => {
    const n = 256;
    const cv = document.createElement("canvas");
    cv.width = cv.height = n;
    draw(cv.getContext("2d")!, n);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

/** the floor finishes: one tile of each, repeated */
function drawFloor(finish: DecorPaints["floor"], carpet: string, g: CanvasRenderingContext2D, n: number) {
  if (finish === "wood") {
    // four planks a tile, each its own shade, with a grain and staggered ends
    for (let i = 0; i < 4; i++) {
      const y = (i * n) / 4;
      g.fillStyle = ["#8a5d3b", "#7d5334", "#946643", "#835838"][i];
      g.fillRect(0, y, n, n / 4);
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = `rgba(60,36,20,${0.08 + (k % 3) * 0.04})`;
        g.lineWidth = 1;
        g.beginPath();
        const gy = y + 4 + k * 4.5;
        g.moveTo(0, gy);
        g.bezierCurveTo(n * 0.3, gy + 2, n * 0.7, gy - 2, n, gy + 1);
        g.stroke();
      }
      g.fillStyle = "rgba(40,24,12,0.55)";
      g.fillRect(0, y, n, 1.5);
      g.fillRect(((i * 97) % n) | 0, y, 1.5, n / 4);
    }
    return;
  }
  if (finish === "marble") {
    g.fillStyle = "#cdc8c0";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(120,118,125,${0.12 + (i % 3) * 0.08})`;
      g.lineWidth = 0.6 + (i % 3) * 0.7;
      g.beginPath();
      const x = (i * 71) % n;
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 40, n * 0.3, x - 50, n * 0.6, x + 20, n);
      g.stroke();
    }
    g.strokeStyle = "rgba(150,140,130,0.35)";
    g.lineWidth = 1;
    g.strokeRect(0, 0, n, n);
    return;
  }
  if (finish === "carpet") {
    g.fillStyle = carpet;
    g.fillRect(0, 0, n, n);
    // a soft lattice and a little pile
    g.strokeStyle = "rgba(255,230,180,0.14)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(n / 2, 0);
    g.lineTo(n, n / 2);
    g.lineTo(n / 2, n);
    g.lineTo(0, n / 2);
    g.closePath();
    g.stroke();
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.04)";
      g.fillRect((i * 7919) % n, (i * 104729) % n, 2, 2);
    }
    return;
  }
  // 1 m stone tiles with a soft veining and thin grout
  g.fillStyle = "#d6c8b1";
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(160,140,110,${0.05 + (i % 5) * 0.02})`;
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    const y = (i * 53) % n;
    g.moveTo(0, y);
    g.bezierCurveTo(n * 0.3, y + 30, n * 0.6, y - 25, n, y + 10);
    g.stroke();
  }
  g.strokeStyle = "rgba(120,104,84,0.45)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, n, n);
}

const FLOOR_FEEL: Record<DecorPaints["floor"], { roughness: number; metalness: number; env: number; tile: number }> = {
  stone: { roughness: 0.32, metalness: 0.05, env: 0.7, tile: 1 },
  wood: { roughness: 0.45, metalness: 0, env: 0.5, tile: 1.6 },
  marble: { roughness: 0.16, metalness: 0, env: 0.45, tile: 1.2 },
  carpet: { roughness: 1, metalness: 0, env: 0, tile: 1.5 },
};

function Room({ scene, ml, paints }: { scene: Scene3D; ml: MoodLights; paints: DecorPaints }) {
  const feel = FLOOR_FEEL[paints.floor];
  const floor = useCanvasTexture((g, n) => drawFloor(paints.floor, paints.carpet, g, n), [scene.w / feel.tile, scene.d / feel.tile],
    [scene.w, scene.d, paints.floor, paints.floor === "carpet" ? paints.carpet : ""]);
  const drape = useCanvasTexture((g, n) => {
    const grad = g.createLinearGradient(0, 0, n, 0);
    for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, i % 2 ? "#e9e0d0" : "#ffffff");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }, [1, 1], []);
  const walls: [number, number, number, number][] = [
    // x, z, length, turn: each wall faces into the room, so from outside it disappears
    [scene.w / 2, 0, scene.w, 0],
    [scene.w / 2, scene.d, scene.w, Math.PI],
    [0, scene.d / 2, scene.d, Math.PI / 2],
    [scene.w, scene.d / 2, scene.d, -Math.PI / 2],
  ];
  const ground = useMemo(() => new THREE.Color(ml.sky).multiplyScalar(0.8).getStyle(), [ml.sky]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[scene.w / 2, -0.02, scene.d / 2]} receiveShadow>
        <planeGeometry args={[scene.w * 4, scene.d * 4]} />
        <meshStandardMaterial color={ground} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[scene.w / 2, 0, scene.d / 2]} receiveShadow>
        <planeGeometry args={[scene.w, scene.d]} />
        <meshStandardMaterial map={floor} roughness={feel.roughness} metalness={feel.metalness} envMapIntensity={feel.env} />
      </mesh>
      {walls.map(([x, z, len, turn], i) => <Wall key={i} x={x} z={z} len={len} turn={turn} drape={drape} color={paints.drape} />)}
      {/* a gold skirting round the room's edge */}
      {[
        [scene.w / 2, 0.04, scene.w, 0.08],
        [scene.w / 2, scene.d - 0.04, scene.w, 0.08],
        [0.04, scene.d / 2, 0.08, scene.d],
        [scene.w - 0.04, scene.d / 2, 0.08, scene.d],
      ].map(([x, z, w, d], i) => (
        <mesh key={`s${i}`} position={[x, 0.1, z]} receiveShadow>
          <boxGeometry args={[w, 0.2, d]} />
          <meshStandardMaterial color="#b89a60" roughness={0.35} metalness={0.7} />
        </mesh>
      ))}
      {paints.stringLights !== "off" && <StringLights scene={scene} ml={ml} colour={paints.stringLights === "colour" || ml.cycle} />}
    </group>
  );
}

/** one draped wall, facing into the room (its own copy of the drape, pleated to its length) */
function Wall({ x, z, len, turn, drape, color }: { x: number; z: number; len: number; turn: number; drape: THREE.Texture; color: string }) {
  const map = useMemo(() => {
    const t = drape.clone();
    t.repeat.set(Math.max(1, len / 1.2), 1);
    t.needsUpdate = true;
    return t;
  }, [drape, len]);
  return (
    <mesh position={[x, HEIGHTS.room / 2, z]} rotation-y={turn} receiveShadow>
      <planeGeometry args={[len, HEIGHTS.room]} />
      <meshStandardMaterial map={map} roughness={1} side={THREE.FrontSide} color={color} />
    </mesh>
  );
}

const BULB = new THREE.SphereGeometry(0.035, 10, 8);
/** the string lights: warm bulbs, or coloured ones (which cycle through the colours in the party mood) */
function StringLights({ scene, ml, colour }: { scene: Scene3D; ml: MoodLights; colour: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bulbs = useMemo(() => stringLights(scene.w, scene.d), [scene.w, scene.d]);
  const col = useMemo(() => new THREE.Color(), []);
  const paint = useCallback((t: number) => {
    const mesh = ref.current;
    if (!mesh) return;
    bulbs.forEach((_, i) => mesh.setColorAt(i, colour ? col.setHSL((i / 9 + t) % 1, 0.9, 0.6) : col.set(ml.lampColor)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [bulbs, colour, col, ml.lampColor]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    bulbs.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    paint(0);
  }, [bulbs, paint]);
  useFrame(({ clock }) => {
    if (colour && ml.cycle) paint(clock.getElapsedTime() * 0.15);
  });
  // brighter than white after dark, so the bloom picks them up
  const glow = ml.night ? 2.6 * Math.max(0.6, ml.lamps) : 1;
  return (
    <instancedMesh key={bulbs.length} ref={ref} args={[BULB, undefined, bulbs.length]}>
      <meshBasicMaterial color={new THREE.Color(glow, glow, glow)} toneMapped={!ml.night} />
    </instancedMesh>
  );
}

const GEOMETRY: Record<Shape, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 40),
  sphere: new THREE.SphereGeometry(1, 28, 18),
  cone: new THREE.ConeGeometry(1, 1, 36),
  skirt: new THREE.CylinderGeometry(1, 1.08, 1, 56, 1, true),
  ring: new THREE.TorusGeometry(1, 0.08, 12, 48),
  arc: new THREE.TorusGeometry(1, 0.09, 12, 40, Math.PI),
};

/** all parts of one shape and material as one instanced mesh each */
function Parts({ parts, paints, onPick }: { parts: Part[]; paints: DecorPaints; onPick?: Pick }) {
  const groups = useMemo(() => {
    const m = new Map<string, Part[]>();
    for (const p of parts) {
      if (p.paint === "dance") continue;
      const k = `${p.shape}|${p.paint}`;
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m.entries()];
  }, [parts]);
  const dance = parts.filter((p) => p.paint === "dance");
  return (
    <>
      {groups.map(([k, list]) => <InstancedParts key={k} list={list} color={colourOf(list[0].paint, paints)} look={list[0].paint === "runner" && !paints.runner ? PAINT.gold : PAINT[list[0].paint]} onPick={onPick} />)}
      {dance.map((p, i) => <DanceFloor key={i} p={p} onPick={onPick} />)}
    </>
  );
}

function InstancedParts({ list, color, look: paint, onPick }: { list: Part[]; color: string; look: (typeof PAINT)[Paint]; onPick?: Pick }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shape = list[0].shape;
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    list.forEach((p, i) => {
      q.setFromEuler(e.set(p.rotX ?? 0, p.rotY, 0, "YXZ"));
      if (p.shape === "box" || p.shape === "sphere") s.set(p.w, p.h, p.d);
      else if (p.shape === "ring" || p.shape === "arc") s.set(p.w, p.w, p.w);
      else s.set(p.w, p.h, p.w);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [list]);
  const tiny = list[0].paint === "glass" || list[0].paint === "petal" || list[0].paint === "white";
  return (
    <instancedMesh ref={ref} args={[GEOMETRY[shape], undefined, list.length]} castShadow={!tiny && paint.opacity === undefined} receiveShadow
      onClick={onPick ? (e) => { if (e.instanceId !== undefined) onPick(list[e.instanceId]?.itemId, e); } : undefined}>
      <meshStandardMaterial color={color} roughness={paint.roughness} metalness={paint.metalness ?? 0}
        {...(paint.emissive ? { emissive: paint.emissive, emissiveIntensity: paint.glow ?? 1, toneMapped: false } : {})}
        {...(paint.opacity !== undefined ? { transparent: true, opacity: paint.opacity, depthWrite: false } : {})}
        side={shape === "skirt" ? THREE.DoubleSide : THREE.FrontSide} />
    </instancedMesh>
  );
}

function DanceFloor({ p, onPick }: { p: Part; onPick?: Pick }) {
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#f5f1ea";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#24201c";
    g.fillRect(0, 0, 64, 64);
    g.fillRect(64, 64, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(p.w / 2, p.d / 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [p.w, p.d]);
  // a material doesn't free its map: each resize would otherwise leave the old texture on the GPU
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[p.x, p.y, p.z]} rotation-y={p.rotY} receiveShadow onClick={onPick ? (e) => onPick(p.itemId, e) : undefined}>
      <boxGeometry args={[p.w, p.h, p.d]} />
      <meshStandardMaterial map={tex} roughness={0.08} metalness={0.15} envMapIntensity={1.4} />
    </mesh>
  );
}

const FLAME = new THREE.SphereGeometry(1, 12, 10);
/** the visible flames and light heads; they glow under the bloom */
function Glows({ glows, ml }: { glows: Glow[]; ml: MoodLights }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh || !glows.length) return;
    const m = new THREE.Matrix4();
    glows.forEach((g, i) => {
      const r = g.kind === "candle" ? 0.018 : g.kind === "flame" ? 0.04 : 0.09;
      m.compose(new THREE.Vector3(g.x, g.y, g.z), new THREE.Quaternion(), new THREE.Vector3(r, g.kind === "spot" || g.kind === "uplight" ? r * 0.6 : r * 1.8, r));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [glows]);
  if (!glows.length) return null;
  return (
    <instancedMesh ref={ref} args={[FLAME, undefined, glows.length]}>
      <meshStandardMaterial color="#ffd089" emissive="#ffa23a" emissiveIntensity={ml.night ? 4 * Math.max(0.7, ml.lamps) : 1.2} toneMapped={false} />
    </instancedMesh>
  );
}

// a Chiavari chair (a frame with a ladder back and slim legs) or a wooden cross-back (an X in the back under a top
// rail), with a cushion in the seat's colour; both use the same meshes, so switching only moves the back's rails
const CUSH = new THREE.BoxGeometry(0.4, 0.05, 0.38);
const FRAME = new THREE.BoxGeometry(0.44, 0.03, 0.42);
const POST = new THREE.CylinderGeometry(0.014, 0.016, 0.5, 8);
const RAIL = new THREE.BoxGeometry(0.38, 0.022, 0.022);
const LEG = new THREE.CylinderGeometry(0.014, 0.018, HEIGHTS.chairSeat, 8);

function Chairs({ scene, paints, tone, onHover, onPick }: { scene: Scene3D; paints: DecorPaints; tone: (c: Scene3D["chairs"][number]) => Tone | undefined; onHover?: (i: number, e: ThreeEvent<PointerEvent>) => void; onPick?: (i: number, e: ThreeEvent<MouseEvent>) => void }) {
  const cushion = useRef<THREE.InstancedMesh>(null);
  const frame = useRef<THREE.InstancedMesh>(null);
  const posts = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const legs = useRef<THREE.InstancedMesh>(null);
  const n = scene.chairs.length;
  useEffect(() => {
    if (!cushion.current || !frame.current || !posts.current || !rails.current || !legs.current || !n) return;
    const m = new THREE.Matrix4();
    const base = new THREE.Matrix4();
    const off = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    const S = HEIGHTS.chairSeat;
    // the back's four rails: a ladder, or a top rail, a low rail and the two bars of the X
    const back: { y: number; tilt: number; len: number }[] = scene.chairStyle === "crossback"
      ? [{ y: 0.48, tilt: 0, len: 1.05 }, { y: 0.06, tilt: 0, len: 1 }, { y: 0.27, tilt: 0.86, len: 1.4 }, { y: 0.27, tilt: -0.86, len: 1.4 }]
      : [0.12, 0.24, 0.36, 0.48].map((y) => ({ y, tilt: 0, len: 1 }));
    const railM = back.map((r) => new THREE.Matrix4().compose(new THREE.Vector3(0, S + r.y, -0.2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r.tilt), new THREE.Vector3(r.len, 1, 1)));
    scene.chairs.forEach((c, i) => {
      base.compose(new THREE.Vector3(c.x, 0, c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rotY), one);
      frame.current!.setMatrixAt(i, m.multiplyMatrices(base, off.makeTranslation(0, S - 0.015, 0)));
      cushion.current!.setMatrixAt(i, m.multiplyMatrices(base, off.makeTranslation(0, S + 0.025, 0.01)));
      [-0.19, 0.19].forEach((lx, k) => posts.current!.setMatrixAt(i * 2 + k, m.multiplyMatrices(base, off.makeTranslation(lx, S + 0.25, -0.2))));
      railM.forEach((r, k) => rails.current!.setMatrixAt(i * 4 + k, m.multiplyMatrices(base, r)));
      [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([lx, lz], k) =>
        legs.current!.setMatrixAt(i * 4 + k, m.multiplyMatrices(base, off.makeTranslation(lx, S / 2, lz))));
      const t = tone(c);
      cushion.current!.setColorAt(i, col.set(t ? TONE_COLOR[t] : paints.chairCushion));
    });
    for (const mesh of [cushion.current, frame.current, posts.current, rails.current, legs.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    if (cushion.current.instanceColor) cushion.current.instanceColor.needsUpdate = true;
  }, [scene.chairs, scene.chairStyle, tone, n, paints.chairCushion]);
  if (!n) return null;
  const metal = <meshStandardMaterial color={paints.chairFrame} roughness={paints.chairMetal ? 0.3 : 0.6} metalness={paints.chairMetal ? 0.85 : 0} />;
  return (
    <>
      <instancedMesh ref={cushion} args={[CUSH, undefined, n]} castShadow receiveShadow
        onPointerMove={onHover ? (e) => { e.stopPropagation(); if (e.instanceId !== undefined) onHover(e.instanceId, e); } : undefined}
        onClick={onPick ? (e) => { if (e.instanceId !== undefined) onPick(e.instanceId, e); } : undefined}>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={frame} args={[FRAME, undefined, n]} castShadow onClick={onPick ? (e) => { if (e.instanceId !== undefined) onPick(e.instanceId, e); } : undefined}>{metal}</instancedMesh>
      <instancedMesh ref={posts} args={[POST, undefined, n * 2]} castShadow>{metal}</instancedMesh>
      <instancedMesh ref={rails} args={[RAIL, undefined, n * 4]} castShadow>{metal}</instancedMesh>
      <instancedMesh ref={legs} args={[LEG, undefined, n * 4]} castShadow>{metal}</instancedMesh>
    </>
  );
}

const SPARK = new THREE.SphereGeometry(1, 6, 4);
const SPARK_LIFE = 4.5;
/**
 * ✨ a one-shot burst: two cold-spark fountains in front of the stage (or the room's focus) and a few bursts overhead.
 * One instanced mesh of particles with simple gravity; it unmounts itself when the last spark is out.
 */
function Sparks({ scene, onDone }: { scene: Scene3D; onDone: () => void }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const start = useRef<number | null>(null);
  const done = useRef(false);
  const ps = useMemo(() => {
    const out: { born: number; life: number; p: THREE.Vector3; v: THREE.Vector3; g: number; drag: number; color: THREE.Color; size: number }[] = [];
    const fx = Math.max(1, Math.min(scene.w - 1, scene.focus.x));
    const fz = Math.max(1, Math.min(scene.d - 1, scene.focus.z + 2.5));
    // fountains: a steady jet of gold sparks for 2.5 s
    for (const dx of [-1.6, 1.6]) {
      for (let i = 0; i < 220; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 0.25 + Math.random() * 0.45;
        out.push({ born: (i / 220) * 2.5, life: 0.9 + Math.random() * 0.6, p: new THREE.Vector3(fx + dx, 0.15, fz), v: new THREE.Vector3(Math.cos(a) * s, 3.4 + Math.random() * 1.2, Math.sin(a) * s),
          g: 5.5, drag: 0.3, color: new THREE.Color().setHSL(0.11 + Math.random() * 0.03, 1, 0.65), size: 0.018 });
      }
    }
    // bursts: a sphere of coloured sparks just under the ceiling
    for (let b = 0; b < 4; b++) {
      const at = new THREE.Vector3(scene.w * (0.25 + Math.random() * 0.5), HEIGHTS.room - 0.9 - Math.random() * 0.5, scene.d * (0.25 + Math.random() * 0.5));
      const hue = Math.random();
      for (let i = 0; i < 140; i++) {
        const v = new THREE.Vector3().randomDirection().multiplyScalar(1.6 + Math.random() * 0.6);
        out.push({ born: 0.4 + b * 0.55, life: 1.4 + Math.random() * 0.6, p: at.clone(), v, g: 1.2, drag: 1.6, color: new THREE.Color().setHSL((hue + Math.random() * 0.08) % 1, 1, 0.6), size: 0.025 });
      }
    }
    return out;
  }, [scene.w, scene.d, scene.focus.x, scene.focus.z]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    ps.forEach((s, i) => mesh.setColorAt(i, s.color.clone().multiplyScalar(3)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [ps]);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh || done.current) return;
    const now = clock.getElapsedTime();
    if (start.current === null) start.current = now;
    const t = now - start.current;
    ps.forEach((s, i) => {
      const age = t - s.born;
      if (age < 0 || age > s.life) {
        mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
        return;
      }
      // closed form for gravity with a light drag
      const k = (1 - Math.exp(-s.drag * age)) / s.drag;
      pos.set(s.p.x + s.v.x * k, s.p.y + s.v.y * k - 0.5 * s.g * age * age, s.p.z + s.v.z * k);
      if (pos.y < 0.02) pos.y = 0.02;
      const fade = 1 - age / s.life;
      sc.setScalar(s.size * (0.4 + fade));
      mesh.setMatrixAt(i, m.compose(pos, q, sc));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (t > SPARK_LIFE + 0.5) {
      done.current = true;
      onDone();
    }
  });
  return (
    <instancedMesh ref={ref} args={[SPARK, undefined, ps.length]} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** table numbers and zone names as sprites drawn on a canvas (no font downloads) */
/** floating names and numbers; `h` is a label's height in metres when it isn't the usual one */
function Labels({ labels }: { labels: (Label3D & { h?: number })[] }) {
  const sprites = useMemo(
    () =>
      labels.map((l) => {
        const cv = document.createElement("canvas");
        const g = cv.getContext("2d")!;
        const font = "600 48px Georgia, 'Times New Roman', serif";
        g.font = font;
        const w = l.badge ? 96 : Math.min(1024, Math.ceil(g.measureText(l.text).width) + 48);
        cv.width = w;
        cv.height = 96;
        g.font = font;
        g.textAlign = "center";
        g.textBaseline = "middle";
        if (l.badge) {
          g.fillStyle = "#c3a46e";
          g.beginPath();
          g.arc(48, 48, 44, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#ffffff";
        } else {
          g.fillStyle = "rgba(29,25,21,0.78)";
          g.beginPath();
          g.roundRect(0, 8, w, 80, 40);
          g.fill();
          g.fillStyle = "#f6f0e4";
        }
        g.fillText(l.text, w / 2, 50);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        const h = l.h ?? (l.badge ? 0.5 : 0.55);
        return { l, t, scale: [(w / 96) * h, h, 1] as [number, number, number] };
      }),
    [labels],
  );
  // every 3D edit rebuilds the labels: free the old textures
  useEffect(() => () => sprites.forEach((s) => s.t.dispose()), [sprites]);
  return (
    <>
      {sprites.map(({ l, t, scale }, i) => (
        <sprite key={i} position={[l.x, l.y, l.z]} scale={scale}>
          <spriteMaterial map={t} depthWrite={false} transparent toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}

/** High quality: render through a composer with a soft bloom, so flames, candles and string lights glow */
function Bloom({ snapshot }: { snapshot: React.MutableRefObject<Snapshot | null> }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 1.05));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size.width, size.height]);
  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => {
    snapshot.current = (scale) => {
      const ratio = gl.getPixelRatio();
      gl.setPixelRatio(ratio * scale);
      composer.setPixelRatio(ratio * scale);
      composer.setSize(size.width, size.height);
      composer.render();
      const out = copyCanvas(gl.domElement);
      gl.setPixelRatio(ratio);
      composer.setPixelRatio(ratio);
      composer.setSize(size.width, size.height);
      composer.render();
      return out;
    };
    return () => {
      snapshot.current = null;
    };
  }, [composer, gl, size.width, size.height, snapshot]);
  // priority 1: the composer draws the frame instead of the default render
  useFrame(() => composer.render(), 1);
  return null;
}

/** Standard quality: the plain renderer, with the same high-resolution snapshot */
function PlainSnapshot({ snapshot }: { snapshot: React.MutableRefObject<Snapshot | null> }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    snapshot.current = (scale) => {
      const ratio = gl.getPixelRatio();
      gl.setPixelRatio(ratio * scale);
      gl.render(scene, camera);
      const out = copyCanvas(gl.domElement);
      gl.setPixelRatio(ratio);
      gl.render(scene, camera);
      return out;
    };
    return () => {
      snapshot.current = null;
    };
  }, [gl, scene, camera, snapshot]);
  return null;
}

function copyCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** a ring of light round a chair, with a marker over it */
function Mark({ x, z }: { x: number; z: number }) {
  const pin = useRef<THREE.Mesh>(null);
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame(({ clock }) => {
    if (pin.current && !still) pin.current.position.y = 1.62 + Math.sin(clock.elapsedTime * 3) * 0.06;
  });
  const glow = <meshStandardMaterial color="#ffc861" emissive="#ffae3a" emissiveIntensity={2.4} toneMapped={false} />;
  return (
    <group position={[x, 0, z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}><torusGeometry args={[0.42, 0.028, 12, 48]} />{glow}</mesh>
      <mesh ref={pin} rotation-x={Math.PI} position-y={1.62}><coneGeometry args={[0.09, 0.2, 20]} />{glow}</mesh>
    </group>
  );
}

type View = [number, number, number, number, number, number];
/** viewpoints (camera, then target) that fit one long table; on an upright screen the table runs away from the camera */
function tableViews(scene: Scene3D, length: number, aspect: number): Record<string, View> {
  const cx = scene.w / 2;
  const cz = scene.d / 2;
  const half = length / 2 + 1;
  const tan = Math.tan((45 / 2) * (Math.PI / 180));
  const wide = aspect >= 1;
  const far = Math.max(3.6, half / (tan * aspect));
  const end: View = [cx - half - length * 0.3 - 1.6, 2.4 + length * 0.36, cz + 0.01, cx - length * 0.06, 0.7, cz];
  return {
    overview: wide ? [cx, 0.8 + far * 0.62, cz + far * 0.8, cx, 0.7, cz] : end,
    entrance: [cx - half - 1.2, 1.95, cz + 0.45, cx + length * 0.1, 0.85, cz],
    // the screen's long side follows the table
    top: wide ? [cx, 1 + Math.max(far, 4), cz + 0.02, cx, 0.7, cz] : [cx - 0.02, 1 + Math.max(4, half / tan, 1.9 / (tan * aspect)), cz, cx, 0.7, cz],
    showcase: [cx + half * 0.7 + 1, 2 + length * 0.22, cz + half * 0.7 + 2, cx, 0.7, cz],
  };
}

/** orbit controls that glide to each preset, a slow showcase orbit, or a first-person walk */
function Camera({ scene, preset, onInteract, orbit, zooming, table, chair }: {
  scene: Scene3D; preset: Preset; onInteract: () => void; orbit: React.MutableRefObject<OrbitControls | null>; zooming: boolean;
  /** one long table's length: use the viewpoints made for it */
  table?: number;
  /** glide to this chair, looking at it from across the table */
  chair?: Scene3D["chairs"][number];
}) {
  const { camera, gl, size: canvas } = useThree();
  const aspect = useRef(1);
  aspect.current = canvas.width / Math.max(1, canvas.height);
  const glide = useRef<{ from: THREE.Vector3; to: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3; t: number } | null>(null);
  const walk = useRef({ yaw: 0, pitch: 0, keys: new Set<string>(), drag: null as null | { x: number; y: number } });
  const first = useRef(true);

  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.maxPolarAngle = Math.PI / 2 - 0.04;
    c.minDistance = 1.5;
    c.maxDistance = Math.max(scene.w, scene.d) * 3;
    c.autoRotateSpeed = 0.6;
    orbit.current = c;
    const stop = () => {
      glide.current = null;
      onInteract();
    };
    c.addEventListener("start", stop);
    return () => {
      c.removeEventListener("start", stop);
      c.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, gl, scene.w, scene.d]);

  // glide to the preset's viewpoint (the first one jumps)
  useEffect(() => {
    const c = orbit.current;
    if (!c) return;
    const cx = scene.w / 2;
    const cz = scene.d / 2;
    const size = Math.max(scene.w, scene.d);
    c.enabled = preset !== "walk" && !zooming;
    c.autoRotate = preset === "showcase";
    if (preset === "free") return;
    if (preset === "walk") {
      glide.current = null;
      camera.position.set(scene.entrance.x, 1.6, Math.min(scene.d - 0.5, scene.entrance.z - 0.5));
      const dx = scene.focus.x - camera.position.x;
      const dz = scene.focus.z - camera.position.z;
      walk.current.yaw = Math.atan2(-dx, -dz);
      walk.current.pitch = 0;
      return;
    }
    const views: Record<string, View> = table ? tableViews(scene, table, aspect.current) : {
      overview: [cx + size * 0.08, size * 0.62, scene.d + size * 0.42, cx, 0.5, cz],
      showcase: [cx + size * 0.55, size * 0.38, cz + size * 0.55, cx, 0.8, cz],
      top: [cx, size * 1.2, cz + 0.01, cx, 0, cz],
      entrance: [scene.entrance.x, 1.7, Math.min(scene.d + 1, scene.entrance.z + 1), scene.focus.x, 1.2, scene.focus.z],
      stage: [scene.focus.x, 2.6, scene.focus.z + 2.2, scene.entrance.x, 1, scene.entrance.z],
    };
    const [px, py, pz, tx, ty, tz] = views[preset];
    const to = new THREE.Vector3(px, py, pz);
    const toT = new THREE.Vector3(tx, ty, tz);
    if (first.current) {
      first.current = false;
      camera.position.copy(to);
      c.target.copy(toT);
      c.update();
      return;
    }
    glide.current = { from: camera.position.clone(), to, fromT: c.target.clone(), toT, t: 0 };
  }, [preset, camera, scene, table]);
  useEffect(() => {
    const c = orbit.current;
    if (!c || !chair) return;
    // the way the chair faces is the way to the other side of the table
    const fx = Math.sin(chair.rotY);
    const fz = Math.cos(chair.rotY);
    const back = aspect.current < 1 ? 4.2 : 3.4;
    glide.current = {
      from: camera.position.clone(), to: new THREE.Vector3(chair.x + fx * back + fz * 0.9, 2.5, chair.z + fz * back - fx * 0.9),
      fromT: c.target.clone(), toT: new THREE.Vector3(chair.x, 0.95, chair.z), t: 0,
    };
  }, [chair, camera, orbit]);
  // the Zoom tool takes the mouse; looking round comes back with the other tools
  useEffect(() => {
    if (orbit.current) orbit.current.enabled = preset !== "walk" && !zooming;
  }, [zooming, preset, orbit]);

  // walk mode: drag to look, keys to move
  useEffect(() => {
    if (preset !== "walk") return;
    const el = gl.domElement;
    const w = walk.current;
    const down = (e: PointerEvent) => {
      w.drag = { x: e.clientX, y: e.clientY };
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!w.drag) return;
      w.yaw -= (e.clientX - w.drag.x) * 0.004;
      w.pitch = Math.max(-1.2, Math.min(1.2, w.pitch - (e.clientY - w.drag.y) * 0.004));
      w.drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      w.drag = null;
    };
    const key = (on: boolean) => (e: KeyboardEvent) => {
      if (on && isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
        if (on) w.keys.add(k);
        else w.keys.delete(k);
      }
    };
    const kd = key(true);
    const ku = key(false);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      w.keys.clear();
    };
  }, [preset, gl]);

  useFrame((_, dt) => {
    const c = orbit.current;
    if (preset !== "walk") {
      const g = glide.current;
      if (g && c) {
        g.t = Math.min(1, g.t + dt / (chair ? 1.8 : 0.8));
        const k = ease(g.t);
        camera.position.lerpVectors(g.from, g.to, k);
        c.target.lerpVectors(g.fromT, g.toT, k);
        if (g.t >= 1) glide.current = null;
      }
      c?.update();
      return;
    }
    const w = walk.current;
    const speed = 3 * Math.min(dt, 0.05);
    const fx = -Math.sin(w.yaw);
    const fz = -Math.cos(w.yaw);
    let mx = 0;
    let mz = 0;
    if (w.keys.has("w") || w.keys.has("arrowup")) (mx += fx), (mz += fz);
    if (w.keys.has("s") || w.keys.has("arrowdown")) (mx -= fx), (mz -= fz);
    if (w.keys.has("a") || w.keys.has("arrowleft")) (mx += fz), (mz -= fx);
    if (w.keys.has("d") || w.keys.has("arrowright")) (mx -= fz), (mz += fx);
    camera.position.x = Math.max(0.3, Math.min(scene.w - 0.3, camera.position.x + mx * speed));
    camera.position.z = Math.max(0.3, Math.min(scene.d - 0.3, camera.position.z + mz * speed));
    camera.position.y = 1.6;
    camera.rotation.set(w.pitch, w.yaw, 0, "YXZ");
  });
  return null;
}

// ---------- editing in 3D ----------
const rad = (deg: number) => (deg * Math.PI) / 180;
/** an object's turn about the vertical axis, read from its quaternion (Euler angles flip past 90°) */
const yawOf = (o: THREE.Object3D) => 2 * Math.atan2(o.quaternion.y, o.quaternion.w);
const OUTLINE = new THREE.LineBasicMaterial({ color: "#e0bd6f", depthTest: false, transparent: true });
const OUTLINE_LOCKED = new THREE.LineBasicMaterial({ color: "#a39a8c", depthTest: false, transparent: true });
/** a selected item's footprint, drawn just above the floor and through everything else */
function outline(w: number, h: number, locked?: boolean) {
  const x = w / 2 + 0.08;
  const z = h / 2 + 0.08;
  const g = new THREE.BufferGeometry().setFromPoints([[-x, -z], [x, -z], [x, z], [-x, z], [-x, -z]].map(([a, b]) => new THREE.Vector3(a, 0.06, b)));
  const line = new THREE.Line(g, locked ? OUTLINE_LOCKED : OUTLINE);
  line.renderOrder = 999;
  return line;
}

/**
 * The selection's outline and the move / rotate / resize gizmo (three's TransformControls). The gizmo drives a proxy
 * object; while it's dragged only the proxy and the outlines move, and on release the change goes through the edit3d
 * helpers (grid, 15° steps, round tables, the room) and is saved once.
 */
function Gizmo({ items, room, sel, tool, orbit, busy, readout, onCommit }: {
  items: LayoutItem[];
  room: { w: number; h: number };
  sel: string[];
  tool: Tool3D;
  orbit: React.MutableRefObject<OrbitControls | null>;
  busy: React.MutableRefObject<() => boolean>;
  readout: React.RefObject<HTMLParagraphElement>;
  onCommit: (items: LayoutItem[]) => void;
}) {
  const { camera, gl, scene } = useThree();
  const proxy = useMemo(() => new THREE.Group(), []);
  const tcRef = useRef<TransformControls | null>(null);
  // the readout is written from TransformControls' listeners, so it reads the unit through a ref
  const units = useRef<Unit>("m");
  units.current = usePlanView()[0].units;
  const live = useRef({ items, sel, tool, room, onCommit });
  live.current = { items, sel, tool, room, onCommit };
  const mods = useRef({ shift: false, alt: false });

  useEffect(() => {
    const tc = new TransformControls(camera, gl.domElement);
    const helper: THREE.Object3D = (tc as unknown as { getHelper?: () => THREE.Object3D }).getHelper?.() ?? (tc as unknown as THREE.Object3D);
    scene.add(proxy);
    scene.add(helper);
    tc.size = 0.9;
    let start: { x: number; z: number; yaw: number } | null = null;
    let lastEnd = 0;
    busy.current = () => tc.dragging || tc.axis !== null || Date.now() - lastEnd < 250;
    const snaps = () => {
      tc.setTranslationSnap(mods.current.alt ? null : GRID);
      tc.setRotationSnap(mods.current.shift ? null : rad(15));
    };
    snaps();
    const chosen = () => live.current.items.filter((i) => live.current.sel.includes(i.id) && !i.locked);
    const turned = (from = start) => (from ? Math.round(((((-(yawOf(proxy) - from.yaw) * 180) / Math.PI) % 360) + 360) % 360 * 100) / 100 : 0);
    const say = (text: string) => {
      if (readout.current) readout.current.textContent = text;
    };
    const show = () => {
      const t = live.current.tool;
      const one = chosen()[0];
      const u = units.current;
      if (t === "move") say(`x ${fmtLen(proxy.position.x, u)} · y ${fmtLen(proxy.position.z, u)}`);
      else if (t === "rotate") say(`${Math.round(turned())}°`);
      else if (t === "resize" && one) say(fmtSize(one.w * Math.abs(proxy.scale.x), one.h * Math.abs(proxy.scale.z), u));
    };
    const finish = () => {
      const s = start;
      start = null;
      say("");
      const { items: all, tool: t, room: r, onCommit: commit } = live.current;
      const movable = chosen();
      if (!s || !movable.length) return;
      const ids = movable.map((i) => i.id);
      let next = all;
      if (t === "move") {
        const dx = proxy.position.x - s.x;
        const dz = proxy.position.z - s.z;
        if (Math.abs(dx) < 1e-3 && Math.abs(dz) < 1e-3) return;
        next = movable.length === 1
          ? all.map((i) => (i.id === ids[0] ? moveTo(i, i.x + dx, i.y + dz, r, mods.current.alt) : i))
          : nudge(all, ids, mods.current.alt ? dx : snap(dx, GRID), mods.current.alt ? dz : snap(dz, GRID), r);
      } else if (t === "rotate") {
        const by = turned(s);
        if (!by) return;
        next = movable.length === 1
          ? all.map((i) => (i.id === ids[0] ? rotateTo(i, i.rot + by, r, mods.current.shift) : i))
          : rotateGroup(all, ids, mods.current.shift ? by : Math.round(by / 15) * 15, r);
      } else if (t === "resize" && movable.length === 1) {
        const sx = Math.abs(proxy.scale.x);
        const sz = Math.abs(proxy.scale.z);
        if (Math.abs(sx - 1) < 1e-3 && Math.abs(sz - 1) < 1e-3) return;
        next = all.map((i) => (i.id === ids[0] ? resizeTo(i, i.w * sx, i.h * sz, r) : i));
      }
      commit(next);
    };
    const onDrag = (e: { value?: unknown }) => {
      const on = !!e.value;
      if (orbit.current) orbit.current.enabled = !on;
      if (on) start = { x: proxy.position.x, z: proxy.position.z, yaw: yawOf(proxy) };
      else {
        lastEnd = Date.now();
        finish();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      mods.current = { shift: e.shiftKey, alt: e.altKey };
      snaps();
    };
    tc.addEventListener("dragging-changed", onDrag as never);
    tc.addEventListener("objectChange", show);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    tcRef.current = tc;
    return () => {
      tc.removeEventListener("dragging-changed", onDrag as never);
      tc.removeEventListener("objectChange", show);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      if (tc.dragging && orbit.current) orbit.current.enabled = true;
      tc.detach();
      scene.remove(helper);
      scene.remove(proxy);
      // three r169's TransformControls.dispose() calls this.traverse, which it no longer has (it isn't an Object3D
      // any more): disconnect it and free the helper's meshes here instead
      tc.disconnect();
      helper.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      busy.current = () => false;
      tcRef.current = null;
      say("");
    };
  }, [camera, gl, scene, proxy, orbit, busy, readout]);

  // put the proxy on the selection and give the gizmo the tool's handles
  useEffect(() => {
    const tc = tcRef.current;
    if (!tc) return;
    for (const c of [...proxy.children]) {
      proxy.remove(c);
      (c as THREE.Line).geometry?.dispose();
    }
    proxy.scale.set(1, 1, 1);
    const chosen = items.filter((i) => sel.includes(i.id) && !i.hidden);
    if (!chosen.length) {
      tc.detach();
      proxy.visible = false;
      return;
    }
    proxy.visible = true;
    const single = chosen.length === 1;
    const cx = chosen.reduce((s, i) => s + i.x, 0) / chosen.length;
    const cy = chosen.reduce((s, i) => s + i.y, 0) / chosen.length;
    proxy.position.set(single ? chosen[0].x : cx, 0, single ? chosen[0].y : cy);
    proxy.rotation.set(0, single ? -rad(chosen[0].rot) : 0, 0);
    for (const it of chosen) {
      const line = outline(it.w, it.h, it.locked);
      if (!single) {
        line.position.set(it.x - cx, 0, it.y - cy);
        line.rotation.y = -rad(it.rot);
      }
      proxy.add(line);
    }
    // locked items show their outline but get no handles; resizing is one item at a time
    const usable = chosen.every((i) => !i.locked) && (tool === "move" || tool === "rotate" || (tool === "resize" && single));
    if (!usable) {
      tc.detach();
      return;
    }
    tc.attach(proxy);
    tc.setMode(tool === "move" ? "translate" : tool === "rotate" ? "rotate" : "scale");
    tc.setSpace(tool === "move" ? "world" : "local");
    tc.showX = tool !== "rotate";
    tc.showZ = tool !== "rotate";
    tc.showY = tool === "rotate";
  }, [items, sel, tool, proxy]);
  return null;
}

/** Z: drag up or down to zoom; a click zooms in towards that spot, Alt-click zooms out */
function ZoomTool({ orbit, scene }: { orbit: React.MutableRefObject<OrbitControls | null>; scene: Scene3D }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const max = Math.max(scene.w, scene.d) * 3;
    let d: { y: number; moved: boolean } | null = null;
    const target = () => orbit.current?.target ?? new THREE.Vector3(scene.w / 2, 0, scene.d / 2);
    const dolly = (f: number) => {
      const t = target();
      const off = camera.position.clone().sub(t).multiplyScalar(f);
      off.setLength(Math.max(1.5, Math.min(max, off.length())));
      camera.position.copy(t).add(off);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      d = { y: e.clientY, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!d) return;
      const dy = e.clientY - d.y;
      if (Math.abs(dy) > 2) d.moved = true;
      if (d.moved) dolly(Math.exp(dy * 0.006));
      d.y = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (d && !d.moved) {
        // towards the spot on the floor under the pointer
        const r = el.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        if (hit && !e.altKey) target().lerp(hit, 0.35);
        dolly(e.altKey ? 1.5 : 0.65);
      }
      d = null;
    };
    el.style.cursor = "zoom-in";
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.style.cursor = "";
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [camera, gl, orbit, scene.w, scene.d]);
  return null;
}

/** a number or text box that saves on Enter or when it loses focus (Esc puts the old value back) */
function Field({ label, value, onCommit, type = "number", step, disabled }: { label: string; value: string | number; onCommit: (v: string) => void; type?: "number" | "text"; step?: number; disabled?: boolean }) {
  const [v, setV] = useState(String(value));
  useEffect(() => {
    setV(String(value));
  }, [value]);
  const save = () => {
    if (v !== String(value)) onCommit(v);
  };
  return (
    <label className="grid min-w-0 gap-0.5 text-xs text-ink-2">
      {label}
      <input type={type} value={v} step={step} disabled={disabled} className="min-w-0 rounded-sm border border-line bg-paper px-2 py-1 text-sm text-ink"
        onChange={(e) => setV(e.target.value)} onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setV(String(value));
            e.stopPropagation();
          }
        }} />
    </label>
  );
}

/** what's selected in 3D: its name, size, turn and seats, lock, duplicate and delete */
function SelectionPanel({ items, room, onPatch, onRotateBy, onDuplicate, onRemove, onDone }: {
  items: LayoutItem[];
  room: { w: number; h: number };
  onPatch: (id: string, fn: (it: LayoutItem) => LayoutItem) => void;
  onRotateBy: (by: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  const one = items.length === 1 ? items[0] : null;
  const num = (s: string) => (s.trim() !== "" && Number.isFinite(Number(s)) ? Number(s) : null);
  const round = one ? !!KINDS[one.kind].round : false;
  return (
    <section className="pointer-events-auto absolute right-2 top-2 z-10 grid max-h-[calc(100%-1rem)] w-[min(280px,calc(100%-1rem))] gap-3 overflow-y-auto rounded-lg border border-line bg-card p-3 text-sm text-ink shadow-lg" aria-label="Selected">
      <div className="flex items-center gap-2">
        <strong className="min-w-0 flex-1 truncate font-serif text-lg font-medium">{one ? one.label || KINDS[one.kind].label : `${items.length} selected`}</strong>
        <button type="button" className="link-btn text-xs" onClick={onDone} title="Deselect (Esc)">Done</button>
      </div>
      {one ? (
        <>
          {one.locked && <p className="m-0 text-xs text-stone">Locked: it stays put until you unlock it.</p>}
          <Field label="Name" type="text" value={one.label ?? ""} onCommit={(v) => onPatch(one.id, (i) => ({ ...i, label: v.slice(0, 40) }))} />
          <div className="grid grid-cols-3 gap-2">
            <Field label={round ? "Size (m)" : "Width (m)"} value={one.w} step={0.1} disabled={one.locked}
              onCommit={(v) => { const n = num(v); if (n) onPatch(one.id, (i) => resizeTo(i, n, round ? n : i.h, room)); }} />
            <Field label="Length (m)" value={one.h} step={0.1} disabled={one.locked || round}
              onCommit={(v) => { const n = num(v); if (n) onPatch(one.id, (i) => resizeTo(i, i.w, n, room)); }} />
            <Field label="Turn (°)" value={one.rot} step={15} disabled={one.locked}
              onCommit={(v) => { const n = num(v); if (n !== null) onPatch(one.id, (i) => rotateTo(i, n, room, true)); }} />
          </div>
          {isTable(one) && (
            <div className="flex items-center gap-2 text-xs text-ink-2">
              Seats
              <button type="button" className="btn-ghost btn-sm" aria-label="One seat fewer" onClick={() => onPatch(one.id, (i) => setSeats(i, (i.seats ?? 0) - 1))}>−</button>
              <strong className="tabular-nums text-sm text-ink">{one.seats ?? 0}</strong>
              <button type="button" className="btn-ghost btn-sm" aria-label="One seat more" onClick={() => onPatch(one.id, (i) => setSeats(i, (i.seats ?? 0) + 1))}>+</button>
            </div>
          )}
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input type="checkbox" checked={!!one.locked} onChange={(e) => onPatch(one.id, (i) => { const n = { ...i }; if (e.target.checked) n.locked = true; else delete n.locked; return n; })} />
            Locked in place
          </label>
        </>
      ) : (
        <button type="button" className="btn-ghost btn-sm justify-self-start" onClick={() => onRotateBy(90)}>⟳ Turn 90°</button>
      )}
      <div className="flex flex-wrap items-center gap-2 border-0 border-t border-solid border-line pt-2">
        <button type="button" className="btn-ghost btn-sm" onClick={onDuplicate} title="Duplicate (Ctrl+D)">⧉ Duplicate <kbd className="p3-kbd">Ctrl D</kbd></button>
        <button type="button" className="link-btn link-danger text-xs" onClick={onRemove} title="Delete (Delete key)">Delete <kbd className="p3-kbd">Del</kbd></button>
      </div>
    </section>
  );
}
