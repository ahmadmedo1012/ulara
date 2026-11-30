# r380 — FINAL (lead close-out, 2026-11-30)

**HEAD: `50f91864`** (`main` = `origin/main`). Production serves the same code:
`GET /api/v1/status` → `buildId: 50f91864b68c`, `db.ok: true`,
`latestAppVersion: "1.0.0"` (read at 10:39Z).

CI on `50f91864`: **success**, run `46399075052`, 1 028 s. The same push also
ran Size gate (`46399075626`, success), deadcode (`46399075603`, success),
Web quality (`46399075276`, success), Deploy (Vercel) (`46399075302`, success)
and Deploy smoke (`46399075338`, success). Product sweep (`46399075296`) was
still running when this file was written — its result is the one open receipt,
and the same job passed on the two preceding commits of this round.

## What changed, with the number that proves it

| lane | change | proof |
|---|---|---|
| Web | `/auth` a11y **98 → 100** and SEO **92 → 100** (footer heading level; per-route canonical) | Lighthouse 3-run medians on production, `evidence/lighthouse-before.md` → `lighthouse-after.md`; 3 unit tests `r380-route-canonical.test.tsx` |
| Web | axe 4.14's new `label-content-name-mismatch` fixed at 6 controls (bell, user trigger, AI gap card, conversation row, copy, regenerate) | `ai-assistant.e2e.ts` 5/5, `notifications.e2e.ts` 2/2, `r351-shell-chrome.e2e.ts` 16/16 |
| Deps | 6 safe bumps adopted (chart.js 4.6.2, react-chartjs-2 5.3.1, lenis 1.3.29, zustand 5.1.0, axe-core 4.14.1, @axe-core/react 4.14.1); 12 workflow pins refreshed | typecheck 0, lint 0, 3 094 + 2 337 tests, build ok, bundle **860.6 / 878 KB** |
| Deps | `argon2@0.45.2` and `@tanstack/react-query@5.108.4` **rejected with the measured failure** and pinned by exact series in `dependabot.yml` | 9 backend `tsc` errors; 2 failing r360-F4 tests that pass on 5.62.7 |
| Deps | 9 stale `dependabot/*` branches deleted after triage | `git ls-remote` now lists `main` + the archived identity branch (+ the 6 fresh Dependabot PRs of the next cycle) |
| Platform | Neon org resolved (`org-frosty-salad-58512824`), project/branches/endpoints identified, safety branch + **read-only** endpoint created, production row counts read from the copy | `SERVICES.md`; 46 users, 2 373 login events, 580 indexes |
| Platform | Vercel production branch / deployment / 24 env names / domain / headers / status verified | `SERVICES.md` |
| Platform | Resend and GitHub refusals recorded verbatim (send-only key → 401; Dependabot alerts disabled; no code-scanning analysis; no branch protection) | `SERVICES.md` |
| Security | `npm audit` on four trees with per-finding triage | `SECURITY.md` |
| Docs | `SERVICES.md`, `DEPENDENCIES.md`, `SECURITY.md`, `LEDGER-lead.md`, before/after Lighthouse + 15 raw JSON | this tree |

## Two red CI runs, both fixed forward (not hidden)

1. `12ecdf28` — E2E failed on `ai-assistant.e2e.ts` with
   `label-content-name-mismatch`. Cause: the axe-core 4.14.1 bump turns that
   rule on; four real name/text contradictions had been shipping. Fixed in
   `6fb7b548` (and the copy/regenerate labels too).
2. `6fb7b548` — E2E failed on the same spec again plus the r351 word budget
   (STUDENT dashboard measured **182** words, budget 180). Cause: my first fix
   added a hidden prefix that the budget counts as text. Fixed in `50f91864`
   by naming the trigger from its own rendered text; the budget is back at 180.

`d9755370` (the r379 close-out) and `277bf6e7` were green before them; every
failure in this round was a real defect surfaced by the round's own work.

## NOT done, and why (no silent gaps)

- **Two sub-agent lanes (web/backend) did not run** — this harness exposes no
  coding sub-agent, so the brief's §3-A/§3-B workstreams were executed by the
  lead only where it could be measured. Font subsetting, AVIF/srcset,
  visual-regression baselines, the deep keyboard walk, the cross-browser sweep,
  real-flow E2E specs, backend load test, authorization matrix, push receipts,
  emulator soak, APK/IPA rebuild: **not done this round.**
- **Neon indexing/EXPLAIN**: at 46 users / 2 373 events / 8 assignments there is
  no measured slow query, and the round's rule is additive-with-evidence. 580
  indexes already exist. The honest output is the row counts plus the finding
  that `pg_stat_*` is empty on every branch.
- **Resend domain state**: the key is send-only (401 "restricted"); no test
  email was sent (no owner address supplied, one-send maximum).
- **Restore drill**: safety branch + read-only endpoint exist and were read from,
  but a timed restore of migrations onto it was not performed.
- **vite 8 / vitest 5** (the only fix path for 2 critical + 1 high audit
  findings, dev-only): deferred to a toolchain round with the full suites.
- **Branch protection / Dependabot alerts / CodeQL**: owner decisions on a repo
  the owner pushes to directly; recommended in `SERVICES.md`, not switched on.
- **APK/IPA from this commit**: `android-apk.yml` and `build-ios-sidestore.yml`
  ran on `50f91864` (the build outputs are the workflow artifacts); no asset was
  published to `latest` this round, so the tag and its APK are unchanged.
- **`/`, `/about`, `/help` were not re-measured after the change** — their code
  paths did not change, and claiming fresh numbers without running the tool is
  what this round forbids.

## Owner-only list

1. **Real-phone D01 run** (`docs/redesign/r379/D01-DEVICE-CHECKLIST.md`).
2. **FCM v1 service-account JSON + Apple/APNs** (then `PUSH_ENABLED=true`);
   `PUSH_ENABLED` still defaults to `false` (`backend/src/env.ts:154`).
3. **Resend sending-domain verification** (dashboard → Domains).
4. **Neon housekeeping**: delete `backup-r380-20261130T083354Z` +
   `ep-restless-butterfly-b9v2tc9g` when signed off (kept as this round's
   restore point).
5. **Repo settings**: Dependabot alerts on; branch protection with the CI job
   names as required checks; consider CodeQL.
6. **`ULARA_TEST_ACCOUNTS`** in production — confirm it is off before a real
   cohort uses the platform.
7. **Apple Developer / store accounts** for the IPA path.
