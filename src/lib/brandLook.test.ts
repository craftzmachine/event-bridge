import { describe, expect, it } from "vitest";
import { PRESETS, contrast, deriveTokens, fixContrast, lookCss, mix, validateLook } from "./brandLook";

describe("brand look", () => {
  it("does colour maths the WCAG way", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    const fixed = fixContrast("#d8c39a", "#ffffff", 4.5);
    expect(contrast(fixed, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("gives every preset readable text, accent text and button text", () => {
    for (const p of PRESETS) {
      const t = deriveTokens(p.look).tokens;
      expect(contrast(t["--ink"], t["--paper"]), p.id).toBeGreaterThanOrEqual(7);
      expect(contrast(t["--ink-2"], t["--paper"]), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["--gold-text"], t["--paper"]), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["--on-primary"], t["--primary"]), p.id).toBeGreaterThanOrEqual(4.5);
      for (const k of ["ok", "warn"]) {
        expect(contrast(t[`--${k}-ink`], t[`--${k}-soft`]), `${p.id} ${k}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t[`--${k}-ink`], t["--card"]), `${p.id} ${k}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("says when it had to adjust a colour, and writes the brand theme's CSS", () => {
    const pale = { ...PRESETS[0].look, accent: "#f3e1b0" };
    expect(deriveTokens(pale).adjusted.length).toBeGreaterThan(0);
    const css = lookCss(PRESETS[1].look);
    expect(css).toContain(':root[data-theme="brand"]{--paper:#fdf8f4');
    expect(css).toContain('[data-font="classic"]{--serif:"Playfair Display"');
  });

  it("accepts only a complete, well-formed look", () => {
    expect(validateLook(PRESETS[2].look)).toEqual(PRESETS[2].look);
    expect(validateLook({ ...PRESETS[2].look, accent: "red" })).toBeNull();
    expect(validateLook({ ...PRESETS[2].look, headingFont: "comic-sans" })).toBeNull();
    expect(validateLook(null)).toBeNull();
  });
});
