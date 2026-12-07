# ULARA r397 — Handoff, Risks & Authorizations (`HANDOFF.md`)

> Round r397 «القرمزي والحبر والورق» (Crimson & Engraved Ink). This file is the
> lead's handoff to the next session / the integrator. Numbers are MEASURED on
> the stated tree; re-measure before quoting any of them.

## 1. Identity canon (owner-authorized, brief §0)

«القرمزي والحبر والورق» — paper `#F3F1E9` · ink `#121212` · crimson `#C82924` ·
gold `#AE9C74` · night: ground `#121212`, surfaces `#1D1D1D`→`#2C2C2E`, accent
fill `#E54842`, accent text `#F06B65` (F-006, measured 5.02–6.24:1). OFL
self-hosted faces: Jomhuria (monumental) / Reem Kufi (headings) / Amiri
(editorial) / IBM Plex Sans Arabic (UI+body) / Geist Mono (numerals).
Full re-key rationale + authorizations: `LEDGER.md`.

## 2. What landed on `design/r397-integration` (lead lane)

| commit | what | measured |
|---|---|---|
| `17d6c42a` | continuation brief v4 committed (two-desks program) | — |
| `89f769d7` | `origin/main` merged (web-appearance-total W0–W14, keyboard-dock law) | typecheck PASS · bundle 872.2/878 |
| `1d32a6cc` | **F-007** dormant pre-crimson seats → canon (role-accent 14 rows, print block, unified-parity, chartTheme FALLBACK + pinned test deliberate) + parity gate repair (200→201/201) | vitest 270 files/3201 PASS · bundle 872.1/878 · parity 201/201 |
| `c1b0dd5c` `e8cb9104` `766e1020` | docs identity cleanup · `gen-coverage.mjs` (158 path-bearing `<Route>`, the "183" was a grep artifact) · SCORECARD/EFI round-2 | copy-lint 0/0 |
| `0a2150f0` | **F-008** e2e contract reconciliation (r319 palette/font/accent pins → canon, invariants kept) + FINDINGS/LEDGER | full e2e battery **213 passed / 0 failed / 18 skipped** (round start 175/38/18) |
| `a22f45e5` `e71d44df` | **F-010** axe contrast family (`--ink`/`--paper` aliases restored at theme roots; signal text → `--accent-ink`) + **F-011** `.inst-tab` 44px floor | axe probe 0/7 cells (was 18 P1) · stylelint-gate green |
| `8fd83cdd` | **F-012 partial** display faces `font-display: optional` + Jomhuria preload (CLS font-swap family) | `/help` 0.117→0 · `/capabilities` 0.143→0 · `/__brand` 360 0.196→0.011 |

## 3. Sub-agent lanes (the "two desks", brief §3)

- **ember-A** (`deepai/mimo-2.6-pro`, worktree `/home/rh2011/wt/r397-A`, `design/r397/A`):
  A-1 WebGL2 test harness without GPU + `?seed=&t=` freeze (`46ed83bf`) · A-2
  articulated character rig (cut-out FK skeleton, procedural secondary motion,
  `ab885aec`) · A-3 hold/draw ink physics (in flight at handoff).
- **ember-B** (`deepai/muse-ember` → fell back to `deepai/mimo-2.6-pro` after a
  provider outage, worktree `/home/rh2011/wt/r397-B`, `design/r397/B`):
  B-1 parametric character bible + seeded engraved art (seed 20261206) · B-2
  Two-Desks story, 24 Arabic beats (copy-lint 0/0) · B-3 T0 twin comic strip
  (CLS 0.0069, axe 0) · B-4 story tests (30 unit + 5 e2e), `c3a584ef` · B-5..B-7
  (error plates, empty-state ink plates, editorial public pages) in flight.
- **NOT merged yet**: the A/B branches merge into `design/r397-integration` in
  waves (P4-ROLL-A / P4-ROLL-B) — merge order in `QUEUE.md`.

## 4. Deliberate contract changes (assertions updated WITH invariants kept)

All recorded in `LEDGER.md` § round-2 blocks. Summary:
1. `chartTheme.test.tsx` FALLBACK pins (F-007 follow-the-canon).
2. `verify-parity-export.mjs` dark `--accent-ink` pin `#E54842`→`#F06B65` (repairs `ce514e10`'s unsynced re-key; 201/201).
3. `tests/ios/ios-contracts.ts` + `r319-shell-states.e2e.ts` PAPER pins → r397 canon (`rgb(243,241,233)` / `rgb(18,18,18)`).
4. `r319-shell-states` dock active-rule ACCENT pin → canon `--accent` (2px rule invariant kept).
5. `r319-dashboard-material` chip voice pin `Readex Pro`→`IBM Plex Sans Arabic` (radius/direction/visibility invariants kept).
6. `tokens.css` role-accent table + print block + `unified-parity.css` (F-007 sync, owner-authorized §0.2.3b).

## 5. Measured state (integration tree, run order)

- typecheck/lint PASS · `tokens:check` PASS · colors/raw-css/motion PASS ·
  copy-lint `--strict` 427 files 0/0 · zero-trace PASS · CSP hash green ·
  stylelint-gate ratchet green (warnings 89 tracked vs 75, not enforced).
- parity `verify-parity-export` **201/201**.
- frontend vitest **270 files / 3201 tests PASS** · backend mail 12/12.
- bundle **872.1 KB gz / 878** (entry 46.7/92 · pdf 93.5/110).
- e2e full battery **213 passed / 0 failed / 18 skipped** (start 175/38/18).
- sweep r2 (pre-F-010/011): 1344 cells · **P0 0 · P1 42 · P2 470**; the clean
  post-fix re-run lives in `~/ulara-evidence/r397/sweep-r2c-full.json`.

## 6. Open findings (registry: `FINDINGS.md`)

- **F-005 (P2)**: density & fonts — P2 470 vs the ≤118 target (crowded 337 is
  the mass; needs the waves' content-density work, not a token fix).
- **F-009 (P3)**: `r383-check-target.e2e.ts` hardcodes `localhost:5173` (run the
  battery on 5173; fix belongs to the tests lane).
- **F-012 (P2 residual)**: `/__brand` 768/1024/dark cells keep a 0.197 shift
  (source grows at t≈107ms, the optional-window boundary — not the display
  swap; the 360 fix proves the family). /__brand is the internal diagnostic page.

## 7. Critical Safety Finding (P0, inherited — still binding)

- **DATABASE_URL Host Isolation Check (§10.4):** The connection string at boot
  resolves to host `ep-icy-mode-b9d573ot-pooler...neon.tech`, which is bound to
  the production `main` branch of the Neon project. Per §10.4/§2.2, DATABASE_URL
  stays stripped from `~/.ulara-agent.env`; zero DB commands against it; all
  testing uses the hermetic mock transport (`installMockApi`/`seedSession`) and
  isolated environments only. No schema changes in r397 scope.

## 8. Environment notes

- Node v26.13.1 locally (engines declare `>=20 <25`; EBADENGINE warnings only —
  tsc/vitest/vite/gates all succeed).
- `docs/` tracked size ~99.7 MB vs the 102.4 MB size-gate ceiling (~2.6 MiB
  headroom). Evidence (screenshots/traces/sweep JSON) lives OUTSIDE git in
  `~/ulara-evidence/r397/`.
- e2e convention: serve the built preview on **5173** (`npx vite preview --port
  5173 --strictPort`) — `r383-check-target` hardcodes it (F-009). Never rebuild
  `dist/` while a sweep is running (invalidates the run — learned the hard way).

## 9. How to continue (the next session's first commands)

```bash
git fetch origin && git checkout design/r397-integration && git pull
npm install && npm run lint && npm run typecheck
npm test                      # vitest both sides
npm --prefix frontend run build && git checkout -- frontend/src/data/apk-release.generated.ts
# e2e battery on 5173 (see §8); sweep via docs/redesign/r376/sweep.mjs
# waves: merge design/r397/A then design/r397/B per QUEUE.md P4-ROLL-A/B
```

## 10. Lead requests for the mobile track (2026-12-07, wave 3)

- **Mobile icon drift (flagged by the W4 brand lane, LEDGER):** `scripts/brand/build-app-icons.mjs --check`
  reports 8 drifted `apps/mobile` assets on this branch — pre-existing: the r397
  re-key commits regenerated the WEB icons via `build-og.mjs` without updating
  the mobile byte-check's retired Ink & Lapis palette or the mobile PNGs.
  `apps/mobile/**` belongs to the mobile track per AGENTS.md §4, so the lead
  did NOT touch it. REQUEST: regenerate the mobile icon set from the canon
  mark constants (`#F3F1E9/#121212/#C82924/#AE9C74`) and re-pin the byte-check
  palette, then run `cd apps/mobile && npm run typecheck && npx jest`.
- e2e flakes observed this session (all pass with retries, no code change):
  `r351-shell-chrome` TEACHER/QUALITY `main h1` timing (lazy dashboard settle),
  `r397-error-plates` /404 CLS timing. Same family as the documented
  SwiftShader/CLS flakes in STATE.md. No gate was weakened.
