# r375 — notes for the web lane (frontend/**)

1. One flaky seen once on `a9cea751`: `tests/e2e/r305-shell-ds.e2e.ts:285` (active mark, Back restores the scroll) timed out at the scroll-restore `waitForFunction` (line 346) and passed on retry. Please make the restore deterministic.
2. On `efe66bc0` the r305 band-scroll-stop guard fails at 390x844 (`#story`, `#progress`, `#rewards`, `#levels`, `#handoff` pin 0px) and the Size gate rule 1 fails on `docs/redesign/r376/sweep-report.json` (>500KB). Both must be green before integration.
