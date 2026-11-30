# r379 — CLOSEOUT (lead verification, 2026-11-30)

FINAL HEAD: `210cdaa1` (origin/main). Production serves the same code:
`GET /api/v1/status` → `buildId: 210cdaa19b63`, `latestAppVersion: "1.0.0"`,
`db.ok: true` (2026-11-30T08:14Z).

CI on `210cdaa1`: **all green** — CI, Product sweep, Web quality, Size gate,
deadcode, Deploy (Vercel), Deploy smoke. The first closeout push (`b78d5e10`)
was red on two counts, both fixed forward in `210cdaa1`: the last two r319
E2E specs still asserted Latin `%` (D10 ships `٪`; 17/17 now green), and this
doc named the archived identity branch (zero-trace); it is now referred to
only as «the archived identity branch». No branch or tag was touched (the archived identity branch
and the `latest` / `sidestore-latest` / `builds-ledger` / `v1.0.0` /
`r369-final-pre-promotion` tags all remain untouched).

## Defect register (r378) — status

| ID | Status | Proof |
|---|---|---|
| D01 | CLOSED (code) · real-phone run owner-only | session diagnostics + reason codes (`38baf3cf`), checklist `D01-DEVICE-CHECKLIST.md`, jest 37/37 |
| D02 | CLOSED | `/app` download page (size + sha + live version) |
| D03 | CLOSED | `/campus` live product seats |
| D04 | CLOSED | shared scroll spine on long pages |
| D05 | CLOSED | scroll-container density in all four instruments; `density-ADMIN.sample.json` |
| D06 | CLOSED | CLS max 0.0524 @768 (was 0.1225 @320); `r376-cls-after-d06.json` |
| D07 | CLOSED | axe contrast 7→0 dark cells; `r376-plates-after-d07.json` |
| D08 | CLOSED | 17 thin routes now h2–h8 (exception: error sheets h=1 by design); `r376-d08-after.json` |
| D09 | CLOSED | sub-44 targets 108→0 (scrolling re-census 3→0); `d09-inventory-verify.json` |
| D10 | CLOSED | one formatter `formatPctValue` («78.4٪», tight, Latin digits) incl. ProgressBar; 32→0 |
| D11 | CLOSED | one h1 on every page (`2a93833c`); `r376-d11-after.json` |
| D12 | CLOSED (decided) | five routes are intentional auth gates that resume via `state.from`; `/admin/analysis` legacy redirect with no live links |
| D13 | CLOSED (evidence) | role dashboards in CI forensics: no overlap (duplicate number fixed in `b6c11b71`) |
| D14 | CLOSED | `docs/api/openapi.json` regenerated (391 ops), mobile `api:types` zero drift |
| D15 | CLOSED | `/status` `latestAppVersion = 1.0.0`, `/app` reads it |
| D16–D19 | CLOSED | overlap/clipped buttons fixes landed pre-r379 |
| D20 | CLOSED | gitleaks false positive cleared on the next push |

## Lane results

### WEB (A)
D05–D12 landed (SHAs in `LEDGER-web.md`). WP5 measured with the new instrument:
ADMIN lane 66 cells — **phone (390) 0/33 crowded**; the 28 crowded cells are all
1440-wide data tables (e.g. `/admin/analysis` 47.6 text/viewport), i.e. the
intentional dense-desktop register, not phone crowding. Page structure for the
spine comes from D08 (real h2 sections on the 17 thin routes) + D11 (single h1).

### MOBILE + BACKEND (B)
D01 instrument + export row + checklist; Expo project `@rh2011s-team/ulara`
wired (`extra.eas.projectId` + `pushProjectId`); backend push seam
(`EXPO_ACCESS_TOKEN`, serverless daily housekeeping); push ticket path proven
in sandbox both auth modes; mobile audit 27 → 0 high (20 moderate residual,
upstream SDK pins); backend patch batch, 0 prod vulns.

### PLATFORM (lead)
Size gate GREEN — docs track 105,696 KB / 112,640 KB (110 MiB), every round
≤ 40 MiB. zero-trace PASS. stylelint ratchet GREEN (errors 0; counts 61/53/24).
deadcode ratchet GREEN (10 at baseline, 0 regressed; unusedExportedTypes 212).
tokens/colors/raw-css/motion/icons/csp ALL PASS. copy-lint 387 files 0
violations. check-meta 0 findings.

Hygiene closed this pass: root scratch probes already absent; `tools/daemon.js`
is already cwd-relative (TD-10 closed); `scripts/art/render-plates.mjs`
`LADDER_IDS` are the four ids actually consumed by `PlatesPage.tsx` (the
"retired ids" note was stale — no prune needed); `specs/` kept as the shipped
planning record (128 KB, no build consumer, negligible against the cap).

## Local verification (measured this pass, 2026-11-30)
- `npm run typecheck` → 0 errors (both workspaces + tests)
- `npm run lint` → 0 errors
- frontend vitest → **257 files / 3,091 tests passed**
- backend vitest (`DATABASE_URL` unset) → **114 files / 2,337 tests passed**
- `npm run build -w frontend` → 0; bundle gate **855.5 KB gz total / 52.3 entry / 95.4 pdf** (PASS)
- stylelint gate, deadcode ratchet, size gate, zero-trace, design gates, tokens:check → PASS
- the two r319 E2E specs re-pointed to `٪` → 17/17 pass locally

## Not closed (honest)
- Real-device D01 run (owner, 10-minute checklist) and real push delivery
  (owner: FCM v1 key / Apple account, then `PUSH_ENABLED=true`).
- Lighthouse / visual-regression baselines / font subsetting / webkit+firefox
  sweep: not measured this pass — no numbers are claimed.
- Neon EXPLAIN/index/autocannon: blocked on an org-scoped key (no branch created,
  no production SQL run).
- Resend domain verification: send-only key (dashboard step).
- WP5 desktop density: 1440 tables remain dense by design; no phone crowding.
