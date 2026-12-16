// Experience Collection shares: the client ticks the experiences they'd like and comments on them. The
// collection itself is the static public/config/experiences.json; a share only records who it's for and what
// they picked. This file can't import from src/ (see CLAUDE.md), so it repeats cleanPicks from
// src/lib/experience.ts. Keep the two in step.

export const PICK_ID = /^[a-z0-9-]{1,48}$/;
export const COMMENT_MAX = 500;
export const MAX_PICKS = 80;
/** all of one share's picks and comments together */
export const PICKS_MAX_BYTES = 64 * 1024;

export interface Pick {
  on: boolean;
  comment?: string;
}
export type Picks = Record<string, Pick>;

/** Only ticked items or ones with a comment; ids of the expected shape, plain-text comments, capped. */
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

/** What a new experience share stores: a marker the viewer recognises. Nothing from the browser is kept. */
export const experienceBundle = () => ({ experience: 1 });
