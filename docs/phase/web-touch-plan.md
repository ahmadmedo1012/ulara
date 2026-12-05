# Phase WEB-TOUCH plan (branch wip/phase-web-touch)

Scope: frontend at 320-1024px, phone first. No reveal/scroll code touched.

## Static baseline (frontend/src, HEAD e4638c3)
- 355 :hover rules, 240 @media (hover) blocks (gap to audit: hover-only affordances)
- 25 fixed width/height 24-43px declarations (touch-floor candidates)
- 100vh: 6 uses vs 29 svh/dvh/lvh uses
- safe-area refs 33, tap-highlight 7, touch-action 4, overscroll 13
- viewport meta has viewport-fit=cover

## Stages
1. Audit (Playwright at 320/360/390/412/768/820/1024, LTR+RTL, light+dark): measure every interactive element box, input computed font-size, overflow-x, overlaps, contrast (axe + computed ratios). Output ranked defect table with numbers: docs/phase/web-touch-audit.md.
2. Fix by rank, small commits: 44px floors (pointer:coarse, via tokens), hover -> :active/:focus-visible parity, tap highlight and touch-action:manipulation, 16px inputs, svh/dvh for full-height, safe-area on fixed/sticky bars, sticky vs keyboard (visualViewport), AA contrast token fixes, tablet layouts, RTL logical props.
3. Gates per slice: typecheck, unit tests, lint, deadcode, size gate. No pinned-test edits, no baseline regen (CI only).
4. Push wip/phase-web-touch, report SHA + gates + before/after table.
