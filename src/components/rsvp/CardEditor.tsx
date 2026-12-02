// The RSVP Maker's card editor: a Canva-style, full-screen editor for a freeform invitation card. Templates, text
// (with {couple}, {date}… tokens), ornaments, shapes and photos; drag, resize, rotate with snapping; layers, undo,
// keyboard shortcuts; PNG/PDF download and the planner's own templates. The card is drawn by the same CardSvg the guest
// sees; the selection frame, handles and guides are HTML over it. Changes are saved on gesture end and after typing,
// never on every move.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import type { Brand, CardCrop, CardEl, InviteCard } from "../../types";
import {
  CARD_FONTS, CARD_MASKS, CARD_ORNAMENTS, CARD_PALETTES, CARD_SHAPES, CARD_SWATCHES, groupEls, panCrop, photoMask, photoRect, recolourCard, withGroups, type CardPalette, TEMPLATE_GROUPS, TEMPLATES, alignEls, angleTo, cardImages, cleanCard, copyCard, duplicateEls, elBounds, imageEl,
  keepsAspect, moveEl, newCard, ornEl, reorderEls, resizeEl, shapeEl, textEl, type AlignTo, type Edge, type TokenValues,
} from "../../lib/inviteCard";
import { snapGuides, type Box, type Guide } from "../../lib/layout";
import CardSvg, { outlinePath, textLayout } from "./CardSvg";
import { ORN_VIEW, ornamentArt } from "./cardOrnaments";
import { addCardImage, useCardImages } from "../../state/cardImages";
import { readTemplates, removeTemplate, saveTemplate } from "../../state/cardTemplates";

type Tab = "templates" | "text" | "elements" | "photos" | "background" | "layers";
const TABS: { id: Tab; label: string }[] = [
  { id: "templates", label: "Templates" },
  { id: "text", label: "Text" },
  { id: "elements", label: "Elements" },
  { id: "photos", label: "Photos" },
  { id: "background", label: "Background" },
  { id: "layers", label: "Layers" },
];
/** the colours an ornament starts in: gold, with a flame, marigolds or a peacock's teal where it suits */
const ornColours = (o: string): { color: string; color2: string } =>
  o === "lamp" ? { color: "#b79a68", color2: "#ffb347" }
  : o === "toran" ? { color: "#e8891c", color2: "#4f7a3a" }
  : o === "peacock" ? { color: "#1f6f78", color2: "#d9b56a" }
  : o === "lotus" ? { color: "#c76b86", color2: "#f6d9e0" }
  : { color: "#b79a68", color2: "#e9dcc3" };
const EDGES: Edge[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

type Gesture =
  | { kind: "move"; ids: string[]; sx: number; sy: number; before: InviteCard; moved: boolean }
  | { kind: "resize"; id: string; edge: Edge; sx: number; sy: number; before: InviteCard }
  | { kind: "rotate"; id: string; before: InviteCard }
  | { kind: "box"; sx: number; sy: number; keep: string[] }
  | { kind: "crop"; id: string; sx: number; sy: number; start: CardCrop; before: InviteCard; moved: boolean };

/** a photo's natural proportions, measured from its URL */
const measure = (url: string) =>
  new Promise<{ w: number; h: number }>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => fail(new Error("That photo couldn't be read."));
    img.src = url;
  });

const elLabel = (e: CardEl) =>
  e.t === "text" ? (e.text.split("\n")[0] || "Text").slice(0, 28) : e.t === "image" ? "Photo" : e.t === "orn" ? CARD_ORNAMENTS.find((o) => o.id === e.orn)?.label ?? "Ornament" : CARD_SHAPES.find((s) => s.id === e.shape)?.label ?? "Shape";

export default function CardEditor({ initial, tokens, name, brand, onSave, onRemove, onClose }: {
  initial?: InviteCard;
  tokens: TokenValues;
  /** used in file names */
  name: string;
  brand: Brand;
  onSave: (card: InviteCard) => void;
  /** stop using a card (back to the drawn design) */
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [card, setCard] = useState<InviteCard>(() => (initial && cleanCard(initial)) || TEMPLATES[0].card());
  const [past, setPast] = useState<InviteCard[]>([]);
  const [future, setFuture] = useState<InviteCard[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [box, setBox] = useState<Box | null>(null);
  const [tab, setTab] = useState<Tab>(initial ? "text" : "templates");
  const [preview, setPreview] = useState(false);
  const [fitScale, setFitScale] = useState(0.4);
  const [zoom, setZoom] = useState(1);
  const scale = fitScale * zoom;
  const [cropId, setCropId] = useState<string | null>(null);
  // phones: the rail's panel and the inspector open as bottom sheets
  const [railOpen, setRailOpen] = useState(false);
  const [inspOpen, setInspOpen] = useState(true);
  const pinch = useRef<{ pts: Map<number, { x: number; y: number }>; d0: number; z0: number } | null>(null);
  const [note, setNote] = useState("");
  const [mine, setMine] = useState(readTemplates);
  const [added, setAdded] = useState<Record<string, string>>({});
  const stage = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const latest = useRef(card);
  latest.current = card;
  const selRef = useRef(sel);
  selRef.current = sel;
  const editBefore = useRef<InviteCard | null>(null);
  const clipboard = useRef<CardEl[]>([]);
  const saveTimer = useRef<number | undefined>(undefined);
  const stored = useCardImages(cardImages(card));
  const images = useMemo(() => ({ ...stored, ...added }), [stored, added]);

  // ---------- saving and history ----------
  // the history in refs as well, so two quick Ctrl+Z presses before a re-render each undo a step
  const pastRef = useRef(past);
  pastRef.current = past;
  const futureRef = useRef(future);
  futureRef.current = future;
  /** something was changed since the editor opened: only then is the card saved (opening and closing changes nothing) */
  const edited = useRef(false);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const persist = (next: InviteCard) => {
    edited.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = undefined;
      onSaveRef.current(next);
    }, 350);
  };
  const commit = (next: InviteCard, before: InviteCard = latest.current) => {
    setPast((p) => [...p.slice(-79), before]);
    setFuture([]);
    setCard(next);
    latest.current = next;
    persist(next);
  };
  const undo = () => {
    const p = pastRef.current;
    if (!p.length) return;
    const prev = p[p.length - 1];
    pastRef.current = p.slice(0, -1);
    futureRef.current = [latest.current, ...futureRef.current];
    setPast(pastRef.current);
    setFuture(futureRef.current);
    latest.current = prev;
    setCard(prev);
    persist(prev);
  };
  const redo = () => {
    const f = futureRef.current;
    if (!f.length) return;
    const [next, ...rest] = f;
    futureRef.current = rest;
    pastRef.current = [...pastRef.current, latest.current];
    setFuture(rest);
    setPast(pastRef.current);
    latest.current = next;
    setCard(next);
    persist(next);
  };
  const close = () => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    if (edited.current) onSave(latest.current);
    onClose();
  };
  // closed some other way (the page changed, browser back): keep what was typed or still waiting to save
  useEffect(
    () => () => {
      if (saveTimer.current === undefined && !edited.current) return;
      window.clearTimeout(saveTimer.current);
      if (edited.current) onSaveRef.current(latest.current);
    },
    [],
  );
  /** a change while a gesture runs: drawn now, kept out of history and not saved until the gesture ends */
  const live = (next: InviteCard) => {
    edited.current = true;
    latest.current = next;
    setCard(next);
  };
  const setEls = (fn: (els: CardEl[]) => CardEl[]) => commit({ ...latest.current, els: fn(latest.current.els) });
  const patch = (ids: string[], fn: (e: CardEl) => CardEl) => setEls((els) => els.map((e) => (ids.includes(e.id) ? fn(e) : e)));
  const add = (el: CardEl) => {
    setEls((els) => [...els, el]);
    setSel([el.id]);
  };

  // text boxes take their height from their lines, so the frame and snapping fit the words
  useEffect(() => {
    const els = card.els.map((e) => {
      if (e.t !== "text") return e;
      const h = Math.max(10, Math.round(textLayout(e, tokens).height));
      return Math.abs(h - e.h) > 0.5 ? { ...e, h } : e;
    });
    if (els.some((e, i) => e !== card.els[i])) {
      const next = { ...card, els };
      setCard(next);
      latest.current = next;
      // measuring alone (other fonts on this device) isn't a change worth sending: save only once something was edited
      if (edited.current) persist(next);
    }
  });

  // fit the card to the space
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setFitScale(Math.max(0.12, Math.min((el.clientWidth - 32) / card.w, (el.clientHeight - 32) / card.h)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [card.w, card.h]);

  // ---------- pointer gestures ----------
  const toCard = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };

  const onElDown = (id: string, e: RPointerEvent<SVGGElement>) => {
    if (preview || e.button !== 0) return;
    e.stopPropagation();
    if (editing) stopEditing();
    const el = latest.current.els.find((x) => x.id === id);
    if (!el) return;
    if (cropId) {
      // adjusting a photo: a press on it moves the photo inside its frame; anywhere else finishes
      if (id === cropId && el.t === "image") {
        const p = toCard(e);
        gesture.current = { kind: "crop", id, sx: p.x, sy: p.y, start: el.crop ?? { x: 0.5, y: 0.5, zoom: 1 }, before: latest.current, moved: false };
        return;
      }
      setCropId(null);
    }
    // a click picks the whole group; Alt picks one member
    const pick = e.altKey ? [id] : withGroups(latest.current.els, [id]);
    let next = sel;
    if (e.shiftKey) next = sel.includes(id) ? sel.filter((s) => !pick.includes(s)) : [...new Set([...sel, ...pick])];
    else if (!sel.includes(id) || e.altKey) next = pick;
    setInspOpen(true);
    setSel(next);
    const ids = next.filter((s) => !latest.current.els.find((x) => x.id === s)?.locked);
    if (!ids.includes(id) || el.locked) return;
    const p = toCard(e);
    gesture.current = { kind: "move", ids, sx: p.x, sy: p.y, before: latest.current, moved: false };
  };

  const onStageDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (preview || e.button !== 0) return;
    if (editing) {
      stopEditing();
      return;
    }
    if (cropId) {
      setCropId(null);
      return;
    }
    const p = toCard(e);
    gesture.current = { kind: "box", sx: p.x, sy: p.y, keep: e.shiftKey ? sel : [] };
    if (!e.shiftKey) setSel([]);
  };

  const onHandleDown = (e: RPointerEvent<HTMLElement>, id: string, edge: Edge | "rotate") => {
    e.stopPropagation();
    e.preventDefault();
    const p = toCard(e);
    gesture.current = edge === "rotate" ? { kind: "rotate", id, before: latest.current } : { kind: "resize", id, edge, sx: p.x, sy: p.y, before: latest.current };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || !stage.current) return;
      const p = toCard(e);
      const base = g.kind === "box" ? latest.current : g.before;
      if (g.kind === "box") {
        setBox({ x0: Math.min(g.sx, p.x), y0: Math.min(g.sy, p.y), x1: Math.max(g.sx, p.x), y1: Math.max(g.sy, p.y) });
        return;
      }
      if (g.kind === "crop") {
        const orig = g.before.els.find((x) => x.id === g.id);
        if (!orig || orig.t !== "image") return;
        g.moved = true;
        const crop = panCrop(orig, g.start, p.x - g.sx, p.y - g.sy);
        live({ ...g.before, els: g.before.els.map((x) => (x.id === g.id ? { ...orig, crop } : x)) });
        return;
      }
      if (g.kind === "move") {
        const dx = p.x - g.sx;
        const dy = p.y - g.sy;
        if (!g.moved && Math.hypot(dx, dy) * scale < 3) return;
        g.moved = true;
        let moved = base.els.filter((x) => g.ids.includes(x.id)).map((x) => moveEl(x, dx, dy, base));
        let gs: Guide[] = [];
        if (!e.altKey && moved.length) {
          const bs = moved.map(elBounds);
          const mb = { x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) };
          const others = [...base.els.filter((x) => !g.ids.includes(x.id) && !x.hidden).map(elBounds), { x0: 0, y0: 0, x1: base.w, y1: base.h }];
          const s = snapGuides(mb, others, 6 / scale);
          moved = moved.map((x) => ({ ...x, x: x.x + s.dx, y: x.y + s.dy }));
          gs = s.guides;
        }
        setGuides(gs);
        live({ ...base, els: base.els.map((x) => moved.find((m) => m.id === x.id) ?? x) });
        return;
      }
      const orig = base.els.find((x) => x.id === g.id);
      if (!orig) return;
      let next: CardEl;
      if (g.kind === "rotate") next = { ...orig, rot: angleTo(orig, p.x, p.y, e.shiftKey) };
      else if (orig.t === "text" && g.edge.length === 2) {
        // a corner scales the words; a side changes how wide the lines run
        const r = resizeEl(orig, g.edge, p.x - g.sx, p.y - g.sy, true);
        const k = r.w / orig.w;
        next = { ...r, size: Math.max(8, Math.min(400, Math.round(orig.size * k))) };
      } else next = resizeEl(orig, g.edge, p.x - g.sx, p.y - g.sy, keepsAspect(orig) !== e.shiftKey);
      live({ ...base, els: base.els.map((x) => (x.id === g.id ? next : x)) });
    };
    const up = () => {
      const g = gesture.current;
      gesture.current = null;
      setGuides([]);
      if (!g) return;
      if (g.kind === "box") {
        setBox((b) => {
          if (b && (b.x1 - b.x0) * scale > 4) {
            const hit = latest.current.els.filter((x) => {
              if (x.hidden) return false;
              const xb = elBounds(x);
              return xb.x0 < b.x1 && xb.x1 > b.x0 && xb.y0 < b.y1 && xb.y1 > b.y0;
            });
            setSel(withGroups(latest.current.els, [...new Set([...g.keep, ...hit.map((x) => x.id)])]));
          }
          return null;
        });
        return;
      }
      if ((g.kind === "move" || g.kind === "crop") && !g.moved) return;
      commit(latest.current, g.before);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  });

  const startEditing = (id: string) => {
    const el = latest.current.els.find((x) => x.id === id);
    if (!el || el.t !== "text" || el.locked) return;
    editBefore.current = latest.current;
    setSel([id]);
    setEditing(id);
  };
  const stopEditing = () => {
    if (!editing) return;
    setEditing(null);
    if (editBefore.current && editBefore.current !== latest.current) commit(latest.current, editBefore.current);
    editBefore.current = null;
  };
  const onDoubleClick = (e: React.MouseEvent) => {
    const g = (e.target as Element).closest("[data-id]");
    if (!g) return;
    const id = g.getAttribute("data-id")!;
    if (latest.current.els.find((x) => x.id === id)?.t === "image") void startCrop(id);
    else startEditing(id);
  };
  /** adjust a photo inside its frame; an older photo gets its proportions measured first */
  const startCrop = async (id: string) => {
    const el = latest.current.els.find((x) => x.id === id);
    if (!el || el.t !== "image" || el.locked) return;
    setSel([id]);
    if (!el.ar) {
      const url = images[el.src];
      if (!url) return setNote("This photo isn't on this device, so it can't be adjusted here.");
      try {
        const n = await measure(url);
        patch([id], (x) => (x.t === "image" ? { ...x, ar: Math.round((n.w / n.h) * 1000) / 1000 } : x));
      } catch (err) {
        return setNote((err as Error).message);
      }
    }
    setCropId(id);
  };
  const setCrop = (id: string, c: Partial<CardCrop>) =>
    patch([id], (x) => (x.t === "image" ? { ...x, crop: { ...(x.crop ?? { x: 0.5, y: 0.5, zoom: 1 }), ...c } } : x));

  // ---------- keyboard ----------
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (editing || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      const ids = selRef.current;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "g" && ids.length) {
        e.preventDefault();
        if (e.shiftKey) setEls((els) => groupEls(els, ids, false));
        else if (ids.length > 1) setEls((els) => groupEls(els, ids, true));
      } else if (mod && k === "d" && ids.length) {
        e.preventDefault();
        const copies = duplicateEls(latest.current.els.filter((x) => ids.includes(x.id)));
        setEls((els) => [...els, ...copies]);
        setSel(copies.map((c) => c.id));
      } else if (mod && k === "c" && ids.length) {
        clipboard.current = latest.current.els.filter((x) => ids.includes(x.id));
      } else if (mod && k === "v" && clipboard.current.length) {
        e.preventDefault();
        const copies = duplicateEls(clipboard.current);
        setEls((els) => [...els, ...copies]);
        setSel(copies.map((c) => c.id));
      } else if ((k === "delete" || k === "backspace") && ids.length) {
        e.preventDefault();
        setEls((els) => els.filter((x) => !ids.includes(x.id) || x.locked));
        setSel([]);
      } else if (k.startsWith("arrow") && ids.length) {
        e.preventDefault();
        const n = e.shiftKey ? 10 : 1;
        const dx = k === "arrowleft" ? -n : k === "arrowright" ? n : 0;
        const dy = k === "arrowup" ? -n : k === "arrowdown" ? n : 0;
        patch(ids, (x) => (x.locked ? x : moveEl(x, dx, dy, latest.current)));
      } else if (k === "enter" && ids.length === 1) {
        e.preventDefault();
        startEditing(ids[0]);
      } else if (k === "escape") {
        if (cropId) setCropId(null);
        else if (ids.length) setSel([]);
        else close();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // ---------- actions ----------
  const one = sel.length === 1 ? card.els.find((x) => x.id === sel[0]) ?? null : null;
  const applyTemplate = (c: InviteCard) => {
    const had = card.els.length > 0;
    commit(copyCard(c));
    setSel([]);
    if (had) setNote("Template applied. Undo brings your design back.");
  };
  const recolour = (p: CardPalette) => {
    commit(recolourCard(latest.current, p));
    setNote(`Recoloured in ${p.label}. Undo brings the old colours back.`);
  };
  const insertToken = (token: string) => {
    if (one?.t === "text") patch([one.id], (x) => (x.t === "text" ? { ...x, text: `${x.text}${x.text && !x.text.endsWith(" ") ? " " : ""}${token}` } : x));
    else add(textEl(token, { font: "cormorant", size: 48 }));
  };
  const addPhotos = async (files: FileList | null, asBackground = false) => {
    if (!files?.length) return;
    setNote("Adding the photo…");
    try {
      // the selected frame takes the first photo; the rest come in as photos of their own
      let frame = one && !asBackground && (one.t === "shape" && one.shape !== "line" || one.t === "image") ? one : null;
      for (const f of Array.from(files)) {
        const pic = await addCardImage(f);
        setAdded((a) => ({ ...a, [pic.id]: pic.url }));
        const target = frame;
        frame = null;
        if (asBackground) commit({ ...latest.current, bg: { ...latest.current.bg, image: pic.id, imageOpacity: latest.current.bg.imageOpacity ?? 1 } });
        else if (target) {
          // fill the selected frame: the photo takes its place, shape and size
          const mask = target.t === "image" ? target.mask : photoMask(target);
          const img = imageEl(pic.id, pic, { x: target.x, y: target.y, w: target.w, h: target.h, rot: target.rot, mask });
          setEls((els) => els.map((x) => (x.id === target.id ? { ...img, id: target.id } : x)));
        } else add(imageEl(pic.id, pic));
      }
      setNote("");
    } catch (e) {
      setNote((e as Error).message);
    }
  };
  const download = async (kind: "png" | "pdf") => {
    setNote(kind === "png" ? "Making the image…" : "Making the PDF…");
    try {
      const m = await import("../../lib/exportCard");
      const file = `Invitation_${name.replace(/[^\w-]+/g, "_") || "card"}`;
      if (kind === "png") await m.downloadCardPng(latest.current, tokens, images, file);
      else await m.downloadCardPdf(latest.current, tokens, images, file, brand);
      setNote("");
    } catch (e) {
      setNote((e as Error).message || "That didn't work. Try again.");
    }
  };
  const saveAsTemplate = () => {
    const label = window.prompt("Name this template", "My invitation");
    if (label === null) return;
    setNote(saveTemplate(label, latest.current) ? "Saved to My templates on this device." : "This browser wouldn't save the template.");
    setMine(readTemplates());
  };

  const shown = editing ? { ...card, els: card.els.map((x) => (x.id === editing ? { ...x, hidden: true } : x)) } : card;
  const editEl = editing ? card.els.find((x) => x.id === editing) : undefined;

  return (
    <div className={`ce${railOpen ? " rail-open" : ""}${inspOpen ? "" : " insp-closed"}`} role="dialog" aria-modal="true" aria-label="Invitation card editor">
      <header className="ce-bar">
        <strong className="ce-title">Invitation card</strong>
        <div className="ce-bar-group">
          <button type="button" className="btn-ghost btn-sm" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)">↶ Undo</button>
          <button type="button" className="btn-ghost btn-sm" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)">↷ Redo</button>
        </div>
        <div className="ce-bar-group ce-zoom" role="group" aria-label="Zoom">
          <button type="button" className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))} aria-label="Zoom out">−</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setZoom(1)} title="Fit the card">{Math.round(zoom * 100)}%</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))} aria-label="Zoom in">+</button>
        </div>
        <div className="ce-bar-group ml-auto">
          <button type="button" className={`btn-ghost btn-sm${preview ? " is-on" : ""}`} aria-pressed={preview} onClick={() => { setPreview(!preview); setSel([]); }}>{preview ? "Back to editing" : "Preview"}</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => void download("png")}>⤓ PNG</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => void download("pdf")}>⤓ PDF</button>
          <button type="button" className="btn-ghost btn-sm" onClick={saveAsTemplate}>Save as template</button>
          <button type="button" className="btn-primary btn-sm" onClick={close}>Done</button>
        </div>
      </header>
      {note && <p className="ce-note" role="status">{note}</p>}
      {cropId && <p className="ce-note ce-cropnote" role="status">Drag the photo to choose what shows in the frame; use Zoom on the right. <button type="button" className="link-btn" onClick={() => setCropId(null)}>Done</button></p>}

      <div className="ce-body">
        {!preview && (
          <aside className="ce-rail" aria-label="Add to the card">
            <div className="ce-tabs" role="tablist">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "is-on" : ""}
                  onClick={() => { setRailOpen(tab === t.id ? !railOpen : true); setTab(t.id); }}>{t.label}</button>
              ))}
            </div>
            <div className="ce-panel">
              {tab === "templates" && (
                <>
                  <p className="ce-hint">Start from a design; everything on it can be changed.</p>
                  <h3 className="ce-h">Recolour this card</h3>
                  <Palettes onPick={recolour} />
                  {TEMPLATE_GROUPS.map((g, gi) => (
                    <section key={g.id} className="ce-stack" aria-label={g.label}>
                      <h3 className="ce-h">{g.label}</h3>
                      <div className="ce-thumbs">
                        {TEMPLATES.filter((t) => t.group === g.id).map((t) => (
                          <button key={t.id} type="button" onClick={() => applyTemplate(t.card())} title={t.label}>
                            <CardSvg card={t.card()} tokens={tokens} images={{}} className="ce-thumb" label={t.label} />
                            <span>{t.label}</span>
                          </button>
                        ))}
                        {gi === 0 && (
                          <button type="button" onClick={() => applyTemplate(newCard())} title="Blank card">
                            <span className="ce-thumb ce-blank" aria-hidden="true" />
                            <span>Blank</span>
                          </button>
                        )}
                      </div>
                    </section>
                  ))}
                  {mine.length > 0 && (
                    <>
                      <h3 className="ce-h">My templates</h3>
                      <div className="ce-thumbs">
                        {mine.map((t) => (
                          <div key={t.id} className="ce-mine">
                            <button type="button" onClick={() => applyTemplate(t.card)} title={t.label}>
                              <CardSvg card={t.card} tokens={tokens} images={images} className="ce-thumb" label={t.label} />
                              <span>{t.label}</span>
                            </button>
                            <button type="button" className="ce-x" aria-label={`Delete template ${t.label}`} onClick={() => { removeTemplate(t.id); setMine(readTemplates()); }}>×</button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {tab === "text" && (
                <div className="ce-stack">
                  <button type="button" className="ce-add" style={{ fontFamily: '"Playfair Display", serif', fontSize: 22 }} onClick={() => add(textEl("Add a heading", { font: "playfair", size: 72, color: "#1d1915", h: 90 }))}>Add a heading</button>
                  <button type="button" className="ce-add" style={{ fontFamily: '"Pinyon Script", cursive', fontSize: 26 }} onClick={() => add(textEl("{couple}", { font: "pinyon", size: 110, color: "#8a6a2f", weight: 400, w: 900, h: 140 }))}>The couple's names</button>
                  <button type="button" className="ce-add" onClick={() => add(textEl("Your message to your guests", { font: "cormorant", size: 40, h: 60 }))}>Add body text</button>
                  <button type="button" className="ce-add" style={{ fontFamily: "Cinzel, serif", letterSpacing: 2 }} onClick={() => add(textEl("{date}", { font: "cinzel", size: 34, spacing: 4, h: 50 }))}>A detail line</button>
                  <h3 className="ce-h">Fill in for you</h3>
                  <p className="ce-hint">These fill themselves in: each guest's link shows their own name, and a line with nothing to fill is left out.</p>
                  <div className="ce-chips">
                    {[["{couple}", "Couple"], ["{bride}", "First name"], ["{groom}", "Second name"], ["{date}", "Dates"], ["{venue}", "Venue"], ["{guest}", "Guest's name"]].map(([tok, label]) => (
                      <button key={tok} type="button" onClick={() => insertToken(tok)} title={`Insert ${tok}`}>{label}</button>
                    ))}
                  </div>
                  <p className="ce-hint">Double-click text on the card (or press Enter) to type.</p>
                </div>
              )}

              {tab === "elements" && (
                <>
                  <h3 className="ce-h">Ornaments</h3>
                  <div className="ce-grid">
                    {CARD_ORNAMENTS.map((o) => (
                      <button key={o.id} type="button" onClick={() => add(ornEl(o.id, ornColours(o.id)))} title={o.label}>
                        <svg viewBox={ORN_VIEW[o.id].vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true">{ornamentArt(o.id, ornColours(o.id).color, ornColours(o.id).color2)}</svg>
                        <span>{o.label}</span>
                      </button>
                    ))}
                  </div>
                  <h3 className="ce-h">Shapes and frames</h3>
                  <div className="ce-grid">
                    {CARD_SHAPES.map(({ id: s, label }) => (
                      <button key={s} type="button" onClick={() => add(shapeEl(s))} title={label}>
                        <svg viewBox="0 0 60 60" aria-hidden="true">
                          {s === "rect" && <rect x="8" y="16" width="44" height="28" rx="4" fill="#e9dcc3" stroke="#b79a68" />}
                          {s === "circle" && <circle cx="30" cy="30" r="20" fill="#e9dcc3" stroke="#b79a68" />}
                          {s === "line" && <rect x="8" y="29" width="44" height="2" fill="#b79a68" />}
                          {outlinePath(s, 12, 10, 36, 40) && <path d={outlinePath(s, 12, 10, 36, 40)!} fill="#e9dcc3" stroke="#b79a68" strokeLinejoin="round" />}
                        </svg>
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="ce-hint">Select a shape, then add a photo: the photo fills it, in the same shape.</p>
                </>
              )}

              {tab === "photos" && (
                <div className="ce-stack">
                  <label className="ce-add ce-upload">
                    {one && ((one.t === "shape" && one.shape !== "line") || one.t === "image") ? "Upload a photo into the selected frame" : "Upload a photo"}
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
                  </label>
                  <p className="ce-hint">Photos are made small (about 1200 px) and kept on this device. They go to guests with the RSVP link; up to 5 per card.</p>
                  {cardImages(card).length > 0 && (
                    <>
                      <h3 className="ce-h">On this card</h3>
                      <div className="ce-grid">
                        {cardImages(card).map((id) => (
                          <button key={id} type="button" onClick={() => { if (images[id]) void measure(images[id]).then((n) => add(imageEl(id, n))).catch(() => add(imageEl(id, { w: 600, h: 400 }))); }} title="Add again">
                            {images[id] ? <img src={images[id]} alt="" /> : <span className="ce-missing">Not on this device</span>}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === "background" && (
                <div className="ce-stack">
                  <h3 className="ce-h">Colour palettes</h3>
                  <p className="ce-hint">Recolours the background, text, ornaments and shapes in one go. Photos keep their colours.</p>
                  <Palettes onPick={recolour} />
                  <h3 className="ce-h">Background</h3>
                  <ColorField label="Colour" value={card.bg.color} onChange={(c) => commit({ ...card, bg: { ...card.bg, color: c } })} />
                  <label className="check">
                    <input type="checkbox" checked={!!card.bg.color2} onChange={(e) => commit({ ...card, bg: { ...card.bg, color2: e.target.checked ? "#e9dcc3" : undefined } })} />
                    Fade to a second colour
                  </label>
                  {card.bg.color2 && <ColorField label="Bottom colour" value={card.bg.color2} onChange={(c) => commit({ ...card, bg: { ...card.bg, color2: c } })} />}
                  <label className="ce-add ce-upload">
                    {card.bg.image ? "Replace the background photo" : "Use a photo as the background"}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { void addPhotos(e.target.files, true); e.target.value = ""; }} />
                  </label>
                  {card.bg.image && (
                    <>
                      <Range label="Photo strength" value={card.bg.imageOpacity ?? 1} min={0.1} max={1} step={0.05} onChange={(v) => commit({ ...card, bg: { ...card.bg, imageOpacity: v } })} />
                      <button type="button" className="link-btn link-danger justify-self-start" onClick={() => commit({ ...card, bg: { color: card.bg.color, ...(card.bg.color2 ? { color2: card.bg.color2 } : {}) } })}>Remove the background photo</button>
                    </>
                  )}
                  <h3 className="ce-h">Under the card</h3>
                  <label className="check">
                    <input type="checkbox" checked={card.showDetails !== false} onChange={(e) => commit({ ...card, showDetails: e.target.checked })} />
                    Show each function's time, place, Get directions and Add to calendar under the card
                  </label>
                  {onRemove && (
                    <button type="button" className="link-btn link-danger justify-self-start" onClick={() => { window.clearTimeout(saveTimer.current); onRemove(); onClose(); }}>
                      Stop using a card (use the drawn design)
                    </button>
                  )}
                </div>
              )}

              {tab === "layers" && (
                <ul className="ce-layers">
                  {[...card.els].reverse().map((x, i, all) => (
                    <li key={x.id} className={`${sel.includes(x.id) ? "is-on" : ""}${x.group ? " is-grouped" : ""}`}>
                      {x.group && all[i - 1]?.group !== x.group && <span className="ce-group-tag" aria-hidden="true">Group</span>}
                      <button type="button" className="ce-layer-name" onClick={(e) => { const pick = e.altKey ? [x.id] : withGroups(card.els, [x.id]); setSel(e.shiftKey ? [...new Set([...sel, ...pick])] : pick); }}>{elLabel(x)}</button>
                      <button type="button" aria-label={x.hidden ? "Show" : "Hide"} title={x.hidden ? "Show" : "Hide"} onClick={() => patch([x.id], (y) => ({ ...y, hidden: !y.hidden }))}>{x.hidden ? "◌" : "●"}</button>
                      <button type="button" aria-label={x.locked ? "Unlock" : "Lock"} title={x.locked ? "Unlock" : "Lock"} onClick={() => patch([x.id], (y) => ({ ...y, locked: !y.locked }))}>{x.locked ? "🔒" : "🔓"}</button>
                      <button type="button" aria-label="Bring forward" onClick={() => setEls((els) => reorderEls(els, [x.id], "forward"))}>▲</button>
                      <button type="button" aria-label="Send backward" onClick={() => setEls((els) => reorderEls(els, [x.id], "backward"))}>▼</button>
                    </li>
                  ))}
                  {!card.els.length && <li className="ce-hint">Nothing on the card yet.</li>}
                </ul>
              )}
            </div>
          </aside>
        )}

        <div className="ce-stage-wrap" ref={wrap}
          onPointerDown={(e) => {
            if (e.pointerType !== "touch") return;
            const pts = pinch.current?.pts ?? new Map();
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pts.size === 2) {
              // two fingers: zoom instead of whatever the first finger started
              const g = gesture.current;
              if (g && "before" in g) live(g.before);
              gesture.current = null;
              const [a, b] = [...pts.values()];
              pinch.current = { pts, d0: Math.hypot(a.x - b.x, a.y - b.y), z0: zoom };
            } else pinch.current = { pts, d0: 0, z0: zoom };
          }}
          onPointerMove={(e) => {
            const pc = pinch.current;
            if (!pc || !pc.pts.has(e.pointerId)) return;
            pc.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pc.pts.size === 2 && pc.d0 > 0) {
              const [a, b] = [...pc.pts.values()];
              setZoom(Math.max(0.5, Math.min(4, Math.round(((pc.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / pc.d0) * 100) / 100)));
            }
          }}
          onPointerUp={(e) => { pinch.current?.pts.delete(e.pointerId); if (!pinch.current?.pts.size) pinch.current = null; }}
          onPointerCancel={(e) => { pinch.current?.pts.delete(e.pointerId); if (!pinch.current?.pts.size) pinch.current = null; }}>
          <div ref={stage} className="ce-stage" style={{ width: card.w * scale, height: card.h * scale }} onPointerDown={onStageDown} onDoubleClick={onDoubleClick}>
            <CardSvg card={shown} tokens={tokens} images={images} className="ce-svg" onElDown={preview ? undefined : onElDown} />
            {!preview && (
              <div className="ce-overlay" aria-hidden="true">
                {sel.map((id) => {
                  const x = card.els.find((e) => e.id === id);
                  if (!x || x.hidden || x.id === editing || x.id === cropId) return null;
                  const single = sel.length === 1 && !x.locked;
                  return (
                    <div key={id} className={`ce-frame${x.locked ? " is-locked" : ""}`}
                      style={{ left: (x.x - x.w / 2) * scale, top: (x.y - x.h / 2) * scale, width: x.w * scale, height: x.h * scale, transform: `rotate(${x.rot}deg)` }}>
                      {single && EDGES.map((edge) => <span key={edge} className={`ce-h-${edge}`} onPointerDown={(e) => onHandleDown(e, id, edge)} />)}
                      {single && <span className="ce-rot" onPointerDown={(e) => onHandleDown(e, id, "rotate")} title="Rotate (Shift: free)" />}
                    </div>
                  );
                })}
                {(() => {
                  const c = cropId ? card.els.find((x) => x.id === cropId) : undefined;
                  const r = c && c.t === "image" ? photoRect(c) : null;
                  if (!c || !r) return null;
                  return (
                    <div className="ce-crop" style={{ left: 0, top: 0, width: card.w * scale, height: card.h * scale, transform: `rotate(${c.rot}deg)`, transformOrigin: `${c.x * scale}px ${c.y * scale}px` }}>
                      <span className="ce-crop-photo" style={{ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale }} />
                      <span className="ce-crop-frame" style={{ left: (c.x - c.w / 2) * scale, top: (c.y - c.h / 2) * scale, width: c.w * scale, height: c.h * scale }} />
                    </div>
                  );
                })()}
                {guides.map((g, i) => (
                  <span key={i} className="ce-guide" style={g.dir === "v" ? { left: g.at * scale, top: g.from * scale, height: (g.to - g.from) * scale, width: 1 } : { top: g.at * scale, left: g.from * scale, width: (g.to - g.from) * scale, height: 1 }} />
                ))}
                {box && <span className="ce-box" style={{ left: box.x0 * scale, top: box.y0 * scale, width: (box.x1 - box.x0) * scale, height: (box.y1 - box.y0) * scale }} />}
              </div>
            )}
            {editEl && editEl.t === "text" && (
              <textarea
                className="ce-textedit"
                autoFocus
                value={editEl.text}
                aria-label="Edit the text"
                onChange={(e) => {
                  const next = { ...latest.current, els: latest.current.els.map((x) => (x.id === editEl.id && x.t === "text" ? { ...x, text: e.target.value } : x)) };
                  setCard(next);
                  latest.current = next;
                }}
                onBlur={stopEditing}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    stopEditing();
                  }
                }}
                style={{
                  left: (editEl.x - editEl.w / 2) * scale, top: (editEl.y - editEl.h / 2) * scale, width: editEl.w * scale, minHeight: Math.max(editEl.h * scale, 32),
                  fontFamily: CARD_FONTS.find((f) => f.id === editEl.font)?.family, fontSize: editEl.size * scale, fontWeight: editEl.weight,
                  fontStyle: editEl.italic ? "italic" : undefined, color: editEl.color, textAlign: editEl.align, lineHeight: editEl.line, letterSpacing: editEl.spacing * scale,
                  transform: `rotate(${editEl.rot}deg)`,
                }}
              />
            )}
          </div>
        </div>

        {!preview && (
          <aside className={`ce-inspector${sel.length ? " has-sel" : ""}`} aria-label="Selected">
            {sel.length > 0 && (
              <button type="button" className="ce-insp-toggle" aria-expanded={inspOpen} onClick={() => setInspOpen(!inspOpen)}>
                {inspOpen ? "▾ Hide options" : `▴ ${sel.length === 1 && one ? elLabel(one) : `${sel.length} selected`}: options`}
              </button>
            )}
            {sel.length === 0 ? (
              <div className="ce-stack">
                <p className="ce-hint">Select something on the card to change it. Drag on an empty spot to select several.</p>
                <h3 className="ce-h">Shortcuts</h3>
                <ul className="ce-keys">
                  <li><kbd>Enter</kbd> edit text</li>
                  <li><kbd>Ctrl Z</kbd> / <kbd>Ctrl Y</kbd> undo, redo</li>
                  <li><kbd>Ctrl D</kbd> duplicate</li>
                  <li><kbd>Arrows</kbd> nudge (Shift: 10)</li>
                  <li><kbd>Alt</kbd> while dragging: no snapping</li>
                  <li><kbd>Shift</kbd> while rotating: free angle</li>
                  <li><kbd>Delete</kbd> remove</li>
                  <li><kbd>Ctrl G</kbd> / <kbd>Ctrl Shift G</kbd> group, ungroup</li>
                  <li>Double-click a photo to move it in its frame</li>
                </ul>
              </div>
            ) : one ? (
              <Inspector el={one} onChange={(fn) => patch([one.id], fn)} cropping={cropId === one.id}
                onCrop={() => (cropId === one.id ? setCropId(null) : void startCrop(one.id))} onZoom={(z) => setCrop(one.id, { zoom: z })}
                onResetCrop={() => patch([one.id], (x) => { const c = { ...x }; if (c.t === "image") delete c.crop; return c; })} />
            ) : (
              <div className="ce-stack">
                <p className="ce-hint">{sel.length} selected{card.els.some((x) => sel.includes(x.id) && x.group) ? " (grouped)" : ""}</p>
                <AlignButtons onAlign={(to) => setEls((els) => alignEls(els, sel, to, card))} />
                <div className="ce-row">
                  <button type="button" className="btn-ghost btn-sm" title="Group (Ctrl+G)" onClick={() => setEls((els) => groupEls(els, sel, true))}>Group</button>
                  {card.els.some((x) => sel.includes(x.id) && x.group) && (
                    <button type="button" className="btn-ghost btn-sm" title="Ungroup (Ctrl+Shift+G)" onClick={() => setEls((els) => groupEls(els, sel, false))}>Ungroup</button>
                  )}
                </div>
              </div>
            )}
            {sel.length > 0 && (
              <div className="ce-actions">
                {one && <AlignButtons onAlign={(to) => setEls((els) => alignEls(els, sel, to, card))} />}
                <div className="ce-row">
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setEls((els) => reorderEls(els, sel, "front"))}>To front</button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setEls((els) => reorderEls(els, sel, "back"))}>To back</button>
                </div>
                <div className="ce-row">
                  <button type="button" className="btn-ghost btn-sm" onClick={() => { const c = duplicateEls(card.els.filter((x) => sel.includes(x.id))); setEls((els) => [...els, ...c]); setSel(c.map((x) => x.id)); }}>Duplicate</button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => patch(sel, (x) => ({ ...x, locked: !one?.locked }))}>{one?.locked ? "Unlock" : "Lock"}</button>
                  <button type="button" className="link-btn link-danger" onClick={() => { setEls((els) => els.filter((x) => !sel.includes(x.id))); setSel([]); }}>Delete</button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function AlignButtons({ onAlign }: { onAlign: (to: AlignTo) => void }) {
  const items: [AlignTo, string][] = [["left", "⇤"], ["centre", "↔"], ["right", "⇥"], ["top", "⤒"], ["middle", "↕"], ["bottom", "⤓"]];
  return (
    <div className="ce-align" role="group" aria-label="Align">
      {items.map(([to, icon]) => (
        <button key={to} type="button" onClick={() => onAlign(to)} title={`Align ${to}`} aria-label={`Align ${to}`}>{icon}</button>
      ))}
    </div>
  );
}

function Palettes({ onPick }: { onPick: (p: CardPalette) => void }) {
  return (
    <div className="ce-palettes">
      {CARD_PALETTES.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p)} title={p.label}>
          <span className="ce-pal" style={{ background: p.bg }} aria-hidden="true">
            <i style={{ background: p.accent }} />
            <i style={{ background: p.ink }} />
            <i style={{ background: p.soft }} />
          </span>
          <span>{p.label}</span>
        </button>
      ))}
    </div>
  );
}

function Inspector({ el, onChange, cropping, onCrop, onZoom, onResetCrop }: {
  el: CardEl;
  onChange: (fn: (e: CardEl) => CardEl) => void;
  cropping: boolean;
  onCrop: () => void;
  onZoom: (z: number) => void;
  onResetCrop: () => void;
}) {
  const set = (p: Partial<CardEl>) => onChange((e) => ({ ...e, ...p }) as CardEl);
  return (
    <div className="ce-stack">
      {el.t === "text" && (
        <>
          <label className="field">
            <span>Text</span>
            <textarea rows={3} value={el.text} onChange={(e) => set({ text: e.target.value })} />
          </label>
          <label className="field">
            <span>Font</span>
            <select value={el.font} onChange={(e) => set({ font: e.target.value as typeof el.font })}>
              {CARD_FONTS.map((f) => <option key={f.id} value={f.id} style={{ fontFamily: f.family }}>{f.label}</option>)}
            </select>
          </label>
          <div className="ce-row">
            <Num label="Size" value={el.size} min={8} max={400} onChange={(v) => set({ size: v })} />
            <label className="field">
              <span>Weight</span>
              <select value={el.weight} onChange={(e) => set({ weight: Number(e.target.value) as 400 })}>
                <option value={400}>Regular</option>
                <option value={500}>Medium</option>
                <option value={600}>Semi-bold</option>
                <option value={700}>Bold</option>
              </select>
            </label>
          </div>
          <div className="ce-seg" role="group" aria-label="Alignment">
            {(["left", "center", "right"] as const).map((a) => (
              <button key={a} type="button" aria-pressed={el.align === a} className={el.align === a ? "is-on" : ""} onClick={() => set({ align: a })}>{a === "left" ? "Left" : a === "center" ? "Centre" : "Right"}</button>
            ))}
            <button type="button" aria-pressed={!!el.italic} className={el.italic ? "is-on" : ""} onClick={() => set({ italic: !el.italic })}><em>Italic</em></button>
          </div>
          <ColorField label="Colour" value={el.color} onChange={(c) => set({ color: c })} />
          <Range label="Line height" value={el.line} min={0.8} max={2.4} step={0.05} onChange={(v) => set({ line: v })} />
          <Range label="Letter spacing" value={el.spacing} min={-2} max={30} step={0.5} onChange={(v) => set({ spacing: v })} />
        </>
      )}
      {el.t === "image" && (
        <>
          <button type="button" className={cropping ? "btn-primary btn-sm" : "btn-ghost btn-sm"} onClick={onCrop} disabled={el.locked}>{cropping ? "Done adjusting" : "Adjust photo in its frame"}</button>
          {(cropping || el.crop) && (
            <>
              <Range label="Zoom" value={el.crop?.zoom ?? 1} min={1} max={4} step={0.05} onChange={onZoom} />
              {el.crop && <button type="button" className="link-btn justify-self-start" onClick={onResetCrop}>Reset position and zoom</button>}
            </>
          )}
          <div className="ce-seg" role="group" aria-label="Shape">
            {CARD_MASKS.map((m) => (
              <button key={m.id} type="button" aria-pressed={el.mask === m.id} className={el.mask === m.id ? "is-on" : ""} onClick={() => set({ mask: m.id })}>{m.label}</button>
            ))}
          </div>
          <div className="ce-seg" role="group" aria-label="Fit">
            {(["cover", "contain"] as const).map((f) => (
              <button key={f} type="button" aria-pressed={el.fit === f} className={el.fit === f ? "is-on" : ""} onClick={() => set({ fit: f })}>{f === "cover" ? "Fill the shape" : "Show it all"}</button>
            ))}
          </div>
        </>
      )}
      {el.t === "shape" && (
        <>
          {el.shape !== "line" && <ColorField label="Fill" value={el.fill ?? "#ffffff"} onChange={(c) => set({ fill: c })} />}
          {el.shape === "line" && <ColorField label="Colour" value={el.fill ?? "#b79a68"} onChange={(c) => set({ fill: c })} />}
          {el.shape !== "line" && (
            <>
              <label className="check">
                <input type="checkbox" checked={!!el.stroke} onChange={(e) => set(e.target.checked ? { stroke: "#b79a68", strokeW: 3 } : { stroke: undefined, strokeW: undefined })} />
                Outline
              </label>
              {el.stroke && (
                <>
                  <ColorField label="Outline colour" value={el.stroke} onChange={(c) => set({ stroke: c })} />
                  <Range label="Outline width" value={el.strokeW ?? 2} min={1} max={30} step={1} onChange={(v) => set({ strokeW: v })} />
                </>
              )}
              {el.shape === "rect" && <Range label="Corners" value={el.radius ?? 0} min={0} max={200} step={2} onChange={(v) => set({ radius: v })} />}
            </>
          )}
        </>
      )}
      {el.t === "orn" && (
        <>
          <ColorField label="Colour" value={el.color} onChange={(c) => set({ color: c })} />
          <ColorField label="Second colour" value={el.color2 ?? el.color} onChange={(c) => set({ color2: c })} />
        </>
      )}
      <div className="ce-row">
        <Num label="Width" value={Math.round(el.w)} min={4} max={3000} onChange={(v) => set(el.t === "image" || el.t === "orn" ? { w: v, h: Math.round((el.h * v) / el.w) } : { w: v })} />
        {el.t !== "text" && <Num label="Height" value={Math.round(el.h)} min={2} max={4000} onChange={(v) => set(el.t === "image" || el.t === "orn" ? { h: v, w: Math.round((el.w * v) / el.h) } : { h: v })} />}
        <Num label="Rotate°" value={Math.round(el.rot)} min={-360} max={360} onChange={(v) => set({ rot: v })} />
      </div>
      <Range label="Opacity" value={el.opacity ?? 1} min={0.05} max={1} step={0.05} onChange={(v) => set({ opacity: v })} />
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <div className="ce-color">
      <span className="ce-label">{label}</span>
      <div className="ce-swatches">
        {CARD_SWATCHES.map((c) => (
          <button key={c} type="button" aria-label={c} title={c} aria-pressed={value === c} className={value === c ? "is-on" : ""} style={{ background: c }} onClick={() => onChange(c)} />
        ))}
        <label className="ce-custom" title="Any colour">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toLowerCase())} aria-label={`${label}: any colour`} />
        </label>
      </div>
    </div>
  );
}

function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="field ce-num">
      <span>{label}</span>
      <input type="number" inputMode="numeric" value={value} min={min} max={max} onChange={(e) => {
        const n = Number(e.target.value);
        if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
      }} />
    </label>
  );
}

function Range({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }): ReactNode {
  return (
    <label className="grid gap-1">
      <span className="ce-label flex justify-between"><span>{label}</span><span>{Math.round(value * 100) / 100}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-gold" />
    </label>
  );
}
