# r383-web-a — A11Y BASELINE (axe-core serious/critical, r383 round-2)

- **Head**: `8c0f3e11` (detached at origin/main tip, worktree `/home/rh2011/wt/r383-web-a`)
- **Instrument**: `node scripts/brand/a11y-gate.mjs` (repo's own gate — real axe-core bundle
  `node_modules/axe-core/axe.min.js`, default ruleset, no rule disabled). Run from the
  worktree root on a fresh `npm run build -w frontend` (exit 0, 5.75 s).
- **Flag note**: the brief said `--quick`; the gate has no `--quick` flag (its CLI parses
  only `--pages/--themes/--viewports/--out/--port/--baseline/--write-baseline`), so the
  **full matrix** ran: 6 pages × 2 themes × 2 viewports × RTL = **24 cells**.
- **Exit code**: 0 · `PASS — 0 serious/critical across 24 cells, 0 above the ratchet floor
  (floor: S0/C0)` — raw report: `/tmp/r383-web-a-a11y/a11y-gate.json` (committed alongside
  as `r383-web-a-a11y-gate.json`).

## Cell table (page × viewport × theme)

| page | viewport | theme | dir | S | C | below-threshold | run-error |
|---|---|---|---|---|---|---|---|
| / | 390×844 | light | rtl | 0 | 0 | — | — |
| / | 1280×800 | light | rtl | 0 | 0 | — | — |
| / | 390×844 | dark | rtl | 0 | 0 | — | — |
| / | 1280×800 | dark | rtl | 0 | 0 | — | — |
| /auth | 390×844 | light | rtl | 0 | 0 | — | — |
| /auth | 1280×800 | light | rtl | 0 | 0 | — | — |
| /auth | 390×844 | dark | rtl | 0 | 0 | — | — |
| /auth | 1280×800 | dark | rtl | 0 | 0 | — | — |
| /404 | 390×844 | light | rtl | 0 | 0 | — | — |
| /404 | 1280×800 | light | rtl | 0 | 0 | — | — |
| /404 | 390×844 | dark | rtl | 0 | 0 | — | — |
| /404 | 1280×800 | dark | rtl | 0 | 0 | — | — |
| /about | 390×844 | light | rtl | 0 | 0 | — | — |
| /about | 1280×800 | light | rtl | 0 | 0 | — | — |
| /about | 390×844 | dark | rtl | 0 | 0 | — | — |
| /about | 1280×800 | dark | rtl | 0 | 0 | — | — |
| /app | 390×844 | light | rtl | 0 | 0 | — | — |
| /app | 1280×800 | light | rtl | 0 | 0 | — | — |
| /app | 390×844 | dark | rtl | 0 | 0 | — | — |
| /app | 1280×800 | dark | rtl | 0 | 0 | — | — |
| /legal/privacy | 390×844 | light | rtl | 0 | 0 | — | — |
| /legal/privacy | 1280×800 | light | rtl | 0 | 0 | — | — |
| /legal/privacy | 390×844 | dark | rtl | 0 | 0 | — | — |
| /legal/privacy | 1280×800 | dark | rtl | 0 | 0 | — | — |

## Totals

- serious: **0** / 24 cells · critical: **0** / 24 cells · below-threshold (moderate/minor/other): **0** nodes
- RUN-ERROR cells: **0** (no Playwright retry was needed anywhere in the matrix)
- Verdict: the r383 round-2 tree **holds the r369 a11y floor** — nothing to burn down,
  nothing to pin. No defect proven by this step; no code change.

## Per-commit gates measured on this tree before the commit

- `npm run build -w frontend` → exit 0
- `TZ=UTC npx vitest run` (frontend) → exit 0, **3116 passed / 0 failed**
- `npm run typecheck` (frontend `tsc -b --noEmit`) → exit 0
- `bash scripts/brand/zero-trace.sh` → **PASS** (content/names/history clean)
- `node docs/redesign/r376/copy-lint.mjs` → exit 0, **386 files · 0 violations · 0 warnings**
