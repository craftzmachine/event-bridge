// The invitation cards' pictures, kept on this device in their own IndexedDB database as small data: URLs (the
// same form they travel to the server in). A card names them by id; they're sent with the RSVP link when it's
// created or updated, and a card opened on another device shows "Photo not on this device" until replaced.
import { useEffect, useState } from "react";
import { CARD_IMAGE_MAX_CHARS, newId } from "../lib/inviteCard";

const DB = "event-bridge-card-images";
const STORE = "images";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const saveCardImage = (id: string, dataUrl: string) => run("readwrite", (s) => s.put(dataUrl, id)).then(() => undefined);
export const deleteCardImages = (ids: string[]) => Promise.all(ids.map((id) => run("readwrite", (s) => s.delete(id)))).then(() => undefined);
export const loadCardImage = (id: string) => run<string | undefined>("readonly", (s) => s.get(id) as IDBRequest<string | undefined>);

/** the pictures that are on this device, by id */
export async function loadCardImages(ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    try {
      const v = await loadCardImage(id);
      if (v) out[id] = v;
    } catch {
      /* IndexedDB unavailable: the card shows a placeholder */
    }
  }
  return out;
}

/** loads the pictures a card uses, reloading when the list changes */
export function useCardImages(ids: string[]): Record<string, string> {
  const key = ids.join(",");
  const [imgs, setImgs] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    void loadCardImages(key ? key.split(",") : []).then((r) => {
      if (live) setImgs(r);
    });
    return () => {
      live = false;
    };
  }, [key]);
  return imgs;
}

/**
 * A photo for a card: at most 1200 px on its longer side, as WebP (JPEG where WebP can't be written), squeezed
 * until it's under the size the server accepts. Saved on this device; returns its id and natural size.
 */
export async function addCardImage(file: Blob): Promise<{ id: string; url: string; w: number; h: number }> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG or WebP).");
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error("This photo's format can't be read here. Save it as JPEG or PNG and try again.");
  });
  let side = 1200;
  let quality = 0.82;
  let url = "";
  let w = 0;
  let h = 0;
  for (let tries = 0; tries < 6; tries++) {
    const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
    w = Math.round(bmp.width * scale);
    h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    url = canvas.toDataURL("image/webp", quality);
    if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= CARD_IMAGE_MAX_CHARS) break;
    side = Math.round(side * 0.8);
    quality = Math.max(0.6, quality - 0.06);
  }
  bmp.close();
  if (url.length > CARD_IMAGE_MAX_CHARS) throw new Error("This photo is too detailed to add. Try a smaller one.");
  const id = `img${newId()}`;
  await saveCardImage(id, url);
  return { id, url, w, h };
}
