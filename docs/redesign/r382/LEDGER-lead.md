# r382 — LEDGER (lead)

Every line carries a SHA, run id or measured number.

| # | item | evidence |
|---|---|---|
| 1 | §0 inventory: origin/main = `c2736469` (batch c44401f5, 278a9c7a, fa5e07b5, c2736469); origin refs = main + 6 Dependabot branches + the archived identity branch (name per r382 brief; not spelled here — zero-trace bans that token in tracked content) + tags (latest, sidestore-latest, builds-ledger, v1.0.0, r369-final-pre-promotion) — verified via `git ls-remote` | HEAD = origin/main = c2736469; pre-existing dirty p4 evidence files preserved (not mine) |
| 2 | Run state on c2736469 (verified via `gh run list`): CI 46481269033 success, Pixel 46481269055 success, Deploy 46481269182 success, Deploy smoke 46481269282 success, Web quality 46481268960 success, deadcode 46481269031 success, Size gate 46481269283 success, Product sweep 46481269028 success (STUDENT + ADMIN finished green), Lighthouse CI 46481267129 FAILURE | L2 closed: sweep conclusion=success. L1 open: LHCI NO_NAVSTART on `/` (fetchTime 2026-11-30T18:10:32Z), no artifact uploaded (include-hidden-files fired, path empty) |
| 3 | Lighthouse root cause (from run log): single navigation-mode run hit NO_NAVSTART (LHTraceProcessor.createNoNavstartError, HeadlessChrome/158) — the known flake also seen in r380 `/about` run3; one flaked run aborts the whole 9-run autorun, so no scores and no files | fix: `--disable-dev-shm-usage --no-sandbox` chrome flags + retry loop (up to 3 attempts) in `.github/workflows/lighthouse-ci.yml`; upload `if-no-files-found: error` |

NEXT: dispatch fixed Lighthouse workflow; rebuild coverage-inventory gate (L3); security re-run (L4); deps triage (L5); docs/freeze (L6); services browser pass; final verify (L7).
