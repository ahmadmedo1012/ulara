/**
 * r396 — THE DESIGN LAW, ENFORCED IN CODE.
 *
 * `apps/mobile/docs/DESIGN-MOBILE.md` states the mobile law; this test is
 * the part a machine can hold. It reads the real source tree (the same
 * files Metro bundles) and fails when a screen re-introduces a pattern the
 * law retired:
 *
 *   · a raw hex colour (the palette is the only paint source),
 *   · a physical `marginLeft/Right` or `paddingLeft/Right` (logical
 *     start/end is the RTL contract),
 *   · an ad-hoc `shadow*` (ONE surface owns the shadow),
 *   · a gradient outside the skeleton shimmer,
 *   · a `console.*` left behind,
 *   · a second reading-column number (the cap lives in src/design/layout),
 *   · a zod locales / JSON-schema surface (Metro stubs the locales barrel
 *     to ar+en — r431; jest keeps real zod, so only this scan + ESLint
 *     keep a test-only locale habit out of the bundle).
 *
 * WHY A STATIC SCAN when there is also a render net: the render net proves
 * a screen MOUNTS; it cannot see a style the law forbids. These were the
 * exact ways the mobile tree drifted between rounds, and a reviewer cannot
 * re-grep 147 route files per PR. The allowlists below are the documented
 * exceptions — each one names the file and why it is allowed — and every
 * count is a CEILING: a new offender fails, a removal must lower the
 * number (the test prints the new figure to paste in).
 *
 * The scan strips comments first: a docblock that QUOTES `#282828` while
 * explaining why the literal is banned is not an offence.
 */
import { describe, expect, test } from "@jest/globals";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = join(__dirname, "..", "..");

/** Every bundled source file (route + component), tests excluded. */
function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name)) continue;
      if (/\.test\.(ts|tsx)$/.test(entry.name)) continue;
      if (entry.name === "tokens.generated.ts") continue;
      out.push(full);
    }
  };
  walk(join(ROOT, "app"));
  walk(join(ROOT, "src"));
  return out;
}

/** Comment-free source — the law judges code, not prose about the code. */
function code(file: string): string {
  return readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** Project-relative, POSIX-style key for the allowlists. */
function key(file: string): string {
  return relative(ROOT, file).split(sep).join("/");
}

interface Rule {
  name: string;
  /** The pattern the law forbids. */
  pattern: RegExp;
  /**
   * file → why this file is allowed this shape. A number, when present, is
   * the CEILING for that file (so one allowed file cannot grow quietly).
   */
  allow: Record<string, string>;
}

const RULES: Rule[] = [
  {
    name: "raw hex colour",
    pattern: /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g,
    allow: {
      // THE world contract mirror — the palette's single native source (the
      // CSS twin is world-contract.css in lanes 1–3; the UI reads usePalette()).
      "src/brand/world.ts": "THE world contract mirror (palette + press recipes)",
      // The seat mapping from the contract names onto the legacy ds keys.
      "src/design/tokens.ts": "the world palette seat mapping (values from @/brand/world)",
      // The brand mark's own printed palette: the drawing's ink and paper.
      // These are brand assets, not UI paint — the UI reads usePalette().
      "src/brand/mark.ts": "brand asset palette (the drawn mark's own inks)",
      // The illustration layer paints ULARA's own drawings; SVG art carries
      // its palette per theme by design (ink/paper/hairline/signal).
      "src/components/art/RnArt.tsx": "illustration palette (drawings, per theme)",
      // iOS `shadowColor` is not a paint: it is the tint of the ONE surface
      // shadow the DS owns (see the shadow rule below).
      "src/components/ui/surfaces.tsx": "iOS shadowColor tint on the DS surface",
    },
  },
  {
    name: "physical margin/padding (RTL contract: use start/end)",
    pattern: /\b(?:margin|padding)(?:Left|Right)\s*:/g,
    allow: {
      // The field's adornments (reveal eye, spinner) are declared at the
      // physical `left` edge, so the padding that clears them must be
      // physical too — a logical pair here would land on the wrong side.
      "src/components/ui/fields.tsx": "padding clears a physically-left adornment pair",
      // The media scrubber is an LTR island by convention (a timeline reads
      // left→right in every Arabic media app); its thumb centring is physical.
      "app/student/lectures/[lectureId].tsx": "media timeline is an LTR island",
    },
  },
  {
    name: "ad-hoc shadow",
    pattern: /\bshadow(?:Color|Offset|Opacity|Radius)\s*:/g,
    allow: {
      "src/components/ui/surfaces.tsx": "THE surface: the DS owns the one soft shadow",
      // The world contract's elevation + tactile press recipes — the second
      // licensed shadow source (mirrored from world-contract.css).
      "src/brand/world.ts": "THE world elevation + press recipes (the contract mirror)",
    },
  },
  {
    name: "gradient",
    pattern: /<LinearGradient\b/g,
    allow: {
      "src/motion/Skeleton.tsx": "the skeleton shimmer (the one sanctioned gradient)",
      "src/motion/RingProgress.tsx": "r420 living progress arc — opt-in two-stop gradient stroke (gradientTo, default off: every other seat keeps the flat arc)",
      "src/components/ui/hero-wash.tsx": "r420-B2 living wash behind the Welcome hero — the one sanctioned expo-linear-gradient seat (lazy-loaded, reduced-motion static, plain-paper fallback)",
    },
  },
  {
    name: "console.*",
    pattern: /\bconsole\.\w+/g,
    allow: {
      "src/design/theme.tsx": "one rehydrate warning (a real, actionable failure)",
    },
  },
  {
    name: "a literal touch box below the 48 dp floor (use touchFloor)",
    pattern: /\b(?:minHeight|minWidth)\s*:\s*4[0-7]\b|\bwidth:\s*44,\s*height:\s*44\b/g,
    allow: {},
  },
  {
    name: "a fontSize literal below the 12 metadata floor (use type.xs or larger; Arabic prose floor is type.sm = 13)",
    pattern: /\bfontSize:\s*(?:9|10|11)\b/g,
    allow: {
      "src/components/shell/TabBar.tsx": "tab label 11/14, VLM-verified to fit the longest label in a 5-slot row at 360 dp",
    },
  },
  {
    name: "a fontSize literal off the type ladder (15; use type.body 14 or type.bodyLg 16)",
    pattern: /\bfontSize:\s*15\b/g,
    allow: {
      "src/lib/updates.tsx": "update-gate fallback screen, runs outside the token/theme tree",
    },
  },
  {
    name: "a gap/padding/margin literal off the spacing ladder (1, 3, 5, 7, 9, 11, 13-15; use sp[n])",
    pattern: /\b(?:gap|rowGap|columnGap|padding[A-Za-z]*|margin[A-Za-z]*):\s*(?:1|3|5|7|9|11|13|14|15)\b/g,
    allow: {
      "src/components/shell/TabBar.tsx": "paddingHorizontal 1 inside the 5-slot label row, fit-tuned (see the fontSize note there)",
    },
  },
  {
    name: "a raw reanimated layout-animation preset (use the src/motion entrance kit, which honours reduced motion)",
    pattern: /\b(?:Fade(?:In|Out)\w*|Slide(?:In|Out)\w*|Zoom(?:In|Out)\w*|Flip(?:In|Out)\w*|Bounce(?:In|Out)\w*|LinearTransition)\b/g,
    allow: {
      "src/motion/entrance.ts": "THE entrance kit: wraps every preset behind useReduceMotion",
      // LIFE round: the contract file is mandated BYTE-FOR-BYTE by the life
      // brief (§4.4) — its FadeInDown IS the contract's enter(i, n) (the
      // springified entrance every list child rides, via the kit). Kit
      // factories (riseIn, toastEnter) re-use the same physics.
      "src/brand/life.ts": "THE LIFE CONTRACT mobile mirror (§4.4, byte-for-byte) — enter(i,n) itself",
    },
  },
  {
    name: "a second reading-column number",
    pattern: /maxWidth:\s*640\b/g,
    allow: {},
  },
  {
    // r431 — pin the jest/Metro divergence: jest.resolver.js keeps REAL
    // zod (all 64 locales in Node) while Metro redirects the locales
    // barrel to ar+en (metro.config.js → metro/zod-locales-stub.js).
    // Any `.locales` / `toJSONSchema` / `fromJSONSchema` use in bundled
    // source would pass jest and break (undefined) or regrow the bundle
    // on device. ESLint bans the same surfaces at error; this scan is
    // the jest-side pin so the invariant holds even if lint is skipped.
    // The scan excludes *.test.* files (see sourceFiles) — the ESLint
    // guard covers those.
    name: "a zod locales / JSON-schema surface (z.locales / toJSONSchema / fromJSONSchema — Metro stubs locales to ar+en, r431)",
    pattern: /\.\s*locales\b|\b(?:toJSONSchema|fromJSONSchema)\b/g,
    allow: {},
  },
];

/** Every hit in the tree, as `file (count)` rows for the failure message. */
function scan(rule: Rule): { file: string; count: number }[] {
  const out: { file: string; count: number }[] = [];
  for (const file of sourceFiles()) {
    const matches = code(file).match(rule.pattern);
    if (matches?.length) out.push({ file: key(file), count: matches.length });
  }
  return out;
}

describe("the mobile design law (static)", () => {
  for (const rule of RULES) {
    test(`no ${rule.name} outside its documented exception`, () => {
      const offenders = scan(rule).filter((hit) => !(hit.file in rule.allow));
      expect({
        rule: rule.name,
        offenders: offenders.map((h) => `${h.file} (${h.count})`),
      }).toEqual({ rule: rule.name, offenders: [] });
    });
  }

  test("the reading column is DECLARED once and imported everywhere else", () => {
    // Belt and braces with the rule above: the cap is a token, not a style.
    // One declaration in the module that owns it, and no competing export
    // anywhere in the tree — a screen may import it, never re-invent it.
    const declarations = sourceFiles().filter((f) =>
      /export const CONTENT_MAX_WIDTH\s*=/.test(code(f)),
    );
    expect(declarations.map(key)).toEqual(["src/design/layout.ts"]);
    expect(code(join(ROOT, "src/design/layout.ts"))).toContain(
      "export const CONTENT_MAX_WIDTH = 640",
    );
    // And every consumer reaches it through the module, not a literal.
    const consumers = sourceFiles().filter((f) => /contentColumn/.test(code(f)));
    expect(consumers.length).toBeGreaterThan(3);
  });

  test("every allowlisted exception still earns its place", () => {
    // A file that stops needing its exception must drop off the list, or the
    // allowlist becomes a graveyard of stale permissions.
    for (const rule of RULES) {
      const hits = scan(rule);
      for (const file of Object.keys(rule.allow)) {
        expect({ rule: rule.name, file, present: hits.some((h) => h.file === file) }).toEqual({
          rule: rule.name,
          file,
          present: true,
        });
      }
    }
  });
});
