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

## NEXT (not done this round)

- Visual-regression pixel baselines (12 pages × {390,1280} × {light,dark}): needs a CI-pinned renderer so baselines are deterministic across machines; a baseline made on this sandbox would flap on the runner.
- Neon branch copy for the load test and FK indexes: needs the Neon token (not held).
- Real-flow hermetic e2e specs beyond the existing `frontend/tests/e2e` set.
- Lighthouse CI budgets in a workflow: request via `HANDOFF.md`.
- `Permissions-Policy` header: owner confirmation.

## Owner-only

Neon backup branch / read endpoint deletion after sign-off; Resend domain state (send-only key); Vercel `ULARA_TEST_ACCOUNTS` delete and confirm `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` unset; branch protection, Dependabot alerts, CodeQL.
