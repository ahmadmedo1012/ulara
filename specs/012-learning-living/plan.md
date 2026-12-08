# Plan — 012 learning-living

Pipeline: constitution (brief §4–§5) → spec (spec.md) → clarify (self-answered) →
this plan → checklist → tasks (tasks.md) → analyze (analyze.md) → implement → converge.

## Approach
CSS-first on the contract tokens; the engine (`lib/life`) used where JS must decide
*when* (seen-once reveals). Biggest visible impact first: student dashboard → exam
runner → inbox → player → teacher upload. Each slice: build + behaviour tests green
before push. Page-local components stay in lane folders; primitives' APIs untouched.

## Design decisions
- Reveal state rides a CLASS (`.life-in`) added by a callback-ref hook — conditional
  mounts are first-class; content is never hidden without the class.
- Variants (`data-life-reveal=children|rows|meter`) make "one entrance per container"
  structural, not conventional.
- Meters draw to their real value: the keyframe supplies only `scaleX(0)`; the end is
  the element's own computed fill — impossible to fake a value.
- Exam = response tier only; the r387 scroll discipline is preserved by re-listing the
  transition shorthand verbatim (see DECISIONS D3).
- Player fills: compositor `scaleX` with inline-start origin + `[dir=ltr]` twin.

## Risks & mitigations
- Class/structure-pinned tests → additive classes/attributes only; suites run per slice.
- Pixel ratchet → entrance-window cells listed in GATE-NOTES; settled frames identical.
- jsdom (no IO/animate) → engine falls back to immediate reveal + final-state styles;
  CSS animations are inert in jsdom (no visual dependency in tests).
- Gate allowlist drift → GATE-NOTES documents token usage; no gate file edited.

## Checklist
- [x] Contract files byte-for-byte (b94df281)
- [x] Lane entry import right after the world contract (b94df281)
- [x] Census of every family (docs/life/lane3/CENSUS.md)
- [x] Reference system notes mapped to tokens (docs/life/lane3/MOTION-NOTES.md)
- [x] Per-surface three-tier plan (docs/life/lane3/LIFE.md)
- [x] Decisions recorded (docs/life/lane3/DECISIONS.md)
- [x] Gate notes + requests (GATE-NOTES.md / REQUESTS.md)
- [x] tasks.md at 0 unchecked with SHAs
- [x] analyze.md convergence pass
- [x] Full vitest + stylelint + build on the branch (FINAL.md records results)
- [x] PR `life(3): …` opened, not merged
