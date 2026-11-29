// The documentation site (#/docs, public): the user manual, the admin & setup guide and the developer guide, read from
// docs/**.md at build time and drawn from a parsed tree (src/lib/markdown.ts), so no HTML from a file is injected.
// A sidebar per section, search across every page, contents for the page, previous/next, and print styles.
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useConfig } from "../config/context";
import { assetUrl } from "../lib/asset";
import { buildDocs, DOC_SECTIONS, docHref, readDocRoute, resolveLink, searchDocs, type DocPage } from "../lib/docs";
import type { Block, Inline } from "../lib/markdown";
import { SITE } from "../site";
import AppearanceControls from "../components/AppearanceControls";

const FILES = import.meta.glob("/docs/{user-guide,admin,developer}/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const PAGES = buildDocs(FILES);

export default function Docs({ hash, signedIn }: { hash: string; signedIn: boolean }) {
  const { brand } = useConfig();
  const route = readDocRoute(hash);
  const page = PAGES.find((p) => p.section === route.section && p.slug === route.slug) ?? PAGES.find((p) => p.section === route.section) ?? PAGES[0];
  const [q, setQ] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const results = useMemo(() => searchDocs(PAGES, q), [q]);
  const inSection = PAGES.filter((p) => p.section === page.section);
  const at = inSection.indexOf(page);
  const prev = inSection[at - 1];
  const next = inSection[at + 1];
  const toc = page.blocks.filter((b): b is Extract<Block, { t: "h" }> => b.t === "h" && b.level === 2);

  useEffect(() => {
    document.title = `${page.title} · ${SITE.name} docs`;
  }, [page]);
  useEffect(() => {
    setNavOpen(false);
    setQ("");
    if (route.anchor) {
      document.getElementById(route.anchor)?.scrollIntoView({ block: "start" });
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash, route.anchor]);

  return (
    <div className="dx">
      <header className="dx-bar">
        <a className="dx-brand" href="#/docs">
          <img src={assetUrl(brand.logo)} alt="" />
          <span><strong>{SITE.name}</strong> <small>Documentation</small></span>
        </a>
        <div className="dx-bar-tools">
          <button type="button" className="dx-menu" onClick={() => setNavOpen((o) => !o)} aria-expanded={navOpen} aria-controls="dx-nav">Contents</button>
          <AppearanceControls />
          <a className="btn-ghost btn-sm" href={signedIn ? "#/dashboard" : "#/"}>{signedIn ? "Dashboard" : "Home"}</a>
        </div>
      </header>

      <div className="dx-body">
        <nav id="dx-nav" className={`dx-nav${navOpen ? " is-open" : ""}`} aria-label="Documentation">
          <label className="dx-search">
            <span className="sr-only">Search the documentation</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the docs…" />
          </label>
          {DOC_SECTIONS.map((s) => (
            <div key={s.id} className="dx-sec">
              <a className={`dx-sec-title${page.section === s.id ? " is-on" : ""}`} href={docHref(s.id, "README")}>{s.label}</a>
              {page.section === s.id && (
                <ul>
                  {PAGES.filter((p) => p.section === s.id).map((p) => (
                    <li key={p.slug}>
                      <a href={docHref(p.section, p.slug)} aria-current={p === page ? "page" : undefined}>{p.slug === "README" ? "Overview" : p.title}</a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>

        <main className="dx-main">
          {q.trim() ? (
            <section aria-live="polite">
              <h1 className="dx-h1">Search</h1>
              {results.length ? (
                <ul className="dx-results">
                  {results.map((r) => (
                    <li key={r.page.section + r.page.slug}>
                      <a href={docHref(r.page.section, r.page.slug)} onClick={() => setQ("")}>
                        <strong>{r.page.title}</strong>
                        <small>{DOC_SECTIONS.find((s) => s.id === r.page.section)?.label}</small>
                        <span>{r.snippet}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nothing matches “{q}”. Try fewer or different words.</p>
              )}
            </section>
          ) : (
            <article className="dx-article">
              <p className="dx-crumb">{DOC_SECTIONS.find((s) => s.id === page.section)?.label}</p>
              <Blocks blocks={page.blocks} page={page} />
              <nav className="dx-pager" aria-label="Previous and next">
                {prev ? <a href={docHref(prev.section, prev.slug)}><small>Previous</small>{prev.slug === "README" ? "Overview" : prev.title}</a> : <span />}
                {next ? <a className="is-next" href={docHref(next.section, next.slug)}><small>Next</small>{next.title}</a> : <span />}
              </nav>
            </article>
          )}
        </main>

        {!q.trim() && toc.length > 2 && (
          <aside className="dx-toc" aria-label="On this page">
            <p>On this page</p>
            <ul>
              {toc.map((h) => <li key={h.id}><a href={docHref(page.section, page.slug, h.id)}>{h.text}</a></li>)}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}

function Blocks({ blocks, page }: { blocks: Block[]; page: DocPage }) {
  return <>{blocks.map((b, i) => <BlockView key={i} b={b} page={page} />)}</>;
}

function BlockView({ b, page }: { b: Block; page: DocPage }): ReactNode {
  switch (b.t) {
    case "h": {
      const H = `h${Math.min(b.level, 4)}` as "h1" | "h2" | "h3" | "h4";
      return <H id={b.id} className={b.level === 1 ? "dx-h1" : undefined}><Inlines c={b.c} page={page} /></H>;
    }
    case "p":
      return <p><Inlines c={b.c} page={page} /></p>;
    case "code":
      return <pre className="dx-code"><code>{b.v}</code></pre>;
    case "quote":
      return <blockquote><Blocks blocks={b.c} page={page} /></blockquote>;
    case "hr":
      return <hr />;
    case "list": {
      const items = b.items.map((it, i) => (
        // a one-paragraph item renders without a <p>, so simple lists stay tight
        <li key={i}>{it.length === 1 && it[0].t === "p" ? <Inlines c={it[0].c} page={page} /> : <Blocks blocks={it} page={page} />}</li>
      ));
      return b.ordered ? <ol start={b.start}>{items}</ol> : <ul>{items}</ul>;
    }
    case "table":
      return (
        <div className="dx-table">
          <table>
            <thead><tr>{b.head.map((c, i) => <th key={i}><Inlines c={c} page={page} /></th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inlines c={c} page={page} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}

function Inlines({ c, page }: { c: Inline[]; page: DocPage }) {
  return (
    <>
      {c.map((n, i) => {
        if (n.t === "text") return <Fragment key={i}>{n.v}</Fragment>;
        if (n.t === "code") return <code key={i}>{n.v}</code>;
        if (n.t === "b") return <strong key={i}><Inlines c={n.c} page={page} /></strong>;
        if (n.t === "i") return <em key={i}><Inlines c={n.c} page={page} /></em>;
        const r = resolveLink(page, n.href);
        if (r.kind === "external") return <a key={i} href={r.href} target="_blank" rel="noopener noreferrer"><Inlines c={n.c} page={page} /></a>;
        if (r.kind === "doc") return <a key={i} href={r.href}><Inlines c={n.c} page={page} /></a>;
        return <span key={i}><Inlines c={n.c} page={page} /></span>;
      })}
    </>
  );
}
