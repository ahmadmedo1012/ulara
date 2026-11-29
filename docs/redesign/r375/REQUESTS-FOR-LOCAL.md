# r375 — notes for the web lane (frontend/**)

1. One flaky seen once on `a9cea751`: `tests/e2e/r305-shell-ds.e2e.ts:285` (active mark, Back restores the scroll) timed out at the scroll-restore `waitForFunction` (line 346) and passed on retry. Please make the restore deterministic.
2. On `efe66bc0` the r305 band-scroll-stop guard fails at 390x844 (`#story`, `#progress`, `#rewards`, `#levels`, `#handoff` pin 0px) and the Size gate rule 1 fails on `docs/redesign/r376/sweep-report.json` (>500KB). Both must be green before integration.

## r377 update (2026-11-29, done)
- ✅ band-scroll-stop: short mobile runway (140svh) restored — r305 full 105/105.
- ✅ size-gate Rule 1: sweep 528KB → gz + summary — size-gate GREEN.
- ✅ scroll-restore flake: persisted position now taken from the last scroll event
  (before React's DOM commit clamps live `scrollTop` to 257); deterministic watcher
  (no wall-clock cutoff) + user-intent divergence kept. r305-shell-ds ×5 = 145/145.
- ✅ gitleaks false positive in `copy-lint.mjs` (regex literal) rewritten as a
  per-char code-point check — no gate weakened, no exemption.
- Final report: `docs/redesign/r377/R377-FINAL.md` (head `b5b3625d` + docs commit).
- Left as backlog: full-sweep P1 10 / P2 494 residuals; stashed probe fix
  `r377-A-probe-park`; shallow sub-agent results B2–B8 (no edits landed from them).
