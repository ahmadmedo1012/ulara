/** WCAG proof for the real paint pairs on Terminal's native surfaces. */
import { describe, expect, it } from "@jest/globals";
import { ds, statusTones } from "./tokens";
import { lectureStagePaint } from "../features/student/lecture-stage-paint";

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

function over(foreground: string, background: string, alpha: number): string {
  const bytes = (hex: string) => hex.slice(1).match(/../g)!.map((c) => parseInt(c, 16));
  const bottom = bytes(background);
  return `#${bytes(foreground).map((c, i) =>
    Math.round(c * alpha + bottom[i] * (1 - alpha)).toString(16).padStart(2, "0")
  ).join("")}`;
}

describe("lecture stage over video", () => {
  it("keeps overlay text, icons and all timeline segments visible on black and white frames", () => {
    const { background, foreground, scrimOpacity, trackOpacity, bufferOpacity, playedOpacity } = lectureStagePaint;
    expect(background).toBe(ds.dark.bg);
    expect(foreground).toBe(ds.dark.text);
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
    for (const frame of ["#000000", "#FFFFFF"]) {
      const scrim = over(background, frame, scrimOpacity);
      const track = over(foreground, scrim, trackOpacity);
      // Buffered and played fills are layered on top of that track.
      const buffer = over(foreground, track, bufferOpacity);
      const played = over(foreground, buffer, playedOpacity);
      expect(contrast(foreground, scrim)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(track, scrim)).toBeGreaterThanOrEqual(3);
      expect(contrast(buffer, scrim)).toBeGreaterThan(contrast(track, scrim));
      expect(contrast(played, scrim)).toBeGreaterThan(contrast(buffer, scrim));
    }
  });
});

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
      expect(contrast(p.goldInk, p.bg)).toBeGreaterThanOrEqual(4.5);
    });

    it("icon-tier tones clear the 3:1 non-text threshold on their tint", () => {
      for (const family of FAMILIES) {
        const tone = statusTones[theme][family];
        expect(contrast(tone.ink, tone.bg)).toBeGreaterThanOrEqual(3);
      }
    });

    it("keeps lime fill separate from the legible icon/indicator seat", () => {
      expect(contrast(p.accentFg, p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accentStrong, p.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(p.accent, "#FFFFFF")).toBeLessThan(3);
    });
  });
});

