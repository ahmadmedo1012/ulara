# WP1 — the scroll spine (D04)

Head: (this commit) · base: f72b66cc (the web lane head; origin/main 68a2478
does not contain the r374–r377 web work this round builds on).

## What changed

- `components/layout/scrollEngine.ts` — the landing's scroll engine
  (useScrollProgress, the active-stage IO, the rail writer) extracted
  verbatim into ONE shared module; the landing now imports it
  (`components/landing/r369/index.tsx` — DOM output unchanged,
  band-scroll-stop 23/23 green).
- `components/layout/ScrollSpine.tsx` + `styles/shell/scroll-spine.css` —
  the shared spine: a 2px signal rail over the sticky chrome (written
  DOM-direct from one rAF listener), a numbered chip «القسم N من M» with
  a pip track and the ACTIVE section's name (one IO line at 45% + a
  settle reconciliation so instant jumps never keep a stale band),
  a polite live region, aria-hidden visuals, pointer-events: none,
  position: fixed everywhere (CLS 0), RTL fill mirrored
  (`[dir=rtl]` origin right), reduced-motion transitions killed in the
  sheet.
- `ScrollProgress` (the shell's old React-state-per-scroll bar) retired;
  the spine replaces it in AppShell reading `.content` — the shell's
  one-row grid contract is preserved (`display: contents` root: an
  in-flow root was measured growing .main to 1358px inside a 900px
  shell and handing the scroll back to the document — fixed before push).
- PublicShell mounts the spine on every public page with 3+ named
  sections; section ids added on /capabilities (cap-live/cap-next/
  cap-demo) and /campus (campus-life/campus-surfaces/campus-roles).
  Legal pages are indexed through their `h2.lg-bar[id]` anchors.
- Unit pins: `tests/unit/scrollEngine.test.tsx` (14 tests: quantisation,
  element retarget, DOM-direct rail, IO re-arm, geometry) and
  `tests/unit/ScrollSpine.test.tsx` (6 tests: the 3-section gate, the
  jar a11y contract, minSpan, shell mode, the ref-timing trap).
  Retired ScrollProgress's 5 pins move into the spine's set.
  Suite: 3062/3062 (was 3047).

## Verification (measured, this tree)

- `/legal/cookies` @390 (live preview + DOM probe): chip «القسم 1 من 6 —
  المبدأ»; after scrollTo(2500): «القسم 3 من 6 — جدول المفاتيح», rail
  scaleX(0.433). @1920 the chip sits bottom-inline-start (rect l=1526
  t=1025 in a 1920×1080 viewport), /campus scrolled reads «القسم 3 من 3
  — أدوار المنصّة».
- VLM read of evidence wp1/after: top rail present spanning the leading
  (right) portion in RTL; bottom chip «القسم 3 من 6 — جدول المفاتيح»
  with pip 3/6 on; no overlap defects at 360 or 1920.
- Shell (mock-transport probe, STUDENT, /student/dashboard @1440×900):
  docH 900 (viewport-bounded), .content 1303/844 scrolls, fill reaches
  scaleX(1) at bottom; zero console errors. (Chip correctly hidden:
  7 sections but span 1.54 < 1.6.)
- r376 full sweep (this tree, 1344 cells, 1294s): **P0 0 · P1 17 ·
  P2 492** vs baseline P1 10 / P2 494. Deltas vs baseline are the known
  D06 (/teacher/exams/1 CLS 0.1111/0.1005 — WP5), D07 (/__plates axe 7 —
  WP5), plus run flakes (/__brand CLS @320/390 and 3 aborted lazy-chunk
  GETs on /student/skills @1440 dark — both clean on isolated re-run;
  the spine does not mount on /__brand). Bounced routes identical to
  baseline (D12's 6 routes, 78 cells).
- CLS on the acceptance routes (max over cells, baseline → now):
  / 0.0529→0.0433 · /campus 0.0378→0.0239 · /capabilities
  0.0235→0.0126 · /legal/cookies 0.0615→0.0235 · /legal/privacy
  0.0412→0.0235 · /legal/terms 0.0405→0.0237 · /legal/data
  0.0666→0.0479 · /legal/security 0.0281→0.0303 (noise, ≤0.05) ·
  /app 0.0622→0.0391. All ≤ 0.05, none above baseline +0.003.
- band-scroll-stop (r305): 23/23 pass.

## Gates

| gate | result |
|---|---|
| `npx tsc --noEmit` (frontend) | clean |
| `npx vitest run` | 3062/3062 |
| `npx eslint src` | 0 errors 0 warnings |
| `scripts/brand/zero-trace.sh` | PASS |
| `scripts/check-colors.sh --strict` | PASS (order said `scripts/design/…` — that path does not exist; the real path is `scripts/check-colors.sh`) |
| `scripts/check-raw-css.sh --strict` | PASS (same path note) |
| `scripts/check-motion-tokens.sh` | PASS |
| `scripts/check-csp-hash.sh` | PASS |
| `scripts/check-bundle-size.mjs` | PASS (858.7 KB gz total ≤ 878, entry 52.4, pdf 95.7) |
| `scripts/gates/stylelint-gate.sh` | RED — pre-existing on the unmodified base tree too (stylelint@16 unpinned via `npx -y` drifted; flags `.r323d-section` duplicate in shared/design.css). My sheet adds 0 findings (75 warnings = baseline 75). Reported, not edited (order §2). |
| r376 copy-lint | 386 files, 0 violations |
| r376 check-meta | 12 routes, 0 findings |
| r376 sweep (full) | P0 0 (above) |
| size-gate | see push note (run with SIZE_GATE_BASE=f72b66cc — the tree this push starts from) |

## Evidence

`docs/redesign/r378/web/evidence/wp1/{before,after}/` — /campus,
/capabilities, /legal/cookies, /app, /help at 360 and 1920, scroll 0
and 50% (webp, ~25KB each; whole directory ≈ 1.0MB).

## Open

- Role pages carry the rail everywhere; the numbered chip lights up
  where a page has 3+ named sections and ≥1.6 screens — most role pages
  lack section structure (D08); WP5's crowding pass adds it.
- /colleges has no section structure (0 sections, 2341px at 390) — the
  spine's 3+ section rule leaves it rail-less by contract.
