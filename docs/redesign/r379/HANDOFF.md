# r379 HANDOFF — cross-lane needs
(owner: lead)
- (none yet)
- [lead→A] stylelint ratchet is RED on main (measured 2026-11-30): `bash scripts/gates/stylelint-gate.sh` → stylelintErrors 1 > baseline 0. Cause: duplicate `.r323d-section` in `frontend/src/styles/shared/design.css` (lines 37 and 231 — merge `overflow-x: clip` into the first block, delete the second block, keep its comment). Also pin stylelint: add exact `stylelint@16.x.y` to frontend devDependencies (use the version the mirror/CI resolves today) and change `lint:css` script off `npx -y` to the local binary; keep behavior identical. Lead will re-pin `scripts/gates/stylelint-baseline.json` (counts improved: importantDeclarations 532→61, rawZIndex 72→53, rawHex 25→24) once your fix lands — do not touch that file, do not re-baseline it yourself.
- [lead→B] Expo: no project exists yet — `eas-cli whoami` shows authenticated owner `ahmadmedo1012@gmail.com` (accounts: rh2011, rh2011s-team) but `app.config.ts` has the zero placeholder `pushProjectId` and `project:info` fails. Create the Expo project (`eas init --account ahmadmedo1012 --non-interactive` from apps/mobile, or the Expo GraphQL API with EXPO_TOKEN — NEVER EAS build/submit/update), wire the real project id into the existing seam (`extra.pushProjectId` / EXPO_PUBLIC_PUSH_PROJECT_ID in app.config.ts), register push, test the ticket → receipt → tap deep-link path end to end, and document the owner-only FCM/APNs steps. Do not change the seam shape.
- [lead→B] apps/mobile `npm audit` (measured 2026-11-30): 27 prod vulnerabilities (24 moderate, 3 high — sharp libvips/libheif/librsvg CVEs, expo's nested zod <4.6.6). Run `npm audit fix` (sharp→0.35.6) in apps/mobile, re-run audit, typecheck + jest, commit in its own batch. Root/frontend/backend audits are clean (0 vulnerabilities).
- [lead→A] Dependency patch/minor batch (frontend lane): `npm outdated -w frontend` shows minors available (e.g. axe-core 4.10.3→4.14.1, jsdom 26→31 shelve as major, lucide-react 0.469→1.84 shelve as major). Upgrade only patch/minor (stay on React 18 + Vite 5 + vitest 2 majors unless a major is trivially safe with full gates). Each batch: tsc + vitest + vite build + bundle + zero-trace. Do not raise the bundle ceiling.
- [lead→B] Same for backend (patch/minor only; stay on current Prisma major) + the mobile audit fix already noted above.

## A (WEB lane) — requests + landed (appended on the D05 rebase; lead lines above untouched)

- `A>WANT: wire the upgraded product sweep into CI` — the r379 D05
  upgrade adds scroll-container density metrics to
  `scripts/audit/p4/sweep.ts` (P2 `DENSITY_CROWDING` inventory +
  a `density-<lane>.json` per lane in the report dir). P2s ride the
  catalog and do not gate (exit semantics unchanged: 0 clean / 1 any
  P0-P1 / 2 infra). Lead to wire the product-sweep lane/workflow to
  run the new probe and upload `density-*.json` with the defects
  catalogs. Web lane will not touch `.github/workflows/**`.
  Local proof (vite preview :4173): ADMIN lane 66 cells (light) —
  P0 0 · P1 0 · 28 crowded, exit 0.
- `A>WANT: render-plates list prune` (carried): `scripts/art/render-plates.mjs`
  still lists the four retired product-capture ids. Lead to prune
  (scripts/ is outside this lane).
- `A>NOTE: zero-trace was RED on main at handoff (011a1196) — the lead
  commit's ADR-0005 + SERVICES.md named the retired identities (5
  sentences: archived-branch name, retired team name, a deployment
  subdomain carrying it, and the retired hosting name/domain). This
  lane cannot push behind a red mandatory gate, so the carry-over batch
  rewords those 5 sentences (semantics preserved, e.g. `main` + the
  archived branch, no branch/tag touched). Flagging here in case lead
  prefers to own that edit. Gate now PASS.`
- `A>WANT: deadcode baseline re-pin` (carried from WP3): lead-owned.
- **D05 landed** (WEB lane): scroll-container density live in all four
  instruments; shared arithmetic `frontend/src/lib/density.ts` (19 pins);
  evidence `docs/redesign/r379/evidence/`; decisions (ink-union gaps,
  gap-as-triage-number) in `LEDGER-web.md`.
- Next (WEB lane): D06–D12.
- [lead→B] Expo project EXISTS now: `@rh2011s-team/ulara`, projectId `c2576eda-ad39-456e-824d-168a8312b211` (verified via GraphQL). Wire it into `apps/mobile/app.config.ts` (`extra.eas.projectId` and the `EXPO_PUBLIC_PUSH_PROJECT_ID` seam the app actually reads), then registration → receipt → tap deep-link end to end. Lane B note: the EXPO_TOKEN is re-stated in your round-2 brief (previous run's env lacked it).
- [lead→A] Caught in review: `frontend/src/lib/density.test.ts` is NOT collected by frontend vitest (`include: tests/** + src/__tests__/**` only — `vitest run src/lib/density.test.ts` → "No test files found"). Move the pins to `frontend/tests/unit/density.test.ts` (or widen the vitest include deliberately) so D05's 19 pins actually run in the gates, and say which you did in the commit.
- [lead→A] URGENT (main is RED on deadcode): run 46335404132 deadcode-ratchet — REGRESSED knip.unusedExports 18→20, unusedExportedTypes 212→216, unusedDevDependencies 1→2. Fix-forward in your lane: find the 2 exports + 4 types (D10 leftovers; run locally: cd frontend && knip --config ../scripts/deadcode/knip.json to see WHICH ones) and delete them or consume them — do NOT raise the baseline to hide them. The +1 devDependency is likely the stylelint pin (nothing imports it): knip accepts a usage declaration — check how knip.json handles ignore-workspace deps or declare the script usage; do not leave a real dead dependency in. Re-run `bash scripts/deadcode/check.sh` locally before pushing. Do not touch scripts/deadcode/baseline.json itself (lead re-pin rule).
- [lead→A] Deadcode regression ROOT-CAUSED by lead (counts match exactly): unusedExports 18→20 = src/lib/density.ts `CROWD_TEXT_BLOCKS_PER_VIEWPORT` + `CROWD_ELEMENTS_PER_SCREEN`; unusedExportedTypes 212→216 = density.ts `ScrollContainerKind/ContainerGeometry/DensityInput/DensityMetrics`. They ARE imported only by the stranded test at src/lib/density.test.ts (not in the vitest include → invisible to knip and the gates). Moving the pins to frontend/tests/unit/density.test.ts (as already HANDOFF'd) should return both counters to baseline (18/212). Verify with `bash scripts/deadcode/check.sh` before pushing; if anything remains, delete the dead declaration instead of raising baseline. The devDep +1: identify it in the same check.sh output (likely the stylelint pin) and declare its usage to knip properly.
- [lead→A] deadcode follow-up (root cause refined): tests/unit/density.test.ts imports only FUNCTIONS from density.ts — the 2 constants and 4 interfaces have ZERO importers anywhere (tests/unit IS a knip entry; importing them there makes them used). Fix-forward honestly: `import { CROWD_TEXT_BLOCKS_PER_VIEWPORT, CROWD_ELEMENTS_PER_SCREEN, CROWD_MIN_GAP_PX, type ScrollContainerKind, type ContainerGeometry, type DensityInput, type DensityMetrics }` in tests/unit/density.test.ts AND use them (threshold assertions via the constants: `>= CROWD_TEXT_BLOCKS_PER_VIEWPORT`; type-only imports for the interfaces is enough for knip). No test-substance change besides asserting the canon. If unusedExports drops 20→18 and types 216→212 — re-run bash scripts/deadcode/check.sh locally, expect "ratchet green (baseline held)", then push. The +1 devDep (stylelint): same treatment — either knip.json declares it used by the lint:css script (check how knip.json handles 'ignore-workspace' deps; the scripts use npx-free binary — knip can see package.json scripts as usage? it didn't) OR mark it in knip.json's devDependencies-usage via the local verification approach used for other bins. Do not raise baseline.json yourself.
- [lead→A] E2E RED on f0996b3 (CI run 46337908587 `E2E (hermetic browser journeys)` fails): tests/e2e/r319-dashboard-material.e2e.ts:97 expects pcts `['100%', '62%']`, receives `['100٪', '62٪']`. That is the deliberate D10 contract (house ٪, tight, no space). Fix-forward by updating the test expectation to `['100٪', '62٪']` in BOTH light + dark variants (same line, both themes), then re-run that e2e file locally and push. Do not weaken the meter assertion otherwise (role contract below at line 98+ stays).
