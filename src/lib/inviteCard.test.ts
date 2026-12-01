import { describe, expect, it } from "vitest";
import { contrast } from "./brandLook";
import { alignEls, CARD_FONTS, CARD_PALETTES, duplicateEls, groupEls, imageEl, panCrop, photoRect, recolourCard, withGroups, CARD_MASKS, CARD_ORNAMENTS, CARD_SHAPES, cardImages, cleanCard, fillTokens, layoutText, reorderEls, resizeEl, TEMPLATE_GROUPS, TEMPLATES, textEl, type Measure } from "./inviteCard";
import { FONT_IDS, MASK_IDS, ORN_IDS, SHAPE_IDS } from "../../server/card";
import type { CardEl } from "../types";

// every character 10 units wide at size 20, whatever the font
const measure: Measure = (s, _f, size) => s.length * size * 0.5;

describe("invitation card", () => {
  it("fills tokens and drops a line whose token has no value", () => {
    const v = { couple: "Anjali & Rahul", date: "12 February 2027" };
    expect(fillTokens("{couple}\nDear {guest}\n{date}", v)).toBe("Anjali & Rahul\n12 February 2027");
    expect(fillTokens("Dear {guest}", { guest: "Priya" })).toBe("Dear Priya");
  });

  it("wraps text to its box and keeps explicit line breaks", () => {
    const el = { w: 100, font: "inter" as const, size: 20, weight: 400 as const, italic: false, line: 1.5, spacing: 0 };
    const out = layoutText(el, "one two three\nfour", measure);
    expect(out.lines.map((l) => l.text)).toEqual(["one two", "three", "four"]);
    expect(out.height).toBe(90);
  });

  it("resizes from a corner keeping a picture's shape, and keeps the opposite corner in place", () => {
    const img: CardEl = { id: "a", t: "image", src: "abcdef12", x: 100, y: 100, w: 100, h: 50, rot: 0, mask: "none", fit: "cover" };
    const out = resizeEl(img, "se", 100, 0);
    expect(out.w / out.h).toBeCloseTo(2);
    expect(out.x - out.w / 2).toBeCloseTo(50);
    expect(out.y - out.h / 2).toBeCloseTo(75);
  });

  it("aligns and restacks", () => {
    const a = textEl("a", { id: "a", x: 100, w: 100 });
    const b = textEl("b", { id: "b", x: 400, w: 200 });
    const left = alignEls([a, b], ["a", "b"], "left", { w: 1000, h: 1400 });
    expect(left[1].x - left[1].w / 2).toBe(50);
    expect(reorderEls([a, b], ["a"], "front").map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("cleans a card: drops unknown fields and bad values, caps pictures", () => {
    const raw = {
      bg: { color: "red", image: "bgimg001" },
      els: [
        { id: "t1", t: "text", text: "Hi\u0000", font: "comic", size: 9999, color: "#ABCDEF", weight: 900, evil: "<script>" },
        { id: "i1", t: "image", src: "../etc" },
        ...Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, t: "image", src: `photo00${i}` })),
      ],
    };
    const c = cleanCard(raw)!;
    expect(c.bg.color).toBe("#ffffff");
    const t = c.els[0] as Extract<CardEl, { t: "text" }>;
    expect(t).toMatchObject({ text: "Hi ", font: "cormorant", size: 400, color: "#abcdef", weight: 400 });
    expect("evil" in t).toBe(false);
    expect(cardImages(c)).toHaveLength(5);
  });

  it("keeps the server's card lists in step", () => {
    expect([...FONT_IDS]).toEqual(CARD_FONTS.map((f) => f.id));
    expect([...ORN_IDS]).toEqual(CARD_ORNAMENTS.map((o) => o.id));
    expect([...SHAPE_IDS]).toEqual(CARD_SHAPES.map((s) => s.id));
    expect([...MASK_IDS]).toEqual(CARD_MASKS.map((m) => m.id));
  });

  it("ships templates that are already clean, each in a group", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const g of TEMPLATE_GROUPS) expect(TEMPLATES.some((t) => t.group === g.id), g.id).toBe(true);
    for (const t of TEMPLATES) {
      const card = t.card();
      expect(cleanCard(card), t.id).toEqual(card);
    }
  });

  it("keeps a framed photo covering its frame wherever it's moved or zoomed", () => {
    const frame = imageEl("abcdef12", { w: 1600, h: 900 }, { x: 500, y: 500, w: 300, h: 400 });
    for (const zoom of [1, 1.5, 4])
      for (const x of [0, 0.5, 1])
        for (const y of [0, 1]) {
          const r = photoRect({ ...frame, crop: { x, y, zoom } })!;
          expect(r.x).toBeLessThanOrEqual(350.001);
          expect(r.y).toBeLessThanOrEqual(300.001);
          expect(r.x + r.w).toBeGreaterThanOrEqual(649.999);
          expect(r.y + r.h).toBeGreaterThanOrEqual(699.999);
        }
    expect(photoRect({ ...frame, ar: undefined })).toBeNull();
    // dragging right shows more of the photo's left side, and stops at its edge
    expect(panCrop(frame, { x: 0.5, y: 0.5, zoom: 1 }, 50, 0).x).toBeLessThan(0.5);
    expect(panCrop(frame, { x: 0.5, y: 0.5, zoom: 1 }, 5000, 0).x).toBe(0);
  });

  it("recolours a card into a palette that stays readable", () => {
    for (const p of CARD_PALETTES)
      for (const bg of [p.bg, p.bg2]) {
        expect(contrast(p.ink, bg), `${p.id} ink`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.ink2, bg), `${p.id} ink2`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.accent, bg), `${p.id} accent`).toBeGreaterThanOrEqual(3);
      }
    const p = CARD_PALETTES.find((x) => x.id === "emerald")!;
    for (const t of TEMPLATES) {
      const out = recolourCard(t.card(), p);
      const used = out.els.flatMap((e) => (e.t === "text" ? [e.color] : e.t === "orn" ? [e.color, e.color2] : e.t === "shape" ? [e.fill, e.stroke] : [])).filter(Boolean);
      for (const c of used) expect([p.ink, p.ink2, p.accent, p.soft], t.id).toContain(c);
      expect(out.bg.color).toBe(p.bg);
    }
  });

  it("groups elements, picks whole groups and copies them as a new group", () => {
    const els: CardEl[] = [textEl("a", { id: "aa" }), textEl("b", { id: "bb" }), textEl("c", { id: "cc" })];
    const grouped = groupEls(els, ["aa", "bb"], true);
    expect(withGroups(grouped, ["aa"]).sort()).toEqual(["aa", "bb"]);
    expect(withGroups(grouped, ["cc"])).toEqual(["cc"]);
    const copies = duplicateEls(grouped.slice(0, 2));
    expect(copies[0].group).toBe(copies[1].group);
    expect(copies[0].group).not.toBe(grouped[0].group);
    expect(groupEls(grouped, ["aa", "bb"], false).every((e) => !e.group)).toBe(true);
  });

  it("cleans a photo's crop and keeps groups", () => {
    const c = cleanCard({ w: 1000, h: 1400, bg: { color: "#ffffff" }, els: [
      { id: "p1", t: "image", src: "abcdef12", x: 1, y: 1, w: 10, h: 10, rot: 0, mask: "heart", fit: "cover", ar: 99, crop: { x: 3, y: -1, zoom: 9 }, group: "g1" },
    ] })!;
    expect(c.els[0]).toMatchObject({ ar: 10, crop: { x: 1, y: 0, zoom: 4 }, group: "g1", mask: "heart" });
  });
});
