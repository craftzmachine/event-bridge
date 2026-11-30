// Saving an invitation card as a PNG (2000 × 2800) or a print-ready 5 × 7 in PDF. Loaded only when used.
// Shapes, ornaments and pictures are drawn by rendering runs of the card's SVG (without text) to the canvas; text is
// drawn with Canvas 2D using the same layoutText, because an SVG drawn as an image can't use the page's web fonts.
// Runs keep the card's stacking order: text that sits under a shape stays under it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Brand, CardEl, InviteCard } from "../types";
import { baselineAt, canvasFont, type TokenValues } from "./inviteCard";
import CardSvg, { textLayout } from "../components/rsvp/CardSvg";
import { saveBlob } from "./files";
import { renderPdf } from "./exportPdf";

const SCALE = 2;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The card couldn't be drawn."));
    img.src = url;
  });
}

async function drawRun(g: CanvasRenderingContext2D, card: InviteCard, els: CardEl[], images: Record<string, string>, withBg: boolean) {
  // only the first run paints the background; later runs are transparent layers on top
  const svg = renderToStaticMarkup(createElement(CardSvg, { card: { ...card, els }, tokens: {}, images, textless: true, transparent: !withBg }));
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    g.drawImage(await loadImage(url), 0, 0, card.w, card.h);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawText(g: CanvasRenderingContext2D, el: Extract<CardEl, { t: "text" }>, tokens: TokenValues) {
  const { lines, lineH, height } = textLayout(el, tokens);
  g.save();
  g.translate(el.x, el.y);
  if (el.rot) g.rotate((el.rot * Math.PI) / 180);
  g.globalAlpha = el.opacity ?? 1;
  g.font = canvasFont(el);
  g.fillStyle = el.color;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${el.spacing}px`;
  g.textAlign = el.align === "left" ? "left" : el.align === "right" ? "right" : "center";
  g.textBaseline = "alphabetic";
  const ax = el.align === "left" ? -el.w / 2 : el.align === "right" ? el.w / 2 : 0;
  const top = -height / 2;
  lines.forEach((l, i) => g.fillText(l.text, ax, top + baselineAt(i, lineH, el.size)));
  g.restore();
}

/** the whole card on a canvas, at SCALE × its size */
export async function cardCanvas(card: InviteCard, tokens: TokenValues, images: Record<string, string>): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = card.w * SCALE;
  canvas.height = card.h * SCALE;
  const g = canvas.getContext("2d")!;
  g.scale(SCALE, SCALE);
  const visible = card.els.filter((e) => !e.hidden);
  let run: CardEl[] = [];
  let first = true;
  const flush = async () => {
    if (!run.length && !first) return;
    await drawRun(g, card, run, images, first);
    first = false;
    run = [];
  };
  for (const el of visible) {
    if (el.t === "text") {
      await flush();
      drawText(g, el, tokens);
    } else run.push(el);
  }
  await flush();
  return canvas;
}

export async function downloadCardPng(card: InviteCard, tokens: TokenValues, images: Record<string, string>, name: string) {
  const canvas = await cardCanvas(card, tokens, images);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("The image couldn't be made.");
  saveBlob(blob, `${name}.png`);
}

/** a 5 × 7 inch page (360 × 504 pt) filled with the card at 400 dpi */
export async function downloadCardPdf(card: InviteCard, tokens: TokenValues, images: Record<string, string>, name: string, brand: Brand) {
  const canvas = await cardCanvas(card, tokens, images);
  const png = canvas.toDataURL("image/png");
  const blob = await renderPdf(brand, () => ({
    pageSize: { width: 360, height: 504 },
    pageMargins: [0, 0, 0, 0],
    info: { title: name },
    content: [{ image: png, width: 360, height: 504 }],
  }));
  saveBlob(blob, `${name}.pdf`);
}
