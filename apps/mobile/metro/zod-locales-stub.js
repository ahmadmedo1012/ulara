/**
 * r431 — zod locales barrel stub (Metro only; jest keeps real zod).
 *
 * `zod/v4/classic/external.js` (the module behind `import { z } from "zod"`)
 * does `export * as locales from "../locales/index.js"`, and that barrel
 * re-exports all 64 locale modules. The app uses zero `z.locales` APIs
 * (audited r431 rounds 5+9; pinned by the ESLint guard in
 * eslint.config.mjs and the design-law scan in src/test/design-law.test.ts),
 * so apps/mobile/metro.config.js redirects the barrel resolution here.
 *
 * Only `ar` (the app language) and `en` (the fallback) are re-exported,
 * via the real per-locale modules (`zod/v4/locales/*` wildcard in zod's
 * package exports) — those resolutions do NOT match the barrel pattern in
 * metro.config.js, so they pass through untouched. Every other locale is
 * simply absent from the production bundle (`locales.de` &c. would be
 * `undefined` — which is exactly why app code must never touch
 * `z.locales`, and why ESLint/the design law/CI tripwire ban it).
 */
export { default as ar } from "zod/v4/locales/ar.js";
export { default as en } from "zod/v4/locales/en.js";
