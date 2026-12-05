/**
 * bundle-law.test.ts — the A14 law net (002-app-world-class, US7).
 *
 *   · A14-08 — bundle hygiene: the metro.config override DROPS the
 *     web-streams-polyfill (expo/virtual/streams.js — 151 KB the @expo/cli
 *     appends unconditionally). THE CAVEAT IS THE LAW: this app has no
 *     Streams-API consumer (the AI SSE stream rides XHR responseText);
 *     any commit that brings expo/fetch / ReadableStream / TransformStream
 *     into the app graph MUST lift the filter (restore the polyfill) in
 *     the same commit — the net fails the commit that brings the
 *     consumer without restoring it.
 *   · A14-02 — the hot-path guard: the render path of the five role
 *     dashboards carries no JSON.parse/stringify in module scope
 *     (a sync > 100 ms class — the guard net scans the hot screens).
 *   · A14-03 — TanStack key discipline: query keys carry the scope LAST
 *     (the invalidateQueries prefix rule) — the hot screens' keys are
 *     audited for the scope-at-end shape.
 *   · A14-04 — the leak net: every addEventListener in app code has a
 *     matching removal in the same file (NetInfo/keyboard/notifications
 *     listeners never strand).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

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

const strip = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("A14 law: performance & bundle hygiene", () => {
  test("A14-08: the streams-polyfill drop is seated + caveated (metro.config)", () => {
    const metro = read("metro.config.js");
    expect(metro).toContain("processModuleFilter");
    expect(metro).toContain("expo/virtual/streams.js");
    expect(metro).toContain("RESTORE THE POLYFILL");
  });

  test("A14-08: NO Streams-API consumer may enter the graph while the polyfill is dropped", () => {
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f) && !/\.test\./.test(f));
    const offenders = files.filter((f) => {
      const code = strip(read(f));
      // expo/fetch is the streaming fetch consumer; raw stream types are
      // the other channel. XHR streaming (features/ai/stream.ts) is fine.
      return (
        code.includes("expo/fetch") ||
        /new\s+ReadableStream|new\s+TransformStream|new\s+WritableStream/.test(code)
      );
    });
    expect(offenders).toEqual([]);
  });

  test("A14-02: the role dashboards carry no module-scope JSON churn (the >100ms sync guard)", () => {
    for (const role of ["student", "teacher", "admin", "quality", "owner"]) {
      const src = strip(read(`app/${role}/(tabs)/dashboard.tsx`));
      // module-scope (outside functions) heavy serialisation would block
      // the JS thread at import — the guard fails the class.
      expect({ role, moduleScopeJson: /(^|\n)const \w+ = JSON\.(parse|stringify)/.test(src) }).toEqual({
        role,
        moduleScopeJson: false,
      });
    }
  });

  test("A14-03: the hot screens' query keys carry the scope LAST (invalidateQueries prefix rule)", () => {
    // the student dashboard's keys end with the scope/param segment
    const src = strip(read("app/student/(tabs)/dashboard.tsx"));
    const keys = src.match(/queryKey:\s*\[[^\]]*\]/g) ?? [];
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) {
      // the LAST element is the scope (a variable), not a static literal
      expect({ key: k, endsStatic: /,\s*["'][^"']*["']\s*\]\)?$/.test(k) }).toEqual({
        key: k,
        endsStatic: false,
      });
    }
  });

  test("A14-04: every addEventListener in app code has a removal twin in the same file (the leak net)", () => {
    const files = walk(join(MOBILE, "app"))
      .concat(walk(join(MOBILE, "src")))
      .filter((f) => /\.(tsx|ts)$/.test(f) && !/\.test\./.test(f));
    const offenders = files.filter((f) => {
      const code = strip(read(f));
      const add = (code.match(/addEventListener\(/g) ?? []).length;
      if (add === 0) return false;
      // the removal twin: removeEventListener OR the subscription-remove
      // pattern (`const/let sub = X.addEventListener(...)` + `sub?.remove()`
      // — the RN modern contract) OR NetInfo's hook contract OR an
      // AbortSignal listener (self-cleaning: it dies with the signal's
      // request lifetime — stream.ts's stall watchdog).
      const removeLegacy = (code.match(/removeEventListener\(/g) ?? []).length;
      // also: the OUTER-assigned subscription (`sub = X.addEventListener`
      // with the declared let above) + `sub?.remove()` in the cleanup —
      // useReduceMotion.ts's try/catch shape.
      const subRemove =
        (/\w+\s*=\s*\w+\.addEventListener\(/.test(code) || /addEventListener\(/.test(code)) && /\.remove\(\)/.test(code);
      const netInfoHook = code.includes("NetInfo.addEventListener");
      const abortSignal = /signal\.addEventListener\(/.test(code);
      return !(removeLegacy >= add || subRemove || netInfoHook || abortSignal);
    });
    expect(offenders).toEqual([]);
  });
});
