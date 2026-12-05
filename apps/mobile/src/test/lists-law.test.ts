/**
 * lists-law.test.ts — the A5 law net (002-app-world-class, US4).
 *
 * "FlashList everywhere; cursor paging; four states honest; memory flat":
 *
 *   · A5-01..50 — the ONE list primitive is DataList (FlashList v2 on
 *     native, the FlatList fallback rides INSIDE DataList on web behind
 *     the same API — the only sanctioned FlatList seat). keyExtractor is
 *     a required prop (stable ID keys are a compile-time law).
 *   · A5-50 — the FlatList residual allowlist in app/ is EMPTY: no screen
 *     imports or renders a raw FlatList (the audit's 6 files resolved to
 *     comments about DataList's own web fallback, not usages).
 *   · A5-51 — recycling pools: FlashList v2 recycles automatically;
 *     mixed-row discipline comes from makeRow's memo + the required
 *     stable keys (verified by data.test.tsx "memo blocks row re-renders
 *     while item identity is stable").
 *   · A5-52 — retry keeps loaded pages (data.test.tsx "keeps rows when
 *     the next page fails; retryLoadMore recovers").
 *
 * The audit numbers this net freezes (2026-12-06, SHA 1ed70a5c):
 *   32 screens mount DataList (comment-stripped) · cursor paging rides
 *   usePagedList DIRECTLY on 8 surfaces and through the institutional
 *   paged-hook wrappers (src/features/institutional/queries.ts exports 8
 *   *Paged hooks over usePagedList) · 0 raw FlatList in app/.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";

const APP_DIR = join(__dirname, "..", "..", "app");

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

/** Strip comments so doc mentions of "FlatList" don't count as usages. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

describe("A5 law: list primitives", () => {
  const files = walk(APP_DIR);

  test("the route tree exists and is audited (sanity)", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  test("A5-50: ZERO raw FlatList usage in app/ — the allowlist is empty", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const src = stripComments(readFileSync(f, "utf8"));
      // import seats and JSX seats both count; comments (the docs about
      // DataList's own web fallback) do not.
      if (/import\s*\{[^}]*\bFlatList\b/.test(src) || /<FlatList\b/.test(src)) {
        offenders.push(f.replace(APP_DIR, "app"));
      }
    }
    expect(offenders).toEqual([]);
  });

  test("A5-01..50: the one list primitive is DataList (30+ real consumers)", () => {
    let consumers = 0;
    for (const f of files) {
      if (stripComments(readFileSync(f, "utf8")).includes("DataList")) consumers++;
    }
    expect(consumers).toBeGreaterThanOrEqual(30);
  });

  test("A5-01..50: stable keys are a compile-time law (keyExtractor required)", () => {
    const data = readFileSync(join(__dirname, "..", "components", "ui", "data.tsx"), "utf8");
    // the prop is non-optional in DataListProps<T>
    expect(data).toMatch(/keyExtractor: \(item: T, index: number\) => string/);
    // and FlashList v2 mounts on native (the web fallback is inside DataList)
    expect(data).toContain("import { FlashList");
  });

  test("A5-01..50: cursor paging — usePagedList directly AND through the institutional wrappers", () => {
    // direct consumers in app/ (comment-stripped)
    let direct = 0;
    for (const f of files) {
      if (stripComments(readFileSync(f, "utf8")).includes("usePagedList")) direct++;
    }
    expect(direct).toBeGreaterThanOrEqual(8);
    // the institutional layer exports its *Paged hooks over the same law:
    // every wrapper builds on usePagedList (the six admin screens ride
    // people/councils/programs/learners/appointments paging through these)
    const inst = readFileSync(
      join(__dirname, "..", "features", "institutional", "queries.ts"),
      "utf8",
    );
    const wrappers = (inst.match(/export function use\w+Paged/g) ?? []).length;
    expect(wrappers).toBeGreaterThanOrEqual(8);
    expect((inst.match(/usePagedList\(/g) ?? []).length).toBeGreaterThanOrEqual(8);
  });
});
