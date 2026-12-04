# r389 — LEDGER-B (Sub-agent B: SYSTEM GRAPHICS lane)

Branch `wip/r389-B` (worktree `ulara-wsB`). One line per push:
`SHA — slice — files — NEXT: <next item>`

- b799f963 — slice 1: duotone icon seats — `frontend/src/styles/system-graphics.css` (+ `main.tsx` import after `icons.css`) — NEXT: ULChart
- cce10841 — slice 2: ULChart calm academic bar+trend chart — `frontend/src/components/charts/ULChart.tsx`, `frontend/src/components/charts/index.ts`, `frontend/src/styles/charts/ul-chart.css`, `scripts/check-icons.sh` (allowlist entry for the chart-class SVG, R189 precedent) — NEXT: EmptyStateArt
- 27e5f6d9 — slice 3: EmptyStateArt state compositions — `frontend/src/components/illustrations/EmptyStateArt.tsx`, `frontend/src/styles/illustrations/empty-state-art.css` — NEXT: (B-lane queue) role-page headers/avatars/badges, shell graphics, dark-parity pass, mobile art parity

## Notes for integration (lead)

- `scripts/check-icons.sh` — one ALLOWED-regex entry added for
  `frontend/src/components/charts/ULChart.tsx` (chart-class media, the
  R189 `Ledger.tsx` precedent; comment in place). The illustrations
  directory was already allowlisted (r280).
- The task's gate line `npx vitest run src/lib` finds no files on the
  current tree (vitest include = `tests/**` + `src/__tests__/**`; unit
  specs live in `tests/unit`). Honest equivalent run:
  `cd frontend && TZ=UTC npx vitest run tests/unit` → 247 files /
  2981 tests green at every slice.
- Mascot contract: the character (مِداد, the ink-drop scholar) is
  drawn ONLY inside `EmptyStateArt` scenes — no other surface may
  mount it (DESIGN.md «الشخصية» rule).
- EmptyStateArt's `error` kind is an in-product empty/error STATE
  composition, not the standalone 404 page art (that stays Sub-agent
  A's lane) — no overlap.
- (fix) — slice 3b: dark-parity audit of the three compositions (raster-verified light+dark) — `frontend/src/components/illustrations/EmptyStateArt.tsx`: ghost rows + slipped sheet now paint ink at 0.16 alpha (a paper-step row collapsed onto the dark paper fill), alert tab re-seated to the achievement idiom (GOLD_SOFT ground + GOLD_INK marks — ink-on-amber was ~1.3:1 in dark), the offline slash moved to the legible GOLD_INK tier (meaningful mark), mascot sparkle outlined in the body ink — NEXT: (B-lane queue) role-page headers/avatars/badges, shell graphics, dark-parity pass, mobile art parity

## Known limitations
- ULChart at 320 clips long axis labels. Values are printed on the bars and full names are in the screen-reader table. There is no horizontal-bar mode.
- 7598ffc7 — slice 4: graphic page-header seat (`.page-glyph`) + first adoptions — `frontend/src/components/{primitives,patterns}/PageHeader.tsx` (optional `icon` prop; DOM byte-exact when omitted), `frontend/src/styles/system-graphics.css`, student/teacher/admin/quality/owner dashboards + institutional overview — NEXT: roll the seat across the remaining role pages, then Q6 shell graphics, Q7 dark sweep
- b48d8660 — slice 5: Q5 roll-out — .page-glyph seat on every authed page header (48 pages: admin/institutional/owner/quality/student/teacher + TeacherPages local PageHeader), per-page lucide icon maps, default Landmark glyph — NEXT: Q6 shell graphics (AppShell/Sidebar/BottomNav/GlobalSearch/NotificationDropdown/ScrollSpine/SheetFrame + chrome/shell/scroll-spine/sheet-frame CSS)
- f0173b84 — slice 6: Q5 cards — .card graphic treatment (ladder radius --shape-r-card + gfx-shadow-1 rest / gfx-shadow-2 hover) in system-graphics.css — NEXT: Q6 shell graphics
- 65bed7aa — slice 7: gfx-shadow token fix (re-key --ink → --text; the light shadow rungs were dead) — unblocks the Q5 card shadow (verified: owner .card radius=18px + ink 8 percent light / bg 55 percent dark shadow). Coordinated with A 044de7f2. — NEXT: Q6 shell graphics, Q7 dark sweep- e7f38f49 — slice 8: Q6/Q7 assessment + verification (rebased on r389/graphics-mastery) — Q7 dark parity VERIFIED designed-not-inverted across the owned graphics (glyph chips ink-wash + warm-echo, cards gfx-shadow bg-at-55, content warm-dark ground; empty-art was slice 3b) at 390/1440 both themes via the e2e capture rig. Q6 shell graphics: the shell already carries the r389 drawing-sheet grammar (r319 SheetFrame, r378 ScrollSpine, r325 nav fill-wipe) and its safe change scope is bounded by (a) tests/audit/drift.ts KNOWN_ELEV_MARKERS = --elev-1..5 only, so overlay shadows are LOCKED to --elev (gfx-shadow would be flagged unknown elevation); (b) the r325/r305 shell contracts pin nav-fill z-index -1 + fill-wipe + tick --app-signal; (c) the ScrollSpine no-gradient law; (d) AGENTS.md §6 makes the amber-signal-vs-royal --accent question a dedicated global-token-unification task, not ad-hoc. No unsafe shell change made. RESIDUAL: apps/mobile art/tokens parity — the RnArt/icon/token byte-parity check needs `sharp` + RN art tooling not present in the sandbox (A reports the same for the PNG byte-check); recorded unmeasured, not faked.
