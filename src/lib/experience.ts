// The Experience Collection: the team's brochure of live counters and keepsake stations, rebuilt as a page
// (public/config/experiences.json + public/images/experience/). Clients get it through a private link (share kind
// "experience") and tick the experiences they'd like, with a comment on each; server/experience.ts cleans and keeps
// those picks. Keep PICK_ID, COMMENT_MAX and MAX_PICKS in step with that file.

export type ExperienceLayout = "one" | "two" | "three" | "four" | "tall-one" | "tall-three";
export const LAYOUTS: ExperienceLayout[] = ["one", "two", "three", "four", "tall-one", "tall-three"];
const PHOTOS_FOR: Record<ExperienceLayout, number> = { one: 1, two: 2, three: 3, four: 4, "tall-one": 1, "tall-three": 3 };

export interface ExperienceChapter {
  id: string;
  numeral: string;
  name: string;
  subtitle: string;
  blurb: string;
  photo: string;
}

export interface ExperienceItem {
  id: string;
  no: number;
  chapter: string;
  title: string;
  text: string;
  /** how the photos sit beside the text, as in the brochure; "tall-…" fill a whole page */
  layout: ExperienceLayout;
  photos: string[];
}

export interface ExperienceCollection {
  title: string;
  tagline: string;
  cover: string;
  crest: string;
  intro: { eyebrow: string; heading: string; accent: string; paragraphs: string[]; pillars: { title: string; text: string }[]; photos: string[] };
  closing: { eyebrow: string; heading: string; accent: string; text: string; points: string[] };
  chapters: ExperienceChapter[];
  items: ExperienceItem[];
}

/** what the client has chosen, by item id; mirrors server/experience.ts */
export interface Pick {
  on: boolean;
  comment?: string;
}
export type Picks = Record<string, Pick>;

export const PICK_ID = /^[a-z0-9-]{1,48}$/;
export const COMMENT_MAX = 500;
export const MAX_PICKS = 80;

const isStr = (x: unknown) => typeof x === "string" && x.trim() !== "";
const strList = (x: unknown) => Array.isArray(x) && x.every(isStr);

/** experiences.json → readable problems; none means it can be shown */
export function validateExperiences(x: unknown): string[] {
  const c = x as ExperienceCollection;
  if (!c || typeof c !== "object") return ["experiences.json is not a JSON object."];
  const errs: string[] = [];
  for (const k of ["title", "tagline", "cover", "crest"] as const) if (!isStr(c[k])) errs.push(`experiences.json needs "${k}".`);
  if (!c.intro || !isStr(c.intro.heading) || !strList(c.intro.paragraphs) || !Array.isArray(c.intro.pillars) || !strList(c.intro.photos)) errs.push(`experiences.json "intro" needs a heading, paragraphs, pillars and photos.`);
  if (!c.closing || !isStr(c.closing.heading) || !strList(c.closing.points)) errs.push(`experiences.json "closing" needs a heading and points.`);
  if (!Array.isArray(c.chapters) || !c.chapters.length) return [...errs, `experiences.json needs a "chapters" list.`];
  if (!Array.isArray(c.items) || !c.items.length) return [...errs, `experiences.json needs an "items" list.`];
  const chapters = new Set<string>();
  c.chapters.forEach((ch, i) => {
    if (!ch?.id || !isStr(ch.name) || !isStr(ch.numeral) || !isStr(ch.photo)) errs.push(`Chapter #${i + 1} needs an id, numeral, name and photo.`);
    else chapters.add(ch.id);
  });
  const ids = new Set<string>();
  c.items.forEach((it, i) => {
    const at = it?.id ? `Experience "${it.id}"` : `Experience #${i + 1}`;
    if (!it?.id || !PICK_ID.test(it.id)) errs.push(`${at} needs an id of lower-case letters, digits and dashes.`);
    else if (ids.has(it.id)) errs.push(`Experience id "${it.id}" is used twice.`);
    else ids.add(it.id);
    if (!isStr(it?.title) || !isStr(it?.text)) errs.push(`${at} needs a "title" and "text".`);
    if (!chapters.has(it?.chapter)) errs.push(`${at} has unknown chapter "${it?.chapter}".`);
    if (!LAYOUTS.includes(it?.layout)) errs.push(`${at} has unknown layout "${it?.layout}".`);
    else if (!strList(it.photos) || it.photos.length !== PHOTOS_FOR[it.layout]) errs.push(`${at} needs ${PHOTOS_FOR[it.layout]} photo(s) for layout "${it.layout}".`);
  });
  if (c.items.length > MAX_PICKS) errs.push(`experiences.json has more than ${MAX_PICKS} experiences.`);
  return errs;
}

let loading: Promise<ExperienceCollection> | null = null;

/** Fetched once per page load, only by the pages that show it, so it stays out of the start-up config. */
export function loadExperiences(): Promise<ExperienceCollection> {
  loading ??= (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}config/experiences.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load the Experience Collection (${res.status}).`);
    const data = (await res.json()) as unknown;
    const errs = validateExperiences(data);
    if (errs.length) throw new Error(errs.join(" "));
    return data as ExperienceCollection;
  })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

/** the items in a chapter, in brochure order */
export const itemsOf = (c: ExperienceCollection, chapter: string) => c.items.filter((i) => i.chapter === chapter);

/** Picks as the browser sends them: only ticked items or ones with a comment, plain text, capped. */
export function cleanPicks(x: unknown): Picks {
  const out: Picks = {};
  if (!x || typeof x !== "object" || Array.isArray(x)) return out;
  for (const [id, v] of Object.entries(x as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_PICKS) break;
    if (!PICK_ID.test(id) || !v || typeof v !== "object") continue;
    const p = v as { on?: unknown; comment?: unknown };
    const comment = String(p.comment ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, COMMENT_MAX);
    if (p.on !== true && !comment) continue;
    out[id] = { on: p.on === true, ...(comment ? { comment } : {}) };
  }
  return out;
}

/** Anything a client picks from: the Experience Collection or the shower games. */
export interface PickBook<T extends PickItem = PickItem> {
  title: string;
  items: T[];
}
export interface PickItem {
  id: string;
  no: number;
  title: string;
}

/** the ticked items in brochure order, with their comments; picks for unknown ids are left out */
export function chosen<T extends PickItem>(c: PickBook<T>, picks: Picks | undefined) {
  return c.items.filter((i) => picks?.[i.id]?.on).map((item) => ({ item, comment: picks?.[item.id]?.comment ?? "" }));
}

/** comments left on items the client didn't tick */
export const commentsOnly = <T extends PickItem>(c: PickBook<T>, picks: Picks | undefined) =>
  c.items.filter((i) => picks?.[i.id] && !picks[i.id].on && picks[i.id].comment).map((item) => ({ item, comment: picks![item.id].comment! }));

/** "No. 01" */
export const itemNo = (n: number) => `No. ${String(n).padStart(2, "0")}`;

/** plain text for pasting into WhatsApp or an email */
export function picksText(c: PickBook, client: string, picks: Picks | undefined, noun = "experience") {
  const list = chosen(c, picks);
  const lines = [`${c.title} — ${client}`, `${list.length} ${noun}${list.length === 1 ? "" : "s"} chosen`, ""];
  for (const { item, comment } of list) lines.push(`${itemNo(item.no)} ${item.title}${comment ? ` — ${comment}` : ""}`);
  const others = commentsOnly(c, picks);
  if (others.length) {
    lines.push("", "Comments on others:");
    for (const { item, comment } of others) lines.push(`${itemNo(item.no)} ${item.title} — ${comment}`);
  }
  return lines.join("\n");
}
