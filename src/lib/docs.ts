// The documentation site (#/docs): the Markdown files in docs/user-guide, docs/admin and docs/developer, indexed by
// section, with links between them turned into #/docs routes. Pure, so docs.test.ts can check every page and link.
import { anchorsOf, linksOf, parse, textOf, titleOf, type Block } from "./markdown";

export const DOC_SECTIONS = [
  { id: "user-guide", label: "User manual", blurb: "Every app, step by step, for planners and their team" },
  { id: "admin", label: "Admin & setup", blurb: "Hosting, sharing, accounts, configuration and backups" },
  { id: "developer", label: "Developer", blurb: "How Event Bridge is built, and how to extend it" },
] as const;
export type DocSection = (typeof DOC_SECTIONS)[number]["id"];

export interface DocPage {
  section: DocSection;
  /** the file name without .md ("README" for a section's first page) */
  slug: string;
  title: string;
  blocks: Block[];
  text: string;
}

/** files keyed by path ("/docs/admin/01-deploy.md" or "docs/admin/01-deploy.md") → pages, README first in each section */
export function buildDocs(files: Record<string, string>): DocPage[] {
  const pages: DocPage[] = [];
  for (const [path, md] of Object.entries(files)) {
    const m = /docs\/([\w-]+)\/([\w.-]+)\.md$/.exec(path.replace(/\\/g, "/"));
    if (!m || !DOC_SECTIONS.some((s) => s.id === m[1])) continue;
    const blocks = parse(md);
    pages.push({ section: m[1] as DocSection, slug: m[2], title: titleOf(md) || m[2], blocks, text: textOf(blocks) });
  }
  const order = (s: DocSection) => DOC_SECTIONS.findIndex((x) => x.id === s);
  return pages.sort((a, b) => order(a.section) - order(b.section) || (a.slug === "README" ? -1 : b.slug === "README" ? 1 : a.slug.localeCompare(b.slug)));
}

export function docHref(section: string, slug: string, anchor?: string) {
  if (anchor) return `#/docs/${section}/${slug}/${anchor}`;
  return slug === "README" ? `#/docs/${section}` : `#/docs/${section}/${slug}`;
}

/** "#/docs/admin/01-deploy/updating" → { section, slug, anchor } (defaults to the user manual's first page) */
export function readDocRoute(hash: string): { section: DocSection; slug: string; anchor?: string } {
  const [, , section, slug, anchor] = hash.replace(/^#\/?/, "#/").split("/");
  const sec = DOC_SECTIONS.some((s) => s.id === section) ? (section as DocSection) : "user-guide";
  return { section: sec, slug: slug ? decodeURIComponent(slug) : "README", anchor: anchor ? decodeURIComponent(anchor) : undefined };
}

export type ResolvedLink = { kind: "doc"; href: string; section: string; slug: string; anchor?: string } | { kind: "external"; href: string } | { kind: "broken"; href: string };

/** a link inside a doc page → where it goes; only https/mailto/tel leave the site, other schemes are refused */
export function resolveLink(from: { section: string; slug: string }, href: string): ResolvedLink {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return { kind: "external", href };
  if (/^[a-z][\w+.-]*:/i.test(href)) return { kind: "broken", href };
  const [path, anchor] = href.split("#");
  if (!path) return { kind: "doc", section: from.section, slug: from.slug, anchor, href: docHref(from.section, from.slug, anchor) };
  if (!path.endsWith(".md")) return { kind: "broken", href };
  const parts = [from.section];
  for (const p of path.split("/")) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  if (parts.length !== 2) return { kind: "broken", href };
  const [section, file] = parts;
  const slug = file.replace(/\.md$/, "");
  return { kind: "doc", section, slug, anchor, href: docHref(section, slug, anchor) };
}

/** links that don't land on a page (or a heading on it) */
export function brokenLinks(pages: DocPage[]): string[] {
  const out: string[] = [];
  for (const p of pages) {
    for (const href of linksOf(p.blocks)) {
      const r = resolveLink(p, href);
      if (r.kind === "external") continue;
      const target = r.kind === "doc" ? pages.find((x) => x.section === r.section && x.slug === r.slug) : undefined;
      if (!target || (r.kind === "doc" && r.anchor && !anchorsOf(target.blocks).includes(r.anchor))) out.push(`${p.section}/${p.slug}: ${href}`);
    }
  }
  return out;
}

/** pages matching every word, best first, each with a snippet around the first hit */
export function searchDocs(pages: DocPage[], q: string, limit = 12): { page: DocPage; snippet: string }[] {
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const hits: { page: DocPage; snippet: string; score: number }[] = [];
  for (const page of pages) {
    const title = page.title.toLowerCase();
    const text = page.text.toLowerCase();
    if (!words.every((w) => title.includes(w) || text.includes(w))) continue;
    const score = words.reduce((s, w) => s + (title.includes(w) ? 10 : 0) + Math.min(5, text.split(w).length - 1), 0);
    const at = Math.max(0, text.indexOf(words[0]));
    const from = Math.max(0, at - 50);
    const snippet = (from > 0 ? "…" : "") + page.text.slice(from, at + 110).replace(/\s+/g, " ").trim() + "…";
    hits.push({ page, snippet, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
