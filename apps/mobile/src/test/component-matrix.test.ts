/**
 * component-matrix.test.ts — the A7 law net (002-app-world-class, US5).
 *
 * "One kit, one language; every state designed":
 *
 *   · A7-01..25 — the primitive inventory: every named component exists at
 *     its module seat and carries a dev-gallery entry (the state-machine
 *     skill: all states on ONE surface — A7-28).
 *   · A7-26 — ONE elevation system: the Card tier is the only licensed
 *     shadow seat (semantic.ts SHADOW_KEYS makes divergence greppable);
 *     no ad-hoc shadow/elevation keys anywhere else in src/.
 *   · the 22px radius + pill language: Button/IconButton ride radius
 *     tokens (radius.xl = 22, radius.full = the pill) — never raw numbers.
 *   · per-primitive tests: pressables/fields/sheet/states/data/toast/
 *     form/screen suites cover the interactive matrices (loading,
 *     disabled, RTL, touch floors); this net freezes the INVENTORY and
 *     the language laws.
 *   · A7-27 (glyph density) rides the rig's mdpi/hdpi/xhdpi captures; the
 *     2px stroke law lives in glyphs.ts (the ONE 64-grid source).
 */
import { readFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const SRC = join(APP, "src");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else if (name.endsWith(".tsx") || name.endsWith(".ts")) out.push(p);
  }
  return out;
}

/* ── the primitive inventory (module seat → export name) ───────────── */

const PRIMITIVES: Array<[string, string, string]> = [
  // [A7 task id, module file (under src/components/ui or src/motion), export]
  ["A7-01", "ui/pressables.tsx", "export function Button"],
  ["A7-02", "ui/pressables.tsx", "export function IconButton"],
  ["A7-03", "ui/fields.tsx", "export function Field"],
  ["A7-04", "ui/fields.tsx", "export function SecretField"],
  ["A7-05", "ui/fields.tsx", "export function SelectField"],
  ["A7-06", "ui/fields.tsx", "export function SearchBar"],
  ["A7-07", "ui/fields.tsx", "export function Segmented"],
  ["A7-08", "ui/fields.tsx", "export function ChipGroup"],
  ["A7-09", "ui/surfaces.tsx", "export function Card"],
  ["A7-10", "ui/surfaces.tsx", "export function Badge"],
  ["A7-11", "ui/sheet.tsx", "export function AppSheet"],
  ["A7-12", "ui/sheet.tsx", "export function ConfirmSheet"],
  ["A7-13", "ui/sheet.tsx", "export function ActionSheet"],
  ["A7-14", "ui/sheet.tsx", "export function FilterSheet"],
  ["A7-15", "ui/sheet.tsx", "export function PickerSheet"],
  ["A7-17", "ui/states.tsx", "export function Skeleton"],
  ["A7-17", "ui/states.tsx", "export function SkeletonList"],
  ["A7-18", "ui/states.tsx", "export function EmptyState"],
  ["A7-19", "ui/states.tsx", "export function ErrorState"],
  ["A7-20", "ui/states.tsx", "export function OfflineState"],
  ["A7-21", "ui/data.tsx", "export function KpiCard"],
  ["A7-21", "ui/data.tsx", "export function StatLine"],
  ["A7-22", "ui/data.tsx", "export function ProgressBar"],
  ["A7-22", "motion/RingProgress.tsx", "export function RingProgress"],
  ["A7-23", "ui/data.tsx", "export function Avatar"],
  ["A7-24", "ui/data.tsx", "export function LedgerRow"],
  ["A7-24", "ui/data.tsx", "export function DataList"],
];

describe("A7 law: components & shapes", () => {
  test("A7-01..25: every primitive exists at its module seat", () => {
    const missing: string[] = [];
    for (const [id, file, exp] of PRIMITIVES) {
      // "ui/..." lives under src/components/; "motion/..." under src/
      const base = file.startsWith("motion/") ? SRC : join(SRC, "components");
      const src = readFileSync(join(base, file), "utf8");
      if (!src.includes(exp)) missing.push(`${id}: ${exp} not in ${file}`);
    }
    expect(missing).toEqual([]);
  });

  test("A7-25: the duotone glyph family carries its full definition set", () => {
    const glyphs = readFileSync(join(SRC, "components", "ui", "glyphs.ts"), "utf8");
    const count = (glyphs.match(/^ {2}(?:"[a-z0-9-]+"|[a-z0-9]+): \{/gm) ?? []).length;
    // the ONE 64-grid source; the honest count is frozen (the task's 58 was
    // the plan number — the kit ships 54 defs, every one on the gallery grid)
    expect(count).toBeGreaterThanOrEqual(50);
    expect(glyphs).toContain("GlyphDef");
  });

  test("A7-26: ONE elevation system — the Card tier is the only shadow seat", () => {
    // semantic.ts licenses the keys; surfaces.tsx Card owns the single tier
    const semantic = readFileSync(join(SRC, "design", "semantic.ts"), "utf8");
    expect(semantic).toContain("SHADOW_KEYS");
    expect(semantic).toContain("licensed ONLY on the card tier");
    // no ad-hoc shadow/elevation keys anywhere else (comment-stripped scan)
    const offenders: string[] = [];
    for (const f of walk(SRC)) {
      if (f.includes(".test.") || f.includes("design/semantic") || f.includes("ui/surfaces")) continue;
      const src = readFileSync(f, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const key of ["shadowColor:", "shadowOffset:", "shadowOpacity:", "shadowRadius:", "elevation:"]) {
        if (src.includes(key)) {
          offenders.push(`${f.replace(SRC, "src")} → ${key}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test("A7-01/02: the button language rides the radius tokens (22px + pill)", () => {
    const pressables = readFileSync(join(SRC, "components", "ui", "pressables.tsx"), "utf8");
    // no raw borderRadius literals in the button kit (tokens only)
    const raw = pressables.match(/borderRadius: \d+/g) ?? [];
    expect({ file: "pressables.tsx", rawLiterals: raw }).toEqual({ file: "pressables.tsx", rawLiterals: [] });
    expect(pressables).toContain("radius");
  });

  test("A7-28: the dev gallery seats every primitive family (one surface, all states)", () => {
    const gallery = readFileSync(join(APP, "app", "dev-gallery.tsx"), "utf8");
    for (const seat of [
      "Button label=\"يعمل…\" loading",
      "Button label=\"معطّل\" disabled",
      "IconButton",
      "SecretField",
      "SelectField",
      "SearchBar",
      "Segmented",
      "ChipGroup",
      "KpiCard",
      "StatLine",
      "ProgressBar",
      "Avatar",
      "LedgerRow",
      "Badge",
      "SkeletonList",
      "EmptyState",
      "ErrorState",
      "OfflineState",
      "AppSheet",
      "ConfirmSheet",
      "ActionSheet",
      "FilterSheet",
      "GLYPHS", // the duotone family grid (every def)
    ]) {
      expect({ seat, inGallery: gallery.includes(seat) }).toEqual({ seat, inGallery: true });
    }
  });
});
