/**
 * r431 — Metro config: stub the zod locales barrel (−281 kB/platform).
 *
 * Why: `import { z } from "zod"` resolves (via zod/v4/index.js) to
 * zod/v4/classic/external.js, which ends with
 *   export * as locales from "../locales/index.js";
 * That barrel re-exports all 64 locale modules, so Metro ships every
 * locale in both platform bundles even though the app uses zero
 * `z.locales` APIs (form messages are hand-owned Arabic in
 * src/components/ui/form.tsx). Measured at ce6e6a79, CI-form exports:
 * android 7,974,507 B · ios 7,963,868 B against the 8 MiB budget in
 * .github/workflows/mobile.yml. After this stub (same form, same tree):
 * android 7,734,731 B · ios 7,724,103 B — .hbc deltas 239,776 / 239,765 B.
 * (The audited ≈281 KiB figure is the `--no-bytecode` JS delta:
 * 5,994,424 → 5,706,659 B on android = 287,765 B ≈ 281 KiB; Hermes
 * bytecode encodes the removed dictionaries more compactly.)
 *
 * Fix: redirect ONLY the barrel (`zod/v4/locales/index.js`, plus the
 * belt-and-braces top-level `zod/locales/index.js` which re-exports it)
 * to ./metro/zod-locales-stub.js, which re-exports just `ar` + `en`
 * from the real per-locale modules. Per-locale imports
 * (`zod/v4/locales/ar.js` &c.) resolve normally and are untouched.
 *
 * Delegation (the part that breaks Metro if done wrong): a custom
 * `resolver.resolveRequest` REPLACES Metro's resolver, so every request
 * must first go through `context.resolveRequest(context, moduleName,
 * platform)` — Metro freezes context.resolveRequest to its own underlying
 * resolver before calling us (metro-resolver/src/resolve.js), which is
 * what prevents infinite recursion. We delegate first, then rewrite the
 * resolution when the resolved file is the locales barrel. Matching the
 * RESOLVED path (not the raw specifier) covers the relative
 * `../locales/index.js` import inside zod itself, the bare
 * `zod/v4/locales` specifier, and package-exports mapping alike.
 *
 * Jest divergence (intentional, pinned): jest.resolver.js does NOT stub
 * — tests run in Node against real zod with all 64 locales. The stub is
 * therefore invisible to tests, so app code must never depend on any
 * `z.locales.*` surface; eslint.config.mjs (error) + the design-law scan
 * (src/test/design-law.test.ts) + the CI bundle tripwire enforce that.
 */
const path = require("node:path");
const { getDefaultConfig } = require("@expo/metro-config");

const config = getDefaultConfig(__dirname);

const ZOD_LOCALES_STUB = path.join(__dirname, "metro", "zod-locales-stub.js");

/** `…/zod/v4/locales/index.js` and belt-and-braces `…/zod/locales/index.js`. */
const LOCALES_INDEX_RE = /(?:^|\/)zod\/(?:v4\/)?locales\/index\.(?:js|cjs)$/;

function isZodLocalesIndex(filePath) {
  return (
    typeof filePath === "string" &&
    LOCALES_INDEX_RE.test(filePath.replace(/\\/g, "/"))
  );
}

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Belt-and-braces fast path for the bare specifiers a future direct
  // `import … from "zod/v4/locales"` in app code would produce — redirect
  // without resolving. Relative forms (`../locales/index.js` from inside
  // zod/v4/classic/external.js) are caught by the resolved-path check
  // below, after delegation.
  if (
    moduleName === "zod/v4/locales" ||
    moduleName === "zod/v4/locales/index" ||
    moduleName === "zod/v4/locales/index.js" ||
    moduleName === "zod/locales" ||
    moduleName === "zod/locales/index" ||
    moduleName === "zod/locales/index.js"
  ) {
    return { type: "sourceFile", filePath: ZOD_LOCALES_STUB };
  }

  // Delegate FIRST — never throw Metro's resolver away. context.resolveRequest
  // is Metro's own `resolve` (see header); calling it here is both required
  // and recursion-safe.
  const resolution = context.resolveRequest(context, moduleName, platform);

  if (resolution?.type === "sourceFile" && isZodLocalesIndex(resolution.filePath)) {
    return { type: "sourceFile", filePath: ZOD_LOCALES_STUB };
  }
  return resolution;
};

module.exports = config;
