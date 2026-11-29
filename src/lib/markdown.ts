// A small Markdown reader for the documentation pages (#/docs). It turns our own docs into a plain tree that the page
// renders as React elements, so no HTML string is ever injected: raw HTML in a doc shows as text. It covers what the
// docs use: headings, paragraphs, nested lists (with paragraphs, tables and code inside items), tables, fenced code,
// block quotes, rules, and inline code, bold, italic and links.

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "b"; c: Inline[] }
  | { t: "i"; c: Inline[] }
  | { t: "a"; href: string; c: Inline[] };

export type Block =
  | { t: "h"; level: number; id: string; c: Inline[]; text: string }
  | { t: "p"; c: Inline[] }
  | { t: "code"; lang: string; v: string }
  | { t: "quote"; c: Block[] }
  | { t: "hr" }
  | { t: "list"; ordered: boolean; start: number; items: Block[][] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

/** "Brand look & you" → "brand-look-you", the way GitHub names heading anchors */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");
}

// ---------- inline ----------
export function inline(src: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ t: "text", v: text });
    text = "";
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const rest = src.slice(i);
    if (ch === "\\" && i + 1 < src.length && /[\\`*_[\]()#|>-]/.test(src[i + 1])) {
      text += src[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i) {
        flush();
        out.push({ t: "code", v: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (rest.startsWith("**")) {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: "b", c: inline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if ((ch === "*" || ch === "_") && src[i + 1] !== " " && src[i + 1] !== ch) {
      // _ only at a word boundary, so snake_case stays as written
      const okStart = ch === "*" || i === 0 || /\W/.test(src[i - 1]);
      const end = src.indexOf(ch, i + 1);
      if (okStart && end > i + 1 && src[end - 1] !== " " && (ch === "*" || end + 1 >= src.length || /\W/.test(src[end + 1]))) {
        flush();
        out.push({ t: "i", c: inline(src.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (ch === "[") {
      const m = /^\[([^\]]*)\]\(([^)\s]*)\)/.exec(rest);
      if (m) {
        flush();
        out.push({ t: "a", href: m[2], c: inline(m[1]) });
        i += m[0].length;
        continue;
      }
    }
    text += ch;
    i++;
  }
  flush();
  return out;
}

export function plain(c: Inline[]): string {
  return c.map((n) => (n.t === "text" || n.t === "code" ? n.v : plain(n.c))).join("");
}

// ---------- blocks ----------
const LIST = /^( {0,3})([-*+]|\d+[.)])\s+(.*)$/;
const indentOf = (l: string) => l.length - l.trimStart().length;
const isRow = (l: string) => l.trim().startsWith("|");
const isSep = (l: string | undefined) => !!l && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => {
  let s = l.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  // split on | that isn't escaped or inside `code`
  const out: string[] = [];
  let cur = "";
  let code = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "`") {
      code = !code;
      cur += "`";
    } else if (s[i] === "|" && !code) {
      out.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  out.push(cur.trim());
  return out;
};

function startsBlock(l: string, next?: string) {
  const s = l.trimStart();
  return /^#{1,6}\s/.test(s) || s.startsWith("```") || s.startsWith(">") || LIST.test(l) || /^(-{3,}|\*{3,})\s*$/.test(s) || (isRow(l) && isSep(next));
}

export function parse(md: string): Block[] {
  return blocks(md.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"));
}

function blocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const s = line.trim();
    if (!s) {
      i++;
      continue;
    }
    // fenced code
    if (s.startsWith("```")) {
      const pad = indentOf(line);
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) body.push(lines[i].slice(Math.min(pad, indentOf(lines[i])))), i++;
      i++;
      out.push({ t: "code", lang: s.slice(3).trim(), v: body.join("\n") });
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(s);
    if (h) {
      const c = inline(h[2]);
      const text = plain(c);
      out.push({ t: "h", level: h[1].length, id: slug(text), c, text });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(s)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }
    if (s.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) body.push(lines[i].trim().replace(/^>\s?/, "")), i++;
      out.push({ t: "quote", c: blocks(body) });
      continue;
    }
    if (isRow(line) && isSep(lines[i + 1])) {
      const head = cells(line).map(inline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && isRow(lines[i])) rows.push(cells(lines[i]).map(inline)), i++;
      out.push({ t: "table", head, rows });
      continue;
    }
    const m = LIST.exec(line);
    if (m) {
      const ordered = /\d/.test(m[2]);
      const start = ordered ? parseInt(m[2], 10) : 1;
      const items: Block[][] = [];
      while (i < lines.length) {
        const im = LIST.exec(lines[i]);
        if (!im || /\d/.test(im[2]) !== ordered || indentOf(lines[i]) > 3) break;
        const width = im[1].length + im[2].length + 1;
        const body = [im[3]];
        i++;
        while (i < lines.length) {
          const l = lines[i];
          if (!l.trim()) {
            // a blank line: the item goes on only if the next text is indented under it
            const nxt = lines.slice(i + 1).find((x) => x.trim());
            if (nxt !== undefined && indentOf(nxt) >= 2) {
              body.push("");
              i++;
              continue;
            }
            break;
          }
          if (indentOf(l) >= 2) {
            body.push(l.slice(Math.min(indentOf(l), width)));
            i++;
            continue;
          }
          // a lazy continuation of the item's paragraph
          if (body[body.length - 1].trim() && !startsBlock(l, lines[i + 1])) {
            body.push(l);
            i++;
            continue;
          }
          break;
        }
        items.push(blocks(body));
        // blank lines between items keep the list going
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && LIST.test(lines[j]) && indentOf(lines[j]) <= 3 && /\d/.test(LIST.exec(lines[j])![2]) === ordered) i = j;
      }
      out.push({ t: "list", ordered, start, items });
      continue;
    }
    // paragraph
    const para: string[] = [s];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1])) para.push(lines[i].trim()), i++;
    out.push({ t: "p", c: inline(para.join(" ")) });
  }
  return out;
}

/** the page's title (its first # heading) */
export function titleOf(md: string): string {
  const m = /^#\s+(.+)$/m.exec(md);
  return m ? plain(inline(m[1].trim())) : "";
}

/** every link target in a document, for checking */
export function linksOf(bs: Block[]): string[] {
  const out: string[] = [];
  const walk = (c: Inline[]) => c.forEach((n) => (n.t === "a" ? (out.push(n.href), walk(n.c)) : n.t === "b" || n.t === "i" ? walk(n.c) : undefined));
  const go = (b: Block) => {
    if (b.t === "h" || b.t === "p") walk(b.c);
    else if (b.t === "quote") b.c.forEach(go);
    else if (b.t === "list") b.items.forEach((it) => it.forEach(go));
    else if (b.t === "table") [b.head, ...b.rows].forEach((r) => r.forEach(walk));
  };
  bs.forEach(go);
  return out;
}

/** every heading id in a document */
export function anchorsOf(bs: Block[]): string[] {
  const out: string[] = [];
  const go = (b: Block) => {
    if (b.t === "h") out.push(b.id);
    else if (b.t === "quote") b.c.forEach(go);
    else if (b.t === "list") b.items.forEach((it) => it.forEach(go));
  };
  bs.forEach(go);
  return out;
}

/** the plain text of a document, for search */
export function textOf(bs: Block[]): string {
  const parts: string[] = [];
  const go = (b: Block) => {
    if (b.t === "h" || b.t === "p") parts.push(plain(b.c));
    else if (b.t === "code") parts.push(b.v);
    else if (b.t === "quote") b.c.forEach(go);
    else if (b.t === "list") b.items.forEach((it) => it.forEach(go));
    else if (b.t === "table") [b.head, ...b.rows].forEach((r) => r.forEach((c) => parts.push(plain(c))));
  };
  bs.forEach(go);
  return parts.join("\n");
}
