# scripts/ — index

The gate set every agent runs before pushing: **`bash scripts/verify.sh`** (or `--fast`).
Nothing reaches main without it (R335/R336 lesson — twice red from unverified merges).

| path | what it does | when |
|---|---|---|
| `verify.sh` | the ONE local gate set: tsc, vitest, build+bundle gate, stylelint+CSS-ratchet (`gates/stylelint-gate.sh`), design gates, lint, scoped e2e. `--fast` = tsc+vitest+bundle+stylelint-ratchet. `--specs <stems>` scopes the e2e leg | before every push |
| `gates/stylelint-gate.sh` (+ `stylelint-baseline.json`) | R339 T-30 CSS ratchet: stylelint errors + `!important` / raw-z-index / raw-hex counts vs the committed baseline — counts only go DOWN | verify.sh (both modes) |
| `gates/css-counts.mjs` / `gates/css-coverage.mjs` | CSS line/sheet budget counts + selector coverage probe (summary lands in `docs/design/css-coverage.json`) | manual |
| `deadcode/check.sh` (`knip.json`, `jscpd.json`, `baseline.json`) | dead-code / duplication / circular-dep ratchet (knip + jscpd + depcruise) vs baseline; `--update` re-pins measured improvements in the same commit | deadcode.yml CI + manual |
| `check-bundle-size.mjs` | gz ceilings: total ≤878 KB (r367 raise; ledger in the constant comment in the script), entry ≤92, pdf ≤110 (pinned; raise only with documented reason in the file header) | CI Build + verify.sh |
| `check-icons.sh` / `check-colors.sh --strict` / `check-raw-css.sh --strict` / `check-motion-tokens.sh` / `check-csp-hash.sh` | design gates: icon discipline, no raw colours, no raw type/radius/spacing, motion tokens, CSP pin | CI design-gates + verify.sh |
| `tokens/build.mjs --check` | generated-token drift (web CSS + mobile TS vs shared/design-tokens.json) | CI + verify.sh |
| `verify-parity-export.mjs` | parity export gate | CI + verify.sh |
| `smoke-deploy.mjs` | post-deploy smoke | deploy |
| `db-backup.mjs` / `db-restore.mjs` | Neon snapshot ops | manual |

## The rest of the tree (TD-07 index, r371)

Every script outside the gate table above, one row each: what it is for and
who calls it. A script absent from both tables is a candidate for deletion.

### Operational / lifecycle

| path | what it does | invoked by |
|---|---|---|
| `vercel-build.sh` | the Vercel build step (the vercel.json `buildCommand`) | `vercel.json` on every deploy |
| `warn-node-env.mjs` | warns (never fails) when `NODE_ENV` is set during install, which silently skips devDependencies | root `preinstall` |
| `setup-hooks.mjs` | wires `.githooks/*` into the local clone | root `prepare` |
| `branch-sweep.sh` | the one-branch-policy sweep (R340) | manual |
| `build-android-local.sh` | local Android build path (R340 T-M5) | manual |
| `repo-monitor.mjs` | scheduled repo-health monitor | manual / cron |
| `smoke-deploy.mjs` (`npm run smoke`) | post-deploy smoke | deploy (see gate table) |
| `db-backup.mjs` / `db-restore.mjs` / `db-verify.mjs` | Neon snapshot + post-restore verification (`db:verify`) | manual / `npm run db:*` |

### Generators (sources of truth regenerators)

| path | what it does | invoked by |
|---|---|---|
| `tokens/build.mjs` | regenerates web CSS + mobile TS from `shared/design-tokens.json` (`tokens:build` / `--check`) | root scripts |
| `art/plans-v2.mjs`, `art/sheet.mjs`, `art/gen-wrappers.mjs`, `art/build-og.mjs`, `art/export-svg.mjs` | the shared art system v2: plans, scenes, RN wrappers, OG card | manual (regen) |
| `art/render-plates.mjs --check` | re-renders the product plates and byte-compares (stability gate) | manual / CI-able |
| `media/build-media-derivatives.mjs` | the documentary photo derivatives (ffmpeg + libwebp) | manual |
| `sound/generate.mjs` | the three synthesized UI sounds in `public/sounds/` | manual |
| `generate-inventory.mjs` | the authoritative route + feature inventory | manual |

### Instruments (probes & evidence, run against a local server)

| path | what it does | invoked by |
|---|---|---|
| `e2e/*.mjs` (login-all, role-shots, route-audit, row-probe, word-probe) | the e2e helpers: role login, per-role shots, route audits | manual |
| `audit/p4/sweep.ts` (+ probe-*.ts) | the product sweep CLI (CI slice/full lanes) | product-sweep.yml |
| `audit/r362-overlap.ts` / `r362-shot.ts` / `r360-landing-height.mjs` / `r355/*` / `r358/*` | round-specific evidence instruments (dated, re-runnable) | manual |
| `tools/probes/*` (repo root) | ad-hoc Playwright probes (lcp-elem-probe, nav, panels, 1920) | manual |

### Data & fixtures

| path | what it does | invoked by |
|---|---|---|
| `sql/*.sql` | deploy-smoke schema + the r370 concurrent-index rollout (the transaction-safe live-DB path for migration 0009) | deploy / manual |
| `load/k6.js` | the k6 load scenario | manual |
| `deadcode/*` | the dead-code ratchet config (see gate table) | deadcode.yml |
| `css/dead.mjs`, `test-raw-css-gate.sh`, `fixtures/raw-css-gate/*` | the raw-CSS gate's own self-test kit | CI design-gates |
| `ai-eval-live.mjs` | the bounded live Oasis evaluation (r176) | manual |
