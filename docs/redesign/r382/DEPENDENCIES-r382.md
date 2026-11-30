# r382 — DEPENDENCIES (lead triage, 2026-11-30)

## react-query: ROOT-CAUSED and un-pinned (brief L5)

The pin (`>=5.63.0` blocked in `dependabot.yml`, r380) hid a test race, not an app bug. Measured root cause (scratch worktree `/tmp/ulara-dq`, `@tanstack/react-query@5.108.4`):

- Reproduction: `frontend/tests/unit/r360-f4-backend-ui.test.tsx` — 2 failed / 9 passed on 5.108.4; 11/11 on 5.62.7. (Note: r380's bisect versions 5.80/5.90 do not exist on npm; the failure reproduces on the real target 5.108.4.)
- Root cause: the SettingsPage preference rows render their Arabic labels while the prefs query is **pending** (badge text `موقوف` is the pre-data default), and the toggle is `disabled={loading || value === undefined}`. On ≥5.63 react-query schedules the fetch a beat later, so the test's click poll found the (disabled) button and the click was a no-op — the optimistic mutation never dispatched (cache trace: `puts=[]`, no mutation events). The app is correct: a probe hook showed `isPending=true → false` with data landing, i.e. the button enables on data. The test raced the fetch.
- Fix (contract-preserving — assertions untouched, both tests now await the data-loaded/enabled toggle before asserting/clicking): `r360-f4-backend-ui.test.tsx`, 11/11 on 5.108.4.
- Adoption decision rides the full frontend suite (running on scratch). Only if the full suite is green: bump `frontend/package.json` to 5.108.4, drop the `>=5.63.0` ignore (with measured reason in the commit), regenerate package-lock.

Also on origin right now: Dependabot branch `npm-minor-patch-d89d3b04b8` proposes react-query **5.62.16** (same series) — superseded by the 5.108.4 adoption if the suite is green.

## Majors: ADR note + exact-major ignores (no adoption this round)

| package | major | decision | reason |
|---|---|---|---|
| `vite` 5.4.21 → 8.4.0 | 8 | ignore added (`version-update:semver-major`) | needs `@vitejs/plugin-react` ≥5 + full build/E2E pass; dedicated toolchain round |
| `vitest` 2.1.9 → 5.x | 5 | ignore added | same round as vite 8 (audit fix path) |
| `express-rate-limit` 7.4.1 → 8 | 8 | already ignored (r380) | limiter behaviour; own migration plan |
| `typescript` 5.7.2 → 7 | 7 | already ignored (r380) | deadcode gate pins 5.7.2; own migration plan |
| `react-native-reanimated` 4.7.x → 4.8.0 | 4.8.0 | already ignored exact `4.8.0` (r380) | native; prove on device build |

Adoption rule applied: no major adopted without all gates green. Anything green-on-scratch still needs the lead's full gate run before push.

## Fresh Dependabot branches (open on origin, triaged this session)

| branch | change | verdict |
|---|---|---|
| `lucide-react-1.82.0` | 0.469.0 → 1.82.0 | **deferred** — 0.x→1.x jump over the curated Icon system + bundle gate; needs glyph-by-glyph check + measured bundle delta |
| `stylelint-18.1.0` | 16.26.1 → 18.1.0 | **deferred** — major over the CSS ratchet; own round |
| `npm-minor-patch-d89d3b04b8` | express-rate-limit 7.5.1 (patch), typescript 5.9.3, react-query 5.62.16 | **partial** — react-query superseded (see above); rate-limit + typescript go with their lane owners (backend owns backend/package.json) |
| `mobile-patch-f3f2946a49` | reanimated 4.7.2 (patch) | mobile lane (B) may adopt with its gates |
| `react-native-worklets-0.14.0` | 0.13.0 → 0.14.0 | mobile lane; needs device pass |
| `mobile/typescript-7.0.2` | ~6.0.3 → ~7.0.2 | **deferred** — major |

## Security-relevant note

The only `npm audit` criticals/highs are the dev-toolchain cluster (vite 5 / vitest 2) — see `SECURITY-r382.md`. The vite 8 + vitest 5 round is the fix path and stays a named NEXT.
