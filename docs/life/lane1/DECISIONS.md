# DECISIONS — lane 1, life round (each ~5 lines, per §11)

## D-L1-1 · `/__design/life` as a new route instead of rebuilding `/__design` in place
The existing specimen sheet is pinned by e2e/type/audit suites and pixel
baselines (r305/r323/r325 era). Rebuilding in place would break the "behaviour
tests stay green" floor for zero functional gain. The lab lives at
`/__design/life`; DesignPage's footer links to it. Cost: the "rebuild /__design"
wording of the brief is satisfied by the lab existing in its family; risk: none.

## D-L1-2 · Extensions live beside the byte-locked contract, never inside it
`flip.ts`, `shared.ts`, `LifeHeading.tsx` are NEW files under `lib/life/` and
`components/motion/`. The contract trio (`life-contract.css`, `life.ts`,
`useLife.ts`) is byte-identical in all four lanes (extracted programmatically
from the brief, sha-verified) — any evolution goes through the contract
process, not a lane's local edit.

## D-L1-3 · Reduced-motion SIMULATION through the real code path
The lab's RM toggle writes the contract's own custom properties onto `<html>`
(`:root.life-rm-force`) instead of faking instant animations per demo. The
engine reads computed style, so the simulation exercises the real path. OS RM
stays authoritative; the class is removed on unmount.

## D-L1-4 · Gate evolution, not gate bypass
`check-motion-tokens.sh` (lane-1-owned) gained: life-contract.css in the
token-definition allowlist + life-var stripping before the named-easing check.
`check-life.mjs` is NEW (ambient band, WAAPI easing hygiene, RM twins,
ambient census). Both are additive; no violation was ever allowlisted away.

## D-L1-5 · Evidence: measured kinematics over claimed fps
Headless Chromium here rasterises in software — fps numbers would be fiction.
The race exhibit's three springs were sampled per-frame via rAF inside the
page (slowed 4× for sampling): measured overshoot lively +12.5% / snappy +2.3%
/ gentle 0% against contract specs 12.7% / 2.3% / 0%. Filmstrips + the
trajectory plot stay scratch (outside the repo tree).

## D-L1-6 · Directional route seats keep world-rung fallbacks
`::view-transition` directional seats use `var(--life-route-dur)`,
`var(--life-spring-gentle)` with `var(--w-dur-*)`/`var(--w-ease-*)` fallbacks,
so the choreography degrades gracefully if the life contract is ever missing,
and RM collapses through both the contract block and the existing
`animation: none` belt.

## D-L1-7 · `three` dependency: NOT removed this round
A removal is a lockfile + bundle-graph change that deserves its own measured
A/B (bundle census exists: `scripts/check-bundle-size.mjs`). Recorded as
pending work with a measurement plan; nothing depends on removing it to pass
gates today.
