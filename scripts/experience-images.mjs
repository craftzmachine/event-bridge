#!/usr/bin/env node
/**
 * One-off: pulls the photos out of "The Experience Collection" brochure PDF.
 *
 *   node scripts/experience-images.mjs <brochure.pdf> <out dir>
 *
 * Writes p<page>-<n>.webp (at most 1400 px on the long side) plus manifest.json, which lists each photo's page,
 * its order on the page and where it sat (in PDF points, origin top-left), so they can be matched to the
 * experiences in public/config/experiences.json. The PDF itself is not kept in the repository.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [pdfPath, outDir] = process.argv.slice(2);
if (!pdfPath || !outDir) {
  console.error("Usage: node scripts/experience-images.mjs <brochure.pdf> <out dir>");
  process.exit(1);
}
const MAX = 1400;
const MIN_SIDE = 120; // skip ornaments, logos and hairlines

const require = createRequire(import.meta.url);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
globalThis.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
const { createCanvas } = await import("@napi-rs/canvas");
const root = dirname(require.resolve("pdfjs-dist/package.json"));

const doc = await pdfjs.getDocument({
  data: new Uint8Array(readFileSync(pdfPath)),
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  disableFontFace: true,
  standardFontDataUrl: join(root, "standard_fonts") + "/",
  cMapUrl: join(root, "cmaps") + "/",
  cMapPacked: true,
  wasmUrl: join(root, "wasm") + "/",
  iccUrl: join(root, "iccs") + "/",
}).promise;

mkdirSync(outDir, { recursive: true });
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const get = (objs, id) => new Promise((res) => objs.get(id, res));

function toCanvas(img) {
  const { width: w, height: h, data, kind } = img;
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  if (img.bitmap) {
    ctx.drawImage(img.bitmap, 0, 0);
    return c;
  }
  const out = ctx.createImageData(w, h);
  const px = w * h;
  if (kind === 3) out.data.set(data.subarray(0, px * 4));
  else if (kind === 2) for (let i = 0; i < px; i++) { out.data[i * 4] = data[i * 3]; out.data[i * 4 + 1] = data[i * 3 + 1]; out.data[i * 4 + 2] = data[i * 3 + 2]; out.data[i * 4 + 3] = 255; }
  else {
    // 1 bit per pixel greyscale
    const row = (w + 7) >> 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (data[y * row + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0; const i = (y * w + x) * 4; out.data[i] = out.data[i + 1] = out.data[i + 2] = v; out.data[i + 3] = 255; }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

const manifest = [];
for (let n = 1; n <= doc.numPages; n++) {
  const page = await doc.getPage(n);
  const vp = page.getViewport({ scale: 1 });
  const ops = await page.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0];
  // the clip in force, as a page-space box [x0, y0, x1, y1] (PDF origin bottom-left)
  let clip = [0, 0, vp.width, vp.height];
  let clipNext = false;
  const stack = [];
  let k = 0;
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i];
    if (fn === pdfjs.OPS.save) stack.push([ctm, clip]);
    else if (fn === pdfjs.OPS.restore) [ctm, clip] = stack.pop() ?? [ctm, clip];
    else if (fn === pdfjs.OPS.clip || fn === pdfjs.OPS.eoClip) clipNext = true;
    else if (fn === pdfjs.OPS.constructPath) {
      const mm = args[2];
      if (clipNext && mm) {
        const px = [mm[0], mm[2]].flatMap((x) => [mm[1], mm[3]].map((y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]));
        const b = [Math.min(...px.map((q) => q[0])), Math.min(...px.map((q) => q[1])), Math.max(...px.map((q) => q[0])), Math.max(...px.map((q) => q[1]))];
        clip = [Math.max(clip[0], b[0]), Math.max(clip[1], b[1]), Math.min(clip[2], b[2]), Math.min(clip[3], b[3])];
      }
      clipNext = false;
    }
    else if (fn === pdfjs.OPS.transform) ctm = mul(ctm, args);
    else if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintJpegXObject) {
      const id = args[0];
      const img = await get(id.startsWith("g_") ? page.commonObjs : page.objs, id);
      if (!img || img.width < MIN_SIDE || img.height < MIN_SIDE) continue;
      // the image fills the unit square under the CTM
      const xs = [ctm[4], ctm[4] + ctm[0], ctm[4] + ctm[2], ctm[4] + ctm[0] + ctm[2]];
      const ys = [ctm[5], ctm[5] + ctm[1], ctm[5] + ctm[3], ctm[5] + ctm[1] + ctm[3]];
      const x = Math.min(...xs), y = vp.height - Math.max(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - Math.min(...ys);
      // the frame the photo is shown in: its own box cut down by the clip
      const f = [Math.max(clip[0], x), Math.max(clip[1], Math.min(...ys)), Math.min(clip[2], x + w), Math.min(clip[3], Math.max(...ys))];
      const frame = { x: Math.round(f[0]), y: Math.round(vp.height - f[3]), w: Math.round(f[2] - f[0]), h: Math.round(f[3] - f[1]) };
      const src = toCanvas(img);
      const s = Math.min(1, MAX / Math.max(img.width, img.height));
      const c = createCanvas(Math.round(img.width * s), Math.round(img.height * s));
      c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
      const file = `p${String(n).padStart(2, "0")}-${++k}.webp`;
      writeFileSync(join(outDir, file), await c.encode("webp", 78));
      manifest.push({ file, page: n, frame, image: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }, px: [img.width, img.height] });
    }
  }
  page.cleanup();
}
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 1));
console.log(`${manifest.length} photos from ${doc.numPages} pages`);
