// The company's saved brand look (Settings → Brand look), applied as the "brand" theme. It's read straight from the
// saved settings before the first paint (main.tsx), so the app opens in the company's colours without a flash.
import { lookCss, validateLook, type BrandLook } from "../lib/brandLook";

const KEY = "event-bridge.settings.v1";

/** the saved look, or null when the company hasn't made one */
export function readSavedLook(): BrandLook | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { look?: unknown } | null;
    return validateLook(s?.look);
  } catch {
    return null;
  }
}

/** writes (or removes) the <style> that defines the brand theme */
export function applyBrandLook(look: BrandLook | null) {
  let el = document.getElementById("brand-look") as HTMLStyleElement | null;
  if (!look) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("style");
    el.id = "brand-look";
    document.head.appendChild(el);
  }
  el.textContent = lookCss(look);
}
