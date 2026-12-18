# Implementation Plan: World-Class Authenticated Experience (r444)

**Branch**: `014-worldclass-authed-r444` | **Date**: 2026-12-18 | **Spec**: `specs/014-worldclass-authed-r444/spec.md`

## Summary

Measure the authenticated shells with the repo's own instrumentation (atom-bench
+ axe + motion-probe on the mock-transport SPA at the owned dev port), cure
every measured defect at its root inside the WORLD token contract, and land
each wave with its gates green and recorded in STATE.md.

## Technical Context

**Language/Version**: TypeScript 5.9 workspace / Node ≥20 <25 (npm workspaces)
**Primary Dependencies**: React 18, Vite, Playwright (chromium installed locally), axe-core, GSAP/Lenis (life engine)
**Storage**: N/A for this round (mock transport; no DB)
**Testing**: vitest (unit), Playwright e2e + `scripts/audit/*.mjs` probes
**Target Platform**: Vercel (fra1) web + Expo mobile (mobile untouched this round)
**Performance**: existing CI budgets (Lighthouse green on main); no budget changes

## Constitution Check

- II Measurement: every task ends with a run whose output is shown. PASS.
- III Gates are law: no ceiling/ratchet/test weakening in any task. PASS.
- IV One authority: fixes ride `world-contract.css` tokens / owner sheets. PASS.
- V Test-first: behavior fixes get pins; visual fixes get before/after proofs. PASS.
- No complexity violations.

## Wave Structure (tasks.md carries the steps)

1. **Baseline** — typecheck, lint, stylelint, design gates, targeted vitest at HEAD.
2. **Owned dev server** — vite on :5318 --strictPort (repo port law).
3. **Authed audit matrix** — atom-bench --axe per role × viewport × theme; console census.
4. **Motion runtime** — motion-probe on authed dashboards, normal + 4× throttle + RM.
5. **Cure waves** — one commit per measured defect set, gates re-run per wave.
6. **Record** — STATE.md r444 section with measured numbers; push per repo convention.

**Risk**: probes compete for CPU on a busy host — absolutes are leads, verdicts
come from same-host before/after pairs (the r440/r442 discipline).
