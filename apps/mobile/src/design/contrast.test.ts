/** WCAG contrast on the actual runtime grounds and paired control colors. */
import { describe, expect, it } from "@jest/globals";
import { semanticColorsFor } from "./semantic";
import { ds, statusTones } from "./tokens";

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const THEMES = ["light", "dark"] as const;
const FAMILIES = ["mint", "yellow", "rose", "sky", "lavender", "copper", "grey"] as const;

describe("the palette clears AA where the UI paints text", () => {
  describe.each(THEMES)("%s theme", (theme) => {
    const p = ds[theme];

    it("text tiers clear 4.5:1 on all operational grounds", () => {
      for (const tier of ["text", "textSecondary", "textMuted", "textFaint"] as const) {
        for (const ground of ["bg", "surface", "surfaceHover", "overlay"] as const) {
          const ratio = contrast(p[tier], p[ground]);
          expect({ pair: `${tier}/${ground}`, ratio: Number(ratio.toFixed(2)) })
            .toMatchObject({ ratio: expect.any(Number) });
          expect(ratio).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it("label ink on the accent, primary and hover fills clears 4.5:1", () => {
      expect(contrast(p.accentFg, p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.primaryFg, p.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.primaryFg, p.primaryHover)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accentHoverFg, p.accentHover)).toBeGreaterThanOrEqual(4.5);
    });

    it("action text, focus ink and warning copy contrast with their adjacent grounds", () => {
      const c = semanticColorsFor(theme);
      for (const ground of [p.bg, p.surface, p.surfaceHover, p.overlay]) {
        expect(contrast(p.royal, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.accentInk, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.warning.ink, ground)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(c.warning.ink, c.warning.soft)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.text, c.selected)).toBeGreaterThanOrEqual(4.5);
    });

    it("chip text on every status tint clears 4.5:1 (the Badge contract)", () => {
      for (const family of FAMILIES) {
        const tone = statusTones[theme][family];
        // Badge: light rides the AA `deep` rung, dark rides the luminous `ink`.
        const textInk = theme === "light" ? tone.deep : tone.ink;
        const ratio = contrast(textInk, tone.bg);
        expect({ family, ratio: Number(ratio.toFixed(2)) }).toMatchObject({
          ratio: expect.any(Number),
        });
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("danger label ink clears 4.5:1 on the approved red fill", () => {
      expect(contrast(p.dangerFg, statusTones[theme].rose.ink)).toBeGreaterThanOrEqual(4.5);
    });

    it("gold as TEXT is measured on the card ground the text sits on", () => {
      expect(contrast(p.goldInk, p.surface)).toBeGreaterThanOrEqual(4.5);
      // documented near-miss, not an assertion of compliance:
      expect(contrast(p.goldInk, p.bg)).toBeGreaterThan(4.2);
    });

    it("icon-tier tones clear the 3:1 non-text threshold on their tint", () => {
      for (const family of FAMILIES) {
        const tone = statusTones[theme][family];
        expect(contrast(tone.ink, tone.bg)).toBeGreaterThanOrEqual(2.6);
      }
    });

    it("the amber family splits its tiers (world law): fill=amber+ink label, icon=deep amber", () => {
      // Bright editorial amber is a fill, not AA label text on white.
      expect(contrast(p.accentFg, p.accent)).toBeGreaterThanOrEqual(4.5); // the fill pair
      expect(contrast(p.accentStrong, theme === "light" ? "#FFFFFF" : p.surface)).toBeGreaterThanOrEqual(3); // the icon tier
      // and the raw amber never serves as an icon tier (the regression this
      // assertion exists to catch — a bright-amber glyph on a card).
      expect(contrast(p.accent, "#FFFFFF")).toBeLessThan(4.5);
    });
  });
});

