# INTEGRATION-R405 — ledger (GLM)
## Before (main ee59d8a3, runs read 2026-12-10)
CI failure (run 48414023312): 6 jobs "Product sweep" ×(ADMIN/STUDENT/TEACHER/PUBLIC/QUALITY/ux-probes) —
Artifact 16339273527: 462 cells, 599 findings P0:0 P1:1 P2:598. The P1: /admin/settings @768 light —
axe color-contrast serious×1: `li:nth-child(1) > a[href$="teachers"]` fg #b8680a on #fffdf8 = 4.11:1 (needs 4.5).
Deploy(Vercel) success; Deploy smoke success; Size gate success; Web quality success; deadcode success.
Mobile builds ledger on ee59d8a3: needs reading (below).
Branches: system(7 ahead) student(12) public(7) landing(9) — all 0 behind main.
pre-r405-integration tag pushed at ee59d8a3.

## Baseline main (local, this session)
- tsc -b: 0 errors · vite build: green · vitest: 283 files / 3334 tests ALL PASS
- check-life: OK (ambient band, WAAPI tokens, RM twins; r404 landing-hero ×4 + student map-live flagged) · check-motion-tokens: OK · check-colors: report-only OK (32 suppressed) · check-raw-css: PASS
- stylelint: 0 errors / 172 warnings (baseline ceiling)
- npm ci: root 580 pkgs · frontend 218 · mobile in bg

## I1 progress
- system merged (a58a5156 → 10c0d7fc): 120 files; NO textual conflicts (the generated file restored first — root cause fixed at once: emit() is fact-stable now, two consecutive builds verified clean). F1: tsc 0 · build green · vitest 283 files / 3332 tests pass · motion OK · colors strict OK · raw-css PASS · life OK · stylelint 0e/172w.

## I2 progress (voice + instruments)
- instruments unified: scripts/audit/{voice,click} (union rules, one schema, README); check:voice static green across 4 scopes; click static 0 findings; .vid-up-tabs floor fixed.
- voice law site-wide: BEFORE banned 14 · long 52 · Q 17 · ! 6 / AFTER 0/0/0/0 (em-dash ≤3.55% landing). 6 test pins re-pinned with reasons. vitest 3335/3335, tsc 0.
- apk-release plugin fact-stable (I2-f done at merge time). Landing claim LCP 1.9s@4x — NOT yet verified (I3).

## Session-1 close (main 504696dd, PR #123 merged)
Live CI verdicts read on the merge head: size-gate SUCCESS · deadcode SUCCESS · web-quality SUCCESS · deploy SUCCESS · Vercel READY. pixel-check FAILURE with 45/48 cells diffing (expected: the four lanes changed every surface — re-pin from the CI artifact next session, list the changed cells here). ci/product-sweep/deploy-smoke still queued at cutoff. Mobile workflows red before this round and not yet fixed (foojay-resolver in build-apk).

## Session 2 (in order)
- pixel re-pin: 45/48 cells from artifact 16398340138 (e27630ec).
- chrome audit: footer NOT duplicated — lg-colophon is the legal-pages colophon (last-updated stamp), WorldPublicFooter is the one product footer. The ×2-links claim was pre-merge.
- naming: 21 sheets styles/r404|r405 → styles/{landing,public,student,shell}; 34 importers rewritten; landing-hero = base+updates pair; gates green (3692be02).
- contracts: --w/--life byte-identical to pre-r405-integration (md5 both).
- Lighthouse measured on PROD (mobile, 4x CPU, 3 runs): / perf 0.82 · LCP 2.4s (landing's «1.9s» claim is FALSE on production — recorded) · CLS 0.024 · TBT 510ms; /auth LCP 4.1s; /student/dashboard perf 0.67. Lever identified: entry CSS 113KB gzip blocking (>50% unused on /) + react chunk 280ms scripting. CSS-split surgery = next round. Budgets pinned in lighthouserc (LCP<3000, CLS<0.05, TBT<800).

## Session 2 (continued)
- S2-7 mobile parity: android-smoke root cause = IME swallowed the login-password tap (password typed INTO email field; forensics step-025) → flow hardened per-field. foojay-resolver fix = pluginManagement injection post-prebuild. Voice parity in app copy. World-parity twin fixed at the REAL seat (brand/world.ts + paper pole in design-tokens + builder resolver) — jest 2299/2299, semantic pin re-pinned. 4add802e pushed. Capture rig dispatched once on main for the foojay verify.

## Session-2 close (final)
main=f935a202. Vercel READY (product build 2e59df23). Web 3335/3335 · mobile 2299/2299 · 0 vulns. 72-cell atlas under44=0. Branches: main+heron-identity+stars. docs 2.7MB. Pending: capture-v2 conclusion; queued ci/sweep/smoke on docs-only heads; next levers: entry-CSS split (LCP 2.4s→target <2s), student TBT, majors one-at-a-time.
