# r377 — gate artifacts README (for remote agent CI wiring)

- `docs/redesign/r376/sweep-report-summary.json` — tracked summary (totals/byRole/byClass, ~1.5KB)
- `docs/redesign/r376/sweep-report.full.json.gz` — full detail compressed (~40KB vs 528KB original); tracked because 40KB < 500KB RULE 1. If CI prefers gitignored, ingest via `gunzip -c` then parse.
- Commands the path-filtered CI job needs (same as r376 REQUESTS-FOR-REMOTE §1, updated paths):
  - `node docs/redesign/r376/copy-lint.mjs --strict`
  - `node docs/redesign/r376/check-meta.mjs http://127.0.0.1:4173`
  - `SWEEP_BASE_URL=http://127.0.0.1:4173 node docs/redesign/r376/sweep.mjs --matrix=full`
