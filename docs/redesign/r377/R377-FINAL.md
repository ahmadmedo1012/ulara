# R377 FINAL — web lane (frontend/** + web docs)

Final code head (gates regenerated on this tree):
`b5b3625d` (`fix(r377): persist outgoing scroll…`).
One docs-only commit follows (this file) — gates unaffected.

## Gates (measured on b5b3625d, local, 2026-11-29)
- tsc -b: 0
- vitest: 3047/3047 (unit `useScrollRestoration` 8/8)
- r305 full: 105/105
- r305-shell-ds targeted ×5: 145/145 (the previously flaky 285 test now 5/5)
- copy-lint: 385 files, 0 violations
- size-gate (BASE=5c923865): GREEN (Rule1/2/3)
- Full sweep (r377, 2026-11-29T18:04Z): 1344 cells, P0 0 / P1 10 / P2 494; detail in `docs/redesign/r376/sweep-report.full.json.gz` + summary; webkit/firefox 168+168 cells P0 0/P1 0 (3add8162)
- check-meta: 12 public routes, 0 findings; numeral census: 0 findings at 390/1440
- Bundle: 857.7 KB gz total (entry 51.0, pdf 95.7) — under ceiling

## What changed in this round
- Persist outgoing scroll from the last scroll event (`previousScrollTop`), not live
  `node.scrollTop` — React commits the new route DOM before effects, clamping the live
  value to 257 and restoring 257 instead of 600 (the CI 256/258 failure at r305-shell-ds:285).
- Deterministic POP watcher (no wall-clock cutoff) retained; user-intent divergence
  cancellation retained per unit contract.
- gitleaks false positive removed: the Arabic-range regex literal in
  `docs/redesign/r376/copy-lint.mjs` rewritten as a per-char code-point check
  (identical behavior).
- Sweep 528KB+ JSON out of git → `sweep-report.full.json.gz` + summary (size-gate Rule 1).

## Residuals / backlog (NOT red)
- Full-sweep P1 10 (guest channels/diary + teacher) and P2 494 (mostly `no-headings`
  heuristic noise) remain as known residuals, not CI-blocking.
- Sub-agents B2–B8 returned shallow results with no edits; ownership stayed main-only.
- Stash `r377-A-probe-park` (fix probe: previously-noted text capture) unapplied, in stash.

## Notes for the merger
CI on `a57907ba` failed on (1) gitleaks false positive above and (2) the r305-shell-ds
flaky — both fixed in b5b3625d. Re-run CI on the new head before merging.
