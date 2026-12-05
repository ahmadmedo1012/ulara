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
    expect(light.surface).toBe("#F6F0E4");
    expect(light.surfaceElevated).toBe("#EFE7D6");
    expect(light.sunken).toBe("#EAE0CC");

    const dark = semanticColorsFor("dark");
    expect(dark.surface).toBe("#0B0D1A");
    expect(dark.surfaceElevated).toBe("#11142A");
    expect(dark.sunken).toBe("#181C38");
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
    expect(light.textPrimary).toBe("#0E1020");
    expect(light.textSecondary).toBe("#51556B");
    expect(light.textTertiary).toBe("#5B5F75");
    const dark = semanticColorsFor("dark");
    expect(dark.textPrimary).toBe("#F1EADB");
    expect(dark.textSecondary).toBe("#B8B6C6");
    expect(dark.textTertiary).toBe("#B8B6C6");
  });
});

describe("the ONE accent", () => {
  it("is lapis in light and luminous lapis in dark (r397 Ink & Lapis)", () => {
    expect(semanticColorsFor("light").accent).toBe("#1E3FD0");
    expect(semanticColorsFor("dark").accent).toBe("#6F8DFF");
  });

  it("the accent clears AA as text itself — ink ≡ accent (the raw/ink split retired)", () => {
    const light = semanticColorsFor("light");
    expect(light.accentInk).toBe(light.accent);
    expect(light.accentInk).toBe("#1E3FD0");
    const dark = semanticColorsFor("dark");
    expect(dark.accentInk).toBe(dark.accent);
    expect(dark.accentInk).toBe("#6F8DFF");
  });

  it("the fg pairs ride the shared seats — paper on lapis, midnight on luminous lapis (r397 Ink & Lapis)", () => {
    expect(ds.light.accentFg).toBe("#F6F0E4");
    expect(ds.light.primaryFg).toBe("#F6F0E4");
    expect(ds.dark.accentFg).toBe("#0B0D1A");
    expect(ds.dark.primaryFg).toBe("#0B0D1A");
    expect(ds.light.accentHoverFg).toBe("#F6F0E4");
    expect(ds.dark.accentHoverFg).toBe("#0B0D1A");
    expect(ds.light.dangerFg).toBe("#F6F0E4");
    expect(ds.dark.dangerFg).toBe("#0B0D1A");
  });
});

describe("status triples — shared-JSON mapping (text ink = the family deep rung)", () => {
  it("success/warning/danger resolve fill/soft/ink from the tone families", () => {
    const light = semanticColorsFor("light");
    expect(light.success).toEqual({ fill: "#1F7A55", soft: "#DFF0E8", ink: "#135238" });
    expect(light.warning).toEqual({ fill: "#875A08", soft: "#F4EBD6", ink: "#5E3D05" });
    expect(light.danger).toEqual({ fill: "#C23B22", soft: "#F7E2DE", ink: "#B2321B" });

    const dark = semanticColorsFor("dark");
    expect(dark.success).toEqual({ fill: "#5AD4A4", soft: "#122B24", ink: "#5AD4A4" });
    expect(dark.warning).toEqual({ fill: "#D8B65A", soft: "#2E2514", ink: "#D8B65A" });
    expect(dark.danger).toEqual({ fill: "#FF6B4F", soft: "#361A18", ink: "#FF9B87" });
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
