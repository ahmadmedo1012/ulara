# MOTION-NOTES — what was measured, what was only read (honesty first)

## Measured locally (real evidence, this round)
- **ULARA's own motion census** → CENSUS.md (353 transitions, 178 keyframes,
  0 linear() easings before, 53 IO files, RM seats in 150 CSS files…).
- **Spring physics proof**: rAF samples inside the page (slowed 4×) —
  overshoot lively +12.5% / snappy +2.3% / gentle 0% vs contract 12.7% / 2.3%
  / 0%; all settle < 2.8s at 4×-slowed durations. Trajectory plot + filmstrips
  are scratch artifacts.
- **Ambient census** via the new `check-life` gate: 12 named-ambient infinite
  loops across 7 sheets (owner.css 4× — doctrine outlier).
- **Gates**: motion-tokens/raw-css/colors/stylelint/vitest states in
  GATE-NOTES.md.

## Read (code-level), not measured in a lab
- `worldTransitions.ts` + `world/theme.css` route seats; `lib/reveals.ts`
  house belt (r339 fling-hardening clauses); `motion.css` r353 strips;
  `sheetConductor/sheetExit/sheetGeometry` physics; `motion/tokens.ts`
  bridge. These informed the directional seats + FLIP/RM decisions.

## NOT measured this round (no fabrication)
- External reference physics (Stripe/Linear/Vercel/Apple/Headspace): the
  planned Playwright pass over those sites at 390/1440 did NOT run in this
  session — no claimed numbers, no invented curves. The round's reference
  work is therefore: the SYSTEM study encoded in the contract itself (real
  spring stiffness/damping sampled to linear(), capped stagger, polite
  ambient), plus local measurements. A follow-up session should run the
  reference sweep and extend this file with per-site findings.
- p95 frame time under 4× CPU throttle on real touch hardware — needs the
  capture rig/real devices; scratch tooling exists in the repo
  (`tests/e2e/r365-capture.e2e.ts`, CI capture workflows).
- Vercel preview runtime logs for this branch: deployment was read via API
  (see FINAL.md for the state at PR-open time), not load-tested.
