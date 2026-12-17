import type { PickItem } from "./experience";

/**
 * Bridal Shower Games: the team's brochure "Let the Games Begin" as data (public/config/games.json), which a client
 * picks from through a private link, like the Experience Collection. Picks use the same shape and rules as
 * experience picks (Pick, Picks, cleanPicks in ./experience), so the server treats both kinds alike.
 */
export interface GameChapter {
  id: string;
  emoji: string;
  /** "Icebreaker": the label in the six-picks strip */
  short: string;
  name: string;
  subtitle: string;
  blurb: string;
  /** how many the brochure suggests choosing from this chapter */
  pick: number;
  /** what this chapter is for in the shower ("Warm up the room as guests arrive") */
  role: string;
}

/** 1 calm / easy prep, 2 lively / some prep, 3 loud / planner-led */
export type Level = 1 | 2 | 3;

export interface Game extends PickItem {
  chapter: string;
  emoji: string;
  tagline: string;
  time: string;
  players: string;
  energy: Level;
  prep: Level;
  steps: string[];
  touch: string;
  need: string;
  /** one of "Our favourites", with its little label ("The big laugh") */
  fav?: string;
}

export interface SampleCard {
  title: string;
  accent: string;
  instruction: string;
  /** pairs "a|b", answers "clue|answer", vote (bride/groom ticks), blanks (a line to write on) */
  style: "pairs" | "answers" | "vote" | "blanks";
  rows: string[];
}

interface Heading {
  eyebrow: string;
  heading: string;
  accent: string;
}

export interface GameCollection {
  title: string;
  tagline: string;
  crest: string;
  intro: Heading & { text: string; key: { icon: string; label: string; text: string }[] };
  chapters: GameChapter[];
  items: Game[];
  samples: Heading & { text: string; cards: SampleCard[] };
  runOfShow: Heading & { text: string; rows: { time: string; emoji: string; title: string; line: string; tag: string }[] };
  howWeRun: Heading & { points: { emoji: string; title: string; text: string }[]; footer: string };
  closing: Heading & { text: string };
}

export const ENERGY = ["", "Calm", "Lively", "Loud"] as const;
export const PREP = ["", "Easy prep", "Some prep", "Planner-led"] as const;
const ID = /^[a-z0-9-]{1,48}$/;
const isStr = (x: unknown): x is string => typeof x === "string" && x.trim() !== "";
const isLevel = (x: unknown): x is Level => x === 1 || x === 2 || x === 3;

/** Human-readable problems with games.json; empty when it's fine. */
export function validateGames(x: unknown): string[] {
  const c = x as GameCollection;
  if (!c || typeof c !== "object") return ["games.json is not a JSON object."];
  const errs: string[] = [];
  for (const k of ["title", "tagline", "crest"] as const) if (!isStr(c[k])) errs.push(`games.json needs "${k}".`);
  for (const k of ["intro", "samples", "runOfShow", "howWeRun", "closing"] as const) if (!c[k] || !isStr(c[k].heading)) errs.push(`games.json "${k}" needs a heading.`);
  if (!Array.isArray(c.chapters) || !c.chapters.length) return [...errs, `games.json needs a "chapters" list.`];
  if (!Array.isArray(c.items) || !c.items.length) return [...errs, `games.json needs an "items" list.`];
  const chapters = new Set<string>();
  c.chapters.forEach((ch, i) => {
    if (!ch || !ID.test(ch.id) || !isStr(ch.name) || !isStr(ch.emoji)) errs.push(`games.json chapter ${i + 1} needs an id, a name and an emoji.`);
    else chapters.add(ch.id);
  });
  const ids = new Set<string>();
  c.items.forEach((g, i) => {
    const at = `games.json game ${i + 1}`;
    if (!g || !ID.test(g.id)) return errs.push(`${at} needs an id of lowercase letters, digits and dashes.`);
    if (ids.has(g.id)) errs.push(`${at}: the id "${g.id}" is used twice.`);
    ids.add(g.id);
    if (!chapters.has(g.chapter)) errs.push(`${at} ("${g.id}") names an unknown chapter.`);
    if (!Number.isInteger(g.no) || !isStr(g.title) || !isStr(g.emoji) || !isStr(g.tagline)) errs.push(`${at} ("${g.id}") needs a number, a title, an emoji and a tagline.`);
    if (!isLevel(g.energy) || !isLevel(g.prep)) errs.push(`${at} ("${g.id}") needs energy and prep from 1 to 3.`);
    if (!Array.isArray(g.steps) || !g.steps.every(isStr)) errs.push(`${at} ("${g.id}") needs its steps.`);
  });
  return errs;
}

let loading: Promise<GameCollection> | null = null;

/** Fetched once per page load, only by the pages that show it. */
export function loadGames(): Promise<GameCollection> {
  loading ??= (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}config/games.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load the shower games (${res.status}).`);
    const data = (await res.json()) as unknown;
    const errs = validateGames(data);
    if (errs.length) throw new Error(errs.join(" "));
    return data as GameCollection;
  })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

export const gamesOf = (c: GameCollection, chapter: string) => c.items.filter((g) => g.chapter === chapter);

/** "●●○" */
export const dots = (n: Level) => "●".repeat(n) + "○".repeat(3 - n);
