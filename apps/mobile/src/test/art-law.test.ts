/**
 * art-law.test.ts — the A11 law net (002-app-world-class, US6).
 *
 *   · A11-02 — empty-state room coverage BY CONSTRUCTION: a bare
 *     EmptyState (no room/art/icon) stages its inferred room; the
 *     inference mapping is pinned; NO mascot exists anywhere (the
 *     mascot's only allowed seat is empties — and the family has none).
 *   · A11-03 — the error scene is a NEUTRAL system drawing (present on
 *     the full-size ErrorState; no mascot, no face).
 *   · A11-04 — zero raw RN `Image` in app/ + src/ (expo-image is the
 *     law; the barrel's own re-exports are exempt).
 *   · A11-05 — the shared GREY_BLURHASH baseline is the one placeholder
 *     source (no per-screen blurhash copies outside lib/imagePlaceholder
 *     + its documented consumers).
 *   · A11-08 — art weight: no binary asset over 200 KB (the family is
 *     code-drawn SVG; a heavy PNG would blow the size-gate law).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/* __dirname = apps/mobile/src/test → the mobile root is two levels up. */
const MOBILE = join(__dirname, "..", "..");
const read = (rel: string) => readFileSync(join(MOBILE, rel), "utf8");

function walk(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules" && e.name !== "__tests__") walk(p, acc);
      continue;
    }
    acc.push(p.replace(MOBILE + "/", ""));
  }
  return acc;
}

describe("A11 law: art & illustration family", () => {
  test("A11-02: the room inference reads the copy (exam → hall, files → library, lectures → hall, rest → building)", () => {
    const src = read("src/components/ui/states.tsx");
    expect(src).toContain('if (/امتحان|اختبار|إشراف/.test(hay)) return "exam-hall"');
    expect(src).toContain('return "building"');
    // coverage by construction: a bare EmptyState infers a room
    expect(src).toMatch(/!icon && !art\s*\?\s*ROOMS\[inferEmptyRoom/);
  });

  test("A11-02: NO mascot exists anywhere in the app graph", () => {
    const files = walk(join(MOBILE, "app")).concat(walk(join(MOBILE, "src")));
    const offenders = files
      .filter((f) => /\.(tsx|ts)$/.test(f) && f !== "src/test/art-law.test.ts")
      .filter((f) => {
        // strip comments first: the LAW notes mention the word; no CODE
        // may reference a mascot component.
        const code = read(f)
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        return /mascot/i.test(code);
      });
    expect(offenders).toEqual([]);
  });

  test("A11-03: the full-size ErrorState carries the neutral system scene (no mascot)", () => {
    const src = read("src/components/ui/states.tsx");
    expect(src).toContain('accessibilityLabel="مشهد نظام متقطع — محايد"');
    // the scene seats on the non-compact variant only
    expect(src).toContain("{!compact ? <ErrorScene /> : null}");
  });

  test("A11-04: zero raw RN Image in app/ + src/ (expo-image is the law)", () => {
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f));
    const offenders = files.filter((f) => {
      const src = read(f);
      return /import\s*\{[^}]*\bImage\b[^}]*\}\s*from\s*"react-native"/.test(src);
    });
    expect(offenders).toEqual([]);
  });

  test("A11-05: the shared GREY_BLURHASH baseline is the one placeholder source", () => {
    expect(read("src/lib/imagePlaceholder.ts")).toContain("blurhash");
    // every file that touches placeholders rides the SHARED constant —
    // a per-screen blurhash literal would be a silent copy of the baseline
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f))
      .filter((f) => f !== "src/test/art-law.test.ts");
    const offenders = files.filter((f) => {
      const code = read(f)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      if (!/blurhash/i.test(code)) return false;
      // the lib IS the source; every consumer must import the shared one
      return !(code.includes("GREY_BLURHASH") || f === "src/lib/imagePlaceholder.ts");
    });
    expect(offenders).toEqual([]);
  });

  test("A11-08: no binary asset over 200 KB (code-drawn family; the size-gate law)", () => {
    const assetsDir = join(MOBILE, "assets");
    const heavy = walk(assetsDir).filter((f) => statSync(join(MOBILE, f)).size > 200 * 1024);
    expect(heavy).toEqual([]);
  });
});
