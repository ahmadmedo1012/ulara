# ULARA r397 — Scorecard (`SCORECARD.md`)

| Metric | P0 Baseline (`aeb444dd`) | Target (r397) | Current (measured) | Status |
|---|---|---|---|---|
| Bundle: Total JS gz | **880.1 KB** FAIL @ branch head (cap 878) | **≤ 878 (prefer ≤ 874), ceiling not raised** | **872.1 KB / 878 — PASS** (880.1 → 871.6 `4e194623`; re-measured 872.1 at `1d32a6cc` after the origin/main merge + F-007 sync) | pass |
| Bundle: Entry JS | 46.8 KB (cap 92) | ≤ 92 | **46.4 KB** | pass |
| Bundle: pdf worker | 93.5 KB (cap 110) | ≤ 110 | **93.5 KB** | pass |
| `sweep.mjs --matrix=full` P0 | 0 (1344 cells) | **0** | 0 (عينات مستهدفة: 0) — 0 across all targeted sweeps this session (auth 56 cells, /__design + /student/library 22, lectures + /settings 8) | pass (targeted) |
| `sweep.mjs --matrix=full` P1 | 31 | **0** | 0 (عينات مستهدفة: 0) — 0 across all targeted sweeps this session (see FINDINGS F-001..F-004 closures) | pass (targeted) |
| `sweep.mjs --matrix=full` P2 | 394 | **≤ 118** | قيد القياس (full-matrix run launched; targeted: auth 4, design+library 12, lectures+settings 2) | open (P2 density is the remaining lever) |
| F-001..F-007 | open | closed with measured evidence | **F-001..F-004 closed (P4.5)**; **F-006 closed by re-key** (dark --accent-ink #F06B65: 5.02–6.24:1, commit ce514e10); **F-007 closed (round 2)** — role-accent table + print-fallback block + unified-parity royal family + chartTheme FALLBACK all synced to the crimson canon, pinned chartTheme test updated deliberately (`1d32a6cc`) | pass |
| `tokens:check` / `tokens:build` | PASS | PASS | **PASS** (post-rename) | pass |
| `check-colors --strict` / `check-raw-css --strict` / `check-motion-tokens` | PASS | PASS | **PASS** (post-rename, post world.css fix) | pass |
| CLS `/legal/cookies` | 0.113 | ≤ 0.1 | **0.0138 @1440 · 0.0219 @390** (PerformanceObserver) | pass |
| Mobile typecheck / contract-check | PASS | PASS | **PASS / PASS** (jest 2150/2150 pass; runner exit 1 = one worker SIGKILLed by the sandbox under the parallel full-sweep — memory pressure, not a test failure) | pass |
| Backend `mail.test.ts` | PASS | PASS | **12/12** | pass |
| Identity name seats | "Ink & Lapis" | القرمزي والحبر والورق | **replaced across the listed seats + canon docs** (`c69a4876`); CONTRAST.md rebuilt (76 measured pairs); F-007 dormant seats synced (`1d32a6cc`); refs/design-system.md stale mentions cleaned (`c1b0dd5c`) | pass |
| `verify-parity-export` | 201/201 | 201/201 | **201/201** — the gate was left red at 200/201 by `ce514e10` (dark `--accent-ink` pin/export unsynced with the F-006 re-key); pin + export synced together (`1d32a6cc`) | pass |
| Frontend unit suite | 269 files / 3198 tests | green | **270 files / 3201 tests — all pass** (measured round 2) | pass |
| Route census (COVERAGE source) | ~183 claimed | rows = actual `<Route>` | **158 path-bearing routes** measured by `gen-coverage.mjs` (183 = grep artifact: 158 routed + 19 wrappers + 6 `<Route*` components) | pass |
| `docs/` tracked size | 99,752 KB / 102,400 KB | ≤ ceiling | unchanged family (text-only edits this session) — `scripts/gates/size-gate.sh` re-run at P7 | pass |
| Lighthouse mobile (Perf/A11y/BP/SEO) | pending | ≥ 90 / ≥ 98 / ≥ 95 / ≥ 95 | **not re-measured this session** (Lighthouse run needs a quiet port + the full sweep finishing first) | open |
| EFI (Experience Fidelity Index) | N/A | ≥ 90 | **غير مُقيَّس (not evaluated)** — D3: only measurable seats were measured; no invented score (see EFI.md) | open (honest) |
