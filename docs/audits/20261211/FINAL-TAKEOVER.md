# Final takeover ledger — 2026-12-11

Integrated branch: `wip/final-takeover-20261211` (base `origin/main 4e0b4447`).
Lead merges: PR #128 (public platform), PR #130 via `agent/instinct-130-typecheck-fix-20261211`
(role workspaces + its test-tsconfig fix), PR #131 via `agent/instinct-131-evidence-min-20261211`
(web experience; Lighthouse evidence minimized 696189B → 23802B), `polish/r414`,
`audit/eyes-20261211` web+docs seats, backend consolidation branch
(`wip/final-backend-20261211`), mobile consolidation branch (`wip/final-mobile-20261211`),
web-followups CSS/contrast fixes + specs, defensive-support web/docs/build-script commits.

## PR dispositions

| PR | Branch | Disposition |
|---|---|---|
| #126 | `agent/qwen4-backend-platform-20261211` be637997 | Superseded by backend consolidation (5 commits cherry-picked + corrections; s3rver chain retired, lockfile −988 lines, npm audit = 3 moderate dev-only) |
| #127 | `agent/instinct-mobile-platform-20261211` 06be95e2 | Superseded by #129 (strict ancestor) inside mobile consolidation |
| #128 | `agent/glm53-public-platform-20261211` 46bcff2f | Merged into takeover branch |
| #129 | `agent/instinct-mobile-nextwave-20261211` 7a1ec1d2 | Mobile tree taken whole (superset of #127 + both `instinct-next/` lanes + five `instinct/mobile-*` lanes, all ancestors); its web lane is superseded — line-set diff vs main proves zero unique added/removed lines against the integrated tree |
| #130 | `agent/glm53-role-workspaces-20261211` e43ba304 | Merged via `agent/instinct-130-typecheck-fix-20261211` aa9976d3 (contains #130 + 4-file test fix) |
| #131 | `agent/deepai-web-experience-20261211` 91a6c073 | Merged via `agent/instinct-131-evidence-min-20261211` f68e97f6 (contains #131; evidence PNGs retained, Lighthouse JSON minimized) |

## Related-branch classifications (all behind=0 except rescues/retired-identity)

- `agent/deepai/visual-engineering-20261211`, `agent/deepai/ux-accessibility-20261211` — ancestors of #131; fully contained.
- `agent/instinct-next/mobile-runtime-product`, `agent/instinct-next/mobile-visual-ux`, `agent/instinct/mobile-{api-auth,navigation,domain-features,ui-design,tests-release}` — ancestors of #129; fully contained.
- `agent/instinct-web-followups-129-20261211` 3dc4b3d4 — 4 fix commits ported (ruler/week-strip/chip contrast, topbar breadcrumb geometry + 2 e2e specs); merge commit itself skipped.
- `audit/eyes-20261211` — web/docs/scripts seats merged; its 4 mobile commits verified already present in the consolidated mobile tree (cherry-picks resolve empty; values spot-checked: collapse fades 0.4/[0.4,0.58]/[0.58,0.8], web stagger guard, `aria-selected` tabs, agenda test).
- `agent/instinct-defensive-support-20261211` — backend 4 security commits taken by backend consolidation; web registrar copy, calendar tabpanel, docs fold corrections, Android Gradle resolver cherry-picked by lead; mobile registrar copy taken by mobile consolidation.
- `rescue/local-1210-2305` — duplicate: its slop-lint gate + BulkImport waivers + onboarding copy landed on main as `2274420f feat(r412)` (verified in tree); `frontend/probe-tmp/**` is disposable probe junk. Nothing ported.
- `rescue/local-1210-2305-app` (123 behind), `rescue/local-1210-2305-public` (115 behind) — superseded r404 snapshots: their new paths (`backoffice/BackOffice.tsx`, `styles/r404/*`) no longer exist on main; the waves landed in evolved form through r413 + the lanes above. Branches left intact on the remote as historical record; do not merge.
- The retired-identity branch — untouched by policy (its name is itself zero-trace-barred, so this ledger does not spell it).
- Unpushed commit `1eb795ee` (local `agent/qwen4-backend-platform-20261211` ahead of origin) — its audit content taken into the backend consolidation (INVENTORY regenerated from source; deferred items D1–D4 dispositioned there and below).

## Measured evidence on the integrated tree (Node v22.23.5)

- `bash scripts/verify.sh --fast` — **PASS** (tsc, frontend vitest, bundle, CSS ratchet, axe 0 serious/critical across 24 cells).
- Frontend vitest: **3390 passed**. Backend vitest: **2584 passed / 19 skipped** (148 files).
- Mobile (consolidated tree, identical content): typecheck PASS, jest **113 suites / 2416 tests PASS**, contract-check PASS (242 consumed / 390 registered / 0 unmatched), tokens:check PASS, Expo Doctor **20/20**, `expo install --check` clean, android+ios JS exports PASS (~17s each, under the 8 MiB budget), `expo prebuild` android+ios PASS (config generation only — no gradle/xcodebuild run; native-build proof rides the PR's mobile CI lanes).
- Scoped E2E: `r415-public-fixes`, `student-calendar-tablist`, `resume-contrast`, `topbar-breadcrumb-geometry` — **16 passed**.
- Contract: `docs/api/openapi.json` regenerated for the one backend shape fix (`includeSubtree` boolean); mobile `api:types` byte-identical.
- Ratchets handled with measured reasons in-commit: stylelint axes returned to baseline by tokenizing main's five creep sites (119/64/30, then 115/63 after eyes seats; baseline re-pinned to the measured drop); deadcode green via quality-lane knip entries + explicit `playwright` devDependency (baseline re-pinned: files 3→0, exports 3→2; types 31→32 / dups 229→231 reproduce byte-identical on pristine main — main's own debt, floors documented in `scripts/deadcode/baseline.json`); doc-links gate fixed for space/Arabic checkout paths (green, 11 files).
- License gate GREEN (1448 versions). Size gate GREEN. Zero-trace PASS.

## Pre-existing red on main (not introduced by this integration)

`origin/main 4e0b4447` itself fails: Surface drift, Product sweep (all roles), Pixel check,
E2E shards 2/3+3/3, deadcode-ratchet (fixed above). Deadcode/stylelint/doc-links root causes were
reproduced on pristine main and fixed here. Surface-drift/pixel/product-sweep failures predate the
takeover (identical split on the backend-only #126 branch); their verdict on this branch rides PR CI.
If pixel flags the lecture route, baselines regenerate on CI only after viewing the shots (integrator protocol).

## Residuals / owner decisions (unchanged by this work)

1. XP `split-brain` backfill SQL — apply on a Neon branch with EXPLAIN before production (query in backend consolidation report; intentionally not run blind).
2. Presigned transcript URLs (500s vs 302s) — mobile-contract decision.
3. `isOrgUnitType` delete-vs-wire — owner decision (audit §12.4).
4. Remote push delivery rides backend `PUSH_ENABLED` (dark) — owner decision.
5. Mobile jest intermittent worker force-exit warning (exit 0) — timer hunt in `src/features` suites remains.
6. Main's deadcode debt floors (unusedExportedTypes 32, duplicateBlocks 231) — paydown trajectory resumes from the re-pinned floors.
7. DB integration suite — CI/owner run (disposable Postgres); not runnable DB-free locally.

## Round 2/3 — PR #132 CI repair (measured on the PR tree)

PR #132 CI split each remaining failure NEW-vs-main from pre-existing, then each got a root-cause fix
on its own branch, integrated back into `wip/final-takeover-20261211`:

- **E2E shard 1/3** — `admin-confirm.e2e.ts:52`: the `ee0d91d3` modal reseat dropped the
  `owner-confirm-title` hook → restored alongside `modal-title` (`9c5615d0`). `r305-shell-ds.e2e.ts:236`
  slow first assertion under shard-parallel Vite cold transform: measured locally (9 failed / 22 passed
  cold at default parallelism, 31/31 at `--workers=2`, isolated pass) → `expect` budget 15s in
  `playwright.config.ts` (`2ab16847`).
- **E2E shards 2/3+3/3** (identical failures on pristine main — pre-existing): five markup/code fixes
  from the round-3 E2E lane, each proven first-attempt green locally, tests untouched:
  r383-check-target (native 13px check box), r383-forced-colors (w2-btn borders + legacy primary hook),
  r323-loader-overlap (world footer carries `w369-footer`), r351 topbar budget (density/theme folded
  into the user menu), r351 quality 212→≤180-word budget (side-rail disclosures) —
  `8a427374`, `649d79a7`, `b162bbf2`, `b03a3905`, `8d49c025`. Local proof on the merged tree:
  the six specs together **56/56 passed**, `r415-public-fixes` 7/7 passed.
- **Surface drift (252 findings → clean)**: 246× `ad-hoc-motion-duration` = the LIFE contract spring
  rungs (570/375/600ms) + hero/route rungs missing from `KNOWN_DURATIONS_MS` (every consumer rides the
  token — folded in, `87d5af8d`); 6× coverage-regression = the world landing re-keyed the hero anatomy
  (probe re-keyed to `h1.w2-hero-title .w2-hero-w`/`.w2-lede`/`.r4-card`, floor unchanged). Baseline
  re-promoted via the tool's own mock-mode recipe with FCP axes activated for the current slice
  (`1ab266ff`); post-promotion drift: **clean across 72 captures**.
- **Pixel check (48 baselines)**: pinned-renderer check (`update=false` dispatch) reproduced the diffs
  deterministically (login·1280·light 21234px twice — stable screenshots, not flake). Diff PNGs
  downloaded and VIEWED (login, student-dashboard): uniform whole-page TEXT repositioning at 1280·light
  with boxes/colors intact — the world desktop type re-key vs baselines generated in the r380 era;
  390 widths pass, landing diffs are the seeded perlin redraw its 0.03 allowance budgets. Additional
  measured nondeterminism: the hero count-up bakes mid-count frames into the old baselines —
  capture setup now waits for the final counters (1042/137/342) and parks animations
  (`7024705c`→`ab9a542f`). Baselines regenerate ONLY on the pinned CI renderer
  (`pixel-baseline.yml` `update=true`, dispatch 48894493379) and are committed from its artifact.
- **Product sweep axe P1s (96 in the STUDENT lane alone)**: root-caused to two systemic seats —
  `--warning-ink` riding `--w-amber-deep` (4.11:1 on paper) and `--w-ink-3` on paper-3/deep poles
  (4.43/2.85:1) — fixed at the alias/rule that owns them; profile hero trio (dark 1.08:1) moved to the
  band-safe `--w-paper`/`--w-ink` pair. Post-fix sweeps on the merged tree: **P1 0 across every
  previously-flagged route in all five lanes** (STUDENT/TEACHER/QUALITY/OWNER/ADMIN at 320/1440 ×
  light/dark), no new P0/P1; gates (colors/raw-css/icons/life/stylelint/drift-unit-22) green
  (`5214c1f4`, test pin `04913b80`).
- **Mobile contract/gates** (the round-2 schema drift): openapi types regenerated from the current
  contract (`73ff496c`) — Mobile contract + Mobile gates **success** in real CI.
