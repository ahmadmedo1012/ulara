# r380 — close-out ledger (takeover, 30 Nov)

Every line carries a SHA, run id or measured number.

| # | item | evidence |
|---|---|---|
| 1 | Product sweep red on `07082c2e` (axe 4.14 color-contrast, STUDENT + TEACHER) fixed at token/primitive level, gate not weakened | `577449e7`, `2d267fba` (R305 pin: ink lives in `patterns.css`), `82f00e9b` (teacher dashboard live label); sweep `46432169497` success |
| 2 | deadcode ratchet regression from duplicated CSS (jscpd 243 → 242) | `88b4e2d9`, deadcode `46416363937` success |
| 3 | backend test typecheck red since `f555ac1a` (TS2345 in authz matrix test) | `190f2b4a`; CI `46438270249` success on `d39a8d8f` |
| 4 | Dependabot 71-76 | `d39a8d8f`; table in `DEPENDENCIES.md` (argon2 0.44.0, mobile patch group, keyboard-controller adopted; react-query >5.62.7, reanimated 4.8.0, 2 majors rejected with bisect/run evidence); all 6 branches gone |
| 5 | Mobile bump built: APK `46438271449` success, IPA `46438270293` success; `latest` release `ulara.apk` updated 14:46:17Z (112,411,722 B) + `SHA256SUMS.txt` | releases/tags/latest |
| 6 | D01 emulator soak, run `46435553864` on `82f00e9b` | conclusion success, artifact `soak-forensics` 4,324,145 B |
| 7 | Services pass round 2, `ULARA_TEST_ACCOUNTS` verified in code | `SERVICES.md` |
| 8 | Local load test (autocannon, embedded PG, 1 vCPU) | `evidence/load-test.md`, harness `scripts/loadtest/run.mjs` |
| 9 | Supply chain: gitleaks (870 commits, 9 false positives), osv (matches npm audit triage), semgrep (749 files, 0 findings), workflow permissions fix, header audit | `SECURITY.md` |
| 10 | Cross-browser smoke | Firefox: 20/20 cells (10 routes × 390/1280) pass `scripts/audit/p4/probe-crossbrowser.ts --engine firefox`. WebKit: `playwright install webkit` fails in the sandbox (system libs); the probe takes `--engine webkit` and runs in the existing CI `ios-webkit` job environment. |
| 11 | Lighthouse (mobile, prod): `/` 94, `/about` 96, `/help` 97 perf, a11y/BP/SEO 100; `network-requests`: fonts are already split by `unicode-range` (arabic/latin), `uses-responsive-images` and `modern-image-formats` score 1 | `evidence/lighthouse-before.md` |
| 12 | Font subsetting / AVIF: not changed | measured: no failing image audit, 5 font requests ≈ 106 KB of 436 KB; a subset would save tens of KB at the cost of a glyph-coverage risk for Arabic UI text, with perf already 94-97. Decision logged, not a gap. |

| 13 | Forced-colors probe (6 routes: focus ring + named controls), wired into the Product sweep ux-probes job | `7dcfbff9`; local 6/6 ok. Keyboard, zoom and reduced-motion probes were already gated in the same job. |
| 14 | Real-flow e2e specs (hermetic): exam attempt (timer, per-answer autosave on the wire, confirm dialog, one submit), owner activity (tabs, honest empty), owner role change (cancel sends nothing, confirm sends one exact POST), assignment submit (local refusals send nothing, valid answer posts one exact body) | `7959ae72`, owner-activity, owner-user-role, assignment-submit commits; CI `46446890921` success on `af36da60` (E2E job included). The web has no admin "create user" form (accounts self-register), so the owner role change is the real account action. |
| 15 | Pixel baselines: 12 pages x {390,1280} x {light,dark} = 48, generated on the pinned CI runner (ubuntu-24.04) by `pixel-baseline.yml` | run `46452404946` success: generate + determinism check 1 + check 2 all passed; baselines committed under `frontend/tests/pixel/__baselines__` (48 PNG, 13.1 MB, lossless-recompressed, pixel-identical verified) |
| 16 | Pixel gate: `pixel-check.yml`, path-filtered (frontend src, public, index.html, vite config, pixel suite, e2e fixtures) | `pixel-check.yml`; first run `46458216222` success on `de753efd` (48 compares pass) |
| 17 | Lighthouse CI budgets from measured numbers: performance floor 0.75; on the CI runner (run `46454322007`, 3 runs/URL, mobile) the performance medians were 0.80 `/`, 0.85 `/about`, 0.84 `/help` (dev machine reads 94-97, so the floor comes from the runner's own numbers); accessibility / best-practices / SEO held at 1.0 (100 on the dev-machine baseline). First attempt failed because `preset: perf` skips the other categories; removed. | `lighthouse-ci.yml` + `lighthouserc.json`, weekly + dispatch against production; passing run `46458313550` on `de753efd` |
| 18 | deadcode red from my own new test dir (knip unusedFiles 1 to 2) fixed by registering `tests/pixel` as an entry, no baseline change | `3ac5bb6a`; deadcode `46452793432` success on `5a30259d`; local ratchet 10 at baseline, 0 regressed |
| 19 | Vercel free-plan quota hit: `api-deployments-free-per-day` (100/day) on `726065c0`, Deploy `46452329781` red | external limit, not a code failure. Mitigation `5a30259d`: deploy path filter excludes tests, test configs and *.md, plus `vercel.json` `ignoreCommand`; replay over the last 60 commits: 28 deploys to 21. Production stays on `af36da60`. |

## NEXT

- Neon branch copy for the load test and FK indexes: needs the Neon token (not held). The load test ran against embedded Postgres instead (`evidence/load-test.md`).
- `Permissions-Policy` header: owner confirmation.
- Re-run Deploy (Vercel) by dispatch once the quota resets.

## Owner-only

Vercel plan or the daily deployment quota (100/day on the free plan); Neon backup branch / read endpoint deletion after sign-off; Resend domain state (send-only key); Vercel `ULARA_TEST_ACCOUNTS` delete and confirm `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` unset; branch protection, Dependabot alerts, CodeQL.
