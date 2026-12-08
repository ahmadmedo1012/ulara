# Spec 010 — life-engine-type-shell (lane 1)

## Problem
The world contract made ULARA look designed; motion still read primitive:
no real physics (0 `linear()` easings), ad-hoc staggers, no ambient
governor, no shared-element continuity, no FLIP lists, charts that never
draw in, and a specimen sheet without a motion test-bed.

## Goal (this lane)
One dependency-free life engine + contract, a Life Lab that exhibits and
measures it, directional RTL-aware route choreography, primitive-adjacent
helpers (FLIP / shared-element / kinetic headings), a `check-life` gate,
and honest docs — without breaking any primitive API or behaviour test.

## Non-goals (this round, recorded)
Back-office ambient retirement (owner.css), chart draw-in rewrites (P5),
back-office PageHeader/Stat/Form convergence (P6), font swap (P3 decision:
keep pairing), `three` removal, real-device fps, external reference
measurement sweep.

## Success criteria
- Contract trio byte-identical in all four lanes (sha-verified extraction).
- `vite build` + full vitest suite green at every push.
- motion-tokens / raw-css / check-life / stylelint all pass.
- Life Lab exhibits every spring, stagger/reveal/count/ambient/pointer/
  FLIP/shared-element/kinetic-heading with light/dark/RTL/RM toggles.
- Measured spring kinematics match the contract's stated overshoot.
- Two fresh-eyes review rounds recorded with honest scores (see FINAL.md —
  the brief's ≥9/10 bar is NOT yet met everywhere; the real numbers stand).

## tasks.md
See tasks.md in this folder — every tick carries a commit SHA.
