# r384 — DEPENDENCIES (plan + measured results)

Base: main `27cba7be`. Node 22 / npm 10.9 / 1 vCPU scratch worktree. Every row below was
run, not assumed. Gate set: `tsc -b`, `vite build`, `scripts/check-bundle-size.mjs`
(ceiling 878 KB gz), `scripts/check-csp-hash.sh`, full vitest.

Baseline on 27cba7be: bundle **866.0 KB gz** (entry 55.2, pdf 95.7). The brief's "≈861"
is stale: the r380 note says 860.6, later rounds added ~5 KB.

## 1. vite 5.4.21 → 8.4.0 + plugin-react 4.3.4 → 6.3.0 + vitest 2.1.9 → 5.1.2 (+ jest-dom 6.6.3 → 8.0.0)  — GREEN, ready to land after R383-FINAL

| gate | result |
|---|---|
| `tsc -b` + `vite build` | ok, ~45 s (was ~64 s on the same box) |
| bundle gz | **838.5 KB** total (−27.5 vs 866.0), entry 45.9 (−9.3), pdf 93.5 (−2.2) |
| CSP-hash script | OK (theme-bootstrap, json-ld mirrored in vercel.json) |
| vitest | **3116 / 3116**, 261 files, zero test edits |
| `npm audit` (lockfile after the change) | 0 vulnerabilities |

Required code changes (3, all small):
1. `frontend/vite.config.ts`: rolldown rejects the **object form of `manualChunks`**
   ("Expected Function but received Object", then a runtime TypeError). Replaced with
   `output.codeSplitting.groups` producing the same four named chunks (react, query,
   charts, lucide). The old TDZ note is kept: groups match whole package paths only.
2. `@testing-library/jest-dom` must move **6.6.3 → 8.0.0 together with vitest 5**:
   on vitest 5 the 6.x matchers do not register (`Invalid Chai property: toHaveAttribute`,
   40/53 failures in TeacherPages alone). jest-dom 8 peers `vitest >=5 <6`. So the
   jest-dom item is coupled to this round, not independent.
3. `frontend/package.json` engines `>=20 <25` → `>=22.12 <25` (vitest 5 needs
   `^22.12 || ^24`; vite 8 needs 20.19+/22.12+). CI already pins Node 22. There is no
   `.nvmrc`; Vercel Node version is a project setting (must be 22.x, owner/Vercel API check).

Non-blocking warnings from vite 8: config loaded via native TS import emits
"import without a file extension" for `./pdf-worker-backport` and `./apk-release-plugin`,
and `__dirname` in `pdf-worker-backport.ts`. Fix later with `.ts` extensions / `import.meta.dirname`
(or set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true`). Not done in the patch.

Not yet run (need CI/browser, not available in the scratch box): Playwright sweep smoke,
deploy smoke, Lighthouse CI. The bundle ceiling can drop 878 → ~850 (838.5 + ~1.5%
headroom) once those pass; do that in the same commit with this measured reason.

## 2. @tanstack/react-query 5.108.4 — already adopted, nothing to do

The r380 rejection is obsolete: `29a91fd5` (r382) root-caused the F4 test race and pinned
5.108.4. On 27cba7be `r360-f4-backend-ui.test.tsx` passes 11/11 and the full run is green.
Only action: remove the `@tanstack/react-query: ['5.108.x']` ignore from `.github/dependabot.yml`
if it is still there, so patches flow again.

## 3. @hookform/resolvers 5.9.2 → 7.0.9 — typecheck green, partial tests

`tsc -b` 0 errors. 16 form-related test files / 271 tests green. The full 3116-test run
was not repeated on top of this change (8 min on 1 vCPU); run it in CI or on the integrator
box before landing. Separate commit.

## 4. lucide-react 0.469.0 → 1.82.0 — NOT adopted (needs visual decision)

`tsc` 0 errors, build ok, icon-discipline gate OK, bundle 842.1 KB gz (+3.6 vs vite 8
alone). But the glyph check (all 88 glyph names imported across 50 files rendered with
`renderToStaticMarkup` in both versions):
- 51 identical geometry; **37 redrawn** (BookOpen, Bug, Building2, Clock, Home, Mail,
  Menu, Moon, Search, Sparkles, Trash2, Users, …). Same concept, different path data.
- 19 CSS class names changed (e.g. `lucide-alert-circle` → `lucide-circle-exclamation-point`).
  Only `.lucide-send` is referenced by CSS (`polish.css`) and Send is geometry-identical
  and keeps its class, so no CSS break.
- 1.x adds `aria-hidden="true"` by default (Icon.tsx already sets it).
No glyph changes meaning, but 37 of 88 shapes shift, so this needs the visual diff of key
pages (r383 owner's area). Decision: hold until after R383-FINAL, then visual diff or
pin an ignore for `lucide-react: ['1.x']`.

## 5. argon2 0.41.1 → 0.45.x — round plan (not started)

Known: `argon2.Options` type export gone; `hash()` typed to return `Buffer` → 9 backend tsc
errors (lib/password.ts, auth.service.ts, password-reset.service.ts, test-accounts.ts,
institution.routes.ts, users.routes.ts). Plan:
1. Type-compat shim in `lib/password.ts` only (local `Options` type, `String(await hash())`).
2. Hash-compat tests: (a) fixture PHC strings produced by 0.41.1 (argon2id, current m/t/p)
   must `verify` true on 0.45; (b) a new hash must parse to identical `$argon2id$v=19$m=…,t=…,p=…`
   parameters and format; (c) wrong password false; (d) needsRehash behaviour unchanged.
3. Run backend suite (2337 tests) + the hash tests on a Neon branch with real-shaped users.
   Adopt only if all green. No rehash-on-login required.

## 6. Backend / root

Not run this pass: npm audit + osv-scanner on all four trees, Prisma/Vercel patch lines,
GitHub Actions SHA freshness. The frontend workspace lockfile after §1 reports 0 vulnerabilities.
