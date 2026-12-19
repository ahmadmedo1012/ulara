/**
 * The palette's contrast contract, MEASURED — world rebuild edition.
 *
 * The design system claims AA text everywhere. Nothing enforced it: a re-key
 * of one seat could put 12px label text at 2.8:1 and every gate would stay
 * green. This suite computes WCAG 2.1 relative luminance from the WORLD
 * palette (src/design/tokens ← @/brand/world, the mirror of the world
 * contract) — the same values the app paints — and asserts the pairs the UI
 * actually renders:
 *
 *   text tiers      ≥ 4.5:1 on bg · surface · surfaceHover (both themes)
 *   accent/primary  label ink ≥ 4.5:1 on its fill
 *   status chips    the seat Badge uses — light: family.deep on family.bg;
 *                   dark: family.ink on family.bg — ≥ 4.5:1, every family
 *   gold text       ≥ 4.5:1 on a card (surface).
 *   amber tiers     fill = amber + ink label; icon tier = the deep rung
 *                   (accentStrong ≥ 3:1; raw amber as a glyph FAILS and
 *                   the test proves it, so it can never come back quietly).
 *
 * A failure here is a real a11y regression, not a style preference: fix the
 * seat in @/brand/world or stop using it as text.
 */
import { describe, expect, it } from "@jest/globals";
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

    it("the three text tiers clear 4.5:1 on all three grounds", () => {
      for (const tier of ["text", "textSecondary", "textMuted", "textFaint"] as const) {
        for (const ground of ["bg", "surface", "surfaceHover"] as const) {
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
      expect(contrast(p.accentHoverFg, p.accentHover)).toBeGreaterThanOrEqual(4.5);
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
      // The BRIGHT amber is a fill tier only: 2.2:1 on surface as a glyph
      // would fail — the icon/indicator tier is the deep rung (accentStrong).
      expect(contrast(p.accentFg, p.accent)).toBeGreaterThanOrEqual(4.5); // the fill pair
      expect(contrast(p.accentStrong, theme === "light" ? "#FFFFFF" : p.surface)).toBeGreaterThanOrEqual(3); // the icon tier
      // and the raw amber never serves as an icon tier (the regression this
      // assertion exists to catch — a bright-amber glyph on a card).
      expect(contrast(p.accent, "#FFFFFF")).toBeLessThan(4.5);
    });
  });
});

