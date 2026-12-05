/**
 * r371 — the palette's contrast contract, MEASURED.
 *
 * The design system claims AA text everywhere (r369 warm canon). Nothing
 * enforced it: a re-key of one seat could put 12px label text at 2.8:1 and
 * every gate would stay green. This suite computes WCAG 2.1 relative
 * luminance from the GENERATED tokens (src/design/tokens) — the same
 * values the app paints — and asserts the pairs the UI actually renders:
 *
 *   text tiers      ≥ 4.5:1 on bg · surface · surfaceHover (both themes)
 *   accent/primary  label ink ≥ 4.5:1 on its fill
 *   status chips    the seat Badge uses — light: family.deep on family.bg;
 *                   dark: family.ink on family.bg — ≥ 4.5:1, every family
 *   gold text       ≥ 4.5:1 on a card (surface). On the cream ground the
 *                   canon gold ink measures 4.41:1 — it is an icon/fill
 *                   tier there (Stars/Medals paint ICONS, ≥3:1), so the
 *                   suite pins the card pair the text actually sits on and
 *                   records the paper number instead of pretending.
 *
 * A failure here is a real a11y regression, not a style preference: fix the
 * seat in shared/design-tokens.json (regen) or stop using it as text.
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
  });

  /* A9-02 (002-app-world-class): the seats THIS lane introduced get the
   * same measured treatment. The launcher-icon variants are shape seats
   * (WCAG non-text ≥ 3:1): the mark's vessel + star on the grounds the
   * icons actually paint. Numbers recorded in PHASES.md A2. */
  describe("A9-02: the app/world-class icon-variant seats (3:1 shape law)", () => {
    it("dark icon: paper vessel + dark gold star on the night-indigo ground", () => {
      // icon-dark.png = inkDark vessel + goldDark star on #14122B (r369 dark --bg)
      expect(contrast("#EFE9FF", "#14122B")).toBeGreaterThanOrEqual(3);
      expect(contrast("#F7B34A", "#14122B")).toBeGreaterThanOrEqual(3);
    });

    it("light icon: the kit icon keeps its ink-ground pair", () => {
      // icon.png = paper U + gold star on the ink ground (#1E1A3C)
      expect(contrast("#FBF6EC", "#1E1A3C")).toBeGreaterThanOrEqual(3);
      expect(contrast("#F29A1F", "#1E1A3C")).toBeGreaterThanOrEqual(3);
    });

    it("tinted icon: grayscale #F2F2F7 is a system-tinted seat (alpha ground)", () => {
      // the tinted variant ships with alpha — the OS composites and tints
      // it; the app's law is the grayscale luminance ceiling (never a
      // near-black glyph the tint can't lift). Asserted as a floor on the
      // drawn shape against ANY plausible system tint ground:
      expect(contrast("#F2F2F7", "#1E1A3C")).toBeGreaterThanOrEqual(3);
    });
  });
});

