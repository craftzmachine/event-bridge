// The planner's own invitation card templates ("Save as my template"), on this device. Pictures stay in the card
// pictures database by id, so a template made here keeps its photos here.
import type { InviteCard } from "../types";
import { cleanCard } from "../lib/inviteCard";

const KEY = "event-bridge.card-templates.v1";
export interface SavedTemplate {
  id: string;
  label: string;
  card: InviteCard;
  savedAt: string;
}

export function readTemplates(): SavedTemplate[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((t) => {
      const card = cleanCard((t as SavedTemplate)?.card);
      const label = typeof (t as SavedTemplate)?.label === "string" ? (t as SavedTemplate).label.slice(0, 60) : "";
      return card && label && typeof (t as SavedTemplate).id === "string" ? [{ id: (t as SavedTemplate).id, label, card, savedAt: String((t as SavedTemplate).savedAt ?? "") }] : [];
    });
  } catch {
    return [];
  }
}

/** saves a template, replacing one of the same name; false when the browser won't store it */
export function saveTemplate(label: string, card: InviteCard): boolean {
  const name = label.trim().slice(0, 60) || "My template";
  const list = readTemplates().filter((t) => t.label.toLowerCase() !== name.toLowerCase());
  list.unshift({ id: Math.random().toString(36).slice(2, 10), label: name, card, savedAt: new Date().toISOString() });
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
    return true;
  } catch {
    return false;
  }
}

export function removeTemplate(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(readTemplates().filter((t) => t.id !== id)));
  } catch {
    /* nothing to do */
  }
}
