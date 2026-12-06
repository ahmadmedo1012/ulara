/**
 * R334 2-f — the semantic color layer contract.
 *
 * Pins: light/dark resolution of every seat, the shared-JSON mapping for the
 * status triples, the no-shadows elevation contract, and the ADDITIVE
 * theme.tsx extension (existing consumers keep their exact shape).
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

  it("surfaces follow the ds two-surface rule (ground / card / sunken)", () => {
    const light = semanticColorsFor("light");
    expect(light.surface).toBe("#F3F1E9");
    expect(light.surfaceElevated).toBe("#FFFFFF");
    expect(light.sunken).toBe("#E3DED0");

    const dark = semanticColorsFor("dark");
    expect(dark.surface).toBe("#121212");
    expect(dark.surfaceElevated).toBe("#1D1D1D");
    expect(dark.sunken).toBe("#252525");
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
    expect(light.textPrimary).toBe("#121212");
    expect(light.textSecondary).toBe("#5E5649");
    expect(light.textTertiary).toBe("#6A6157");
    const dark = semanticColorsFor("dark");
    expect(dark.textPrimary).toBe("#F3F1E9");
    expect(dark.textSecondary).toBe("#C9C3B8");
    expect(dark.textTertiary).toBe("#A9A29A");
  });
});

describe("the ONE accent", () => {
  it("is imperial crimson in light and lifted crimson in dark (r397 Crimson & Engraved Ink)", () => {
    expect(semanticColorsFor("light").accent).toBe("#C82924");
    expect(semanticColorsFor("dark").accent).toBe("#E54842");
  });

  it("the accent text rung clears AA on its surface — light ink ≡ accent, dark splits fill #E54842 / ink #F06B65 (F-006)", () => {
    /* r397 canon-parity (deliberate contract update, LEDGER): the raw/ink
       split is RETIRED in light only. Dark keeps the measured F-006 split —
       accent TEXT rides #F06B65 (5.02–6.24:1 on the dark surfaces) while the
       accent FILL stays #E54842. The module already carries the web canon
       (web-parity.test.ts pins the pair web ↔ RN); this pin matched it. */
    const light = semanticColorsFor("light");
    expect(light.accentInk).toBe(light.accent);
    expect(light.accentInk).toBe("#C82924");
    const dark = semanticColorsFor("dark");
    expect(dark.accent).toBe("#E54842");
    expect(dark.accentInk).toBe("#F06B65");
  });

  it("the fg pairs ride the shared seats — white labels on crimson, ink labels on lifted crimson (r397 Crimson & Engraved Ink)", () => {
    expect(ds.light.accentFg).toBe("#FFFFFF");
    expect(ds.light.primaryFg).toBe("#FFFFFF");
    expect(ds.dark.accentFg).toBe("#121212");
    expect(ds.dark.primaryFg).toBe("#121212");
    expect(ds.light.accentHoverFg).toBe("#FFFFFF");
    expect(ds.dark.accentHoverFg).toBe("#121212");
    expect(ds.light.dangerFg).toBe("#FFFFFF");
    expect(ds.dark.dangerFg).toBe("#121212");
  });
});

describe("status triples — shared-JSON mapping (text ink = the family deep rung)", () => {
  it("success/warning/danger resolve fill/soft/ink from the tone families", () => {
    const light = semanticColorsFor("light");
    expect(light.success).toEqual({ fill: "#116938", soft: "#DFF3E6", ink: "#0B4726" });
    expect(light.warning).toEqual({ fill: "#7A5600", soft: "#FBF0CC", ink: "#523A00" });
    expect(light.danger).toEqual({ fill: "#B3261E", soft: "#F9E0DD", ink: "#8A1B15" });

    const dark = semanticColorsFor("dark");
    expect(dark.success).toEqual({ fill: "#97F3AD", soft: "#16362E", ink: "#C9F7D8" });
    expect(dark.warning).toEqual({ fill: "#FBEB7F", soft: "#3A2F1A", ink: "#F7E7B0" });
    expect(dark.danger).toEqual({ fill: "#FF8A7A", soft: "#3B2320", ink: "#FFD0C9" });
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
