/**
 * R331 A-App-Shell — jest resolver chain (reanimated 4 + worklets).
 *
 * reanimated's jest resolver rewrites its web-only-in-jest module paths
 * (initializers, mutables, css/component/AnimatedComponent…) to the
 * non-.native variants, then delegates to the worklets resolver → the
 * default resolver. The @react-native/jest-preset resolver (previously the
 * active one via the jest-expo preset) only adds a react-native package
 * filter — kept as the fallback so nothing else changes resolution.
 *
 * r431 — INTENTIONAL DIVERGENCE (pinned, do not "fix" by accident): this
 * resolver does NOT stub zod locales. Jest keeps real zod (all 64 locales
 * via zod/v4/locales/index.js in Node), while the Metro production bundle
 * redirects that barrel to ar+en only (metro.config.js →
 * metro/zod-locales-stub.js, −281 kB/platform). The divergence is inert
 * ONLY because bundled source uses zero `z.locales` / `toJSONSchema` /
 * `fromJSONSchema` APIs — enforced at error by eslint.config.mjs
 * (no-restricted-properties + no-restricted-imports) and pinned in jest by
 * the design-law scan (src/test/design-law.test.ts). If app code ever
 * needs a non-ar/en locale, both resolvers must change together — a
 * jest-only pass would ship `undefined` locales on device.
 */
const reanimatedResolver = require("react-native-reanimated/jest/resolver");
const rnResolver = require("@react-native/jest-preset/jest/resolver");

module.exports = (request, options) => {
  try {
    return reanimatedResolver(request, options);
  } catch {
    return rnResolver(request, options);
  }
};
