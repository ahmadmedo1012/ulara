/**
 * The semantic color layer contract — WORLD REBUILD pins.
 *
 * Pins: light/dark resolution of every seat (world contract values), the
 * tone-family mapping for the status triples, the no-shadows elevation
 * contract for presets, and the ADDITIVE theme.tsx extension.
 */
import { semanticColorsFor, semanticThemeFor, hairlinesFor, SHADOW_KEYS, type SemanticColors } from "./semantic";
import { ds, statusTones } from "./tokens";
import { themeFor } from "./theme";

const SEMANTIC_KEYS: (keyof SemanticColors)[] = [
  "surface",
  "surfaceElevated",
  "sunken",
  "textPrimary",
  "textSecondary",
  "textTertiary",
  "accent",
  "accentInk",
  "accentSoft",
  "accentFg",
  "success",
  "warning",
  "danger",
];

describe("semanticColorsFor — light/dark resolution", () => {
  it("resolves every seat in both themes (no undefined leaks to styles)", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      for (const key of SEMANTIC_KEYS) {
        expect(c[key]).toBeTruthy();
      }
    }
  });

  it("surfaces follow the two-surface rule (paper ground / card surface / sunken paper-3)", () => {
    const light = semanticColorsFor("light");
    expect(light.surface).toBe("#FBF6EC"); // --w-paper
    expect(light.surfaceElevated).toBe("#FFFDF8"); // --w-surface (r405 parity: the contract pole, was #FFFFFF)
    expect(light.sunken).toBe("#EBE0CB"); // --w-paper-3

    const dark = semanticColorsFor("dark");
    expect(dark.surface).toBe("#141126"); // --w-paper dark
    expect(dark.surfaceElevated).toBe("#1F1A3A"); // --w-surface dark
    expect(dark.sunken).toBe("#252045"); // --w-paper-3 dark
  });

  it("sunken is one step BELOW card-on-ground in both themes (never equal to the ground)", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      expect(c.sunken).not.toBe(c.surface);
      expect(c.sunken).not.toBe(c.surfaceElevated);
    }
  });

  it("text tiers are distinct inks (primary → secondary → tertiary)", () => {
    const light = semanticColorsFor("light");
    expect(light.textPrimary).toBe("#1E1A3C"); // --w-ink
    expect(light.textSecondary).toBe("#4B4768"); // --w-ink-2
    expect(light.textTertiary).toBe("#635E7B"); // the AA ink-3 derivation
    const dark = semanticColorsFor("dark");
    expect(dark.textPrimary).toBe("#F5EFE2"); // --w-ink dark
    expect(dark.textSecondary).toBe("#CFC8D8"); // --w-ink-2 dark
    expect(dark.textTertiary).toBe("#9A94B3"); // --w-ink-3 dark
  });
});

describe("the ONE signal", () => {
  it("is amber in light and lifted amber in dark (the world contract)", () => {
    expect(semanticColorsFor("light").accent).toBe("#F29A1F"); // --w-amber
    expect(semanticColorsFor("dark").accent).toBe("#F5A93A"); // --w-amber dark
  });

  it("the amber TEXT rung clears AA — the contract's --w-amber-text, never raw amber on paper", () => {
    /* The world contract: amber is a FILL (ink label on it), never small
       text on paper. r401 landed the rung in the contract itself:
       --w-amber-text = #8A4E05 light (6.15:1 on paper) · #F29A1F dark
       (8.28:1 on night); the app's accentInk rides those verbatim. */
    const light = semanticColorsFor("light");
    expect(light.accentInk).toBe("#8A4E05");
    expect(light.accentInk).not.toBe(light.accent);
    const dark = semanticColorsFor("dark");
    expect(dark.accent).toBe("#F5A93A");
    expect(dark.accentInk).toBe("#F29A1F");
  });

  it("the fg pairs ride the world seats — ink labels on amber, white on the ink slab, ink on night fills", () => {
    expect(ds.light.accentFg).toBe("#1E1A3C"); // ink on amber (7.43:1)
    expect(ds.light.primaryFg).toBe("#FFFFFF"); // white on the ink slab
    expect(ds.dark.accentFg).toBe("#141126"); // night ink on lifted amber
    expect(ds.dark.primaryFg).toBe("#141126"); // night ink on the night-ink slab
    expect(ds.light.accentHoverFg).toBe("#1E1A3C"); // ink on deep amber (5.19:1)
    expect(ds.dark.accentHoverFg).toBe("#141126");
    expect(ds.light.dangerFg).toBe("#FFFFFF"); // white on #C23A3A (5.3:1)
    expect(ds.dark.dangerFg).toBe("#141126"); // night ink on #F0807F (7.12:1)
  });
});

describe("status triples — tone-family mapping (text ink = the family deep rung)", () => {
  it("success/warning/danger resolve fill/soft/ink from the world tone families", () => {
    const light = semanticColorsFor("light");
    expect(light.success).toEqual({ fill: "#1F8F5F", soft: "#DDF3E8", ink: "#0C5C3C" }); // --w-ok family
    expect(light.warning).toEqual({ fill: "#B8680A", soft: "#FDE8C4", ink: "#7A4A06" }); // amber family
    expect(light.danger).toEqual({ fill: "#C23A3A", soft: "#FBE3E1", ink: "#8F2323" }); // --w-danger family

    const dark = semanticColorsFor("dark");
    expect(dark.success).toEqual({ fill: "#5CCB98", soft: "#123626", ink: "#A9E8CC" });
    expect(dark.warning).toEqual({ fill: "#F5A93A", soft: "#3A2A10", ink: "#F8D9A6" });
    expect(dark.danger).toEqual({ fill: "#F0807F", soft: "#3D1D1D", ink: "#F8C4C2" });
  });

  it("stays in sync with the tone families it resolves from", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      expect(c.success.soft).toBe(statusTones[name].mint.bg);
      expect(c.warning.fill).toBe(statusTones[name].yellow.ink);
      expect(c.danger.ink).toBe(statusTones[name].rose.deep);
    }
  });
});

describe("hairlines — elevation WITHOUT shadows", () => {
  it("border presets are the thinnest physical line and the 1px rule", () => {
    for (const name of ["light", "dark"] as const) {
      const h = hairlinesFor(name);
      expect(h.border.borderWidth).toBeGreaterThan(0);
      expect(h.border.borderWidth).toBeLessThanOrEqual(1);
      expect(h.border.borderColor).toBe(ds[name].border);
      expect(h.borderStrong.borderWidth).toBe(1);
      expect(h.borderStrong.borderColor).toBe(ds[name].rule);
      expect(h.separator.height).toBe(h.border.borderWidth);
      expect(h.separator.backgroundColor).toBe(ds[name].border);
    }
  });

  it("NO preset ever emits a shadow/elevation key (the ds contract)", () => {
    for (const name of ["light", "dark"] as const) {
      const h = hairlinesFor(name);
      const allStyles = [h.border, h.borderStrong, h.separator] as Record<string, unknown>[];
      for (const style of allStyles) {
        for (const key of SHADOW_KEYS) {
          expect(style).not.toHaveProperty(key);
        }
      }
    }
  });
});

describe("semanticThemeFor — the bundle + the additive theme.tsx extension", () => {
  it("bundles name + colors + hairlines for the requested theme", () => {
    const t = semanticThemeFor("dark");
    expect(t.name).toBe("dark");
    expect(t.colors).toEqual(semanticColorsFor("dark"));
    expect(t.hairlines).toEqual(hairlinesFor("dark"));
  });

  it("themeFor keeps its existing shape and ADDS `semantic` (no break)", () => {
    for (const name of ["light", "dark"] as const) {
      const t = themeFor(name);
      // the pre-R334 contract, byte-for-byte:
      expect(t.name).toBe(name);
      expect(t.palette).toBe(ds[name]);
      expect(t.tones).toBe(statusTones[name]);
      // the additive seat:
      expect(t.semantic).toEqual(semanticThemeFor(name));
    }
  });
});
