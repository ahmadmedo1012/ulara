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
  "selected",
  "action",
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

  it("maps operational grounds in both themes", () => {
    expect(semanticColorsFor("light")).toMatchObject({
      surface: "#F5F1E8", surfaceElevated: "#FFFFFF", sunken: "#E8E0D1", selected: "#E4E9FF",
    });
    expect(semanticColorsFor("dark")).toMatchObject({
      surface: "#131723", surfaceElevated: "#1B2232", sunken: "#222D41", selected: "#2A365E",
    });
  });

  it("sunken is distinct from both canvas and panel", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      expect(c.sunken).not.toBe(c.surface);
      expect(c.sunken).not.toBe(c.surfaceElevated);
    }
  });

  it("maps the distinct operational text tiers", () => {
    expect(semanticColorsFor("light")).toMatchObject({
      textPrimary: "#262019", textSecondary: "#50473B", textTertiary: "#655D51",
    });
    expect(semanticColorsFor("dark")).toMatchObject({
      textPrimary: "#F5F1E8", textSecondary: "#D4DAE6", textTertiary: "#ADB8CC",
    });
  });
});

describe("royal action versus legacy editorial amber", () => {
  it("uses the royal action/hover/on-fill trio in both themes", () => {
    expect(semanticColorsFor("light").action).toEqual({ fill: "#2540D9", hover: "#1B30B0", onFill: "#FFFFFF" });
    expect(semanticColorsFor("dark").action).toEqual({ fill: "#8AA0FF", hover: "#A7B7FF", onFill: "#131723" });
  });

  it("keeps separate amber text, fill, and on-fill roles", () => {
    expect(semanticColorsFor("light")).toMatchObject({ accent: "#fa3600", accentInk: "#a32400", accentFg: "#121212" });
    expect(semanticColorsFor("dark")).toMatchObject({ accent: "#f15534", accentInk: "#ff8a5c", accentFg: "#121212" });
    expect(ds.light.accentHoverFg).toBe("#121212");
    expect(ds.dark.accentHoverFg).toBe("#121212");
    expect(ds.light.dangerFg).toBe("#FFFFFF");
    expect(ds.dark.dangerFg).toBe("#131723");
  });
});

describe("status triples — tone-family mapping (text ink = the family deep rung)", () => {
  it("success/warning/danger resolve fill/soft/ink from the world tone families", () => {
    const light = semanticColorsFor("light");
    expect(light.success).toEqual({ fill: "#1F8F5F", soft: "#DDF3E8", ink: "#0C5C3C" }); // --w-ok family
    expect(light.warning).toEqual({ fill: "#B8680A", soft: "#FDE8C4", ink: "#8A4E05" }); // amber family
    expect(light.danger).toEqual({ fill: "#C23A3A", soft: "#FBE3E1", ink: "#8F2323" }); // --w-danger family

    const dark = semanticColorsFor("dark");
    expect(dark.success).toEqual({ fill: "#5CCB98", soft: "#123626", ink: "#A9E8CC" });
    expect(dark.warning).toEqual({ fill: "#F5A93A", soft: "#3A2A10", ink: "#FFB55C" });
    expect(dark.danger).toEqual({ fill: "#F0807F", soft: "#3D1D1D", ink: "#F8C4C2" });
  });

  it("stays in sync with the tone families it resolves from", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      expect(c.success.soft).toBe(statusTones[name].mint.bg);
      expect(c.warning.fill).toBe(statusTones[name].yellow.ink);
      expect(c.warning.soft).toBe(statusTones[name].yellow.bg);
      expect(c.warning.ink).toBe(statusTones[name].yellow.deep);
      expect(c.warning.fill).not.toBe(c.warning.soft);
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
