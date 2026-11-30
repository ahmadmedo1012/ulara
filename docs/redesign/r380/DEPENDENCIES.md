# r380 — DEPENDENCIES (Dependabot triage)

Nine Dependabot branches were open on 2026-11-30. Each one was diffed, and the
two low-risk groups were **applied on `main` directly** (so history stays linear
and the PRs close themselves). Nothing was merged through a PR of our own.

## Applied on `main`

### 1. `dependabot/npm_and_yarn/npm-minor-patch-01d0bc5607` — partial (6 of 8 packages)

| package | from → to | verdict |
|---|---|---|
| `chart.js` | 4.4.7 → 4.6.2 | adopted |
| `react-chartjs-2` | 5.2.0 → 5.3.1 | adopted |
| `lenis` | 1.1.5 → 1.3.29 | adopted |
| `zustand` | 5.0.2 → 5.1.0 | adopted |
| `axe-core` | 4.10.3 → 4.14.1 | adopted |
| `@axe-core/react` | 4.10.2 → 4.14.1 | adopted |
| `argon2` | 0.41.1 → 0.45.2 | **rejected — measured break** |
| `@tanstack/react-query` | 5.62.7 → 5.108.4 | **rejected — measured regression** |

Gates after adoption: `typecheck` 0 errors, `lint` 0, frontend **3 091/3 091**
(257 files), backend **2 337/2 337** (114 files), `build` ok, bundle
**860.6 KB gz** (was 855.5; the chart.js bump costs +5.1 KB, ceiling 878 — still
inside), stylelint ratchet green.

**Why `argon2@0.45.2` was rejected** — it is published as a *minor* but is a
breaking change: the `argon2.Options` type export is gone and `hash()` is typed
as returning `Buffer`, producing **9 backend `tsc` errors** across
`lib/password.ts`, `auth.service.ts`, `password-reset.service.ts`,
`test-accounts.ts`, `institution.routes.ts`, `users.routes.ts`. Password hashing
is not a place to improvise: the PHC string format must not change, so the
upgrade needs its own round with hash-compatibility tests. Pinned back to
`0.41.1`.

**Why `@tanstack/react-query@5.108.4` was rejected** — 2 unit tests regress in
`frontend/tests/unit/r360-f4-backend-ui.test.tsx` («the settings register speaks
the REAL preference endpoint»): the preference rows never render, so the test
cannot find the toggle named «العاجل — مفعّل». Reproduced with 5.108.4, gone
with 5.62.7 (11/11 pass). Tests are law, so the bump waits for a root-cause fix
in the query wiring, not a test edit. Pinned back to `5.62.7`.

### 2. `dependabot/github_actions/github-actions-a1fd9dbc0a` — adopted whole

12 workflow files, every `uses:` pin refreshed by SHA (`actions/checkout` v4 →
v7.0.1, `gitleaks/gitleaks-action` v2.3.9 → v3.0.0, `setup-node`, `cache`,
`upload-artifact`, …). Workflows are lead-owned and CI validates them on the
push. If any pin turns out incompatible with a hosted runner, the fix is a
one-line revert of that file, not a rollback of the round.

## Deferred (branch left for a dedicated round, ADR-style reason)

| branch | change | why not now |
|---|---|---|
| `vite-8.4.0` | vite 5.4.21 → **8.4.0** | major; needs `@vitejs/plugin-react` ≥5 and a full build/E2E pass. **Security-relevant**: `npm audit` flags 7 advisories on vite 5 (dev-server path traversal, `server.fs.deny` bypass, launch-editor RCE on Windows). Dev-only, never shipped to users, but it is the top item for the next round. |
| `vitest` (implied by audit) | 2.x → 5.1.2 | `npm audit` critical/high (`tinypool` prototype-pollution → RCE, vitest UI arbitrary file read) are fixed only in 5.x. Same round as vite 8. |
| `lucide-react-1.81.0` | 0.469.0 → **1.81.0** | a 0.x→1.x jump on the icon library that feeds the 58-glyph curated system (`Icon.tsx`) and the bundle gate; needs a glyph-by-glyph check plus a measured bundle delta. |
| `testing-library/jest-dom-8.0.0` | 6.6.3 → 8.0.0 | major; matcher semantics change under 3 091 tests. Cheap to try, but not with the round's remaining budget. |
| `hookform/resolvers-7.0.9` | 5.9.2 → 7.0.9 | two majors; form validation contracts are law-tested. |
| `apps/mobile/mobile-patch-97ddb00751` | 23 Expo SDK-58 patch bumps | needs an `apps/mobile` install + jest + a device/emulator pass; the mobile tree has its own lockfile and no local emulator this round. |
| `apps/mobile/react-hook-form-7.92.0`, `react-native-gesture-handler-3.5.0` | patch/minor on RN | same reason; gesture-handler is native and must be proven on a device build. |

## `dependabot.yml` changes made this round

- `open-pull-requests-limit` 5 → **3** for the root npm tree and github-actions
  (the mobile tree was already 3).
- Precise version pins with the measured reason, instead of broad semver
  ignores — so a *different* future version is still proposed:
  `argon2: ['0.45.x']`, `@tanstack/react-query: ['5.108.x']`.
- Existing majors block (react, react-dom, react-router-dom, zod, prisma,
  `@prisma/client`) kept as is.

## Branches deleted after the push

`dependabot/npm_and_yarn/npm-minor-patch-01d0bc5607` and
`dependabot/github_actions/github-actions-a1fd9dbc0a` (applied), and the ones
consciously rejected above — deleting them is what lets Dependabot re-open a
fresh, rebased PR next cycle. The archived identity branch and every tag stay untouched.

## Dependabot round 2 (PRs 71-76, 30 Nov)

| PR | Decision | Evidence |
|---|---|---|
| 71 argon2 0.41.1 → 0.44.0 | **adopted** | backend tsc clean, auth-rotation + auth-test-accounts tests 56/56, native `hash`/`verify` round-trip true |
| 71 react-query 5.62.7 → 5.107.2 | **rejected** | F4 unit tests fail (2/11) on 5.70, 5.80, 5.90, 5.100, 5.107.2; pass 11/11 on a clean 5.62.7 tree. Blocked >=5.63.0 in dependabot.yml |
| 74 mobile-patch (20 Expo SDK-58 patch bumps incl. react 19.3.1) | **adopted** | apps/mobile tsc clean, jest 64 suites / 2022 tests pass. JS is shared with the next APK build; no EAS build run this round |
| 76 keyboard-controller 1.22.7 → 1.24.0 | **adopted** | same gates; Mobile CI green on the PR branch |
| 75 reanimated 4.7.1 → 4.8.0 | **rejected** | Mobile CI red on its branch (run 46386340687); ignored in dependabot.yml |
| 72 express-rate-limit 7.4.1 → 8.7.5 | **rejected** | major, limiter behaviour; ignored |
| 73 typescript 5.7.2 → 7.0.2 | **rejected** | major; the deadcode gate pins 5.7.2; ignored |

NEXT: re-baseline nothing; mobile native bumps are proven on the next APK build/soak.
