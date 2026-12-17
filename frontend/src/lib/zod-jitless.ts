/**
 * zod-jitless — r441 (N7): kill Zod's `new Function("")` probe before it
 * ever runs in the browser.
 *
 * MEASURED on the live site (Lighthouse CI run 50044393072, LH 13.6 /
 * HeadlessChrome): Zod 4.6.7's `allowsEval` (v4/core/util.js) probes the
 * environment once (cached) with `new Function("")` — under this app's
 * CSP (script-src WITHOUT 'unsafe-eval') the caught throw is still
 * reported by Chrome as a ContentSecurityPolicy *inspector issue*
 * (kEvalViolation, schemas-*.js line 0), which Lighthouse 13's
 * inspector-issues audit reads as a best-practices failure: every public
 * route scored 0.96 best-practices and the workflow went red. Zod's own
 * source documents the escape hatch: the probe is skipped entirely under
 * `jitless: true` ("strict CSPs report the caught `new Function` as a
 * securitypolicyviolation even though the throw is swallowed").
 *
 * Validator SEMANTICS are unchanged — the interpreted path is exactly
 * what every strict-CSP site already runs (the probe would have thrown
 * anyway). The backend and the mobile app keep the JIT (no CSP there);
 * only the browser bundle needs the guard.
 *
 * Must be the FIRST module evaluated in the entry (main.tsx imports it
 * above everything else): `allowsEval` is cached on first use, so the
 * flag has to land before any first `.parse()`.
 */
import { z } from 'zod';

z.config({ jitless: true });

/** Referenced by main.tsx's import so the module can never be
 * tree-shaken away as a pure side-effect import. */
export const zodRunsJitless = true;
