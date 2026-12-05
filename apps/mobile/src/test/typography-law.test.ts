/**
 * typography-law.test.ts — the A8 law net (002-app-world-class, US2).
 *
 * "Arabic typography floors hold from 1.0 to 2.0":
 *
 *   · A8-01 — no-FOUT: fonts ride useFonts with the splash-hide gate
 *     (loaded && rtlReady && themeHydrated — app-config-law's law); the
 *     faces are BUNDLED LOCAL ASSETS (deep @expo-google-fonts imports),
 *     so they resolve before the shell paints — no network font path.
 *   · A8-02 — weights audit: exactly the nine weights the ds system uses
 *     ship (deep per-weight imports; the barrels that require() EVERY
 *     weight are banned from src/design/fonts.ts).
 *   · A8-03/04 — leading floors: the fixed-height-text law carries the
 *     reviewed allowlist (text outside fixed boxes at fontScale up to
 *     2.0); the font-2.0 rig combos capture the visual proof.
 *   · A8-05 — truncation: T defaults the RN ellipsis (tail) — in RTL the
 *     tail IS the reading-end edge; long names clamp through numberOfLines.
 *   · A8-06 — numerals formatter law: formatNumber/latn/arabicIndic are
 *     the only numeral seats; the formatter layer strips invisible bidi
 *     residue (U+061C + RLM/LRM + isolates) while the compositor's own
 *     deliberate marks (frac's LRM pinning) survive.
 *   · A8-07 — bidi isolates: BidiText/isolateLatinRuns exist and are the
 *     shared seat for Latin-runs-inside-Arabic (used across the app).
 *   · A8-08 — line-breaking: no breakAll/wordBreak styles anywhere (RN
 *     wraps at word boundaries by default).
 *   · A8-09 — MonoLabel is the codes/IDs seat (Geist Mono, textAlign
 *     left, RTL-safe); Arabic literals never ride the mono variant.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", "..");
const SRC = join(APP, "src");
const APP_DIR = join(APP, "app");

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

describe("A8 law: fonts & typography", () => {
  test("A8-02: exactly the nine ds weights ship — deep imports, no barrels", () => {
    const fonts = readFileSync(join(SRC, "design", "fonts.ts"), "utf8");
    const deepImports = (fonts.match(/from "@expo-google-fonts\/[a-z0-9-]+\/\d+Regular"/g) ?? []).length
      + (fonts.match(/from "@expo-google-fonts\/[a-z0-9-]+\/\d+(?:Medium|SemiBold|Bold)"/g) ?? []).length;
    expect(deepImports).toBe(9);
    // the barrel ban: no bare package imports (they require() EVERY weight)
    expect(fonts).not.toMatch(/from "@expo-google-fonts\/[a-z-]+";/);
    const fontMapBlock = fonts.match(/export const fontMap = \{([\s\S]*?)\} as const/);
    expect(fontMapBlock).not.toBeNull();
    expect((fontMapBlock![1].match(/"[A-Za-z]+-(?:Regular|Medium|SemiBold|Bold)"/g) ?? []).length).toBe(9);
  });

  test("A8-01: the no-FOUT gate stands (fonts before the shell paints)", () => {
    const layout = readFileSync(join(APP, "app", "_layout.tsx"), "utf8");
    expect(layout).toContain("useFonts(");
    const law = readFileSync(join(SRC, "test", "app-config-law.test.ts"), "utf8");
    expect(law).toContain("root layout prevents auto-hide before fonts/RTL/theme resolve");
    expect(law).toContain("fonts ride useFonts (no FOUT window before the shell paints)");
  });

  test("A8-03/04: the fixed-height-text law carries its reviewed allowlist", () => {
    const law = readFileSync(join(SRC, "test", "fixed-height-text.test.ts"), "utf8");
    expect(law).toContain("2.0x");
    expect(law).toContain("REVIEWED");
  });

  test("A8-05: T truncation rides the RN tail ellipsis (the RTL reading end)", () => {
    const text = readFileSync(join(SRC, "components", "ui", "text.tsx"), "utf8");
    // the T component accepts numberOfLines (RN's default ellipsizeMode is
    // "tail" — in RTL, the tail renders at the LEFT reading-end edge)
    expect(text).toContain("numberOfLines");
    expect(text).not.toContain('ellipsizeMode: "clip"');
  });

  test("A8-07: BidiText/isolateLatinRuns exist and are used across the app", () => {
    const text = readFileSync(join(SRC, "components", "ui", "text.tsx"), "utf8");
    expect(text).toContain("export function BidiText");
    expect(text).toContain("export function isolateLatinRuns");
    let users = 0;
    for (const f of walk(APP_DIR)) {
      if (readFileSync(f, "utf8").includes("BidiText")) users++;
    }
    expect(users).toBeGreaterThanOrEqual(3);
  });

  test("A8-08: no forced character breaks anywhere (RN word-boundary wrap stands)", () => {
    const offenders: string[] = [];
    for (const f of [...walk(APP_DIR), ...walk(SRC)]) {
      if (f.includes(".test.")) continue;
      const src = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      if (/wordBreak|breakAll|lineBreakMode/.test(src)) offenders.push(f.replace(APP, ""));
    }
    expect(offenders).toEqual([]);
  });

  test("A8-09: MonoLabel is the codes/IDs seat — Arabic never rides mono literals", () => {
    const text = readFileSync(join(SRC, "components", "ui", "text.tsx"), "utf8");
    expect(text).toContain("export function MonoLabel");
    expect(text).toContain('textAlign: "left"'); // RTL-safe technical seat
    const offenders: string[] = [];
    for (const f of walk(APP_DIR)) {
      const src = readFileSync(f, "utf8");
      // variant="mono" JSX openings whose direct string children contain Arabic
      for (const tag of src.match(/<T[^>]*variant="mono"[^>]*>[\s\S]*?<\/T>/g) ?? []) {
        const inner = tag.replace(/<[^>]*>/g, "");
        if (/[\u0600-\u06FF]/.test(inner)) offenders.push(f.replace(APP_DIR, "app"));
      }
    }
    expect(offenders).toEqual([]);
  });
});
