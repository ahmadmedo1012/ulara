/** Native Terminal semantic seats; paint changes do not alter the theme API. */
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

  it("uses the shared paper/petrol grounds and distinct sunken seats", () => {
    const light = semanticColorsFor("light");
    expect(light.surface).toBe("#FFFFFF");
    expect(light.surfaceElevated).toBe("#FFFFFF");
    expect(light.sunken).toBe("#F0F0F0");
    const dark = semanticColorsFor("dark");
    expect(dark.surface).toBe("#052424");
    expect(dark.surfaceElevated).toBe("#102F2F");
    expect(dark.sunken).toBe("#0B2929");
  });

  it("sunken is one step BELOW card-on-ground in both themes (never equal to the ground)", () => {
    for (const name of ["light", "dark"] as const) {
      const c = semanticColorsFor(name);
      expect(c.sunken).not.toBe(c.surface);
      expect(c.sunken).not.toBe(c.surfaceElevated);
    }
  });

  it("keeps primary, secondary and tertiary text on independent seats", () => {
    const light = semanticColorsFor("light");
    expect([light.textPrimary, light.textSecondary, light.textTertiary]).toEqual(["#052424", "#454742", "#62655E"]);
    const dark = semanticColorsFor("dark");
    expect([dark.textPrimary, dark.textSecondary, dark.textTertiary]).toEqual(["#FFFFFF", "#DDDDDD", "#C2C2C2"]);
  });
});

describe("Terminal action and text seats", () => {
  it("uses lime for action and theme-safe ink for accent text", () => {
    expect(semanticColorsFor("light").accent).toBe("#ABFF02");
    expect(semanticColorsFor("dark").accent).toBe("#ABFF02");
    expect(semanticColorsFor("light").accentInk).toBe("#052424");
    expect(semanticColorsFor("dark").accentInk).toBe("#ABFF02");
  });

  it("keeps petrol labels on lime and distinct warning foregrounds", () => {
    for (const name of ["light", "dark"] as const) {
      expect(ds[name].accentFg).toBe("#052424");
      expect(ds[name].primaryFg).toBe("#052424");
      expect(ds[name].accentHoverFg).toBe("#052424");
    }
    expect(ds.light.dangerFg).toBe("#FFFFFF");
    expect(ds.dark.dangerFg).toBe("#052424");
  });
});

describe("status triples — tone-family mapping (text ink = the family deep rung)", () => {
  it("keeps success distinguishable from warning/danger under Terminal", () => {
    const light = semanticColorsFor("light");
    expect(light.success).toEqual({ fill: "#052424", soft: "#EBF9D3", ink: "#052424" });
    expect(light.warning).toEqual({ fill: "#722C15", soft: "#F9EDE7", ink: "#722C15" });
    expect(light.danger).toEqual({ fill: "#722C15", soft: "#F9EDE7", ink: "#722C15" });
    const dark = semanticColorsFor("dark");
    expect(dark.success).toEqual({ fill: "#ABFF02", soft: "#193C2A", ink: "#ABFF02" });
    expect(dark.warning).toEqual({ fill: "#FFAE93", soft: "#402B24", ink: "#FFAE93" });
    expect(dark.danger).toEqual({ fill: "#FFAE93", soft: "#402B24", ink: "#FFAE93" });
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
