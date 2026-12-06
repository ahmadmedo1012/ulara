# Implementation Plan: 001-web-appearance-total

**Branch**: web/appearance-total | **Date**: 2026-12-05 | **Spec**: ./spec.md

## Summary
Deliver every visible/felt surface of the web app in one branch via Spec Kit. Foundation: r394 register/stop-grammar already on main. Highest-impact lanes first (owner pain: phone scroll/touch), each phase closed with the visible-delta contract.

## Technical Context
**Language**: TypeScript 5.x, React 19, Vite 7 (frontend/); Node 20 tooling.
**Styling**: hand-rolled CSS custom properties (tokens.css ← shared/design-tokens.json pipeline), per-family CSS sheets in frontend/src/styles/, @layer architecture, RTL logical properties.
**State**: React Query + hermetic e2e fixtures (mock-transport/api-fixtures) — all logged-in pages render with NO backend.
**Testing**: vitest (unit/contract), Playwright (r305 + visual + e2e), Playwright pixel suites; gates in scripts/.
**Platform**: Linux sandbox, headless Chromium (WebKit via CI), preview builds via vite.

## Approach per phase (lanes)
- W0 (this commit): spec-kit artifacts, delta tool, reference study, census.
- W1 loading: audit current splash/fallbacks/skeletons on main (intro-splash exists with 1.75s hold + skip logic; r359 shimmer skeletons exist) → unify geometry + compositor-only exits + skeleton/final parity.
- W2 touch/scroll: re-run pop-in + perf probes on main (post web-reveal fixes), fix remaining offenders, touch-action/overscroll audit, hover-only audit.
- W3 grounds: one ground vocabulary file (new sheet, no collisions), applied to guest + product shells; ornament enter/leave rules.
- W4/W8/W9/W10/W11/W12/W13: per-family passes with the craft skills' loop; edge pages + product families via the existing probe/guard harness.
- W14: convergence + DESIGN.md append + FINAL.

## Standing-rule note (Constitution §10)
The p95 ≤24 ms budget is inherited red (~50 ms measured). It blocks a faithful "scroll is smooth" claim; reason logged: we will not worsen it, will keep improving compositor-only work, and will NOT re-pin it silently. If it proves un-fixable within the round, it stays an honest red in FINAL with the full measurement trail.

## Risks
- Pixel baselines will move (expected; PIXEL-IMPACT.md per file).
- Overlap with r395 product-surfaces (merged): W10 recomposes ON TOP of those seats, never rewrites them.
- docs/ size cap: only concise text; evidence numbers inline.
