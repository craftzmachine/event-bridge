import { describe, expect, it } from "vitest";
import { alignEls, CARD_FONTS, CARD_MASKS, CARD_ORNAMENTS, CARD_SHAPES, cardImages, cleanCard, fillTokens, layoutText, reorderEls, resizeEl, TEMPLATE_GROUPS, TEMPLATES, textEl, type Measure } from "./inviteCard";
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
});
