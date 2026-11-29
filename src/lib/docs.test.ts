import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brokenLinks, buildDocs, DOC_SECTIONS, readDocRoute, resolveLink, searchDocs } from "./docs";
import { inline, parse } from "./markdown";

const files: Record<string, string> = {};
for (const s of DOC_SECTIONS) {
  for (const f of readdirSync(join("docs", s.id))) if (f.endsWith(".md")) files[`docs/${s.id}/${f}`] = readFileSync(join("docs", s.id, f), "utf8");
}
const pages = buildDocs(files);

describe("documentation", () => {
  it("has a first page and a title on every page in each section", () => {
    for (const s of DOC_SECTIONS) expect(pages.find((p) => p.section === s.id)?.slug).toBe("README");
    // the title comes from the page's # heading, not the file name
    for (const p of pages) expect(p.title, `${p.section}/${p.slug}`).not.toBe(p.slug);
  });

  it("links only to pages and headings that exist", () => {
    expect(brokenLinks(pages)).toEqual([]);
  });

  it("turns links into #/docs routes and back", () => {
    expect(resolveLink({ section: "user-guide", slug: "faq" }, "../admin/03-accounts.md#server-only-sign-in")).toMatchObject({ kind: "doc", href: "#/docs/admin/03-accounts/server-only-sign-in" });
    expect(resolveLink({ section: "admin", slug: "README" }, "01-deploy.md").kind).toBe("doc");
    expect(resolveLink({ section: "admin", slug: "README" }, "javascript:alert(1)").kind).toBe("broken");
    expect(readDocRoute("#/docs")).toEqual({ section: "user-guide", slug: "README", anchor: undefined });
    expect(readDocRoute("#/docs/admin/03-accounts/server-only-sign-in")).toEqual({ section: "admin", slug: "03-accounts", anchor: "server-only-sign-in" });
  });

  it("finds pages by words", () => {
    expect(searchDocs(pages, "brand look")[0].page.slug).toBe("17-brand-look");
  });
});

describe("markdown", () => {
  it("reads inline marks without touching snake_case", () => {
    expect(inline("**Save** a `KEY_NAME` in *the* [file](a.md) like snake_case_name")).toEqual([
      { t: "b", c: [{ t: "text", v: "Save" }] },
      { t: "text", v: " a " },
      { t: "code", v: "KEY_NAME" },
      { t: "text", v: " in " },
      { t: "i", c: [{ t: "text", v: "the" }] },
      { t: "text", v: " " },
      { t: "a", href: "a.md", c: [{ t: "text", v: "file" }] },
      { t: "text", v: " like snake_case_name" },
    ]);
  });

  it("nests tables and code inside list items, and keeps raw HTML as text", () => {
    const md = "1. First\n\n   | a | b |\n   |---|---|\n   | 1 | 2 |\n2. Second\n   ```bash\n   npm test\n   ```\n\n<script>x</script>";
    const bs = parse(md);
    expect(bs[0]).toMatchObject({ t: "list", ordered: true, items: [[{ t: "p" }, { t: "table" }], [{ t: "p" }, { t: "code", v: "npm test" }]] });
    expect(bs[1]).toEqual({ t: "p", c: [{ t: "text", v: "<script>x</script>" }] });
  });
});
