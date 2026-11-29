// The floor plan in 3D (WebGL, three.js through @react-three/fiber), as a viewer for planners and families: dressed
// tables (cloths to the floor, chargers, plates, glasses, centrepieces with candles), Chiavari chairs, a draped stage,
// a decorated mandap, a polished floor, draped walls and string lights. Evening or Day light, soft shadows,
// reflections from three's own RoomEnvironment, and on High quality a soft glow round every light (bloom). Camera
// presets glide; Showcase circles the room; Save image renders at twice the size with a caption. Everything is
// instanced, so a big plan stays smooth. Lazy-loaded with three.js; nothing is fetched from outside the site.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { LayoutItem, VenueLayout } from "../../types";
import { buildScene, HEIGHTS, stringLights, type Glow, type Paint, type Part, type Scene3D, type Shape } from "../../lib/layout3d";
import { saveBlob } from "../../lib/files";
import type { Tone } from "./PlanCanvas";
import { usePlanView, type PlanView } from "./planView";

type Mood = PlanView["mood"];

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
  flame: { color: "#ffb347", roughness: 1, emissive: "#ff9a2e", glow: 4 },
  screen: { color: "#1c2b3a", roughness: 0.3, emissive: "#8fb6ff", glow: 1.4 },
};
const TONE_COLOR: Record<Tone, string> = { gold: "#d8b878", ink2: "#6a7f9c", taupe: "#a3ab92", stone: "#c9bfb0", danger: "#c0604a", accent: "#5b9a9b" };
const CUSHION = "#f3ead8";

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

/** renders one frame at a chosen pixel ratio and returns the canvas (set by the scene, used by Save image) */
type Snapshot = (scale: number) => HTMLCanvasElement | null;

export default function Plan3D({ layout, title, seatTone, seatName, full = false }: {
  layout: VenueLayout;
  /** fullscreen: fill the space below the toolbar */
  full?: boolean;
  title: string;
  seatTone?: (it: LayoutItem, seat: number) => Tone | undefined;
  seatName?: (it: LayoutItem, seat: number) => string | undefined;
}) {
  const scene = useMemo(() => buildScene(layout), [layout]);
  const [view, setView] = usePlanView();
  const [preset, setPreset] = useState<Preset>("overview");
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const snapshot = useRef<Snapshot | null>(null);
  const items = useMemo(() => new Map(layout.items.map((i) => [i.id, i])), [layout.items]);
  const ok = useMemo(hasWebGL, []);
  // stable, so hovering a chair (which re-renders for the name tip) doesn't rebuild every chair
  const toneOf = useCallback((c: Scene3D["chairs"][number]) => {
    const it = items.get(c.itemId);
    return it && seatTone ? seatTone(it, c.seat) : undefined;
  }, [items, seatTone]);
  const evening = view.mood === "evening";
  const bg = evening ? "#15110e" : "#d9d2c6";

  if (!ok)
    return (
      <div className="grid h-80 place-items-center rounded-lg border border-line bg-paper-2 p-6 text-center text-sm text-ink-2">
        This browser can't show 3D (WebGL is turned off or not supported). The 2D plan has everything you need.
      </div>
    );

  // twice the size on screen, with the plan's name in a caption strip along the bottom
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
  return (
    <div className={full ? "relative flex h-full min-h-0 flex-col" : "relative"}>
      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="3D views">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => setPreset(p.id)}
            className={`rounded-sm border border-solid px-3 py-1.5 text-sm ${preset === p.id ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink"}`}>
            {p.label}
          </button>
        ))}
        <button type="button" aria-pressed={preset === "showcase"} onClick={() => setPreset(preset === "showcase" ? "free" : "showcase")} title="Slowly circle the room, for showing the family"
          className={`rounded-sm border border-solid px-3 py-1.5 text-sm ${preset === "showcase" ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink"}`}>
          ◎ Showcase
        </button>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="flex overflow-hidden rounded-sm border border-solid border-line" role="group" aria-label="Lighting">
            <button type="button" aria-pressed={evening} className={seg(evening)} onClick={() => setView({ mood: "evening" })}>Evening</button>
            <button type="button" aria-pressed={!evening} className={seg(!evening)} onClick={() => setView({ mood: "day" })}>Day</button>
          </span>
          <span className="flex overflow-hidden rounded-sm border border-solid border-line" role="group" aria-label="Quality">
            <button type="button" aria-pressed={view.quality === "high"} className={seg(view.quality === "high")} onClick={() => setView({ quality: "high" })} title="Soft glow round the lights; best on a laptop">High</button>
            <button type="button" aria-pressed={view.quality === "standard"} className={seg(view.quality === "standard")} onClick={() => setView({ quality: "standard" })} title="Faster on phones and older computers">Standard</button>
          </span>
          <button type="button" aria-pressed={view.labels} className={`rounded-sm border border-solid px-3 py-1.5 text-sm ${view.labels ? "border-gold bg-gold-soft text-ink" : "border-line bg-card text-ink-2"}`} onClick={() => setView({ labels: !view.labels })}>Labels</button>
          <button type="button" className="btn-ghost btn-sm" disabled={saving} onClick={save}>{saving ? "Saving…" : "⤓ Save image"}</button>
        </span>
      </div>
      <div className={`relative ${full ? "min-h-[320px] flex-1" : "h-[min(72vh,640px)] min-h-[320px]"} overflow-hidden rounded-lg border border-line`} style={{ background: bg, touchAction: "none" }}
        onPointerLeave={() => setTip(null)}>
        <Canvas shadows={{ type: THREE.PCFSoftShadowMap }} dpr={[1, 2]} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ fov: 45, near: 0.1, far: 1000 }}
          onCreated={({ gl: r }) => {
            r.toneMapping = THREE.ACESFilmicToneMapping;
            r.toneMappingExposure = 1;
            r.outputColorSpace = THREE.SRGBColorSpace;
          }}>
          <color attach="background" args={[bg]} />
          <fog attach="fog" args={[bg, Math.max(scene.w, scene.d) * 1.6, Math.max(scene.w, scene.d) * 4]} />
          <Environment mood={view.mood} />
          <Lights scene={scene} mood={view.mood} />
          <Room scene={scene} mood={view.mood} />
          <Parts parts={scene.parts} />
          <Glows glows={scene.glows} mood={view.mood} />
          <Chairs scene={scene} tone={toneOf} onHover={seatName ? (i, e) => {
            const c = scene.chairs[i];
            const it = items.get(c.itemId);
            const name = it ? seatName(it, c.seat) : undefined;
            setTip(name ? { text: name, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY } : null);
          } : undefined} />
          {view.labels && <Labels scene={scene} />}
          <Camera scene={scene} preset={preset} onInteract={() => setPreset((p) => (p === "showcase" ? "free" : p))} />
          {/* the glow only matters in evening light; in daylight it would bloom every bright surface */}
          {view.quality === "high" && evening ? <Bloom snapshot={snapshot} /> : <PlainSnapshot snapshot={snapshot} />}
        </Canvas>
        {tip && <div className="pointer-events-none absolute z-10 whitespace-nowrap rounded-sm bg-espresso px-2 py-1 text-xs text-on-espresso" style={{ left: tip.x + 12, top: tip.y - 28 }}>{tip.text}</div>}
        <p className="pointer-events-none absolute bottom-2 left-3 m-0 text-xs" style={{ color: evening ? "#cfc5b6" : "#4a4038" }}>
          {preset === "walk" ? "Drag to look around · W A S D or arrow keys to walk" : preset === "showcase" ? "Showcase: touch or drag to take over" : "Drag to orbit · right-drag to pan · scroll or pinch to zoom"}
        </p>
      </div>
    </div>
  );
}

/** three's own studio lighting as an environment map, so gold, glass and the dance floor reflect */
function Environment({ mood }: { mood: Mood }) {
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
    (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = mood === "evening" ? 0.18 : 0.45;
  }, [scene, mood]);
  return null;
}

/** the lights that matter most: the stage, the mandap's fire and lamps, the bars, then candles nearest the focus */
function pickLights(glows: Glow[], focus: { x: number; z: number }, max: number): Glow[] {
  const rank = { uplight: 0, flame: 1, spot: 2, candle: 3 } as const;
  return [...glows].sort((a, b) => rank[a.kind] - rank[b.kind] || Math.hypot(a.x - focus.x, a.z - focus.z) - Math.hypot(b.x - focus.x, b.z - focus.z)).slice(0, max);
}

function Lights({ scene, mood }: { scene: Scene3D; mood: Mood }) {
  const size = Math.max(scene.w, scene.d);
  const light = useRef<THREE.DirectionalLight>(null);
  const evening = mood === "evening";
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
  const points = useMemo(() => (evening ? pickLights(scene.glows, scene.focus, 10) : []), [evening, scene.glows, scene.focus]);
  return (
    <>
      <hemisphereLight args={[evening ? "#ffd9a8" : "#fff8ec", evening ? "#2a1d14" : "#8d7e6a", evening ? 0.22 : 0.65]} />
      <directionalLight ref={light} position={[scene.w * 0.35, size * 1.2, scene.d * 0.25]} intensity={evening ? 0.55 : 1.5} color={evening ? "#ffe2b8" : "#fffaf0"} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} />
      {evening && (
        <>
          {/* warm light from the string lights overhead */}
          <pointLight position={[scene.w * 0.25, HEIGHTS.room - 0.6, scene.d / 2]} intensity={7} distance={size} decay={1.2} color="#ffcf8a" />
          <pointLight position={[scene.w * 0.75, HEIGHTS.room - 0.6, scene.d / 2]} intensity={7} distance={size} decay={1.2} color="#ffcf8a" />
          {points.map((g, i) => (
            <pointLight key={i} position={[g.x, g.y + (g.kind === "uplight" ? 0.4 : 0.15), g.z]} intensity={g.kind === "candle" ? 0.35 : g.kind === "uplight" ? 2.5 : 1.6} distance={g.reach * 2.2} decay={2}
              color={g.kind === "uplight" ? "#ffb36b" : g.kind === "spot" ? "#fff0d6" : "#ffab4a"} />
          ))}
        </>
      )}
    </>
  );
}

/** a canvas texture drawn once: polished stone tiles for the floor, soft pleats for the drapes */
function useCanvasTexture(draw: (g: CanvasRenderingContext2D, n: number) => void, repeat: [number, number], deps: unknown[]) {
  return useMemo(() => {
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
}

function Room({ scene, mood }: { scene: Scene3D; mood: Mood }) {
  const floor = useCanvasTexture((g, n) => {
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
  }, [scene.w, scene.d], [scene.w, scene.d]);
  const drape = useCanvasTexture((g, n) => {
    const grad = g.createLinearGradient(0, 0, n, 0);
    for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, i % 2 ? "#efe6d6" : "#fffaf1");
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
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[scene.w / 2, -0.02, scene.d / 2]} receiveShadow>
        <planeGeometry args={[scene.w * 4, scene.d * 4]} />
        <meshStandardMaterial color={mood === "evening" ? "#1f1915" : "#b7aa96"} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[scene.w / 2, 0, scene.d / 2]} receiveShadow>
        <planeGeometry args={[scene.w, scene.d]} />
        <meshStandardMaterial map={floor} roughness={0.32} metalness={0.05} envMapIntensity={0.7} />
      </mesh>
      {walls.map(([x, z, len, turn], i) => <Wall key={i} x={x} z={z} len={len} turn={turn} drape={drape} mood={mood} />)}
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
      <StringLights scene={scene} mood={mood} />
    </group>
  );
}

/** one draped wall, facing into the room (its own copy of the drape, pleated to its length) */
function Wall({ x, z, len, turn, drape, mood }: { x: number; z: number; len: number; turn: number; drape: THREE.Texture; mood: Mood }) {
  const map = useMemo(() => {
    const t = drape.clone();
    t.repeat.set(Math.max(1, len / 1.2), 1);
    t.needsUpdate = true;
    return t;
  }, [drape, len]);
  return (
    <mesh position={[x, HEIGHTS.room / 2, z]} rotation-y={turn} receiveShadow>
      <planeGeometry args={[len, HEIGHTS.room]} />
      <meshStandardMaterial map={map} roughness={1} side={THREE.FrontSide} color={mood === "evening" ? "#f4e2c8" : "#ffffff"} />
    </mesh>
  );
}

const BULB = new THREE.SphereGeometry(0.035, 10, 8);
function StringLights({ scene, mood }: { scene: Scene3D; mood: Mood }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bulbs = useMemo(() => stringLights(scene.w, scene.d), [scene.w, scene.d]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    bulbs.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [bulbs]);
  const evening = mood === "evening";
  return (
    <instancedMesh ref={ref} args={[BULB, undefined, bulbs.length]}>
      <meshStandardMaterial color={evening ? "#ffe2a6" : "#f4efe4"} emissive="#ffc46b" emissiveIntensity={evening ? 3 : 0.2} toneMapped={!evening} />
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
function Parts({ parts }: { parts: Part[] }) {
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
      {groups.map(([k, list]) => <InstancedParts key={k} list={list} />)}
      {dance.map((p, i) => <DanceFloor key={i} p={p} />)}
    </>
  );
}

function InstancedParts({ list }: { list: Part[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shape = list[0].shape;
  const paint = PAINT[list[0].paint];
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
    <instancedMesh ref={ref} args={[GEOMETRY[shape], undefined, list.length]} castShadow={!tiny && paint.opacity === undefined} receiveShadow>
      <meshStandardMaterial color={paint.color} roughness={paint.roughness} metalness={paint.metalness ?? 0}
        {...(paint.emissive ? { emissive: paint.emissive, emissiveIntensity: paint.glow ?? 1, toneMapped: false } : {})}
        {...(paint.opacity !== undefined ? { transparent: true, opacity: paint.opacity, depthWrite: false } : {})}
        side={shape === "skirt" ? THREE.DoubleSide : THREE.FrontSide} />
    </instancedMesh>
  );
}

function DanceFloor({ p }: { p: Part }) {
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
  return (
    <mesh position={[p.x, p.y, p.z]} rotation-y={p.rotY} receiveShadow>
      <boxGeometry args={[p.w, p.h, p.d]} />
      <meshStandardMaterial map={tex} roughness={0.08} metalness={0.15} envMapIntensity={1.4} />
    </mesh>
  );
}

const FLAME = new THREE.SphereGeometry(1, 12, 10);
/** the visible flames and light heads; they glow under the bloom */
function Glows({ glows, mood }: { glows: Glow[]; mood: Mood }) {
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
  const evening = mood === "evening";
  return (
    <instancedMesh ref={ref} args={[FLAME, undefined, glows.length]}>
      <meshStandardMaterial color="#ffd089" emissive="#ffa23a" emissiveIntensity={evening ? 4 : 1.2} toneMapped={false} />
    </instancedMesh>
  );
}

// a Chiavari chair: a gold frame with a ladder back and slim legs, and a cushion in the seat's colour
const CUSH = new THREE.BoxGeometry(0.4, 0.05, 0.38);
const FRAME = new THREE.BoxGeometry(0.44, 0.03, 0.42);
const POST = new THREE.CylinderGeometry(0.014, 0.016, 0.5, 8);
const RAIL = new THREE.BoxGeometry(0.38, 0.022, 0.022);
const LEG = new THREE.CylinderGeometry(0.014, 0.018, HEIGHTS.chairSeat, 8);

function Chairs({ scene, tone, onHover }: { scene: Scene3D; tone: (c: Scene3D["chairs"][number]) => Tone | undefined; onHover?: (i: number, e: ThreeEvent<PointerEvent>) => void }) {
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
    scene.chairs.forEach((c, i) => {
      base.compose(new THREE.Vector3(c.x, 0, c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rotY), one);
      frame.current!.setMatrixAt(i, m.multiplyMatrices(base, off.makeTranslation(0, S - 0.015, 0)));
      cushion.current!.setMatrixAt(i, m.multiplyMatrices(base, off.makeTranslation(0, S + 0.025, 0.01)));
      [-0.19, 0.19].forEach((lx, k) => posts.current!.setMatrixAt(i * 2 + k, m.multiplyMatrices(base, off.makeTranslation(lx, S + 0.25, -0.2))));
      [0.12, 0.24, 0.36, 0.48].forEach((y, k) => rails.current!.setMatrixAt(i * 4 + k, m.multiplyMatrices(base, off.makeTranslation(0, S + y, -0.2))));
      [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(([lx, lz], k) =>
        legs.current!.setMatrixAt(i * 4 + k, m.multiplyMatrices(base, off.makeTranslation(lx, S / 2, lz))));
      const t = tone(c);
      cushion.current!.setColorAt(i, col.set(t ? TONE_COLOR[t] : CUSHION));
    });
    for (const mesh of [cushion.current, frame.current, posts.current, rails.current, legs.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    if (cushion.current.instanceColor) cushion.current.instanceColor.needsUpdate = true;
  }, [scene.chairs, tone, n]);
  if (!n) return null;
  const gold = <meshStandardMaterial color="#d4b36f" roughness={0.3} metalness={0.85} />;
  return (
    <>
      <instancedMesh ref={cushion} args={[CUSH, undefined, n]} castShadow receiveShadow
        onPointerMove={onHover ? (e) => { e.stopPropagation(); if (e.instanceId !== undefined) onHover(e.instanceId, e); } : undefined}>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={frame} args={[FRAME, undefined, n]} castShadow>{gold}</instancedMesh>
      <instancedMesh ref={posts} args={[POST, undefined, n * 2]} castShadow>{gold}</instancedMesh>
      <instancedMesh ref={rails} args={[RAIL, undefined, n * 4]} castShadow>{gold}</instancedMesh>
      <instancedMesh ref={legs} args={[LEG, undefined, n * 4]} castShadow>{gold}</instancedMesh>
    </>
  );
}

/** table numbers and zone names as sprites drawn on a canvas (no font downloads) */
function Labels({ scene }: { scene: Scene3D }) {
  const sprites = useMemo(
    () =>
      scene.labels.map((l) => {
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
        const h = l.badge ? 0.5 : 0.55;
        return { l, t, scale: [(w / 96) * h, h, 1] as [number, number, number] };
      }),
    [scene.labels],
  );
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

/** orbit controls that glide to each preset, a slow showcase orbit, or a first-person walk */
function Camera({ scene, preset, onInteract }: { scene: Scene3D; preset: Preset; onInteract: () => void }) {
  const { camera, gl } = useThree();
  const orbit = useRef<OrbitControls | null>(null);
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
    c.enabled = preset !== "walk";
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
    const views: Record<string, [number, number, number, number, number, number]> = {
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
  }, [preset, camera, scene]);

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
        g.t = Math.min(1, g.t + dt / 0.8);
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
